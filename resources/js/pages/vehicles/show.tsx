import { Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import PublicCatalogHeader from '@/components/public-catalog-header';
import type { CatalogFilters, PublicVehicle } from '@/types/catalog';
import { login } from '@/routes';
import { index as vehiclesIndex } from '@/routes/vehicles';

export default function VehicleShow({
    vehicle,
    filters,
    availability,
    canBook,
}: {
    vehicle: PublicVehicle;
    filters: CatalogFilters;
    availability: boolean | null;
    canBook: boolean;
}) {
    return (
        <>
            <Head title={vehicle.name} />
            <PublicCatalogHeader isAuthenticated={canBook} hideForStaffAndAdmin />
            <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
                <Link href={vehiclesIndex()} className="w-fit text-sm text-muted-foreground hover:text-foreground">
                    &larr; Browse cars
                </Link>
                <Card className="overflow-hidden">
                    <CardContent className="flex flex-col gap-8 p-5 sm:p-8">
                        <header className="flex flex-col gap-2">
                            <p className="text-sm text-muted-foreground">
                                {vehicle.category.name} · {vehicle.year}
                            </p>
                            <h1 className="text-3xl font-semibold tracking-tight">{vehicle.name}</h1>
                            <p className="text-muted-foreground">
                                {vehicle.make} {vehicle.model}
                            </p>
                        </header>

                        {vehicle.photos.length > 0 ? (
                            <div className="grid gap-3 sm:grid-cols-2">
                                {vehicle.photos.map((photo, index) => (
                                    <img
                                        key={photo.id}
                                        src={photo.url}
                                        alt={photo.alt_text ?? vehicle.name}
                                        className={`w-full rounded-lg object-cover ${index === 0 ? 'h-72 sm:row-span-2 sm:h-full sm:min-h-96' : 'h-48'}`}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div
                                role="img"
                                aria-label={`No photo available for ${vehicle.name}`}
                                className="flex h-72 items-center justify-center rounded-lg bg-muted text-muted-foreground"
                            >
                                Photo coming soon
                            </div>
                        )}

                        <div className="grid gap-8 lg:grid-cols-[1fr_auto]">
                            <section className="flex flex-col gap-4">
                                <h2 className="text-xl font-semibold">Vehicle specifications</h2>
                                <dl className="grid gap-4 sm:grid-cols-2">
                                    {[
                                        ['Year', vehicle.year],
                                        ['Color', vehicle.color ?? 'Not specified'],
                                        ['Seats', vehicle.seats],
                                        ['Transmission', vehicle.transmission],
                                    ].map(([label, value]) => (
                                        <div key={label}>
                                            <dt className="text-sm text-muted-foreground">{label}</dt>
                                            <dd className="font-medium capitalize">{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </section>
                            <aside className="flex min-w-64 flex-col gap-3 rounded-xl border p-5">
                                <p className="text-sm text-muted-foreground">Daily rate</p>
                                <p className="text-2xl font-semibold">PHP {vehicle.daily_rate}</p>
                                <p className="text-sm text-muted-foreground">
                                    Security deposit: PHP {vehicle.security_deposit}
                                </p>
                                {availability === false && (
                                    <p className="text-sm text-destructive">
                                        This car is unavailable for the selected dates.
                                    </p>
                                )}
                                {availability === false ? (
                                    <Button disabled>Unavailable for these dates</Button>
                                ) : canBook ? (
                                    <Button disabled>
                                        Booking will be available in the next module
                                    </Button>
                                ) : (
                                    <Link href={login()}>
                                        <Button className="w-full">Book now</Button>
                                    </Link>
                                )}
                                {filters.pickup_at && filters.return_at && (
                                    <p className="text-xs text-muted-foreground">
                                        Availability checked for your selected pickup and return.
                                    </p>
                                )}
                            </aside>
                        </div>
                    </CardContent>
                </Card>
            </main>
        </>
    );
}
