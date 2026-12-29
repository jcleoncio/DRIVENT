<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VehicleBookingBlock extends Model
{
    protected $primaryKey = 'reservation_id';

    public $incrementing = false;

    protected $keyType = 'int';

    protected $fillable = [
        'reservation_id',
        'vehicle_id',
        'blocked_start_at',
        'blocked_end_at',
    ];

    protected function casts(): array
    {
        return [
            'blocked_start_at' => 'datetime',
            'blocked_end_at' => 'datetime',
        ];
    }

    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
