<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreReservationRequest;
use App\Http\Requests\SubmitDownPaymentProofRequest;
use App\Models\Payment;
use App\Models\PaymentSubmission;
use App\Models\Reservation;
use App\Models\ReservationMessage;
use App\Models\Vehicle;
use App\Services\RentalSettings;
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
        RentalSettings $settings,
    ): Response {
        $record = Reservation::query()
            ->where('customer_id', $request->user()->id)
            ->with([
                'vehicle:id,name,make,model,year,current_mileage',
                'documents:id,reservation_id,document_type,original_name,mime_type,size_bytes,verification_status,expires_at,rejection_reason,verification_note',
                'statusHistory.changedBy:id,name',
                'payments',
                'paymentSubmissions',
                'messages.sender:id,name',
            ])
            ->findOrFail($reservation);

        $paymentChannels = $settings->availablePaymentChannels();
        $canRequestVehicleChange = in_array($record->status, ['pending', 'awaiting_down_payment', 'confirmed'], true)
            && $record->pickup_at->isFuture();

        return Inertia::render('reservations/show', [
            'reservation' => $this->reservationData($record, $workflow),
            'canCancel' => in_array($record->status, ['pending', 'awaiting_down_payment'], true)
                || ($record->status === 'confirmed' && $record->pickup_at->isFuture()),
            'canSubmitDownPaymentProof' => $record->status === 'awaiting_down_payment'
                && ($record->down_payment_due_at?->isFuture() ?? false)
                && $record->payments->where('kind', 'down_payment')->isEmpty()
                && $record->paymentSubmissions->where('status', 'pending')->isEmpty()
                && $paymentChannels !== [],
            'canRequestVehicleChange' => $canRequestVehicleChange,
            'alternativeVehicles' => $canRequestVehicleChange
                ? Vehicle::query()
                    ->where('status', 'available')
                    ->whereKeyNot($record->vehicle_id)
                    ->orderBy('name')
                    ->get(['id', 'name', 'make', 'model', 'year'])
                : [],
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

    public function storeMessage(Request $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($reservation->customer_id === $request->user()->id, 403);

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $reservation->messages()->create([
            'sender_id' => $request->user()->id,
            'body' => $validated['body'],
        ]);

        return back()->with('success', 'Message sent.');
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
            'balance_due_amount' => $workflow->balanceDueAmount($reservation),
            'security_deposit_due_amount' => $workflow->securityDepositDueAmount($reservation),
            'refundable_down_payment_amount' => $workflow->refundableDownPaymentAmount($reservation),
            'created_at' => $reservation->created_at?->toDateTimeString(),
            'vehicle' => [
                'id' => $reservation->vehicle->id,
                'name' => $reservation->vehicle->name,
                'make' => $reservation->vehicle->make,
                'model' => $reservation->vehicle->model,
                'year' => $reservation->vehicle->year,
                'current_mileage' => $reservation->vehicle->current_mileage,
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
        ];
    }
}
