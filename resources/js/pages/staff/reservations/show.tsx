import { Form, Head, Link } from '@inertiajs/react';
import {
    approve as approveReservation,
    approvePaymentSubmission,
    cancelByBusiness as cancelReservationByBusiness,
    index as reservationsIndex,
    rejectPaymentSubmission,
    reject as rejectReservation,
    storePayment as storeReservationPayment,
    updateDocument as updateReservationDocument,
} from '@/actions/App/Http/Controllers/Staff/ReservationController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type ReservationDetail = {
    id: number;
    status: string;
    pickup_at: string;
    expected_return_at: string;
    rented_periods: number;
    customer_age_at_booking: number;
    rental_fee: string;
    daily_rate_snapshot: string;
    down_payment_percent_snapshot: string;
    down_payment_amount_snapshot: string;
    security_deposit_snapshot: string;
    down_payment_due_at: string | null;
    customer: {
        name: string;
        email: string;
        phone: string | null;
        date_of_birth: string | null;
        address: string | null;
    };
    vehicle: {
        id: number;
        name: string;
        make: string;
        model: string;
        year: number;
    };
    documents: {
        id: number;
        document_type: string;
        original_name: string;
        mime_type: string;
        size_bytes: number;
        verification_status: string;
        expires_at: string | null;
        verified_by: string | null;
        verified_at: string | null;
        rejection_reason: string | null;
        download_url: string;
    }[];
    status_history: {
        from_status: string | null;
        to_status: string;
        reason: string | null;
        created_at: string | null;
        changed_by: string | null;
    }[];
    payments: {
        id: number;
        kind: string;
        method: string;
        amount: string;
        reference: string | null;
        notes: string | null;
        paid_at: string;
        recorded_by: string;
    }[];
    payment_submissions: {
        id: number;
        method: string;
        amount: string;
        reference: string;
        status: string;
        submitted_at: string;
        submitted_by: string;
        reviewed_by: string | null;
        reviewed_at: string | null;
        rejection_reason: string | null;
        proof_url: string;
    }[];
};

export default function StaffReservationShow({
    reservation,
    canApprove,
    canRecordDownPayment,
    downPaymentPaidAmount,
    refundableDownPaymentAmount,
    canCancelByBusiness,
}: {
    reservation: ReservationDetail;
    canApprove: boolean;
    canRecordDownPayment: boolean;
    downPaymentPaidAmount: string;
    refundableDownPaymentAmount: string;
    canCancelByBusiness: boolean;
}) {
    return (
        <>
            <Head title={`Reservation #${reservation.id}`} />
            <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
                <Link href={reservationsIndex()} className="w-fit text-sm text-muted-foreground hover:text-foreground">
                    &larr; Reservations
                </Link>
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div className="grid gap-1">
                        <h1 className="text-3xl font-semibold tracking-tight">
                            Reservation #{reservation.id}
                        </h1>
                        <p className="text-muted-foreground">
                            {reservation.vehicle.year} {reservation.vehicle.name} · {reservation.vehicle.make} {reservation.vehicle.model}
                        </p>
                    </div>
                    <span className="rounded-full bg-muted px-3 py-1 text-sm capitalize">
                        {reservation.status.replaceAll('_', ' ')}
                    </span>
                </header>

                <div className="grid gap-5 lg:grid-cols-2">
                    <Card>
                        <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
                        <CardContent className="grid gap-2 text-sm">
                            <p><span className="text-muted-foreground">Name:</span> {reservation.customer.name}</p>
                            <p><span className="text-muted-foreground">Email:</span> {reservation.customer.email}</p>
                            <p><span className="text-muted-foreground">Phone:</span> {reservation.customer.phone ?? 'Not provided'}</p>
                            <p><span className="text-muted-foreground">Date of birth:</span> {reservation.customer.date_of_birth ?? 'Not provided'}</p>
                            <p><span className="text-muted-foreground">Address:</span> {reservation.customer.address ?? 'Not provided'}</p>
                            <p><span className="text-muted-foreground">Age at booking:</span> {reservation.customer_age_at_booking}</p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader><CardTitle>Rental quote</CardTitle></CardHeader>
                        <CardContent className="grid gap-2 text-sm">
                            <p><span className="text-muted-foreground">Pickup:</span> {reservation.pickup_at}</p>
                            <p><span className="text-muted-foreground">Return:</span> {reservation.expected_return_at}</p>
                            <p><span className="text-muted-foreground">Periods:</span> {reservation.rented_periods}</p>
                            <p><span className="text-muted-foreground">Daily rate snapshot:</span> PHP {reservation.daily_rate_snapshot}</p>
                            <p><span className="text-muted-foreground">Rental fee:</span> PHP {reservation.rental_fee}</p>
                            <p><span className="text-muted-foreground">Down payment:</span> {reservation.down_payment_percent_snapshot}% (PHP {reservation.down_payment_amount_snapshot})</p>
                            <p><span className="text-muted-foreground">Security deposit:</span> PHP {reservation.security_deposit_snapshot}</p>
                            {reservation.down_payment_due_at && (
                                <p><span className="text-muted-foreground">Down payment due:</span> {reservation.down_payment_due_at}</p>
                            )}
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader><CardTitle>Identity documents</CardTitle></CardHeader>
                    <CardContent className="grid gap-5">
                        {reservation.documents.map((document) => (
                            <section key={document.id} className="grid gap-4 rounded-lg border p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="grid gap-1">
                                        <h2 className="font-semibold capitalize">
                                            {document.document_type.replaceAll('_', ' ')}
                                        </h2>
                                        <p className="text-sm">{document.original_name}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {document.mime_type} · {(document.size_bytes / 1024 / 1024).toFixed(2)} MB
                                            {document.expires_at ? ` · expires ${document.expires_at}` : ''}
                                        </p>
                                        <p className="text-sm capitalize text-muted-foreground">
                                            {document.verification_status}
                                            {document.verified_by ? ` by ${document.verified_by}` : ''}
                                            {document.verified_at ? ` · ${document.verified_at}` : ''}
                                        </p>
                                        {document.rejection_reason && (
                                            <p className="text-sm text-destructive">{document.rejection_reason}</p>
                                        )}
                                    </div>
                                    <a className="text-sm underline" href={document.download_url}>Download document</a>
                                </div>

                                {canApprove && document.verification_status === 'pending' && (
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Form
                                            {...updateReservationDocument.form({
                                                reservation: reservation.id,
                                                document: document.id,
                                            })}
                                            className="grid gap-3"
                                        >
                                            {({ errors, processing }) => (
                                                <>
                                                    <input type="hidden" name="verification_status" value="verified" />
                                                    <div className="grid gap-2">
                                                        <Label htmlFor={`verify-reason-${document.id}`}>Verification reason</Label>
                                                        <Textarea
                                                            id={`verify-reason-${document.id}`}
                                                            name="reason"
                                                            required
                                                            maxLength={500}
                                                        />
                                                        <InputError message={errors.reason} />
                                                    </div>
                                                    <InputError message={errors.document} />
                                                    <Button type="submit" disabled={processing}>Verify document</Button>
                                                </>
                                            )}
                                        </Form>
                                        <Form
                                            {...updateReservationDocument.form({
                                                reservation: reservation.id,
                                                document: document.id,
                                            })}
                                            className="grid gap-3"
                                        >
                                            {({ errors, processing }) => (
                                                <>
                                                    <input type="hidden" name="verification_status" value="rejected" />
                                                    <div className="grid gap-2">
                                                        <Label htmlFor={`reject-document-reason-${document.id}`}>Rejection reason</Label>
                                                        <Textarea
                                                            id={`reject-document-reason-${document.id}`}
                                                            name="reason"
                                                            required
                                                            maxLength={500}
                                                        />
                                                        <InputError message={errors.reason} />
                                                    </div>
                                                    <InputError message={errors.document} />
                                                    <Button type="submit" variant="destructive" disabled={processing}>
                                                        Reject document
                                                    </Button>
                                                </>
                                            )}
                                        </Form>
                                    </div>
                                )}
                            </section>
                        ))}
                    </CardContent>
                </Card>

                {canApprove && (
                    <div className="grid gap-4 rounded-xl border p-5 md:grid-cols-2">
                        <Form
                            {...approveReservation.form({ reservation: reservation.id })}
                            className="grid gap-2"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <InputError message={errors.documents} />
                                    <InputError message={errors.vehicle} />
                                    <InputError message={errors.reservation} />
                                    <Button type="submit" disabled={processing}>Approve reservation</Button>
                                </>
                            )}
                        </Form>
                        <Form
                            {...rejectReservation.form({ reservation: reservation.id })}
                            className="grid gap-2"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="reservation-rejection-reason">Reservation rejection reason</Label>
                                        <Textarea
                                            id="reservation-rejection-reason"
                                            name="reason"
                                            required
                                            maxLength={500}
                                        />
                                        <InputError message={errors.reason} />
                                    </div>
                                    <Button type="submit" variant="destructive" disabled={processing}>
                                        Reject reservation
                                    </Button>
                                </>
                            )}
                        </Form>
                    </div>
                )}

                <Card>
                    <CardHeader><CardTitle>Payments</CardTitle></CardHeader>
                    <CardContent className="grid gap-5">
                        <p className="text-sm text-muted-foreground">
                            Down payment recorded: PHP {downPaymentPaidAmount}
                        </p>
                        {(canRecordDownPayment || Number(refundableDownPaymentAmount) > 0) && (
                            <Form
                                {...storeReservationPayment.form({ reservation: reservation.id })}
                                className="grid gap-3 rounded-lg border p-4"
                            >
                                {({ errors, processing }) => {
                                    const isRefund = !canRecordDownPayment;

                                    return (
                                        <>
                                            <h2 className="font-semibold">
                                                {isRefund ? 'Record eligible down-payment refund' : 'Record down payment'}
                                            </h2>
                                            <input
                                                type="hidden"
                                                name="kind"
                                                value={isRefund ? 'refund' : 'down_payment'}
                                            />
                                            <div className="grid gap-2">
                                                <Label htmlFor="payment-amount">
                                                    {isRefund
                                                        ? `Refund amount (up to PHP ${refundableDownPaymentAmount})`
                                                        : `Full down-payment amount (PHP ${reservation.down_payment_amount_snapshot})`}
                                                </Label>
                                                <Input
                                                    id="payment-amount"
                                                    name="amount"
                                                    type="number"
                                                    min="0.01"
                                                    step="0.01"
                                                    max={isRefund
                                                        ? refundableDownPaymentAmount
                                                        : reservation.down_payment_amount_snapshot}
                                                    defaultValue={isRefund
                                                        ? refundableDownPaymentAmount
                                                        : reservation.down_payment_amount_snapshot}
                                                    required
                                                />
                                                <InputError message={errors.amount} />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="payment-method">Payment method</Label>
                                                <select
                                                    id="payment-method"
                                                    name="method"
                                                    className="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
                                                    required
                                                >
                                                    <option value="cash">Cash</option>
                                                    <option value="bank_transfer">Bank transfer</option>
                                                    <option value="e_wallet">E-wallet</option>
                                                    <option value="other">Other</option>
                                                </select>
                                                <InputError message={errors.method} />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="payment-reference">Reference (optional)</Label>
                                                <Input
                                                    id="payment-reference"
                                                    name="reference"
                                                    maxLength={100}
                                                />
                                                <InputError message={errors.reference} />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="payment-notes">Notes (optional)</Label>
                                                <Textarea
                                                    id="payment-notes"
                                                    name="notes"
                                                    maxLength={500}
                                                />
                                                <InputError message={errors.notes} />
                                            </div>
                                            <InputError message={errors.payment} />
                                            <Button type="submit" disabled={processing}>
                                                {isRefund ? 'Record refund' : 'Record full down payment'}
                                            </Button>
                                        </>
                                    );
                                }}
                            </Form>
                        )}
                        {canCancelByBusiness && (
                            <Form
                                {...cancelReservationByBusiness.form({ reservation: reservation.id })}
                                className="grid gap-3 rounded-lg border border-destructive/40 p-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <h2 className="font-semibold">Cancel reservation for business reasons</h2>
                                        <div className="grid gap-2">
                                            <Label htmlFor="business-cancellation-reason">Reason</Label>
                                            <Textarea
                                                id="business-cancellation-reason"
                                                name="reason"
                                                required
                                                maxLength={500}
                                            />
                                            <InputError message={errors.reason} />
                                        </div>
                                        <InputError message={errors.reservation} />
                                        <Button type="submit" variant="destructive" disabled={processing}>
                                            Cancel reservation
                                        </Button>
                                    </>
                                )}
                            </Form>
                        )}
                        {reservation.payments.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No payments have been recorded.</p>
                        ) : (
                            <div className="grid gap-3">
                                {reservation.payments.map((payment) => (
                                    <div key={payment.id} className="flex flex-wrap justify-between gap-2 border-b pb-3 last:border-0 last:pb-0">
                                        <div className="grid gap-1">
                                            <span className="font-medium capitalize">{payment.kind.replaceAll('_', ' ')}</span>
                                            <span className="text-sm text-muted-foreground">
                                                {payment.method.replaceAll('_', ' ')} · {payment.paid_at} · recorded by {payment.recorded_by}
                                                {payment.reference ? ` · Ref: ${payment.reference}` : ''}
                                            </span>
                                            {payment.notes && <span className="text-sm text-muted-foreground">{payment.notes}</span>}
                                        </div>
                                        <span className="font-medium">PHP {payment.amount}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>Customer transfer proofs</CardTitle></CardHeader>
                    <CardContent className="grid gap-4">
                        {reservation.payment_submissions.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No customer transfer proofs have been submitted.</p>
                        ) : (
                            reservation.payment_submissions.map((submission) => (
                                <div key={submission.id} className="grid gap-3 rounded-md border p-4">
                                    <div className="grid gap-1 text-sm">
                                        <p className="font-medium">
                                            {submission.method.replaceAll('_', ' ')} · PHP {submission.amount} · {submission.status}
                                        </p>
                                        <p>Reference: {submission.reference}</p>
                                        <p className="text-muted-foreground">
                                            Submitted by {submission.submitted_by} · {submission.submitted_at}
                                        </p>
                                        {submission.reviewed_by && (
                                            <p className="text-muted-foreground">
                                                Reviewed by {submission.reviewed_by}
                                                {submission.reviewed_at ? ` · ${submission.reviewed_at}` : ''}
                                            </p>
                                        )}
                                        {submission.rejection_reason && (
                                            <p className="text-destructive">{submission.rejection_reason}</p>
                                        )}
                                        <a className="w-fit underline" href={submission.proof_url}>Download receipt</a>
                                    </div>

                                    {submission.status === 'pending' && reservation.status === 'awaiting_down_payment' && (
                                        <div className="grid gap-3 border-t pt-3">
                                            <p className="text-sm text-muted-foreground">
                                                Confirm the transfer in the company's GCash or bank account before approving. An uploaded receipt alone does not prove funds arrived.
                                            </p>
                                            <Form
                                                {...approvePaymentSubmission.form({
                                                    reservation: reservation.id,
                                                    paymentSubmission: submission.id,
                                                })}
                                            >
                                                {({ errors, processing }) => (
                                                    <div className="grid gap-2">
                                                        <InputError message={errors.payment_submission} />
                                                        <Button type="submit" disabled={processing}>
                                                            Verify funds and record down payment
                                                        </Button>
                                                    </div>
                                                )}
                                            </Form>
                                            <Form
                                                {...rejectPaymentSubmission.form({
                                                    reservation: reservation.id,
                                                    paymentSubmission: submission.id,
                                                })}
                                                className="grid gap-3"
                                            >
                                                {({ errors, processing }) => (
                                                    <>
                                                        <div className="grid gap-2">
                                                            <Label htmlFor={`payment-rejection-reason-${submission.id}`}>
                                                                Rejection reason
                                                            </Label>
                                                            <Textarea
                                                                id={`payment-rejection-reason-${submission.id}`}
                                                                name="reason"
                                                                required
                                                                maxLength={500}
                                                            />
                                                            <InputError message={errors.reason} />
                                                            <InputError message={errors.payment_submission} />
                                                        </div>
                                                        <Button type="submit" variant="destructive" disabled={processing}>
                                                            Reject payment proof
                                                        </Button>
                                                    </>
                                                )}
                                            </Form>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>Status history</CardTitle></CardHeader>
                    <CardContent className="grid gap-3">
                        {reservation.status_history.map((entry, index) => (
                            <div key={`${entry.created_at}-${index}`} className="border-l-2 pl-4">
                                <p className="font-medium capitalize">{entry.to_status.replaceAll('_', ' ')}</p>
                                <p className="text-sm text-muted-foreground">
                                    {entry.created_at} {entry.changed_by ? `· ${entry.changed_by}` : ''}
                                </p>
                                {entry.reason && <p className="mt-1 text-sm">{entry.reason}</p>}
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </main>
        </>
    );
}
