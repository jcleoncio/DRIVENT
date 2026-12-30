import { Head, Link } from '@inertiajs/react';
import { ArrowRight, CalendarCheck2, ShieldCheck, Wallet } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import PublicCatalogHeader from '@/components/public-catalog-header';
import PublicVehicleCard from '@/components/public-vehicle-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { index as vehiclesIndex } from '@/routes/vehicles';
import type { PublicVehicle } from '@/types/catalog';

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
                <section className="relative isolate overflow-hidden border-b bg-black text-white">
                    <video
                        src="/dvbg.mp4"
                        autoPlay
                        loop
                        muted
                        playsInline
                        aria-hidden="true"
                        className="absolute inset-0 -z-20 size-full object-cover"
                    />
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 -z-10 bg-gradient-to-r from-black/85 via-black/65 to-black/45"
                    />

                    <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1.25fr_0.75fr] lg:px-8 lg:py-28">
                        <div className="flex flex-col items-start gap-5">
                            <Badge
                                variant="outline"
                                className="border-white/25 bg-white/10 font-mono text-xs text-white backdrop-blur-xs"
                            >
                                Self-Drive Car Rental
                            </Badge>
                            <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                                Find the right car for every road ahead.
                            </h1>
                            <p className="max-w-xl text-base text-white/80 sm:text-lg">
                                Explore our fleet, compare transparent daily
                                rates, and check real-time availability for your
                                trip.
                            </p>
                            <div className="flex flex-wrap gap-3 pt-1">
                                <Button
                                    asChild
                                    size="lg"
                                    className="bg-white text-black hover:bg-white/90"
                                >
                                    <Link href={vehiclesIndex()}>
                                        Browse cars
                                        <ArrowRight className="ml-2 size-4" />
                                    </Link>
                                </Button>
                            </div>
                        </div>

                        <div className="grid gap-3 rounded-2xl border border-white/15 bg-black/50 p-6 text-white shadow-lg backdrop-blur-md">
                            <div className="flex items-start gap-3 border-b border-white/15 pb-4">
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white">
                                    <CalendarCheck2 className="size-4" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold">
                                        Real-time availability
                                    </p>
                                    <p className="text-xs text-white/70">
                                        Search by pickup and return dates with
                                        instant conflict checks.
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3 border-b border-white/15 pb-4">
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white">
                                    <Wallet className="size-4" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold">
                                        Transparent pricing
                                    </p>
                                    <p className="text-xs text-white/70">
                                        Clear daily rates, down payment, and
                                        refundable security deposit.
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white">
                                    <ShieldCheck className="size-4" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold">
                                        Verified handovers
                                    </p>
                                    <p className="text-xs text-white/70">
                                        Documented pickup &amp; return
                                        inspections for peace of mind.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-14 sm:px-6 lg:px-8">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div className="space-y-1">
                            <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                                Explore the fleet
                            </p>
                            <h2 className="text-2xl font-semibold tracking-tight">
                                Featured vehicles
                            </h2>
                        </div>
                        <Button asChild variant="outline" size="sm">
                            <Link href={vehiclesIndex()}>
                                View all cars
                                <ArrowRight className="ml-1.5 size-4" />
                            </Link>
                        </Button>
                    </div>

                    {featuredVehicles.length > 0 ? (
                        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                            {featuredVehicles.map((vehicle) => (
                                <PublicVehicleCard
                                    key={vehicle.id}
                                    vehicle={vehicle}
                                />
                            ))}
                        </div>
                    ) : (
                        <EmptyState
                            title="Featured vehicles coming soon"
                            description="Check back shortly or browse our full catalog."
                        />
                    )}
                </section>
            </main>
        </>
    );
}
