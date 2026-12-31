<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Http\Requests\CancelReservationByBusinessRequest;
use App\Http\Requests\RecordRentalPickupRequest;
use App\Http\Requests\RecordRentalReturnRequest;
use App\Http\Requests\RecordReservationChargePaymentRequest;
use App\Http\Requests\RejectPaymentSubmissionRequest;
use App\Http\Requests\RejectReservationRequest;
use App\Http\Requests\ReviewReservationDocumentRequest;
use App\Http\Requests\StoreReservationPaymentRequest;
use App\Models\DepositDeduction;
use App\Models\Payment;
use App\Models\PaymentSubmission;
use App\Models\RentalEvent;
use App\Models\RentalEventPhoto;
use App\Models\Reservation;
use App\Models\ReservationCharge;
use App\Models\ReservationDocument;
use App\Models\ReservationMessage;
use App\Models\Vehicle;
use App\Services\ReservationWorkflowService;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use ZipArchive;

class ReservationController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(Reservation::STATUSES)],
        ]);

        $reservations = Reservation::query()
            ->with([
                'customer:id,name,email',
                'vehicle:id,name,make,model,year',
            ])
            ->when($filters['status'] ?? null, fn ($query, string $status) => $query->where('status', $status))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('staff/reservations/index', [
            'reservations' => $reservations,
            'filters' => ['status' => (string) ($filters['status'] ?? '')],
            'statuses' => Reservation::STATUSES,
        ]);
    }

    public function show(Reservation $reservation, ReservationWorkflowService $workflow): Response
    {
        $reservation->load([
            'customer:id,name,email',
            'customer.customerProfile:user_id,phone,date_of_birth,address',
            'vehicle:id,name,make,model,year,plate_number,current_mileage',
            'documents:id,reservation_id,uploaded_by,document_type,original_name,mime_type,size_bytes,verification_status,expires_at,verified_by,verified_at,rejection_reason,verification_note',
            'documents.verifiedBy:id,name',
            'statusHistory.changedBy:id,name',
            'payments.recordedBy:id,name',
            'paymentSubmissions.submittedBy:id,name',
            'paymentSubmissions.reviewedBy:id,name',
            'rentalEvents.recordedBy:id,name',
            'rentalEvents.photos',
            'charges.createdBy:id,name',
            'charges.depositDeductions.recordedBy:id,name',
            'messages.sender:id,name',
        ]);

        $canReplaceVehicle = in_array(
            $reservation->status,
            ['awaiting_down_payment', 'confirmed'],
            true,
        ) && $reservation->pickup_at->isFuture()
            && $reservation->bookingBlock()->exists();

        return Inertia::render('staff/reservations/show', [
            'reservation' => [
                'id' => $reservation->id,
                'status' => $reservation->status,
                'pickup_at' => $reservation->pickup_at->toDateTimeString(),
                'expected_return_at' => $reservation->expected_return_at->toDateTimeString(),
                'rented_periods' => $reservation->rented_periods,
                'customer_age_at_booking' => $reservation->customer_age_at_booking,
                'rental_fee' => $reservation->rental_fee,
                'daily_rate_snapshot' => $reservation->daily_rate_snapshot,
                'down_payment_percent_snapshot' => $reservation->down_payment_percent_snapshot,
                'down_payment_amount_snapshot' => $reservation->down_payment_amount_snapshot,
                'security_deposit_snapshot' => $reservation->security_deposit_snapshot,
                'down_payment_due_at' => $reservation->down_payment_due_at?->toDateTimeString(),
                'customer' => [
                    'name' => $reservation->customer->name,
                    'email' => $reservation->customer->email,
                    'phone' => $reservation->customer->customerProfile?->phone,
                    'date_of_birth' => $reservation->customer->customerProfile?->date_of_birth?->toDateString(),
                    'address' => $reservation->customer->customerProfile?->address,
                ],
                'vehicle' => [
                    'id' => $reservation->vehicle->id,
                    'name' => $reservation->vehicle->name,
                    'make' => $reservation->vehicle->make,
                    'model' => $reservation->vehicle->model,
                    'year' => $reservation->vehicle->year,
                    'plate_number' => $reservation->vehicle->plate_number,
                    'current_mileage' => $reservation->vehicle->current_mileage,
                ],
                'documents' => $reservation->documents->map(fn (ReservationDocument $document): array => [
                    'id' => $document->id,
                    'document_type' => $document->document_type,
                    'original_name' => $document->original_name,
                    'mime_type' => $document->mime_type,
                    'size_bytes' => $document->size_bytes,
                    'verification_status' => $document->verification_status,
                    'expires_at' => $document->expires_at?->toDateString(),
                    'verified_by' => $document->verifiedBy?->name,
                    'verified_at' => $document->verified_at?->toDateTimeString(),
                    'rejection_reason' => $document->rejection_reason,
                    'verification_note' => $document->verification_note,
                    'download_url' => route('reservation-documents.show', $document),
                ])->all(),
                'status_history' => $reservation->statusHistory->map(fn ($history): array => [
                    'from_status' => $history->from_status,
                    'to_status' => $history->to_status,
                    'reason' => $history->reason,
                    'created_at' => $history->created_at?->toDateTimeString(),
                    'changed_by' => $history->changedBy?->name,
                ])->all(),
                'payments' => $reservation->payments->map(fn (Payment $payment): array => [
                    'id' => $payment->id,
                    'kind' => $payment->kind,
                    'method' => $payment->method,
                    'amount' => $payment->amount,
                    'reference' => $payment->reference,
                    'notes' => $payment->notes,
                    'proof_url' => $payment->proof_path !== null ? route('payment-proofs.show', $payment) : null,
                    'proof_mime_type' => $payment->proof_mime_type,
                    'paid_at' => $payment->paid_at->toDateTimeString(),
                    'recorded_by' => $payment->recordedBy->name,
                ])->all(),
                'payment_submissions' => $reservation->paymentSubmissions
                    ->sortByDesc('submitted_at')
                    ->map(fn (PaymentSubmission $submission): array => [
                        'id' => $submission->id,
                        'method' => $submission->method,
                        'amount' => $submission->amount,
                        'reference' => $submission->reference,
                        'status' => $submission->status,
                        'submitted_at' => $submission->submitted_at->toDateTimeString(),
                        'submitted_by' => $submission->submittedBy->name,
                        'reviewed_by' => $submission->reviewedBy?->name,
                        'reviewed_at' => $submission->reviewed_at?->toDateTimeString(),
                        'rejection_reason' => $submission->rejection_reason,
                        'proof_url' => route('payment-submission-proofs.show', $submission),
                    ])->values()->all(),
                'rental_events' => $reservation->rentalEvents
                    ->sortBy('occurred_at')
                    ->map(fn (RentalEvent $event): array => [
                        'id' => $event->id,
                        'event_type' => $event->event_type,
                        'occurred_at' => $event->occurred_at->toDateTimeString(),
                        'odometer' => $event->odometer,
                        'fuel_level' => $event->fuel_level,
                        'damage_notes' => $event->damage_notes,
                        'notes' => $event->notes,
                        'recorded_by' => $event->recordedBy->name,
                        'photos' => $event->photos->map(fn (RentalEventPhoto $photo): array => [
                            'id' => $photo->id,
                            'download_url' => route('rental-event-photos.show', $photo),
                        ])->all(),
                    ])->values()->all(),
                'charges' => $reservation->charges
                    ->sortBy('id')
                    ->map(fn (ReservationCharge $charge): array => [
                        'id' => $charge->id,
                        'charge_type' => $charge->charge_type,
                        'description' => $charge->description,
                        'amount' => $charge->amount,
                        'charged_at' => $charge->charged_at->toDateTimeString(),
                        'created_by' => $charge->createdBy->name,
                        'deposit_deductions' => $charge->depositDeductions
                            ->map(fn (DepositDeduction $deduction): array => [
                                'amount' => $deduction->amount,
                                'recorded_by' => $deduction->recordedBy->name,
                            ])->all(),
                    ])->values()->all(),
                'messages' => $reservation->messages
                    ->sortBy('id')
                    ->map(fn (ReservationMessage $message): array => [
                        'id' => $message->id,
                        'sender_id' => $message->sender_id,
                        'sender_name' => $message->sender->name,
                        'is_me' => $message->sender_id === auth()->id(),
                        'body' => $message->body,
                        'created_at' => $message->created_at?->toDateTimeString(),
                    ])->values()->all(),
            ],
            'canApprove' => $reservation->status === 'pending',
            'canRecordDownPayment' => $reservation->status === 'awaiting_down_payment'
                && ($reservation->down_payment_due_at?->isFuture() ?? false)
                && $reservation->paymentSubmissions->where('status', 'pending')->isEmpty(),
            'downPaymentPaidAmount' => $workflow->downPaymentPaidAmount($reservation),
            'refundableDownPaymentAmount' => $workflow->refundableDownPaymentAmount($reservation),
            'canCancelByBusiness' => in_array(
                $reservation->status,
                ['awaiting_down_payment', 'confirmed'],
                true,
            ) && $reservation->pickup_at->isFuture(),
            'canReplaceVehicle' => $canReplaceVehicle,
            'replacementVehicles' => $canReplaceVehicle ? Vehicle::query()
                ->where('status', 'available')
                ->where('id', '<>', $reservation->vehicle_id)
                ->orderBy('name')
                ->get(['id', 'name', 'make', 'model', 'year'])
                ->map(fn (Vehicle $vehicle): array => [
                    'id' => $vehicle->id,
                    'name' => $vehicle->name,
                    'make' => $vehicle->make,
                    'model' => $vehicle->model,
                    'year' => $vehicle->year,
                ])
                ->all() : [],
            'canRecordPickup' => $reservation->status === 'confirmed'
                && $reservation->rentalEvents->isEmpty(),
            'canRecordReturn' => $reservation->status === 'active'
                && $reservation->rentalEvents->contains('event_type', 'pickup')
                && ! $reservation->rentalEvents->contains('event_type', 'return'),
            'canRecordChargePayment' => $reservation->status === 'completed'
                && $workflow->outstandingChargeAmount($reservation) !== '0.00',
            'balanceDueAmount' => $workflow->balanceDueAmount($reservation),
            'securityDepositDueAmount' => $workflow->securityDepositDueAmount($reservation),
            'securityDepositHeldAmount' => $workflow->securityDepositHeldAmount($reservation),
            'outstandingChargeAmount' => $workflow->outstandingChargeAmount($reservation),
        ]);
    }

    public function approve(
        Reservation $reservation,
        Request $request,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        $workflow->approve($reservation, $request->user());

        return to_route('staff.reservations.show', $reservation)
            ->with('success', 'Reservation approved and vehicle availability held.');
    }

    public function reject(
        RejectReservationRequest $request,
        Reservation $reservation,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        $workflow->reject($reservation, $request->user(), $request->validated('reason'));

        return to_route('staff.reservations.show', $reservation)
            ->with('success', 'Reservation rejected.');
    }

    public function storePayment(
        StoreReservationPaymentRequest $request,
        Reservation $reservation,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        $payment = $workflow->recordPayment(
            $reservation,
            $request->user(),
            $request->validated(),
        );

        return to_route('staff.reservations.show', $reservation)
            ->with('success', $payment->kind === 'refund' ? 'Refund recorded.' : 'Down payment recorded.');
    }

    public function recordPickup(
        RecordRentalPickupRequest $request,
        Reservation $reservation,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        $workflow->recordPickup($reservation, $request->user(), $request->validated());

        return to_route('staff.reservations.show', $reservation)
            ->with('success', 'Pickup inspection recorded and rental started.');
    }

    public function recordReturn(
        RecordRentalReturnRequest $request,
        Reservation $reservation,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        $workflow->recordReturn($reservation, $request->user(), $request->validated());

        return to_route('staff.reservations.show', $reservation)
            ->with('success', 'Return inspection recorded and rental completed.');
    }

    public function storeChargePayment(
        RecordReservationChargePaymentRequest $request,
        Reservation $reservation,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        $workflow->recordChargePayment($reservation, $request->user(), $request->validated());

        return to_route('staff.reservations.show', $reservation)
            ->with('success', 'Outstanding return charge payment recorded.');
    }

    public function approvePaymentSubmission(
        Request $request,
        Reservation $reservation,
        PaymentSubmission $paymentSubmission,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        abort_unless($paymentSubmission->reservation_id === $reservation->id, 404);
        $workflow->approvePaymentSubmission($paymentSubmission, $request->user());

        return to_route('staff.reservations.show', $reservation)
            ->with('success', 'Transfer verified and down payment recorded.');
    }

    public function rejectPaymentSubmission(
        RejectPaymentSubmissionRequest $request,
        Reservation $reservation,
        PaymentSubmission $paymentSubmission,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        abort_unless($paymentSubmission->reservation_id === $reservation->id, 404);
        $workflow->rejectPaymentSubmission(
            $paymentSubmission,
            $request->user(),
            $request->validated('reason'),
        );

        return to_route('staff.reservations.show', $reservation)
            ->with('success', 'Payment proof rejected.');
    }

    public function cancelByBusiness(
        CancelReservationByBusinessRequest $request,
        Reservation $reservation,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        $workflow->cancelByBusiness(
            $reservation,
            $request->user(),
            $request->validated('reason'),
        );

        return to_route('staff.reservations.show', $reservation)
            ->with('success', 'Reservation cancelled by the business.');
    }

    public function replaceVehicle(
        Request $request,
        Reservation $reservation,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        $validated = $request->validate([
            'vehicle_id' => ['required', 'integer', Rule::exists('vehicles', 'id')],
            'reason' => ['required', 'string', 'max:500'],
            'customer_agreed' => ['accepted'],
        ]);

        $workflow->replaceVehicle(
            $reservation,
            $request->user(),
            (int) $validated['vehicle_id'],
            $validated['reason'],
        );

        return to_route('staff.reservations.show', $reservation)
            ->with('success', 'Replacement vehicle saved. The original reservation price snapshots were kept.');
    }

    public function updateDocument(
        ReviewReservationDocumentRequest $request,
        Reservation $reservation,
        ReservationDocument $document,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        abort_unless($document->reservation_id === $reservation->id, 404);
        $validated = $request->validated();

        $workflow->reviewDocument(
            $document,
            $request->user(),
            $validated['verification_status'],
            $validated['reason'],
        );

        return to_route('staff.reservations.show', $reservation)
            ->with('success', 'Document review saved.');
    }

    public function storeMessage(Request $request, Reservation $reservation): RedirectResponse
    {
        $validated = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $reservation->messages()->create([
            'sender_id' => $request->user()->id,
            'body' => $validated['body'],
        ]);

        return back()->with('success', 'Message sent.');
    }

    public function downloadArchive(Reservation $reservation): BinaryFileResponse
    {
        $reservation->load([
            'customer:id,name,email',
            'vehicle:id,name,make,model,year,plate_number',
            'documents',
            'paymentSubmissions',
            'rentalEvents.photos',
        ]);

        $zipPath = tempnam(sys_get_temp_dir(), 'drivent_res_');
        if ($zipPath === false) {
            throw new RuntimeException('Unable to create temporary archive file.');
        }

        $zip = new ZipArchive;
        if ($zip->open($zipPath, ZipArchive::OVERWRITE | ZipArchive::CREATE) !== true) {
            throw new RuntimeException('Unable to open ZIP archive for writing.');
        }

        $summary = implode("\n", [
            "Drivent Reservation #{$reservation->id}",
            "Status: {$reservation->status}",
            "Customer: {$reservation->customer->name} ({$reservation->customer->email})",
            "Vehicle: {$reservation->vehicle->year} {$reservation->vehicle->name} ({$reservation->vehicle->plate_number})",
            "Pickup: {$reservation->pickup_at->toDateTimeString()}",
            "Expected Return: {$reservation->expected_return_at->toDateTimeString()}",
            "Rental Fee: PHP {$reservation->rental_fee}",
            "Down Payment: PHP {$reservation->down_payment_amount_snapshot}",
            "Security Deposit: PHP {$reservation->security_deposit_snapshot}",
        ]);
        $zip->addFromString('reservation-summary.txt', $summary);

        /** @var FilesystemAdapter $localDisk */
        $localDisk = Storage::disk('local');

        foreach ($reservation->documents as $doc) {
            if ($doc->disk === 'local' && $localDisk->exists($doc->path)) {
                $zip->addFile(
                    $localDisk->path($doc->path),
                    "documents/{$doc->id}_{$doc->document_type}_{$doc->original_name}",
                );
            }
        }

        foreach ($reservation->paymentSubmissions as $submission) {
            if ($submission->disk === 'local' && $localDisk->exists($submission->path)) {
                $zip->addFile(
                    $localDisk->path($submission->path),
                    "payment-proofs/{$submission->id}_{$submission->method}_{$submission->original_name}",
                );
            }
        }

        foreach ($reservation->payments as $payment) {
            if ($payment->proof_disk === 'local' && is_string($payment->proof_path) && $localDisk->exists($payment->proof_path)) {
                $name = $payment->proof_original_name ?? basename($payment->proof_path);
                $zip->addFile(
                    $localDisk->path($payment->proof_path),
                    "refund-proofs/{$payment->id}_{$payment->method}_{$name}",
                );
            }
        }

        foreach ($reservation->rentalEvents as $event) {
            foreach ($event->photos as $photo) {
                if ($photo->disk === 'local' && $localDisk->exists($photo->path)) {
                    $zip->addFile(
                        $localDisk->path($photo->path),
                        "inspections/{$event->event_type}_{$photo->id}_".basename($photo->path),
                    );
                }
            }
        }

        $zip->close();

        return response()
            ->download($zipPath, "reservation-{$reservation->id}-files.zip")
            ->deleteFileAfterSend(true);
    }
}
