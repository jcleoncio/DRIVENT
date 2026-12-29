<?php

use Laravel\Fortify\Features;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->skipUnlessFortifyHas(Features::registration());
    Role::findOrCreate('customer', 'web');
});

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertOk();
});

test('new users can register', function () {
    $response = $this->post(route('register.store'), [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'phone' => '09123456789',
        'date_of_birth' => '1990-01-01',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));
    $this->assertDatabaseHas('customer_profiles', [
        'phone' => '09123456789',
        'user_id' => auth()->id(),
    ]);
    expect(auth()->user()->hasRole('customer'))->toBeTrue();
});
