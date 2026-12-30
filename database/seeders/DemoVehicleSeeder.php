<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DemoVehicleSeeder extends Seeder
{
    public function run(): void
    {
        // category => [daily rate, deposit]
        $categories = [
            'Sedan' => [1800, 5000],
            'Hatchback' => [1500, 4000],
            'SUV' => [3200, 8000],
            'MPV' => [2800, 7000],
            'Van' => [4000, 10000],
            'Pickup' => [3000, 8000],
        ];

        // category, make, model, seats, transmission
        $vehicles = [
            ['Sedan', 'Toyota', 'Vios', 5, 'automatic'],
            ['Sedan', 'Honda', 'City', 5, 'automatic'],
            ['Sedan', 'Nissan', 'Almera', 5, 'manual'],
            ['Sedan', 'Mitsubishi', 'Mirage G4', 5, 'manual'],
            ['Hatchback', 'Toyota', 'Wigo', 5, 'manual'],
            ['Hatchback', 'Suzuki', 'Swift', 5, 'automatic'],
            ['Hatchback', 'Honda', 'Brio', 5, 'automatic'],
            ['SUV', 'Toyota', 'Fortuner', 7, 'automatic'],
            ['SUV', 'Mitsubishi', 'Montero Sport', 7, 'automatic'],
            ['SUV', 'Ford', 'Everest', 7, 'automatic'],
            ['SUV', 'Nissan', 'Terra', 7, 'manual'],
            ['MPV', 'Toyota', 'Innova', 7, 'manual'],
            ['MPV', 'Mitsubishi', 'Xpander', 7, 'automatic'],
            ['MPV', 'Suzuki', 'Ertiga', 7, 'manual'],
            ['Van', 'Toyota', 'Hiace', 15, 'manual'],
            ['Van', 'Nissan', 'Urvan', 15, 'manual'],
            ['Van', 'Hyundai', 'Staria', 11, 'automatic'],
            ['Pickup', 'Toyota', 'Hilux', 5, 'manual'],
            ['Pickup', 'Ford', 'Ranger', 5, 'automatic'],
            ['Pickup', 'Isuzu', 'D-Max', 5, 'manual'],
        ];

        foreach ($categories as $name => [$rate, $deposit]) {
            if (! DB::table('vehicle_categories')->where('name', $name)->exists()) {
                DB::table('vehicle_categories')->insert([
                    'name' => $name,
                    'slug' => Str::slug($name),
                    'default_daily_rate' => $rate,
                    'default_security_deposit' => $deposit,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }

        foreach ($vehicles as $i => [$category, $make, $model, $seats, $transmission]) {
            [$rate, $deposit] = $categories[$category];

            DB::table('vehicles')->insertOrIgnore([
                'category_id' => DB::table('vehicle_categories')->where('name', $category)->value('id'),
                'name' => "$make $model",
                'plate_number' => sprintf('DEMO-%03d', $i + 1),
                'make' => $make,
                'model' => $model,
                'year' => 2021 + ($i % 5),
                'color' => ['White', 'Silver', 'Black', 'Red', 'Gray'][$i % 5],
                'seats' => $seats,
                'transmission' => $transmission,
                'current_mileage' => 5000 + ($i * 1500),
                'status' => 'available',
                'daily_rate' => $rate,
                'security_deposit' => $deposit,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
