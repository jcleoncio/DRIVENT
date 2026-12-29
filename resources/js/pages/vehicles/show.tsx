import { Head, Link } from '@inertiajs/react';
import { index as vehiclesIndex } from '@/routes/vehicles';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type Vehicle = {
    id: number;
    name: string;
    make: string;
    model: string;
    year: number;
    color: string | null;
    plate_number: string;
    vin: string | null;
    seats: number;
    transmission: string;
    current_mileage: number;
    status: string;
    daily_rate: string;
    security_deposit: string;
    category: { id: number; name: string };
    photos: { id: number; url: string; alt_text: string | null; sort_order: number }[];
};

export default function VehicleShow({ vehicle }: { vehicle: Vehicle }) {
    return (
        <>
            <Head title={vehicle.name} />
            <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
                <Link href={vehiclesIndex()}>
                    <Button variant="ghost">← Vehicles</Button>
                </Link>
                <Card>
                    <CardContent className="flex flex-col gap-6 p-6">
                        <div>
                            <h1 className="text-2xl font-semibold">{vehicle.name}</h1>
                            <p className="text-muted-foreground">
                                {vehicle.category.name} · {vehicle.make} {vehicle.model}
                            </p>
                        </div>
                        {vehicle.photos.length > 0 && (
                            <div className="grid gap-3 sm:grid-cols-2">
                                {vehicle.photos.map((photo) => (
                                    <img
                                        key={photo.id}
                                        src={photo.url}
                                        alt={photo.alt_text ?? vehicle.name}
                                        className="h-64 w-full rounded-lg object-cover"
                                    />
                                ))}
                            </div>
                        )}
                        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {[
                                ['Year', vehicle.year],
                                ['Color', vehicle.color ?? '—'],
                                ['Plate', vehicle.plate_number],
                                ['VIN', vehicle.vin ?? '—'],
                                ['Seats', vehicle.seats],
                                ['Transmission', vehicle.transmission],
                                ['Mileage', vehicle.current_mileage],
                                ['Status', vehicle.status],
                                ['Daily rate', `PHP ${vehicle.daily_rate}`],
                                ['Security deposit', `PHP ${vehicle.security_deposit}`],
                            ].map(([label, value]) => (
                                <div key={label}>
                                    <dt className="text-sm text-muted-foreground">
                                        {label}
                                    </dt>
                                    <dd className="font-medium">{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </CardContent>
                </Card>
            </main>
        </>
    );
}
