import { Link } from '@inertiajs/react';
import { ArrowUpRight, CarFront, Cog, Gauge, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { show as vehicleShow } from '@/routes/vehicles';
import type { CatalogFilters, PublicVehicle } from '@/types/catalog';

const peso = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

export default function PublicVehicleCard({
    vehicle,
    filters,
}: {
    vehicle: PublicVehicle;
    filters?: CatalogFilters;
}) {
    const [photoIndex, setPhotoIndex] = useState(0);

    useEffect(() => {
        if (vehicle.photos.length <= 1) {
            return;
        }

        const timer = window.setInterval(() => {
            setPhotoIndex((prev) => (prev + 1) % vehicle.photos.length);
        }, 3500);

        return () => window.clearInterval(timer);
    }, [vehicle.photos.length]);

    const query = filters
        ? Object.fromEntries(
              Object.entries(filters).filter(([, value]) => value !== ''),
          )
        : undefined;

    const activePhoto = vehicle.photos[photoIndex] ?? vehicle.photos[0];

    return (
        <Card className="group overflow-hidden p-0 transition-shadow hover:shadow-md">
            <Link
                href={
                    query
                        ? vehicleShow(vehicle.id, { query })
                        : vehicleShow(vehicle.id)
                }
                className="block"
            >
                <div className="relative h-52 overflow-hidden bg-muted">
                    {activePhoto ? (
                        <img
                            src={activePhoto.url}
                            alt={activePhoto.alt_text ?? vehicle.name}
                            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                    ) : (
                        <div
                            role="img"
                            aria-label={`No photo available for ${vehicle.name}`}
                            className="flex size-full flex-col items-center justify-center gap-2 text-xs text-muted-foreground"
                        >
                            <CarFront className="size-6" />
                            <span>Photo coming soon</span>
                        </div>
                    )}
                    <Badge
                        variant="secondary"
                        className="absolute top-3 left-3 bg-background/90 backdrop-blur-xs"
                    >
                        {vehicle.category.name}
                    </Badge>
                    {vehicle.photos.length > 1 && (
                        <div className="absolute right-3 bottom-2.5 flex gap-1 rounded-full bg-black/50 px-2 py-1 backdrop-blur-xs">
                            {vehicle.photos.map((photo, index) => (
                                <span
                                    key={photo.id}
                                    className={`h-1.5 rounded-full transition-all ${
                                        index === photoIndex
                                            ? 'w-3.5 bg-white'
                                            : 'w-1.5 bg-white/50'
                                    }`}
                                />
                            ))}
                        </div>
                    )}
                </div>

                <CardContent className="flex flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <h2 className="truncate text-base font-semibold tracking-tight">
                                {vehicle.name}
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                {vehicle.year} · {vehicle.make} {vehicle.model}
                            </p>
                        </div>
                        <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 capitalize">
                            <Cog className="size-3.5" />
                            {vehicle.transmission}
                        </span>
                        <span className="inline-flex items-center gap-1">
                            <Users className="size-3.5" />
                            {vehicle.seats} seats
                        </span>
                        {vehicle.current_mileage !== undefined && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                                <Gauge className="size-3.5" />
                                {vehicle.current_mileage.toLocaleString()} km
                            </span>
                        )}
                    </div>

                    <div className="flex items-baseline justify-between border-t pt-3">
                        <span className="text-xs text-muted-foreground">
                            Daily rate
                        </span>
                        <p className="text-base font-semibold tabular-nums">
                            {peso.format(Number(vehicle.daily_rate))}
                            <span className="text-xs font-normal text-muted-foreground">
                                {' '}
                                / day
                            </span>
                        </p>
                    </div>
                </CardContent>
            </Link>
        </Card>
    );
}
