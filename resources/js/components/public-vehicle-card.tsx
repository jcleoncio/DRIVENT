import { Link } from '@inertiajs/react';
import { Card, CardContent } from '@/components/ui/card';
import type { CatalogFilters, PublicVehicle } from '@/types/catalog';
import { show as vehicleShow } from '@/routes/vehicles';

export default function PublicVehicleCard({
    vehicle,
    filters,
}: {
    vehicle: PublicVehicle;
    filters?: CatalogFilters;
}) {
    const query = filters
        ? Object.fromEntries(
              Object.entries(filters).filter(([, value]) => value !== ''),
          )
        : undefined;

    return (
        <Card className="overflow-hidden p-0">
            <Link
                href={
                    query
                        ? vehicleShow(vehicle.id, { query })
                        : vehicleShow(vehicle.id)
                }
                className="block"
            >
                {vehicle.photos[0] ? (
                    <img
                        src={vehicle.photos[0].url}
                        alt={vehicle.photos[0].alt_text ?? vehicle.name}
                        className="h-52 w-full object-cover"
                    />
                ) : (
                    <div
                        role="img"
                        aria-label={`No photo available for ${vehicle.name}`}
                        className="flex h-52 items-center justify-center bg-muted text-sm text-muted-foreground"
                    >
                        Photo coming soon
                    </div>
                )}
                <CardContent className="flex flex-col gap-3 p-5">
                    <div className="flex flex-col gap-1">
                        <p className="text-sm text-muted-foreground">
                            {vehicle.category.name} · {vehicle.year}
                        </p>
                        <h2 className="text-lg font-semibold">{vehicle.name}</h2>
                        <p className="text-sm text-muted-foreground">
                            {vehicle.make} {vehicle.model}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <span>{vehicle.transmission}</span>
                        <span>{vehicle.seats} seats</span>
                    </div>
                    <p className="font-semibold">
                        PHP {vehicle.daily_rate}
                        <span className="font-normal text-muted-foreground"> / day</span>
                    </p>
                </CardContent>
            </Link>
        </Card>
    );
}
