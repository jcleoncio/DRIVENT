<?php

use App\Models\Reservation;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleBookingBlock;
use App\Models\VehicleCategory;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->withoutVite();
    Role::findOrCreate('staff', 'web');
});

test('staff dashboard reports pickups and keeps overdue active rentals unavailable', function () {
    $this->travelTo('2030-04-10 08:00:00');
    $staff = User::factory()->create();
    $staff->assignRole('staff');
    $customer = User::factory()->create();
    $category = VehicleCategory::create([
        'name' => 'Dashboard category',
        'slug' => 'dashboard-category',
        'default_daily_rate' => '1000.00',
        'default_security_deposit' => '3000.00',
    ]);
    $overdueVehicle = createDashboardVehicle($category, 'DB-1001');
    $pickupVehicle = createDashboardVehicle($category, 'DB-1002');
    $tomorrowPickupVehicle = createDashboardVehicle($category, 'DB-1003');

    $overdueReservation = createDashboardReservation(
        $overdueVehicle,
        $customer,
        'active',
        '2030-04-08 09:00:00',
        '2030-04-09 09:00:00',
    );
    VehicleBookingBlock::create([
        'reservation_id' => $overdueReservation->id,
        'vehicle_id' => $overdueVehicle->id,
        'blocked_start_at' => '2030-04-08 09:00:00',
        'blocked_end_at' => '2030-04-09 12:00:00',
    ]);

    $pickupReservation = createDashboardReservation(
        $pickupVehicle,
        $customer,
        'confirmed',
        '2030-04-10 10:00:00',
        '2030-04-11 10:00:00',
    );
    VehicleBookingBlock::create([
        'reservation_id' => $pickupReservation->id,
        'vehicle_id' => $pickupVehicle->id,
        'blocked_start_at' => '2030-04-10 10:00:00',
        'blocked_end_at' => '2030-04-11 13:00:00',
    ]);

    $midnightPickup = createDashboardReservation(
        $tomorrowPickupVehicle,
        $customer,
        'confirmed',
        '2030-04-11 00:00:00',
        '2030-04-11 01:00:00',
    );

    $this->actingAs($staff)
        ->get(route('staff.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/dashboard')
            ->where('metrics.pickups_today', 1)
            ->where('metrics.active_rentals', 1)
            ->where('metrics.overdue_returns', 1)
            ->where('metrics.ready_vehicles', 2)
            ->has('upcomingPickups', 2)
            ->where('upcomingPickups.0.id', $pickupReservation->id)
            ->where('upcomingPickups.1.id', $midnightPickup->id));
});

function createDashboardVehicle(VehicleCategory $category, string $plateNumber): Vehicle
{
    return Vehicle::create([
        'category_id' => $category->id,
        'name' => 'Dashboard sedan',
        'plate_number' => $plateNumber,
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
}

function createDashboardReservation(
    Vehicle $vehicle,
    User $customer,
    string $status,
    string $pickupAt,
    string $returnAt,
): Reservation {
    return Reservation::create([
        'customer_id' => $customer->id,
        'vehicle_id' => $vehicle->id,
        'status' => $status,
        'pickup_at' => $pickupAt,
        'expected_return_at' => $returnAt,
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
