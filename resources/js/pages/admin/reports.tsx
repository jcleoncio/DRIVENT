import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownRight,
    ArrowUpRight,
    CalendarDays,
    Download,
    FileBarChart,
    Gauge,
    Wallet,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { index as reportIndex } from '@/actions/App/Http/Controllers/Admin/ReportController';
import { show as showReservation } from '@/actions/App/Http/Controllers/Staff/ReservationController';
import { EmptyState } from '@/components/empty-state';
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
import { DatePicker } from '@/components/ui/date-picker';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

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

function formatPeso(value: string | number): string {
    return peso.format(Number(value));
}

function label(value: string): string {
    return value
        .replaceAll('_', ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string): string {
    return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    }).format(new Date(value.replace(' ', 'T')));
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
        router.get(
            reportIndex.url(),
            { from, to },
            { preserveState: true, preserveScroll: true },
        );
    }

    const revenueChartData = [
        {
            name: 'Rental Payments',
            amount: Number(report.revenue.rental_payments),
            fill: 'var(--chart-1)',
        },
        {
            name: 'Deductions',
            amount: Number(report.revenue.deposit_deductions),
            fill: 'var(--chart-3)',
        },
        {
            name: 'Refunds',
            amount: Number(report.revenue.refunds),
            fill: 'var(--chart-5)',
        },
        {
            name: 'Net Revenue',
            amount: Number(report.revenue.net_revenue),
            fill: 'var(--chart-2)',
        },
    ];

    const statusChartData = report.reservation_statuses.map((item) => ({
        name: label(item.status),
        count: item.count,
    }));

    return (
        <>
            <Head title="Reports" />

            <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Financial & Operations Reports"
                    description={`Performance summary from ${filters.from} through ${filters.to}.`}
                    actions={
                        <form
                            onSubmit={submitFilters}
                            className="flex flex-wrap items-end gap-2"
                        >
                            <div className="grid gap-1 text-xs font-medium text-muted-foreground">
                                <span>From</span>
                                <DatePicker value={from} onChange={setFrom} />
                            </div>
                            <div className="grid gap-1 text-xs font-medium text-muted-foreground">
                                <span>Through</span>
                                <DatePicker value={to} onChange={setTo} />
                            </div>
                            <Button type="submit" size="sm">
                                Apply
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <a
                                    href={reportIndex.url({
                                        query: { from, to, download: 'csv' },
                                    })}
                                >
                                    <Download className="mr-1.5 size-4" />
                                    CSV
                                </a>
                            </Button>
                        </form>
                    }
                />

                {rangeError && (
                    <p role="alert" className="text-sm text-destructive">
                        {rangeError}
                    </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <StatCard
                        label="Net Revenue"
                        value={formatPeso(report.revenue.net_revenue)}
                        helper="Payments + deductions minus refunds"
                        icon={Wallet}
                        tone="success"
                    />
                    <StatCard
                        label="Rental Payments"
                        value={formatPeso(report.revenue.rental_payments)}
                        helper="Down payments, balances, and charges"
                        icon={ArrowUpRight}
                    />
                    <StatCard
                        label="Fleet Utilization"
                        value={
                            report.utilization.percent
                                ? `${report.utilization.percent}%`
                                : 'N/A'
                        }
                        helper={`${report.utilization.booked_hours} / ${report.utilization.fleet_capacity_hours} hrs (${report.utilization.fleet_vehicle_count} vehicles)`}
                        icon={Gauge}
                    />
                    <StatCard
                        label="Deposit Deductions"
                        value={formatPeso(report.revenue.deposit_deductions)}
                        helper="Applied to return charges"
                        icon={FileBarChart}
                    />
                    <StatCard
                        label="Refunds"
                        value={formatPeso(report.revenue.refunds)}
                        helper="Down-payment refunds issued"
                        icon={ArrowDownRight}
                        tone="danger"
                    />
                    <StatCard
                        label="Outstanding Charges"
                        value={formatPeso(report.outstanding_charges)}
                        helper="Remaining collectible balance"
                        icon={FileBarChart}
                        tone={
                            Number(report.outstanding_charges) > 0
                                ? 'warning'
                                : 'default'
                        }
                    />
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Revenue Breakdown
                            </CardTitle>
                            <CardDescription>
                                Financial totals for the selected date range
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="h-72">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={revenueChartData}>
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        vertical={false}
                                        stroke="var(--border)"
                                    />
                                    <XAxis
                                        dataKey="name"
                                        tick={{
                                            fontSize: 11,
                                            fill: 'var(--muted-foreground)',
                                        }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tick={{
                                            fontSize: 11,
                                            fill: 'var(--muted-foreground)',
                                        }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip
                                        cursor={{ fill: 'var(--muted)' }}
                                        contentStyle={{
                                            backgroundColor: 'var(--card)',
                                            borderColor: 'var(--border)',
                                            borderRadius: '8px',
                                            color: 'var(--foreground)',
                                            fontSize: '12px',
                                        }}
                                        formatter={(value) => [
                                            formatPeso(Number(value ?? 0)),
                                            'Amount',
                                        ]}
                                    />
                                    <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                                        {revenueChartData.map((entry) => (
                                            <Cell
                                                key={entry.name}
                                                fill={entry.fill}
                                            />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Reservation Statuses
                            </CardTitle>
                            <CardDescription>
                                Bookings created in this period by status
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="h-72">
                            {statusChartData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={statusChartData}
                                        layout="vertical"
                                        margin={{ left: 16, right: 16 }}
                                    >
                                        <CartesianGrid
                                            strokeDasharray="3 3"
                                            horizontal={false}
                                            stroke="var(--border)"
                                        />
                                        <XAxis
                                            type="number"
                                            allowDecimals={false}
                                            tick={{
                                                fontSize: 11,
                                                fill: 'var(--muted-foreground)',
                                            }}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <YAxis
                                            type="category"
                                            dataKey="name"
                                            width={120}
                                            tick={{
                                                fontSize: 11,
                                                fill: 'var(--muted-foreground)',
                                            }}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <Tooltip
                                            cursor={{ fill: 'var(--muted)' }}
                                            contentStyle={{
                                                backgroundColor: 'var(--card)',
                                                borderColor: 'var(--border)',
                                                borderRadius: '8px',
                                                color: 'var(--foreground)',
                                                fontSize: '12px',
                                            }}
                                        />
                                        <Bar
                                            dataKey="count"
                                            fill="var(--chart-1)"
                                            radius={[0, 6, 6, 0]}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <EmptyState
                                    title="No reservations in range"
                                    className="h-full border-none bg-transparent py-6"
                                />
                            )}
                        </CardContent>
                    </Card>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Charges by Type
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {report.charges_by_type.length > 0 ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Charge Type</TableHead>
                                            <TableHead className="text-right">
                                                Total
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {report.charges_by_type.map((item) => (
                                            <TableRow key={item.type}>
                                                <TableCell className="font-medium capitalize">
                                                    {label(item.type)}
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums">
                                                    {formatPeso(item.total)}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            ) : (
                                <EmptyState
                                    title="No charges recorded"
                                    description="Return charges for this period will appear here."
                                />
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Fleet by Status
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {report.fleet_by_status.length > 0 ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Status</TableHead>
                                            <TableHead className="text-right">
                                                Vehicles
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {report.fleet_by_status.map((item) => (
                                            <TableRow key={item.status}>
                                                <TableCell>
                                                    <StatusBadge
                                                        status={item.status}
                                                    />
                                                </TableCell>
                                                <TableCell className="text-right font-medium tabular-nums">
                                                    {item.count}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            ) : (
                                <EmptyState title="No fleet vehicles" />
                            )}
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">
                            Recent Reservations
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {report.recent_reservations.length > 0 ? (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>ID</TableHead>
                                        <TableHead>Customer</TableHead>
                                        <TableHead>Vehicle</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Created</TableHead>
                                        <TableHead className="text-right">
                                            Rental Fee
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {report.recent_reservations.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="font-mono text-xs">
                                                <Link
                                                    href={showReservation(
                                                        item.id,
                                                    )}
                                                    className="font-medium underline-offset-4 hover:underline"
                                                >
                                                    #{item.id}
                                                </Link>
                                            </TableCell>
                                            <TableCell className="font-medium">
                                                {item.customer}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {item.vehicle}
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    status={item.status}
                                                />
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {formatDate(item.created_at)}
                                            </TableCell>
                                            <TableCell className="text-right font-medium tabular-nums">
                                                {formatPeso(item.rental_fee)}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <EmptyState
                                icon={CalendarDays}
                                title="No recent reservations"
                            />
                        )}
                    </CardContent>
                </Card>
            </main>
        </>
    );
}
