<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class VehicleCategory extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'description',
        'default_daily_rate',
        'default_security_deposit',
    ];

    protected function casts(): array
    {
        return [
            'default_daily_rate' => 'decimal:2',
            'default_security_deposit' => 'decimal:2',
        ];
    }

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class, 'category_id');
    }
}
