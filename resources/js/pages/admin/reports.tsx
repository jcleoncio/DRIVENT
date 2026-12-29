import { Head, Link, router } from '@inertiajs/react';
import { ArrowDownRight, ArrowUpRight, ChartNoAxesCombined, FileBarChart, Wallet } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { index as reportIndex } from '@/actions/App/Http/Controllers/Admin/ReportController';
import { show as showReservation } from '@/actions/App/Http/Controllers/Staff/ReservationController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

type Filters = {
    from: string;
    to: string;
};

type Report = {
    revenue: {
        rental_payments: string;
        deposit_deductions: string;
        refunds: string;
        net_revenue: string;
    };
    outstanding_charges: string;
    reservation_statuses: { status: string; count: number }[];
    charges_by_type: { type: string; total: string }[];
    fleet_by_status: { status: string; count: number }[];
    utilization: {
        booked_hours: string;
        fleet_capacity_hours: string;
        percent: string | null;
        fleet_vehicle_count: number;
    };
    recent_reservations: {
        id: number;
        status: string;
        created_at: string;
        customer: string;
        vehicle: string;
        rental_fee: string;
    }[];
};

const peso = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

function formatPeso(value: string): string {
    return peso.format(Number(value));
}

function label(value: string): string {
    return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string): string {
    return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    }).format(new Date(value.replace(' ', 'T')));
}

function SummaryCard({
    title,
    value,
    description,
    icon: Icon,
}: {
    title: string;
    value: string;
    description: string;
    icon: LucideIcon;
}) {
    return (
        <Card>
            <CardContent className="flex items-start justify-between gap-4 p-5">
                <div className="grid gap-2">
                    <p className="text-sm text-muted-foreground">{title}</p>
                    <p className="text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
                    <p className="text-xs text-muted-foreground">{description}</p>
                </div>
                <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                </span>
            </CardContent>
        </Card>
    );
}

export default function AdminReports({
    filters,
    report,
}: {
    filters: Filters;
    report: Report;
}) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);
    const [rangeError, setRangeError] = useState<string | null>(null);

    function submitFilters(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (from > to) {
            setRangeError('The end date must be on or after the start date.');

            return;
        }

        setRangeError(null);
        router.get(reportIndex.url(), { from, to }, { preserveState: true, preserveScroll: true });
    }

    return (
        <>
            <Head title="Reports" />

            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-6">
                <header className="flex flex-col justify-between gap-5 border-b pb-6 sm:flex-row sm:items-end">
                    <div className="grid gap-2">
                        <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
                            Admin / Performance
                        </p>
                        <h1 className="text-3xl font-semibold tracking-tight">Reports</h1>
                        <p className="max-w-2xl text-sm text-muted-foreground">
                            Review rental income, reservation activity, collected charges, and fleet status.
                        </p>
                    </div>
                    <form onSubmit={submitFilters} className="flex flex-wrap items-end gap-3">
                        <label className="grid gap-1.5 text-xs font-medium">
                            From
                            <Input
                                type="date"
                                value={from}
                                onChange={(event) => setFrom(event.target.value)}
                                required
                            />
                        </label>
                        <label className="grid gap-1.5 text-xs font-medium">
                            Through
                            <Input
                                type="date"
                                value={to}
                                onChange={(event) => setTo(event.target.value)}
                                required
                            />
                        </label>
                        <Button type="submit">Update report</Button>
                        <Button variant="outline" asChild>
                            <a href={reportIndex.url({
                                query: { from, to, download: 'csv' },
                            })}>
                                Download CSV
                            </a>
                        </Button>
                        {rangeError && (
                            <p role="alert" className="w-full text-sm text-destructive">
                                {rangeError}
                            </p>
                        )}
                    </form>
                </header>

                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Revenue summary">
                    <Card className="overflow-hidden border-slate-950 bg-slate-950 text-white sm:col-span-2 dark:border-slate-800 dark:bg-slate-900">
                        <CardContent className="flex h-full flex-col justify-between gap-8 p-6 sm:p-7">
                            <div className="flex items-start justify-between gap-4">
                                <div className="grid gap-2">
                                    <p className="text-xs font-semibold tracking-[0.18em] text-emerald-300 uppercase">
                                        Net revenue
                                    </p>
                                    <p className="text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl">
                                        {formatPeso(report.revenue.net_revenue)}
                                    </p>
                                </div>
                                <ChartNoAxesCombined className="size-6 text-emerald-300" aria-hidden="true" />
                            </div>
                            <p className="max-w-md text-sm leading-6 text-slate-300">
                                Rental payments and deposit deductions, less recorded refunds, for {filters.from} through {filters.to}.
                            </p>
                        </CardContent>
                    </Card>
                    <SummaryCard
                        title="Rental payments"
                        value={formatPeso(report.revenue.rental_payments)}
                        description="Down payments, balances, and charge payments"
                        icon={ArrowUpRight}
                    />
                    <SummaryCard
                        title="Deposit deductions"
                        value={formatPeso(report.revenue.deposit_deductions)}
                        description="Recorded against return charges"
                        icon={Wallet}
                    />
                    <SummaryCard
                        title="Refunds"
                        value={formatPeso(report.revenue.refunds)}
                        description="Recorded down-payment refunds"
                        icon={ArrowDownRight}
                    />
                    <SummaryCard
                        title="Outstanding charges"
                        value={formatPeso(report.outstanding_charges)}
                        description="Remaining collectible balance across all rentals"
                        icon={FileBarChart}
                    />
                </section>

                <section className="grid gap-5 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Reservation activity</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="grid gap-3 sm:grid-cols-2">
                                {report.reservation_statuses.map((item) => (
                                    <li
                                        key={item.status}
                                        className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3"
                                    >
                                        <span className="text-sm">{label(item.status)}</span>
                                        <Badge variant="secondary" className="tabular-nums">
                                            {item.count}
                                        </Badge>
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Fleet status</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="grid gap-3 sm:grid-cols-3">
                                {report.fleet_by_status.map((item) => (
                                    <li
                                        key={item.status}
                                        className="grid gap-2 rounded-lg border px-4 py-3"
                                    >
                                        <span className="text-sm text-muted-foreground">{label(item.status)}</span>
                                        <span className="text-2xl font-semibold tabular-nums">{item.count}</span>
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Vehicle utilization</CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-2">
                            <p className="text-3xl font-semibold tabular-nums">
                                {report.utilization.percent === null
                                    ? '—'
                                    : `${report.utilization.percent}%`}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {report.utilization.booked_hours} of {report.utilization.fleet_capacity_hours} fleet hours scheduled.
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Capacity uses today’s available and maintenance vehicles ({report.utilization.fleet_vehicle_count}); historical fleet changes are not tracked.
                            </p>
                        </CardContent>
                    </Card>
                </section>

                <section className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
                    <Card>
                        <CardHeader>
                            <CardTitle>Charges recorded</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {report.charges_by_type.length > 0 ? (
                                <ul className="grid gap-1">
                                    {report.charges_by_type.map((item) => (
                                        <li
                                            key={item.type}
                                            className="flex items-center justify-between gap-4 border-b py-3 last:border-0"
                                        >
                                            <span className="text-sm">{label(item.type)}</span>
                                            <span className="font-medium tabular-nums">{formatPeso(item.total)}</span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="py-6 text-center text-sm text-muted-foreground">
                                    No charges were recorded in this period.
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Recent reservations</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {report.recent_reservations.length > 0 ? (
                                <div className="divide-y">
                                    {report.recent_reservations.map((reservation) => (
                                        <Link
                                            key={reservation.id}
                                            href={showReservation.url(reservation.id)}
                                            className="group flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                        >
                                            <span className="grid gap-1">
                                                <span className="font-medium group-hover:underline">
                                                    {reservation.customer} · {reservation.vehicle}
                                                </span>
                                                <span className="text-xs text-muted-foreground">
                                                    #{reservation.id} · {formatDate(reservation.created_at)}
                                                </span>
                                            </span>
                                            <span className="flex items-center gap-3">
                                                <Badge variant="outline">{label(reservation.status)}</Badge>
                                                <span className="text-sm font-medium tabular-nums">
                                                    {formatPeso(reservation.rental_fee)}
                                                </span>
                                            </span>
                                        </Link>
                                    ))}
                                </div>
                            ) : (
                                <p className="py-6 text-center text-sm text-muted-foreground">
                                    No reservations were created in this period.
                                </p>
                            )}
                        </CardContent>
                    </Card>
                </section>
            </main>
        </>
    );
}

AdminReports.layout = {
    title: 'Reports',
};
