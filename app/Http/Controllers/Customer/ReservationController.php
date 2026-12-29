<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Requests\SubmitDownPaymentProofRequest;
use App\Http\Requests\StoreReservationRequest;
use App\Models\Payment;
use App\Models\PaymentSubmission;
use App\Models\Reservation;
use App\Models\Vehicle;
use App\Services\ReservationWorkflowService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ReservationController extends Controller
{
    public function index(Request $request): Response
    {
        $reservations = Reservation::query()
            ->where('customer_id', $request->user()->id)
            ->with('vehicle:id,name,make,model,year')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(12)
            ->withQueryString();

        return Inertia::render('reservations/index', [
            'reservations' => $reservations,
        ]);
    }

    public function show(
        Request $request,
        int $reservation,
        ReservationWorkflowService $workflow,
    ): Response {
        $record = Reservation::query()
            ->where('customer_id', $request->user()->id)
            ->with([
                'vehicle:id,name,make,model,year',
                'documents:id,reservation_id,document_type,original_name,mime_type,size_bytes,verification_status,expires_at,rejection_reason',
                'statusHistory.changedBy:id,name',
                'payments',
                'paymentSubmissions',
            ])
            ->findOrFail($reservation);

        $paymentChannels = $this->availablePaymentChannels();

        return Inertia::render('reservations/show', [
            'reservation' => $this->reservationData($record, $workflow),
            'canCancel' => in_array($record->status, ['pending', 'awaiting_down_payment'], true)
                || ($record->status === 'confirmed' && $record->pickup_at->isFuture()),
            'canSubmitDownPaymentProof' => $record->status === 'awaiting_down_payment'
                && ($record->down_payment_due_at?->isFuture() ?? false)
                && $record->payments->where('kind', 'down_payment')->isEmpty()
                && $record->paymentSubmissions->where('status', 'pending')->isEmpty()
                && $paymentChannels !== [],
            'paymentChannels' => $paymentChannels,
        ]);
    }

    public function store(
        StoreReservationRequest $request,
        Vehicle $vehicle,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        $reservation = $workflow->submit($request->user(), $vehicle, $request->validated());

        return to_route('customer.reservations.show', $reservation)
            ->with('success', 'Reservation request submitted.');
    }

    public function destroy(
        Request $request,
        Reservation $reservation,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        $workflow->cancel($reservation, $request->user());

        return to_route('customer.reservations.show', $reservation)
            ->with('success', 'Reservation cancelled.');
    }

    public function storePaymentProof(
        SubmitDownPaymentProofRequest $request,
        Reservation $reservation,
        ReservationWorkflowService $workflow,
    ): RedirectResponse {
        $workflow->submitDownPaymentProof(
            $reservation,
            $request->user(),
            $request->validated(),
        );

        return to_route('customer.reservations.show', $reservation)
            ->with('success', 'Payment proof submitted. Staff will verify the transfer before confirming payment.');
    }

    /**
     * @return array<string, mixed>
     */
    private function reservationData(
        Reservation $reservation,
        ReservationWorkflowService $workflow,
    ): array {
        return [
            'id' => $reservation->id,
            'status' => $reservation->status,
            'pickup_at' => $reservation->pickup_at->toDateTimeString(),
            'expected_return_at' => $reservation->expected_return_at->toDateTimeString(),
            'rented_periods' => $reservation->rented_periods,
            'rental_fee' => $reservation->rental_fee,
            'daily_rate_snapshot' => $reservation->daily_rate_snapshot,
            'down_payment_amount_snapshot' => $reservation->down_payment_amount_snapshot,
            'security_deposit_snapshot' => $reservation->security_deposit_snapshot,
            'down_payment_due_at' => $reservation->down_payment_due_at?->toDateTimeString(),
            'down_payment_paid_amount' => $workflow->downPaymentPaidAmount($reservation),
            'refundable_down_payment_amount' => $workflow->refundableDownPaymentAmount($reservation),
            'created_at' => $reservation->created_at?->toDateTimeString(),
            'vehicle' => [
                'id' => $reservation->vehicle->id,
                'name' => $reservation->vehicle->name,
                'make' => $reservation->vehicle->make,
                'model' => $reservation->vehicle->model,
                'year' => $reservation->vehicle->year,
            ],
            'documents' => $reservation->documents->map(fn ($document): array => [
                'id' => $document->id,
                'document_type' => $document->document_type,
                'original_name' => $document->original_name,
                'mime_type' => $document->mime_type,
                'size_bytes' => $document->size_bytes,
                'verification_status' => $document->verification_status,
                'expires_at' => $document->expires_at?->toDateString(),
                'rejection_reason' => $document->rejection_reason,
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
                'paid_at' => $payment->paid_at->toDateTimeString(),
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
                    'rejection_reason' => $submission->rejection_reason,
                    'proof_url' => route('payment-submission-proofs.show', $submission),
                ])->values()->all(),
        ];
    }

    /**
     * @return array<int, array{
     *     method: string,
     *     label: string,
     *     account_name: string,
     *     account_number: string,
     *     bank_name: ?string,
     *     qr_image_url: ?string
     * }>
     */
    private function availablePaymentChannels(): array
    {
        return collect(config('payment.channels', []))
            ->filter(fn (array $channel): bool => (bool) ($channel['enabled'] ?? false))
            ->filter(fn (array $channel): bool => filled($channel['account_name'] ?? null))
            ->filter(fn (array $channel): bool => filled($channel['account_number'] ?? null))
            ->filter(fn (array $channel): bool => ($channel['method'] ?? null) !== 'bank_transfer'
                || filled($channel['bank_name'] ?? null))
            ->map(fn (array $channel): array => [
                'method' => (string) $channel['method'],
                'label' => (string) $channel['label'],
                'account_name' => (string) $channel['account_name'],
                'account_number' => (string) $channel['account_number'],
                'bank_name' => $channel['bank_name'] ?? null,
                'qr_image_url' => filled($channel['qr_image_url'] ?? null)
                    ? (string) $channel['qr_image_url']
                    : null,
            ])
            ->values()
            ->all();
    }
}
