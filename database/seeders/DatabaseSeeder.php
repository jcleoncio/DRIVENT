<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;
use InvalidArgumentException;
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

        $adminName = config('rental.admin.name');
        $adminEmail = config('rental.admin.email');
        $adminPassword = config('rental.admin.password');

        if (! is_string($adminName) || $adminName === ''
            || ! is_string($adminEmail) || $adminEmail === ''
            || ! is_string($adminPassword) || $adminPassword === '') {
            throw new InvalidArgumentException(
                'Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD before seeding the administrator account.',
            );
        }

        $admin = User::updateOrCreate(
            ['email' => Str::lower($adminEmail)],
            [
                'name' => $adminName,
                'password' => $adminPassword,
            ],
        );

        $admin->forceFill(['email_verified_at' => now()])->save();
        $admin->syncRoles(['admin']);
    }
}
