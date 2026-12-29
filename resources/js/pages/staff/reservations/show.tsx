import { useState } from 'react';
import { Form, Head, Link } from '@inertiajs/react';
import {
    approve as approveReservation,
    approvePaymentSubmission,
    cancelByBusiness as cancelReservationByBusiness,
    index as reservationsIndex,
    recordPickup,
    recordReturn,
    rejectPaymentSubmission,
    reject as rejectReservation,
    replaceVehicle as replaceReservationVehicle,
    storeChargePayment,
    storePayment as storeReservationPayment,
    updateDocument as updateReservationDocument,
} from '@/actions/App/Http/Controllers/Staff/ReservationController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type ReservationDetail = {
    id: number;
    status: string;
    pickup_at: string;
    expected_return_at: string;
    rented_periods: number;
    customer_age_at_booking: number;
    rental_fee: string;
    daily_rate_snapshot: string;
    down_payment_percent_snapshot: string;
    down_payment_amount_snapshot: string;
    security_deposit_snapshot: string;
    down_payment_due_at: string | null;
    customer: {
        name: string;
        email: string;
        phone: string | null;
        date_of_birth: string | null;
        address: string | null;
    };
    vehicle: {
        id: number;
        name: string;
        make: string;
        model: string;
        year: number;
    };
    documents: {
        id: number;
        document_type: string;
        original_name: string;
        mime_type: string;
        size_bytes: number;
        verification_status: string;
        expires_at: string | null;
        verified_by: string | null;
        verified_at: string | null;
        rejection_reason: string | null;
        download_url: string;
    }[];
    status_history: {
        from_status: string | null;
        to_status: string;
        reason: string | null;
        created_at: string | null;
        changed_by: string | null;
    }[];
    payments: {
        id: number;
        kind: string;
        method: string;
        amount: string;
        reference: string | null;
        notes: string | null;
        paid_at: string;
        recorded_by: string;
    }[];
    payment_submissions: {
        id: number;
        method: string;
        amount: string;
        reference: string;
        status: string;
        submitted_at: string;
        submitted_by: string;
        reviewed_by: string | null;
        reviewed_at: string | null;
        rejection_reason: string | null;
        proof_url: string;
    }[];
    rental_events: {
        id: number;
        event_type: 'pickup' | 'return';
        occurred_at: string;
        odometer: number;
        fuel_level: number;
        damage_notes: string | null;
        notes: string | null;
        recorded_by: string;
        photos: {
            id: number;
            download_url: string;
        }[];
    }[];
    charges: {
        id: number;
        charge_type: string;
        description: string;
        amount: string;
        charged_at: string;
        created_by: string;
        deposit_deductions: {
            amount: string;
            recorded_by: string;
        }[];
    }[];
};

type ReplacementVehicle = {
    id: number;
    name: string;
    make: string;
    model: string;
    year: number;
};

export default function StaffReservationShow({
    reservation,
    canApprove,
    canRecordDownPayment,
    downPaymentPaidAmount,
    refundableDownPaymentAmount,
    canCancelByBusiness,
    canReplaceVehicle,
    replacementVehicles,
    canRecordPickup,
    canRecordReturn,
    canRecordChargePayment,
    balanceDueAmount,
    securityDepositDueAmount,
    securityDepositHeldAmount,
    outstandingChargeAmount,
}: {
    reservation: ReservationDetail;
    canApprove: boolean;
    canRecordDownPayment: boolean;
    downPaymentPaidAmount: string;
    refundableDownPaymentAmount: string;
    canCancelByBusiness: boolean;
    canReplaceVehicle: boolean;
    replacementVehicles: ReplacementVehicle[];
    canRecordPickup: boolean;
    canRecordReturn: boolean;
    canRecordChargePayment: boolean;
    balanceDueAmount: string;
    securityDepositDueAmount: string;
    securityDepositHeldAmount: string;
    outstandingChargeAmount: string;
}) {
    const [chargeRows, setChargeRows] = useState<number[]>([]);
    const [nextChargeRow, setNextChargeRow] = useState(0);
    const pickupEvent = reservation.rental_events.find((event) => event.event_type === 'pickup');

    function addChargeRow() {
        setChargeRows((rows) => [...rows, nextChargeRow]);
        setNextChargeRow((row) => row + 1);
    }

    return (
        <>
            <Head title={`Reservation #${reservation.id}`} />
            <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
                <Link href={reservationsIndex()} className="w-fit text-sm text-muted-foreground hover:text-foreground">
                    &larr; Reservations
                </Link>
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div className="grid gap-1">
                        <h1 className="text-3xl font-semibold tracking-tight">
                            Reservation #{reservation.id}
                        </h1>
                        <p className="text-muted-foreground">
                            {reservation.vehicle.year} {reservation.vehicle.name} · {reservation.vehicle.make} {reservation.vehicle.model}
                        </p>
                    </div>
                    <span className="rounded-full bg-muted px-3 py-1 text-sm capitalize">
                        {reservation.status.replaceAll('_', ' ')}
                    </span>
                </header>

                {canReplaceVehicle && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Offer a replacement vehicle</CardTitle>
                            <p className="text-sm text-muted-foreground">
                                Use this only after the customer agrees. The original rate and fee snapshots will remain unchanged.
                                Availability is rechecked when you submit.
                            </p>
                        </CardHeader>
                        <CardContent>
                            {replacementVehicles.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    No other available vehicles are configured.
                                </p>
                            ) : (
                                <Form
                                    {...replaceReservationVehicle.form({ reservation: reservation.id })}
                                    className="grid gap-4"
                                >
                                    {({ errors, processing }) => (
                                        <>
                                            <div className="grid gap-2">
                                                <Label htmlFor="replacement-vehicle">Replacement vehicle</Label>
                                                <select
                                                    id="replacement-vehicle"
                                                    name="vehicle_id"
                                                    required
                                                    defaultValue=""
                                                    className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                                                >
                                                    <option value="" disabled>Select a vehicle</option>
                                                    {replacementVehicles.map((vehicle) => (
                                                        <option key={vehicle.id} value={vehicle.id}>
                                                            {vehicle.year} {vehicle.name} · {vehicle.make} {vehicle.model}
                                                        </option>
                                                    ))}
                                                </select>
                                                <InputError message={errors.vehicle_id} />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="replacement-reason">Reason for replacement</Label>
                                                <Textarea
                                                    id="replacement-reason"
                                                    name="reason"
                                                    required
                                                    maxLength={500}
                                                />
                                                <InputError message={errors.reason} />
                                            </div>
                                            <label className="flex items-start gap-2 text-sm">
                                                <input
                                                    type="checkbox"
                                                    name="customer_agreed"
                                                    value="1"
                                                    required
                                                    className="mt-1"
                                                />
                                                <span>I confirm the customer agreed to this replacement.</span>
                                            </label>
                                            <InputError message={errors.customer_agreed} />
                                            <InputError message={errors.reservation} />
                                            <Button type="submit" disabled={processing}>
                                                Save replacement vehicle
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            )}
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-5 lg:grid-cols-2">
                    <Card>
                        <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
                        <CardContent className="grid gap-2 text-sm">
                            <p><span className="text-muted-foreground">Name:</span> {reservation.customer.name}</p>
                            <p><span className="text-muted-foreground">Email:</span> {reservation.customer.email}</p>
                            <p><span className="text-muted-foreground">Phone:</span> {reservation.customer.phone ?? 'Not provided'}</p>
                            <p><span className="text-muted-foreground">Date of birth:</span> {reservation.customer.date_of_birth ?? 'Not provided'}</p>
                            <p><span className="text-muted-foreground">Address:</span> {reservation.customer.address ?? 'Not provided'}</p>
                            <p><span className="text-muted-foreground">Age at booking:</span> {reservation.customer_age_at_booking}</p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader><CardTitle>Rental quote</CardTitle></CardHeader>
                        <CardContent className="grid gap-2 text-sm">
                            <p><span className="text-muted-foreground">Pickup:</span> {reservation.pickup_at}</p>
                            <p><span className="text-muted-foreground">Return:</span> {reservation.expected_return_at}</p>
                            <p><span className="text-muted-foreground">Periods:</span> {reservation.rented_periods}</p>
                            <p><span className="text-muted-foreground">Daily rate snapshot:</span> PHP {reservation.daily_rate_snapshot}</p>
                            <p><span className="text-muted-foreground">Rental fee:</span> PHP {reservation.rental_fee}</p>
                            <p><span className="text-muted-foreground">Down payment:</span> {reservation.down_payment_percent_snapshot}% (PHP {reservation.down_payment_amount_snapshot})</p>
                            <p><span className="text-muted-foreground">Security deposit:</span> PHP {reservation.security_deposit_snapshot}</p>
                            {reservation.down_payment_due_at && (
                                <p><span className="text-muted-foreground">Down payment due:</span> {reservation.down_payment_due_at}</p>
                            )}
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader><CardTitle>Identity documents</CardTitle></CardHeader>
                    <CardContent className="grid gap-5">
                        {reservation.documents.map((document) => (
                            <section key={document.id} className="grid gap-4 rounded-lg border p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="grid gap-1">
                                        <h2 className="font-semibold capitalize">
                                            {document.document_type.replaceAll('_', ' ')}
                                        </h2>
                                        <p className="text-sm">{document.original_name}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {document.mime_type} · {(document.size_bytes / 1024 / 1024).toFixed(2)} MB
                                            {document.expires_at ? ` · expires ${document.expires_at}` : ''}
                                        </p>
                                        <p className="text-sm capitalize text-muted-foreground">
                                            {document.verification_status}
                                            {document.verified_by ? ` by ${document.verified_by}` : ''}
                                            {document.verified_at ? ` · ${document.verified_at}` : ''}
                                        </p>
                                        {document.rejection_reason && (
                                            <p className="text-sm text-destructive">{document.rejection_reason}</p>
                                        )}
                                    </div>
                                    <a className="text-sm underline" href={document.download_url}>Download document</a>
                                </div>

                                {canApprove && document.verification_status === 'pending' && (
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Form
                                            {...updateReservationDocument.form({
                                                reservation: reservation.id,
                                                document: document.id,
                                            })}
                                            className="grid gap-3"
                                        >
                                            {({ errors, processing }) => (
                                                <>
                                                    <input type="hidden" name="verification_status" value="verified" />
                                                    <div className="grid gap-2">
                                                        <Label htmlFor={`verify-reason-${document.id}`}>Verification reason</Label>
                                                        <Textarea
                                                            id={`verify-reason-${document.id}`}
                                                            name="reason"
                                                            required
                                                            maxLength={500}
                                                        />
                                                        <InputError message={errors.reason} />
                                                    </div>
                                                    <InputError message={errors.document} />
                                                    <Button type="submit" disabled={processing}>Verify document</Button>
                                                </>
                                            )}
                                        </Form>
                                        <Form
                                            {...updateReservationDocument.form({
                                                reservation: reservation.id,
                                                document: document.id,
                                            })}
                                            className="grid gap-3"
                                        >
                                            {({ errors, processing }) => (
                                                <>
                                                    <input type="hidden" name="verification_status" value="rejected" />
                                                    <div className="grid gap-2">
                                                        <Label htmlFor={`reject-document-reason-${document.id}`}>Rejection reason</Label>
                                                        <Textarea
                                                            id={`reject-document-reason-${document.id}`}
                                                            name="reason"
                                                            required
                                                            maxLength={500}
                                                        />
                                                        <InputError message={errors.reason} />
                                                    </div>
                                                    <InputError message={errors.document} />
                                                    <Button type="submit" variant="destructive" disabled={processing}>
                                                        Reject document
                                                    </Button>
                                                </>
                                            )}
                                        </Form>
                                    </div>
                                )}
                            </section>
                        ))}
                    </CardContent>
                </Card>

                {canApprove && (
                    <div className="grid gap-4 rounded-xl border p-5 md:grid-cols-2">
                        <Form
                            {...approveReservation.form({ reservation: reservation.id })}
                            className="grid gap-2"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <InputError message={errors.documents} />
                                    <InputError message={errors.vehicle} />
                                    <InputError message={errors.reservation} />
                                    <Button type="submit" disabled={processing}>Approve reservation</Button>
                                </>
                            )}
                        </Form>
                        <Form
                            {...rejectReservation.form({ reservation: reservation.id })}
                            className="grid gap-2"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="reservation-rejection-reason">Reservation rejection reason</Label>
                                        <Textarea
                                            id="reservation-rejection-reason"
                                            name="reason"
                                            required
                                            maxLength={500}
                                        />
                                        <InputError message={errors.reason} />
                                    </div>
                                    <Button type="submit" variant="destructive" disabled={processing}>
                                        Reject reservation
                                    </Button>
                                </>
                            )}
                        </Form>
                    </div>
                )}

                <Card>
                    <CardHeader><CardTitle>Pickup and return</CardTitle></CardHeader>
                    <CardContent className="grid gap-5">
                        {reservation.rental_events.length === 0 && (
                            <p className="text-sm text-muted-foreground">No pickup or return inspection has been recorded.</p>
                        )}

                        {reservation.rental_events.map((event) => (
                            <section key={event.id} className="grid gap-2 rounded-lg border p-4 text-sm">
                                <h2 className="font-semibold capitalize">{event.event_type} inspection · {event.occurred_at}</h2>
                                <p>Odometer: {event.odometer.toLocaleString()} km · Fuel: {event.fuel_level}/8</p>
                                <p>Recorded by {event.recorded_by}</p>
                                {event.damage_notes && <p>Condition: {event.damage_notes}</p>}
                                {event.notes && <p>Notes: {event.notes}</p>}
                                {event.photos.length > 0 && (
                                    <div className="flex flex-wrap gap-3">
                                        {event.photos.map((photo) => (
                                            <a key={photo.id} className="underline" href={photo.download_url}>
                                                Download inspection photo
                                            </a>
                                        ))}
                                    </div>
                                )}
                            </section>
                        ))}

                        {canRecordPickup && (
                            <Form
                                {...recordPickup.form({ reservation: reservation.id })}
                                className="grid gap-4 rounded-lg border p-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <div className="grid gap-1">
                                            <h2 className="font-semibold">Record vehicle handover</h2>
                                            <p className="text-sm text-muted-foreground">
                                                Record the exact amount collected and inspect the vehicle before starting the rental.
                                            </p>
                                        </div>
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div className="grid gap-2">
                                                <Label htmlFor="pickup-odometer">Odometer (km)</Label>
                                                <Input id="pickup-odometer" name="odometer" type="number" min="0" required />
                                                <InputError message={errors.odometer} />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="pickup-fuel">Fuel level (eighths)</Label>
                                                <select
                                                    id="pickup-fuel"
                                                    name="fuel_level"
                                                    required
                                                    defaultValue=""
                                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                                >
                                                    <option value="" disabled>Select fuel level</option>
                                                    {Array.from({ length: 9 }, (_, level) => (
                                                        <option key={level} value={level}>{level}/8</option>
                                                    ))}
                                                </select>
                                                <InputError message={errors.fuel_level} />
                                            </div>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="pickup-condition">Existing damage and condition</Label>
                                            <Textarea id="pickup-condition" name="damage_notes" maxLength={5000} />
                                            <InputError message={errors.damage_notes} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="pickup-notes">Handover notes (optional)</Label>
                                            <Textarea id="pickup-notes" name="notes" maxLength={5000} />
                                            <InputError message={errors.notes} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="pickup-photos">Inspection photos (at least one)</Label>
                                            <Input
                                                id="pickup-photos"
                                                name="photos[]"
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                multiple
                                                required
                                            />
                                            <InputError message={errors.photos} />
                                            {Object.entries(errors)
                                                .filter(([field]) => field.startsWith('photos.'))
                                                .map(([field, message]) => (
                                                    <InputError key={field} message={message} />
                                                ))}
                                        </div>

                                        {Number(balanceDueAmount) > 0 && (
                                            <div className="grid gap-2 rounded-md bg-muted/50 p-3">
                                                <p className="font-medium">Remaining balance due: PHP {balanceDueAmount}</p>
                                                <Label htmlFor="pickup-balance-method">Balance payment method</Label>
                                                <select
                                                    id="pickup-balance-method"
                                                    name="balance_method"
                                                    required
                                                    defaultValue=""
                                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                                >
                                                    <option value="" disabled>Select method</option>
                                                    <option value="cash">Cash</option>
                                                    <option value="bank_transfer">Bank transfer</option>
                                                    <option value="e_wallet">E-wallet</option>
                                                    <option value="other">Other</option>
                                                </select>
                                                <Label htmlFor="pickup-balance-reference">Reference (optional)</Label>
                                                <Input id="pickup-balance-reference" name="balance_reference" maxLength={100} />
                                                <InputError message={errors.balance_method} />
                                            </div>
                                        )}

                                        {Number(securityDepositDueAmount) > 0 && (
                                            <div className="grid gap-2 rounded-md bg-muted/50 p-3">
                                                <p className="font-medium">Security deposit due: PHP {securityDepositDueAmount}</p>
                                                <Label htmlFor="pickup-deposit-method">Deposit payment method</Label>
                                                <select
                                                    id="pickup-deposit-method"
                                                    name="deposit_method"
                                                    required
                                                    defaultValue=""
                                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                                >
                                                    <option value="" disabled>Select method</option>
                                                    <option value="cash">Cash</option>
                                                    <option value="bank_transfer">Bank transfer</option>
                                                    <option value="e_wallet">E-wallet</option>
                                                    <option value="other">Other</option>
                                                </select>
                                                <Label htmlFor="pickup-deposit-reference">Reference (optional)</Label>
                                                <Input id="pickup-deposit-reference" name="deposit_reference" maxLength={100} />
                                                <InputError message={errors.deposit_method} />
                                            </div>
                                        )}

                                        <InputError message={errors.payment} />
                                        <InputError message={errors.reservation} />
                                        <Button type="submit" disabled={processing}>
                                            {processing ? 'Recording pickup...' : 'Record pickup and start rental'}
                                        </Button>
                                    </>
                                )}
                            </Form>
                        )}

                        {canRecordReturn && pickupEvent && (
                            <Form
                                {...recordReturn.form({ reservation: reservation.id })}
                                className="grid gap-4 rounded-lg border p-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <div className="grid gap-1">
                                            <h2 className="font-semibold">Record vehicle return</h2>
                                            <p className="text-sm text-muted-foreground">
                                                Return fuel must match pickup ({pickupEvent.fuel_level}/8). Add a fuel charge with its actual amount if it differs.
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                The remaining deposit is allocated to charges first; any excess charge remains payable separately.
                                            </p>
                                        </div>
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div className="grid gap-2">
                                                <Label htmlFor="return-odometer">Odometer (km)</Label>
                                                <Input id="return-odometer" name="odometer" type="number" min={pickupEvent.odometer} required />
                                                <InputError message={errors.odometer} />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="return-fuel">Fuel level (eighths)</Label>
                                                <select
                                                    id="return-fuel"
                                                    name="fuel_level"
                                                    required
                                                    defaultValue=""
                                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                                >
                                                    <option value="" disabled>Select fuel level</option>
                                                    {Array.from({ length: 9 }, (_, level) => (
                                                        <option key={level} value={level}>{level}/8</option>
                                                    ))}
                                                </select>
                                                <InputError message={errors.fuel_level} />
                                            </div>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="return-condition">Return condition and damage</Label>
                                            <Textarea id="return-condition" name="damage_notes" maxLength={5000} />
                                            <InputError message={errors.damage_notes} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="return-notes">Return notes (optional)</Label>
                                            <Textarea id="return-notes" name="notes" maxLength={5000} />
                                            <InputError message={errors.notes} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="return-photos">Inspection photos (at least one)</Label>
                                            <Input
                                                id="return-photos"
                                                name="photos[]"
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                multiple
                                                required
                                            />
                                            <InputError message={errors.photos} />
                                            {Object.entries(errors)
                                                .filter(([field]) => field.startsWith('photos.'))
                                                .map(([field, message]) => (
                                                    <InputError key={field} message={message} />
                                                ))}
                                        </div>

                                        <div className="grid gap-3">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <h3 className="font-medium">Itemized damage, fuel, cleaning, or other charges</h3>
                                                <Button type="button" variant="outline" onClick={addChargeRow}>Add charge</Button>
                                            </div>
                                            {chargeRows.map((row) => (
                                                <div key={row} className="grid gap-3 rounded-md border p-3 sm:grid-cols-2">
                                                    <div className="grid gap-2">
                                                        <Label htmlFor={`charge-type-${row}`}>Charge type</Label>
                                                        <select
                                                            id={`charge-type-${row}`}
                                                            name={`charges[${row}][charge_type]`}
                                                            required
                                                            defaultValue="damage"
                                                            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                                        >
                                                            <option value="fuel">Fuel</option>
                                                            <option value="damage">Damage</option>
                                                            <option value="cleaning">Cleaning</option>
                                                            <option value="other">Other</option>
                                                        </select>
                                                        <InputError message={errors[`charges.${row}.charge_type`]} />
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor={`charge-amount-${row}`}>Amount (PHP)</Label>
                                                        <Input
                                                            id={`charge-amount-${row}`}
                                                            name={`charges[${row}][amount]`}
                                                            type="number"
                                                            min="0.01"
                                                            step="0.01"
                                                            required
                                                        />
                                                        <InputError message={errors[`charges.${row}.amount`]} />
                                                    </div>
                                                    <div className="grid gap-2 sm:col-span-2">
                                                        <Label htmlFor={`charge-description-${row}`}>Description</Label>
                                                        <Input
                                                            id={`charge-description-${row}`}
                                                            name={`charges[${row}][description]`}
                                                            maxLength={500}
                                                            required
                                                        />
                                                        <InputError message={errors[`charges.${row}.description`]} />
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        className="sm:col-span-2"
                                                        onClick={() => setChargeRows((rows) => rows.filter((item) => item !== row))}
                                                    >
                                                        Remove charge
                                                    </Button>
                                                </div>
                                            ))}
                                            <InputError message={errors.charges} />
                                        </div>

                                        <div className="grid gap-2 rounded-md bg-muted/50 p-3">
                                            <p className="font-medium">Security deposit held: PHP {securityDepositHeldAmount}</p>
                                            <Label htmlFor="deposit-refund-method">Refund method (if a balance remains)</Label>
                                            <select
                                                id="deposit-refund-method"
                                                name="deposit_refund_method"
                                                defaultValue=""
                                                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="">Select if refunding</option>
                                                <option value="cash">Cash</option>
                                                <option value="bank_transfer">Bank transfer</option>
                                                <option value="e_wallet">E-wallet</option>
                                                <option value="other">Other</option>
                                            </select>
                                            <Label htmlFor="deposit-refund-reference">Refund reference (optional)</Label>
                                            <Input id="deposit-refund-reference" name="deposit_refund_reference" maxLength={100} />
                                            <InputError message={errors.deposit_refund_method} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="return-charge-payment">Excess charge collected now (optional, PHP)</Label>
                                            <Input
                                                id="return-charge-payment"
                                                name="charge_payment_amount"
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                            />
                                            <Label htmlFor="return-charge-payment-method">Collection method</Label>
                                            <select
                                                id="return-charge-payment-method"
                                                name="charge_payment_method"
                                                defaultValue=""
                                                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="">Select if collecting</option>
                                                <option value="cash">Cash</option>
                                                <option value="bank_transfer">Bank transfer</option>
                                                <option value="e_wallet">E-wallet</option>
                                                <option value="other">Other</option>
                                            </select>
                                            <Label htmlFor="return-charge-payment-reference">Collection reference (optional)</Label>
                                            <Input id="return-charge-payment-reference" name="charge_payment_reference" maxLength={100} />
                                            <InputError message={errors.charge_payment_amount} />
                                            <InputError message={errors.charge_payment_method} />
                                        </div>

                                        <InputError message={errors.payment} />
                                        <InputError message={errors.reservation} />
                                        <Button type="submit" disabled={processing}>
                                            {processing ? 'Recording return...' : 'Record return and complete rental'}
                                        </Button>
                                    </>
                                )}
                            </Form>
                        )}

                        {reservation.charges.length > 0 && (
                            <div className="grid gap-3">
                                <h2 className="font-semibold">Recorded charges</h2>
                                {reservation.charges.map((charge) => (
                                    <div key={charge.id} className="grid gap-1 rounded-md border p-3 text-sm">
                                        <p className="font-medium capitalize">{charge.charge_type} · PHP {charge.amount}</p>
                                        <p>{charge.description}</p>
                                        <p className="text-muted-foreground">Recorded by {charge.created_by} · {charge.charged_at}</p>
                                        {charge.deposit_deductions.map((deduction, index) => (
                                            <p key={`${charge.id}-deduction-${index}`} className="text-muted-foreground">
                                                Deposit deduction: PHP {deduction.amount} · recorded by {deduction.recorded_by}
                                            </p>
                                        ))}
                                    </div>
                                ))}
                                <p className="font-medium">Outstanding return charges: PHP {outstandingChargeAmount}</p>
                            </div>
                        )}

                        {canRecordChargePayment && (
                            <Form
                                {...storeChargePayment.form({ reservation: reservation.id })}
                                className="grid gap-3 rounded-lg border p-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <h2 className="font-semibold">
                                            Collect outstanding charges (up to PHP {outstandingChargeAmount})
                                        </h2>
                                        <div className="grid gap-2">
                                            <Label htmlFor="outstanding-charge-amount">Amount collected (PHP)</Label>
                                            <Input
                                                id="outstanding-charge-amount"
                                                name="amount"
                                                type="number"
                                                min="0.01"
                                                max={outstandingChargeAmount}
                                                step="0.01"
                                                required
                                            />
                                            <InputError message={errors.amount} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="outstanding-charge-method">Payment method</Label>
                                            <select
                                                id="outstanding-charge-method"
                                                name="method"
                                                required
                                                defaultValue=""
                                                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                            >
                                                <option value="" disabled>Select method</option>
                                                <option value="cash">Cash</option>
                                                <option value="bank_transfer">Bank transfer</option>
                                                <option value="e_wallet">E-wallet</option>
                                                <option value="other">Other</option>
                                            </select>
                                            <InputError message={errors.method} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="outstanding-charge-reference">Reference (optional)</Label>
                                            <Input id="outstanding-charge-reference" name="reference" maxLength={100} />
                                            <InputError message={errors.reference} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="outstanding-charge-notes">Notes (optional)</Label>
                                            <Textarea id="outstanding-charge-notes" name="notes" maxLength={500} />
                                            <InputError message={errors.notes} />
                                        </div>
                                        <InputError message={errors.payment} />
                                        <Button type="submit" disabled={processing}>Record charge payment</Button>
                                    </>
                                )}
                            </Form>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>Payments</CardTitle></CardHeader>
                    <CardContent className="grid gap-5">
                        <p className="text-sm text-muted-foreground">
                            Down payment recorded: PHP {downPaymentPaidAmount}
                        </p>
                        {(canRecordDownPayment || Number(refundableDownPaymentAmount) > 0) && (
                            <Form
                                {...storeReservationPayment.form({ reservation: reservation.id })}
                                className="grid gap-3 rounded-lg border p-4"
                            >
                                {({ errors, processing }) => {
                                    const isRefund = !canRecordDownPayment;

                                    return (
                                        <>
                                            <h2 className="font-semibold">
                                                {isRefund ? 'Record eligible down-payment refund' : 'Record down payment'}
                                            </h2>
                                            <input
                                                type="hidden"
                                                name="kind"
                                                value={isRefund ? 'refund' : 'down_payment'}
                                            />
                                            <div className="grid gap-2">
                                                <Label htmlFor="payment-amount">
                                                    {isRefund
                                                        ? `Refund amount (up to PHP ${refundableDownPaymentAmount})`
                                                        : `Full down-payment amount (PHP ${reservation.down_payment_amount_snapshot})`}
                                                </Label>
                                                <Input
                                                    id="payment-amount"
                                                    name="amount"
                                                    type="number"
                                                    min="0.01"
                                                    step="0.01"
                                                    max={isRefund
                                                        ? refundableDownPaymentAmount
                                                        : reservation.down_payment_amount_snapshot}
                                                    defaultValue={isRefund
                                                        ? refundableDownPaymentAmount
                                                        : reservation.down_payment_amount_snapshot}
                                                    required
                                                />
                                                <InputError message={errors.amount} />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="payment-method">Payment method</Label>
                                                <select
                                                    id="payment-method"
                                                    name="method"
                                                    className="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
                                                    required
                                                >
                                                    <option value="cash">Cash</option>
                                                    <option value="bank_transfer">Bank transfer</option>
                                                    <option value="e_wallet">E-wallet</option>
                                                    <option value="other">Other</option>
                                                </select>
                                                <InputError message={errors.method} />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="payment-reference">Reference (optional)</Label>
                                                <Input
                                                    id="payment-reference"
                                                    name="reference"
                                                    maxLength={100}
                                                />
                                                <InputError message={errors.reference} />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="payment-notes">Notes (optional)</Label>
                                                <Textarea
                                                    id="payment-notes"
                                                    name="notes"
                                                    maxLength={500}
                                                />
                                                <InputError message={errors.notes} />
                                            </div>
                                            <InputError message={errors.payment} />
                                            <Button type="submit" disabled={processing}>
                                                {isRefund ? 'Record refund' : 'Record full down payment'}
                                            </Button>
                                        </>
                                    );
                                }}
                            </Form>
                        )}
                        {canCancelByBusiness && (
                            <Form
                                {...cancelReservationByBusiness.form({ reservation: reservation.id })}
                                className="grid gap-3 rounded-lg border border-destructive/40 p-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <h2 className="font-semibold">Cancel reservation for business reasons</h2>
                                        <div className="grid gap-2">
                                            <Label htmlFor="business-cancellation-reason">Reason</Label>
                                            <Textarea
                                                id="business-cancellation-reason"
                                                name="reason"
                                                required
                                                maxLength={500}
                                            />
                                            <InputError message={errors.reason} />
                                        </div>
                                        <InputError message={errors.reservation} />
                                        <Button type="submit" variant="destructive" disabled={processing}>
                                            Cancel reservation
                                        </Button>
                                    </>
                                )}
                            </Form>
                        )}
                        {reservation.payments.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No payments have been recorded.</p>
                        ) : (
                            <div className="grid gap-3">
                                {reservation.payments.map((payment) => (
                                    <div key={payment.id} className="flex flex-wrap justify-between gap-2 border-b pb-3 last:border-0 last:pb-0">
                                        <div className="grid gap-1">
                                            <span className="font-medium capitalize">{payment.kind.replaceAll('_', ' ')}</span>
                                            <span className="text-sm text-muted-foreground">
                                                {payment.method.replaceAll('_', ' ')} · {payment.paid_at} · recorded by {payment.recorded_by}
                                                {payment.reference ? ` · Ref: ${payment.reference}` : ''}
                                            </span>
                                            {payment.notes && <span className="text-sm text-muted-foreground">{payment.notes}</span>}
                                        </div>
                                        <span className="font-medium">PHP {payment.amount}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>Customer transfer proofs</CardTitle></CardHeader>
                    <CardContent className="grid gap-4">
                        {reservation.payment_submissions.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No customer transfer proofs have been submitted.</p>
                        ) : (
                            reservation.payment_submissions.map((submission) => (
                                <div key={submission.id} className="grid gap-3 rounded-md border p-4">
                                    <div className="grid gap-1 text-sm">
                                        <p className="font-medium">
                                            {submission.method.replaceAll('_', ' ')} · PHP {submission.amount} · {submission.status}
                                        </p>
                                        <p>Reference: {submission.reference}</p>
                                        <p className="text-muted-foreground">
                                            Submitted by {submission.submitted_by} · {submission.submitted_at}
                                        </p>
                                        {submission.reviewed_by && (
                                            <p className="text-muted-foreground">
                                                Reviewed by {submission.reviewed_by}
                                                {submission.reviewed_at ? ` · ${submission.reviewed_at}` : ''}
                                            </p>
                                        )}
                                        {submission.rejection_reason && (
                                            <p className="text-destructive">{submission.rejection_reason}</p>
                                        )}
                                        <a className="w-fit underline" href={submission.proof_url}>Download receipt</a>
                                    </div>

                                    {submission.status === 'pending' && reservation.status === 'awaiting_down_payment' && (
                                        <div className="grid gap-3 border-t pt-3">
                                            <p className="text-sm text-muted-foreground">
                                                Confirm the transfer in the company's GCash or bank account before approving. An uploaded receipt alone does not prove funds arrived.
                                            </p>
                                            <Form
                                                {...approvePaymentSubmission.form({
                                                    reservation: reservation.id,
                                                    paymentSubmission: submission.id,
                                                })}
                                            >
                                                {({ errors, processing }) => (
                                                    <div className="grid gap-2">
                                                        <InputError message={errors.payment_submission} />
                                                        <Button type="submit" disabled={processing}>
                                                            Verify funds and record down payment
                                                        </Button>
                                                    </div>
                                                )}
                                            </Form>
                                            <Form
                                                {...rejectPaymentSubmission.form({
                                                    reservation: reservation.id,
                                                    paymentSubmission: submission.id,
                                                })}
                                                className="grid gap-3"
                                            >
                                                {({ errors, processing }) => (
                                                    <>
                                                        <div className="grid gap-2">
                                                            <Label htmlFor={`payment-rejection-reason-${submission.id}`}>
                                                                Rejection reason
                                                            </Label>
                                                            <Textarea
                                                                id={`payment-rejection-reason-${submission.id}`}
                                                                name="reason"
                                                                required
                                                                maxLength={500}
                                                            />
                                                            <InputError message={errors.reason} />
                                                            <InputError message={errors.payment_submission} />
                                                        </div>
                                                        <Button type="submit" variant="destructive" disabled={processing}>
                                                            Reject payment proof
                                                        </Button>
                                                    </>
                                                )}
                                            </Form>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>Status history</CardTitle></CardHeader>
                    <CardContent className="grid gap-3">
                        {reservation.status_history.map((entry, index) => (
                            <div key={`${entry.created_at}-${index}`} className="border-l-2 pl-4">
                                <p className="font-medium capitalize">{entry.to_status.replaceAll('_', ' ')}</p>
                                <p className="text-sm text-muted-foreground">
                                    {entry.created_at} {entry.changed_by ? `· ${entry.changed_by}` : ''}
                                </p>
                                {entry.reason && <p className="mt-1 text-sm">{entry.reason}</p>}
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </main>
        </>
    );
}
