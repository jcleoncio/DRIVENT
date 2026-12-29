import { Form, Head, Link } from '@inertiajs/react';
import {
    destroy as cancelReservation,
    index as reservationsIndex,
    storePaymentProof as submitPaymentProof,
} from '@/actions/App/Http/Controllers/Customer/ReservationController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type ReservationDetail = {
    id: number;
    status: string;
    pickup_at: string;
    expected_return_at: string;
    rented_periods: number;
    rental_fee: string;
    daily_rate_snapshot: string;
    down_payment_amount_snapshot: string;
    security_deposit_snapshot: string;
    down_payment_due_at: string | null;
    down_payment_paid_amount: string;
    refundable_down_payment_amount: string;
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
        verification_status: string;
        expires_at: string | null;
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
        paid_at: string;
    }[];
    payment_submissions: {
        id: number;
        method: string;
        amount: string;
        reference: string;
        status: string;
        submitted_at: string;
        rejection_reason: string | null;
        proof_url: string;
    }[];
};

type PaymentChannel = {
    method: string;
    label: string;
    account_name: string;
    account_number: string;
    bank_name: string | null;
    qr_image_url: string | null;
};

export default function ReservationShow({
    reservation,
    canCancel,
    canSubmitDownPaymentProof,
    paymentChannels,
}: {
    reservation: ReservationDetail;
    canCancel: boolean;
    canSubmitDownPaymentProof: boolean;
    paymentChannels: PaymentChannel[];
}) {
    return (
        <>
            <Head title={`Reservation #${reservation.id}`} />
            <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
                <Link href={reservationsIndex()} className="w-fit text-sm text-muted-foreground hover:text-foreground">
                    &larr; My reservations
                </Link>
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div className="grid gap-1">
                        <p className="text-sm text-muted-foreground">
                            {reservation.vehicle.year} {reservation.vehicle.make} {reservation.vehicle.model}
                        </p>
                        <h1 className="text-3xl font-semibold tracking-tight">{reservation.vehicle.name}</h1>
                    </div>
                    <span className="rounded-full bg-muted px-3 py-1 text-sm capitalize">
                        {reservation.status.replaceAll('_', ' ')}
                    </span>
                </header>

                <div className="grid gap-5 lg:grid-cols-2">
                    <Card>
                        <CardHeader><CardTitle>Rental details</CardTitle></CardHeader>
                        <CardContent className="grid gap-3 text-sm">
                            <p><span className="text-muted-foreground">Pickup:</span> {reservation.pickup_at}</p>
                            <p><span className="text-muted-foreground">Return:</span> {reservation.expected_return_at}</p>
                            <p><span className="text-muted-foreground">Rental periods:</span> {reservation.rented_periods}</p>
                            <p><span className="text-muted-foreground">Rate at booking:</span> PHP {reservation.daily_rate_snapshot} / day</p>
                            <p><span className="text-muted-foreground">Rental fee:</span> PHP {reservation.rental_fee}</p>
                            <p><span className="text-muted-foreground">Down payment:</span> PHP {reservation.down_payment_amount_snapshot}</p>
                            <p><span className="text-muted-foreground">Down payment recorded:</span> PHP {reservation.down_payment_paid_amount}</p>
                            <p><span className="text-muted-foreground">Security deposit:</span> PHP {reservation.security_deposit_snapshot}</p>
                            {reservation.down_payment_due_at && (
                                <p><span className="text-muted-foreground">Down payment due:</span> {reservation.down_payment_due_at}</p>
                            )}
                            {reservation.status === 'awaiting_down_payment' && (
                                <p className="text-sm text-muted-foreground">
                                    Transfer the down payment using the instructions below. Staff will verify the funds before confirming your reservation.
                                </p>
                            )}
                            {Number(reservation.refundable_down_payment_amount) > 0 && (
                                <p><span className="text-muted-foreground">Refund to be processed:</span> PHP {reservation.refundable_down_payment_amount}</p>
                            )}
                        </CardContent>
                    </Card>

                    {reservation.status === 'awaiting_down_payment' && (
                        <Card>
                            <CardHeader><CardTitle>Down-payment transfer</CardTitle></CardHeader>
                            <CardContent className="grid gap-5">
                                <p className="text-sm">
                                    Amount due: <span className="font-semibold">PHP {reservation.down_payment_amount_snapshot}</span>
                                    {reservation.down_payment_due_at ? ` · Due ${reservation.down_payment_due_at}` : ''}
                                </p>
                                {paymentChannels.length > 0 ? (
                                    <div className="grid gap-4 md:grid-cols-2">
                                        {paymentChannels.map((channel) => (
                                            <div key={channel.method} className="grid gap-2 rounded-md border p-4 text-sm">
                                                <h2 className="font-semibold">{channel.label}</h2>
                                                {channel.bank_name && <p>{channel.bank_name}</p>}
                                                <p>Account name: {channel.account_name}</p>
                                                <p>Account number: {channel.account_number}</p>
                                                {channel.qr_image_url && (
                                                    <img
                                                        src={channel.qr_image_url}
                                                        alt={`${channel.label} payment QR code`}
                                                        className="h-48 w-48 rounded-md border object-contain"
                                                    />
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        Transfer payment instructions are not configured yet. Contact staff to arrange your down payment.
                                    </p>
                                )}

                                {canSubmitDownPaymentProof && (
                                    <Form
                                        {...submitPaymentProof.form({ reservation: reservation.id })}
                                        className="grid gap-4 rounded-md border p-4"
                                    >
                                        {({ errors, processing }) => (
                                            <>
                                                <h2 className="font-semibold">Submit transfer receipt</h2>
                                                <p className="text-sm text-muted-foreground">
                                                    Upload a receipt or transfer confirmation. This does not confirm payment; staff must verify that the funds arrived.
                                                </p>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="payment-method">Payment method</Label>
                                                    <select
                                                        id="payment-method"
                                                        name="method"
                                                        required
                                                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                                                    >
                                                        {paymentChannels.map((channel) => (
                                                            <option key={channel.method} value={channel.method}>
                                                                {channel.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <InputError message={errors.method} />
                                                </div>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="payment-reference">Transaction/reference number</Label>
                                                    <Input
                                                        id="payment-reference"
                                                        name="reference"
                                                        maxLength={100}
                                                        required
                                                    />
                                                    <InputError message={errors.reference} />
                                                </div>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="payment-proof">Receipt (JPG, PNG or PDF; max 5 MB)</Label>
                                                    <Input
                                                        id="payment-proof"
                                                        name="proof"
                                                        type="file"
                                                        accept=".jpg,.jpeg,.png,.pdf"
                                                        required
                                                    />
                                                    <InputError message={errors.proof} />
                                                </div>
                                                <InputError message={errors.payment} />
                                                <Button type="submit" disabled={processing}>
                                                    {processing ? 'Submitting...' : 'Submit payment proof'}
                                                </Button>
                                            </>
                                        )}
                                    </Form>
                                )}

                                {reservation.payment_submissions.length > 0 && (
                                    <div className="grid gap-3">
                                        <h2 className="font-semibold">Submitted payment proofs</h2>
                                        {reservation.payment_submissions.map((submission) => (
                                            <div key={submission.id} className="grid gap-1 rounded-md border p-3 text-sm">
                                                <p className="font-medium">
                                                    {submission.method.replaceAll('_', ' ')} · PHP {submission.amount} · {submission.status}
                                                </p>
                                                <p className="text-muted-foreground">
                                                    Reference: {submission.reference} · Submitted {submission.submitted_at}
                                                </p>
                                                {submission.rejection_reason && (
                                                    <p className="text-destructive">{submission.rejection_reason}</p>
                                                )}
                                                <a className="w-fit underline" href={submission.proof_url}>Download submitted receipt</a>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    <Card>
                        <CardHeader><CardTitle>Uploaded documents</CardTitle></CardHeader>
                        <CardContent className="grid gap-3">
                            {reservation.documents.map((document) => (
                                <div key={document.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
                                    <div className="grid gap-1">
                                        <span className="font-medium capitalize">{document.document_type.replaceAll('_', ' ')}</span>
                                        <span className="text-sm text-muted-foreground">{document.original_name}</span>
                                        <span className="text-xs capitalize text-muted-foreground">
                                            {document.verification_status}
                                            {document.expires_at ? ` · expires ${document.expires_at}` : ''}
                                        </span>
                                        {document.rejection_reason && (
                                            <span className="text-sm text-destructive">{document.rejection_reason}</span>
                                        )}
                                    </div>
                                    <a className="text-sm underline" href={document.download_url}>Download</a>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader><CardTitle>Payment history</CardTitle></CardHeader>
                    <CardContent className="grid gap-3">
                        {reservation.payments.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No payments have been recorded.</p>
                        ) : (
                            reservation.payments.map((payment) => (
                                <div key={payment.id} className="flex flex-wrap justify-between gap-2 border-b pb-3 last:border-0 last:pb-0">
                                    <div className="grid gap-1">
                                        <span className="font-medium capitalize">{payment.kind.replaceAll('_', ' ')}</span>
                                        <span className="text-sm text-muted-foreground">
                                            {payment.method.replaceAll('_', ' ')} · {payment.paid_at}
                                            {payment.reference ? ` · Ref: ${payment.reference}` : ''}
                                        </span>
                                    </div>
                                    <span className="font-medium">PHP {payment.amount}</span>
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

                {canCancel && (
                    <div className="grid gap-2">
                        {reservation.status === 'confirmed' && (
                            <p className="text-sm text-muted-foreground">
                                Cancelling at least 48 hours before pickup is eligible for a full down-payment refund. Later cancellations forfeit the down payment.
                            </p>
                        )}
                        <Form {...cancelReservation.form({ reservation: reservation.id })}>
                            {({ errors, processing }) => (
                                <div className="grid gap-2">
                                    <InputError message={errors.reservation} />
                                    <Button type="submit" variant="destructive" disabled={processing}>
                                        Cancel reservation
                                    </Button>
                                </div>
                            )}
                        </Form>
                    </div>
                )}
            </main>
        </>
    );
}
