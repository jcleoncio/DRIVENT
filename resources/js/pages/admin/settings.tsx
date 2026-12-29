import { Form, Head } from '@inertiajs/react';
import { update as updateSettings } from '@/actions/App/Http/Controllers/Admin/RentalSettingsController';
import InputError from '@/components/input-error';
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

function NumberField({
    name,
    label,
    value,
    min,
    max,
    step = 1,
    suffix,
    errors,
}: {
    name: string;
    label: string;
    value: number | string;
    min: number;
    max: number;
    step?: number;
    suffix?: string;
    errors: Record<string, string>;
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={name}>{label}</Label>
            <div className="relative">
                <Input
                    id={name}
                    name={name}
                    type="number"
                    min={min}
                    max={max}
                    step={step}
                    defaultValue={value}
                    required
                    className={suffix ? 'pr-14' : undefined}
                />
                {suffix && (
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                        {suffix}
                    </span>
                )}
            </div>
            <InputError message={errors[name]} />
        </div>
    );
}

function TextField({
    name,
    label,
    value,
    type = 'text',
    required = false,
    errors,
}: {
    name: string;
    label: string;
    value: string | null;
    type?: string;
    required?: boolean;
    errors: Record<string, string>;
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={name}>{label}</Label>
            <Input
                id={name}
                name={name}
                type={type}
                defaultValue={value ?? ''}
                required={required}
                autoComplete="off"
            />
            <InputError message={errors[name]} />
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
    return (
        <>
            <Head title="Business settings" />

            <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
                <header className="grid gap-2 border-b pb-6">
                    <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
                        Drivent / Control room
                    </p>
                    <h1 className="text-3xl font-semibold tracking-tight">
                        Business settings
                    </h1>
                    <p className="max-w-2xl text-sm text-muted-foreground">
                        Set the booking rules and the transfer details customers
                        use when submitting a down-payment receipt.
                    </p>
                </header>

                <Form
                    {...updateSettings.form()}
                    disableWhileProcessing
                    className="grid gap-6"
                >
                    {({ errors, processing }) => (
                        <>
                            <Card>
                                <CardHeader>
                                    <CardTitle>Booking rules</CardTitle>
                                    <CardDescription>
                                        These values apply to new reservations.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                    <NumberField
                                        name="minimum_age"
                                        label="Minimum renter age"
                                        value={settings.minimum_age}
                                        min={18}
                                        max={100}
                                        suffix="years"
                                        errors={errors}
                                    />
                                    <NumberField
                                        name="vehicle_gap_hours"
                                        label="Vehicle turnaround gap"
                                        value={settings.vehicle_gap_hours}
                                        min={0}
                                        max={72}
                                        suffix="hours"
                                        errors={errors}
                                    />
                                    <NumberField
                                        name="down_payment_percent"
                                        label="Down payment"
                                        value={settings.down_payment_percent}
                                        min={0.01}
                                        max={100}
                                        step={0.01}
                                        suffix="%"
                                        errors={errors}
                                    />
                                    <NumberField
                                        name="down_payment_due_hours"
                                        label="Down-payment deadline"
                                        value={settings.down_payment_due_hours}
                                        min={1}
                                        max={168}
                                        suffix="hours"
                                        errors={errors}
                                    />
                                    <NumberField
                                        name="cancellation_refund_hours"
                                        label="Full-refund cancellation window"
                                        value={settings.cancellation_refund_hours}
                                        min={0}
                                        max={8760}
                                        suffix="hours"
                                        errors={errors}
                                    />
                                    <NumberField
                                        name="no_show_after_hours"
                                        label="No-show threshold"
                                        value={settings.no_show_after_hours}
                                        min={1}
                                        max={72}
                                        suffix="hours"
                                        errors={errors}
                                    />
                                    <NumberField
                                        name="pickup_grace_minutes"
                                        label="Late-return grace period"
                                        value={settings.pickup_grace_minutes}
                                        min={0}
                                        max={1440}
                                        suffix="minutes"
                                        errors={errors}
                                    />
                                    <NumberField
                                        name="hourly_late_fee"
                                        label="Hourly late fee"
                                        value={settings.hourly_late_fee}
                                        min={0}
                                        max={9999999999.99}
                                        step={0.01}
                                        suffix="PHP"
                                        errors={errors}
                                    />
                                    <NumberField
                                        name="extra_day_threshold_hours"
                                        label="Switch to daily late fee after"
                                        value={settings.extra_day_threshold_hours}
                                        min={1}
                                        max={168}
                                        suffix="hours"
                                        errors={errors}
                                    />
                                </CardContent>
                            </Card>

                            <section className="grid gap-6 lg:grid-cols-2">
                                <Card>
                                    <CardHeader>
                                        <div className="flex items-start gap-3">
                                            <input
                                                aria-label="Enable GCash"
                                                className="mt-1 size-4 accent-primary"
                                                type="checkbox"
                                                name="gcash_enabled"
                                                value="1"
                                                defaultChecked={paymentChannels.gcash.enabled}
                                            />
                                            <div className="grid gap-1">
                                                <CardTitle>GCash</CardTitle>
                                                <CardDescription>
                                                    Display these details to customers paying by e-wallet.
                                                </CardDescription>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="grid gap-4">
                                        <TextField
                                            name="gcash_account_name"
                                            label="Account name"
                                            value={paymentChannels.gcash.account_name}
                                            required={paymentChannels.gcash.enabled}
                                            errors={errors}
                                        />
                                        <TextField
                                            name="gcash_account_number"
                                            label="Account number"
                                            value={paymentChannels.gcash.account_number}
                                            required={paymentChannels.gcash.enabled}
                                            errors={errors}
                                        />
                                        <TextField
                                            name="gcash_qr_image_url"
                                            label="QR image URL (optional)"
                                            value={paymentChannels.gcash.qr_image_url}
                                            type="url"
                                            errors={errors}
                                        />
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader>
                                        <div className="flex items-start gap-3">
                                            <input
                                                aria-label="Enable bank transfer"
                                                className="mt-1 size-4 accent-primary"
                                                type="checkbox"
                                                name="bank_transfer_enabled"
                                                value="1"
                                                defaultChecked={paymentChannels.bank_transfer.enabled}
                                            />
                                            <div className="grid gap-1">
                                                <CardTitle>Bank transfer</CardTitle>
                                                <CardDescription>
                                                    Show the bank account and optional QR code on payment instructions.
                                                </CardDescription>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="grid gap-4">
                                        <TextField
                                            name="bank_name"
                                            label="Bank name"
                                            value={paymentChannels.bank_transfer.bank_name}
                                            required={paymentChannels.bank_transfer.enabled}
                                            errors={errors}
                                        />
                                        <TextField
                                            name="bank_account_name"
                                            label="Account name"
                                            value={paymentChannels.bank_transfer.account_name}
                                            required={paymentChannels.bank_transfer.enabled}
                                            errors={errors}
                                        />
                                        <TextField
                                            name="bank_account_number"
                                            label="Account number"
                                            value={paymentChannels.bank_transfer.account_number}
                                            required={paymentChannels.bank_transfer.enabled}
                                            errors={errors}
                                        />
                                        <TextField
                                            name="bank_qr_image_url"
                                            label="QR image URL (optional)"
                                            value={paymentChannels.bank_transfer.qr_image_url}
                                            type="url"
                                            errors={errors}
                                        />
                                    </CardContent>
                                </Card>
                            </section>

                            <div className="flex flex-col gap-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                                <p className="max-w-3xl text-sm text-muted-foreground">
                                    Existing reservations keep their saved rates and
                                    policy snapshots. Changes here affect bookings
                                    submitted afterward.
                                </p>
                                <Button type="submit" disabled={processing}>
                                    {processing && <Spinner />}
                                    Save settings
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </main>
        </>
    );
}

RentalSettingsPage.layout = {
    title: 'Business settings',
};
