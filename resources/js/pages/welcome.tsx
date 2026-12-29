import { Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import PublicCatalogHeader from '@/components/public-catalog-header';
import PublicVehicleCard from '@/components/public-vehicle-card';
import type { PublicVehicle } from '@/types/catalog';
import { index as vehiclesIndex } from '@/routes/vehicles';

export default function Welcome({
    featuredVehicles,
    isAuthenticated,
}: {
    featuredVehicles: PublicVehicle[];
    isAuthenticated: boolean;
}) {
    return (
        <>
            <Head title="Find your drive" />
            <PublicCatalogHeader isAuthenticated={isAuthenticated} />
            <main>
                <section className="bg-muted/40">
                    <div className="mx-auto grid min-h-96 w-full max-w-7xl items-center gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:px-8">
                        <div className="flex flex-col items-start gap-5">
                            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
                                Your journey starts here
                            </p>
                            <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
                                Find the right car for every road ahead.
                            </h1>
                            <p className="max-w-xl text-lg text-muted-foreground">
                                Explore our fleet, compare daily rates, and check availability for your trip.
                            </p>
                            <Link href={vehiclesIndex()}>
                                <Button size="lg">Browse cars</Button>
                            </Link>
                        </div>
                        <div className="hidden min-h-64 items-center justify-center rounded-2xl border bg-background p-8 text-center text-muted-foreground lg:flex">
                            Comfortable rides for your next destination
                        </div>
                    </div>
                </section>

                <section className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-14 sm:px-6 lg:px-8">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div className="flex flex-col gap-2">
                            <p className="text-sm font-medium text-primary">Explore the fleet</p>
                            <h2 className="text-2xl font-semibold tracking-tight">Featured cars</h2>
                        </div>
                        <Link href={vehiclesIndex()} className="text-sm font-medium text-primary hover:underline">
                            View all cars
                        </Link>
                    </div>
                    {featuredVehicles.length > 0 ? (
                        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                            {featuredVehicles.map((vehicle) => (
                                <PublicVehicleCard key={vehicle.id} vehicle={vehicle} />
                            ))}
                        </div>
                    ) : (
                        <p className="rounded-xl border p-10 text-center text-muted-foreground">
                            Our cars will be featured here soon.
                        </p>
                    )}
                </section>
            </main>
        </>
    );
}
