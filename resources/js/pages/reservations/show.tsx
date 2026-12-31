import { Form, Head, Link, router, usePoll } from '@inertiajs/react';
import {
    ArrowLeft,
    Ban,
    Check,
    CreditCard,
    Download,
    History,
    MessageSquare,
    RefreshCw,
    Send,
    Upload,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import {
    destroy as cancelReservation,
    index as reservationsIndex,
    storeMessage,
    storePaymentProof as submitPaymentProof,
} from '@/actions/App/Http/Controllers/Customer/ReservationController';
import { EmptyState } from '@/components/empty-state';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { validateSelectedFiles } from '@/lib/file-validation';
import { cn } from '@/lib/utils';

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
    balance_due_amount?: string;
    security_deposit_due_amount?: string;
    refundable_down_payment_amount: string;
    vehicle: {
        id: number;
        name: string;
        make: string;
        model: string;
        year: number;
        current_mileage?: number;
    };
    documents: {
        id: number;
        document_type: string;
        original_name: string;
        verification_status: string;
        expires_at: string | null;
        rejection_reason: string | null;
        verification_note: string | null;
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
        proof_url: string | null;
        proof_mime_type: string | null;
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
    messages: {
        id: number;
        sender_id: number;
        sender_name: string;
        is_me: boolean;
        body: string;
        created_at: string | null;
    }[];
};

type AlternativeVehicle = {
    id: number;
    name: string;
    make: string;
    model: string;
    year: number;
};

type PaymentChannel = {
    method: string;
    label: string;
    account_name: string;
    account_number: string;
    bank_name: string | null;
    qr_image_url: string | null;
};

const WORKFLOW_STEPS = [
    { key: 'pending', label: 'Pending' },
    { key: 'awaiting_down_payment', label: 'Down payment' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'active', label: 'Active' },
    { key: 'completed', label: 'Completed' },
];

const peso = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

function formatPeso(value: string | number): string {
    return peso.format(Number(value));
}

export default function ReservationShow({
    reservation,
    canCancel,
    canSubmitDownPaymentProof,
    canRequestVehicleChange = false,
    alternativeVehicles = [],
    paymentChannels,
}: {
    reservation: ReservationDetail;
    canCancel: boolean;
    canSubmitDownPaymentProof: boolean;
    canRequestVehicleChange?: boolean;
    alternativeVehicles?: AlternativeVehicle[];
    paymentChannels: PaymentChannel[];
}) {
    usePoll(5000);
    const [proofOpen, setProofOpen] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [changeModalOpen, setChangeModalOpen] = useState(false);
    const [requestedVehicleId, setRequestedVehicleId] = useState(
        alternativeVehicles[0] ? String(alternativeVehicles[0].id) : '',
    );
    const [changeReason, setChangeReason] = useState('');
    const [sendingChange, setSendingChange] = useState(false);

    function submitVehicleChangeRequest(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const chosen = alternativeVehicles.find(
            (v) => String(v.id) === requestedVehicleId,
        );
        const vehicleText = chosen
            ? `${chosen.year} ${chosen.name} (${chosen.make} ${chosen.model})`
            : 'Another available vehicle';

        setSendingChange(true);
        router.post(
            storeMessage.url(reservation.id),
            {
                body: `[Vehicle Change Request]\nPreferred vehicle: ${vehicleText}\nReason: ${changeReason}`,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setChangeModalOpen(false);
                    setChangeReason('');
                    toast.success('Vehicle change request sent to staff.');
                },
                onFinish: () => setSendingChange(false),
            },
        );
    }

    const activeStepIndex = WORKFLOW_STEPS.findIndex(
        (step) => step.key === reservation.status,
    );

    return (
        <>
            <Head title={`Reservation #${reservation.id}`} />

            <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-3">
                    <Link
                        href={reservationsIndex()}
                        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                    >
                        <ArrowLeft className="size-3.5" />
                        My reservations
                    </Link>

                    <PageHeader
                        title={reservation.vehicle.name}
                        description={`Reservation #${reservation.id} · ${reservation.vehicle.year} ${reservation.vehicle.make} ${reservation.vehicle.model}${
                            reservation.vehicle.current_mileage !== undefined
                                ? ` · ${reservation.vehicle.current_mileage.toLocaleString()} km`
                                : ''
                        }`}
                        badge={<StatusBadge status={reservation.status} />}
                        actions={
                            <div className="flex flex-wrap gap-2">
                                {canSubmitDownPaymentProof && (
                                    <Button
                                        size="sm"
                                        onClick={() => setProofOpen(true)}
                                    >
                                        <Upload className="mr-1.5 size-4" />
                                        Submit payment proof
                                    </Button>
                                )}
                                {canRequestVehicleChange &&
                                    alternativeVehicles.length > 0 && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                setChangeModalOpen(true)
                                            }
                                        >
                                            <RefreshCw className="mr-1.5 size-4" />
                                            Request vehicle change
                                        </Button>
                                    )}
                                {canCancel && (
                                    <Button
                                        size="sm"
                                        variant="destructive"
                                        onClick={() => setCancelOpen(true)}
                                    >
                                        <Ban className="mr-1.5 size-4" />
                                        Cancel reservation
                                    </Button>
                                )}
                            </div>
                        }
                    />
                </div>

                {/* Step Progress */}
                {activeStepIndex >= 0 && (
                    <Card>
                        <CardContent className="pt-6">
                            <ol className="grid gap-3 sm:grid-cols-5">
                                {WORKFLOW_STEPS.map((step, index) => {
                                    const isCompleted = index < activeStepIndex;
                                    const isCurrent = index === activeStepIndex;

                                    return (
                                        <li
                                            key={step.key}
                                            className={cn(
                                                'flex items-center gap-2.5 rounded-lg border p-3 text-xs font-medium',
                                                isCurrent &&
                                                    'border-primary bg-primary/5 text-foreground',
                                                isCompleted &&
                                                    'border-border bg-muted/40 text-foreground',
                                                !isCurrent &&
                                                    !isCompleted &&
                                                    'border-border/60 text-muted-foreground',
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'flex size-6 shrink-0 items-center justify-center rounded-full text-[11px]',
                                                    isCurrent || isCompleted
                                                        ? 'bg-primary text-primary-foreground'
                                                        : 'bg-muted text-muted-foreground',
                                                )}
                                            >
                                                {isCompleted ? (
                                                    <Check className="size-3.5" />
                                                ) : (
                                                    index + 1
                                                )}
                                            </span>
                                            <span>{step.label}</span>
                                        </li>
                                    );
                                })}
                            </ol>
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                        label="Rental Fee"
                        value={formatPeso(reservation.rental_fee)}
                        helper={`${reservation.rented_periods} day(s) @ ${formatPeso(reservation.daily_rate_snapshot)}/day`}
                    />
                    <StatCard
                        label="Down Payment"
                        value={formatPeso(
                            reservation.down_payment_amount_snapshot,
                        )}
                        helper={`Paid: ${formatPeso(reservation.down_payment_paid_amount)}`}
                    />
                    <StatCard
                        label="Security Deposit"
                        value={formatPeso(
                            reservation.security_deposit_snapshot,
                        )}
                        helper="Collected at vehicle pickup"
                    />
                    <StatCard
                        label="Schedule"
                        value={`${reservation.rented_periods}d`}
                        helper={`${reservation.pickup_at} → ${reservation.expected_return_at}`}
                    />
                </div>

                {(reservation.status === 'awaiting_down_payment' ||
                    reservation.status === 'confirmed') && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                {reservation.status === 'awaiting_down_payment'
                                    ? 'Down-Payment Transfer Instructions'
                                    : 'Pickup Balance & Security Deposit Payment Options'}
                            </CardTitle>
                            <CardDescription>
                                {reservation.status === 'awaiting_down_payment' ? (
                                    <>
                                        Amount due:{' '}
                                        {formatPeso(
                                            reservation.down_payment_amount_snapshot,
                                        )}
                                        {reservation.down_payment_due_at
                                            ? ` · Due by ${reservation.down_payment_due_at}`
                                            : ''}
                                    </>
                                ) : (
                                    <>
                                        Remaining balance:{' '}
                                        {formatPeso(
                                            reservation.balance_due_amount ??
                                                Number(reservation.rental_fee) -
                                                    Number(
                                                        reservation.down_payment_paid_amount,
                                                    ),
                                        )}{' '}
                                        · Security deposit:{' '}
                                        {formatPeso(
                                            reservation.security_deposit_due_amount ??
                                                reservation.security_deposit_snapshot,
                                        )}{' '}
                                        (Payable via Cash, GCash, or Bank
                                        Transfer at pickup — share your
                                        reference number with staff)
                                    </>
                                )}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4">
                            {paymentChannels.length > 0 ? (
                                <div className="grid gap-4 md:grid-cols-2">
                                    {paymentChannels.map((channel) => {
                                        const isGcash =
                                            channel.method === 'e_wallet' ||
                                            channel.label
                                                .toLowerCase()
                                                .includes('gcash');
                                        const bgImage = isGcash
                                            ? '/gcash.jpg'
                                            : channel.method === 'bank_transfer'
                                              ? '/bpi.jpg'
                                              : null;

                                        return (
                                            <div
                                                key={channel.method}
                                                className={cn(
                                                    'relative flex flex-col gap-2 overflow-hidden rounded-xl border p-5 text-sm',
                                                    bgImage && 'text-white',
                                                )}
                                            >
                                                {bgImage && (
                                                    <>
                                                        <img
                                                            src={bgImage}
                                                            alt=""
                                                            aria-hidden="true"
                                                            className="absolute inset-0 size-full object-cover"
                                                        />
                                                        <div
                                                            aria-hidden="true"
                                                            className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/65 to-black/40"
                                                        />
                                                    </>
                                                )}
                                                <div className="relative z-10 flex flex-col gap-1.5">
                                                    <h3 className="text-base font-semibold tracking-tight">
                                                        {channel.label}
                                                    </h3>
                                                    {channel.bank_name && (
                                                        <p
                                                            className={cn(
                                                                'text-xs',
                                                                bgImage
                                                                    ? 'text-white/75'
                                                                    : 'text-muted-foreground',
                                                            )}
                                                        >
                                                            {channel.bank_name}
                                                        </p>
                                                    )}
                                                    <p className="pt-1">
                                                        Account name:{' '}
                                                        <span className="font-semibold">
                                                            {
                                                                channel.account_name
                                                            }
                                                        </span>
                                                    </p>
                                                    <p>
                                                        Account number:{' '}
                                                        <span className="font-mono font-semibold tracking-wide">
                                                            {
                                                                channel.account_number
                                                            }
                                                        </span>
                                                    </p>
                                                    {channel.qr_image_url && (
                                                        <img
                                                            src={
                                                                channel.qr_image_url
                                                            }
                                                            alt={`${channel.label} QR code`}
                                                            className="mt-2 h-40 w-40 rounded-lg border border-white/20 bg-white p-1.5 object-contain"
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    Transfer payment instructions are not
                                    configured yet. Please contact staff to
                                    arrange your down payment.
                                </p>
                            )}

                            {reservation.payment_submissions.length > 0 && (
                                <div className="space-y-3 border-t pt-4">
                                    <h3 className="text-sm font-semibold">
                                        Submitted Transfer Proofs
                                    </h3>
                                    {reservation.payment_submissions.map(
                                        (submission) => (
                                            <div
                                                key={submission.id}
                                                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                                            >
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium capitalize">
                                                            {submission.method.replaceAll(
                                                                '_',
                                                                ' ',
                                                            )}
                                                        </span>
                                                        <StatusBadge
                                                            status={
                                                                submission.status
                                                            }
                                                        />
                                                        <span className="tabular-nums">
                                                            {formatPeso(
                                                                submission.amount,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        Ref:{' '}
                                                        {submission.reference} ·{' '}
                                                        {
                                                            submission.submitted_at
                                                        }
                                                    </p>
                                                    {submission.rejection_reason && (
                                                        <p className="text-xs text-destructive">
                                                            {
                                                                submission.rejection_reason
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    variant="outline"
                                                >
                                                    <a
                                                        href={
                                                            submission.proof_url
                                                        }
                                                    >
                                                        <Download className="mr-1.5 size-3.5" />
                                                        Receipt
                                                    </a>
                                                </Button>
                                            </div>
                                        ),
                                    )}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Uploaded Documents
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-3">
                            {reservation.documents.map((document) => (
                                <div
                                    key={document.id}
                                    className="flex items-center justify-between gap-3 rounded-lg border p-3.5 text-sm"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium capitalize">
                                                {document.document_type.replaceAll(
                                                    '_',
                                                    ' ',
                                                )}
                                            </span>
                                            <StatusBadge
                                                status={
                                                    document.verification_status
                                                }
                                            />
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {document.original_name}
                                            {document.expires_at
                                                ? ` · expires ${document.expires_at}`
                                                : ''}
                                        </p>
                                        {document.rejection_reason && (
                                            <p className="text-xs text-destructive">
                                                {document.rejection_reason}
                                            </p>
                                        )}
                                        {document.verification_note && (
                                            <p className="text-xs text-muted-foreground">
                                                Note:{' '}
                                                {document.verification_note}
                                            </p>
                                        )}
                                    </div>
                                    <Button asChild size="sm" variant="outline">
                                        <a href={document.download_url}>
                                            <Download className="size-3.5" />
                                        </a>
                                    </Button>
                                </div>
                            ))}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Payment History
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {reservation.payments.length > 0 ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Kind</TableHead>
                                            <TableHead>Method</TableHead>
                                            <TableHead>Reference / Notes</TableHead>
                                            <TableHead>Date</TableHead>
                                            <TableHead className="text-right">
                                                Amount
                                            </TableHead>
                                            <TableHead className="text-right">
                                                Receipt
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {reservation.payments.map((payment) => (
                                            <TableRow key={payment.id}>
                                                <TableCell className="font-medium capitalize">
                                                    {payment.kind.replaceAll(
                                                        '_',
                                                        ' ',
                                                    )}
                                                </TableCell>
                                                <TableCell className="capitalize">
                                                    {payment.method.replaceAll(
                                                        '_',
                                                        ' ',
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-xs text-muted-foreground">
                                                    <div className="font-mono">
                                                        {payment.reference ??
                                                            '—'}
                                                    </div>
                                                    {payment.notes && (
                                                        <div className="mt-0.5 max-w-xs whitespace-normal text-foreground/80">
                                                            {payment.notes}
                                                        </div>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-xs text-muted-foreground tabular-nums">
                                                    {payment.paid_at}
                                                </TableCell>
                                                <TableCell className="text-right font-medium tabular-nums">
                                                    {formatPeso(payment.amount)}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {payment.proof_url ? (
                                                        <Button
                                                            asChild
                                                            size="sm"
                                                            variant="outline"
                                                        >
                                                            <a
                                                                href={
                                                                    payment.proof_url
                                                                }
                                                            >
                                                                <Download className="mr-1.5 size-3.5" />
                                                                Receipt
                                                            </a>
                                                        </Button>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground">
                                                            —
                                                        </span>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            ) : (
                                <EmptyState
                                    icon={CreditCard}
                                    title="No payments recorded"
                                    description="Verified payments will appear here."
                                />
                            )}
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">
                            Status History
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {reservation.status_history.length > 0 ? (
                            <div className="space-y-4">
                                {reservation.status_history.map(
                                    (entry, index) => (
                                        <div
                                            key={`${entry.created_at}-${index}`}
                                            className="border-l-2 border-border pl-4"
                                        >
                                            <div className="flex items-center gap-2">
                                                <StatusBadge
                                                    status={entry.to_status}
                                                />
                                                <span className="text-xs text-muted-foreground">
                                                    {entry.created_at ?? ''}
                                                    {entry.changed_by
                                                        ? ` · ${entry.changed_by}`
                                                        : ''}
                                                </span>
                                            </div>
                                            {entry.reason && (
                                                <p className="mt-1.5 text-sm text-muted-foreground">
                                                    {entry.reason}
                                                </p>
                                            )}
                                        </div>
                                    ),
                                )}
                            </div>
                        ) : (
                            <EmptyState
                                icon={History}
                                title="No status updates yet"
                            />
                        )}
                    </CardContent>
                </Card>

                {/* Conversation Box */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">
                            Messages with Staff
                        </CardTitle>
                        <CardDescription>
                            Ask questions, clarify payment amounts, or
                            coordinate vehicle changes and refunds.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-4">
                        {reservation.messages.length > 0 ? (
                            <div className="grid max-h-80 gap-3 overflow-y-auto rounded-lg border bg-muted/20 p-4">
                                {reservation.messages.map((msg) => (
                                    <div
                                        key={msg.id}
                                        className={`flex flex-col gap-1 rounded-lg border px-3.5 py-2.5 text-sm ${
                                            msg.is_me
                                                ? 'ml-auto max-w-[85%] bg-primary text-primary-foreground'
                                                : 'mr-auto max-w-[85%] bg-card'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-3 text-[11px] opacity-75">
                                            <span className="font-semibold">
                                                {msg.sender_name}
                                            </span>
                                            <span>{msg.created_at}</span>
                                        </div>
                                        <p className="whitespace-pre-wrap">
                                            {msg.body}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <EmptyState
                                icon={MessageSquare}
                                title="No messages yet"
                                description="Send a message below if you need help with your payment or booking."
                            />
                        )}

                        <Form
                            {...storeMessage.form({
                                reservation: reservation.id,
                            })}
                            resetOnSuccess
                            onSuccess={() => toast.success('Message sent.')}
                            className="flex flex-col gap-2 sm:flex-row"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="flex-1">
                                        <Textarea
                                            name="body"
                                            rows={2}
                                            placeholder="Write a message to staff... (Press Enter to send)"
                                            required
                                            maxLength={2000}
                                            onKeyDown={(event) => {
                                                if (
                                                    event.key === 'Enter' &&
                                                    !event.shiftKey
                                                ) {
                                                    event.preventDefault();
                                                    event.currentTarget.form?.requestSubmit();
                                                }
                                            }}
                                        />
                                        <InputError message={errors.body} />
                                    </div>
                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        className="self-end"
                                    >
                                        {processing ? (
                                            <Spinner />
                                        ) : (
                                            <Send className="mr-1.5 size-4" />
                                        )}
                                        Send
                                    </Button>
                                </>
                            )}
                        </Form>
                    </CardContent>
                </Card>
            </main>

            {/* Request Vehicle Change Modal */}
            <Dialog open={changeModalOpen} onOpenChange={setChangeModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Request vehicle change</DialogTitle>
                        <DialogDescription>
                            Send a vehicle change request to staff. Staff will
                            review availability and confirm with you here.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={submitVehicleChangeRequest}
                        className="grid gap-4 py-2"
                    >
                        <div className="grid gap-1.5">
                            <Label htmlFor="preferred-vehicle">
                                Preferred vehicle
                            </Label>
                            <Select
                                value={requestedVehicleId}
                                onValueChange={setRequestedVehicleId}
                                required
                            >
                                <SelectTrigger id="preferred-vehicle">
                                    <SelectValue placeholder="Select a vehicle" />
                                </SelectTrigger>
                                <SelectContent>
                                    {alternativeVehicles.map((v) => (
                                        <SelectItem
                                            key={v.id}
                                            value={String(v.id)}
                                        >
                                            {v.year} {v.name} · {v.make}{' '}
                                            {v.model}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="change-reason">Reason</Label>
                            <Textarea
                                id="change-reason"
                                rows={3}
                                value={changeReason}
                                onChange={(e) =>
                                    setChangeReason(e.target.value)
                                }
                                placeholder="Why would you like to switch vehicles?"
                                required
                                maxLength={500}
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setChangeModalOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={sendingChange}>
                                {sendingChange && <Spinner />}
                                Send request
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Submit Down Payment Proof Modal */}
            <Dialog open={proofOpen} onOpenChange={setProofOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Submit transfer receipt</DialogTitle>
                        <DialogDescription>
                            Upload proof of your{' '}
                            {formatPeso(
                                reservation.down_payment_amount_snapshot,
                            )}{' '}
                            down-payment transfer for staff verification.
                        </DialogDescription>
                    </DialogHeader>
                    <Form
                        {...submitPaymentProof.form({
                            reservation: reservation.id,
                        })}
                        onSuccess={() => {
                            setProofOpen(false);
                            toast.success(
                                'Payment proof submitted for review.',
                            );
                        }}
                        className="grid gap-4 py-2"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="payment-method">
                                        Payment method
                                    </Label>
                                    <Select
                                        name="method"
                                        defaultValue={
                                            paymentChannels[0]?.method
                                        }
                                        required
                                    >
                                        <SelectTrigger id="payment-method">
                                            <SelectValue placeholder="Select method" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {paymentChannels.map((channel) => (
                                                <SelectItem
                                                    key={channel.method}
                                                    value={channel.method}
                                                >
                                                    {channel.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.method} />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="payment-reference">
                                        Transaction / reference number
                                    </Label>
                                    <Input
                                        id="payment-reference"
                                        name="reference"
                                        maxLength={100}
                                        required
                                    />
                                    <InputError message={errors.reference} />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="payment-proof">
                                        Receipt (JPG, PNG, or PDF · max 5 MB)
                                    </Label>
                                    <Input
                                        id="payment-proof"
                                        name="proof"
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.pdf"
                                        required
                                        onChange={(event) =>
                                            validateSelectedFiles(event, 5)
                                        }
                                    />
                                    <InputError message={errors.proof} />
                                </div>

                                <InputError message={errors.payment} />

                                <DialogFooter className="pt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setProofOpen(false)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit" disabled={processing}>
                                        {processing && <Spinner />}
                                        Submit proof
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>

            {/* Cancel Reservation Confirmation Modal */}
            <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Cancel reservation</DialogTitle>
                        <DialogDescription>
                            {reservation.status === 'confirmed'
                                ? 'Cancelling at least 48 hours before pickup is eligible for a full down-payment refund. Later cancellations forfeit the down payment.'
                                : 'Are you sure you want to cancel this reservation request?'}
                        </DialogDescription>
                    </DialogHeader>
                    <Form
                        {...cancelReservation.form({
                            reservation: reservation.id,
                        })}
                        onSuccess={() => {
                            setCancelOpen(false);
                            toast.success('Reservation cancelled.');
                        }}
                    >
                        {({ errors, processing }) => (
                            <>
                                <InputError message={errors.reservation} />
                                <DialogFooter>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setCancelOpen(false)}
                                    >
                                        Keep reservation
                                    </Button>
                                    <Button
                                        type="submit"
                                        variant="destructive"
                                        disabled={processing}
                                    >
                                        {processing && <Spinner />}
                                        Confirm cancellation
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>
        </>
    );
}
