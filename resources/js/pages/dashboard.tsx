import { Head, Link, usePage, usePoll } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    CalendarDays,
    CarFront,
    ChartNoAxesCombined,
    ClipboardList,
    Clock,
    Compass,
    FileCheck2,
    Gauge,
    Settings2,
    ShieldCheck,
    Users,
    Wallet,
} from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { edit as rentalSettings } from '@/actions/App/Http/Controllers/Admin/RentalSettingsController';
import { index as adminReports } from '@/actions/App/Http/Controllers/Admin/ReportController';
import { show as showReservation } from '@/actions/App/Http/Controllers/Staff/ReservationController';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { dashboard } from '@/routes';
import { index as staffAccounts } from '@/routes/admin/staff-accounts';
import { index as adminVehiclesIndex } from '@/routes/admin/vehicles';
import { index as customerReservations } from '@/routes/customer/reservations';
import { dashboard as staffDashboard } from '@/routes/staff';
import { index as staffReservations } from '@/routes/staff/reservations';
import { index as vehiclesIndex } from '@/routes/vehicles';
import type { Auth } from '@/types';

type ReportSummary = {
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

type AdminOverview = {
    period: {
        from: string;
        to: string;
    };
    report: ReportSummary;
    operations: {
        pending_approvals: number;
        pending_payment_proofs: number;
        active_rentals: number;
        overdue_returns: number;
        total_customers: number;
    };
};

const pesoFormatter = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

function formatPeso(value: string | number): string {
    return pesoFormatter.format(Number(value));
}

function formatStatusLabel(value: string): string {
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

const FLEET_COLORS: Record<string, string> = {
    available: 'var(--chart-3)',
    maintenance: 'var(--chart-4)',
    retired: 'var(--chart-2)',
};

function AdminExecutiveDashboard({ overview }: { overview: AdminOverview }) {
    usePoll(10000);
    const { period, report, operations } = overview;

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

    const reservationStatusData = report.reservation_statuses.map((item) => ({
        name: formatStatusLabel(item.status),
        count: item.count,
    }));

    const fleetData = report.fleet_by_status.map((item) => ({
        name: formatStatusLabel(item.status),
        status: item.status,
        count: item.count,
        fill: FLEET_COLORS[item.status] ?? 'var(--chart-2)',
    }));

    const utilizationPercent = report.utilization.percent
        ? Number(report.utilization.percent)
        : 0;

    return (
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
            <PageHeader
                title="Executive Dashboard"
                description={`Month-to-date overview (${period.from} to ${period.to}) across fleet, revenue, and operations.`}
                badge={
                    <Badge variant="outline" className="font-mono text-xs">
                        MTD
                    </Badge>
                }
                actions={
                    <>
                        <Button asChild variant="outline" size="sm">
                            <Link href={staffReservations()}>
                                <ClipboardList className="mr-1.5 size-4" />
                                Reservations
                            </Link>
                        </Button>
                        <Button asChild size="sm">
                            <Link href={adminReports()}>
                                <ChartNoAxesCombined className="mr-1.5 size-4" />
                                Full reports
                            </Link>
                        </Button>
                    </>
                }
            />

            {/* Operations Attention Strip */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Link
                    href={staffReservations({ query: { status: 'pending' } })}
                    className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm transition-colors hover:bg-accent/50"
                >
                    <div className="flex items-center gap-2.5">
                        <Clock className="size-4 text-amber-600 dark:text-amber-400" />
                        <span className="font-medium">Pending approvals</span>
                    </div>
                    <Badge variant="secondary" className="tabular-nums">
                        {operations.pending_approvals}
                    </Badge>
                </Link>

                <Link
                    href={staffReservations({
                        query: { status: 'awaiting_down_payment' },
                    })}
                    className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm transition-colors hover:bg-accent/50"
                >
                    <div className="flex items-center gap-2.5">
                        <FileCheck2 className="size-4 text-muted-foreground" />
                        <span className="font-medium">Payment proofs</span>
                    </div>
                    <Badge variant="secondary" className="tabular-nums">
                        {operations.pending_payment_proofs}
                    </Badge>
                </Link>

                <Link
                    href={staffReservations({ query: { status: 'active' } })}
                    className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm transition-colors hover:bg-accent/50"
                >
                    <div className="flex items-center gap-2.5">
                        <CarFront className="size-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="font-medium">Active rentals</span>
                    </div>
                    <Badge variant="secondary" className="tabular-nums">
                        {operations.active_rentals}
                    </Badge>
                </Link>

                <Link
                    href={staffReservations({ query: { status: 'active' } })}
                    className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm transition-colors hover:bg-accent/50"
                >
                    <div className="flex items-center gap-2.5">
                        <AlertTriangle
                            className={
                                operations.overdue_returns > 0
                                    ? 'size-4 text-rose-600 dark:text-rose-400'
                                    : 'size-4 text-muted-foreground'
                            }
                        />
                        <span className="font-medium">Overdue returns</span>
                    </div>
                    <Badge
                        variant={
                            operations.overdue_returns > 0
                                ? 'destructive'
                                : 'secondary'
                        }
                        className="tabular-nums"
                    >
                        {operations.overdue_returns}
                    </Badge>
                </Link>
            </div>

            {/* Primary KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    label="Net Revenue (MTD)"
                    value={formatPeso(report.revenue.net_revenue)}
                    helper={`${formatPeso(report.revenue.rental_payments)} gross payments`}
                    icon={Wallet}
                    tone="success"
                />
                <StatCard
                    label="Fleet Utilization"
                    value={
                        report.utilization.percent
                            ? `${report.utilization.percent}%`
                            : 'N/A'
                    }
                    helper={`${report.utilization.booked_hours} / ${report.utilization.fleet_capacity_hours} hrs`}
                    icon={Gauge}
                    tone="default"
                />
                <StatCard
                    label="Outstanding Charges"
                    value={formatPeso(report.outstanding_charges)}
                    helper="Unpaid excess & return fees"
                    icon={AlertTriangle}
                    tone={
                        Number(report.outstanding_charges) > 0
                            ? 'warning'
                            : 'default'
                    }
                />
                <StatCard
                    label="Registered Customers"
                    value={operations.total_customers}
                    helper={`${report.utilization.fleet_vehicle_count} active fleet vehicles`}
                    icon={Users}
                    tone="default"
                />
            </div>

            {/* Charts Row */}
            <div className="grid gap-4 lg:grid-cols-12">
                <Card className="lg:col-span-5">
                    <CardHeader>
                        <CardTitle className="text-base">
                            Revenue Breakdown
                        </CardTitle>
                        <CardDescription>
                            Payments collected, deposit deductions, and refunds
                            (PHP)
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={revenueChartData}
                                margin={{
                                    top: 8,
                                    right: 12,
                                    left: 4,
                                    bottom: 8,
                                }}
                            >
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
                                    tickFormatter={(val: number) =>
                                        val >= 1000
                                            ? `₱${(val / 1000).toFixed(0)}k`
                                            : `₱${val}`
                                    }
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

                <Card className="lg:col-span-4">
                    <CardHeader>
                        <CardTitle className="text-base">
                            Reservation Activity
                        </CardTitle>
                        <CardDescription>
                            Bookings created this month by status
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="h-72">
                        {reservationStatusData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    data={reservationStatusData}
                                    layout="vertical"
                                    margin={{
                                        top: 4,
                                        right: 16,
                                        left: 16,
                                        bottom: 4,
                                    }}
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
                                        width={110}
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
                                title="No reservations yet"
                                description="Reservations created this month will appear here."
                                className="h-full border-none bg-transparent py-6"
                            />
                        )}
                    </CardContent>
                </Card>

                <Card className="lg:col-span-3">
                    <CardHeader>
                        <CardTitle className="text-base">
                            Fleet Status
                        </CardTitle>
                        <CardDescription>
                            Current vehicle availability distribution
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        <div className="h-44">
                            {fleetData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={fleetData}
                                            dataKey="count"
                                            nameKey="name"
                                            innerRadius={44}
                                            outerRadius={68}
                                            paddingAngle={3}
                                        >
                                            {fleetData.map((entry) => (
                                                <Cell
                                                    key={entry.status}
                                                    fill={entry.fill}
                                                />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: 'var(--card)',
                                                borderColor: 'var(--border)',
                                                borderRadius: '8px',
                                                color: 'var(--foreground)',
                                                fontSize: '12px',
                                            }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : (
                                <EmptyState
                                    title="No fleet vehicles"
                                    className="h-full border-none bg-transparent py-4"
                                />
                            )}
                        </div>
                        <div className="space-y-2 border-t pt-3">
                            {fleetData.map((item) => (
                                <div
                                    key={item.status}
                                    className="flex items-center justify-between text-xs"
                                >
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="size-2.5 rounded-full"
                                            style={{
                                                backgroundColor: item.fill,
                                            }}
                                        />
                                        <span className="text-muted-foreground">
                                            {item.name}
                                        </span>
                                    </div>
                                    <span className="font-medium tabular-nums">
                                        {item.count}
                                    </span>
                                </div>
                            ))}
                            <div className="pt-1">
                                <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                                    <span>Capacity used</span>
                                    <span className="tabular-nums">
                                        {utilizationPercent.toFixed(1)}%
                                    </span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                    <div
                                        className="h-full rounded-full bg-primary transition-all"
                                        style={{
                                            width: `${Math.min(100, utilizationPercent)}%`,
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Recent Reservations Table */}
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle className="text-base">
                            Recent Reservations
                        </CardTitle>
                        <CardDescription>
                            Latest booking requests and active trips
                        </CardDescription>
                    </div>
                    <Button asChild variant="outline" size="sm">
                        <Link href={staffReservations()}>
                            View all
                            <ArrowRight className="ml-1.5 size-4" />
                        </Link>
                    </Button>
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
                                                href={showReservation(item.id)}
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
                                            <StatusBadge status={item.status} />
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
                            description="New customer bookings will show up here."
                        />
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

export default function Dashboard({
    adminOverview = null,
}: {
    adminOverview?: AdminOverview | null;
}) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const roles = auth.user.roles ?? [];
    const isStaffOnly = roles.includes('staff') && !roles.includes('admin');
    const isCustomer = roles.includes('customer');

    if (adminOverview) {
        return (
            <>
                <Head title="Dashboard" />
                <AdminExecutiveDashboard overview={adminOverview} />
            </>
        );
    }

    return (
        <>
            <Head title="Dashboard" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title={`Welcome back, ${auth.user.name}`}
                    description="Access your daily workspace or browse available vehicles."
                    badge={
                        roles.length > 0 ? (
                            <Badge variant="secondary" className="capitalize">
                                {roles.join(' · ')}
                            </Badge>
                        ) : null
                    }
                    actions={
                        <Button asChild variant="outline" size="sm">
                            <Link href={vehiclesIndex()}>
                                <Compass className="mr-1.5 size-4" />
                                Public catalog
                            </Link>
                        </Button>
                    }
                />

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {isStaffOnly && (
                        <Card className="transition-shadow hover:shadow-md">
                            <CardHeader>
                                <div className="mb-1 flex size-10 items-center justify-center rounded-lg bg-muted text-foreground">
                                    <ShieldCheck className="size-5" />
                                </div>
                                <CardTitle>Staff Operations</CardTitle>
                                <CardDescription>
                                    Review pending approvals, payment proofs,
                                    and today&apos;s pickups &amp; returns.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex gap-2">
                                <Button asChild size="sm">
                                    <Link href={staffDashboard()}>
                                        Open dashboard
                                        <ArrowRight className="ml-1.5 size-4" />
                                    </Link>
                                </Button>
                                <Button asChild size="sm" variant="outline">
                                    <Link href={staffReservations()}>
                                        <ClipboardList className="mr-1.5 size-4" />
                                        Queue
                                    </Link>
                                </Button>
                            </CardContent>
                        </Card>
                    )}

                    {isCustomer && (
                        <>
                            <Card className="transition-shadow hover:shadow-md">
                                <CardHeader>
                                    <div className="mb-1 flex size-10 items-center justify-center rounded-lg bg-muted text-foreground">
                                        <CalendarDays className="size-5" />
                                    </div>
                                    <CardTitle>My Reservations</CardTitle>
                                    <CardDescription>
                                        Track booking approvals, upload down
                                        payment proofs, and view trip status.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Button asChild size="sm">
                                        <Link href={customerReservations()}>
                                            View reservations
                                            <ArrowRight className="ml-1.5 size-4" />
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>

                            <Card className="transition-shadow hover:shadow-md">
                                <CardHeader>
                                    <div className="mb-1 flex size-10 items-center justify-center rounded-lg bg-muted text-foreground">
                                        <Compass className="size-5" />
                                    </div>
                                    <CardTitle>Book a Vehicle</CardTitle>
                                    <CardDescription>
                                        Search available self-drive vehicles by
                                        pickup and return dates.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Button asChild size="sm" variant="outline">
                                        <Link href={vehiclesIndex()}>
                                            Browse cars
                                            <ArrowRight className="ml-1.5 size-4" />
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        </>
                    )}

                    {!isStaffOnly && !isCustomer && (
                        <Card>
                            <CardHeader>
                                <div className="mb-1 flex size-10 items-center justify-center rounded-lg bg-muted text-foreground">
                                    <CarFront className="size-5" />
                                </div>
                                <CardTitle>Explore Fleet</CardTitle>
                                <CardDescription>
                                    Browse available self-drive vehicles and
                                    manage your account settings.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex gap-2">
                                <Button asChild size="sm">
                                    <Link href={vehiclesIndex()}>
                                        Browse cars
                                        <ArrowRight className="ml-1.5 size-4" />
                                    </Link>
                                </Button>
                                <Button asChild size="sm" variant="outline">
                                    <Link href={rentalSettings()}>
                                        <Settings2 className="mr-1.5 size-4" />
                                        Settings
                                    </Link>
                                </Button>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
