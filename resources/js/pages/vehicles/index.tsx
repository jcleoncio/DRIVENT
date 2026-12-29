import { Form, Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import PublicCatalogHeader from '@/components/public-catalog-header';
import PublicVehicleCard from '@/components/public-vehicle-card';
import { Input } from '@/components/ui/input';
import type { CatalogFilters, PublicVehicle } from '@/types/catalog';
import { index as vehicleIndex } from '@/routes/vehicles';

type Category = { id: number; name: string };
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
    isAuthenticated,
}: {
    vehicles: Paginator<PublicVehicle>;
    categories: Category[];
    filters: CatalogFilters;
    isAuthenticated: boolean;
}) {
    return (
        <>
            <Head title="Browse cars" />
            <PublicCatalogHeader isAuthenticated={isAuthenticated} hideForStaffAndAdmin />
            <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
                <header className="flex flex-col gap-2">
                    <p className="text-sm font-medium text-primary">Find your next ride</p>
                    <h1 className="text-3xl font-semibold tracking-tight">Browse our cars</h1>
                    <p className="max-w-2xl text-muted-foreground">
                        Choose a vehicle and search your travel dates to check availability.
                    </p>
                </header>

                <Form
                    action={vehicleIndex.url()}
                    method="get"
                    className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2 lg:grid-cols-4"
                >
                    {({ errors }) => (
                        <>
                            <div className="grid gap-2">
                                <label htmlFor="search" className="text-sm font-medium">Search</label>
                                <Input
                                    id="search"
                                    name="search"
                                    defaultValue={filters.search}
                                    placeholder="Name, make or model"
                                />
                            </div>
                            <div className="grid gap-2">
                                <label htmlFor="category_id" className="text-sm font-medium">Category</label>
                                <select
                                    id="category_id"
                                    name="category_id"
                                    defaultValue={filters.category_id}
                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="">All categories</option>
                                    {categories.map((category) => (
                                        <option key={category.id} value={category.id}>
                                            {category.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid gap-2">
                                <label htmlFor="transmission" className="text-sm font-medium">Transmission</label>
                                <select
                                    id="transmission"
                                    name="transmission"
                                    defaultValue={filters.transmission}
                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="">Any transmission</option>
                                    <option value="automatic">Automatic</option>
                                    <option value="manual">Manual</option>
                                </select>
                            </div>
                            <div className="grid gap-2">
                                <label htmlFor="seats" className="text-sm font-medium">Seats</label>
                                <Input
                                    id="seats"
                                    name="seats"
                                    type="number"
                                    min="1"
                                    max="255"
                                    defaultValue={filters.seats}
                                    placeholder="Any"
                                />
                            </div>
                            <div className="grid gap-2">
                                <label htmlFor="min_price" className="text-sm font-medium">Minimum PHP / day</label>
                                <Input
                                    id="min_price"
                                    name="min_price"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    defaultValue={filters.min_price}
                                />
                                {errors.min_price && <p className="text-sm text-destructive">{errors.min_price}</p>}
                            </div>
                            <div className="grid gap-2">
                                <label htmlFor="max_price" className="text-sm font-medium">Maximum PHP / day</label>
                                <Input
                                    id="max_price"
                                    name="max_price"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    defaultValue={filters.max_price}
                                />
                                {errors.max_price && <p className="text-sm text-destructive">{errors.max_price}</p>}
                            </div>
                            <div className="grid gap-2">
                                <label htmlFor="pickup_at" className="text-sm font-medium">Pickup</label>
                                <Input
                                    id="pickup_at"
                                    name="pickup_at"
                                    type="datetime-local"
                                    defaultValue={filters.pickup_at}
                                    aria-invalid={Boolean(errors.pickup_at)}
                                />
                                {errors.pickup_at && <p className="text-sm text-destructive">{errors.pickup_at}</p>}
                            </div>
                            <div className="grid gap-2">
                                <label htmlFor="return_at" className="text-sm font-medium">Return</label>
                                <Input
                                    id="return_at"
                                    name="return_at"
                                    type="datetime-local"
                                    defaultValue={filters.return_at}
                                    aria-invalid={Boolean(errors.return_at)}
                                />
                                {errors.return_at && <p className="text-sm text-destructive">{errors.return_at}</p>}
                            </div>
                            <div className="flex items-end sm:col-span-2 lg:col-span-4">
                                <Button type="submit">Search cars</Button>
                            </div>
                        </>
                    )}
                </Form>

                <section className="flex flex-col gap-5">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-semibold">Available vehicles</h2>
                            <p className="text-sm text-muted-foreground">
                                Showing {vehicles.from ?? 0}–{vehicles.to ?? 0} of {vehicles.total}
                            </p>
                        </div>
                    </div>
                    {vehicles.data.length > 0 ? (
                        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                            {vehicles.data.map((vehicle) => (
                                <PublicVehicleCard
                                    key={vehicle.id}
                                    vehicle={vehicle}
                                    filters={filters}
                                />
                            ))}
                        </div>
                    ) : (
                        <p className="rounded-xl border p-10 text-center text-muted-foreground">
                            No cars match these filters.
                        </p>
                    )}
                    <nav className="flex flex-wrap gap-2" aria-label="Vehicle pages">
                        {vehicles.links.map((link, index) =>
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
                </section>
            </main>
        </>
    );
}
