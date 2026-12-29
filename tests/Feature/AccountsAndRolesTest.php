<?php

use App\Models\User;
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

test('admin users can create a staff account and assign its role', function () {
    $admin = User::factory()->create();
    $admin->assignRole('admin');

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
        ->and($staff->hasRole('admin'))->toBeFalse();
});
