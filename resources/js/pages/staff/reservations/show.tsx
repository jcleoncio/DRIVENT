import { Form, Head, Link, usePoll } from '@inertiajs/react';
import {
    ArrowLeft,
    Ban,
    CarFront,
    CheckCircle2,
    ClipboardCheck,
    CreditCard,
    Download,
    Eye,
    FileArchive,
    FileCheck2,
    History,
    KeyRound,
    MessageSquare,
    Plus,
    Printer,
    RefreshCw,
    RotateCcw,
    Send,
    ShieldAlert,
    Trash2,
    Wallet,
    XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { validateSelectedFiles } from '@/lib/file-validation';
import {
    approve as approveReservation,
    approvePaymentSubmission,
    cancelByBusiness as cancelReservationByBusiness,
    downloadArchive,
    index as reservationsIndex,
    recordPickup,
    recordReturn,
    rejectPaymentSubmission,
    reject as rejectReservation,
    replaceVehicle as replaceReservationVehicle,
    storeChargePayment,
    storeMessage,
    storePayment as storeReservationPayment,
    updateDocument as updateReservationDocument,
} from '@/actions/App/Http/Controllers/Staff/ReservationController';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';

type ReservationDocument = {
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
    verification_note: string | null;
    download_url: string;
};

type PaymentSubmission = {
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
};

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
        plate_number?: string;
        current_mileage?: number;
    };
    documents: ReservationDocument[];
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
        recorded_by: string;
    }[];
    payment_submissions: PaymentSubmission[];
    rental_events: {
        id: number;
        event_type: 'pickup' | 'return';
        occurred_at: string;
        odometer: number;
        fuel_level: number;
        damage_notes: string | null;
        notes: string | null;
        recorded_by: string;
        photos: {
            id: number;
            download_url: string;
        }[];
    }[];
    charges: {
        id: number;
        charge_type: string;
        description: string;
        amount: string;
        charged_at: string;
        created_by: string;
        deposit_deductions: {
            amount: string;
            recorded_by: string;
        }[];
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

type ReplacementVehicle = {
    id: number;
    name: string;
    make: string;
    model: string;
    year: number;
};

type ActiveModal =
    | 'approve'
    | 'reject'
    | 'payment'
    | 'pickup'
    | 'return'
    | 'charge_payment'
    | 'replace_vehicle'
    | 'cancel_business'
    | null;

const peso = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

function formatPeso(value: string | number): string {
    return peso.format(Number(value));
}

export default function StaffReservationShow({
    reservation,
    canApprove,
    canRecordDownPayment,
    downPaymentPaidAmount,
    refundableDownPaymentAmount,
    canCancelByBusiness,
    canReplaceVehicle,
    replacementVehicles,
    canRecordPickup,
    canRecordReturn,
    canRecordChargePayment,
    balanceDueAmount,
    securityDepositDueAmount,
    securityDepositHeldAmount,
    outstandingChargeAmount,
}: {
    reservation: ReservationDetail;
    canApprove: boolean;
    canRecordDownPayment: boolean;
    downPaymentPaidAmount: string;
    refundableDownPaymentAmount: string;
    canCancelByBusiness: boolean;
    canReplaceVehicle: boolean;
    replacementVehicles: ReplacementVehicle[];
    canRecordPickup: boolean;
    canRecordReturn: boolean;
    canRecordChargePayment: boolean;
    balanceDueAmount: string;
    securityDepositDueAmount: string;
    securityDepositHeldAmount: string;
    outstandingChargeAmount: string;
}) {
    usePoll(5000);
    const [activeModal, setActiveModal] = useState<ActiveModal>(null);
    const [docModal, setDocModal] = useState<{
        document: ReservationDocument;
        action: 'verified' | 'rejected';
    } | null>(null);
    const [proofModal, setProofModal] = useState<{
        submission: PaymentSubmission;
        action: 'approve' | 'reject';
    } | null>(null);
    const [previewFile, setPreviewFile] = useState<{
        title: string;
        inlineUrl: string;
        downloadUrl: string;
        isPdf: boolean;
    } | null>(null);
    const [receiptOpen, setReceiptOpen] = useState(false);
    const [chargeRows, setChargeRows] = useState<number[]>([]);

    const pickupEvent = reservation.rental_events.find(
        (event) => event.event_type === 'pickup',
    );
    const pendingDocsCount = reservation.documents.filter(
        (doc) => doc.verification_status === 'pending',
    ).length;
    const paymentsCount =
        reservation.payments.length + reservation.payment_submissions.length;
    const pendingProofsCount = reservation.payment_submissions.filter(
        (sub) => sub.status === 'pending',
    ).length;
    const inspectionsCount =
        reservation.rental_events.length + reservation.charges.length;
    const historyCount = reservation.status_history.length;
    const messagesCount = reservation.messages.length;

    const seenStorageKey = `drivent_staff_res_seen_${reservation.id}`;
    const [activeTab, setActiveTab] = useState('overview');
    const [seenCounts, setSeenCounts] = useState<Record<string, number>>(() => {
        if (typeof window === 'undefined') {
            return {};
        }

        try {
            const raw = window.localStorage.getItem(seenStorageKey);
            return raw ? (JSON.parse(raw) as Record<string, number>) : {};
        } catch {
            return {};
        }
    });

    const tabTotals: Record<string, number> = {
        overview: pendingDocsCount,
        payments: paymentsCount,
        inspections: inspectionsCount,
        history: historyCount,
        messages: messagesCount,
    };

    useEffect(() => {
        const currentForActive = tabTotals[activeTab] ?? 0;
        if ((seenCounts[activeTab] ?? -1) === currentForActive) {
            return;
        }

        const next = {
            ...seenCounts,
            [activeTab]: currentForActive,
        };
        setSeenCounts(next);

        try {
            window.localStorage.setItem(seenStorageKey, JSON.stringify(next));
        } catch {
            // Ignore storage quota errors
        }
    }, [
        activeTab,
        pendingDocsCount,
        paymentsCount,
        inspectionsCount,
        historyCount,
        messagesCount,
        seenStorageKey,
    ]);

    const unreadDocs = Math.max(0, pendingDocsCount - (seenCounts.overview ?? 0));
    const unreadPayments = Math.max(0, paymentsCount - (seenCounts.payments ?? 0));
    const unreadInspections = Math.max(
        0,
        inspectionsCount - (seenCounts.inspections ?? 0),
    );
    const unreadHistory = Math.max(0, historyCount - (seenCounts.history ?? 0));
    const unreadMessages = Math.max(
        0,
        messagesCount - (seenCounts.messages ?? 0),
    );
    const canShowPaymentModal =
        canRecordDownPayment || Number(refundableDownPaymentAmount) > 0;
    const isRefund = !canRecordDownPayment;

    function addChargeRow() {
        setChargeRows((rows) => [
            ...rows,
            rows.length > 0 ? Math.max(...rows) + 1 : 0,
        ]);
    }

    const receiptContent = (
        <div className="rounded-lg border bg-white p-5 font-mono text-xs text-black print:border-0 print:p-0">
            <div className="border-b border-dashed border-neutral-400 pb-3 text-center">
                <p className="text-sm font-bold tracking-wider uppercase">
                    DRIVENT CAR RENTAL
                </p>
                <p className="text-[11px] text-neutral-600">
                    Official Transaction Receipt
                </p>
                <p className="mt-1">
                    Receipt #{reservation.id} ·{' '}
                    {new Date().toLocaleDateString()}
                </p>
            </div>

            <div className="space-y-1 border-b border-dashed border-neutral-400 py-3">
                <div className="flex justify-between">
                    <span>Customer:</span>
                    <span className="font-semibold">
                        {reservation.customer.name}
                    </span>
                </div>
                <div className="flex justify-between">
                    <span>Vehicle:</span>
                    <span>
                        {reservation.vehicle.year} {reservation.vehicle.name}
                    </span>
                </div>
                {reservation.vehicle.plate_number && (
                    <div className="flex justify-between">
                        <span>Plate:</span>
                        <span>{reservation.vehicle.plate_number}</span>
                    </div>
                )}
                <div className="flex justify-between">
                    <span>Pickup:</span>
                    <span>{reservation.pickup_at}</span>
                </div>
                <div className="flex justify-between">
                    <span>Return:</span>
                    <span>{reservation.expected_return_at}</span>
                </div>
            </div>

            {reservation.rental_events.length > 0 && (
                <div className="space-y-1 border-b border-dashed border-neutral-400 py-3">
                    <p className="font-bold uppercase">Inspection Summary</p>
                    {reservation.rental_events.map((event) => (
                        <div key={event.id} className="flex justify-between">
                            <span className="capitalize">
                                {event.event_type}:
                            </span>
                            <span>
                                {event.odometer.toLocaleString()} km · Fuel{' '}
                                {event.fuel_level}/8
                            </span>
                        </div>
                    ))}
                </div>
            )}

            <div className="space-y-1 border-b border-dashed border-neutral-400 py-3">
                <p className="font-bold uppercase">Rental &amp; Fees</p>
                <div className="flex justify-between">
                    <span>
                        Rate ({reservation.rented_periods}d ×{' '}
                        {formatPeso(reservation.daily_rate_snapshot)}):
                    </span>
                    <span>{formatPeso(reservation.rental_fee)}</span>
                </div>
                <div className="flex justify-between">
                    <span>Security Deposit:</span>
                    <span>
                        {formatPeso(reservation.security_deposit_snapshot)}
                    </span>
                </div>
                {reservation.charges.map((charge) => (
                    <div key={charge.id} className="flex justify-between">
                        <span className="capitalize">
                            {charge.charge_type} ({charge.description}):
                        </span>
                        <span>{formatPeso(charge.amount)}</span>
                    </div>
                ))}
            </div>

            <div className="space-y-1 border-b border-dashed border-neutral-400 py-3">
                <p className="font-bold uppercase">Payments &amp; References</p>
                {reservation.payments.map((payment) => (
                    <div key={payment.id} className="space-y-0.5">
                        <div className="flex justify-between">
                            <span className="capitalize">
                                {payment.kind.replaceAll('_', ' ')} (
                                {payment.method.replaceAll('_', ' ')})
                            </span>
                            <span>{formatPeso(payment.amount)}</span>
                        </div>
                        {payment.reference && (
                            <div className="text-[10px] text-neutral-600">
                                Ref: {payment.reference}
                            </div>
                        )}
                    </div>
                ))}
            </div>

            <div className="pt-3 text-center text-[10px] text-neutral-600">
                <p>Thank you for driving with Drivent!</p>
            </div>
        </div>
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
                        Back to reservations
                    </Link>

                    <PageHeader
                        title={`Reservation #${reservation.id}`}
                        description={`${reservation.customer.name} · ${reservation.vehicle.year} ${reservation.vehicle.name} (${reservation.vehicle.make} ${reservation.vehicle.model})`}
                        badge={<StatusBadge status={reservation.status} />}
                        actions={
                            <div className="flex flex-wrap gap-2">
                                {canApprove && (
                                    <>
                                        <Button
                                            size="sm"
                                            onClick={() =>
                                                setActiveModal('approve')
                                            }
                                        >
                                            <CheckCircle2 className="mr-1.5 size-4" />
                                            Approve
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="destructive"
                                            onClick={() =>
                                                setActiveModal('reject')
                                            }
                                        >
                                            <XCircle className="mr-1.5 size-4" />
                                            Reject
                                        </Button>
                                    </>
                                )}
                                {canRecordPickup && (
                                    <Button
                                        size="sm"
                                        onClick={() => setActiveModal('pickup')}
                                    >
                                        <KeyRound className="mr-1.5 size-4" />
                                        Record pickup
                                    </Button>
                                )}
                                {canRecordReturn && pickupEvent && (
                                    <Button
                                        size="sm"
                                        onClick={() => setActiveModal('return')}
                                    >
                                        <RotateCcw className="mr-1.5 size-4" />
                                        Record return
                                    </Button>
                                )}
                                {canShowPaymentModal && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            setActiveModal('payment')
                                        }
                                    >
                                        <CreditCard className="mr-1.5 size-4" />
                                        {isRefund
                                            ? 'Record refund'
                                            : 'Record down payment'}
                                    </Button>
                                )}
                                {canRecordChargePayment && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            setActiveModal('charge_payment')
                                        }
                                    >
                                        <Wallet className="mr-1.5 size-4" />
                                        Collect charges
                                    </Button>
                                )}
                                {canReplaceVehicle && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            setActiveModal('replace_vehicle')
                                        }
                                    >
                                        <RefreshCw className="mr-1.5 size-4" />
                                        Replace vehicle
                                    </Button>
                                )}
                                {canCancelByBusiness && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="text-destructive hover:text-destructive"
                                        onClick={() =>
                                            setActiveModal('cancel_business')
                                        }
                                    >
                                        <Ban className="mr-1.5 size-4" />
                                        Cancel by business
                                    </Button>
                                )}
                                <Button asChild size="sm" variant="outline">
                                    <a href={downloadArchive.url(reservation.id)}>
                                        <FileArchive className="mr-1.5 size-4" />
                                        Download All (ZIP)
                                    </a>
                                </Button>
                                {reservation.status === 'completed' && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setReceiptOpen(true)}
                                    >
                                        <Printer className="mr-1.5 size-4" />
                                        Print receipt
                                    </Button>
                                )}
                            </div>
                        }
                    />
                </div>

                {/* Key Financial & Deposit Summary */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                        label="Rental Fee"
                        value={formatPeso(reservation.rental_fee)}
                        helper={`${reservation.rented_periods} day(s) @ ${formatPeso(reservation.daily_rate_snapshot)}/day`}
                        icon={CarFront}
                    />
                    <StatCard
                        label="Down Payment Paid"
                        value={formatPeso(downPaymentPaidAmount)}
                        helper={`Required: ${formatPeso(reservation.down_payment_amount_snapshot)} (${reservation.down_payment_percent_snapshot}%)`}
                        icon={CreditCard}
                    />
                    <StatCard
                        label="Security Deposit Held"
                        value={formatPeso(securityDepositHeldAmount)}
                        helper={`Snapshot: ${formatPeso(reservation.security_deposit_snapshot)}`}
                        icon={ShieldAlert}
                    />
                    <StatCard
                        label="Outstanding Charges"
                        value={formatPeso(outstandingChargeAmount)}
                        helper={`Balance due: ${formatPeso(balanceDueAmount)}`}
                        icon={Wallet}
                        tone={
                            Number(outstandingChargeAmount) > 0
                                ? 'warning'
                                : 'default'
                        }
                    />
                </div>

                <Tabs
                    value={activeTab}
                    onValueChange={setActiveTab}
                    className="w-full"
                >
                    <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl p-1 sm:grid-cols-5">
                        <TabsTrigger
                            value="overview"
                            className="w-full justify-center py-2"
                        >
                            <span>Overview &amp; Docs</span>
                            {unreadDocs > 0 && (
                                <span className="inline-flex h-5 min-w-5 items-center justify-center gap-1 rounded-full bg-amber-500/15 px-1.5 text-[11px] font-semibold text-amber-700 tabular-nums dark:text-amber-300">
                                    <span className="size-1.5 rounded-full bg-amber-500" />
                                    {unreadDocs}
                                </span>
                            )}
                        </TabsTrigger>

                        <TabsTrigger
                            value="payments"
                            className="w-full justify-center py-2"
                        >
                            <span>Payments &amp; Proofs</span>
                            {unreadPayments > 0 && (
                                <span
                                    className={
                                        pendingProofsCount > 0
                                            ? 'inline-flex h-5 min-w-5 items-center justify-center gap-1 rounded-full bg-amber-500/15 px-1.5 text-[11px] font-semibold text-amber-700 tabular-nums dark:text-amber-300'
                                            : 'inline-flex h-5 min-w-5 items-center justify-center gap-1 rounded-full bg-foreground/10 px-1.5 text-[11px] font-semibold text-foreground/80 tabular-nums'
                                    }
                                >
                                    <span
                                        className={
                                            pendingProofsCount > 0
                                                ? 'size-1.5 rounded-full bg-amber-500'
                                                : 'size-1.5 rounded-full bg-foreground/60'
                                        }
                                    />
                                    {unreadPayments}
                                </span>
                            )}
                        </TabsTrigger>

                        <TabsTrigger
                            value="inspections"
                            className="w-full justify-center py-2"
                        >
                            <span>Inspections</span>
                            {unreadInspections > 0 && (
                                <span className="inline-flex h-5 min-w-5 items-center justify-center gap-1 rounded-full bg-foreground/10 px-1.5 text-[11px] font-semibold text-foreground/80 tabular-nums">
                                    <span className="size-1.5 rounded-full bg-foreground/60" />
                                    {unreadInspections}
                                </span>
                            )}
                        </TabsTrigger>

                        <TabsTrigger
                            value="history"
                            className="w-full justify-center py-2"
                        >
                            <span>Status History</span>
                            {unreadHistory > 0 && (
                                <span className="inline-flex h-5 min-w-5 items-center justify-center gap-1 rounded-full bg-foreground/10 px-1.5 text-[11px] font-semibold text-foreground/80 tabular-nums">
                                    <span className="size-1.5 rounded-full bg-foreground/60" />
                                    {unreadHistory}
                                </span>
                            )}
                        </TabsTrigger>

                        <TabsTrigger
                            value="messages"
                            className="col-span-2 w-full justify-center py-2 sm:col-span-1"
                        >
                            <span>Messages</span>
                            {unreadMessages > 0 && (
                                <span className="inline-flex h-5 min-w-5 items-center justify-center gap-1 rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
                                    <span className="size-1.5 rounded-full bg-emerald-400" />
                                    {unreadMessages}
                                </span>
                            )}
                        </TabsTrigger>
                    </TabsList>

                    {/* Overview & Documents */}
                    <TabsContent value="overview" className="grid gap-6">
                        <div className="grid gap-4 lg:grid-cols-2">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">
                                        Customer Profile
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="grid gap-2 text-sm">
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-muted-foreground">
                                            Name
                                        </span>
                                        <span className="font-medium">
                                            {reservation.customer.name}
                                        </span>
                                    </div>
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-muted-foreground">
                                            Email
                                        </span>
                                        <span>
                                            {reservation.customer.email}
                                        </span>
                                    </div>
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-muted-foreground">
                                            Phone
                                        </span>
                                        <span>
                                            {reservation.customer.phone ??
                                                'Not provided'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-muted-foreground">
                                            Date of birth
                                        </span>
                                        <span>
                                            {reservation.customer
                                                .date_of_birth ??
                                                'Not provided'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-muted-foreground">
                                            Age at booking
                                        </span>
                                        <span>
                                            {reservation.customer_age_at_booking}{' '}
                                            years
                                        </span>
                                    </div>
                                    <div className="flex justify-between gap-4 pt-1">
                                        <span className="text-muted-foreground">
                                            Address
                                        </span>
                                        <span className="text-right">
                                            {reservation.customer.address ??
                                                'Not provided'}
                                        </span>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">
                                        Booking Snapshot
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="grid gap-2 text-sm">
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-muted-foreground">
                                            Vehicle
                                        </span>
                                        <span className="font-medium">
                                            {reservation.vehicle.year}{' '}
                                            {reservation.vehicle.name}
                                        </span>
                                    </div>
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-muted-foreground">
                                            Pickup
                                        </span>
                                        <span className="tabular-nums">
                                            {reservation.pickup_at}
                                        </span>
                                    </div>
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-muted-foreground">
                                            Expected return
                                        </span>
                                        <span className="tabular-nums">
                                            {reservation.expected_return_at}
                                        </span>
                                    </div>
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-muted-foreground">
                                            Periods
                                        </span>
                                        <span>
                                            {reservation.rented_periods} × 24h
                                        </span>
                                    </div>
                                    <div className="flex justify-between border-b pb-2">
                                        <span className="text-muted-foreground">
                                            Security deposit
                                        </span>
                                        <span className="tabular-nums">
                                            {formatPeso(
                                                reservation.security_deposit_snapshot,
                                            )}
                                        </span>
                                    </div>
                                    {reservation.down_payment_due_at && (
                                        <div className="flex justify-between pt-1">
                                            <span className="text-muted-foreground">
                                                Down payment due
                                            </span>
                                            <span className="font-medium tabular-nums">
                                                {
                                                    reservation.down_payment_due_at
                                                }
                                            </span>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Identity Documents
                                </CardTitle>
                                <CardDescription>
                                    Review uploaded IDs and driver&apos;s
                                    license before approving.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="grid gap-4 md:grid-cols-2">
                                {reservation.documents.map((document) => (
                                    <div
                                        key={document.id}
                                        className="flex flex-col justify-between gap-4 rounded-xl border p-4"
                                    >
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-semibold capitalize">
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
                                            <p className="text-sm">
                                                {document.original_name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {document.mime_type} ·{' '}
                                                {(
                                                    document.size_bytes /
                                                    1024 /
                                                    1024
                                                ).toFixed(2)}{' '}
                                                MB
                                                {document.expires_at
                                                    ? ` · expires ${document.expires_at}`
                                                    : ''}
                                            </p>
                                            {document.verified_by && (
                                                <p className="text-xs text-muted-foreground">
                                                    Reviewed by{' '}
                                                    {document.verified_by}
                                                    {document.verified_at
                                                        ? ` · ${document.verified_at}`
                                                        : ''}
                                                </p>
                                            )}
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

                                        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                                            <div className="flex gap-1.5">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        setPreviewFile({
                                                            title: document.original_name,
                                                            inlineUrl: `${document.download_url}?inline=1`,
                                                            downloadUrl:
                                                                document.download_url,
                                                            isPdf:
                                                                document.mime_type ===
                                                                'application/pdf',
                                                        })
                                                    }
                                                >
                                                    <Eye className="mr-1.5 size-3.5" />
                                                    Preview
                                                </Button>
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    variant="outline"
                                                >
                                                    <a
                                                        href={
                                                            document.download_url
                                                        }
                                                    >
                                                        <Download className="size-3.5" />
                                                    </a>
                                                </Button>
                                            </div>

                                            {canApprove &&
                                                document.verification_status ===
                                                    'pending' && (
                                                    <div className="flex gap-1.5">
                                                        <Button
                                                            size="sm"
                                                            onClick={() =>
                                                                setDocModal({
                                                                    document,
                                                                    action: 'verified',
                                                                })
                                                            }
                                                        >
                                                            Verify
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            variant="destructive"
                                                            onClick={() =>
                                                                setDocModal({
                                                                    document,
                                                                    action: 'rejected',
                                                                })
                                                            }
                                                        >
                                                            Reject
                                                        </Button>
                                                    </div>
                                                )}
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* Payments & Proofs */}
                    <TabsContent value="payments" className="grid gap-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Recorded Payments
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
                                                <TableHead>Recorded By</TableHead>
                                                <TableHead>Date</TableHead>
                                                <TableHead className="text-right">
                                                    Amount
                                                </TableHead>
                                                <TableHead className="text-right">
                                                    Proof
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {reservation.payments.map(
                                                (payment) => (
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
                                                                    {
                                                                        payment.notes
                                                                    }
                                                                </div>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="text-muted-foreground">
                                                            {
                                                                payment.recorded_by
                                                            }
                                                        </TableCell>
                                                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                                                            {payment.paid_at}
                                                        </TableCell>
                                                        <TableCell className="text-right font-medium tabular-nums">
                                                            {formatPeso(
                                                                payment.amount,
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            {payment.proof_url ? (
                                                                <div className="flex justify-end gap-1">
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="outline"
                                                                        onClick={() =>
                                                                            setPreviewFile(
                                                                                {
                                                                                    title: `Refund Proof · #${payment.id}`,
                                                                                    inlineUrl: `${payment.proof_url}?inline=1`,
                                                                                    downloadUrl:
                                                                                        payment.proof_url!,
                                                                                    isPdf:
                                                                                        payment.proof_mime_type ===
                                                                                        'application/pdf',
                                                                                },
                                                                            )
                                                                        }
                                                                    >
                                                                        <Eye className="size-3.5" />
                                                                    </Button>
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
                                                                            <Download className="size-3.5" />
                                                                        </a>
                                                                    </Button>
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs text-muted-foreground">
                                                                    —
                                                                </span>
                                                            )}
                                                        </TableCell>
                                                    </TableRow>
                                                ),
                                            )}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <EmptyState
                                        icon={CreditCard}
                                        title="No payments recorded"
                                        description="Verified transfers and cash payments will appear here."
                                    />
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Customer Transfer Proofs
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="grid gap-4">
                                {reservation.payment_submissions.length > 0 ? (
                                    reservation.payment_submissions.map(
                                        (submission) => (
                                            <div
                                                key={submission.id}
                                                className="flex flex-col justify-between gap-4 rounded-xl border p-4 sm:flex-row sm:items-center"
                                            >
                                                <div className="space-y-1 text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-semibold capitalize">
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
                                                        <span className="font-medium tabular-nums">
                                                            {formatPeso(
                                                                submission.amount,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        Ref:{' '}
                                                        <span className="font-mono">
                                                            {
                                                                submission.reference
                                                            }
                                                        </span>{' '}
                                                        · Submitted by{' '}
                                                        {
                                                            submission.submitted_by
                                                        }{' '}
                                                        on{' '}
                                                        {
                                                            submission.submitted_at
                                                        }
                                                    </p>
                                                    {submission.reviewed_by && (
                                                        <p className="text-xs text-muted-foreground">
                                                            Reviewed by{' '}
                                                            {
                                                                submission.reviewed_by
                                                            }{' '}
                                                            on{' '}
                                                            {
                                                                submission.reviewed_at
                                                            }
                                                        </p>
                                                    )}
                                                    {submission.rejection_reason && (
                                                        <p className="text-xs text-destructive">
                                                            {
                                                                submission.rejection_reason
                                                            }
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="flex flex-wrap gap-2">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setPreviewFile({
                                                                title: `Receipt · ${submission.reference}`,
                                                                inlineUrl: `${submission.proof_url}?inline=1`,
                                                                downloadUrl:
                                                                    submission.proof_url,
                                                                isPdf: false,
                                                            })
                                                        }
                                                    >
                                                        <Eye className="mr-1.5 size-3.5" />
                                                        Preview
                                                    </Button>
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
                                                            <Download className="size-3.5" />
                                                        </a>
                                                    </Button>
                                                    {submission.status ===
                                                        'pending' && (
                                                        <>
                                                            <Button
                                                                size="sm"
                                                                onClick={() =>
                                                                    setProofModal(
                                                                        {
                                                                            submission,
                                                                            action: 'approve',
                                                                        },
                                                                    )
                                                                }
                                                            >
                                                                Verify
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="destructive"
                                                                onClick={() =>
                                                                    setProofModal(
                                                                        {
                                                                            submission,
                                                                            action: 'reject',
                                                                        },
                                                                    )
                                                                }
                                                            >
                                                                Reject
                                                            </Button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        ),
                                    )
                                ) : (
                                    <EmptyState
                                        icon={FileCheck2}
                                        title="No transfer proofs submitted"
                                    />
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* Inspections & Charges */}
                    <TabsContent value="inspections" className="grid gap-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Pickup &amp; Return Inspections
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="grid gap-4">
                                {reservation.rental_events.length > 0 ? (
                                    reservation.rental_events.map((event) => (
                                        <div
                                            key={event.id}
                                            className="grid gap-2 rounded-xl border p-4 text-sm"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="font-semibold capitalize">
                                                    {event.event_type}{' '}
                                                    inspection
                                                </span>
                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                    {event.occurred_at} ·
                                                    Recorded by{' '}
                                                    {event.recorded_by}
                                                </span>
                                            </div>
                                            <p className="text-muted-foreground">
                                                Odometer:{' '}
                                                <span className="font-medium text-foreground tabular-nums">
                                                    {event.odometer.toLocaleString()}{' '}
                                                    km
                                                </span>{' '}
                                                · Fuel:{' '}
                                                <span className="font-medium text-foreground tabular-nums">
                                                    {event.fuel_level}/8
                                                </span>
                                            </p>
                                            {event.damage_notes && (
                                                <p>
                                                    Condition:{' '}
                                                    {event.damage_notes}
                                                </p>
                                            )}
                                            {event.notes && (
                                                <p className="text-muted-foreground">
                                                    Notes: {event.notes}
                                                </p>
                                            )}
                                            {event.photos.length > 0 && (
                                                <div className="flex flex-wrap gap-2 pt-1">
                                                    {event.photos.map(
                                                        (photo, index) => (
                                                            <div
                                                                key={photo.id}
                                                                className="flex gap-1"
                                                            >
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    onClick={() =>
                                                                        setPreviewFile(
                                                                            {
                                                                                title: `${event.event_type} Photo ${index + 1}`,
                                                                                inlineUrl: `${photo.download_url}?inline=1`,
                                                                                downloadUrl:
                                                                                    photo.download_url,
                                                                                isPdf: false,
                                                                            },
                                                                        )
                                                                    }
                                                                >
                                                                    <Eye className="mr-1.5 size-3.5" />
                                                                    Photo{' '}
                                                                    {index + 1}
                                                                </Button>
                                                                <Button
                                                                    asChild
                                                                    size="sm"
                                                                    variant="outline"
                                                                >
                                                                    <a
                                                                        href={
                                                                            photo.download_url
                                                                        }
                                                                    >
                                                                        <Download className="size-3.5" />
                                                                    </a>
                                                                </Button>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))
                                ) : (
                                    <EmptyState
                                        icon={ClipboardCheck}
                                        title="No inspections recorded yet"
                                    />
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Recorded Charges
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {reservation.charges.length > 0 ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Type</TableHead>
                                                <TableHead>
                                                    Description
                                                </TableHead>
                                                <TableHead>
                                                    Deposit Deductions
                                                </TableHead>
                                                <TableHead>Recorded</TableHead>
                                                <TableHead className="text-right">
                                                    Amount
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {reservation.charges.map(
                                                (charge) => (
                                                    <TableRow key={charge.id}>
                                                        <TableCell className="font-medium capitalize">
                                                            {charge.charge_type}
                                                        </TableCell>
                                                        <TableCell>
                                                            {charge.description}
                                                        </TableCell>
                                                        <TableCell className="text-xs text-muted-foreground">
                                                            {charge
                                                                .deposit_deductions
                                                                .length > 0
                                                                ? charge.deposit_deductions
                                                                      .map(
                                                                          (d) =>
                                                                              formatPeso(
                                                                                  d.amount,
                                                                              ),
                                                                      )
                                                                      .join(
                                                                          ', ',
                                                                      )
                                                                : '—'}
                                                        </TableCell>
                                                        <TableCell className="text-xs text-muted-foreground">
                                                            {charge.created_by}{' '}
                                                            ·{' '}
                                                            {charge.charged_at}
                                                        </TableCell>
                                                        <TableCell className="text-right font-medium tabular-nums">
                                                            {formatPeso(
                                                                charge.amount,
                                                            )}
                                                        </TableCell>
                                                    </TableRow>
                                                ),
                                            )}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <EmptyState title="No extra charges recorded" />
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* Status History */}
                    <TabsContent value="history">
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
                                                            status={
                                                                entry.to_status
                                                            }
                                                        />
                                                        <span className="text-xs text-muted-foreground">
                                                            {entry.created_at ??
                                                                ''}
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
                                        title="No status transitions recorded"
                                    />
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* Messages */}
                    <TabsContent value="messages">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Customer Conversation
                                </CardTitle>
                                <CardDescription>
                                    Coordinate payment discrepancies, vehicle
                                    replacements, or refund details directly
                                    with the customer.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="grid gap-4">
                                {reservation.messages.length > 0 ? (
                                    <div className="grid max-h-96 gap-3 overflow-y-auto rounded-lg border bg-muted/20 p-4">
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
                                                    <span>
                                                        {msg.created_at}
                                                    </span>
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
                                        description="Send a message to start a conversation with the customer."
                                    />
                                )}

                                <Form
                                    {...storeMessage.form({
                                        reservation: reservation.id,
                                    })}
                                    resetOnSuccess
                                    onSuccess={() =>
                                        toast.success('Message sent.')
                                    }
                                    className="flex flex-col gap-2 sm:flex-row"
                                >
                                    {({ processing, errors }) => (
                                        <>
                                            <div className="flex-1">
                                                <Textarea
                                                    name="body"
                                                    rows={2}
                                                    placeholder="Write a message to the customer... (Press Enter to send)"
                                                    required
                                                    maxLength={2000}
                                                    onKeyDown={(event) => {
                                                        if (
                                                            event.key ===
                                                                'Enter' &&
                                                            !event.shiftKey
                                                        ) {
                                                            event.preventDefault();
                                                            event.currentTarget.form?.requestSubmit();
                                                        }
                                                    }}
                                                />
                                                <InputError
                                                    message={errors.body}
                                                />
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
                    </TabsContent>
                </Tabs>
            </main>

            {/* Approve Reservation Modal */}
            <Dialog
                open={activeModal === 'approve'}
                onOpenChange={(open) => !open && setActiveModal(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Approve reservation</DialogTitle>
                        <DialogDescription>
                            This will lock the vehicle&apos;s dates and move the
                            reservation to Awaiting Down Payment.
                        </DialogDescription>
                    </DialogHeader>
                    <Form
                        {...approveReservation.form({
                            reservation: reservation.id,
                        })}
                        onSuccess={() => {
                            setActiveModal(null);
                            toast.success('Reservation approved.');
                        }}
                        className="grid gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <InputError message={errors.documents} />
                                <InputError message={errors.vehicle} />
                                <InputError message={errors.reservation} />
                                <DialogFooter>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setActiveModal(null)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit" disabled={processing}>
                                        {processing && <Spinner />}
                                        Confirm approval
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>

            {/* Reject Reservation Modal */}
            <Dialog
                open={activeModal === 'reject'}
                onOpenChange={(open) => !open && setActiveModal(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Reject reservation</DialogTitle>
                        <DialogDescription>
                            Provide a clear reason for rejecting this request.
                        </DialogDescription>
                    </DialogHeader>
                    <Form
                        {...rejectReservation.form({
                            reservation: reservation.id,
                        })}
                        onSuccess={() => {
                            setActiveModal(null);
                            toast.success('Reservation rejected.');
                        }}
                        className="grid gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="reject-reason">
                                        Rejection reason
                                    </Label>
                                    <Textarea
                                        id="reject-reason"
                                        name="reason"
                                        required
                                        maxLength={500}
                                    />
                                    <InputError message={errors.reason} />
                                </div>
                                <DialogFooter>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setActiveModal(null)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        variant="destructive"
                                        disabled={processing}
                                    >
                                        {processing && <Spinner />}
                                        Reject reservation
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>

            {/* Document Review Modal */}
            <Dialog
                open={docModal !== null}
                onOpenChange={(open) => !open && setDocModal(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {docModal?.action === 'verified'
                                ? 'Verify document'
                                : 'Reject document'}
                        </DialogTitle>
                        <DialogDescription>
                            {docModal?.document.document_type.replaceAll(
                                '_',
                                ' ',
                            )}{' '}
                            — {docModal?.document.original_name}
                        </DialogDescription>
                    </DialogHeader>
                    {docModal && (
                        <Form
                            {...updateReservationDocument.form({
                                reservation: reservation.id,
                                document: docModal.document.id,
                            })}
                            onSuccess={() => {
                                setDocModal(null);
                                toast.success(
                                    docModal.action === 'verified'
                                        ? 'Document verified.'
                                        : 'Document rejected.',
                                );
                            }}
                            className="grid gap-4"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <input
                                        type="hidden"
                                        name="verification_status"
                                        value={docModal.action}
                                    />
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="doc-review-reason">
                                            {docModal.action === 'verified'
                                                ? 'Verification note'
                                                : 'Rejection reason'}
                                        </Label>
                                        <Textarea
                                            id="doc-review-reason"
                                            name="reason"
                                            required
                                            maxLength={500}
                                        />
                                        <InputError message={errors.reason} />
                                        <InputError message={errors.document} />
                                    </div>
                                    <DialogFooter>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setDocModal(null)}
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="submit"
                                            variant={
                                                docModal.action === 'rejected'
                                                    ? 'destructive'
                                                    : 'default'
                                            }
                                            disabled={processing}
                                        >
                                            {processing && <Spinner />}
                                            {docModal.action === 'verified'
                                                ? 'Verify document'
                                                : 'Reject document'}
                                        </Button>
                                    </DialogFooter>
                                </>
                            )}
                        </Form>
                    )}
                </DialogContent>
            </Dialog>

            {/* Payment Proof Review Modal */}
            <Dialog
                open={proofModal !== null}
                onOpenChange={(open) => !open && setProofModal(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {proofModal?.action === 'approve'
                                ? 'Verify transfer proof'
                                : 'Reject transfer proof'}
                        </DialogTitle>
                        <DialogDescription>
                            {proofModal &&
                                `${formatPeso(proofModal.submission.amount)} · Ref ${proofModal.submission.reference}`}
                        </DialogDescription>
                    </DialogHeader>
                    {proofModal?.action === 'approve' && (
                        <Form
                            {...approvePaymentSubmission.form({
                                reservation: reservation.id,
                                paymentSubmission: proofModal.submission.id,
                            })}
                            onSuccess={() => {
                                setProofModal(null);
                                toast.success('Transfer verified and recorded.');
                            }}
                            className="grid gap-4"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <InputError message={errors.payment} />
                                    <DialogFooter>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setProofModal(null)}
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                        >
                                            {processing && <Spinner />}
                                            Confirm funds received
                                        </Button>
                                    </DialogFooter>
                                </>
                            )}
                        </Form>
                    )}
                    {proofModal?.action === 'reject' && (
                        <Form
                            {...rejectPaymentSubmission.form({
                                reservation: reservation.id,
                                paymentSubmission: proofModal.submission.id,
                            })}
                            onSuccess={() => {
                                setProofModal(null);
                                toast.success('Transfer proof rejected.');
                            }}
                            className="grid gap-4"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="proof-reject-reason">
                                            Rejection reason
                                        </Label>
                                        <Textarea
                                            id="proof-reject-reason"
                                            name="reason"
                                            required
                                            maxLength={500}
                                        />
                                        <InputError message={errors.reason} />
                                        <InputError message={errors.payment} />
                                    </div>
                                    <DialogFooter>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setProofModal(null)}
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="submit"
                                            variant="destructive"
                                            disabled={processing}
                                        >
                                            {processing && <Spinner />}
                                            Reject proof
                                        </Button>
                                    </DialogFooter>
                                </>
                            )}
                        </Form>
                    )}
                </DialogContent>
            </Dialog>

            {/* Record Down Payment / Refund Modal */}
            <Dialog
                open={activeModal === 'payment'}
                onOpenChange={(open) => !open && setActiveModal(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {isRefund
                                ? 'Record down-payment refund'
                                : 'Record down payment'}
                        </DialogTitle>
                        <DialogDescription>
                            {isRefund
                                ? `Eligible refund up to ${formatPeso(refundableDownPaymentAmount)}`
                                : `Full down payment: ${formatPeso(reservation.down_payment_amount_snapshot)}`}
                        </DialogDescription>
                    </DialogHeader>
                    <Form
                        {...storeReservationPayment.form({
                            reservation: reservation.id,
                        })}
                        onSuccess={() => {
                            setActiveModal(null);
                            toast.success(
                                isRefund
                                    ? 'Refund recorded.'
                                    : 'Down payment recorded.',
                            );
                        }}
                        className="grid gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <input
                                    type="hidden"
                                    name="kind"
                                    value={isRefund ? 'refund' : 'down_payment'}
                                />
                                <div className="grid gap-1.5">
                                    <Label htmlFor="payment-amount">
                                        Amount (PHP)
                                    </Label>
                                    <Input
                                        id="payment-amount"
                                        name="amount"
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        max={
                                            isRefund
                                                ? refundableDownPaymentAmount
                                                : reservation.down_payment_amount_snapshot
                                        }
                                        defaultValue={
                                            isRefund
                                                ? refundableDownPaymentAmount
                                                : reservation.down_payment_amount_snapshot
                                        }
                                        required
                                    />
                                    <InputError message={errors.amount} />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="payment-method">
                                        Payment method
                                    </Label>
                                    <Select name="method" defaultValue="cash">
                                        <SelectTrigger id="payment-method">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="cash">
                                                Cash
                                            </SelectItem>
                                            <SelectItem value="bank_transfer">
                                                Bank transfer
                                            </SelectItem>
                                            <SelectItem value="e_wallet">
                                                E-wallet
                                            </SelectItem>
                                            <SelectItem value="other">
                                                Other
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.method} />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="payment-reference">
                                        Reference (optional)
                                    </Label>
                                    <Input
                                        id="payment-reference"
                                        name="reference"
                                        maxLength={100}
                                    />
                                    <InputError message={errors.reference} />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="payment-notes">
                                        Notes (optional)
                                    </Label>
                                    <Textarea
                                        id="payment-notes"
                                        name="notes"
                                        maxLength={500}
                                    />
                                    <InputError message={errors.notes} />
                                </div>
                                {isRefund && (
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="refund-proof">
                                            Refund receipt / proof (optional · JPG, PNG, PDF max 5 MB)
                                        </Label>
                                        <Input
                                            id="refund-proof"
                                            name="proof"
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.pdf"
                                            onChange={(event) =>
                                                validateSelectedFiles(event, 5)
                                            }
                                        />
                                        <InputError message={errors.proof} />
                                    </div>
                                )}
                                <InputError message={errors.payment} />
                                <DialogFooter>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setActiveModal(null)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit" disabled={processing}>
                                        {processing && <Spinner />}
                                        {isRefund
                                            ? 'Record refund'
                                            : 'Record down payment'}
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>

            {/* Record Pickup Modal */}
            <Dialog
                open={activeModal === 'pickup'}
                onOpenChange={(open) => !open && setActiveModal(null)}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Record vehicle handover</DialogTitle>
                        <DialogDescription>
                            Inspect the vehicle and record remaining balance and
                            security deposit before activating the rental.
                        </DialogDescription>
                    </DialogHeader>
                    <Form
                        {...recordPickup.form({ reservation: reservation.id })}
                        onSuccess={() => {
                            setActiveModal(null);
                            toast.success('Pickup recorded. Rental is now active.');
                        }}
                        className="grid gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="pickup-odometer">
                                            Odometer (km)
                                        </Label>
                                        <Input
                                            id="pickup-odometer"
                                            name="odometer"
                                            type="number"
                                            min={
                                                reservation.vehicle
                                                    .current_mileage ?? 0
                                            }
                                            defaultValue={
                                                reservation.vehicle
                                                    .current_mileage ?? 0
                                            }
                                            required
                                        />
                                        <InputError message={errors.odometer} />
                                    </div>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="pickup-fuel">
                                            Fuel level (eighths)
                                        </Label>
                                        <Select name="fuel_level" required>
                                            <SelectTrigger id="pickup-fuel">
                                                <SelectValue placeholder="Select fuel level" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {Array.from(
                                                    { length: 9 },
                                                    (_, level) => (
                                                        <SelectItem
                                                            key={level}
                                                            value={String(
                                                                level,
                                                            )}
                                                        >
                                                            {level}/8
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            message={errors.fuel_level}
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="pickup-condition">
                                        Existing damage and condition
                                    </Label>
                                    <Textarea
                                        id="pickup-condition"
                                        name="damage_notes"
                                        maxLength={5000}
                                    />
                                    <InputError message={errors.damage_notes} />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="pickup-notes">
                                        Handover notes (optional)
                                    </Label>
                                    <Textarea
                                        id="pickup-notes"
                                        name="notes"
                                        maxLength={5000}
                                    />
                                    <InputError message={errors.notes} />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="pickup-photos">
                                        Inspection photos (at least one)
                                    </Label>
                                    <Input
                                        id="pickup-photos"
                                        name="photos[]"
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        multiple
                                        required
                                        onChange={(event) =>
                                            validateSelectedFiles(event, 10)
                                        }
                                    />
                                    <InputError message={errors.photos} />
                                    {Object.entries(errors)
                                        .filter(([field]) =>
                                            field.startsWith('photos.'),
                                        )
                                        .map(([field, message]) => (
                                            <InputError
                                                key={field}
                                                message={message}
                                            />
                                        ))}
                                </div>

                                {Number(balanceDueAmount) > 0 && (
                                    <div className="grid gap-3 rounded-lg border bg-muted/40 p-3">
                                        <p className="text-sm font-medium">
                                            Remaining balance due:{' '}
                                            {formatPeso(balanceDueAmount)}
                                        </p>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="pickup-balance-method">
                                                    Balance payment method
                                                </Label>
                                                <Select
                                                    name="balance_method"
                                                    required
                                                >
                                                    <SelectTrigger id="pickup-balance-method">
                                                        <SelectValue placeholder="Select method" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="cash">
                                                            Cash
                                                        </SelectItem>
                                                        <SelectItem value="bank_transfer">
                                                            Bank transfer
                                                        </SelectItem>
                                                        <SelectItem value="e_wallet">
                                                            E-wallet
                                                        </SelectItem>
                                                        <SelectItem value="other">
                                                            Other
                                                        </SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                <InputError
                                                    message={
                                                        errors.balance_method
                                                    }
                                                />
                                            </div>
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="pickup-balance-reference">
                                                    Reference (optional)
                                                </Label>
                                                <Input
                                                    id="pickup-balance-reference"
                                                    name="balance_reference"
                                                    maxLength={100}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {Number(securityDepositDueAmount) > 0 && (
                                    <div className="grid gap-3 rounded-lg border bg-muted/40 p-3">
                                        <p className="text-sm font-medium">
                                            Security deposit due:{' '}
                                            {formatPeso(
                                                securityDepositDueAmount,
                                            )}
                                        </p>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="pickup-deposit-method">
                                                    Deposit payment method
                                                </Label>
                                                <Select
                                                    name="deposit_method"
                                                    required
                                                >
                                                    <SelectTrigger id="pickup-deposit-method">
                                                        <SelectValue placeholder="Select method" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="cash">
                                                            Cash
                                                        </SelectItem>
                                                        <SelectItem value="bank_transfer">
                                                            Bank transfer
                                                        </SelectItem>
                                                        <SelectItem value="e_wallet">
                                                            E-wallet
                                                        </SelectItem>
                                                        <SelectItem value="other">
                                                            Other
                                                        </SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                <InputError
                                                    message={
                                                        errors.deposit_method
                                                    }
                                                />
                                            </div>
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="pickup-deposit-reference">
                                                    Reference (optional)
                                                </Label>
                                                <Input
                                                    id="pickup-deposit-reference"
                                                    name="deposit_reference"
                                                    maxLength={100}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <InputError message={errors.payment} />
                                <InputError message={errors.reservation} />
                                <DialogFooter>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setActiveModal(null)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit" disabled={processing}>
                                        {processing && <Spinner />}
                                        Record pickup &amp; start rental
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>

            {/* Record Return Modal */}
            <Dialog
                open={activeModal === 'return' && pickupEvent !== undefined}
                onOpenChange={(open) => !open && setActiveModal(null)}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Record vehicle return</DialogTitle>
                        <DialogDescription>
                            Pickup fuel was {pickupEvent?.fuel_level ?? 0}/8.
                            Deposit held:{' '}
                            {formatPeso(securityDepositHeldAmount)}.
                        </DialogDescription>
                    </DialogHeader>
                    {pickupEvent && (
                        <Form
                            {...recordReturn.form({
                                reservation: reservation.id,
                            })}
                            onSuccess={() => {
                                setActiveModal(null);
                                toast.success(
                                    'Return recorded and rental completed.',
                                );
                            }}
                            className="grid gap-4"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="return-odometer">
                                                Odometer (km)
                                            </Label>
                                            <Input
                                                id="return-odometer"
                                                name="odometer"
                                                type="number"
                                                min={pickupEvent.odometer}
                                                required
                                            />
                                            <InputError
                                                message={errors.odometer}
                                            />
                                        </div>
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="return-fuel">
                                                Fuel level (eighths)
                                            </Label>
                                            <Select name="fuel_level" required>
                                                <SelectTrigger id="return-fuel">
                                                    <SelectValue placeholder="Select fuel level" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {Array.from(
                                                        { length: 9 },
                                                        (_, level) => (
                                                            <SelectItem
                                                                key={level}
                                                                value={String(
                                                                    level,
                                                                )}
                                                            >
                                                                {level}/8
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={errors.fuel_level}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-1.5">
                                        <Label htmlFor="return-condition">
                                            Return condition and damage
                                        </Label>
                                        <Textarea
                                            id="return-condition"
                                            name="damage_notes"
                                            maxLength={5000}
                                        />
                                        <InputError
                                            message={errors.damage_notes}
                                        />
                                    </div>

                                    <div className="grid gap-1.5">
                                        <Label htmlFor="return-notes">
                                            Return notes (optional)
                                        </Label>
                                        <Textarea
                                            id="return-notes"
                                            name="notes"
                                            maxLength={5000}
                                        />
                                        <InputError message={errors.notes} />
                                    </div>

                                    <div className="grid gap-1.5">
                                        <Label htmlFor="return-photos">
                                            Inspection photos (at least one)
                                        </Label>
                                        <Input
                                            id="return-photos"
                                            name="photos[]"
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            multiple
                                            required
                                            onChange={(event) =>
                                                validateSelectedFiles(event, 10)
                                            }
                                        />
                                        <InputError message={errors.photos} />
                                        {Object.entries(errors)
                                            .filter(([field]) =>
                                                field.startsWith('photos.'),
                                            )
                                            .map(([field, message]) => (
                                                <InputError
                                                    key={field}
                                                    message={message}
                                                />
                                            ))}
                                    </div>

                                    <div className="grid gap-3 rounded-lg border p-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm font-medium">
                                                Itemized charges (optional)
                                            </span>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={addChargeRow}
                                            >
                                                <Plus className="mr-1 size-3.5" />
                                                Add charge
                                            </Button>
                                        </div>
                                        {chargeRows.map((row) => (
                                            <div
                                                key={row}
                                                className="grid gap-3 rounded-md border p-3 sm:grid-cols-2"
                                            >
                                                <div className="grid gap-1.5">
                                                    <Label>Charge type</Label>
                                                    <Select
                                                        name={`charges[${row}][charge_type]`}
                                                        defaultValue="damage"
                                                    >
                                                        <SelectTrigger>
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="fuel">
                                                                Fuel
                                                            </SelectItem>
                                                            <SelectItem value="damage">
                                                                Damage
                                                            </SelectItem>
                                                            <SelectItem value="cleaning">
                                                                Cleaning
                                                            </SelectItem>
                                                            <SelectItem value="other">
                                                                Other
                                                            </SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="grid gap-1.5">
                                                    <Label>Amount (PHP)</Label>
                                                    <Input
                                                        name={`charges[${row}][amount]`}
                                                        type="number"
                                                        min="0.01"
                                                        step="0.01"
                                                        required
                                                    />
                                                </div>
                                                <div className="grid gap-1.5 sm:col-span-2">
                                                    <Label>Description</Label>
                                                    <div className="flex gap-2">
                                                        <Input
                                                            name={`charges[${row}][description]`}
                                                            maxLength={500}
                                                            required
                                                        />
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="outline"
                                                            onClick={() =>
                                                                setChargeRows(
                                                                    (rows) =>
                                                                        rows.filter(
                                                                            (
                                                                                item,
                                                                            ) =>
                                                                                item !==
                                                                                row,
                                                                        ),
                                                                )
                                                            }
                                                        >
                                                            <Trash2 className="size-4" />
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="grid gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-2">
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="deposit-refund-method">
                                                Deposit refund method (if
                                                remaining)
                                            </Label>
                                            <Select name="deposit_refund_method">
                                                <SelectTrigger id="deposit-refund-method">
                                                    <SelectValue placeholder="Select if refunding" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="cash">
                                                        Cash
                                                    </SelectItem>
                                                    <SelectItem value="bank_transfer">
                                                        Bank transfer
                                                    </SelectItem>
                                                    <SelectItem value="e_wallet">
                                                        E-wallet
                                                    </SelectItem>
                                                    <SelectItem value="other">
                                                        Other
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={
                                                    errors.deposit_refund_method
                                                }
                                            />
                                        </div>
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="deposit-refund-reference">
                                                Refund reference (optional)
                                            </Label>
                                            <Input
                                                id="deposit-refund-reference"
                                                name="deposit_refund_reference"
                                                maxLength={100}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-3">
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="return-charge-payment">
                                                Excess collected (PHP)
                                            </Label>
                                            <Input
                                                id="return-charge-payment"
                                                name="charge_payment_amount"
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                            />
                                        </div>
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="return-charge-payment-method">
                                                Method
                                            </Label>
                                            <Select name="charge_payment_method">
                                                <SelectTrigger id="return-charge-payment-method">
                                                    <SelectValue placeholder="If collecting" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="cash">
                                                        Cash
                                                    </SelectItem>
                                                    <SelectItem value="bank_transfer">
                                                        Bank transfer
                                                    </SelectItem>
                                                    <SelectItem value="e_wallet">
                                                        E-wallet
                                                    </SelectItem>
                                                    <SelectItem value="other">
                                                        Other
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="return-charge-payment-reference">
                                                Reference
                                            </Label>
                                            <Input
                                                id="return-charge-payment-reference"
                                                name="charge_payment_reference"
                                                maxLength={100}
                                            />
                                        </div>
                                    </div>

                                    <InputError message={errors.payment} />
                                    <InputError message={errors.reservation} />
                                    <DialogFooter>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setActiveModal(null)}
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                        >
                                            {processing && <Spinner />}
                                            Complete return
                                        </Button>
                                    </DialogFooter>
                                </>
                            )}
                        </Form>
                    )}
                </DialogContent>
            </Dialog>

            {/* Collect Outstanding Charges Modal */}
            <Dialog
                open={activeModal === 'charge_payment'}
                onOpenChange={(open) => !open && setActiveModal(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Collect outstanding charges</DialogTitle>
                        <DialogDescription>
                            Outstanding balance:{' '}
                            {formatPeso(outstandingChargeAmount)}
                        </DialogDescription>
                    </DialogHeader>
                    <Form
                        {...storeChargePayment.form({
                            reservation: reservation.id,
                        })}
                        onSuccess={() => {
                            setActiveModal(null);
                            toast.success('Charge payment recorded.');
                        }}
                        className="grid gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="outstanding-charge-amount">
                                        Amount collected (PHP)
                                    </Label>
                                    <Input
                                        id="outstanding-charge-amount"
                                        name="amount"
                                        type="number"
                                        min="0.01"
                                        max={outstandingChargeAmount}
                                        step="0.01"
                                        required
                                    />
                                    <InputError message={errors.amount} />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="outstanding-charge-method">
                                        Payment method
                                    </Label>
                                    <Select name="method" required>
                                        <SelectTrigger id="outstanding-charge-method">
                                            <SelectValue placeholder="Select method" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="cash">
                                                Cash
                                            </SelectItem>
                                            <SelectItem value="bank_transfer">
                                                Bank transfer
                                            </SelectItem>
                                            <SelectItem value="e_wallet">
                                                E-wallet
                                            </SelectItem>
                                            <SelectItem value="other">
                                                Other
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.method} />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="outstanding-charge-reference">
                                        Reference (optional)
                                    </Label>
                                    <Input
                                        id="outstanding-charge-reference"
                                        name="reference"
                                        maxLength={100}
                                    />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="outstanding-charge-notes">
                                        Notes (optional)
                                    </Label>
                                    <Textarea
                                        id="outstanding-charge-notes"
                                        name="notes"
                                        maxLength={500}
                                    />
                                </div>
                                <InputError message={errors.payment} />
                                <DialogFooter>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setActiveModal(null)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit" disabled={processing}>
                                        {processing && <Spinner />}
                                        Record payment
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>

            {/* Replace Vehicle Modal */}
            <Dialog
                open={activeModal === 'replace_vehicle'}
                onOpenChange={(open) => !open && setActiveModal(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Assign replacement vehicle</DialogTitle>
                        <DialogDescription>
                            Move this reservation to another available vehicle
                            with customer agreement.
                        </DialogDescription>
                    </DialogHeader>
                    <Form
                        {...replaceReservationVehicle.form({
                            reservation: reservation.id,
                        })}
                        onSuccess={() => {
                            setActiveModal(null);
                            toast.success('Replacement vehicle assigned.');
                        }}
                        className="grid gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="replacement-vehicle-id">
                                        Replacement vehicle
                                    </Label>
                                    <Select name="vehicle_id" required>
                                        <SelectTrigger id="replacement-vehicle-id">
                                            <SelectValue placeholder="Select available vehicle" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {replacementVehicles.map(
                                                (vehicle) => (
                                                    <SelectItem
                                                        key={vehicle.id}
                                                        value={String(
                                                            vehicle.id,
                                                        )}
                                                    >
                                                        {vehicle.year}{' '}
                                                        {vehicle.name} ·{' '}
                                                        {vehicle.make}{' '}
                                                        {vehicle.model}
                                                    </SelectItem>
                                                ),
                                            )}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.vehicle_id} />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="replacement-reason">
                                        Reason
                                    </Label>
                                    <Textarea
                                        id="replacement-reason"
                                        name="reason"
                                        required
                                        maxLength={500}
                                    />
                                    <InputError message={errors.reason} />
                                </div>
                                <label className="flex items-start gap-2 text-sm">
                                    <input
                                        type="checkbox"
                                        name="customer_agreed"
                                        value="1"
                                        required
                                        className="mt-1"
                                    />
                                    <span>
                                        Customer agreed to this replacement
                                        vehicle.
                                    </span>
                                </label>
                                <InputError message={errors.customer_agreed} />
                                <DialogFooter>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setActiveModal(null)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit" disabled={processing}>
                                        {processing && <Spinner />}
                                        Assign vehicle
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>

            {/* Cancel by Business Modal */}
            <Dialog
                open={activeModal === 'cancel_business'}
                onOpenChange={(open) => !open && setActiveModal(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            Cancel reservation for business reasons
                        </DialogTitle>
                        <DialogDescription>
                            Business cancellations entitle the customer to a
                            full down-payment refund.
                        </DialogDescription>
                    </DialogHeader>
                    <Form
                        {...cancelReservationByBusiness.form({
                            reservation: reservation.id,
                        })}
                        onSuccess={() => {
                            setActiveModal(null);
                            toast.success('Reservation cancelled by business.');
                        }}
                        className="grid gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="business-cancel-reason">
                                        Cancellation reason
                                    </Label>
                                    <Textarea
                                        id="business-cancel-reason"
                                        name="reason"
                                        required
                                        maxLength={500}
                                    />
                                    <InputError message={errors.reason} />
                                </div>
                                <DialogFooter>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setActiveModal(null)}
                                    >
                                        Cancel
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

            {/* File Inline Preview Modal */}
            <Dialog
                open={previewFile !== null}
                onOpenChange={(open) => !open && setPreviewFile(null)}
            >
                <DialogContent className="max-h-[90vh] sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>{previewFile?.title}</DialogTitle>
                    </DialogHeader>
                    {previewFile && (
                        <div className="flex flex-col gap-4">
                            <div className="max-h-[65vh] overflow-auto rounded-lg border bg-muted/30 p-2">
                                {previewFile.isPdf ? (
                                    <iframe
                                        src={previewFile.inlineUrl}
                                        title={previewFile.title}
                                        className="h-[60vh] w-full rounded"
                                    />
                                ) : (
                                    <img
                                        src={previewFile.inlineUrl}
                                        alt={previewFile.title}
                                        className="mx-auto max-h-[60vh] rounded object-contain"
                                    />
                                )}
                            </div>
                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setPreviewFile(null)}
                                >
                                    Close
                                </Button>
                                <Button asChild>
                                    <a href={previewFile.downloadUrl}>
                                        <Download className="mr-1.5 size-4" />
                                        Download file
                                    </a>
                                </Button>
                            </DialogFooter>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Formal Printable Receipt Modal */}
            <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Transaction Receipt</DialogTitle>
                        <DialogDescription>
                            Print-ready official receipt for Reservation #
                            {reservation.id}
                        </DialogDescription>
                    </DialogHeader>

                    {receiptContent}

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setReceiptOpen(false)}
                        >
                            Close
                        </Button>
                        <Button type="button" onClick={() => window.print()}>
                            <Printer className="mr-1.5 size-4" />
                            Print receipt
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {receiptOpen &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div id="printable-receipt-portal" className="hidden">
                        {receiptContent}
                    </div>,
                    document.body,
                )}
        </>
    );
}
