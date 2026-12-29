<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Payment;
use App\Models\PaymentSubmission;
use App\Models\Reservation;
use App\Models\ReservationDocument;
use App\Models\ReservationStatusHistory;
use App\Models\User;
use App\Models\Vehicle;
use Carbon\CarbonImmutable;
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
        $minimumAge = (int) config('rental.minimum_age');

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
                    (string) config('rental.down_payment_percent'),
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
                    'down_payment_percent_snapshot' => config('rental.down_payment_percent'),
                    'down_payment_amount_snapshot' => $this->minorUnitsToDecimal($downPaymentCents),
                    'security_deposit_snapshot' => $lockedVehicle->security_deposit,
                    'minimum_age_snapshot' => $minimumAge,
                    'down_payment_due_hours_snapshot' => (int) config('rental.down_payment_due_hours'),
                    'cancellation_refund_hours_snapshot' => (int) config('rental.cancellation_refund_hours'),
                    'no_show_after_hours_snapshot' => (int) config('rental.no_show_after_hours'),
                    'pickup_grace_minutes_snapshot' => (int) config('rental.pickup_grace_minutes'),
                    'hourly_late_fee_snapshot' => config('rental.hourly_late_fee'),
                    'extra_day_threshold_hours_snapshot' => (int) config('rental.extra_day_threshold_hours'),
                    'vehicle_gap_hours_snapshot' => (int) config('rental.vehicle_gap_hours'),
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
        $payment = DB::transaction(function () use ($reservation, $staff, $data): ?Payment {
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

            $payment = $lockedReservation->payments()->create([
                'recorded_by' => $staff->id,
                'kind' => $kind,
                'method' => $data['method'],
                'amount' => $this->minorUnitsToDecimal($amountCents),
                'reference' => $data['reference'] ?? null,
                'notes' => $data['notes'] ?? null,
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

        if ($payment === null) {
            throw ValidationException::withMessages([
                'payment' => 'The down-payment deadline has passed; the reservation has expired.',
            ]);
        }

        return $payment;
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
        foreach (config('payment.channels', []) as $channel) {
            if (
                ($channel['method'] ?? null) === $method
                && ($channel['enabled'] ?? false)
                && filled($channel['account_name'] ?? null)
                && filled($channel['account_number'] ?? null)
                && ($method !== 'bank_transfer' || filled($channel['bank_name'] ?? null))
            ) {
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
        Reservation|ReservationDocument|Payment|PaymentSubmission $entity,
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
