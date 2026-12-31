import { Head, Link, usePoll } from '@inertiajs/react';
import {
    ArrowRight,
    ArrowUpRight,
    CalendarClock,
    CarFront,
    CircleAlert,
    ClipboardCheck,
    ClipboardList,
    Clock3,
    WalletCards,
} from 'lucide-react';
import { show as showReservation } from '@/actions/App/Http/Controllers/Staff/ReservationController';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { index as staffReservations } from '@/routes/staff/reservations';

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

function ScheduleCard({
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
            <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div className="space-y-1">
                    <CardTitle className="text-base">{title}</CardTitle>
                    <CardDescription>{description}</CardDescription>
                </div>
                <CalendarClock
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                />
            </CardHeader>
            <CardContent>
                {items.length > 0 ? (
                    <ul className="divide-y">
                        {items.map((item) => (
                            <li key={item.id}>
                                <Link
                                    href={showReservation.url(item.id)}
                                    className="group flex flex-col justify-between gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 font-medium">
                                            <span className="truncate">
                                                {item.vehicle}
                                            </span>
                                            <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                                        </div>
                                        <p className="truncate text-xs text-muted-foreground">
                                            {item.customer} ·{' '}
                                            {item.vehicle_details}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                                        <Clock3
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        {formatDateTime(item[timeKey] ?? '')}
                                    </div>
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <EmptyState title={emptyMessage} className="py-8" />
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
    usePoll(5000);
    const formattedToday = new Intl.DateTimeFormat(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    }).format(new Date(`${today}T12:00:00`));

    return (
        <>
            <Head title="Operations dashboard" />

            <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Operations Dashboard"
                    description="Daily dispatch, handovers, returns, and pending verification queue."
                    badge={<Badge variant="outline">{formattedToday}</Badge>}
                    actions={
                        <Button asChild size="sm">
                            <Link href={staffReservations()}>
                                <ClipboardList className="mr-1.5 size-4" />
                                Open reservations
                                <ArrowRight className="ml-1.5 size-4" />
                            </Link>
                        </Button>
                    }
                />

                <section
                    className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
                    aria-label="Rental operations"
                >
                    <StatCard
                        label="Pickups today"
                        value={metrics.pickups_today}
                        helper="Confirmed handovers scheduled"
                        icon={CalendarClock}
                    />
                    <StatCard
                        label="Active rentals"
                        value={metrics.active_rentals}
                        helper="Vehicles currently with customers"
                        icon={CarFront}
                        tone="success"
                    />
                    <StatCard
                        label="Overdue returns"
                        value={metrics.overdue_returns}
                        helper="Still active until return is recorded"
                        icon={CircleAlert}
                        tone={metrics.overdue_returns > 0 ? 'danger' : 'default'}
                    />
                    <StatCard
                        label="Vehicles ready now"
                        value={metrics.ready_vehicles}
                        helper="Available and not in a booking block"
                        icon={CarFront}
                    />
                    <StatCard
                        label="Requests to review"
                        value={metrics.pending_requests}
                        helper="New customer reservation requests"
                        icon={ClipboardCheck}
                        tone={metrics.pending_requests > 0 ? 'warning' : 'default'}
                    />
                    <StatCard
                        label="Payment proofs"
                        value={metrics.payment_proofs_to_review}
                        helper="Transfers waiting for staff verification"
                        icon={WalletCards}
                        tone={
                            metrics.payment_proofs_to_review > 0
                                ? 'warning'
                                : 'default'
                        }
                    />
                </section>

                <section className="grid gap-4 xl:grid-cols-2">
                    <ScheduleCard
                        title="Next Pickups"
                        description="Confirmed handovers in the next seven days"
                        items={upcomingPickups}
                        timeKey="pickup_at"
                        emptyMessage="No confirmed pickups scheduled soon."
                    />
                    <ScheduleCard
                        title="Upcoming Returns"
                        description="Active rentals due back in the next seven days"
                        items={upcomingReturns}
                        timeKey="return_at"
                        emptyMessage="No returns scheduled soon."
                    />
                </section>
            </main>
        </>
    );
}
