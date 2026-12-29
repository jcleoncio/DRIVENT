import { Form, Head, Link } from '@inertiajs/react';
import {
    destroyPhoto,
    store,
    update,
    updatePhotoOrder,
} from '@/actions/App/Http/Controllers/VehicleController';
import { index as vehiclesIndex } from '@/routes/admin/vehicles';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useState, type ChangeEvent } from 'react';

type Category = {
    id: number;
    name: string;
    default_daily_rate: string;
    default_security_deposit: string;
};
type Photo = {
    id: number;
    url: string;
    alt_text: string | null;
    sort_order: number;
};
type Vehicle = {
    id: number;
    category_id: number;
    name: string;
    plate_number: string;
    vin: string | null;
    make: string;
    model: string;
    year: number;
    color: string | null;
    seats: number;
    transmission: string;
    current_mileage: number;
    status: string;
    daily_rate: string;
    security_deposit: string;
    photos: Photo[];
};

const statuses = ['available', 'maintenance', 'retired'];

export default function VehicleForm({
    vehicle,
    categories,
}: {
    vehicle: Vehicle | null;
    categories: Category[];
}) {
    const form = vehicle ? update.form(vehicle.id) : store.form();
    const [dailyRate, setDailyRate] = useState(vehicle?.daily_rate ?? '');
    const [securityDeposit, setSecurityDeposit] = useState(
        vehicle?.security_deposit ?? '',
    );

    return (
        <>
            <Head title={vehicle ? 'Edit vehicle' : 'Add vehicle'} />
            <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
                <Card>
                    <CardHeader>
                        <CardTitle>
                            {vehicle ? 'Edit vehicle' : 'Add vehicle'}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Form
                            {...form}
                            disableWhileProcessing
                            className="grid gap-5 md:grid-cols-2"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="name">Vehicle name</Label>
                                        <Input
                                            id="name"
                                            name="name"
                                            required
                                            defaultValue={vehicle?.name ?? ''}
                                        />
                                        <InputError message={errors.name} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="category_id">
                                            Category
                                        </Label>
                                        <select
                                            id="category_id"
                                            name="category_id"
                                            required
                                            defaultValue={
                                                vehicle?.category_id ?? ''
                                            }
                                            onChange={(event) => {
                                                if (vehicle) {
                                                    return;
                                                }

                                                const selectedCategory =
                                                    categories.find(
                                                        (category) =>
                                                            category.id ===
                                                            Number(
                                                                event.currentTarget
                                                                    .value,
                                                            ),
                                                    );

                                                setDailyRate(
                                                    selectedCategory?.default_daily_rate ??
                                                        '',
                                                );
                                                setSecurityDeposit(
                                                    selectedCategory?.default_security_deposit ??
                                                        '',
                                                );
                                            }}
                                            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                        >
                                            <option value="" disabled>
                                                Select category
                                            </option>
                                            {categories.map((category) => (
                                                <option
                                                    key={category.id}
                                                    value={category.id}
                                                >
                                                    {category.name}
                                                </option>
                                            ))}
                                        </select>
                                        <InputError
                                            message={errors.category_id}
                                        />
                                    </div>
                                    <Field
                                        id="make"
                                        label="Make"
                                        value={vehicle?.make}
                                        error={errors.make}
                                    />
                                    <Field
                                        id="model"
                                        label="Model"
                                        value={vehicle?.model}
                                        error={errors.model}
                                    />
                                    <Field
                                        id="year"
                                        label="Year"
                                        value={vehicle?.year}
                                        type="number"
                                        error={errors.year}
                                    />
                                    <Field
                                        id="color"
                                        label="Color"
                                        value={vehicle?.color ?? ''}
                                        required={false}
                                        error={errors.color}
                                    />
                                    <Field
                                        id="plate_number"
                                        label="Plate number"
                                        value={vehicle?.plate_number}
                                        error={errors.plate_number}
                                    />
                                    <Field
                                        id="vin"
                                        label="VIN"
                                        value={vehicle?.vin ?? ''}
                                        required={false}
                                        error={errors.vin}
                                    />
                                    <Field
                                        id="seats"
                                        label="Seats"
                                        value={vehicle?.seats}
                                        type="number"
                                        error={errors.seats}
                                    />
                                    <Field
                                        id="current_mileage"
                                        label="Current mileage"
                                        value={vehicle?.current_mileage}
                                        type="number"
                                        error={errors.current_mileage}
                                    />
                                    <Field
                                        id="daily_rate"
                                        label="Daily rate (PHP)"
                                        value={dailyRate}
                                        onChange={(event) =>
                                            setDailyRate(event.target.value)
                                        }
                                        type="number"
                                        error={errors.daily_rate}
                                    />
                                    <Field
                                        id="security_deposit"
                                        label="Security deposit (PHP)"
                                        value={securityDeposit}
                                        onChange={(event) =>
                                            setSecurityDeposit(
                                                event.target.value,
                                            )
                                        }
                                        type="number"
                                        error={errors.security_deposit}
                                    />
                                    <div className="grid gap-2">
                                        <Label htmlFor="transmission">
                                            Transmission
                                        </Label>
                                        <select
                                            id="transmission"
                                            name="transmission"
                                            required
                                            defaultValue={
                                                vehicle?.transmission ??
                                                'automatic'
                                            }
                                            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                        >
                                            <option value="automatic">
                                                Automatic
                                            </option>
                                            <option value="manual">Manual</option>
                                        </select>
                                        <InputError
                                            message={errors.transmission}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="status">Status</Label>
                                        <select
                                            id="status"
                                            name="status"
                                            required
                                            defaultValue={
                                                vehicle?.status ?? 'available'
                                            }
                                            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                        >
                                            {statuses.map((status) => (
                                                <option
                                                    key={status}
                                                    value={status}
                                                >
                                                    {status}
                                                </option>
                                            ))}
                                        </select>
                                        <InputError message={errors.status} />
                                    </div>
                                    <div className="grid gap-2 md:col-span-2">
                                        <Label htmlFor="photos">
                                            Add photos (image files, up to 2 MB each)
                                        </Label>
                                        <Input
                                            id="photos"
                                            name="photos[]"
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            multiple
                                        />
                                        <InputError
                                            message={
                                                errors.photos ??
                                                errors['photos.0']
                                            }
                                        />
                                    </div>
                                    <div className="flex gap-3 md:col-span-2">
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                        >
                                            {vehicle
                                                ? 'Save changes'
                                                : 'Create vehicle'}
                                        </Button>
                                        <Link href={vehiclesIndex()}>
                                            <Button
                                                type="button"
                                                variant="outline"
                                            >
                                                Cancel
                                            </Button>
                                        </Link>
                                    </div>
                                </>
                            )}
                        </Form>
                    </CardContent>
                </Card>

                {vehicle && vehicle.photos.length > 0 && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Vehicle photos</CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            {vehicle.photos.map((photo) => (
                                <div
                                    key={photo.id}
                                    className="flex flex-col gap-3 rounded-lg border p-3"
                                >
                                    <img
                                        src={photo.url}
                                        alt={photo.alt_text ?? vehicle.name}
                                        className="h-48 w-full rounded-md object-cover"
                                    />
                                    <Form
                                        {...updatePhotoOrder.form({
                                            vehicle: vehicle.id,
                                            photo: photo.id,
                                        })}
                                        className="flex items-end gap-2"
                                    >
                                        <div className="grid flex-1 gap-2">
                                            <Label
                                                htmlFor={`sort-${photo.id}`}
                                            >
                                                Display order
                                            </Label>
                                            <Input
                                                id={`sort-${photo.id}`}
                                                name="sort_order"
                                                type="number"
                                                min="0"
                                                defaultValue={photo.sort_order}
                                            />
                                        </div>
                                        <Button
                                            size="sm"
                                            type="submit"
                                            variant="outline"
                                        >
                                            Save order
                                        </Button>
                                    </Form>
                                    <Form
                                        {...destroyPhoto.form({
                                            vehicle: vehicle.id,
                                            photo: photo.id,
                                        })}
                                    >
                                        <Button
                                            type="submit"
                                            size="sm"
                                            variant="destructive"
                                        >
                                            Delete photo
                                        </Button>
                                    </Form>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                )}
            </main>
        </>
    );
}

function Field({
    id,
    label,
    value,
    onChange,
    type = 'text',
    required = true,
    error,
}: {
    id: string;
    label: string;
    value?: string | number | null;
    onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
    type?: string;
    required?: boolean;
    error?: string;
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Input
                id={id}
                name={id}
                type={type}
                required={required}
                {...(onChange
                    ? { value: value ?? '', onChange }
                    : { defaultValue: value ?? '' })}
                min={type === 'number' ? '0' : undefined}
                step={
                    id === 'daily_rate' || id === 'security_deposit'
                        ? '0.01'
                        : undefined
                }
            />
            <InputError message={error} />
        </div>
    );
}
