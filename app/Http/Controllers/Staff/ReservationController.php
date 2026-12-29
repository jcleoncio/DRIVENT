<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Http\Requests\CancelReservationByBusinessRequest;
use App\Http\Requests\RejectReservationRequest;
use App\Http\Requests\ReviewReservationDocumentRequest;
use App\Http\Requests\RejectPaymentSubmissionRequest;
use App\Http\Requests\StoreReservationPaymentRequest;
use App\Models\Payment;
use App\Models\PaymentSubmission;
use App\Models\Reservation;
use App\Models\ReservationDocument;
use App\Services\ReservationWorkflowService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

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
            'vehicle:id,name,make,model,year',
            'documents:id,reservation_id,uploaded_by,document_type,original_name,mime_type,size_bytes,verification_status,expires_at,verified_by,verified_at,rejection_reason',
            'documents.verifiedBy:id,name',
            'statusHistory.changedBy:id,name',
            'payments.recordedBy:id,name',
            'paymentSubmissions.submittedBy:id,name',
            'paymentSubmissions.reviewedBy:id,name',
        ]);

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
}
