import { Head, Link, router, usePoll } from '@inertiajs/react';
import { ArrowRight, ClipboardList, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import {
    index as reservationsIndex,
    show as showReservation,
} from '@/actions/App/Http/Controllers/Staff/ReservationController';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

type ReservationSummary = {
    id: number;
    status: string;
    pickup_at: string;
    expected_return_at: string;
    rental_fee: string;
    customer: { name: string; email: string };
    vehicle: { name: string; make: string; model: string; year: number };
};

type Paginator<T> = {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
    total: number;
};

const peso = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

function formatDateTime(value: string): string {
    return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    }).format(new Date(value.replace(' ', 'T')));
}

export default function StaffReservationsIndex({
    reservations,
    filters,
    statuses,
}: {
    reservations: Paginator<ReservationSummary>;
    filters: { status: string };
    statuses: string[];
}) {
    usePoll(5000);
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');

    function handleStatusChange(nextStatus: string) {
        setStatusFilter(nextStatus);
        router.get(
            reservationsIndex.url(),
            nextStatus === 'all' ? {} : { status: nextStatus },
            { preserveState: true, preserveScroll: true },
        );
    }

    return (
        <>
            <Head title="Reservations" />

            <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Reservations Queue"
                    description="Review customer requests, verify documents, record payments, and process pickups & returns."
                    actions={
                        <div className="flex items-center gap-2">
                            <Select
                                value={statusFilter}
                                onValueChange={handleStatusChange}
                            >
                                <SelectTrigger
                                    className="w-52"
                                    aria-label="Filter by reservation status"
                                >
                                    <SelectValue placeholder="All statuses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        All statuses
                                    </SelectItem>
                                    {statuses.map((status) => (
                                        <SelectItem key={status} value={status}>
                                            <span className="capitalize">
                                                {status.replaceAll('_', ' ')}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {statusFilter !== 'all' && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleStatusChange('all')}
                                >
                                    <RotateCcw className="mr-1.5 size-3.5" />
                                    Reset
                                </Button>
                            )}
                        </div>
                    }
                />

                <Card>
                    <CardContent className="pt-6">
                        {reservations.data.length > 0 ? (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>ID</TableHead>
                                        <TableHead>Customer</TableHead>
                                        <TableHead>Vehicle</TableHead>
                                        <TableHead>Schedule</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">
                                            Rental Fee
                                        </TableHead>
                                        <TableHead className="text-right">
                                            Action
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {reservations.data.map((reservation) => (
                                        <TableRow key={reservation.id}>
                                            <TableCell className="font-mono text-xs font-medium">
                                                #{reservation.id}
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-medium">
                                                    {reservation.customer.name}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {reservation.customer.email}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-medium">
                                                    {reservation.vehicle.name}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {reservation.vehicle.year}{' '}
                                                    {reservation.vehicle.make}{' '}
                                                    {reservation.vehicle.model}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground tabular-nums">
                                                <div>
                                                    {formatDateTime(
                                                        reservation.pickup_at,
                                                    )}
                                                </div>
                                                <div>
                                                    to{' '}
                                                    {formatDateTime(
                                                        reservation.expected_return_at,
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    status={reservation.status}
                                                />
                                            </TableCell>
                                            <TableCell className="text-right font-medium tabular-nums">
                                                {peso.format(
                                                    Number(
                                                        reservation.rental_fee,
                                                    ),
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    variant="outline"
                                                >
                                                    <Link
                                                        href={showReservation.url(
                                                            reservation.id,
                                                        )}
                                                    >
                                                        Manage
                                                        <ArrowRight className="ml-1.5 size-3.5" />
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <EmptyState
                                icon={ClipboardList}
                                title="No reservations match this filter"
                                description="Try selecting another status or reset the filter to view all reservations."
                                action={
                                    statusFilter !== 'all' ? (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                handleStatusChange('all')
                                            }
                                        >
                                            Show all reservations
                                        </Button>
                                    ) : undefined
                                }
                            />
                        )}
                    </CardContent>
                </Card>

                {reservations.links.length > 3 && (
                    <nav
                        className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"
                        aria-label="Reservation pages"
                    >
                        <span>Total: {reservations.total} reservations</span>
                        <div className="flex flex-wrap gap-1.5">
                            {reservations.links.map((link, index) =>
                                link.url ? (
                                    <Button
                                        key={`${link.label}-${index}`}
                                        asChild
                                        size="sm"
                                        variant={
                                            link.active ? 'default' : 'outline'
                                        }
                                    >
                                        <Link
                                            href={link.url}
                                            preserveScroll
                                            dangerouslySetInnerHTML={{
                                                __html: link.label,
                                            }}
                                        />
                                    </Button>
                                ) : (
                                    <Button
                                        key={`${link.label}-${index}`}
                                        size="sm"
                                        variant="outline"
                                        disabled
                                        dangerouslySetInnerHTML={{
                                            __html: link.label,
                                        }}
                                    />
                                ),
                            )}
                        </div>
                    </nav>
                )}
            </main>
        </>
    );
}
