<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        foreach (['customer', 'staff', 'admin'] as $roleName) {
            Role::findOrCreate($roleName, 'web');
        }

        if (app()->isLocal()) {
            $this->call(LocalVehicleSeeder::class);
        }

        $adminName = env('ADMIN_NAME');
        $adminEmail = env('ADMIN_EMAIL');
        $adminPassword = env('ADMIN_PASSWORD');

        if (! is_string($adminName) || $adminName === ''
            || ! is_string($adminEmail) || $adminEmail === ''
            || ! is_string($adminPassword) || $adminPassword === '') {
            return;
        }

        $admin = User::updateOrCreate(
            ['email' => Str::lower($adminEmail)],
            [
                'name' => $adminName,
                'password' => $adminPassword,
            ],
        );

        $admin->syncRoles(['admin']);
    }
}
