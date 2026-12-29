<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    foreach (['customer', 'staff', 'admin'] as $roleName) {
        Role::findOrCreate($roleName, 'web');
    }
});

test('staff users can visit the staff dashboard', function () {
    $staff = User::factory()->create();
    $staff->assignRole('staff');

    $this->actingAs($staff)
        ->get(route('staff.dashboard'))
        ->assertOk();
});

test('admin users can visit the staff dashboard', function () {
    $admin = User::factory()->create();
    $admin->assignRole('admin');

    $this->actingAs($admin)
        ->get(route('staff.dashboard'))
        ->assertOk();
});

test('customers cannot visit the staff dashboard', function () {
    $customer = User::factory()->create();
    $customer->assignRole('customer');

    $this->actingAs($customer)
        ->get(route('staff.dashboard'))
        ->assertForbidden();
});

test('guests cannot visit the admin staff accounts page', function () {
    $this->get(route('admin.staff-accounts.index'))
        ->assertRedirect(route('login'));
});

test('staff cannot visit the admin staff accounts page', function () {
    $staff = User::factory()->create();
    $staff->assignRole('staff');

    $this->actingAs($staff)
        ->get(route('admin.staff-accounts.index'))
        ->assertForbidden();
});

test('admin staff account list contains only paginated staff and administrators', function () {
    $customer = User::factory()->create(['name' => 'Customer Account']);
    $customer->assignRole('customer');
    $staff = User::factory()->create(['name' => 'Staff Account']);
    $staff->assignRole('staff');
    $admin = User::factory()->create(['name' => 'Admin Account']);
    $admin->assignRole('admin');

    $this->actingAs($admin)
        ->get(route('admin.staff-accounts.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/staff-accounts')
            ->where('users.total', 2)
            ->where('users.data.0.email', $admin->email)
            ->where('users.data.1.email', $staff->email)
            ->missing('users.data.2.email'));
});

test('admin users can create a staff account and assign its role', function () {
    $admin = User::factory()->create();
    $admin->assignRole('admin');
    Notification::fake();

    $response = $this->actingAs($admin)->post(route('admin.staff-accounts.store'), [
        'name' => 'Drivent Staff',
        'email' => 'staff@example.com',
        'password' => 'password123',
        'password_confirmation' => 'password123',
        'role' => 'staff',
    ]);

    $response->assertRedirect(route('admin.staff-accounts.index'));

    $staff = User::where('email', 'staff@example.com')->firstOrFail();

    expect($staff->hasRole('staff'))->toBeTrue()
        ->and($staff->hasRole('admin'))->toBeFalse()
        ->and($staff->hasVerifiedEmail())->toBeFalse();

    Notification::assertSentTo($staff, VerifyEmail::class);
});

test('database seeder provisions the configured verified administrator', function () {
    config(['rental.admin' => [
        'name' => 'Local Admin',
        'email' => 'local-admin@example.test',
        'password' => 'local-admin-password',
    ]]);

    app(DatabaseSeeder::class)->run();

    $admin = User::query()->where('email', 'local-admin@example.test')->firstOrFail();

    expect($admin->hasRole('admin'))
        ->toBeTrue()
        ->and($admin->hasVerifiedEmail())
        ->toBeTrue()
        ->and(Hash::check('local-admin-password', $admin->password))
        ->toBeTrue();
});
