import { Form, Head, Link, router, useForm } from '@inertiajs/react';
import {
    CarFront,
    GripVertical,
    Pencil,
    Plus,
    Search,
    Trash2,
    Upload,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { validateSelectedFiles } from '@/lib/file-validation';
import {
    destroy as destroyVehicle,
    index as vehiclesIndex,
    store as storeVehicle,
    update as updateVehicle,
} from '@/routes/admin/vehicles';
import {
    destroy as destroyVehiclePhoto,
    reorder as reorderVehiclePhotos,
} from '@/routes/admin/vehicles/photos';

type Category = {
    id: number;
    name: string;
    default_daily_rate: string;
    default_security_deposit: string;
};

type VehiclePhoto = {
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
    transmission: 'automatic' | 'manual';
    current_mileage: number;
    status: 'available' | 'maintenance' | 'retired';
    daily_rate: string;
    security_deposit: string;
    category: { id: number; name: string };
    photos: VehiclePhoto[];
};

type LinkItem = { url: string | null; label: string; active: boolean };
type Paginator<T> = {
    data: T[];
    links: LinkItem[];
    from: number | null;
    to: number | null;
    total: number;
};

type VehicleFormData = {
    _modal: boolean;
    category_id: string;
    name: string;
    plate_number: string;
    vin: string;
    make: string;
    model: string;
    year: string;
    color: string;
    seats: string;
    transmission: 'automatic' | 'manual';
    current_mileage: string;
    status: 'available' | 'maintenance' | 'retired';
    daily_rate: string;
    security_deposit: string;
    photos: File[];
};

function emptyVehicleForm(categories: Category[]): VehicleFormData {
    const first = categories[0];

    return {
        _modal: true,
        category_id: first ? String(first.id) : '',
        name: '',
        plate_number: '',
        vin: '',
        make: '',
        model: '',
        year: String(new Date().getFullYear()),
        color: '',
        seats: '5',
        transmission: 'automatic',
        current_mileage: '0',
        status: 'available',
        daily_rate: first?.default_daily_rate ?? '0.00',
        security_deposit: first?.default_security_deposit ?? '0.00',
        photos: [],
    };
}

function vehicleToFormData(vehicle: Vehicle): VehicleFormData {
    return {
        _modal: true,
        category_id: String(vehicle.category_id),
        name: vehicle.name,
        plate_number: vehicle.plate_number,
        vin: vehicle.vin ?? '',
        make: vehicle.make,
        model: vehicle.model,
        year: String(vehicle.year),
        color: vehicle.color ?? '',
        seats: String(vehicle.seats),
        transmission: vehicle.transmission,
        current_mileage: String(vehicle.current_mileage),
        status: vehicle.status,
        daily_rate: vehicle.daily_rate,
        security_deposit: vehicle.security_deposit,
        photos: [],
    };
}

const peso = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

export default function VehicleManagementIndex({
    vehicles,
    categories,
    filters,
}: {
    vehicles: Paginator<Vehicle>;
    categories: Category[];
    filters: { search: string; category_id: number | ''; status: string };
}) {
    const [formOpen, setFormOpen] = useState(false);
    const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
    const [deletingVehicle, setDeletingVehicle] = useState<Vehicle | null>(
        null,
    );
    const [draggedPhotoId, setDraggedPhotoId] = useState<number | null>(null);
    const [searchFilter, setSearchFilter] = useState(filters.search);
    const [categoryFilter, setCategoryFilter] = useState(
        filters.category_id ? String(filters.category_id) : 'all',
    );
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');

    function submitVehicleFilters(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        router.get(
            vehiclesIndex.url(),
            {
                search: searchFilter || undefined,
                category_id:
                    categoryFilter !== 'all' ? categoryFilter : undefined,
                status: statusFilter !== 'all' ? statusFilter : undefined,
            },
            { preserveState: true, preserveScroll: true },
        );
    }

    const form = useForm<VehicleFormData>(emptyVehicleForm(categories));

    function openCreateModal() {
        setEditingVehicle(null);
        form.clearErrors();
        form.setData(emptyVehicleForm(categories));
        setFormOpen(true);
    }

    function openEditModal(vehicle: Vehicle) {
        setEditingVehicle(vehicle);
        form.clearErrors();
        form.setData(vehicleToFormData(vehicle));
        setFormOpen(true);
    }

    function handleCategoryChange(nextCategoryId: string) {
        form.setData('category_id', nextCategoryId);

        if (!editingVehicle) {
            const matched = categories.find(
                (category) => String(category.id) === nextCategoryId,
            );
            if (matched) {
                form.setData((previous) => ({
                    ...previous,
                    category_id: nextCategoryId,
                    daily_rate: matched.default_daily_rate,
                    security_deposit: matched.default_security_deposit,
                }));
            }
        }
    }

    function submitVehicleForm(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (editingVehicle) {
            form.transform((data) => ({
                ...data,
                _method: 'put',
            }));
            form.post(updateVehicle(editingVehicle.id).url, {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    setFormOpen(false);
                    toast.success('Vehicle updated.');
                },
            });

            return;
        }

        form.transform((data) => data);
        form.post(storeVehicle().url, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setFormOpen(false);
                toast.success('Vehicle added to fleet.');
            },
        });
    }

    function confirmDeleteVehicle() {
        if (!deletingVehicle) {
            return;
        }

        router.delete(destroyVehicle(deletingVehicle.id).url, {
            preserveScroll: true,
            onSuccess: () => {
                setDeletingVehicle(null);
                toast.success('Vehicle removed.');
            },
        });
    }

    function handleDropPhoto(vehicleId: number, targetPhotoId: number) {
        if (
            !editingVehicle ||
            draggedPhotoId === null ||
            draggedPhotoId === targetPhotoId
        ) {
            setDraggedPhotoId(null);
            return;
        }

        const currentPhotos = [...editingVehicle.photos];
        const fromIndex = currentPhotos.findIndex(
            (p) => p.id === draggedPhotoId,
        );
        const toIndex = currentPhotos.findIndex((p) => p.id === targetPhotoId);

        if (fromIndex === -1 || toIndex === -1) {
            setDraggedPhotoId(null);
            return;
        }

        const [moved] = currentPhotos.splice(fromIndex, 1);
        currentPhotos.splice(toIndex, 0, moved);

        setEditingVehicle({
            ...editingVehicle,
            photos: currentPhotos,
        });
        setDraggedPhotoId(null);

        router.patch(
            reorderVehiclePhotos(vehicleId).url,
            { photo_ids: currentPhotos.map((p) => p.id) },
            {
                preserveScroll: true,
                onSuccess: () => toast.success('Photo order updated.'),
            },
        );
    }

    function handleDeletePhoto(vehicleId: number, photoId: number) {
        router.delete(
            destroyVehiclePhoto({ vehicle: vehicleId, photo: photoId }).url,
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (editingVehicle && editingVehicle.id === vehicleId) {
                        setEditingVehicle({
                            ...editingVehicle,
                            photos: editingVehicle.photos.filter(
                                (p) => p.id !== photoId,
                            ),
                        });
                    }
                    toast.success('Photo removed.');
                },
            },
        );
    }

    return (
        <>
            <Head title="Fleet vehicles" />

            <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Fleet Vehicles"
                    description="Manage vehicle inventory, specifications, pricing overrides, and photos."
                    actions={
                        <Button size="sm" onClick={openCreateModal}>
                            <Plus className="mr-1.5 size-4" />
                            Add vehicle
                        </Button>
                    }
                />

                <Card className="py-4">
                    <CardContent>
                        <form
                            onSubmit={submitVehicleFilters}
                            className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto]"
                        >
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                <Input
                                    value={searchFilter}
                                    onChange={(event) =>
                                        setSearchFilter(event.target.value)
                                    }
                                    placeholder="Name, make, model, plate or VIN"
                                    aria-label="Search fleet vehicles"
                                    className="pl-9"
                                />
                            </div>
                            <Select
                                value={categoryFilter}
                                onValueChange={setCategoryFilter}
                            >
                                <SelectTrigger
                                    className="w-full"
                                    aria-label="Filter by category"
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
                            <Select
                                value={statusFilter}
                                onValueChange={setStatusFilter}
                            >
                                <SelectTrigger
                                    className="w-full"
                                    aria-label="Filter by status"
                                >
                                    <SelectValue placeholder="All statuses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        All statuses
                                    </SelectItem>
                                    <SelectItem value="available">
                                        Available
                                    </SelectItem>
                                    <SelectItem value="maintenance">
                                        Maintenance
                                    </SelectItem>
                                    <SelectItem value="retired">
                                        Retired
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <Button type="submit" variant="secondary">
                                Filter
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <Card>
                    <CardContent className="pt-6">
                        {vehicles.data.length > 0 ? (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Vehicle</TableHead>
                                        <TableHead>Plate / VIN</TableHead>
                                        <TableHead>Category</TableHead>
                                        <TableHead>Specs</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">
                                            Daily Rate
                                        </TableHead>
                                        <TableHead className="text-right">
                                            Actions
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {vehicles.data.map((vehicle) => (
                                        <TableRow key={vehicle.id}>
                                            <TableCell>
                                                <div className="flex items-center gap-3">
                                                    {vehicle.photos[0] ? (
                                                        <img
                                                            src={
                                                                vehicle
                                                                    .photos[0]
                                                                    .url
                                                            }
                                                            alt={
                                                                vehicle
                                                                    .photos[0]
                                                                    .alt_text ??
                                                                vehicle.name
                                                            }
                                                            className="size-11 rounded-md border object-cover"
                                                        />
                                                    ) : (
                                                        <div className="flex size-11 items-center justify-center rounded-md border bg-muted text-muted-foreground">
                                                            <CarFront className="size-4" />
                                                        </div>
                                                    )}
                                                    <div>
                                                        <div className="font-medium">
                                                            {vehicle.name}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {vehicle.year}{' '}
                                                            {vehicle.make}{' '}
                                                            {vehicle.model}
                                                        </div>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-mono text-xs font-medium">
                                                    {vehicle.plate_number}
                                                </div>
                                                {vehicle.vin && (
                                                    <div className="font-mono text-[11px] text-muted-foreground">
                                                        {vehicle.vin}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {vehicle.category.name}
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground capitalize">
                                                {vehicle.transmission} ·{' '}
                                                {vehicle.seats} seats
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    status={vehicle.status}
                                                />
                                            </TableCell>
                                            <TableCell className="text-right font-medium tabular-nums">
                                                {peso.format(
                                                    Number(vehicle.daily_rate),
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-1.5">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            openEditModal(
                                                                vehicle,
                                                            )
                                                        }
                                                    >
                                                        <Pencil className="mr-1 size-3.5" />
                                                        Edit
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="text-destructive hover:text-destructive"
                                                        onClick={() =>
                                                            setDeletingVehicle(
                                                                vehicle,
                                                            )
                                                        }
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <EmptyState
                                icon={CarFront}
                                title="No vehicles match these filters"
                                description="Add a vehicle to the fleet or clear your current search filters."
                                action={
                                    <Button size="sm" onClick={openCreateModal}>
                                        <Plus className="mr-1.5 size-4" />
                                        Add vehicle
                                    </Button>
                                }
                            />
                        )}
                    </CardContent>
                </Card>

                {vehicles.links.length > 3 && (
                    <nav
                        className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"
                        aria-label="Fleet pagination"
                    >
                        <p>
                            Showing {vehicles.from ?? 0}–{vehicles.to ?? 0} of{' '}
                            {vehicles.total} vehicles
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            {vehicles.links.map((link, index) =>
                                link.url ? (
                                    <Button
                                        key={index}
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
                                ) : (
                                    <Button
                                        key={index}
                                        size="sm"
                                        variant="outline"
                                        disabled
                                        dangerouslySetInnerHTML={{
                                            __html: link.label,
                                        }}
                                    />
                                ),
                            )}
                        </div>
                    </nav>
                )}
            </main>

            {/* Add / Edit Vehicle Modal */}
            <Dialog open={formOpen} onOpenChange={setFormOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>
                            {editingVehicle ? 'Edit vehicle' : 'Add vehicle'}
                        </DialogTitle>
                        <DialogDescription>
                            {editingVehicle
                                ? 'Update vehicle details, rates, status, or manage photos.'
                                : 'Register a new vehicle into the rental fleet.'}
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={submitVehicleForm}
                        className="grid gap-4 py-2"
                    >
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-category">
                                    Category
                                </Label>
                                <select
                                    id="vehicle-category"
                                    value={form.data.category_id}
                                    onChange={(event) =>
                                        handleCategoryChange(event.target.value)
                                    }
                                    required
                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                >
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
                                    message={form.errors.category_id}
                                />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-status">Status</Label>
                                <select
                                    id="vehicle-status"
                                    value={form.data.status}
                                    onChange={(event) =>
                                        form.setData(
                                            'status',
                                            event.target.value as
                                                | 'available'
                                                | 'maintenance'
                                                | 'retired',
                                        )
                                    }
                                    required
                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="available">Available</option>
                                    <option value="maintenance">
                                        Maintenance
                                    </option>
                                    <option value="retired">Retired</option>
                                </select>
                                <InputError message={form.errors.status} />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-name">
                                    Display name
                                </Label>
                                <Input
                                    id="vehicle-name"
                                    value={form.data.name}
                                    onChange={(event) =>
                                        form.setData('name', event.target.value)
                                    }
                                    placeholder="e.g. Toyota Vios 1.3 XLE"
                                    required
                                />
                                <InputError message={form.errors.name} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-plate">
                                    Plate number
                                </Label>
                                <Input
                                    id="vehicle-plate"
                                    value={form.data.plate_number}
                                    onChange={(event) =>
                                        form.setData(
                                            'plate_number',
                                            event.target.value,
                                        )
                                    }
                                    placeholder="ABC 1234"
                                    required
                                />
                                <InputError
                                    message={form.errors.plate_number}
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-make">Make</Label>
                                <Input
                                    id="vehicle-make"
                                    value={form.data.make}
                                    onChange={(event) =>
                                        form.setData('make', event.target.value)
                                    }
                                    required
                                />
                                <InputError message={form.errors.make} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-model">Model</Label>
                                <Input
                                    id="vehicle-model"
                                    value={form.data.model}
                                    onChange={(event) =>
                                        form.setData(
                                            'model',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError message={form.errors.model} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-year">Year</Label>
                                <Input
                                    id="vehicle-year"
                                    type="number"
                                    value={form.data.year}
                                    onChange={(event) =>
                                        form.setData('year', event.target.value)
                                    }
                                    required
                                />
                                <InputError message={form.errors.year} />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-4">
                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-transmission">
                                    Transmission
                                </Label>
                                <select
                                    id="vehicle-transmission"
                                    value={form.data.transmission}
                                    onChange={(event) =>
                                        form.setData(
                                            'transmission',
                                            event.target.value as
                                                | 'automatic'
                                                | 'manual',
                                        )
                                    }
                                    required
                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="automatic">Automatic</option>
                                    <option value="manual">Manual</option>
                                </select>
                                <InputError
                                    message={form.errors.transmission}
                                />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-seats">Seats</Label>
                                <Input
                                    id="vehicle-seats"
                                    type="number"
                                    min={1}
                                    max={99}
                                    value={form.data.seats}
                                    onChange={(event) =>
                                        form.setData(
                                            'seats',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError message={form.errors.seats} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-color">Color</Label>
                                <Input
                                    id="vehicle-color"
                                    value={form.data.color}
                                    onChange={(event) =>
                                        form.setData(
                                            'color',
                                            event.target.value,
                                        )
                                    }
                                />
                                <InputError message={form.errors.color} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-mileage">
                                    Mileage (km)
                                </Label>
                                <Input
                                    id="vehicle-mileage"
                                    type="number"
                                    min={0}
                                    value={form.data.current_mileage}
                                    onChange={(event) =>
                                        form.setData(
                                            'current_mileage',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={form.errors.current_mileage}
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-vin">
                                    VIN (optional)
                                </Label>
                                <Input
                                    id="vehicle-vin"
                                    value={form.data.vin}
                                    onChange={(event) =>
                                        form.setData('vin', event.target.value)
                                    }
                                />
                                <InputError message={form.errors.vin} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-rate">
                                    Daily rate (PHP)
                                </Label>
                                <Input
                                    id="vehicle-rate"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={form.data.daily_rate}
                                    onChange={(event) =>
                                        form.setData(
                                            'daily_rate',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError message={form.errors.daily_rate} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="vehicle-deposit">
                                    Security deposit (PHP)
                                </Label>
                                <Input
                                    id="vehicle-deposit"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={form.data.security_deposit}
                                    onChange={(event) =>
                                        form.setData(
                                            'security_deposit',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={form.errors.security_deposit}
                                />
                            </div>
                        </div>

                        {editingVehicle && editingVehicle.photos.length > 0 && (
                            <div className="space-y-2 rounded-lg border p-3">
                                <div className="flex items-center justify-between">
                                    <p className="text-xs font-medium text-muted-foreground uppercase">
                                        Existing photos (drag &amp; drop to reorder)
                                    </p>
                                </div>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                    {editingVehicle.photos.map((photo, index) => (
                                        <div
                                            key={photo.id}
                                            draggable
                                            onDragStart={() =>
                                                setDraggedPhotoId(photo.id)
                                            }
                                            onDragOver={(event) =>
                                                event.preventDefault()
                                            }
                                            onDrop={() =>
                                                handleDropPhoto(
                                                    editingVehicle.id,
                                                    photo.id,
                                                )
                                            }
                                            onDragEnd={() =>
                                                setDraggedPhotoId(null)
                                            }
                                            className={`flex cursor-grab flex-col gap-1.5 rounded-md border p-2 transition-opacity active:cursor-grabbing ${
                                                draggedPhotoId === photo.id
                                                    ? 'opacity-40'
                                                    : 'opacity-100'
                                            }`}
                                        >
                                            <img
                                                src={photo.url}
                                                alt={
                                                    photo.alt_text ??
                                                    editingVehicle.name
                                                }
                                                className="pointer-events-none h-24 w-full rounded object-cover"
                                            />
                                            <div className="flex items-center justify-between gap-1">
                                                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                                    <GripVertical className="size-3.5" />
                                                    #{index + 1}
                                                </span>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                                                    onClick={() =>
                                                        handleDeletePhoto(
                                                            editingVehicle.id,
                                                            photo.id,
                                                        )
                                                    }
                                                >
                                                    <Trash2 className="size-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="vehicle-photos"
                                className="flex items-center gap-1.5"
                            >
                                <Upload className="size-3.5" />
                                Upload photos (JPG, PNG, WEBP · max 2MB each)
                            </Label>
                            <Input
                                id="vehicle-photos"
                                type="file"
                                multiple
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(event) =>
                                    form.setData(
                                        'photos',
                                        validateSelectedFiles(event, 2),
                                    )
                                }
                            />
                            <InputError message={form.errors.photos} />
                            {Object.entries(form.errors)
                                .filter(([field]) =>
                                    field.startsWith('photos.'),
                                )
                                .map(([field, message]) => (
                                    <InputError key={field} message={message} />
                                ))}
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setFormOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing && <Spinner />}
                                {editingVehicle
                                    ? 'Save changes'
                                    : 'Create vehicle'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Vehicle Confirmation Modal */}
            <Dialog
                open={deletingVehicle !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingVehicle(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Remove vehicle</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to remove{' '}
                            <span className="font-medium text-foreground">
                                {deletingVehicle?.name} (
                                {deletingVehicle?.plate_number})
                            </span>{' '}
                            from the active fleet?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeletingVehicle(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={confirmDeleteVehicle}
                        >
                            Remove vehicle
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
