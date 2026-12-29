<?php

use App\Models\RentalEvent;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleBookingBlock;
use App\Models\VehicleCategory;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->withoutVite();
});

test('guests can view the home page and public vehicle details', function () {
    $vehicle = createCatalogVehicle();

    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->has('featuredVehicles', 1));

    $this->get(route('vehicles.show', $vehicle))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('vehicles/show')
            ->where('vehicle.id', $vehicle->id)
            ->where('canBook', false));
});

test('the public catalog excludes non-rentable and soft-deleted vehicles and private identifiers', function () {
    $available = createCatalogVehicle(null, [
        'name' => 'Public sedan',
        'plate_number' => 'PRIVATE-PLATE-001',
        'vin' => 'PRIVATE-VIN-001',
    ]);
    $maintenance = createCatalogVehicle(null, ['status' => 'maintenance']);
    $retired = createCatalogVehicle(null, ['status' => 'retired']);
    createCatalogVehicle(null, ['name' => 'Deleted car'])->delete();

    $this->get(route('vehicles.index'))
        ->assertOk()
        ->assertDontSee('PRIVATE-PLATE-001')
        ->assertDontSee('PRIVATE-VIN-001')
        ->assertInertia(fn (Assert $page) => $page
            ->component('vehicles/index')
            ->has('vehicles.data', 1)
            ->where('vehicles.data.0.id', $available->id)
            ->where('vehicles.data.0.name', 'Public sedan'));

    $this->get(route('vehicles.show', $available))
        ->assertOk()
        ->assertDontSee('PRIVATE-PLATE-001')
        ->assertDontSee('PRIVATE-VIN-001');

    $this->get(route('vehicles.show', $maintenance))->assertNotFound();
    $this->get(route('vehicles.show', $retired))->assertNotFound();
});

test('customers can search by category, transmission, seats, and daily price', function () {
    $category = createCatalogCategory('Family cars');
    $match = createCatalogVehicle($category, [
        'name' => 'Matching family car',
        'transmission' => 'automatic',
        'seats' => 7,
        'daily_rate' => '1800.00',
    ]);
    createCatalogVehicle(createCatalogCategory('City cars'), [
        'transmission' => 'manual',
        'seats' => 4,
        'daily_rate' => '900.00',
    ]);

    $this->get(route('vehicles.index', [
        'category_id' => $category->id,
        'transmission' => 'automatic',
        'seats' => 7,
        'min_price' => '1700.00',
        'max_price' => '1900.00',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('vehicles.data', 1)
            ->where('vehicles.data.0.id', $match->id));
});

test('the public catalog paginates its results', function () {
    for ($vehicleNumber = 1; $vehicleNumber <= 13; $vehicleNumber++) {
        createCatalogVehicle();
    }

    $this->get(route('vehicles.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('vehicles.data', 12)
            ->where('vehicles.total', 13));
});

test('catalog rejects an incomplete pickup and return period', function () {
    $this->travelTo('2030-04-10 08:00:00');

    $this->get(route('vehicles.index', [
        'pickup_at' => '2030-04-11T09:00',
    ]))
        ->assertRedirect()
        ->assertSessionHasErrors('return_at');
});

test('a booking block excludes overlapping requested dates', function () {
    $this->travelTo('2030-04-10 08:00:00');
    $vehicle = createCatalogVehicle();
    $customer = User::factory()->create();
    $reservation = createCatalogReservation(
        $vehicle,
        $customer,
        'confirmed',
        '2030-04-10 09:00:00',
        '2030-04-10 12:00:00',
    );
    VehicleBookingBlock::create([
        'reservation_id' => $reservation->id,
        'vehicle_id' => $vehicle->id,
        'blocked_start_at' => '2030-04-10 09:00:00',
        'blocked_end_at' => '2030-04-10 15:00:00',
    ]);

    $this->get(route('vehicles.index', [
        'pickup_at' => '2030-04-10T14:00',
        'return_at' => '2030-04-10T16:00',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->has('vehicles.data', 0));

    $this->get(route('vehicles.show', [
        'vehicle' => $vehicle,
        'pickup_at' => '2030-04-10T14:00',
        'return_at' => '2030-04-10T16:00',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('availability', false));
});

test('a booking block does not overlap a pickup exactly at its end', function () {
    $this->travelTo('2030-04-10 08:00:00');
    $vehicle = createCatalogVehicle();
    $customer = User::factory()->create();
    $reservation = createCatalogReservation(
        $vehicle,
        $customer,
        'confirmed',
        '2030-04-10 09:00:00',
        '2030-04-10 12:00:00',
    );
    VehicleBookingBlock::create([
        'reservation_id' => $reservation->id,
        'vehicle_id' => $vehicle->id,
        'blocked_start_at' => '2030-04-10 09:00:00',
        'blocked_end_at' => '2030-04-10 15:00:00',
    ]);

    $this->get(route('vehicles.index', [
        'pickup_at' => '2030-04-10T15:00',
        'return_at' => '2030-04-10T16:00',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('vehicles.data', 1)
            ->where('vehicles.data.0.id', $vehicle->id));
});

test('an overdue active rental blocks until its return is recorded', function () {
    $this->travelTo('2030-04-10 14:00:00');
    $vehicle = createCatalogVehicle();
    $customer = User::factory()->create();
    $reservation = createCatalogReservation(
        $vehicle,
        $customer,
        'active',
        '2030-04-10 08:00:00',
        '2030-04-10 12:00:00',
    );
    VehicleBookingBlock::create([
        'reservation_id' => $reservation->id,
        'vehicle_id' => $vehicle->id,
        'blocked_start_at' => '2030-04-10 08:00:00',
        'blocked_end_at' => '2030-04-10 15:00:00',
    ]);

    $search = [
        'pickup_at' => '2030-04-10T17:00',
        'return_at' => '2030-04-10T18:00',
    ];

    $this->get(route('vehicles.index', $search))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->has('vehicles.data', 0));

    RentalEvent::create([
        'reservation_id' => $reservation->id,
        'recorded_by' => $customer->id,
        'event_type' => 'return',
        'occurred_at' => now(),
        'odometer' => 12000,
        'fuel_level' => 6,
    ]);

    $this->get(route('vehicles.index', $search))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('vehicles.data', 1)
            ->where('vehicles.data.0.id', $vehicle->id));
});

test('a pending reservation without a block does not make the car unavailable', function () {
    $this->travelTo('2030-04-10 08:00:00');
    $vehicle = createCatalogVehicle();
    $customer = User::factory()->create();
    createCatalogReservation(
        $vehicle,
        $customer,
        'pending',
        '2030-04-10 09:00:00',
        '2030-04-10 12:00:00',
    );

    $this->get(route('vehicles.index', [
        'pickup_at' => '2030-04-10T10:00',
        'return_at' => '2030-04-10T11:00',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('vehicles.data', 1)
            ->where('vehicles.data.0.id', $vehicle->id));
});

test('an authenticated customer sees the placeholder booking action', function () {
    $customer = User::factory()->create();
    Role::findOrCreate('customer', 'web');
    $customer->assignRole('customer');

    $this->actingAs($customer)
        ->get(route('vehicles.show', createCatalogVehicle()))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('canBook', true));
});

function createCatalogCategory(string $name = 'Catalog class'): VehicleCategory
{
    return VehicleCategory::create([
        'name' => $name,
        'slug' => str($name)->slug(),
        'default_daily_rate' => '1200.00',
        'default_security_deposit' => '5000.00',
    ]);
}

function createCatalogVehicle(
    ?VehicleCategory $category = null,
    array $attributes = [],
): Vehicle {
    static $vehicleNumber = 0;
    $vehicleNumber++;

    $category ??= createCatalogCategory("Catalog class {$vehicleNumber}");

    return Vehicle::create(array_merge([
        'category_id' => $category->id,
        'name' => "Catalog vehicle {$vehicleNumber}",
        'plate_number' => "CAT-{$vehicleNumber}",
        'vin' => null,
        'make' => 'Toyota',
        'model' => 'Corolla',
        'year' => 2025,
        'color' => 'White',
        'seats' => 5,
        'transmission' => 'automatic',
        'current_mileage' => 1000,
        'status' => 'available',
        'daily_rate' => '1200.00',
        'security_deposit' => '5000.00',
    ], $attributes));
}

function createCatalogReservation(
    Vehicle $vehicle,
    User $customer,
    string $status,
    string $pickupAt,
    string $expectedReturnAt,
): Reservation {
    return Reservation::create([
        'customer_id' => $customer->id,
        'vehicle_id' => $vehicle->id,
        'status' => $status,
        'pickup_at' => $pickupAt,
        'expected_return_at' => $expectedReturnAt,
        'rented_periods' => 1,
        'customer_age_at_booking' => 30,
        'rental_fee' => '1200.00',
        'daily_rate_snapshot' => '1200.00',
        'down_payment_percent_snapshot' => '20.00',
        'down_payment_amount_snapshot' => '240.00',
        'security_deposit_snapshot' => '5000.00',
        'minimum_age_snapshot' => 21,
        'down_payment_due_hours_snapshot' => 24,
        'cancellation_refund_hours_snapshot' => 48,
        'no_show_after_hours_snapshot' => 24,
        'pickup_grace_minutes_snapshot' => 30,
        'hourly_late_fee_snapshot' => '100.00',
        'extra_day_threshold_hours_snapshot' => 6,
        'vehicle_gap_hours_snapshot' => 3,
    ]);
}
