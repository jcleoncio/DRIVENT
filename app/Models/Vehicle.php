<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Vehicle extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'category_id',
        'name',
        'plate_number',
        'vin',
        'make',
        'model',
        'year',
        'color',
        'seats',
        'transmission',
        'current_mileage',
        'status',
        'daily_rate',
        'security_deposit',
    ];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'seats' => 'integer',
            'current_mileage' => 'integer',
            'daily_rate' => 'decimal:2',
            'security_deposit' => 'decimal:2',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(VehicleCategory::class);
    }

    public function photos(): HasMany
    {
        return $this->hasMany(VehiclePhoto::class)->orderBy('sort_order')->orderBy('id');
    }

    public function bookingBlocks(): HasMany
    {
        return $this->hasMany(VehicleBookingBlock::class);
    }
}
