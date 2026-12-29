import { Head, Link } from '@inertiajs/react';
import {
    ArrowUpRight,
    CalendarClock,
    CarFront,
    CircleAlert,
    ClipboardCheck,
    Clock3,
    WalletCards,
    type LucideIcon,
} from 'lucide-react';
import { show as showReservation } from '@/actions/App/Http/Controllers/Staff/ReservationController';
import { index as staffReservations } from '@/routes/staff/reservations';
import { Card, CardContent } from '@/components/ui/card';

type Metrics = {
    pickups_today: number;
    active_rentals: number;
    overdue_returns: number;
    ready_vehicles: number;
    pending_requests: number;
    payment_proofs_to_review: number;
};

type ScheduleItem = {
    id: number;
    pickup_at?: string;
    return_at?: string;
    customer: string;
    vehicle: string;
    vehicle_details: string;
};

function formatDateTime(value: string): string {
    return new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    }).format(new Date(value.replace(' ', 'T')));
}

function MetricCard({
    label,
    value,
    detail,
    icon: Icon,
    tone,
}: {
    label: string;
    value: number;
    detail: string;
    icon: LucideIcon;
    tone: string;
}) {
    return (
        <Card className="overflow-hidden">
            <CardContent className="flex items-start justify-between gap-4 p-5">
                <div className="grid gap-3">
                    <p className="text-sm text-muted-foreground">{label}</p>
                    <p className="text-3xl font-semibold tabular-nums tracking-tight">
                        {value}
                    </p>
                    <p className="text-xs text-muted-foreground">{detail}</p>
                </div>
                <span className={`grid size-10 place-items-center rounded-lg ${tone}`}>
                    <Icon className="size-5" aria-hidden="true" />
                </span>
            </CardContent>
        </Card>
    );
}

function Schedule({
    title,
    description,
    items,
    timeKey,
    emptyMessage,
}: {
    title: string;
    description: string;
    items: ScheduleItem[];
    timeKey: 'pickup_at' | 'return_at';
    emptyMessage: string;
}) {
    return (
        <Card className="h-full">
            <div className="flex items-start justify-between gap-4 px-6 pt-6">
                <div className="grid gap-1">
                    <h2 className="font-semibold tracking-tight">{title}</h2>
                    <p className="text-sm text-muted-foreground">{description}</p>
                </div>
                <CalendarClock className="size-5 text-muted-foreground" aria-hidden="true" />
            </div>
            <CardContent className="pt-4">
                {items.length > 0 ? (
                    <ul className="divide-y">
                        {items.map((item) => (
                            <li key={item.id}>
                                <Link
                                    href={showReservation.url(item.id)}
                                    className="group grid gap-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-[1fr_auto] sm:items-center"
                                >
                                    <span className="grid gap-1">
                                        <span className="flex items-center gap-2 font-medium">
                                            {item.vehicle}
                                            <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                                        </span>
                                        <span className="text-sm text-muted-foreground">
                                            {item.customer} · {item.vehicle_details}
                                        </span>
                                    </span>
                                    <span className="flex items-center gap-2 text-sm tabular-nums text-muted-foreground">
                                        <Clock3 className="size-4" aria-hidden="true" />
                                        {formatDateTime(item[timeKey] ?? '')}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                        {emptyMessage}
                    </p>
                )}
            </CardContent>
        </Card>
    );
}

export default function StaffDashboard({
    today,
    metrics,
    upcomingPickups,
    upcomingReturns,
}: {
    today: string;
    metrics: Metrics;
    upcomingPickups: ScheduleItem[];
    upcomingReturns: ScheduleItem[];
}) {
    const formattedToday = new Intl.DateTimeFormat(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    }).format(new Date(`${today}T12:00:00`));

    return (
        <>
            <Head title="Operations dashboard" />

            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-6">
                <header className="relative isolate overflow-hidden rounded-2xl bg-slate-950 px-6 py-7 text-white shadow-lg sm:px-8 sm:py-9 dark:bg-slate-900">
                    <div className="absolute -right-12 -top-20 -z-10 size-72 rounded-full border-[36px] border-emerald-400/10" />
                    <div className="absolute -bottom-28 right-36 -z-10 size-56 rounded-full bg-emerald-400/10 blur-3xl" />
                    <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
                        <div className="grid gap-3">
                            <p className="text-xs font-semibold tracking-[0.22em] text-emerald-300 uppercase">
                                Dispatch / Today
                            </p>
                            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                                The fleet, at a glance.
                            </h1>
                            <p className="text-sm text-slate-300">{formattedToday}</p>
                        </div>
                        <Link
                            href={staffReservations()}
                            className="inline-flex items-center gap-2 self-start rounded-md border border-white/20 px-4 py-2 text-sm font-medium transition-colors hover:bg-white/10 md:self-auto"
                        >
                            Open reservations
                            <ArrowUpRight className="size-4" aria-hidden="true" />
                        </Link>
                    </div>
                </header>

                <section
                    className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
                    aria-label="Rental operations"
                >
                    <MetricCard
                        label="Pickups today"
                        value={metrics.pickups_today}
                        detail="Confirmed handovers scheduled"
                        icon={CalendarClock}
                        tone="bg-sky-500/10 text-sky-700 dark:text-sky-300"
                    />
                    <MetricCard
                        label="Active rentals"
                        value={metrics.active_rentals}
                        detail="Vehicles currently with customers"
                        icon={CarFront}
                        tone="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    />
                    <MetricCard
                        label="Overdue returns"
                        value={metrics.overdue_returns}
                        detail="Still active until return is recorded"
                        icon={CircleAlert}
                        tone="bg-rose-500/10 text-rose-700 dark:text-rose-300"
                    />
                    <MetricCard
                        label="Vehicles ready now"
                        value={metrics.ready_vehicles}
                        detail="Available and not in a current booking block"
                        icon={CarFront}
                        tone="bg-lime-500/10 text-lime-700 dark:text-lime-300"
                    />
                    <MetricCard
                        label="Requests to review"
                        value={metrics.pending_requests}
                        detail="New customer reservation requests"
                        icon={ClipboardCheck}
                        tone="bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    />
                    <MetricCard
                        label="Payment proofs"
                        value={metrics.payment_proofs_to_review}
                        detail="Transfers waiting for staff verification"
                        icon={WalletCards}
                        tone="bg-orange-500/10 text-orange-700 dark:text-orange-300"
                    />
                </section>

                <section className="grid gap-5 xl:grid-cols-2">
                    <Schedule
                        title="Next pickups"
                        description="Confirmed handovers in the next seven days"
                        items={upcomingPickups}
                        timeKey="pickup_at"
                        emptyMessage="No confirmed pickups are scheduled soon."
                    />
                    <Schedule
                        title="Returns coming up"
                        description="Active rentals due back in the next seven days"
                        items={upcomingReturns}
                        timeKey="return_at"
                        emptyMessage="No returns are scheduled soon."
                    />
                </section>
            </main>
        </>
    );
}

StaffDashboard.layout = {
    title: 'Operations dashboard',
};
