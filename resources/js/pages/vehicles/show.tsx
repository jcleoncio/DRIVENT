import { Form, Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    CalendarCheck2,
    CalendarX2,
    CarFront,
    Cog,
    Gauge,
    Palette,
    ShieldCheck,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { store as storeReservation } from '@/actions/App/Http/Controllers/Customer/ReservationController';
import InputError from '@/components/input-error';
import PublicCatalogHeader from '@/components/public-catalog-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Carousel,
    CarouselContent,
    CarouselDots,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
} from '@/components/ui/carousel';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { validateSelectedFiles } from '@/lib/file-validation';
import { login } from '@/routes';
import { index as vehiclesIndex } from '@/routes/vehicles';
import type { CatalogFilters, PublicVehicle } from '@/types/catalog';

const peso = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

type BookedRange = {
    start_at: string;
    end_at: string;
};

function formatRangeDate(value: string): string {
    return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    }).format(new Date(value.replace(' ', 'T')));
}

function currentLocalDateTime(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export default function VehicleShow({
    vehicle,
    bookedRanges = [],
    filters,
    availability,
    isAuthenticated,
    canBook,
    profile,
}: {
    vehicle: PublicVehicle;
    bookedRanges?: BookedRange[];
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
    const [bookingOpen, setBookingOpen] = useState(false);
    const [selectedPickup, setSelectedPickup] = useState(filters.pickup_at);
    const [selectedReturn, setSelectedReturn] = useState(filters.return_at);
    const minDateTime = currentLocalDateTime();

    const hasDateConflict = (() => {
        if (!selectedPickup || !selectedReturn) {
            return false;
        }
        const start = new Date(selectedPickup).getTime();
        const end = new Date(selectedReturn).getTime();
        if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
            return false;
        }

        return bookedRanges.some((range) => {
            const blockStart = new Date(range.start_at.replace(' ', 'T')).getTime();
            const blockEnd = new Date(range.end_at.replace(' ', 'T')).getTime();

            return start < blockEnd && end > blockStart;
        });
    })();

    return (
        <>
            <Head title={vehicle.name} />
            <PublicCatalogHeader
                isAuthenticated={isAuthenticated}
                hideWhenAuthenticated
            />

            <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
                <Link
                    href={vehiclesIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                >
                    <ArrowLeft className="size-3.5" />
                    Browse cars
                </Link>

                <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">
                            {vehicle.category.name}
                        </Badge>
                        <Badge variant="outline">{vehicle.year}</Badge>
                    </div>
                    <h1 className="text-3xl font-semibold tracking-tight">
                        {vehicle.name}
                    </h1>
                    <p className="text-muted-foreground">
                        {vehicle.make} {vehicle.model}
                    </p>
                </div>

                {vehicle.photos.length >= 3 ? (
                    <Carousel className="w-full">
                        <CarouselContent>
                            {vehicle.photos.map((photo) => (
                                <CarouselItem key={photo.id}>
                                    <img
                                        src={photo.url}
                                        alt={photo.alt_text ?? vehicle.name}
                                        className="h-72 w-full rounded-xl border object-cover sm:h-96"
                                    />
                                </CarouselItem>
                            ))}
                        </CarouselContent>
                        <CarouselPrevious />
                        <CarouselNext />
                        <CarouselDots />
                    </Carousel>
                ) : vehicle.photos.length > 0 ? (
                    <div
                        className={`grid gap-3 ${
                            vehicle.photos.length === 2
                                ? 'sm:grid-cols-2'
                                : 'grid-cols-1'
                        }`}
                    >
                        {vehicle.photos.map((photo) => (
                            <img
                                key={photo.id}
                                src={photo.url}
                                alt={photo.alt_text ?? vehicle.name}
                                className="h-72 w-full rounded-xl border object-cover sm:h-96"
                            />
                        ))}
                    </div>
                ) : (
                    <div
                        role="img"
                        aria-label={`No photo available for ${vehicle.name}`}
                        className="flex h-72 flex-col items-center justify-center gap-2 rounded-xl border bg-muted text-muted-foreground"
                    >
                        <CarFront className="size-8" />
                        <span className="text-sm">Photo coming soon</span>
                    </div>
                )}

                <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Vehicle Specifications
                            </CardTitle>
                            <CardDescription>
                                Key details for your self-drive trip.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <dl className="grid gap-4 sm:grid-cols-2">
                                <div className="flex items-center gap-3 rounded-lg border p-3.5">
                                    <CalendarCheck2 className="size-4 text-muted-foreground" />
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Model Year
                                        </dt>
                                        <dd className="font-medium">
                                            {vehicle.year}
                                        </dd>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 rounded-lg border p-3.5">
                                    <Palette className="size-4 text-muted-foreground" />
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Color
                                        </dt>
                                        <dd className="font-medium capitalize">
                                            {vehicle.color ?? 'Not specified'}
                                        </dd>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 rounded-lg border p-3.5">
                                    <Users className="size-4 text-muted-foreground" />
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Seating Capacity
                                        </dt>
                                        <dd className="font-medium">
                                            {vehicle.seats} seats
                                        </dd>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 rounded-lg border p-3.5">
                                    <Cog className="size-4 text-muted-foreground" />
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Transmission
                                        </dt>
                                        <dd className="font-medium capitalize">
                                            {vehicle.transmission}
                                        </dd>
                                    </div>
                                </div>
                                {vehicle.current_mileage !== undefined && (
                                    <div className="flex items-center gap-3 rounded-lg border p-3.5 sm:col-span-2">
                                        <Gauge className="size-4 text-muted-foreground" />
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Current Mileage
                                            </dt>
                                            <dd className="font-medium tabular-nums">
                                                {vehicle.current_mileage.toLocaleString()}{' '}
                                                km
                                            </dd>
                                        </div>
                                    </div>
                                )}
                            </dl>

                            {bookedRanges.length > 0 && (
                                <div className="mt-5 rounded-xl border bg-muted/30 p-4">
                                    <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold">
                                        <CalendarX2 className="size-4 text-muted-foreground" />
                                        <span>Reserved &amp; Unavailable Windows</span>
                                    </div>
                                    <p className="mb-3 text-xs text-muted-foreground">
                                        These dates are already reserved (including turnaround buffer). Please choose dates outside these windows.
                                    </p>
                                    <ul className="grid gap-2 text-xs">
                                        {bookedRanges.map((range, index) => (
                                            <li
                                                key={`${range.start_at}-${index}`}
                                                className="flex items-center justify-between rounded-md border bg-background px-3 py-2 tabular-nums"
                                            >
                                                <span className="font-medium">
                                                    {formatRangeDate(range.start_at)}
                                                </span>
                                                <span className="text-muted-foreground">
                                                    to
                                                </span>
                                                <span className="font-medium">
                                                    {formatRangeDate(range.end_at)}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="h-fit lg:sticky lg:top-20">
                        <CardHeader>
                            <CardDescription>Daily rate</CardDescription>
                            <CardTitle className="text-3xl font-semibold tabular-nums">
                                {peso.format(Number(vehicle.daily_rate))}
                                <span className="text-sm font-normal text-muted-foreground">
                                    {' '}
                                    / 24h
                                </span>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-4">
                            <div className="flex items-center justify-between border-y py-3 text-sm">
                                <span className="text-muted-foreground">
                                    Security deposit
                                </span>
                                <span className="font-medium tabular-nums">
                                    {peso.format(
                                        Number(vehicle.security_deposit),
                                    )}
                                </span>
                            </div>

                            {availability === false && (
                                <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                                    This vehicle is unavailable for your
                                    selected dates.
                                </p>
                            )}

                            {availability === false ? (
                                <Button disabled className="w-full">
                                    Unavailable for these dates
                                </Button>
                            ) : canBook ? (
                                <Button
                                    className="w-full"
                                    onClick={() => setBookingOpen(true)}
                                >
                                    Request this car
                                </Button>
                            ) : !isAuthenticated ? (
                                <Button asChild className="w-full">
                                    <Link href={login()}>
                                        Sign in to book
                                    </Link>
                                </Button>
                            ) : (
                                <p className="text-xs text-muted-foreground">
                                    Booking is available to customer accounts.
                                </p>
                            )}

                            <div className="flex items-start gap-2 text-xs text-muted-foreground">
                                <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
                                <span>
                                    {filters.pickup_at && filters.return_at
                                        ? 'Availability checked for your selected pickup and return.'
                                        : 'Valid driver’s license and secondary ID required upon booking.'}
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </main>

            {/* Request Reservation Modal */}
            <Dialog open={bookingOpen} onOpenChange={setBookingOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>Request {vehicle.name}</DialogTitle>
                        <DialogDescription>
                            Enter your trip schedule and upload your
                            driver&apos;s license and second ID for staff
                            verification.
                        </DialogDescription>
                    </DialogHeader>

                    <Form
                        {...storeReservation.form(vehicle.id)}
                        onSuccess={() => {
                            setBookingOpen(false);
                            toast.success('Reservation request submitted.');
                        }}
                        className="grid gap-4 py-2"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="pickup_at">
                                            Pickup date &amp; time
                                        </Label>
                                        <Input
                                            id="pickup_at"
                                            name="pickup_at"
                                            type="datetime-local"
                                            min={minDateTime}
                                            required
                                            value={selectedPickup}
                                            onChange={(e) => {
                                                const nextPickup =
                                                    e.target.value;
                                                setSelectedPickup(nextPickup);
                                                if (
                                                    selectedReturn &&
                                                    nextPickup &&
                                                    selectedReturn <= nextPickup
                                                ) {
                                                    setSelectedReturn('');
                                                }
                                            }}
                                            aria-invalid={Boolean(
                                                errors.pickup_at,
                                            )}
                                        />
                                        <InputError
                                            message={errors.pickup_at}
                                        />
                                    </div>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="return_at">
                                            Return date &amp; time
                                        </Label>
                                        <Input
                                            id="return_at"
                                            name="return_at"
                                            type="datetime-local"
                                            min={selectedPickup || minDateTime}
                                            required
                                            value={selectedReturn}
                                            onChange={(e) =>
                                                setSelectedReturn(
                                                    e.target.value,
                                                )
                                            }
                                            aria-invalid={Boolean(
                                                errors.return_at,
                                            )}
                                        />
                                        <InputError
                                            message={errors.return_at}
                                        />
                                    </div>
                                </div>

                                {hasDateConflict && (
                                    <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                                        <span>
                                            Your selected dates overlap an
                                            existing reserved window for this
                                            vehicle. Please pick different dates.
                                        </span>
                                    </div>
                                )}

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-1.5">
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
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="date_of_birth">
                                            Date of birth
                                        </Label>
                                        <Input
                                            id="date_of_birth"
                                            name="date_of_birth"
                                            type="date"
                                            required
                                            defaultValue={
                                                profile?.date_of_birth ?? ''
                                            }
                                            autoComplete="bday"
                                        />
                                        <InputError
                                            message={errors.date_of_birth}
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="address">Address</Label>
                                    <Textarea
                                        id="address"
                                        name="address"
                                        rows={2}
                                        required
                                        defaultValue={profile?.address ?? ''}
                                        autoComplete="street-address"
                                    />
                                    <InputError message={errors.address} />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="license_expires_at">
                                        Driver&apos;s license expiry
                                    </Label>
                                    <Input
                                        id="license_expires_at"
                                        name="license_expires_at"
                                        type="date"
                                        required
                                    />
                                    <InputError
                                        message={errors.license_expires_at}
                                    />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="drivers_license">
                                            Driver&apos;s license (JPG, PNG, PDF)
                                        </Label>
                                        <Input
                                            id="drivers_license"
                                            name="drivers_license"
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.pdf"
                                            required
                                            onChange={(event) =>
                                                validateSelectedFiles(event, 5)
                                            }
                                        />
                                        <InputError
                                            message={errors.drivers_license}
                                        />
                                    </div>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="secondary_id">
                                            Second ID (JPG, PNG, PDF)
                                        </Label>
                                        <Input
                                            id="secondary_id"
                                            name="secondary_id"
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.pdf"
                                            required
                                            onChange={(event) =>
                                                validateSelectedFiles(event, 5)
                                            }
                                        />
                                        <InputError
                                            message={errors.secondary_id}
                                        />
                                    </div>
                                </div>

                                <InputError message={errors.vehicle} />

                                <DialogFooter className="pt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setBookingOpen(false)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={processing || hasDateConflict}
                                    >
                                        {processing && <Spinner />}
                                        Submit reservation request
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>
        </>
    );
}
