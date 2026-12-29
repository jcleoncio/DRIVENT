import { Head, Link } from '@inertiajs/react';
import { show as showReservation } from '@/actions/App/Http/Controllers/Customer/ReservationController';
import { Card, CardContent } from '@/components/ui/card';

type ReservationSummary = {
    id: number;
    status: string;
    pickup_at: string;
    expected_return_at: string;
    rental_fee: string;
    vehicle: {
        name: string;
        make: string;
        model: string;
        year: number;
    };
};

type Paginator<T> = {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
};

export default function ReservationsIndex({ reservations }: { reservations: Paginator<ReservationSummary> }) {
    return (
        <>
            <Head title="My reservations" />
            <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
                <header className="flex flex-col gap-2">
                    <h1 className="text-3xl font-semibold tracking-tight">My reservations</h1>
                    <p className="text-muted-foreground">Review your booking requests and reservation status.</p>
                </header>

                {reservations.data.length === 0 ? (
                    <p className="rounded-xl border p-8 text-center text-muted-foreground">
                        You have no reservations yet.
                    </p>
                ) : (
                    <div className="grid gap-4">
                        {reservations.data.map((reservation) => (
                            <Link key={reservation.id} href={showReservation.url(reservation.id)}>
                                <Card className="transition-colors hover:bg-muted/40">
                                    <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="grid gap-1">
                                            <h2 className="font-semibold">
                                                {reservation.vehicle.year} {reservation.vehicle.name}
                                            </h2>
                                            <p className="text-sm text-muted-foreground">
                                                {reservation.vehicle.make} {reservation.vehicle.model}
                                            </p>
                                            <p className="text-sm">
                                                {reservation.pickup_at} – {reservation.expected_return_at}
                                            </p>
                                        </div>
                                        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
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
