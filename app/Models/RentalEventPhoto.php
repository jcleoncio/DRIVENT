<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RentalEventPhoto extends Model
{
    protected $fillable = [
        'rental_event_id',
        'disk',
        'path',
        'caption',
    ];

    public function rentalEvent(): BelongsTo
    {
        return $this->belongsTo(RentalEvent::class);
    }
}
