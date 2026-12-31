<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\DepositDeduction;
use App\Models\Payment;
use App\Models\PaymentSubmission;
use App\Models\RentalEvent;
use App\Models\Reservation;
use App\Models\ReservationCharge;
use App\Models\ReservationDocument;
use App\Models\ReservationStatusHistory;
use App\Models\User;
use App\Models\Vehicle;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class ReservationWorkflowService
{
    public function __construct(
        private readonly VehicleAvailabilityService $availability,
        private readonly RentalSettings $settings,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function submit(User $customer, Vehicle $vehicle, array $data): Reservation
    {
        $pickupAt = CarbonImmutable::parse($data['pickup_at']);
        $returnAt = CarbonImmutable::parse($data['return_at']);
        $dateOfBirth = CarbonImmutable::parse($data['date_of_birth']);
        $licenseExpiresAt = CarbonImmutable::parse($data['license_expires_at'])->startOfDay();
        $ageAtBooking = $dateOfBirth->age;
        $rentalSettings = $this->settings->all();
        $minimumAge = (int) $rentalSettings['minimum_age'];

        if ($ageAtBooking < $minimumAge) {
            throw ValidationException::withMessages([
                'date_of_birth' => 'You must meet the minimum age requirement to rent a vehicle.',
            ]);
        }

        if ($licenseExpiresAt->lt($returnAt->startOfDay())) {
            throw ValidationException::withMessages([
                'license_expires_at' => 'Your driver\'s license must be valid through the return date.',
            ]);
        }

        $storedPaths = [];

        try {
            return DB::transaction(function () use (
                $customer,
                $vehicle,
                $data,
                $pickupAt,
                $returnAt,
                $dateOfBirth,
                $ageAtBooking,
                $minimumAge,
                $rentalSettings,
                $licenseExpiresAt,
                &$storedPaths,
            ): Reservation {
                $lockedVehicle = Vehicle::query()
                    ->whereKey($vehicle->getKey())
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($lockedVehicle->status !== 'available') {
                    throw ValidationException::withMessages([
                        'vehicle' => 'This vehicle is not available for bookings.',
                    ]);
                }

                if ($this->availability->hasConflictForVehicle(
                    (int) $lockedVehicle->getKey(),
                    $pickupAt,
                    $returnAt,
                )) {
                    throw ValidationException::withMessages([
                        'vehicle' => 'This vehicle is unavailable for the selected dates.',
                    ]);
                }

                $customer->customerProfile()->updateOrCreate([], [
                    'phone' => $data['phone'],
                    'date_of_birth' => $dateOfBirth->toDateString(),
                    'address' => $data['address'],
                ]);

                $rentedPeriods = $this->rentedPeriods($pickupAt, $returnAt);
                $dailyRateCents = $this->decimalToMinorUnits((string) $lockedVehicle->daily_rate);
                $rentalFeeCents = $dailyRateCents * $rentedPeriods;
                if ($rentalFeeCents > 999999999999) {
                    throw ValidationException::withMessages([
                        'return_at' => 'The calculated rental fee exceeds the supported amount.',
                    ]);
                }

                $downPaymentPercentBasisPoints = $this->decimalToMinorUnits(
                    (string) $rentalSettings['down_payment_percent'],
                );
                $downPaymentCents = $this->percentageOfMinorUnits(
                    $rentalFeeCents,
                    $downPaymentPercentBasisPoints,
                );

                $reservation = Reservation::create([
                    'customer_id' => $customer->id,
                    'vehicle_id' => $lockedVehicle->id,
                    'status' => 'pending',
                    'pickup_at' => $pickupAt,
                    'expected_return_at' => $returnAt,
                    'rented_periods' => $rentedPeriods,
                    'customer_age_at_booking' => $ageAtBooking,
                    'rental_fee' => $this->minorUnitsToDecimal($rentalFeeCents),
                    'daily_rate_snapshot' => $lockedVehicle->daily_rate,
                    'down_payment_percent_snapshot' => $rentalSettings['down_payment_percent'],
                    'down_payment_amount_snapshot' => $this->minorUnitsToDecimal($downPaymentCents),
                    'security_deposit_snapshot' => $lockedVehicle->security_deposit,
                    'minimum_age_snapshot' => $minimumAge,
                    'down_payment_due_hours_snapshot' => (int) $rentalSettings['down_payment_due_hours'],
                    'cancellation_refund_hours_snapshot' => (int) $rentalSettings['cancellation_refund_hours'],
                    'no_show_after_hours_snapshot' => (int) $rentalSettings['no_show_after_hours'],
                    'pickup_grace_minutes_snapshot' => (int) $rentalSettings['pickup_grace_minutes'],
                    'hourly_late_fee_snapshot' => $rentalSettings['hourly_late_fee'],
                    'extra_day_threshold_hours_snapshot' => (int) $rentalSettings['extra_day_threshold_hours'],
                    'vehicle_gap_hours_snapshot' => (int) $rentalSettings['vehicle_gap_hours'],
                ]);

                $this->storeDocument(
                    $reservation,
                    $customer,
                    'drivers_license',
                    $data['drivers_license'],
                    $licenseExpiresAt,
                    $storedPaths,
                );
                $this->storeDocument(
                    $reservation,
                    $customer,
                    'secondary_id',
                    $data['secondary_id'],
                    null,
                    $storedPaths,
                );

                $this->recordStatusChange(
                    $reservation,
                    null,
                    'pending',
                    $customer,
                    'Customer submitted a reservation request.',
                );
                $this->recordAudit(
                    $customer,
                    'reservation.submitted',
                    $reservation,
                    null,
                    [
                        'status' => 'pending',
                        'vehicle_id' => $lockedVehicle->id,
                        'rental_fee' => $reservation->rental_fee,
                    ],
                );

                return $reservation;
            });
        } catch (Throwable $exception) {
            if ($storedPaths !== [] && ! Storage::disk('local')->delete($storedPaths)) {
                throw new RuntimeException(
                    'The reservation failed and uploaded documents could not be removed.',
                    previous: $exception,
                );
            }

            throw $exception;
        }
    }

    public function cancel(Reservation $reservation, User $customer): void
    {
        DB::transaction(function () use ($reservation, $customer): void {
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            abort_unless($lockedReservation->customer_id === $customer->id, 403);

            if (! in_array($lockedReservation->status, ['pending', 'awaiting_down_payment', 'confirmed'], true)) {
                throw ValidationException::withMessages([
                    'reservation' => 'This reservation can no longer be cancelled.',
                ]);
            }

            if ($lockedReservation->status === 'confirmed' && $lockedReservation->pickup_at->lte(now())) {
                throw ValidationException::withMessages([
                    'reservation' => 'A confirmed reservation cannot be cancelled at or after pickup time.',
                ]);
            }

            $fromStatus = $lockedReservation->status;
            $refundEligible = $fromStatus === 'confirmed'
                && now()->lte($lockedReservation->pickup_at->copy()->subHours(
                    $lockedReservation->cancellation_refund_hours_snapshot,
                ))
                    ? $this->paymentTotalMinorUnits($lockedReservation->id, 'down_payment')
                    : 0;
            $cancellationReason = $refundEligible > 0
                ? 'Customer cancellation is eligible for a full down-payment refund.'
                : 'Customer cancellation is not eligible for a down-payment refund.';

            $lockedReservation->update([
                'status' => 'cancelled',
                'cancelled_at' => now(),
                'acted_by' => $customer->id,
                'cancellation_reason' => $cancellationReason,
            ]);
            $lockedReservation->bookingBlock()->delete();
            $this->withdrawPendingPaymentSubmissions($lockedReservation, $customer);

            $this->recordStatusChange(
                $lockedReservation,
                $fromStatus,
                'cancelled',
                $customer,
                $cancellationReason,
            );
            $this->recordAudit(
                $customer,
                'reservation.cancelled',
                $lockedReservation,
                ['status' => $fromStatus],
                [
                    'status' => 'cancelled',
                    'cancellation_reason' => $cancellationReason,
                    'refundable_down_payment_amount' => $this->minorUnitsToDecimal($refundEligible),
                ],
            );
        });
    }

    public function cancelByBusiness(Reservation $reservation, User $staff, string $reason): void
    {
        DB::transaction(function () use ($reservation, $staff, $reason): void {
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if (! in_array($lockedReservation->status, ['awaiting_down_payment', 'confirmed'], true)) {
                throw ValidationException::withMessages([
                    'reservation' => 'Only approved reservations can be cancelled by the business.',
                ]);
            }

            if ($lockedReservation->pickup_at->lte(now())) {
                throw ValidationException::withMessages([
                    'reservation' => 'A reservation cannot be cancelled by the business at or after pickup time.',
                ]);
            }

            $fromStatus = $lockedReservation->status;
            $refundableAmount = $this->paymentTotalMinorUnits($lockedReservation->id, 'down_payment');

            $lockedReservation->update([
                'status' => 'cancelled',
                'cancelled_at' => now(),
                'acted_by' => $staff->id,
                'cancellation_reason' => $reason,
            ]);
            $lockedReservation->bookingBlock()->delete();
            $this->withdrawPendingPaymentSubmissions($lockedReservation, $staff);

            $this->recordStatusChange($lockedReservation, $fromStatus, 'cancelled', $staff, $reason);
            $this->recordAudit(
                $staff,
                'reservation.cancelled',
                $lockedReservation,
                ['status' => $fromStatus],
                [
                    'status' => 'cancelled',
                    'cancellation_reason' => $reason,
                    'refundable_down_payment_amount' => $this->minorUnitsToDecimal($refundableAmount),
                ],
            );
        });
    }

    public function replaceVehicle(
        Reservation $reservation,
        User $staff,
        int $replacementVehicleId,
        string $reason,
    ): void {
        DB::transaction(function () use (
            $reservation,
            $staff,
            $replacementVehicleId,
            $reason,
        ): void {
            $previousVehicleId = (int) $reservation->vehicle_id;
            $lockedVehicles = Vehicle::query()
                ->whereKey(collect([$previousVehicleId, $replacementVehicleId])->unique())
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ((int) $lockedReservation->vehicle_id !== $previousVehicleId) {
                throw ValidationException::withMessages([
                    'vehicle_id' => 'The reservation vehicle changed. Reload and try again.',
                ]);
            }

            if ($replacementVehicleId === $previousVehicleId) {
                throw ValidationException::withMessages([
                    'vehicle_id' => 'Choose a different vehicle for the replacement.',
                ]);
            }

            if (! in_array($lockedReservation->status, ['awaiting_down_payment', 'confirmed'], true)
                || $lockedReservation->pickup_at->lte(now())) {
                throw ValidationException::withMessages([
                    'reservation' => 'Only upcoming approved reservations can be moved to a replacement vehicle.',
                ]);
            }

            $replacementVehicle = $lockedVehicles->get($replacementVehicleId);
            if ($replacementVehicle === null || $replacementVehicle->status !== 'available') {
                throw ValidationException::withMessages([
                    'vehicle_id' => 'The selected replacement vehicle is no longer available.',
                ]);
            }

            $bookingBlock = $lockedReservation->bookingBlock()
                ->lockForUpdate()
                ->first();

            if ($bookingBlock === null || (int) $bookingBlock->vehicle_id !== $previousVehicleId) {
                throw ValidationException::withMessages([
                    'reservation' => 'The reservation no longer has a vehicle availability hold.',
                ]);
            }

            if ($this->availability->hasConflictForBlockedWindow(
                $replacementVehicleId,
                $bookingBlock->blocked_start_at,
                $bookingBlock->blocked_end_at,
                (int) $lockedReservation->getKey(),
                true,
            )) {
                throw ValidationException::withMessages([
                    'vehicle_id' => 'The selected replacement vehicle overlaps another booking.',
                ]);
            }

            $lockedReservation->update(['vehicle_id' => $replacementVehicleId]);
            $bookingBlock->update(['vehicle_id' => $replacementVehicleId]);

            $this->recordAudit(
                $staff,
                'reservation.vehicle_replaced',
                $lockedReservation,
                ['vehicle_id' => $previousVehicleId],
                [
                    'vehicle_id' => $replacementVehicleId,
                    'reason' => $reason,
                    'customer_agreed' => true,
                    'price_snapshots_preserved' => true,
                ],
            );
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function submitDownPaymentProof(
        Reservation $reservation,
        User $customer,
        array $data,
    ): PaymentSubmission {
        $storedPaths = [];

        try {
            $submission = DB::transaction(function () use (
                $reservation,
                $customer,
                $data,
                &$storedPaths,
            ): ?PaymentSubmission {
                $lockedReservation = Reservation::query()
                    ->whereKey($reservation->getKey())
                    ->lockForUpdate()
                    ->firstOrFail();

                abort_unless($lockedReservation->customer_id === $customer->id, 403);

                if ($lockedReservation->status !== 'awaiting_down_payment') {
                    throw ValidationException::withMessages([
                        'payment' => 'Payment proof can only be submitted for reservations awaiting a down payment.',
                    ]);
                }

                if ($lockedReservation->down_payment_due_at === null) {
                    throw ValidationException::withMessages([
                        'payment' => 'This reservation has no down-payment deadline.',
                    ]);
                }

                if ($lockedReservation->down_payment_due_at->lte(now())) {
                    $this->expireLockedReservation($lockedReservation);

                    return null;
                }

                if ($this->paymentTotalMinorUnits($lockedReservation->id, 'down_payment') > 0) {
                    throw ValidationException::withMessages([
                        'payment' => 'A down payment has already been recorded.',
                    ]);
                }

                if ($lockedReservation->paymentSubmissions()->where('status', 'pending')->exists()) {
                    throw ValidationException::withMessages([
                        'payment' => 'A payment proof is already waiting for staff review.',
                    ]);
                }

                $method = (string) $data['method'];

                if (! $this->isPaymentChannelConfigured($method)) {
                    throw ValidationException::withMessages([
                        'method' => 'This payment method is not currently available.',
                    ]);
                }

                $proof = $data['proof'];

                if (! $proof instanceof UploadedFile) {
                    throw ValidationException::withMessages([
                        'proof' => 'Upload a payment receipt or transfer confirmation.',
                    ]);
                }

                $path = $proof->store('payment-submissions', 'local');

                if (! is_string($path)) {
                    throw new RuntimeException('Unable to store the submitted payment proof.');
                }

                $storedPaths[] = $path;
                $submission = $lockedReservation->paymentSubmissions()->create([
                    'submitted_by' => $customer->id,
                    'method' => $method,
                    'amount' => $lockedReservation->down_payment_amount_snapshot,
                    'reference' => $data['reference'],
                    'disk' => 'local',
                    'path' => $path,
                    'original_name' => mb_substr($proof->getClientOriginalName(), 0, 255),
                    'mime_type' => (string) $proof->getMimeType(),
                    'size_bytes' => (int) $proof->getSize(),
                    'status' => 'pending',
                    'submitted_at' => now(),
                ]);

                $this->recordAudit(
                    $customer,
                    'reservation.payment_proof_submitted',
                    $submission,
                    null,
                    [
                        'reservation_id' => $lockedReservation->id,
                        'method' => $submission->method,
                        'amount' => $submission->amount,
                        'reference' => $submission->reference,
                        'status' => $submission->status,
                    ],
                );

                return $submission;
            });
        } catch (Throwable $exception) {
            if ($storedPaths !== [] && ! Storage::disk('local')->delete($storedPaths)) {
                throw new RuntimeException(
                    'The payment submission failed and its uploaded proof could not be removed.',
                    previous: $exception,
                );
            }

            throw $exception;
        }

        if ($submission === null) {
            throw ValidationException::withMessages([
                'payment' => 'The down-payment deadline has passed; the reservation has expired.',
            ]);
        }

        return $submission;
    }

    public function approvePaymentSubmission(PaymentSubmission $submission, User $staff): Payment
    {
        return DB::transaction(function () use ($submission, $staff): Payment {
            $reservation = Reservation::query()
                ->whereKey($submission->reservation_id)
                ->lockForUpdate()
                ->firstOrFail();
            $lockedSubmission = PaymentSubmission::query()
                ->whereKey($submission->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedSubmission->reservation_id !== $reservation->id) {
                abort(404);
            }

            if ($lockedSubmission->status !== 'pending') {
                throw ValidationException::withMessages([
                    'payment_submission' => 'This payment proof has already been reviewed.',
                ]);
            }

            if (
                $reservation->status !== 'awaiting_down_payment'
                || $reservation->down_payment_due_at === null
                || $lockedSubmission->submitted_at->gt($reservation->down_payment_due_at)
            ) {
                throw ValidationException::withMessages([
                    'payment_submission' => 'This payment proof is no longer eligible for approval.',
                ]);
            }

            $amountCents = $this->decimalToMinorUnits((string) $lockedSubmission->amount);
            $expectedAmountCents = $this->decimalToMinorUnits(
                (string) $reservation->down_payment_amount_snapshot,
            );

            if (
                $amountCents !== $expectedAmountCents
                || $this->paymentTotalMinorUnits($reservation->id, 'down_payment') > 0
            ) {
                throw ValidationException::withMessages([
                    'payment_submission' => 'The submitted amount does not match the unpaid down payment.',
                ]);
            }

            $payment = $reservation->payments()->create([
                'recorded_by' => $staff->id,
                'kind' => 'down_payment',
                'method' => $lockedSubmission->method,
                'amount' => $this->minorUnitsToDecimal($amountCents),
                'reference' => $lockedSubmission->reference,
                'notes' => 'Customer-submitted transfer proof verified by staff.',
                'paid_at' => now(),
            ]);

            $fromStatus = $reservation->status;
            $reservation->update([
                'status' => 'confirmed',
                'acted_by' => $staff->id,
            ]);
            $this->recordStatusChange(
                $reservation,
                $fromStatus,
                'confirmed',
                $staff,
                'Staff verified the customer-submitted down-payment proof.',
            );

            $lockedSubmission->update([
                'status' => 'approved',
                'reviewed_by' => $staff->id,
                'payment_id' => $payment->id,
                'reviewed_at' => now(),
            ]);

            $this->recordAudit(
                $staff,
                'reservation.payment_recorded',
                $payment,
                null,
                [
                    'reservation_id' => $reservation->id,
                    'kind' => $payment->kind,
                    'method' => $payment->method,
                    'amount' => $payment->amount,
                    'reference' => $payment->reference,
                    'status' => $reservation->status,
                ],
            );
            $this->recordAudit(
                $staff,
                'reservation.payment_proof_approved',
                $lockedSubmission,
                ['status' => 'pending'],
                ['status' => 'approved', 'payment_id' => $payment->id],
            );

            return $payment;
        });
    }

    public function rejectPaymentSubmission(
        PaymentSubmission $submission,
        User $staff,
        string $reason,
    ): void {
        DB::transaction(function () use ($submission, $staff, $reason): void {
            $reservation = Reservation::query()
                ->whereKey($submission->reservation_id)
                ->lockForUpdate()
                ->firstOrFail();
            $lockedSubmission = PaymentSubmission::query()
                ->whereKey($submission->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedSubmission->reservation_id !== $reservation->id) {
                abort(404);
            }

            if ($lockedSubmission->status !== 'pending') {
                throw ValidationException::withMessages([
                    'payment_submission' => 'This payment proof has already been reviewed.',
                ]);
            }

            $lockedSubmission->update([
                'status' => 'rejected',
                'reviewed_by' => $staff->id,
                'reviewed_at' => now(),
                'rejection_reason' => $reason,
            ]);
            $this->recordAudit(
                $staff,
                'reservation.payment_proof_rejected',
                $lockedSubmission,
                ['status' => 'pending'],
                ['status' => 'rejected', 'reason' => $reason],
            );

            if (
                $reservation->status === 'awaiting_down_payment'
                && $reservation->down_payment_due_at !== null
                && $reservation->down_payment_due_at->lte(now())
                && ! $reservation->paymentSubmissions()->where('status', 'pending')->exists()
            ) {
                $this->expireLockedReservation($reservation);
            }
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function recordPayment(Reservation $reservation, User $staff, array $data): Payment
    {
        $storedPath = null;

        try {
            $payment = DB::transaction(function () use ($reservation, $staff, $data, &$storedPath): ?Payment {
                $lockedReservation = Reservation::query()
                    ->whereKey($reservation->getKey())
                    ->lockForUpdate()
                    ->firstOrFail();
                $amountCents = $this->decimalToMinorUnits((string) $data['amount']);
                $kind = (string) $data['kind'];

                if ($kind === 'down_payment') {
                    if ($lockedReservation->status !== 'awaiting_down_payment') {
                        throw ValidationException::withMessages([
                            'payment' => 'Down payments can only be recorded for reservations awaiting payment.',
                        ]);
                    }

                    if ($lockedReservation->down_payment_due_at === null) {
                        throw ValidationException::withMessages([
                            'payment' => 'This reservation has no down-payment deadline.',
                        ]);
                    }

                    if ($lockedReservation->paymentSubmissions()->where('status', 'pending')->exists()) {
                        throw ValidationException::withMessages([
                            'payment' => 'A submitted payment proof is awaiting review. Review it before recording another down payment.',
                        ]);
                    }

                    if ($lockedReservation->down_payment_due_at->lte(now())) {
                        $this->expireLockedReservation($lockedReservation);

                        return null;
                    }

                    $expectedAmountCents = $this->decimalToMinorUnits(
                        (string) $lockedReservation->down_payment_amount_snapshot,
                    );

                    if ($this->paymentTotalMinorUnits($lockedReservation->id, 'down_payment') > 0) {
                        throw ValidationException::withMessages([
                            'amount' => 'A down payment has already been recorded.',
                        ]);
                    }

                    if ($amountCents !== $expectedAmountCents) {
                        throw ValidationException::withMessages([
                            'amount' => 'Record the full down-payment amount shown for this reservation.',
                        ]);
                    }
                } elseif ($kind === 'refund') {
                    if ($lockedReservation->status !== 'cancelled') {
                        throw ValidationException::withMessages([
                            'payment' => 'Down-payment refunds can only be recorded for cancelled reservations.',
                        ]);
                    }

                    $refundableAmountCents = $this->refundableDownPaymentMinorUnits($lockedReservation);

                    if ($amountCents > $refundableAmountCents) {
                        throw ValidationException::withMessages([
                            'amount' => 'The refund exceeds the remaining eligible down-payment refund.',
                        ]);
                    }
                } else {
                    throw ValidationException::withMessages([
                        'kind' => 'This payment type is not available in the current workflow.',
                    ]);
                }

                $proofAttributes = [];
                $proof = $data['proof'] ?? null;
                if ($kind === 'refund' && $proof instanceof UploadedFile) {
                    $path = $proof->store('refund-proofs', 'local');
                    if (! is_string($path)) {
                        throw new RuntimeException('Unable to store the refund proof file.');
                    }
                    $storedPath = $path;
                    $proofAttributes = [
                        'proof_disk' => 'local',
                        'proof_path' => $path,
                        'proof_original_name' => $proof->getClientOriginalName(),
                        'proof_mime_type' => $proof->getClientMimeType() ?: $proof->getMimeType(),
                    ];
                }

                $payment = $lockedReservation->payments()->create([
                    'recorded_by' => $staff->id,
                    'kind' => $kind,
                    'method' => $data['method'],
                    'amount' => $this->minorUnitsToDecimal($amountCents),
                    'reference' => $data['reference'] ?? null,
                    'notes' => $data['notes'] ?? null,
                    ...$proofAttributes,
                    'paid_at' => now(),
                ]);

                if ($kind === 'down_payment') {
                    $lockedReservation->update([
                        'status' => 'confirmed',
                        'acted_by' => $staff->id,
                    ]);

                    $this->recordStatusChange(
                        $lockedReservation,
                        'awaiting_down_payment',
                        'confirmed',
                        $staff,
                        'Staff recorded the full down payment.',
                    );
                }

                $this->recordAudit(
                    $staff,
                    $kind === 'refund' ? 'reservation.refund_recorded' : 'reservation.payment_recorded',
                    $payment,
                    null,
                    [
                        'reservation_id' => $lockedReservation->id,
                        'kind' => $kind,
                        'method' => $payment->method,
                        'amount' => $payment->amount,
                        'reference' => $payment->reference,
                        'status' => $lockedReservation->fresh()->status,
                    ],
                );

                return $payment;
            });
        } catch (Throwable $exception) {
            if ($storedPath !== null) {
                Storage::disk('local')->delete($storedPath);
            }

            throw $exception;
        }

        if ($payment === null) {
            throw ValidationException::withMessages([
                'payment' => 'The down-payment deadline has passed; the reservation has expired.',
            ]);
        }

        return $payment;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function recordPickup(Reservation $reservation, User $staff, array $data): RentalEvent
    {
        $storedPaths = [];

        try {
            return DB::transaction(function () use (
                $reservation,
                $staff,
                $data,
                &$storedPaths,
            ): RentalEvent {
                $lockedVehicle = Vehicle::query()
                    ->whereKey($reservation->vehicle_id)
                    ->lockForUpdate()
                    ->firstOrFail();
                $lockedReservation = Reservation::query()
                    ->whereKey($reservation->getKey())
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($lockedReservation->vehicle_id !== $lockedVehicle->id) {
                    throw ValidationException::withMessages([
                        'reservation' => 'The reservation vehicle changed. Reload and try again.',
                    ]);
                }

                if (
                    $lockedReservation->status !== 'confirmed'
                    || $lockedReservation->rentalEvents()->where('event_type', 'pickup')->exists()
                    || $lockedReservation->rentalEvents()->where('event_type', 'return')->exists()
                ) {
                    throw ValidationException::withMessages([
                        'reservation' => 'Only confirmed reservations without a pickup can be checked out.',
                    ]);
                }

                if ($lockedVehicle->status !== 'available') {
                    throw ValidationException::withMessages([
                        'vehicle' => 'This vehicle is not available for pickup.',
                    ]);
                }

                if (! $lockedReservation->bookingBlock()->where('vehicle_id', $lockedVehicle->id)->exists()) {
                    throw ValidationException::withMessages([
                        'reservation' => 'The reservation has no active vehicle booking block.',
                    ]);
                }

                if (
                    $lockedReservation->pickup_at
                        ->copy()
                        ->addHours($lockedReservation->no_show_after_hours_snapshot)
                        ->lte(now())
                ) {
                    throw ValidationException::withMessages([
                        'reservation' => 'The pickup window has ended; this reservation can no longer be checked out.',
                    ]);
                }

                if ($this->paymentTotalMinorUnits($lockedReservation->id, 'down_payment') !==
                    $this->decimalToMinorUnits((string) $lockedReservation->down_payment_amount_snapshot)) {
                    throw ValidationException::withMessages([
                        'payment' => 'The full down payment must be recorded before vehicle pickup.',
                    ]);
                }

                $odometer = (int) $data['odometer'];

                if ($odometer < $lockedVehicle->current_mileage) {
                    throw ValidationException::withMessages([
                        'odometer' => 'Pickup mileage cannot be less than the vehicle\'s current mileage.',
                    ]);
                }

                $balanceDue = $this->balanceDueMinorUnits($lockedReservation);
                $depositDue = $this->securityDepositDueMinorUnits($lockedReservation);
                $rentalFeeCents = $this->decimalToMinorUnits((string) $lockedReservation->rental_fee);
                $balancePaid = $this->paymentTotalMinorUnits($lockedReservation->id, 'down_payment')
                    + $this->paymentTotalMinorUnits($lockedReservation->id, 'balance');
                $depositPaid = $this->paymentTotalMinorUnits($lockedReservation->id, 'security_deposit');

                if ($balancePaid > $rentalFeeCents) {
                    throw ValidationException::withMessages([
                        'payment' => 'Recorded rental payments exceed the snapshotted rental fee.',
                    ]);
                }

                if ($depositPaid > $this->decimalToMinorUnits(
                    (string) $lockedReservation->security_deposit_snapshot,
                )) {
                    throw ValidationException::withMessages([
                        'payment' => 'Recorded security deposits exceed the snapshotted deposit.',
                    ]);
                }

                $balanceMethod = $data['balance_method'] ?? null;
                $depositMethod = $data['deposit_method'] ?? null;

                if ($balanceDue > 0 && ! is_string($balanceMethod)) {
                    throw ValidationException::withMessages([
                        'balance_method' => 'Select how the remaining rental balance was collected.',
                    ]);
                }

                if ($depositDue > 0 && ! is_string($depositMethod)) {
                    throw ValidationException::withMessages([
                        'deposit_method' => 'Select how the security deposit was collected.',
                    ]);
                }

                if ($balanceDue > 0) {
                    $this->createRecordedPayment(
                        $lockedReservation,
                        $staff,
                        'balance',
                        $balanceMethod,
                        $balanceDue,
                        $data['balance_reference'] ?? null,
                        'Remaining rental balance collected at vehicle pickup.',
                    );
                }

                if ($depositDue > 0) {
                    $this->createRecordedPayment(
                        $lockedReservation,
                        $staff,
                        'security_deposit',
                        $depositMethod,
                        $depositDue,
                        $data['deposit_reference'] ?? null,
                        'Security deposit collected at vehicle pickup.',
                    );
                }

                $event = $lockedReservation->rentalEvents()->create([
                    'recorded_by' => $staff->id,
                    'event_type' => 'pickup',
                    'occurred_at' => now(),
                    'odometer' => $odometer,
                    'fuel_level' => (int) $data['fuel_level'],
                    'damage_notes' => $data['damage_notes'] ?? null,
                    'notes' => $data['notes'] ?? null,
                ]);
                $this->storeRentalEventPhotos($event, $data['photos'], $storedPaths);

                $fromStatus = $lockedReservation->status;
                $lockedReservation->update([
                    'status' => 'active',
                    'acted_by' => $staff->id,
                ]);
                $lockedVehicle->update(['current_mileage' => $odometer]);

                $this->recordStatusChange(
                    $lockedReservation,
                    $fromStatus,
                    'active',
                    $staff,
                    'Staff recorded vehicle pickup.',
                );
                $this->recordAudit(
                    $staff,
                    'reservation.pickup_recorded',
                    $event,
                    null,
                    [
                        'reservation_id' => $lockedReservation->id,
                        'occurred_at' => $event->occurred_at->toDateTimeString(),
                        'odometer' => $event->odometer,
                        'fuel_level' => $event->fuel_level,
                        'status' => 'active',
                    ],
                );

                return $event;
            });
        } catch (Throwable $exception) {
            if ($storedPaths !== [] && ! Storage::disk('local')->delete($storedPaths)) {
                throw new RuntimeException(
                    'The pickup could not be recorded and its inspection photos could not be removed.',
                    previous: $exception,
                );
            }

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function recordReturn(Reservation $reservation, User $staff, array $data): RentalEvent
    {
        $storedPaths = [];

        try {
            return DB::transaction(function () use (
                $reservation,
                $staff,
                $data,
                &$storedPaths,
            ): RentalEvent {
                $lockedVehicle = Vehicle::query()
                    ->whereKey($reservation->vehicle_id)
                    ->lockForUpdate()
                    ->firstOrFail();
                $lockedReservation = Reservation::query()
                    ->whereKey($reservation->getKey())
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($lockedReservation->vehicle_id !== $lockedVehicle->id) {
                    throw ValidationException::withMessages([
                        'reservation' => 'The reservation vehicle changed. Reload and try again.',
                    ]);
                }

                $pickupEvent = $lockedReservation->rentalEvents()
                    ->where('event_type', 'pickup')
                    ->lockForUpdate()
                    ->first();

                if (
                    $lockedReservation->status !== 'active'
                    || $pickupEvent === null
                    || $lockedReservation->rentalEvents()->where('event_type', 'return')->exists()
                ) {
                    throw ValidationException::withMessages([
                        'reservation' => 'Only an active rental with a recorded pickup can be returned.',
                    ]);
                }

                $odometer = (int) $data['odometer'];
                $returnedAt = now();

                if ($returnedAt->lt($pickupEvent->occurred_at)) {
                    throw ValidationException::withMessages([
                        'reservation' => 'Return time cannot be earlier than the recorded pickup.',
                    ]);
                }

                if ($odometer < max($pickupEvent->odometer, $lockedVehicle->current_mileage)) {
                    throw ValidationException::withMessages([
                        'odometer' => 'Return mileage cannot be less than pickup or current vehicle mileage.',
                    ]);
                }

                $fuelLevel = (int) $data['fuel_level'];
                $fuelChargeRows = collect($data['charges'] ?? [])
                    ->filter(fn (array $charge): bool => $charge['charge_type'] === 'fuel');

                if ($fuelLevel !== $pickupEvent->fuel_level && $fuelChargeRows->isEmpty()) {
                    throw ValidationException::withMessages([
                        'charges' => 'Add an itemized fuel charge because the return fuel level differs from pickup.',
                    ]);
                }

                if ($fuelLevel === $pickupEvent->fuel_level && $fuelChargeRows->isNotEmpty()) {
                    throw ValidationException::withMessages([
                        'charges' => 'A fuel charge is only allowed when the return fuel level differs from pickup.',
                    ]);
                }

                $event = $lockedReservation->rentalEvents()->create([
                    'recorded_by' => $staff->id,
                    'event_type' => 'return',
                    'occurred_at' => $returnedAt,
                    'odometer' => $odometer,
                    'fuel_level' => $fuelLevel,
                    'damage_notes' => $data['damage_notes'] ?? null,
                    'notes' => $data['notes'] ?? null,
                ]);
                $this->storeRentalEventPhotos($event, $data['photos'], $storedPaths);

                $chargedAt = $event->occurred_at;
                $lateCharge = $this->lateChargeMinorUnits($lockedReservation, $chargedAt);

                if ($lateCharge > 0) {
                    $this->createReservationCharge(
                        $lockedReservation,
                        $staff,
                        'late',
                        'Late return charge calculated from the reservation rate snapshots.',
                        $lateCharge,
                        $chargedAt,
                    );
                }

                foreach ($data['charges'] ?? [] as $chargeData) {
                    $this->createReservationCharge(
                        $lockedReservation,
                        $staff,
                        $chargeData['charge_type'],
                        $chargeData['description'],
                        $this->decimalToMinorUnits((string) $chargeData['amount']),
                        $chargedAt,
                    );
                }

                $charges = $lockedReservation->charges()->orderBy('id')->get();
                $depositAvailable = $this->securityDepositHeldMinorUnits($lockedReservation);

                if ($depositAvailable < 0) {
                    throw ValidationException::withMessages([
                        'payment' => 'Recorded deposit refunds and deductions exceed the collected security deposit.',
                    ]);
                }

                $deductedAmount = 0;

                foreach ($charges as $charge) {
                    $chargeAmount = $this->decimalToMinorUnits((string) $charge->amount);
                    $deductionAmount = min($chargeAmount, $depositAvailable);

                    if ($deductionAmount === 0) {
                        continue;
                    }

                    $deduction = $lockedReservation->depositDeductions()->create([
                        'charge_id' => $charge->id,
                        'recorded_by' => $staff->id,
                        'amount' => $this->minorUnitsToDecimal($deductionAmount),
                        'deducted_at' => $chargedAt,
                    ]);
                    $this->recordAudit(
                        $staff,
                        'reservation.deposit_deduction_recorded',
                        $deduction,
                        null,
                        [
                            'reservation_id' => $lockedReservation->id,
                            'charge_id' => $charge->id,
                            'amount' => $deduction->amount,
                        ],
                    );

                    $depositAvailable -= $deductionAmount;
                    $deductedAmount += $deductionAmount;
                }

                if ($depositAvailable > 0) {
                    $refundMethod = $data['deposit_refund_method'] ?? null;

                    if (! is_string($refundMethod)) {
                        throw ValidationException::withMessages([
                            'deposit_refund_method' => 'Select how the remaining security deposit was refunded.',
                        ]);
                    }

                    $this->createRecordedPayment(
                        $lockedReservation,
                        $staff,
                        'deposit_refund',
                        $refundMethod,
                        $depositAvailable,
                        $data['deposit_refund_reference'] ?? null,
                        'Remaining security deposit refunded after return inspection.',
                    );
                }

                $outstandingBeforePayment = $this->chargeTotalMinorUnits($lockedReservation)
                    - $this->depositDeductionTotalMinorUnits($lockedReservation)
                    - $this->paymentTotalMinorUnits($lockedReservation->id, 'charge_payment');
                $chargePaymentAmount = filled($data['charge_payment_amount'] ?? null)
                    ? $this->decimalToMinorUnits((string) $data['charge_payment_amount'])
                    : 0;

                if ($chargePaymentAmount > $outstandingBeforePayment) {
                    throw ValidationException::withMessages([
                        'charge_payment_amount' => 'The collected amount exceeds the charges remaining after the deposit deduction.',
                    ]);
                }

                if ($chargePaymentAmount > 0) {
                    $chargePaymentMethod = $data['charge_payment_method'] ?? null;

                    if (! is_string($chargePaymentMethod)) {
                        throw ValidationException::withMessages([
                            'charge_payment_method' => 'Select how the additional charge was collected.',
                        ]);
                    }

                    $this->createRecordedPayment(
                        $lockedReservation,
                        $staff,
                        'charge_payment',
                        $chargePaymentMethod,
                        $chargePaymentAmount,
                        $data['charge_payment_reference'] ?? null,
                        'Additional return charges collected separately from the security deposit.',
                    );
                }

                $fromStatus = $lockedReservation->status;
                $lockedReservation->update([
                    'status' => 'completed',
                    'completed_at' => $chargedAt,
                    'acted_by' => $staff->id,
                ]);
                $lockedVehicle->update(['current_mileage' => $odometer]);
                $lockedReservation->bookingBlock()->delete();

                $this->recordStatusChange(
                    $lockedReservation,
                    $fromStatus,
                    'completed',
                    $staff,
                    'Staff recorded vehicle return and completed the rental.',
                );
                $this->recordAudit(
                    $staff,
                    'reservation.return_recorded',
                    $event,
                    null,
                    [
                        'reservation_id' => $lockedReservation->id,
                        'occurred_at' => $chargedAt->toDateTimeString(),
                        'odometer' => $event->odometer,
                        'fuel_level' => $event->fuel_level,
                        'charge_total' => $this->minorUnitsToDecimal(
                            $this->chargeTotalMinorUnits($lockedReservation),
                        ),
                        'deposit_deductions' => $this->minorUnitsToDecimal($deductedAmount),
                        'outstanding_charges' => $this->outstandingChargeMinorUnits($lockedReservation),
                        'status' => 'completed',
                    ],
                );

                return $event;
            });
        } catch (Throwable $exception) {
            if ($storedPaths !== [] && ! Storage::disk('local')->delete($storedPaths)) {
                throw new RuntimeException(
                    'The return could not be recorded and its inspection photos could not be removed.',
                    previous: $exception,
                );
            }

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function recordChargePayment(
        Reservation $reservation,
        User $staff,
        array $data,
    ): Payment {
        return DB::transaction(function () use ($reservation, $staff, $data): Payment {
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedReservation->status !== 'completed') {
                throw ValidationException::withMessages([
                    'payment' => 'Additional return charges can only be collected after the rental is completed.',
                ]);
            }

            $amount = $this->decimalToMinorUnits((string) $data['amount']);
            $outstanding = $this->outstandingChargeMinorUnits($lockedReservation);

            if ($amount > $outstanding) {
                throw ValidationException::withMessages([
                    'amount' => 'The payment exceeds the outstanding return charges.',
                ]);
            }

            if ($outstanding === 0) {
                throw ValidationException::withMessages([
                    'payment' => 'There are no outstanding return charges to collect.',
                ]);
            }

            return $this->createRecordedPayment(
                $lockedReservation,
                $staff,
                'charge_payment',
                $data['method'],
                $amount,
                $data['reference'] ?? null,
                $data['notes'] ?? 'Outstanding return charges collected.',
            );
        });
    }

    public function balanceDueAmount(Reservation $reservation): string
    {
        return $this->minorUnitsToDecimal($this->balanceDueMinorUnits($reservation));
    }

    public function securityDepositDueAmount(Reservation $reservation): string
    {
        return $this->minorUnitsToDecimal($this->securityDepositDueMinorUnits($reservation));
    }

    public function securityDepositHeldAmount(Reservation $reservation): string
    {
        return $this->minorUnitsToDecimal($this->securityDepositHeldMinorUnits($reservation));
    }

    public function outstandingChargeAmount(Reservation $reservation): string
    {
        return $this->minorUnitsToDecimal($this->outstandingChargeMinorUnits($reservation));
    }

    public function downPaymentPaidAmount(Reservation $reservation): string
    {
        return $this->minorUnitsToDecimal(
            $this->paymentTotalMinorUnits($reservation->id, 'down_payment'),
        );
    }

    public function refundableDownPaymentAmount(Reservation $reservation): string
    {
        return $this->minorUnitsToDecimal($this->refundableDownPaymentMinorUnits($reservation));
    }

    public function processScheduledTransitions(): void
    {
        $this->expireUnpaidApprovals();
        $this->markOverdueNoShows();
    }

    public function expireUnpaidApprovals(): int
    {
        $reservationIds = Reservation::query()
            ->where('status', 'awaiting_down_payment')
            ->whereNotNull('down_payment_due_at')
            ->where('down_payment_due_at', '<=', now())
            ->orderBy('id')
            ->pluck('id');
        $expiredCount = 0;

        foreach ($reservationIds as $reservationId) {
            $expired = DB::transaction(function () use ($reservationId): bool {
                $reservation = Reservation::query()
                    ->whereKey($reservationId)
                    ->lockForUpdate()
                    ->firstOrFail();

                if (
                    $reservation->status !== 'awaiting_down_payment'
                    || $reservation->down_payment_due_at === null
                    || $reservation->down_payment_due_at->gt(now())
                    || $reservation->paymentSubmissions()
                        ->where('status', 'pending')
                        ->where('submitted_at', '<=', $reservation->down_payment_due_at)
                        ->exists()
                ) {
                    return false;
                }

                $this->expireLockedReservation($reservation);

                return true;
            });

            $expiredCount += (int) $expired;
        }

        return $expiredCount;
    }

    public function markOverdueNoShows(): int
    {
        $reservationIds = Reservation::query()
            ->where('status', 'confirmed')
            ->where('pickup_at', '<=', now())
            ->orderBy('id')
            ->pluck('id');
        $noShowCount = 0;

        foreach ($reservationIds as $reservationId) {
            $markedNoShow = DB::transaction(function () use ($reservationId): bool {
                $reservation = Reservation::query()
                    ->whereKey($reservationId)
                    ->lockForUpdate()
                    ->firstOrFail();

                if (
                    $reservation->status !== 'confirmed'
                    || $reservation->rentalEvents()->where('event_type', 'pickup')->exists()
                    || $reservation->pickup_at->copy()
                        ->addHours($reservation->no_show_after_hours_snapshot)
                        ->gt(now())
                ) {
                    return false;
                }

                $reservation->update([
                    'status' => 'no_show',
                    'acted_by' => null,
                ]);
                $reservation->bookingBlock()->delete();

                $this->recordStatusChange(
                    $reservation,
                    'confirmed',
                    'no_show',
                    null,
                    'System marked the reservation as no-show after the configured pickup window.',
                );
                $this->recordAudit(
                    null,
                    'reservation.no_show',
                    $reservation,
                    ['status' => 'confirmed'],
                    ['status' => 'no_show'],
                );

                return true;
            });

            $noShowCount += (int) $markedNoShow;
        }

        return $noShowCount;
    }

    public function reviewDocument(
        ReservationDocument $document,
        User $staff,
        string $verificationStatus,
        string $reason,
    ): void {
        DB::transaction(function () use ($document, $staff, $verificationStatus, $reason): void {
            $reservation = Reservation::query()
                ->whereKey($document->reservation_id)
                ->lockForUpdate()
                ->firstOrFail();
            $lockedDocument = ReservationDocument::query()
                ->whereKey($document->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($reservation->status !== 'pending') {
                throw ValidationException::withMessages([
                    'document' => 'Documents can only be reviewed while the reservation is pending.',
                ]);
            }

            if ($lockedDocument->verification_status !== 'pending') {
                throw ValidationException::withMessages([
                    'document' => 'This document has already been reviewed.',
                ]);
            }

            if (
                $verificationStatus === 'verified'
                && $lockedDocument->document_type === 'drivers_license'
                && (
                    $lockedDocument->expires_at === null
                    || $lockedDocument->expires_at->lt($reservation->expected_return_at->toDateString())
                )
            ) {
                throw ValidationException::withMessages([
                    'document' => 'The driver\'s license must be valid through the expected return date.',
                ]);
            }

            $lockedDocument->update([
                'verification_status' => $verificationStatus,
                'verified_by' => $staff->id,
                'verified_at' => now(),
                'rejection_reason' => $verificationStatus === 'rejected' ? $reason : null,
                'verification_note' => $verificationStatus === 'verified' ? $reason : null,
            ]);

            $this->recordAudit(
                $staff,
                'reservation_document.'.$verificationStatus,
                $lockedDocument,
                ['verification_status' => 'pending'],
                [
                    'reservation_id' => $reservation->id,
                    'document_type' => $lockedDocument->document_type,
                    'verification_status' => $verificationStatus,
                    'reason' => $reason,
                ],
            );
        });
    }

    public function approve(Reservation $reservation, User $staff): void
    {
        DB::transaction(function () use ($reservation, $staff): void {
            $lockedVehicle = Vehicle::query()
                ->whereKey($reservation->vehicle_id)
                ->lockForUpdate()
                ->firstOrFail();
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedReservation->vehicle_id !== $lockedVehicle->id) {
                throw ValidationException::withMessages([
                    'vehicle' => 'The reservation vehicle changed. Reload and try again.',
                ]);
            }

            if ($lockedReservation->status !== 'pending') {
                throw ValidationException::withMessages([
                    'reservation' => 'Only pending reservations can be approved.',
                ]);
            }

            if ($lockedVehicle->status !== 'available') {
                throw ValidationException::withMessages([
                    'vehicle' => 'This vehicle is not available for bookings.',
                ]);
            }

            $documents = $lockedReservation->documents()->get();
            $licenseIsVerifiedAndValid = $documents->contains(
                fn (ReservationDocument $document): bool => $document->document_type === 'drivers_license'
                    && $document->verification_status === 'verified'
                    && $document->expires_at !== null
                    && $document->expires_at->gte($lockedReservation->expected_return_at->toDateString()),
            );
            $secondaryIdIsVerified = $documents->contains(
                fn (ReservationDocument $document): bool => $document->document_type === 'secondary_id'
                    && $document->verification_status === 'verified',
            );

            if (! $licenseIsVerifiedAndValid || ! $secondaryIdIsVerified) {
                throw ValidationException::withMessages([
                    'documents' => 'Verify a valid driver\'s license and a second ID before approval.',
                ]);
            }

            if ($this->availability->hasConflictForVehicle(
                (int) $lockedVehicle->getKey(),
                $lockedReservation->pickup_at,
                $lockedReservation->expected_return_at,
                (int) $lockedReservation->getKey(),
                true,
            )) {
                throw ValidationException::withMessages([
                    'vehicle' => 'The vehicle is no longer available for the requested period.',
                ]);
            }

            $fromStatus = $lockedReservation->status;
            $approvedAt = now();
            $downPaymentDueAt = $approvedAt->copy()
                ->addHours($lockedReservation->down_payment_due_hours_snapshot);

            if ($lockedReservation->pickup_at->lt($downPaymentDueAt)) {
                $downPaymentDueAt = $lockedReservation->pickup_at;
            }

            $lockedReservation->update([
                'status' => 'awaiting_down_payment',
                'approved_at' => $approvedAt,
                'approved_by' => $staff->id,
                'acted_by' => $staff->id,
                'down_payment_due_at' => $downPaymentDueAt,
            ]);
            $lockedReservation->bookingBlock()->updateOrCreate([], [
                'vehicle_id' => $lockedVehicle->id,
                'blocked_start_at' => $lockedReservation->pickup_at,
                'blocked_end_at' => $lockedReservation->expected_return_at
                    ->copy()
                    ->addHours($lockedReservation->vehicle_gap_hours_snapshot),
            ]);

            $this->recordStatusChange(
                $lockedReservation,
                $fromStatus,
                'awaiting_down_payment',
                $staff,
                'Staff approved the reservation after verifying required documents.',
            );
            $this->recordAudit(
                $staff,
                'reservation.approved',
                $lockedReservation,
                ['status' => $fromStatus],
                [
                    'status' => 'awaiting_down_payment',
                    'down_payment_due_at' => $downPaymentDueAt->toDateTimeString(),
                ],
            );
        });
    }

    public function reject(Reservation $reservation, User $staff, string $reason): void
    {
        DB::transaction(function () use ($reservation, $staff, $reason): void {
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedReservation->status !== 'pending') {
                throw ValidationException::withMessages([
                    'reservation' => 'Only pending reservations can be rejected.',
                ]);
            }

            $fromStatus = $lockedReservation->status;
            $lockedReservation->update([
                'status' => 'rejected',
                'rejected_at' => now(),
                'acted_by' => $staff->id,
            ]);

            $this->recordStatusChange($lockedReservation, $fromStatus, 'rejected', $staff, $reason);
            $this->recordAudit(
                $staff,
                'reservation.rejected',
                $lockedReservation,
                ['status' => $fromStatus],
                ['status' => 'rejected', 'reason' => $reason],
            );
        });
    }

    private function rentedPeriods(CarbonImmutable $pickupAt, CarbonImmutable $returnAt): int
    {
        $durationInSeconds = $returnAt->getTimestamp() - $pickupAt->getTimestamp();

        if ($durationInSeconds <= 0) {
            throw ValidationException::withMessages([
                'return_at' => 'The return date and time must be after pickup.',
            ]);
        }

        $periods = intdiv($durationInSeconds + 86399, 86400);

        if ($periods > 65535) {
            throw ValidationException::withMessages([
                'return_at' => 'The selected rental period is too long.',
            ]);
        }

        return $periods;
    }

    private function decimalToMinorUnits(string $amount): int
    {
        [$whole, $fraction] = array_pad(explode('.', $amount, 2), 2, '0');

        return ((int) $whole * 100) + (int) str_pad(substr($fraction, 0, 2), 2, '0');
    }

    private function minorUnitsToDecimal(int $amount): string
    {
        return intdiv($amount, 100).'.'.str_pad((string) ($amount % 100), 2, '0', STR_PAD_LEFT);
    }

    private function paymentTotalMinorUnits(int $reservationId, string $kind): int
    {
        return Payment::query()
            ->where('reservation_id', $reservationId)
            ->where('kind', $kind)
            ->get(['amount'])
            ->reduce(
                fn (int $total, Payment $payment): int => $total
                    + $this->decimalToMinorUnits($payment->amount),
                0,
            );
    }

    private function balanceDueMinorUnits(Reservation $reservation): int
    {
        return max(
            0,
            $this->decimalToMinorUnits((string) $reservation->rental_fee)
                - $this->paymentTotalMinorUnits($reservation->id, 'down_payment')
                - $this->paymentTotalMinorUnits($reservation->id, 'balance'),
        );
    }

    private function securityDepositDueMinorUnits(Reservation $reservation): int
    {
        return max(
            0,
            $this->decimalToMinorUnits((string) $reservation->security_deposit_snapshot)
                - $this->paymentTotalMinorUnits($reservation->id, 'security_deposit'),
        );
    }

    private function securityDepositHeldMinorUnits(Reservation $reservation): int
    {
        return $this->paymentTotalMinorUnits($reservation->id, 'security_deposit')
            - $this->paymentTotalMinorUnits($reservation->id, 'deposit_refund')
            - $this->depositDeductionTotalMinorUnits($reservation);
    }

    private function chargeTotalMinorUnits(Reservation $reservation): int
    {
        return $reservation->charges()
            ->get(['amount'])
            ->reduce(
                fn (int $total, ReservationCharge $charge): int => $total
                    + $this->decimalToMinorUnits((string) $charge->amount),
                0,
            );
    }

    private function depositDeductionTotalMinorUnits(Reservation $reservation): int
    {
        return $reservation->depositDeductions()
            ->get(['amount'])
            ->reduce(
                fn (int $total, DepositDeduction $deduction): int => $total
                    + $this->decimalToMinorUnits((string) $deduction->amount),
                0,
            );
    }

    private function outstandingChargeMinorUnits(Reservation $reservation): int
    {
        return max(
            0,
            $this->chargeTotalMinorUnits($reservation)
                - $this->depositDeductionTotalMinorUnits($reservation)
                - $this->paymentTotalMinorUnits($reservation->id, 'charge_payment'),
        );
    }

    private function lateChargeMinorUnits(
        Reservation $reservation,
        CarbonInterface $returnedAt,
    ): int {
        $lateSeconds = max(
            0,
            $returnedAt->getTimestamp() - $reservation->expected_return_at->getTimestamp(),
        );

        if ($lateSeconds === 0) {
            return 0;
        }

        $extraDayThresholdSeconds = $reservation->extra_day_threshold_hours_snapshot * 3600;

        if ($lateSeconds > $extraDayThresholdSeconds) {
            $extraDays = intdiv($lateSeconds + 86399, 86400);
            $dailyRate = $this->decimalToMinorUnits((string) $reservation->daily_rate_snapshot);

            $amount = $dailyRate * $extraDays;
        } else {
            $billableSeconds = max(
                0,
                $lateSeconds - ($reservation->pickup_grace_minutes_snapshot * 60),
            );
            $billableHours = intdiv($billableSeconds + 3599, 3600);
            $amount = $this->decimalToMinorUnits((string) $reservation->hourly_late_fee_snapshot)
                * $billableHours;
        }

        if ($amount > 999999999999) {
            throw ValidationException::withMessages([
                'return' => 'The calculated late charge exceeds the supported amount.',
            ]);
        }

        return $amount;
    }

    private function createRecordedPayment(
        Reservation $reservation,
        User $staff,
        string $kind,
        string $method,
        int $amount,
        ?string $reference,
        string $notes,
    ): Payment {
        $payment = $reservation->payments()->create([
            'recorded_by' => $staff->id,
            'kind' => $kind,
            'method' => $method,
            'amount' => $this->minorUnitsToDecimal($amount),
            'reference' => $reference,
            'notes' => $notes,
            'paid_at' => now(),
        ]);

        $this->recordAudit(
            $staff,
            'reservation.payment_recorded',
            $payment,
            null,
            [
                'reservation_id' => $reservation->id,
                'kind' => $payment->kind,
                'method' => $payment->method,
                'amount' => $payment->amount,
                'reference' => $payment->reference,
            ],
        );

        return $payment;
    }

    private function createReservationCharge(
        Reservation $reservation,
        User $staff,
        string $chargeType,
        string $description,
        int $amount,
        CarbonInterface $chargedAt,
    ): ReservationCharge {
        $charge = $reservation->charges()->create([
            'created_by' => $staff->id,
            'charge_type' => $chargeType,
            'description' => $description,
            'amount' => $this->minorUnitsToDecimal($amount),
            'charged_at' => $chargedAt,
        ]);

        $this->recordAudit(
            $staff,
            'reservation.charge_recorded',
            $charge,
            null,
            [
                'reservation_id' => $reservation->id,
                'charge_type' => $charge->charge_type,
                'description' => $charge->description,
                'amount' => $charge->amount,
            ],
        );

        return $charge;
    }

    /**
     * @param  array<int, mixed>  $photos
     * @param  array<int, string>  $storedPaths
     */
    private function storeRentalEventPhotos(
        RentalEvent $event,
        array $photos,
        array &$storedPaths,
    ): void {
        foreach ($photos as $photo) {
            if (! $photo instanceof UploadedFile) {
                throw ValidationException::withMessages([
                    'photos' => 'Upload valid inspection photos.',
                ]);
            }

            $path = $photo->store('rental-event-photos', 'local');

            if (! is_string($path)) {
                throw new RuntimeException('Unable to store a rental inspection photo.');
            }

            $storedPaths[] = $path;
            $event->photos()->create([
                'disk' => 'local',
                'path' => $path,
            ]);
        }
    }

    private function refundableDownPaymentMinorUnits(Reservation $reservation): int
    {
        if ($reservation->status !== 'cancelled') {
            return 0;
        }

        $cancellation = AuditLog::query()
            ->where('entity_type', 'Reservation')
            ->where('entity_id', $reservation->id)
            ->where('action', 'reservation.cancelled')
            ->orderByDesc('id')
            ->first();

        $eligibleAmount = $cancellation?->new_values['refundable_down_payment_amount'] ?? '0.00';
        $eligibleMinorUnits = $this->decimalToMinorUnits((string) $eligibleAmount);
        $alreadyRefundedMinorUnits = $this->paymentTotalMinorUnits($reservation->id, 'refund');

        return max(0, $eligibleMinorUnits - $alreadyRefundedMinorUnits);
    }

    private function expireLockedReservation(Reservation $reservation): void
    {
        $reservation->update([
            'status' => 'expired',
            'expired_at' => now(),
            'acted_by' => null,
        ]);
        $reservation->bookingBlock()->delete();

        $this->recordStatusChange(
            $reservation,
            'awaiting_down_payment',
            'expired',
            null,
            'System expired the reservation after its down-payment deadline.',
        );
        $this->recordAudit(
            null,
            'reservation.expired',
            $reservation,
            ['status' => 'awaiting_down_payment'],
            ['status' => 'expired'],
        );
    }

    private function isPaymentChannelConfigured(string $method): bool
    {
        foreach ($this->settings->availablePaymentChannels() as $channel) {
            if ($channel['method'] === $method) {
                return true;
            }
        }

        return false;
    }

    private function withdrawPendingPaymentSubmissions(Reservation $reservation, User $actor): void
    {
        $pendingSubmissions = $reservation->paymentSubmissions()
            ->where('status', 'pending')
            ->lockForUpdate()
            ->get();

        foreach ($pendingSubmissions as $submission) {
            $submission->update([
                'status' => 'withdrawn',
                'reviewed_by' => null,
                'reviewed_at' => now(),
                'rejection_reason' => 'The reservation was cancelled before payment proof review.',
            ]);
            $this->recordAudit(
                $actor,
                'reservation.payment_proof_withdrawn',
                $submission,
                ['status' => 'pending'],
                ['status' => 'withdrawn'],
            );
        }
    }

    private function percentageOfMinorUnits(int $amount, int $percentageBasisPoints): int
    {
        $wholeAmount = intdiv($amount, 10000);
        $remainingAmount = $amount % 10000;

        return ($wholeAmount * $percentageBasisPoints)
            + intdiv(($remainingAmount * $percentageBasisPoints) + 5000, 10000);
    }

    /**
     * @param  array<int, string>  $storedPaths
     */
    private function storeDocument(
        Reservation $reservation,
        User $customer,
        string $documentType,
        UploadedFile $file,
        ?CarbonImmutable $expiresAt,
        array &$storedPaths,
    ): void {
        $path = $file->store('reservation-documents', 'local');

        if (! is_string($path)) {
            throw new RuntimeException('Unable to store an uploaded reservation document.');
        }

        $storedPaths[] = $path;
        $reservation->documents()->create([
            'uploaded_by' => $customer->id,
            'document_type' => $documentType,
            'disk' => 'local',
            'path' => $path,
            'original_name' => mb_substr($file->getClientOriginalName(), 0, 255),
            'mime_type' => (string) $file->getMimeType(),
            'size_bytes' => (int) $file->getSize(),
            'verification_status' => 'pending',
            'expires_at' => $expiresAt?->toDateString(),
        ]);
    }

    private function recordStatusChange(
        Reservation $reservation,
        ?string $fromStatus,
        string $toStatus,
        ?User $actor,
        ?string $reason,
    ): void {
        ReservationStatusHistory::create([
            'reservation_id' => $reservation->id,
            'from_status' => $fromStatus,
            'to_status' => $toStatus,
            'changed_by' => $actor?->id,
            'reason' => $reason,
            'created_at' => now(),
        ]);
    }

    /**
     * @param  array<string, mixed>|null  $oldValues
     * @param  array<string, mixed>|null  $newValues
     */
    private function recordAudit(
        ?User $actor,
        string $action,
        Reservation|ReservationDocument|Payment|PaymentSubmission|RentalEvent|ReservationCharge|DepositDeduction $entity,
        ?array $oldValues,
        ?array $newValues,
    ): void {
        AuditLog::create([
            'actor_id' => $actor?->id,
            'action' => $action,
            'entity_type' => class_basename($entity),
            'entity_id' => $entity->getKey(),
            'old_values' => $oldValues,
            'new_values' => $newValues,
            'created_at' => now(),
        ]);
    }
}
