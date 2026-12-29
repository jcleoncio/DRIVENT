<?php

use App\Models\AppSetting;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleCategory;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->withoutVite();

    foreach (['customer', 'staff', 'admin'] as $roleName) {
        Role::findOrCreate($roleName, 'web');
    }
});

test('staff cannot view or update business settings', function () {
    $staff = User::factory()->create();
    $staff->assignRole('staff');

    $this->actingAs($staff)
        ->get(route('admin.settings.edit'))
        ->assertForbidden();

    $this->put(route('admin.settings.update'), [])
        ->assertForbidden();
});

test('admin setting changes are persisted without changing existing reservation snapshots', function () {
    $this->travelTo('2030-04-15 12:00:00');
    $admin = User::factory()->create();
    $admin->assignRole('admin');
    $customer = User::factory()->create();
    $category = VehicleCategory::create([
        'name' => 'Settings category',
        'slug' => 'settings-category',
        'default_daily_rate' => '1000.00',
        'default_security_deposit' => '3000.00',
    ]);
    $vehicle = Vehicle::create([
        'category_id' => $category->id,
        'name' => 'Settings sedan',
        'plate_number' => 'ST-1000',
        'vin' => null,
        'make' => 'Toyota',
        'model' => 'Corolla',
        'year' => 2025,
        'color' => 'White',
        'seats' => 5,
        'transmission' => 'automatic',
        'current_mileage' => 1000,
        'status' => 'available',
        'daily_rate' => '1000.00',
        'security_deposit' => '3000.00',
    ]);
    $reservation = createSettingsReservation($vehicle, $customer);

    $this->actingAs($admin)
        ->put(route('admin.settings.update'), [
            'minimum_age' => 23,
            'vehicle_gap_hours' => 5,
            'down_payment_percent' => '35.00',
            'down_payment_due_hours' => 24,
            'cancellation_refund_hours' => 48,
            'no_show_after_hours' => 3,
            'pickup_grace_minutes' => 60,
            'hourly_late_fee' => '150.00',
            'extra_day_threshold_hours' => 4,
            'gcash_enabled' => false,
            'bank_transfer_enabled' => false,
        ])
        ->assertRedirect(route('admin.settings.edit'));

    expect(AppSetting::query()->where('key', 'vehicle_gap_hours')->firstOrFail()->value_json['value'])
        ->toBe(5)
        ->and($reservation->fresh()->vehicle_gap_hours_snapshot)->toBe(3);

    $this->assertDatabaseHas('audit_logs', [
        'actor_id' => $admin->id,
        'action' => 'settings.updated',
    ]);
});

function createSettingsReservation(Vehicle $vehicle, User $customer): Reservation
{
    return Reservation::create([
        'customer_id' => $customer->id,
        'vehicle_id' => $vehicle->id,
        'status' => 'confirmed',
        'pickup_at' => '2030-04-20 09:00:00',
        'expected_return_at' => '2030-04-21 09:00:00',
        'rented_periods' => 1,
        'customer_age_at_booking' => 30,
        'rental_fee' => '1000.00',
        'daily_rate_snapshot' => '1000.00',
        'down_payment_percent_snapshot' => '30.00',
        'down_payment_amount_snapshot' => '300.00',
        'security_deposit_snapshot' => '3000.00',
        'minimum_age_snapshot' => 21,
        'down_payment_due_hours_snapshot' => 24,
        'cancellation_refund_hours_snapshot' => 48,
        'no_show_after_hours_snapshot' => 3,
        'pickup_grace_minutes_snapshot' => 60,
        'hourly_late_fee_snapshot' => '100.00',
        'extra_day_threshold_hours_snapshot' => 4,
        'vehicle_gap_hours_snapshot' => 3,
    ]);
}
