import { Form, Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import InputError from '@/components/input-error';
import PublicCatalogHeader from '@/components/public-catalog-header';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { CatalogFilters, PublicVehicle } from '@/types/catalog';
import { store as storeReservation } from '@/actions/App/Http/Controllers/Customer/ReservationController';
import { login } from '@/routes';
import { index as vehiclesIndex } from '@/routes/vehicles';

export default function VehicleShow({
    vehicle,
    filters,
    availability,
    isAuthenticated,
    canBook,
    profile,
}: {
    vehicle: PublicVehicle;
    filters: CatalogFilters;
    availability: boolean | null;
    isAuthenticated: boolean;
    canBook: boolean;
    profile: {
        phone: string | null;
        date_of_birth: string | null;
        address: string | null;
    } | null;
}) {
    return (
        <>
            <Head title={vehicle.name} />
            <PublicCatalogHeader isAuthenticated={isAuthenticated} hideForStaffAndAdmin />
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
                                    <Form
                                        {...storeReservation.form(vehicle.id)}
                                        className="grid gap-4"
                                    >
                                        {({ errors, processing }) => (
                                            <>
                                                <h2 className="text-lg font-semibold">Request this car</h2>
                                        <div className="grid gap-2">
                                            <Label htmlFor="pickup_at">Pickup date and time</Label>
                                            <Input
                                                id="pickup_at"
                                                name="pickup_at"
                                                type="datetime-local"
                                                required
                                                defaultValue={filters.pickup_at}
                                                aria-invalid={Boolean(errors.pickup_at)}
                                            />
                                            <InputError message={errors.pickup_at} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="return_at">Return date and time</Label>
                                            <Input
                                                id="return_at"
                                                name="return_at"
                                                type="datetime-local"
                                                required
                                                defaultValue={filters.return_at}
                                                aria-invalid={Boolean(errors.return_at)}
                                            />
                                            <InputError message={errors.return_at} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="phone">Phone</Label>
                                            <Input
                                                id="phone"
                                                name="phone"
                                                required
                                                defaultValue={profile?.phone ?? ''}
                                                autoComplete="tel"
                                            />
                                            <InputError message={errors.phone} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="date_of_birth">Date of birth</Label>
                                            <Input
                                                id="date_of_birth"
                                                name="date_of_birth"
                                                type="date"
                                                required
                                                defaultValue={profile?.date_of_birth ?? ''}
                                                autoComplete="bday"
                                            />
                                            <InputError message={errors.date_of_birth} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="address">Address</Label>
                                            <Textarea
                                                id="address"
                                                name="address"
                                                required
                                                defaultValue={profile?.address ?? ''}
                                                autoComplete="street-address"
                                            />
                                            <InputError message={errors.address} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="license_expires_at">Driver's license expiry</Label>
                                            <Input
                                                id="license_expires_at"
                                                name="license_expires_at"
                                                type="date"
                                                required
                                            />
                                            <InputError message={errors.license_expires_at} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="drivers_license">Driver's license (JPG, PNG or PDF; max 5 MB)</Label>
                                            <Input
                                                id="drivers_license"
                                                name="drivers_license"
                                                type="file"
                                                accept=".jpg,.jpeg,.png,.pdf"
                                                required
                                            />
                                            <InputError message={errors.drivers_license} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="secondary_id">Second ID (JPG, PNG or PDF; max 5 MB)</Label>
                                            <Input
                                                id="secondary_id"
                                                name="secondary_id"
                                                type="file"
                                                accept=".jpg,.jpeg,.png,.pdf"
                                                required
                                            />
                                            <InputError message={errors.secondary_id} />
                                        </div>
                                        <InputError message={errors.vehicle} />
                                                <Button type="submit" disabled={processing}>
                                                    Submit reservation request
                                                </Button>
                                            </>
                                        )}
                                    </Form>
                                ) : !isAuthenticated ? (
                                    <Link href={login()}>
                                        <Button className="w-full">Book now</Button>
                                    </Link>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        Booking is available to customer accounts.
                                    </p>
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
