<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Reservation extends Model
{
    public const STATUSES = [
        'pending',
        'awaiting_down_payment',
        'confirmed',
        'active',
        'completed',
        'rejected',
        'cancelled',
        'expired',
        'no_show',
    ];

    protected $fillable = [
        'customer_id',
        'vehicle_id',
        'status',
        'pickup_at',
        'expected_return_at',
        'rented_periods',
        'customer_age_at_booking',
        'rental_fee',
        'daily_rate_snapshot',
        'down_payment_percent_snapshot',
        'down_payment_amount_snapshot',
        'security_deposit_snapshot',
        'minimum_age_snapshot',
        'down_payment_due_hours_snapshot',
        'cancellation_refund_hours_snapshot',
        'no_show_after_hours_snapshot',
        'pickup_grace_minutes_snapshot',
        'hourly_late_fee_snapshot',
        'extra_day_threshold_hours_snapshot',
        'vehicle_gap_hours_snapshot',
        'down_payment_due_at',
        'approved_at',
        'approved_by',
        'rejected_at',
        'cancelled_at',
        'expired_at',
        'completed_at',
        'acted_by',
        'cancellation_reason',
    ];

    protected function casts(): array
    {
        return [
            'pickup_at' => 'datetime',
            'expected_return_at' => 'datetime',
            'rented_periods' => 'integer',
            'customer_age_at_booking' => 'integer',
            'rental_fee' => 'decimal:2',
            'daily_rate_snapshot' => 'decimal:2',
            'down_payment_percent_snapshot' => 'decimal:2',
            'down_payment_amount_snapshot' => 'decimal:2',
            'security_deposit_snapshot' => 'decimal:2',
            'minimum_age_snapshot' => 'integer',
            'down_payment_due_hours_snapshot' => 'integer',
            'cancellation_refund_hours_snapshot' => 'integer',
            'no_show_after_hours_snapshot' => 'integer',
            'pickup_grace_minutes_snapshot' => 'integer',
            'hourly_late_fee_snapshot' => 'decimal:2',
            'extra_day_threshold_hours_snapshot' => 'integer',
            'vehicle_gap_hours_snapshot' => 'integer',
            'down_payment_due_at' => 'datetime',
            'approved_at' => 'datetime',
            'rejected_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'expired_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function actedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'acted_by');
    }

    public function bookingBlock(): HasOne
    {
        return $this->hasOne(VehicleBookingBlock::class);
    }

    public function rentalEvents(): HasMany
    {
        return $this->hasMany(RentalEvent::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(ReservationDocument::class);
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(ReservationStatusHistory::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function paymentSubmissions(): HasMany
    {
        return $this->hasMany(PaymentSubmission::class);
    }

    public function charges(): HasMany
    {
        return $this->hasMany(ReservationCharge::class);
    }

    public function depositDeductions(): HasMany
    {
        return $this->hasMany(DepositDeduction::class);
    }

    public function messages(): HasMany
    {
        return $this->hasMany(ReservationMessage::class);
    }
}
