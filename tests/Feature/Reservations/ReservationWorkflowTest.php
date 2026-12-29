<?php

use App\Models\AuditLog;
use App\Models\Payment;
use App\Models\PaymentSubmission;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleBookingBlock;
use App\Models\VehicleCategory;
use App\Services\ReservationWorkflowService;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;
use Tests\TestCase as LaravelTestCase;

beforeEach(function () {
    $this->withoutVite();
});

test('customers submit pending reservations with server-calculated snapshots and private documents', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $vehicle = createReservationVehicle();

    $this->actingAs($customer)
        ->post(route('customer.reservations.store', $vehicle), reservationPayload())
        ->assertRedirect();

    $reservation = Reservation::query()->firstOrFail();

    expect($reservation->status)->toBe('pending')
        ->and($reservation->rented_periods)->toBe(2)
        ->and($reservation->rental_fee)->toBe('3000.00')
        ->and($reservation->daily_rate_snapshot)->toBe('1500.00')
        ->and($reservation->down_payment_percent_snapshot)->toBe('30.00')
        ->and($reservation->down_payment_amount_snapshot)->toBe('900.00')
        ->and($reservation->security_deposit_snapshot)->toBe('5000.00')
        ->and($reservation->hourly_late_fee_snapshot)->toBe('200.00')
        ->and($reservation->vehicle_gap_hours_snapshot)->toBe(3);

    expect($customer->fresh()->customerProfile->phone)->toBe('09171234567')
        ->and($customer->fresh()->customerProfile->date_of_birth->toDateString())->toBe('1990-04-10')
        ->and($customer->fresh()->customerProfile->address)->toBe('12 Sample Street');

    $this->assertDatabaseCount('reservation_documents', 2);
    $this->assertDatabaseHas('reservation_status_history', [
        'reservation_id' => $reservation->id,
        'from_status' => null,
        'to_status' => 'pending',
    ]);
    $this->assertDatabaseHas('audit_logs', [
        'actor_id' => $customer->id,
        'action' => 'reservation.submitted',
        'entity_type' => 'Reservation',
        'entity_id' => $reservation->id,
    ]);
    $this->assertDatabaseMissing('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);

    foreach ($reservation->documents as $document) {
        expect($document->disk)->toBe('local');
        Storage::disk('local')->assertExists($document->path);
    }
});

test('customers below the configured minimum age cannot submit a reservation', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $vehicle = createReservationVehicle();

    $this->actingAs($customer)
        ->from(route('vehicles.show', $vehicle))
        ->post(route('customer.reservations.store', $vehicle), reservationPayload([
            'date_of_birth' => '2010-04-11',
        ]))
        ->assertRedirect(route('vehicles.show', $vehicle))
        ->assertSessionHasErrors('date_of_birth');

    $this->assertDatabaseCount('reservations', 0);
    Storage::disk('local')->assertDirectoryEmpty('reservation-documents');
});

test('customers cannot book when the license expires before the return date', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $vehicle = createReservationVehicle();

    $this->actingAs($customer)
        ->from(route('vehicles.show', $vehicle))
        ->post(route('customer.reservations.store', $vehicle), reservationPayload([
            'license_expires_at' => '2030-04-11',
        ]))
        ->assertRedirect(route('vehicles.show', $vehicle))
        ->assertSessionHasErrors('license_expires_at');

    $this->assertDatabaseCount('reservations', 0);
});

test('customers cannot submit reservations for past pickups', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $vehicle = createReservationVehicle();

    $this->actingAs($customer)
        ->from(route('vehicles.show', $vehicle))
        ->post(route('customer.reservations.store', $vehicle), reservationPayload([
            'pickup_at' => '2030-04-09T09:00',
            'return_at' => '2030-04-10T09:00',
            'license_expires_at' => '2030-04-10',
        ]))
        ->assertRedirect(route('vehicles.show', $vehicle))
        ->assertSessionHasErrors('pickup_at');

    $this->assertDatabaseCount('reservations', 0);
});

test('customers cannot submit reservations for unavailable vehicles', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $vehicle = createReservationVehicle();
    createReservationBlock($vehicle, createReservationUser('customer'));

    $this->actingAs($customer)
        ->from(route('vehicles.show', $vehicle))
        ->post(route('customer.reservations.store', $vehicle), reservationPayload())
        ->assertRedirect(route('vehicles.show', $vehicle))
        ->assertSessionHasErrors('vehicle');

    $this->assertDatabaseCount('reservations', 1);
});

test('customers can view only their own reservations and cancel pending requests', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $otherCustomer = createReservationUser('customer');
    $vehicle = createReservationVehicle();
    $reservation = submitReservationForTest($this, $customer, $vehicle);

    $this->actingAs($otherCustomer)
        ->get(route('customer.reservations.show', $reservation))
        ->assertNotFound();

    $this->actingAs($customer)
        ->get(route('customer.reservations.show', $reservation))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/show')
            ->where('reservation.id', $reservation->id)
            ->where('canCancel', true));

    $this->get(route('customer.reservations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/index')
            ->has('reservations.data', 1));

    $this->delete(route('customer.reservations.destroy', $reservation))
        ->assertRedirect(route('customer.reservations.show', $reservation));

    expect($reservation->fresh()->status)->toBe('cancelled');
    $this->assertDatabaseHas('reservation_status_history', [
        'reservation_id' => $reservation->id,
        'from_status' => 'pending',
        'to_status' => 'cancelled',
    ]);
    $this->assertDatabaseHas('audit_logs', [
        'actor_id' => $customer->id,
        'action' => 'reservation.cancelled',
        'entity_id' => $reservation->id,
    ]);
});

test('cancelling an awaiting-down-payment reservation removes its availability block', function () {
    $customer = createReservationUser('customer');
    $vehicle = createReservationVehicle();
    $reservation = createReservationRecord($vehicle, $customer, 'awaiting_down_payment');
    VehicleBookingBlock::create([
        'reservation_id' => $reservation->id,
        'vehicle_id' => $vehicle->id,
        'blocked_start_at' => $reservation->pickup_at,
        'blocked_end_at' => $reservation->expected_return_at->copy()->addHours(3),
    ]);

    $this->actingAs($customer)
        ->delete(route('customer.reservations.destroy', $reservation))
        ->assertRedirect(route('customer.reservations.show', $reservation));

    expect($reservation->fresh()->status)->toBe('cancelled');
    $this->assertDatabaseMissing('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
});

test('only customers can book and only staff or admins can review reservations', function () {
    $vehicle = createReservationVehicle();
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');

    $this->post(route('customer.reservations.store', $vehicle), reservationPayload())
        ->assertRedirect(route('login'));

    $this->actingAs($staff)
        ->post(route('customer.reservations.store', $vehicle), reservationPayload())
        ->assertForbidden();

    $this->actingAs($customer)
        ->get(route('staff.reservations.index'))
        ->assertForbidden();

    $this->actingAs($staff)
        ->get(route('staff.reservations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/reservations/index')
            ->where('filters.status', ''));
});

test('staff can filter the reservation list by status and open a reservation', function () {
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = createReservationRecord(createReservationVehicle(), $customer, 'pending');

    $this->actingAs($staff)
        ->get(route('staff.reservations.index', ['status' => 'pending']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/reservations/index')
            ->where('filters.status', 'pending')
            ->has('reservations.data', 1));

    $this->get(route('staff.reservations.show', $reservation))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/reservations/show')
            ->where('reservation.id', $reservation->id));
});

test('reservation documents can be downloaded only by the owner or authorized staff', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $otherCustomer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $vehicle = createReservationVehicle();
    $reservation = submitReservationForTest($this, $customer, $vehicle);
    $document = $reservation->documents()->firstOrFail();

    $this->actingAs($otherCustomer)
        ->get(route('reservation-documents.show', $document))
        ->assertForbidden();

    $this->actingAs($customer)
        ->get(route('reservation-documents.show', $document))
        ->assertOk();

    $this->actingAs($staff)
        ->get(route('reservation-documents.show', $document))
        ->assertOk();
});

test('staff must verify both required documents before approval', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = submitReservationForTest($this, $customer, createReservationVehicle());

    $this->actingAs($staff)
        ->post(route('staff.reservations.approve', $reservation))
        ->assertRedirect()
        ->assertSessionHasErrors('documents');

    expect($reservation->fresh()->status)->toBe('pending');
    $this->assertDatabaseMissing('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
});

test('staff approval stores a block and the earlier down-payment deadline', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = submitReservationForTest(
        $this,
        $customer,
        createReservationVehicle(),
        [
            'pickup_at' => '2030-04-10T12:00',
            'return_at' => '2030-04-11T12:00',
            'license_expires_at' => '2030-04-11',
        ],
    );
    verifyReservationDocuments($this, $staff, $reservation);

    $this->actingAs($staff)
        ->post(route('staff.reservations.approve', $reservation))
        ->assertRedirect();

    expect($reservation->fresh()->status)->toBe('awaiting_down_payment')
        ->and($reservation->fresh()->down_payment_due_at->toDateTimeString())->toBe('2030-04-10 12:00:00');

    $this->assertDatabaseHas('vehicle_booking_blocks', [
        'reservation_id' => $reservation->id,
        'vehicle_id' => $reservation->vehicle_id,
        'blocked_start_at' => '2030-04-10 12:00:00',
        'blocked_end_at' => '2030-04-11 15:00:00',
    ]);
    $this->assertDatabaseHas('reservation_status_history', [
        'reservation_id' => $reservation->id,
        'from_status' => 'pending',
        'to_status' => 'awaiting_down_payment',
        'changed_by' => $staff->id,
    ]);
    $this->assertDatabaseHas('audit_logs', [
        'actor_id' => $staff->id,
        'action' => 'reservation.approved',
        'entity_id' => $reservation->id,
    ]);
});

test('staff recording the full down payment confirms the reservation and preserves its block', function () {
    $this->travelTo('2030-04-10 08:00:00');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $vehicle = createReservationVehicle();
    $reservation = createAwaitingPaymentReservation($vehicle, $customer);

    $this->actingAs($staff)
        ->post(route('staff.reservations.payments.store', $reservation), [
            'kind' => 'down_payment',
            'method' => 'bank_transfer',
            'amount' => '450.00',
            'reference' => 'TX-1001',
        ])
        ->assertRedirect(route('staff.reservations.show', $reservation));

    expect($reservation->fresh()->status)->toBe('confirmed');
    expect($reservation->fresh()->payments()->where('kind', 'down_payment')->firstOrFail()->amount)
        ->toBe('450.00');
    $this->assertDatabaseHas('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
    $this->assertDatabaseHas('reservation_status_history', [
        'reservation_id' => $reservation->id,
        'from_status' => 'awaiting_down_payment',
        'to_status' => 'confirmed',
        'changed_by' => $staff->id,
    ]);
    $this->assertDatabaseHas('audit_logs', [
        'actor_id' => $staff->id,
        'action' => 'reservation.payment_recorded',
        'entity_type' => 'Payment',
    ]);
});

test('staff must record the exact down payment', function () {
    $this->travelTo('2030-04-10 08:00:00');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $vehicle = createReservationVehicle();
    $reservation = createAwaitingPaymentReservation($vehicle, $customer);

    $this->actingAs($staff)
        ->post(route('staff.reservations.payments.store', $reservation), [
            'kind' => 'down_payment',
            'method' => 'cash',
            'amount' => '449.99',
        ])
        ->assertRedirect()
        ->assertSessionHasErrors('amount');

    $this->assertDatabaseCount('payments', 0);
    expect($reservation->fresh()->status)->toBe('awaiting_down_payment');
});

test('customers cannot record payments', function () {
    $customer = createReservationUser('customer');
    $vehicle = createReservationVehicle();
    $reservation = createAwaitingPaymentReservation($vehicle, $customer);

    $this->actingAs($customer)
        ->post(route('staff.reservations.payments.store', $reservation), [
            'kind' => 'down_payment',
            'method' => 'cash',
            'amount' => '450.00',
        ])
        ->assertForbidden();
});

test('customers can submit a private transfer receipt without confirming the payment', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    enableCustomerTransferChannels();
    $customer = createReservationUser('customer');
    $reservation = createAwaitingPaymentReservation(
        createReservationVehicle(),
        $customer,
        '2030-04-10 09:00:00',
    );

    $this->actingAs($customer)
        ->post(
            route('customer.reservations.payment-submissions.store', $reservation),
            paymentProofPayload(['amount' => '1.00']),
        )
        ->assertRedirect(route('customer.reservations.show', $reservation));

    $submission = PaymentSubmission::query()->firstOrFail();
    expect($submission->status)->toBe('pending')
        ->and($submission->method)->toBe('e_wallet')
        ->and($submission->amount)->toBe('450.00')
        ->and($submission->disk)->toBe('local');

    expect($reservation->fresh()->status)->toBe('awaiting_down_payment');
    $this->assertDatabaseCount('payments', 0);
    $this->assertDatabaseHas('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
    Storage::disk('local')->assertExists($submission->path);
});

test('only the reservation owner and staff can download submitted payment proof', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    enableCustomerTransferChannels();
    $customer = createReservationUser('customer');
    $otherCustomer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $staff->forceFill(['email_verified_at' => null])->save();
    $reservation = createAwaitingPaymentReservation(createReservationVehicle(), $customer);
    $submission = submitPaymentProofForTest($this, $customer, $reservation);

    $this->actingAs($otherCustomer)
        ->get(route('payment-submission-proofs.show', $submission))
        ->assertForbidden();

    $this->actingAs($customer)
        ->get(route('payment-submission-proofs.show', $submission))
        ->assertOk();

    $this->actingAs($staff)
        ->get(route('payment-submission-proofs.show', $submission))
        ->assertOk();
});

test('customers cannot submit proof for another customers reservation', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    enableCustomerTransferChannels();
    $customer = createReservationUser('customer');
    $otherCustomer = createReservationUser('customer');
    $reservation = createAwaitingPaymentReservation(createReservationVehicle(), $otherCustomer);

    $this->actingAs($customer)
        ->post(route('customer.reservations.payment-submissions.store', $reservation), paymentProofPayload())
        ->assertForbidden();

    $this->assertDatabaseCount('payment_submissions', 0);
    Storage::disk('local')->assertDirectoryEmpty('payment-submissions');
});

test('customers cannot approve submitted payment proof', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    enableCustomerTransferChannels();
    $customer = createReservationUser('customer');
    $reservation = createAwaitingPaymentReservation(createReservationVehicle(), $customer);
    $submission = submitPaymentProofForTest($this, $customer, $reservation);

    $this->actingAs($customer)
        ->post(route('staff.reservations.payment-submissions.approve', [$reservation, $submission]))
        ->assertForbidden();

    expect($submission->fresh()->status)->toBe('pending');
    expect($reservation->fresh()->status)->toBe('awaiting_down_payment');
    $this->assertDatabaseCount('payments', 0);
});

test('staff approval of timely proof records payment and confirms after the due time', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    enableCustomerTransferChannels();
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = createAwaitingPaymentReservation(
        createReservationVehicle(),
        $customer,
        '2030-04-10 08:01:00',
    );
    $submission = submitPaymentProofForTest($this, $customer, $reservation);

    $this->travelTo('2030-04-10 08:02:00');
    expect(app(ReservationWorkflowService::class)->expireUnpaidApprovals())->toBe(0);
    expect($reservation->fresh()->status)->toBe('awaiting_down_payment');

    $this->actingAs($staff)
        ->post(route('staff.reservations.payment-submissions.approve', [$reservation, $submission]))
        ->assertRedirect(route('staff.reservations.show', $reservation));

    $payment = Payment::query()->firstOrFail();
    expect($reservation->fresh()->status)->toBe('confirmed')
        ->and($payment->recorded_by)->toBe($staff->id)
        ->and($payment->method)->toBe('e_wallet')
        ->and($payment->amount)->toBe('450.00');
    expect($submission->fresh()->status)->toBe('approved')
        ->and($submission->fresh()->payment_id)->toBe($payment->id);

    $this->assertDatabaseHas('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
    $this->assertDatabaseHas('audit_logs', [
        'actor_id' => $staff->id,
        'action' => 'reservation.payment_proof_approved',
        'entity_type' => 'PaymentSubmission',
        'entity_id' => $submission->id,
    ]);
});

test('staff rejection after the deadline expires the reservation and releases its block', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    enableCustomerTransferChannels();
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = createAwaitingPaymentReservation(
        createReservationVehicle(),
        $customer,
        '2030-04-10 08:01:00',
    );
    $submission = submitPaymentProofForTest($this, $customer, $reservation);

    $this->travelTo('2030-04-10 08:02:00');
    $this->actingAs($staff)
        ->post(route('staff.reservations.payment-submissions.reject', [$reservation, $submission]), [
            'reason' => 'The transfer could not be found in the company account.',
        ])
        ->assertRedirect(route('staff.reservations.show', $reservation));

    expect($submission->fresh()->status)->toBe('rejected');
    expect($reservation->fresh()->status)->toBe('expired');
    $this->assertDatabaseCount('payments', 0);
    $this->assertDatabaseMissing('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
    $this->assertDatabaseHas('audit_logs', [
        'actor_id' => $staff->id,
        'action' => 'reservation.payment_proof_rejected',
        'entity_id' => $submission->id,
    ]);
});

test('customers cannot submit a transfer proof with an unsupported file type', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    enableCustomerTransferChannels();
    $customer = createReservationUser('customer');
    $reservation = createAwaitingPaymentReservation(createReservationVehicle(), $customer);

    $this->actingAs($customer)
        ->from(route('customer.reservations.show', $reservation))
        ->post(route('customer.reservations.payment-submissions.store', $reservation), paymentProofPayload([
            'proof' => UploadedFile::fake()->create('receipt.txt', 10, 'text/plain'),
        ]))
        ->assertRedirect(route('customer.reservations.show', $reservation))
        ->assertSessionHasErrors('proof');

    $this->assertDatabaseCount('payment_submissions', 0);
    Storage::disk('local')->assertDirectoryEmpty('payment-submissions');
});

test('customers cannot submit a transfer proof larger than five megabytes', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    enableCustomerTransferChannels();
    $customer = createReservationUser('customer');
    $reservation = createAwaitingPaymentReservation(createReservationVehicle(), $customer);

    $this->actingAs($customer)
        ->from(route('customer.reservations.show', $reservation))
        ->post(route('customer.reservations.payment-submissions.store', $reservation), paymentProofPayload([
            'proof' => UploadedFile::fake()->image('receipt.png')->size(5121),
        ]))
        ->assertRedirect(route('customer.reservations.show', $reservation))
        ->assertSessionHasErrors('proof');

    $this->assertDatabaseCount('payment_submissions', 0);
    Storage::disk('local')->assertDirectoryEmpty('payment-submissions');
});

test('unpaid approvals expire at their deadline and release the booking block', function () {
    $this->travelTo('2030-04-10 08:00:00');
    $customer = createReservationUser('customer');
    $vehicle = createReservationVehicle();
    $reservation = createAwaitingPaymentReservation($vehicle, $customer, '2030-04-10 08:00:00');

    expect(app(ReservationWorkflowService::class)->expireUnpaidApprovals())->toBe(1)
        ->and($reservation->fresh()->status)->toBe('expired');

    $this->assertDatabaseMissing('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
    $this->assertDatabaseHas('reservation_status_history', [
        'reservation_id' => $reservation->id,
        'from_status' => 'awaiting_down_payment',
        'to_status' => 'expired',
        'changed_by' => null,
    ]);
    $this->assertDatabaseHas('audit_logs', [
        'actor_id' => null,
        'action' => 'reservation.expired',
        'entity_id' => $reservation->id,
    ]);
});

test('a late down-payment attempt expires the reservation instead of accepting money', function () {
    $this->travelTo('2030-04-10 08:00:00');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $vehicle = createReservationVehicle();
    $reservation = createAwaitingPaymentReservation($vehicle, $customer, '2030-04-10 08:00:00');

    $this->actingAs($staff)
        ->post(route('staff.reservations.payments.store', $reservation), [
            'kind' => 'down_payment',
            'method' => 'cash',
            'amount' => '450.00',
        ])
        ->assertRedirect()
        ->assertSessionHasErrors('payment');

    expect($reservation->fresh()->status)->toBe('expired');
    $this->assertDatabaseCount('payments', 0);
    $this->assertDatabaseMissing('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
});

test('confirmed reservations become no-show only after the configured pickup window', function () {
    $this->travelTo('2030-04-11 11:59:59');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $vehicle = createReservationVehicle();
    $reservation = createReservationRecord($vehicle, $customer, 'confirmed');
    Payment::create([
        'reservation_id' => $reservation->id,
        'recorded_by' => $staff->id,
        'kind' => 'down_payment',
        'method' => 'cash',
        'amount' => '450.00',
        'paid_at' => '2030-04-10 08:00:00',
    ]);
    VehicleBookingBlock::create([
        'reservation_id' => $reservation->id,
        'vehicle_id' => $vehicle->id,
        'blocked_start_at' => $reservation->pickup_at,
        'blocked_end_at' => $reservation->expected_return_at->copy()->addHours(3),
    ]);

    expect(app(ReservationWorkflowService::class)->markOverdueNoShows())->toBe(0);

    $this->travelTo('2030-04-11 12:00:00');

    expect(app(ReservationWorkflowService::class)->markOverdueNoShows())->toBe(1);
    expect($reservation->fresh()->status)->toBe('no_show');
    $this->assertDatabaseMissing('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'kind' => 'down_payment',
        'amount' => '450.00',
    ]);
    $this->assertDatabaseHas('audit_logs', [
        'action' => 'reservation.no_show',
        'entity_id' => $reservation->id,
    ]);
});

test('business cancellation allows a full down-payment refund before pickup', function () {
    $this->travelTo('2030-04-10 08:00:00');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $vehicle = createReservationVehicle();
    $reservation = createPaidConfirmedReservation(
        $vehicle,
        $customer,
        $staff,
        '2030-04-11 09:00:00',
        '2030-04-12 09:00:00',
    );

    $this->actingAs($staff)
        ->post(route('staff.reservations.cancel', $reservation), [
            'reason' => 'Vehicle became unavailable for service.',
        ])
        ->assertRedirect();

    expect($reservation->fresh()->status)->toBe('cancelled');
    expect(app(ReservationWorkflowService::class)->refundableDownPaymentAmount($reservation->fresh()))
        ->toBe('450.00');
    $this->assertDatabaseMissing('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
});

test('customers who cancel at least 48 hours before pickup can receive a full down-payment refund', function () {
    $this->travelTo('2030-04-10 12:00:00');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $vehicle = createReservationVehicle();
    $reservation = createPaidConfirmedReservation(
        $vehicle,
        $customer,
        $staff,
        '2030-04-12 12:00:00',
        '2030-04-13 12:00:00',
    );

    $this->actingAs($customer)
        ->delete(route('customer.reservations.destroy', $reservation))
        ->assertRedirect();

    expect(app(ReservationWorkflowService::class)->refundableDownPaymentAmount($reservation->fresh()))
        ->toBe('450.00');

    $this->actingAs($staff)
        ->post(route('staff.reservations.payments.store', $reservation), [
            'kind' => 'refund',
            'method' => 'e_wallet',
            'amount' => '450.00',
            'reference' => 'REF-1001',
        ])
        ->assertRedirect();

    expect(app(ReservationWorkflowService::class)->refundableDownPaymentAmount($reservation->fresh()))
        ->toBe('0.00');
    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'kind' => 'refund',
        'amount' => '450.00',
    ]);
});

test('customers who cancel less than 48 hours before pickup forfeit the down payment', function () {
    $this->travelTo('2030-04-10 12:00:00');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $vehicle = createReservationVehicle();
    $reservation = createPaidConfirmedReservation(
        $vehicle,
        $customer,
        $staff,
        '2030-04-12 11:00:00',
        '2030-04-13 11:00:00',
    );

    $this->actingAs($customer)
        ->delete(route('customer.reservations.destroy', $reservation))
        ->assertRedirect();

    expect(app(ReservationWorkflowService::class)->refundableDownPaymentAmount($reservation->fresh()))
        ->toBe('0.00');

    $this->actingAs($staff)
        ->post(route('staff.reservations.payments.store', $reservation), [
            'kind' => 'refund',
            'method' => 'cash',
            'amount' => '450.00',
        ])
        ->assertRedirect()
        ->assertSessionHasErrors('amount');
});

test('staff cannot approve a verified request when another reservation overlaps', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $otherCustomer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $vehicle = createReservationVehicle();
    $reservation = submitReservationForTest($this, $customer, $vehicle);
    verifyReservationDocuments($this, $staff, $reservation);
    $conflictingReservation = createReservationBlock(
        $vehicle,
        $otherCustomer,
        '2030-04-11 08:00:00',
        '2030-04-11 12:00:00',
    );

    $this->actingAs($staff)
        ->post(route('staff.reservations.approve', $reservation))
        ->assertRedirect()
        ->assertSessionHasErrors('vehicle');

    expect($reservation->fresh()->status)->toBe('pending');
    $this->assertDatabaseMissing('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
    $this->assertDatabaseHas('vehicle_booking_blocks', [
        'reservation_id' => $conflictingReservation->id,
        'vehicle_id' => $vehicle->id,
    ]);
});

test('staff can reject a document with a reason and the review is audited', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = submitReservationForTest($this, $customer, createReservationVehicle());
    $document = $reservation->documents()->where('document_type', 'secondary_id')->firstOrFail();

    $this->actingAs($staff)
        ->patch(route('staff.reservations.documents.update', [$reservation, $document]), [
            'verification_status' => 'rejected',
            'reason' => 'The photo is not readable.',
        ])
        ->assertRedirect();

    expect($document->fresh()->verification_status)->toBe('rejected')
        ->and($document->fresh()->rejection_reason)->toBe('The photo is not readable.');
    $this->assertDatabaseHas('audit_logs', [
        'actor_id' => $staff->id,
        'action' => 'reservation_document.rejected',
        'entity_type' => 'ReservationDocument',
        'entity_id' => $document->id,
    ]);
});

test('reservation documents reject unsupported file types', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $vehicle = createReservationVehicle();

    $this->actingAs($customer)
        ->from(route('vehicles.show', $vehicle))
        ->post(route('customer.reservations.store', $vehicle), reservationPayload([
            'drivers_license' => UploadedFile::fake()->create('license.txt', 10, 'text/plain'),
        ]))
        ->assertRedirect(route('vehicles.show', $vehicle))
        ->assertSessionHasErrors('drivers_license');

    $this->assertDatabaseCount('reservations', 0);
    Storage::disk('local')->assertDirectoryEmpty('reservation-documents');
});

test('reservation documents reject files larger than five megabytes', function () {
    $this->travelTo('2030-04-10 08:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $vehicle = createReservationVehicle();

    $this->actingAs($customer)
        ->from(route('vehicles.show', $vehicle))
        ->post(route('customer.reservations.store', $vehicle), reservationPayload([
            'drivers_license' => UploadedFile::fake()->image('license.jpg')->size(5121),
        ]))
        ->assertRedirect(route('vehicles.show', $vehicle))
        ->assertSessionHasErrors('drivers_license');

    $this->assertDatabaseCount('reservations', 0);
    Storage::disk('local')->assertDirectoryEmpty('reservation-documents');
});

test('staff records pickup payments and a private inspection before activating the rental', function () {
    $this->travelTo('2030-04-11 09:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $otherCustomer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $vehicle = createReservationVehicle();
    $reservation = createPaidConfirmedReservation(
        $vehicle,
        $customer,
        $staff,
        '2030-04-11 09:00:00',
        '2030-04-12 09:00:00',
    );

    $this->actingAs($staff)
        ->post(
            route('staff.reservations.pickup', $reservation),
            moduleSixPickupPayload(),
        )
        ->assertRedirect(route('staff.reservations.show', $reservation));

    $pickup = $reservation->rentalEvents()->where('event_type', 'pickup')->firstOrFail();
    $photo = $pickup->photos()->firstOrFail();

    expect($reservation->fresh()->status)->toBe('active')
        ->and($pickup->odometer)->toBe(1000)
        ->and($pickup->fuel_level)->toBe(7)
        ->and($photo->disk)->toBe('local');

    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'kind' => 'balance',
        'amount' => '1050.00',
    ]);
    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'kind' => 'security_deposit',
        'amount' => '5000.00',
    ]);
    $this->assertDatabaseHas('reservation_status_history', [
        'reservation_id' => $reservation->id,
        'from_status' => 'confirmed',
        'to_status' => 'active',
    ]);
    $this->assertDatabaseHas('audit_logs', [
        'action' => 'reservation.pickup_recorded',
        'entity_type' => 'RentalEvent',
        'entity_id' => $pickup->id,
    ]);
    $this->assertDatabaseHas('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
    Storage::disk('local')->assertExists($photo->path);

    $this->actingAs($otherCustomer)
        ->get(route('rental-event-photos.show', $photo))
        ->assertForbidden();

    $this->actingAs($customer)
        ->get(route('rental-event-photos.show', $photo))
        ->assertOk();
});

test('customers cannot record a vehicle pickup', function () {
    $this->travelTo('2030-04-11 09:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = createPaidConfirmedReservation(
        createReservationVehicle(),
        $customer,
        $staff,
        '2030-04-11 09:00:00',
        '2030-04-12 09:00:00',
    );

    $this->actingAs($customer)
        ->post(
            route('staff.reservations.pickup', $reservation),
            moduleSixPickupPayload(),
        )
        ->assertForbidden();

    expect($reservation->fresh()->status)->toBe('confirmed');
    $this->assertDatabaseCount('rental_events', 0);
    $this->assertDatabaseCount('payments', 1);
});

test('pickup rejects invalid odometer readings without recording payments or inspection data', function () {
    $this->travelTo('2030-04-11 09:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = createPaidConfirmedReservation(
        createReservationVehicle(),
        $customer,
        $staff,
        '2030-04-11 09:00:00',
        '2030-04-12 09:00:00',
    );

    $this->actingAs($staff)
        ->from(route('staff.reservations.show', $reservation))
        ->post(
            route('staff.reservations.pickup', $reservation),
            moduleSixPickupPayload(['odometer' => 999]),
        )
        ->assertRedirect(route('staff.reservations.show', $reservation))
        ->assertSessionHasErrors('odometer');

    expect($reservation->fresh()->status)->toBe('confirmed');
    $this->assertDatabaseCount('rental_events', 0);
    $this->assertDatabaseCount('payments', 1);
    Storage::disk('local')->assertDirectoryEmpty('rental-event-photos');
});

test('pickup requires collection methods for the exact remaining balance and security deposit', function () {
    $this->travelTo('2030-04-11 09:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = createPaidConfirmedReservation(
        createReservationVehicle(),
        $customer,
        $staff,
        '2030-04-11 09:00:00',
        '2030-04-12 09:00:00',
    );

    $this->actingAs($staff)
        ->from(route('staff.reservations.show', $reservation))
        ->post(
            route('staff.reservations.pickup', $reservation),
            moduleSixPickupPayload(['balance_method' => null]),
        )
        ->assertRedirect(route('staff.reservations.show', $reservation))
        ->assertSessionHasErrors('balance_method');

    expect($reservation->fresh()->status)->toBe('confirmed');
    $this->assertDatabaseCount('payments', 1);
    $this->assertDatabaseCount('rental_events', 0);
    Storage::disk('local')->assertDirectoryEmpty('rental-event-photos');
});

test('return records late and fuel charges, deposit deductions, refunds, and releases the vehicle', function () {
    $this->travelTo('2030-04-11 09:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $vehicle = createReservationVehicle();
    $reservation = createPaidConfirmedReservation(
        $vehicle,
        $customer,
        $staff,
        '2030-04-11 09:00:00',
        '2030-04-12 09:00:00',
    );

    $this->actingAs($staff)
        ->post(route('staff.reservations.pickup', $reservation), moduleSixPickupPayload())
        ->assertRedirect();

    $this->travelTo('2030-04-12 12:00:00');

    $this->actingAs($staff)
        ->post(route('staff.reservations.return', $reservation), moduleSixReturnPayload([
            'odometer' => 1030,
            'fuel_level' => 6,
            'damage_notes' => 'New bumper scratch.',
            'charges' => [
                [
                    'charge_type' => 'fuel',
                    'description' => 'Fuel top-up to match the pickup level.',
                    'amount' => '600.00',
                ],
                [
                    'charge_type' => 'damage',
                    'description' => 'Bumper scratch repair.',
                    'amount' => '1000.00',
                ],
            ],
            'deposit_refund_method' => 'cash',
        ]))
        ->assertRedirect(route('staff.reservations.show', $reservation));

    expect($reservation->fresh()->status)->toBe('completed')
        ->and($reservation->fresh()->completed_at->toDateTimeString())->toBe('2030-04-12 12:00:00')
        ->and($vehicle->fresh()->current_mileage)->toBe(1030);

    $this->assertDatabaseHas('reservation_charges', [
        'reservation_id' => $reservation->id,
        'charge_type' => 'late',
        'amount' => '400.00',
    ]);
    $this->assertDatabaseHas('reservation_charges', [
        'reservation_id' => $reservation->id,
        'charge_type' => 'fuel',
        'amount' => '600.00',
    ]);
    $this->assertDatabaseHas('reservation_charges', [
        'reservation_id' => $reservation->id,
        'charge_type' => 'damage',
        'amount' => '1000.00',
    ]);
    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'kind' => 'deposit_refund',
        'amount' => '3000.00',
    ]);
    $this->assertDatabaseCount('deposit_deductions', 3);
    $this->assertDatabaseHas('deposit_deductions', ['amount' => '400.00']);
    $this->assertDatabaseHas('deposit_deductions', ['amount' => '600.00']);
    $this->assertDatabaseHas('deposit_deductions', ['amount' => '1000.00']);
    $this->assertDatabaseMissing('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
    $this->assertDatabaseHas('reservation_status_history', [
        'reservation_id' => $reservation->id,
        'from_status' => 'active',
        'to_status' => 'completed',
    ]);
});

test('a return more than the extra-day threshold is charged using the snapshotted daily rate', function () {
    $this->travelTo('2030-04-11 09:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = createPaidConfirmedReservation(
        createReservationVehicle(),
        $customer,
        $staff,
        '2030-04-11 09:00:00',
        '2030-04-12 09:00:00',
    );

    $this->actingAs($staff)
        ->post(route('staff.reservations.pickup', $reservation), moduleSixPickupPayload())
        ->assertRedirect();

    $this->travelTo('2030-04-12 13:01:00');

    $this->actingAs($staff)
        ->post(route('staff.reservations.return', $reservation), moduleSixReturnPayload([
            'deposit_refund_method' => 'cash',
        ]))
        ->assertRedirect();

    $this->assertDatabaseHas('reservation_charges', [
        'reservation_id' => $reservation->id,
        'charge_type' => 'late',
        'amount' => '1500.00',
    ]);
});

test('a return exactly at the extra-day threshold still uses hourly late fees after the grace period', function () {
    $this->travelTo('2030-04-11 09:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = createPaidConfirmedReservation(
        createReservationVehicle(),
        $customer,
        $staff,
        '2030-04-11 09:00:00',
        '2030-04-12 09:00:00',
    );

    $this->actingAs($staff)
        ->post(route('staff.reservations.pickup', $reservation), moduleSixPickupPayload())
        ->assertRedirect();

    $this->travelTo('2030-04-12 13:00:00');

    $this->actingAs($staff)
        ->post(route('staff.reservations.return', $reservation), moduleSixReturnPayload([
            'deposit_refund_method' => 'cash',
        ]))
        ->assertRedirect();

    $this->assertDatabaseHas('reservation_charges', [
        'reservation_id' => $reservation->id,
        'charge_type' => 'late',
        'amount' => '600.00',
    ]);
});

test('return fuel mismatches require a separately itemized fuel charge', function () {
    $this->travelTo('2030-04-11 09:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = createPaidConfirmedReservation(
        createReservationVehicle(),
        $customer,
        $staff,
        '2030-04-11 09:00:00',
        '2030-04-12 09:00:00',
    );

    $this->actingAs($staff)
        ->post(route('staff.reservations.pickup', $reservation), moduleSixPickupPayload())
        ->assertRedirect();

    $this->travelTo('2030-04-12 09:00:00');
    $this->actingAs($staff)
        ->from(route('staff.reservations.show', $reservation))
        ->post(
            route('staff.reservations.return', $reservation),
            moduleSixReturnPayload(['fuel_level' => 6]),
        )
        ->assertRedirect(route('staff.reservations.show', $reservation))
        ->assertSessionHasErrors('charges');

    expect($reservation->fresh()->status)->toBe('active');
    $this->assertDatabaseMissing('rental_events', [
        'reservation_id' => $reservation->id,
        'event_type' => 'return',
    ]);
    $this->assertDatabaseHas('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
    $this->assertDatabaseCount('reservation_charges', 0);
});

test('excess return charges remain collectible after the deposit is exhausted', function () {
    $this->travelTo('2030-04-11 09:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = createPaidConfirmedReservation(
        createReservationVehicle(),
        $customer,
        $staff,
        '2030-04-11 09:00:00',
        '2030-04-12 09:00:00',
    );

    $this->actingAs($staff)
        ->post(route('staff.reservations.pickup', $reservation), moduleSixPickupPayload())
        ->assertRedirect();

    $this->travelTo('2030-04-12 09:00:00');
    $this->actingAs($staff)
        ->post(route('staff.reservations.return', $reservation), moduleSixReturnPayload([
            'charges' => [[
                'charge_type' => 'damage',
                'description' => 'Replacement part and labor.',
                'amount' => '6000.00',
            ]],
        ]))
        ->assertRedirect();

    expect(app(ReservationWorkflowService::class)->outstandingChargeAmount($reservation->fresh()))
        ->toBe('1000.00');

    $this->actingAs($staff)
        ->from(route('staff.reservations.show', $reservation))
        ->post(route('staff.reservations.charge-payments.store', $reservation), [
            'amount' => '1000.01',
            'method' => 'cash',
        ])
        ->assertRedirect(route('staff.reservations.show', $reservation))
        ->assertSessionHasErrors('amount');

    $this->assertDatabaseCount('payments', 3);

    $this->actingAs($staff)
        ->post(route('staff.reservations.charge-payments.store', $reservation), [
            'amount' => '1000.00',
            'method' => 'cash',
        ])
        ->assertRedirect();

    expect(app(ReservationWorkflowService::class)->outstandingChargeAmount($reservation->fresh()))
        ->toBe('0.00');
    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'kind' => 'charge_payment',
        'amount' => '1000.00',
    ]);
    $this->assertDatabaseCount('payments', 4);
});

test('staff can replace an upcoming vehicle after customer agreement while preserving snapshots', function () {
    $this->travelTo('2030-04-10 08:00:00');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $originalVehicle = createReservationVehicle();
    $replacementVehicle = createReservationVehicle();
    $reservation = createReservationBlock(
        $originalVehicle,
        $customer,
        '2030-04-20 09:00:00',
        '2030-04-21 09:00:00',
    );

    $this->actingAs($staff)
        ->patch(route('staff.reservations.vehicle.update', $reservation), [
            'vehicle_id' => $replacementVehicle->id,
            'reason' => 'The original vehicle needs unplanned maintenance.',
        ])
        ->assertSessionHasErrors('customer_agreed');

    $this->actingAs($staff)
        ->patch(route('staff.reservations.vehicle.update', $reservation), [
            'vehicle_id' => $replacementVehicle->id,
            'reason' => 'The original vehicle needs unplanned maintenance.',
            'customer_agreed' => '1',
        ])
        ->assertRedirect(route('staff.reservations.show', $reservation));

    expect($reservation->fresh()->vehicle_id)->toBe($replacementVehicle->id)
        ->and($reservation->fresh()->rental_fee)->toBe('1500.00')
        ->and($reservation->fresh()->daily_rate_snapshot)->toBe('1500.00')
        ->and($reservation->fresh()->security_deposit_snapshot)->toBe('5000.00');

    $this->assertDatabaseHas('vehicle_booking_blocks', [
        'reservation_id' => $reservation->id,
        'vehicle_id' => $replacementVehicle->id,
        'blocked_start_at' => '2030-04-20 09:00:00',
        'blocked_end_at' => '2030-04-21 12:00:00',
    ]);

    $auditLog = AuditLog::query()
        ->where('action', 'reservation.vehicle_replaced')
        ->firstOrFail();

    expect($auditLog->old_values)->toBe(['vehicle_id' => $originalVehicle->id])
        ->and($auditLog->new_values)->toBe([
            'vehicle_id' => $replacementVehicle->id,
            'reason' => 'The original vehicle needs unplanned maintenance.',
            'customer_agreed' => true,
            'price_snapshots_preserved' => true,
        ]);
});

test('staff cannot replace a vehicle with an overlapping reservation', function () {
    $this->travelTo('2030-04-10 08:00:00');
    $customer = createReservationUser('customer');
    $otherCustomer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $originalVehicle = createReservationVehicle();
    $replacementVehicle = createReservationVehicle();
    $reservation = createReservationBlock(
        $originalVehicle,
        $customer,
        '2030-04-20 09:00:00',
        '2030-04-21 09:00:00',
    );
    createReservationBlock(
        $replacementVehicle,
        $otherCustomer,
        '2030-04-20 12:00:00',
        '2030-04-21 12:00:00',
    );

    $this->actingAs($staff)
        ->patch(route('staff.reservations.vehicle.update', $reservation), [
            'vehicle_id' => $replacementVehicle->id,
            'reason' => 'The original vehicle needs unplanned maintenance.',
            'customer_agreed' => '1',
        ])
        ->assertSessionHasErrors('vehicle_id');

    expect($reservation->fresh()->vehicle_id)->toBe($originalVehicle->id);

    $this->assertDatabaseHas('vehicle_booking_blocks', [
        'reservation_id' => $reservation->id,
        'vehicle_id' => $originalVehicle->id,
    ]);
});

test('return remains active and retains its booking block until the deposit refund method is provided', function () {
    $this->travelTo('2030-04-11 09:00:00');
    Storage::fake('local');
    $customer = createReservationUser('customer');
    $staff = createReservationUser('staff');
    $reservation = createPaidConfirmedReservation(
        createReservationVehicle(),
        $customer,
        $staff,
        '2030-04-11 09:00:00',
        '2030-04-12 09:00:00',
    );

    $this->actingAs($staff)
        ->post(route('staff.reservations.pickup', $reservation), moduleSixPickupPayload())
        ->assertRedirect();

    $this->travelTo('2030-04-12 09:00:00');
    $this->actingAs($staff)
        ->from(route('staff.reservations.show', $reservation))
        ->post(
            route('staff.reservations.return', $reservation),
            moduleSixReturnPayload(),
        )
        ->assertRedirect(route('staff.reservations.show', $reservation))
        ->assertSessionHasErrors('deposit_refund_method');

    expect($reservation->fresh()->status)->toBe('active');
    $this->assertDatabaseMissing('rental_events', [
        'reservation_id' => $reservation->id,
        'event_type' => 'return',
    ]);
    $this->assertDatabaseHas('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
    expect(Storage::disk('local')->allFiles('rental-event-photos'))->toHaveCount(1);

    $this->actingAs($staff)
        ->post(route('staff.reservations.return', $reservation), moduleSixReturnPayload([
            'deposit_refund_method' => 'cash',
        ]))
        ->assertRedirect();

    expect($reservation->fresh()->status)->toBe('completed');
    $this->assertDatabaseMissing('vehicle_booking_blocks', ['reservation_id' => $reservation->id]);
});

/**
 * @return array<string, mixed>
 */
function moduleSixPickupPayload(array $overrides = []): array
{
    return array_replace([
        'odometer' => 1000,
        'fuel_level' => 7,
        'damage_notes' => 'No additional damage noted.',
        'notes' => 'Keys and documents handed over.',
        'photos' => [UploadedFile::fake()->image('pickup-inspection.jpg')],
        'balance_method' => 'cash',
        'balance_reference' => null,
        'deposit_method' => 'cash',
        'deposit_reference' => null,
    ], $overrides);
}

/**
 * @return array<string, mixed>
 */
function moduleSixReturnPayload(array $overrides = []): array
{
    return array_replace([
        'odometer' => 1025,
        'fuel_level' => 7,
        'damage_notes' => null,
        'notes' => null,
        'photos' => [UploadedFile::fake()->image('return-inspection.jpg')],
        'charges' => [],
    ], $overrides);
}

function createReservationUser(string $role): User
{
    Role::findOrCreate($role, 'web');

    $user = User::factory()->create();
    $user->assignRole($role);

    return $user;
}

function createReservationVehicle(): Vehicle
{
    $category = VehicleCategory::create([
        'name' => 'Reservation category '.fake()->unique()->numerify('###'),
        'slug' => 'reservation-'.fake()->unique()->numerify('###'),
        'default_daily_rate' => '1500.00',
        'default_security_deposit' => '5000.00',
    ]);

    return Vehicle::create([
        'category_id' => $category->id,
        'name' => 'Reservation Sedan',
        'plate_number' => 'RS-'.fake()->unique()->numerify('####'),
        'vin' => null,
        'make' => 'Toyota',
        'model' => 'Corolla',
        'year' => 2025,
        'color' => 'White',
        'seats' => 5,
        'transmission' => 'automatic',
        'current_mileage' => 1000,
        'status' => 'available',
        'daily_rate' => '1500.00',
        'security_deposit' => '5000.00',
    ]);
}

/**
 * @return array<string, mixed>
 */
function reservationPayload(array $overrides = []): array
{
    return array_replace([
        'pickup_at' => '2030-04-11T09:00',
        'return_at' => '2030-04-12T09:01',
        'phone' => '09171234567',
        'date_of_birth' => '1990-04-10',
        'address' => '12 Sample Street',
        'license_expires_at' => '2030-04-12',
        'drivers_license' => UploadedFile::fake()->image('license.jpg'),
        'secondary_id' => UploadedFile::fake()->image('secondary-id.png'),
    ], $overrides);
}

function submitReservationForTest(
    LaravelTestCase $test,
    User $customer,
    Vehicle $vehicle,
    array $overrides = [],
): Reservation {
    $test->actingAs($customer)
        ->post(route('customer.reservations.store', $vehicle), reservationPayload($overrides))
        ->assertRedirect();

    return Reservation::query()
        ->where('customer_id', $customer->id)
        ->latest('id')
        ->firstOrFail();
}

function createReservationRecord(
    Vehicle $vehicle,
    User $customer,
    string $status,
    string $pickupAt = '2030-04-11 09:00:00',
    string $returnAt = '2030-04-12 09:00:00',
): Reservation {
    return Reservation::create([
        'customer_id' => $customer->id,
        'vehicle_id' => $vehicle->id,
        'status' => $status,
        'pickup_at' => $pickupAt,
        'expected_return_at' => $returnAt,
        'rented_periods' => 1,
        'customer_age_at_booking' => 30,
        'rental_fee' => '1500.00',
        'daily_rate_snapshot' => '1500.00',
        'down_payment_percent_snapshot' => '30.00',
        'down_payment_amount_snapshot' => '450.00',
        'security_deposit_snapshot' => '5000.00',
        'minimum_age_snapshot' => 21,
        'down_payment_due_hours_snapshot' => 24,
        'cancellation_refund_hours_snapshot' => 48,
        'no_show_after_hours_snapshot' => 3,
        'pickup_grace_minutes_snapshot' => 60,
        'hourly_late_fee_snapshot' => '200.00',
        'extra_day_threshold_hours_snapshot' => 4,
        'vehicle_gap_hours_snapshot' => 3,
    ]);
}

function createReservationBlock(
    Vehicle $vehicle,
    User $customer,
    string $pickupAt = '2030-04-11 08:00:00',
    string $returnAt = '2030-04-11 12:00:00',
): Reservation {
    $reservation = createReservationRecord($vehicle, $customer, 'confirmed', $pickupAt, $returnAt);

    VehicleBookingBlock::create([
        'reservation_id' => $reservation->id,
        'vehicle_id' => $vehicle->id,
        'blocked_start_at' => $pickupAt,
        'blocked_end_at' => CarbonImmutable::parse($returnAt)->addHours(3),
    ]);

    return $reservation;
}

function createPaidConfirmedReservation(
    Vehicle $vehicle,
    User $customer,
    User $staff,
    string $pickupAt,
    string $returnAt,
): Reservation {
    $reservation = createReservationRecord($vehicle, $customer, 'confirmed', $pickupAt, $returnAt);

    Payment::create([
        'reservation_id' => $reservation->id,
        'recorded_by' => $staff->id,
        'kind' => 'down_payment',
        'method' => 'cash',
        'amount' => '450.00',
        'paid_at' => now(),
    ]);

    VehicleBookingBlock::create([
        'reservation_id' => $reservation->id,
        'vehicle_id' => $vehicle->id,
        'blocked_start_at' => $reservation->pickup_at,
        'blocked_end_at' => $reservation->expected_return_at->copy()->addHours(3),
    ]);

    return $reservation;
}

function createAwaitingPaymentReservation(
    Vehicle $vehicle,
    User $customer,
    string $dueAt = '2030-04-11 08:00:00',
): Reservation {
    $reservation = createReservationRecord($vehicle, $customer, 'awaiting_down_payment');
    $reservation->update([
        'approved_at' => '2030-04-10 08:00:00',
        'down_payment_due_at' => $dueAt,
    ]);

    VehicleBookingBlock::create([
        'reservation_id' => $reservation->id,
        'vehicle_id' => $vehicle->id,
        'blocked_start_at' => $reservation->pickup_at,
        'blocked_end_at' => $reservation->expected_return_at->copy()->addHours(3),
    ]);

    return $reservation;
}

/**
 * @return array<string, mixed>
 */
function paymentProofPayload(array $overrides = []): array
{
    return array_replace([
        'method' => 'e_wallet',
        'reference' => 'GC-TRANSFER-1001',
        'proof' => UploadedFile::fake()->image('gcash-receipt.png'),
    ], $overrides);
}

function enableCustomerTransferChannels(): void
{
    config([
        'payment.channels.gcash.enabled' => true,
        'payment.channels.gcash.account_name' => 'Drivent Rentals',
        'payment.channels.gcash.account_number' => '09170000000',
    ]);
}

function submitPaymentProofForTest(
    LaravelTestCase $test,
    User $customer,
    Reservation $reservation,
): PaymentSubmission {
    $test->actingAs($customer)
        ->post(
            route('customer.reservations.payment-submissions.store', $reservation),
            paymentProofPayload(),
        )
        ->assertRedirect();

    return $reservation->paymentSubmissions()->latest('id')->firstOrFail();
}

function verifyReservationDocuments(
    LaravelTestCase $test,
    User $staff,
    Reservation $reservation,
): void {
    foreach ($reservation->documents as $document) {
        $test->actingAs($staff)
            ->patch(route('staff.reservations.documents.update', [$reservation, $document]), [
                'verification_status' => 'verified',
                'reason' => 'Document details are clear and match the customer.',
            ])
            ->assertRedirect();
    }
}
