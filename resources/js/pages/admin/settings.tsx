import { Head, useForm } from '@inertiajs/react';
import { QrCode, Trash2, Upload } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { update as updateSettings } from '@/actions/App/Http/Controllers/Admin/RentalSettingsController';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { extractQrCodeFromImage } from '@/lib/extract-qr-image';

type PaymentChannel = {
    enabled: boolean;
    account_name: string | null;
    account_number: string | null;
    bank_name: string | null;
    qr_image_url: string | null;
};

type RentalSettingsData = {
    minimum_age: number;
    vehicle_gap_hours: number;
    down_payment_percent: string;
    down_payment_due_hours: number;
    cancellation_refund_hours: number;
    no_show_after_hours: number;
    pickup_grace_minutes: number;
    hourly_late_fee: string;
    extra_day_threshold_hours: number;
};

type SettingsFormData = {
    _method: 'put';
    minimum_age: string;
    vehicle_gap_hours: string;
    down_payment_percent: string;
    down_payment_due_hours: string;
    cancellation_refund_hours: string;
    no_show_after_hours: string;
    pickup_grace_minutes: string;
    hourly_late_fee: string;
    extra_day_threshold_hours: string;
    gcash_enabled: boolean;
    gcash_account_name: string;
    gcash_account_number: string;
    gcash_qr_image: File | null;
    remove_gcash_qr: boolean;
    bank_transfer_enabled: boolean;
    bank_name: string;
    bank_account_name: string;
    bank_account_number: string;
    bank_qr_image: File | null;
    remove_bank_qr: boolean;
};

function NumberField({
    id,
    label,
    value,
    onChange,
    min,
    max,
    step = 1,
    suffix,
    error,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    min: number;
    max: number;
    step?: number;
    suffix?: string;
    error?: string;
}) {
    return (
        <div className="grid gap-1.5">
            <Label htmlFor={id}>{label}</Label>
            <div className="relative">
                <Input
                    id={id}
                    type="number"
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    required
                    className={suffix ? 'pr-16' : undefined}
                />
                {suffix && (
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                        {suffix}
                    </span>
                )}
            </div>
            <InputError message={error} />
        </div>
    );
}

export default function RentalSettingsPage({
    settings,
    paymentChannels,
}: {
    settings: RentalSettingsData;
    paymentChannels: {
        gcash: PaymentChannel;
        bank_transfer: PaymentChannel;
    };
}) {
    const [gcashPreview, setGcashPreview] = useState<string | null>(
        paymentChannels.gcash.qr_image_url,
    );
    const [bankPreview, setBankPreview] = useState<string | null>(
        paymentChannels.bank_transfer.qr_image_url,
    );

    const form = useForm<SettingsFormData>({
        _method: 'put',
        minimum_age: String(settings.minimum_age),
        vehicle_gap_hours: String(settings.vehicle_gap_hours),
        down_payment_percent: String(settings.down_payment_percent),
        down_payment_due_hours: String(settings.down_payment_due_hours),
        cancellation_refund_hours: String(settings.cancellation_refund_hours),
        no_show_after_hours: String(settings.no_show_after_hours),
        pickup_grace_minutes: String(settings.pickup_grace_minutes),
        hourly_late_fee: String(settings.hourly_late_fee),
        extra_day_threshold_hours: String(settings.extra_day_threshold_hours),
        gcash_enabled: paymentChannels.gcash.enabled,
        gcash_account_name: paymentChannels.gcash.account_name ?? '',
        gcash_account_number: paymentChannels.gcash.account_number ?? '',
        gcash_qr_image: null,
        remove_gcash_qr: false,
        bank_transfer_enabled: paymentChannels.bank_transfer.enabled,
        bank_name: paymentChannels.bank_transfer.bank_name ?? '',
        bank_account_name: paymentChannels.bank_transfer.account_name ?? '',
        bank_account_number: paymentChannels.bank_transfer.account_number ?? '',
        bank_qr_image: null,
        remove_bank_qr: false,
    });

    async function handleQrSelect(
        channel: 'gcash' | 'bank_transfer',
        event: ChangeEvent<HTMLInputElement>,
    ) {
        const selected = event.target.files?.[0];
        if (!selected) {
            return;
        }

        try {
            const extracted = await extractQrCodeFromImage(
                selected,
                channel === 'gcash' ? 'gcash-qr.png' : 'bank-qr.png',
            );

            if (channel === 'gcash') {
                form.setData((prev) => ({
                    ...prev,
                    gcash_qr_image: extracted.file,
                    remove_gcash_qr: false,
                }));
                setGcashPreview(extracted.previewUrl);
            } else {
                form.setData((prev) => ({
                    ...prev,
                    bank_qr_image: extracted.file,
                    remove_bank_qr: false,
                }));
                setBankPreview(extracted.previewUrl);
            }

            if (extracted.cropped) {
                toast.success('QR code detected and cropped cleanly.');
            } else {
                toast.info(
                    'Could not auto-detect QR boundaries; uploaded image kept as-is.',
                );
            }
        } catch {
            toast.error('Unable to process the selected QR image.');
        }
    }

    function removeQr(channel: 'gcash' | 'bank_transfer') {
        if (channel === 'gcash') {
            form.setData((prev) => ({
                ...prev,
                gcash_qr_image: null,
                remove_gcash_qr: true,
            }));
            setGcashPreview(null);
        } else {
            form.setData((prev) => ({
                ...prev,
                bank_qr_image: null,
                remove_bank_qr: true,
            }));
            setBankPreview(null);
        }
    }

    function submitSettings(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post(updateSettings().url, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Business settings saved.');
            },
        });
    }

    return (
        <>
            <Head title="Business settings" />

            <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Business Settings"
                    description="Configure booking policies, late-return fees, and payment transfer channels."
                />

                <form onSubmit={submitSettings} className="grid gap-6">
                    <Tabs defaultValue="rules">
                        <TabsList>
                            <TabsTrigger value="rules">
                                Booking &amp; Late Rules
                            </TabsTrigger>
                            <TabsTrigger value="payments">
                                Payment Channels
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="rules" forceMount>
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">
                                        Booking &amp; Return Policy
                                    </CardTitle>
                                    <CardDescription>
                                        New reservations snapshot these values
                                        upon submission.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                    <NumberField
                                        id="minimum_age"
                                        label="Minimum renter age"
                                        value={form.data.minimum_age}
                                        onChange={(v) =>
                                            form.setData('minimum_age', v)
                                        }
                                        min={18}
                                        max={100}
                                        suffix="years"
                                        error={form.errors.minimum_age}
                                    />
                                    <NumberField
                                        id="vehicle_gap_hours"
                                        label="Vehicle turnaround gap"
                                        value={form.data.vehicle_gap_hours}
                                        onChange={(v) =>
                                            form.setData('vehicle_gap_hours', v)
                                        }
                                        min={0}
                                        max={72}
                                        suffix="hours"
                                        error={form.errors.vehicle_gap_hours}
                                    />
                                    <NumberField
                                        id="down_payment_percent"
                                        label="Down payment"
                                        value={form.data.down_payment_percent}
                                        onChange={(v) =>
                                            form.setData(
                                                'down_payment_percent',
                                                v,
                                            )
                                        }
                                        min={0.01}
                                        max={100}
                                        step={0.01}
                                        suffix="%"
                                        error={form.errors.down_payment_percent}
                                    />
                                    <NumberField
                                        id="down_payment_due_hours"
                                        label="Down-payment deadline"
                                        value={form.data.down_payment_due_hours}
                                        onChange={(v) =>
                                            form.setData(
                                                'down_payment_due_hours',
                                                v,
                                            )
                                        }
                                        min={1}
                                        max={168}
                                        suffix="hours"
                                        error={
                                            form.errors.down_payment_due_hours
                                        }
                                    />
                                    <NumberField
                                        id="cancellation_refund_hours"
                                        label="Full-refund cancellation window"
                                        value={
                                            form.data.cancellation_refund_hours
                                        }
                                        onChange={(v) =>
                                            form.setData(
                                                'cancellation_refund_hours',
                                                v,
                                            )
                                        }
                                        min={0}
                                        max={8760}
                                        suffix="hours"
                                        error={
                                            form.errors
                                                .cancellation_refund_hours
                                        }
                                    />
                                    <NumberField
                                        id="no_show_after_hours"
                                        label="No-show threshold"
                                        value={form.data.no_show_after_hours}
                                        onChange={(v) =>
                                            form.setData(
                                                'no_show_after_hours',
                                                v,
                                            )
                                        }
                                        min={1}
                                        max={72}
                                        suffix="hours"
                                        error={form.errors.no_show_after_hours}
                                    />
                                    <NumberField
                                        id="pickup_grace_minutes"
                                        label="Late-return grace period"
                                        value={form.data.pickup_grace_minutes}
                                        onChange={(v) =>
                                            form.setData(
                                                'pickup_grace_minutes',
                                                v,
                                            )
                                        }
                                        min={0}
                                        max={1440}
                                        suffix="minutes"
                                        error={form.errors.pickup_grace_minutes}
                                    />
                                    <NumberField
                                        id="hourly_late_fee"
                                        label="Hourly late fee"
                                        value={form.data.hourly_late_fee}
                                        onChange={(v) =>
                                            form.setData('hourly_late_fee', v)
                                        }
                                        min={0}
                                        max={9999999999.99}
                                        step={0.01}
                                        suffix="PHP"
                                        error={form.errors.hourly_late_fee}
                                    />
                                    <NumberField
                                        id="extra_day_threshold_hours"
                                        label="Switch to daily late fee after"
                                        value={
                                            form.data.extra_day_threshold_hours
                                        }
                                        onChange={(v) =>
                                            form.setData(
                                                'extra_day_threshold_hours',
                                                v,
                                            )
                                        }
                                        min={1}
                                        max={168}
                                        suffix="hours"
                                        error={
                                            form.errors
                                                .extra_day_threshold_hours
                                        }
                                    />
                                </CardContent>
                            </Card>
                        </TabsContent>

                        <TabsContent value="payments" forceMount>
                            <div className="grid gap-6 lg:grid-cols-2">
                                <Card>
                                    <CardHeader>
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="grid gap-1">
                                                <CardTitle className="text-base">
                                                    GCash
                                                </CardTitle>
                                                <CardDescription>
                                                    Upload your GCash QR
                                                    screenshot — only the QR
                                                    code will be extracted.
                                                </CardDescription>
                                            </div>
                                            <Switch
                                                aria-label="Enable GCash"
                                                checked={
                                                    form.data.gcash_enabled
                                                }
                                                onCheckedChange={(checked) =>
                                                    form.setData(
                                                        'gcash_enabled',
                                                        checked,
                                                    )
                                                }
                                            />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="grid gap-4">
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="gcash_account_name">
                                                Account name
                                            </Label>
                                            <Input
                                                id="gcash_account_name"
                                                value={
                                                    form.data.gcash_account_name
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'gcash_account_name',
                                                        e.target.value,
                                                    )
                                                }
                                                required={
                                                    form.data.gcash_enabled
                                                }
                                            />
                                            <InputError
                                                message={
                                                    form.errors
                                                        .gcash_account_name
                                                }
                                            />
                                        </div>

                                        <div className="grid gap-1.5">
                                            <Label htmlFor="gcash_account_number">
                                                Account number
                                            </Label>
                                            <Input
                                                id="gcash_account_number"
                                                value={
                                                    form.data
                                                        .gcash_account_number
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'gcash_account_number',
                                                        e.target.value,
                                                    )
                                                }
                                                required={
                                                    form.data.gcash_enabled
                                                }
                                            />
                                            <InputError
                                                message={
                                                    form.errors
                                                        .gcash_account_number
                                                }
                                            />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="gcash_qr_image"
                                                className="flex items-center gap-1.5"
                                            >
                                                <QrCode className="size-3.5" />
                                                GCash QR image (optional)
                                            </Label>
                                            <Input
                                                id="gcash_qr_image"
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                onChange={(e) =>
                                                    void handleQrSelect(
                                                        'gcash',
                                                        e,
                                                    )
                                                }
                                            />
                                            <InputError
                                                message={
                                                    form.errors.gcash_qr_image
                                                }
                                            />
                                            {gcashPreview ? (
                                                <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3">
                                                    <img
                                                        src={gcashPreview}
                                                        alt="Extracted GCash QR code"
                                                        className="size-28 rounded-lg border bg-white p-1.5 object-contain"
                                                    />
                                                    <div className="flex flex-col gap-2">
                                                        <p className="text-xs text-muted-foreground">
                                                            Clean QR-only
                                                            preview ready for
                                                            customers.
                                                        </p>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            className="w-fit text-destructive hover:text-destructive"
                                                            onClick={() =>
                                                                removeQr(
                                                                    'gcash',
                                                                )
                                                            }
                                                        >
                                                            <Trash2 className="mr-1.5 size-3.5" />
                                                            Remove QR
                                                        </Button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                    <Upload className="size-3.5" />
                                                    Attach the downloaded GCash
                                                    QR image; blue background
                                                    &amp; header are trimmed
                                                    automatically.
                                                </p>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader>
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="grid gap-1">
                                                <CardTitle className="text-base">
                                                    Bank Transfer (BPI)
                                                </CardTitle>
                                                <CardDescription>
                                                    Upload your bank QR
                                                    screenshot — only the QR
                                                    code will be extracted.
                                                </CardDescription>
                                            </div>
                                            <Switch
                                                aria-label="Enable bank transfer"
                                                checked={
                                                    form.data
                                                        .bank_transfer_enabled
                                                }
                                                onCheckedChange={(checked) =>
                                                    form.setData(
                                                        'bank_transfer_enabled',
                                                        checked,
                                                    )
                                                }
                                            />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="grid gap-4">
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="bank_name">
                                                Bank name
                                            </Label>
                                            <Input
                                                id="bank_name"
                                                value={form.data.bank_name}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'bank_name',
                                                        e.target.value,
                                                    )
                                                }
                                                required={
                                                    form.data
                                                        .bank_transfer_enabled
                                                }
                                            />
                                            <InputError
                                                message={form.errors.bank_name}
                                            />
                                        </div>

                                        <div className="grid gap-1.5">
                                            <Label htmlFor="bank_account_name">
                                                Account name
                                            </Label>
                                            <Input
                                                id="bank_account_name"
                                                value={
                                                    form.data.bank_account_name
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'bank_account_name',
                                                        e.target.value,
                                                    )
                                                }
                                                required={
                                                    form.data
                                                        .bank_transfer_enabled
                                                }
                                            />
                                            <InputError
                                                message={
                                                    form.errors
                                                        .bank_account_name
                                                }
                                            />
                                        </div>

                                        <div className="grid gap-1.5">
                                            <Label htmlFor="bank_account_number">
                                                Account number
                                            </Label>
                                            <Input
                                                id="bank_account_number"
                                                value={
                                                    form.data
                                                        .bank_account_number
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'bank_account_number',
                                                        e.target.value,
                                                    )
                                                }
                                                required={
                                                    form.data
                                                        .bank_transfer_enabled
                                                }
                                            />
                                            <InputError
                                                message={
                                                    form.errors
                                                        .bank_account_number
                                                }
                                            />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="bank_qr_image"
                                                className="flex items-center gap-1.5"
                                            >
                                                <QrCode className="size-3.5" />
                                                Bank QR image (optional)
                                            </Label>
                                            <Input
                                                id="bank_qr_image"
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                onChange={(e) =>
                                                    void handleQrSelect(
                                                        'bank_transfer',
                                                        e,
                                                    )
                                                }
                                            />
                                            <InputError
                                                message={
                                                    form.errors.bank_qr_image
                                                }
                                            />
                                            {bankPreview ? (
                                                <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3">
                                                    <img
                                                        src={bankPreview}
                                                        alt="Extracted Bank QR code"
                                                        className="size-28 rounded-lg border bg-white p-1.5 object-contain"
                                                    />
                                                    <div className="flex flex-col gap-2">
                                                        <p className="text-xs text-muted-foreground">
                                                            Clean QR-only
                                                            preview ready for
                                                            customers.
                                                        </p>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            className="w-fit text-destructive hover:text-destructive"
                                                            onClick={() =>
                                                                removeQr(
                                                                    'bank_transfer',
                                                                )
                                                            }
                                                        >
                                                            <Trash2 className="mr-1.5 size-3.5" />
                                                            Remove QR
                                                        </Button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                    <Upload className="size-3.5" />
                                                    Attach the downloaded BPI QR
                                                    image; surrounding framing
                                                    is trimmed automatically.
                                                </p>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        </TabsContent>
                    </Tabs>

                    <div className="flex flex-col gap-4 rounded-xl border bg-card/75 p-4 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
                        <p className="max-w-3xl text-sm text-muted-foreground">
                            Existing reservations keep their saved rates and
                            policy snapshots. Changes here apply to bookings
                            submitted afterward.
                        </p>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing && <Spinner />}
                            Save settings
                        </Button>
                    </div>
                </form>
            </main>
        </>
    );
}
