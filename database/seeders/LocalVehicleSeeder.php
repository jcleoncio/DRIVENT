<?php

namespace Database\Seeders;

use App\Models\Vehicle;
use App\Models\VehicleCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class LocalVehicleSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->isLocal()) {
            return;
        }

        $categories = [
            'Sedan' => ['rate' => '1800.00', 'deposit' => '5000.00'],
            'SUV' => ['rate' => '2800.00', 'deposit' => '8000.00'],
            'Hatchback' => ['rate' => '1500.00', 'deposit' => '4000.00'],
        ];

        foreach ($categories as $name => $rates) {
            $category = VehicleCategory::updateOrCreate(
                ['slug' => Str::slug($name)],
                [
                    'name' => $name,
                    'default_daily_rate' => $rates['rate'],
                    'default_security_deposit' => $rates['deposit'],
                ],
            );

            $vehicles = match ($name) {
                'Sedan' => [
                    ['name' => 'Sample Sedan', 'plate' => 'ABC-1001', 'make' => 'Toyota', 'model' => 'Vios'],
                ],
                'SUV' => [
                    ['name' => 'Sample SUV', 'plate' => 'ABC-2001', 'make' => 'Mitsubishi', 'model' => 'Montero Sport'],
                ],
                default => [
                    ['name' => 'Sample Hatchback', 'plate' => 'ABC-3001', 'make' => 'Honda', 'model' => 'City Hatchback'],
                ],
            };

            foreach ($vehicles as $vehicle) {
                Vehicle::withTrashed()->updateOrCreate(
                    ['plate_number' => $vehicle['plate']],
                    [
                        'category_id' => $category->id,
                        'name' => $vehicle['name'],
                        'make' => $vehicle['make'],
                        'model' => $vehicle['model'],
                        'year' => now()->year - 1,
                        'seats' => 5,
                        'transmission' => 'automatic',
                        'current_mileage' => 10000,
                        'status' => 'available',
                        'daily_rate' => $rates['rate'],
                        'security_deposit' => $rates['deposit'],
                        'deleted_at' => null,
                    ],
                );
            }
        }
    }
}
