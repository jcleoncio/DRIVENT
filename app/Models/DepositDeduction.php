<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DepositDeduction extends Model
{
    protected $fillable = [
        'reservation_id',
        'charge_id',
        'recorded_by',
        'amount',
        'deducted_at',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'deducted_at' => 'datetime',
        ];
    }

    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
    }

    public function charge(): BelongsTo
    {
        return $this->belongsTo(ReservationCharge::class, 'charge_id');
    }

    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
