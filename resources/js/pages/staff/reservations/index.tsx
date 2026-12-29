import { Form, Head, Link } from '@inertiajs/react';
import { index as reservationsIndex, show as showReservation } from '@/actions/App/Http/Controllers/Staff/ReservationController';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';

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

export default function StaffReservationsIndex({
    reservations,
    filters,
    statuses,
}: {
    reservations: Paginator<ReservationSummary>;
    filters: { status: string };
    statuses: string[];
}) {
    return (
        <>
            <Head title="Reservations" />
            <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
                <header className="grid gap-2">
                    <h1 className="text-3xl font-semibold tracking-tight">Reservations</h1>
                    <p className="text-muted-foreground">Review customer requests and verify their documents.</p>
                </header>

                <Form {...reservationsIndex.form()} className="flex flex-wrap items-end gap-3">
                    <div className="grid gap-2">
                        <Label htmlFor="status">Status</Label>
                        <select
                            id="status"
                            name="status"
                            defaultValue={filters.status}
                            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                        >
                            <option value="">All statuses</option>
                            {statuses.map((status) => (
                                <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
                            ))}
                        </select>
                    </div>
                    <Button type="submit">Filter</Button>
                    <Link href={reservationsIndex()} className="text-sm underline">Clear</Link>
                </Form>

                {reservations.data.length === 0 ? (
                    <p className="rounded-xl border p-8 text-center text-muted-foreground">
                        No reservations match this filter.
                    </p>
                ) : (
                    <div className="grid gap-3">
                        {reservations.data.map((reservation) => (
                            <Link key={reservation.id} href={showReservation.url(reservation.id)}>
                                <Card className="transition-colors hover:bg-muted/40">
                                    <CardContent className="grid gap-3 p-5 md:grid-cols-[1fr_auto] md:items-center">
                                        <div className="grid gap-1">
                                            <h2 className="font-semibold">
                                                #{reservation.id} · {reservation.customer.name} ({reservation.customer.email})
                                            </h2>
                                            <p className="text-sm text-muted-foreground">
                                                {reservation.vehicle.year} {reservation.vehicle.name} · {reservation.vehicle.make} {reservation.vehicle.model}
                                            </p>
                                            <p className="text-sm">{reservation.pickup_at} – {reservation.expected_return_at}</p>
                                        </div>
                                        <div className="flex items-center justify-between gap-4 md:flex-col md:items-end">
                                            <span className="rounded-full bg-muted px-3 py-1 text-sm capitalize">
                                                {reservation.status.replaceAll('_', ' ')}
                                            </span>
                                            <span className="font-medium">PHP {reservation.rental_fee}</span>
                                        </div>
                                    </CardContent>
                                </Card>
                            </Link>
                        ))}
                    </div>
                )}

                <nav className="flex flex-wrap gap-2" aria-label="Reservation pages">
                    {reservations.links.map((link, index) =>
                        link.url ? (
                            <Link
                                key={`${link.label}-${index}`}
                                href={link.url}
                                className={`rounded-md border px-3 py-1.5 text-sm ${link.active ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'}`}
                            >
                                {link.label.replace(/&laquo;|&raquo;/g, '')}
                            </Link>
                        ) : null,
                    )}
                </nav>
            </main>
        </>
    );
}
