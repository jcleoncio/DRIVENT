import { Form, Head, Link } from '@inertiajs/react';
import {
    create as createVehicle,
    edit as editVehicle,
} from '@/routes/admin/vehicles';
import {
    index as vehicleIndex,
    show as vehicleShow,
} from '@/routes/vehicles';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type Category = { id: number; name: string };
type Photo = { id: number; url: string; alt_text: string | null; sort_order: number };
type Vehicle = {
    id: number;
    name: string;
    make: string;
    model: string;
    plate_number: string;
    status: string;
    daily_rate: string;
    category: Category;
    photos: Photo[];
};
type LinkItem = { url: string | null; label: string; active: boolean };
type Paginator<T> = {
    data: T[];
    links: LinkItem[];
    from: number | null;
    to: number | null;
    total: number;
};

export default function VehiclesIndex({
    vehicles,
    categories,
    filters,
    canManageVehicles,
}: {
    vehicles: Paginator<Vehicle>;
    categories: Category[];
    filters: { search: string; category_id: number | ''; status: string };
    canManageVehicles: boolean;
}) {
    return (
        <>
            <Head title="Vehicles" />
            <main className="flex flex-col gap-6 p-6">
                <header className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold">Vehicles</h1>
                        <p className="text-sm text-muted-foreground">
                            Search and review fleet vehicles.
                        </p>
                    </div>
                    {canManageVehicles && (
                        <Link href={createVehicle()}>
                            <Button>Add vehicle</Button>
                        </Link>
                    )}
                </header>

                <Card>
                    <CardContent className="pt-6">
                        <Form
                            action={vehicleIndex.url()}
                            method="get"
                            className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto]"
                        >
                            <Input
                                name="search"
                                defaultValue={filters.search}
                                placeholder="Name, make, model, plate or VIN"
                                aria-label="Search vehicles"
                            />
                            <select
                                name="category_id"
                                defaultValue={filters.category_id}
                                aria-label="Filter by category"
                                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                            >
                                <option value="">All categories</option>
                                {categories.map((category) => (
                                    <option key={category.id} value={category.id}>
                                        {category.name}
                                    </option>
                                ))}
                            </select>
                            <select
                                name="status"
                                defaultValue={filters.status}
                                aria-label="Filter by status"
                                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                            >
                                <option value="">All statuses</option>
                                <option value="available">Available</option>
                                <option value="maintenance">Maintenance</option>
                                <option value="retired">Retired</option>
                            </select>
                            <Button type="submit" variant="secondary">
                                Search
                            </Button>
                        </Form>
                    </CardContent>
                </Card>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {vehicles.data.map((vehicle) => (
                        <Card key={vehicle.id} className="overflow-hidden">
                            <Link href={vehicleShow(vehicle.id)} className="block">
                                {vehicle.photos[0] ? (
                                    <img
                                        src={vehicle.photos[0].url}
                                        alt={vehicle.photos[0].alt_text ?? vehicle.name}
                                        className="h-48 w-full object-cover"
                                    />
                                ) : (
                                    <div className="flex h-48 items-center justify-center bg-muted text-sm text-muted-foreground">
                                        No photo
                                    </div>
                                )}
                                <CardContent className="flex flex-col gap-2 p-5">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <h2 className="font-semibold">
                                                {vehicle.name}
                                            </h2>
                                            <p className="text-sm text-muted-foreground">
                                                {vehicle.make} {vehicle.model} ·{' '}
                                                {vehicle.plate_number}
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-muted px-2 py-1 text-xs capitalize">
                                            {vehicle.status}
                                        </span>
                                    </div>
                                    <div className="flex justify-between text-sm">
                                        <span>{vehicle.category.name}</span>
                                        <span>PHP {vehicle.daily_rate} / day</span>
                                    </div>
                                </CardContent>
                            </Link>
                            {canManageVehicles && (
                                <div className="flex justify-end border-t p-4">
                                    <Link href={editVehicle(vehicle.id)}>
                                        <Button variant="outline" size="sm">
                                            Edit
                                        </Button>
                                    </Link>
                                </div>
                            )}
                        </Card>
                    ))}
                </div>

                {vehicles.data.length === 0 && (
                    <p className="py-10 text-center text-sm text-muted-foreground">
                        No vehicles match these filters.
                    </p>
                )}

                <nav
                    className="flex flex-wrap items-center justify-between gap-3"
                    aria-label="Vehicle pages"
                >
                    <p className="text-sm text-muted-foreground">
                        Showing {vehicles.from ?? 0}–{vehicles.to ?? 0} of{' '}
                        {vehicles.total}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {vehicles.links.map((link, index) =>
                            link.url ? (
                                <Link
                                    key={`${link.label}-${index}`}
                                    href={link.url}
                                    className={`rounded-md border px-3 py-1.5 text-sm ${link.active ? 'bg-primary text-primary-foreground' : 'bg-background'}`}
                                >
                                    {link.label.replace(/&laquo;|&raquo;/g, '')}
                                </Link>
                            ) : null,
                        )}
                    </div>
                </nav>
            </main>
        </>
    );
}
