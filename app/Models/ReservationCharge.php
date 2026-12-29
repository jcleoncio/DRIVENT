<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ReservationCharge extends Model
{
    protected $fillable = [
        'reservation_id',
        'created_by',
        'charge_type',
        'description',
        'amount',
        'charged_at',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'charged_at' => 'datetime',
        ];
    }

    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function depositDeductions(): HasMany
    {
        return $this->hasMany(DepositDeduction::class, 'charge_id');
    }
}
