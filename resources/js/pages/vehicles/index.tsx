import { Head, Link, router } from '@inertiajs/react';
import { CarFront, RotateCcw, Search } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import PublicCatalogHeader from '@/components/public-catalog-header';
import PublicVehicleCard from '@/components/public-vehicle-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { index as vehicleIndex } from '@/routes/vehicles';
import type { CatalogFilters, PublicVehicle } from '@/types/catalog';

type Category = { id: number; name: string };
type LinkItem = { url: string | null; label: string; active: boolean };
type Paginator<T> = {
    data: T[];
    links: LinkItem[];
    from: number | null;
    to: number | null;
    total: number;
};

function currentLocalDateTime(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export default function VehiclesIndex({
    vehicles,
    categories,
    filters,
    isAuthenticated,
    errors = {},
}: {
    vehicles: Paginator<PublicVehicle>;
    categories: Category[];
    filters: CatalogFilters;
    isAuthenticated: boolean;
    errors?: Record<string, string>;
}) {
    const [search, setSearch] = useState(filters.search);
    const [categoryId, setCategoryId] = useState(
        filters.category_id ? String(filters.category_id) : 'all',
    );
    const [transmission, setTransmission] = useState(
        filters.transmission || 'all',
    );
    const [seats, setSeats] = useState(filters.seats);
    const [minPrice, setMinPrice] = useState(filters.min_price);
    const [maxPrice, setMaxPrice] = useState(filters.max_price);
    const [pickupAt, setPickupAt] = useState(filters.pickup_at);
    const [returnAt, setReturnAt] = useState(filters.return_at);
    const minDateTime = currentLocalDateTime();

    function submitFilters(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        router.get(
            vehicleIndex.url(),
            {
                search: search || undefined,
                category_id: categoryId !== 'all' ? categoryId : undefined,
                transmission:
                    transmission !== 'all' ? transmission : undefined,
                seats: seats || undefined,
                min_price: minPrice || undefined,
                max_price: maxPrice || undefined,
                pickup_at: pickupAt || undefined,
                return_at: returnAt || undefined,
            },
            { preserveState: true, preserveScroll: true },
        );
    }

    function resetFilters() {
        setSearch('');
        setCategoryId('all');
        setTransmission('all');
        setSeats('');
        setMinPrice('');
        setMaxPrice('');
        setPickupAt('');
        setReturnAt('');
        router.get(vehicleIndex.url(), {}, { preserveScroll: true });
    }

    return (
        <>
            <Head title="Browse cars" />
            <PublicCatalogHeader
                isAuthenticated={isAuthenticated}
                hideWhenAuthenticated
            />

            <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
                <PageHeader
                    title="Browse Vehicles"
                    description="Filter by category, transmission, budget, or travel dates to check live availability."
                />

                <Card className="py-5">
                    <CardContent>
                        <form
                            onSubmit={submitFilters}
                            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                        >
                            <div className="grid gap-1.5">
                                <Label htmlFor="search">Search</Label>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                    <Input
                                        id="search"
                                        value={search}
                                        onChange={(e) =>
                                            setSearch(e.target.value)
                                        }
                                        placeholder="Name, make, or model"
                                        className="pl-9"
                                    />
                                </div>
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="category_id">Category</Label>
                                <Select
                                    value={categoryId}
                                    onValueChange={setCategoryId}
                                >
                                    <SelectTrigger
                                        id="category_id"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="All categories" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All categories
                                        </SelectItem>
                                        {categories.map((category) => (
                                            <SelectItem
                                                key={category.id}
                                                value={String(category.id)}
                                            >
                                                {category.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="transmission">
                                    Transmission
                                </Label>
                                <Select
                                    value={transmission}
                                    onValueChange={setTransmission}
                                >
                                    <SelectTrigger
                                        id="transmission"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Any transmission" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Any transmission
                                        </SelectItem>
                                        <SelectItem value="automatic">
                                            Automatic
                                        </SelectItem>
                                        <SelectItem value="manual">
                                            Manual
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="seats">Min. seats</Label>
                                <Input
                                    id="seats"
                                    type="number"
                                    min="1"
                                    max="255"
                                    value={seats}
                                    onChange={(e) => setSeats(e.target.value)}
                                    placeholder="Any"
                                />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="min_price">
                                    Min PHP / day
                                </Label>
                                <Input
                                    id="min_price"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={minPrice}
                                    onChange={(e) =>
                                        setMinPrice(e.target.value)
                                    }
                                />
                                {errors.min_price && (
                                    <p className="text-xs text-destructive">
                                        {errors.min_price}
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="max_price">
                                    Max PHP / day
                                </Label>
                                <Input
                                    id="max_price"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={maxPrice}
                                    onChange={(e) =>
                                        setMaxPrice(e.target.value)
                                    }
                                />
                                {errors.max_price && (
                                    <p className="text-xs text-destructive">
                                        {errors.max_price}
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="pickup_at">Pickup</Label>
                                <Input
                                    id="pickup_at"
                                    type="datetime-local"
                                    min={minDateTime}
                                    value={pickupAt}
                                    onChange={(e) => {
                                        const nextPickup = e.target.value;
                                        setPickupAt(nextPickup);
                                        if (returnAt && nextPickup && returnAt <= nextPickup) {
                                            setReturnAt('');
                                        }
                                    }}
                                    aria-invalid={Boolean(errors.pickup_at)}
                                />
                                {errors.pickup_at && (
                                    <p className="text-xs text-destructive">
                                        {errors.pickup_at}
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="return_at">Return</Label>
                                <Input
                                    id="return_at"
                                    type="datetime-local"
                                    min={pickupAt || minDateTime}
                                    value={returnAt}
                                    onChange={(e) =>
                                        setReturnAt(e.target.value)
                                    }
                                    aria-invalid={Boolean(errors.return_at)}
                                />
                                {errors.return_at && (
                                    <p className="text-xs text-destructive">
                                        {errors.return_at}
                                    </p>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2 lg:col-span-4">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={resetFilters}
                                >
                                    <RotateCcw className="mr-1.5 size-3.5" />
                                    Reset filters
                                </Button>
                                <Button type="submit">Search cars</Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                <section className="flex flex-col gap-5">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-semibold">
                                Available Vehicles
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Showing {vehicles.from ?? 0}–{vehicles.to ?? 0}{' '}
                                of {vehicles.total}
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
                        <EmptyState
                            icon={CarFront}
                            title="No vehicles match these filters"
                            description="Try adjusting your dates, category, or price range."
                            action={
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={resetFilters}
                                >
                                    Clear filters
                                </Button>
                            }
                        />
                    )}

                    {vehicles.links.length > 3 && (
                        <nav
                            className="flex flex-wrap gap-1.5"
                            aria-label="Vehicle pages"
                        >
                            {vehicles.links.map((link, index) =>
                                link.url ? (
                                    <Button
                                        key={`${link.label}-${index}`}
                                        asChild
                                        size="sm"
                                        variant={
                                            link.active ? 'default' : 'outline'
                                        }
                                    >
                                        <Link
                                            href={link.url}
                                            preserveScroll
                                            dangerouslySetInnerHTML={{
                                                __html: link.label,
                                            }}
                                        />
                                    </Button>
                                ) : null,
                            )}
                        </nav>
                    )}
                </section>
            </main>
        </>
    );
}
