<?php

use App\Models\DepositDeduction;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\ReservationCharge;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleCategory;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->withoutVite();

    foreach (['customer', 'staff', 'admin'] as $roleName) {
        Role::findOrCreate($roleName, 'web');
    }
});

test('staff cannot access admin reports', function () {
    $staff = User::factory()->create();
    $staff->assignRole('staff');

    $this->actingAs($staff)
        ->get(route('admin.reports.index'))
        ->assertForbidden();
});

test('admin report totals include rental payments and deposit deductions less refunds', function () {
    $this->travelTo('2030-04-15 12:00:00');
    $admin = User::factory()->create();
    $admin->assignRole('admin');
    $customer = User::factory()->create();
    $category = VehicleCategory::create([
        'name' => 'Reports category',
        'slug' => 'reports-category',
        'default_daily_rate' => '1000.00',
        'default_security_deposit' => '3000.00',
    ]);
    $vehicle = Vehicle::create([
        'category_id' => $category->id,
        'name' => 'Reports sedan',
        'plate_number' => 'RP-1000',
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
    $reservation = createReportReservation($vehicle, $customer, 'confirmed');

    foreach ([
        ['down_payment', '500.00'],
        ['balance', '1000.00'],
        ['charge_payment', '200.20'],
        ['refund', '300.00'],
        ['security_deposit', '1000.00'],
        ['deposit_refund', '400.00'],
    ] as [$kind, $amount]) {
        Payment::create([
            'reservation_id' => $reservation->id,
            'recorded_by' => $admin->id,
            'kind' => $kind,
            'method' => 'cash',
            'amount' => $amount,
            'paid_at' => '2030-04-15 11:00:00',
        ]);
    }

    Payment::create([
        'reservation_id' => $reservation->id,
        'recorded_by' => $admin->id,
        'kind' => 'down_payment',
        'method' => 'cash',
        'amount' => '50.00',
        'paid_at' => '2030-03-31 23:59:59',
    ]);

    Payment::create([
        'reservation_id' => $reservation->id,
        'recorded_by' => $admin->id,
        'kind' => 'down_payment',
        'method' => 'cash',
        'amount' => '25.00',
        'paid_at' => '2030-05-01 00:00:00',
    ]);

    $charge = ReservationCharge::create([
        'reservation_id' => $reservation->id,
        'created_by' => $admin->id,
        'charge_type' => 'damage',
        'description' => 'Repair charge',
        'amount' => '500.25',
        'charged_at' => '2030-04-15 11:00:00',
    ]);

    DepositDeduction::create([
        'reservation_id' => $reservation->id,
        'charge_id' => $charge->id,
        'recorded_by' => $admin->id,
        'amount' => '100.05',
        'deducted_at' => '2030-04-15 11:00:00',
    ]);

    $this->actingAs($admin)
        ->get(route('admin.reports.index', [
            'from' => '2030-04-01',
            'to' => '2030-04-30',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/reports')
            ->where('report.revenue.rental_payments', '1700.20')
            ->where('report.revenue.deposit_deductions', '100.05')
            ->where('report.revenue.refunds', '300.00')
            ->where('report.revenue.net_revenue', '1500.25')
            ->where('report.outstanding_charges', '200.00')
            ->where('report.reservation_statuses.2.count', 1)
            ->where('report.charges_by_type.0.total', '500.25'));
});

test('admin reports reject a date range whose end precedes its start', function () {
    $admin = User::factory()->create();
    $admin->assignRole('admin');

    $this->actingAs($admin)
        ->from(route('admin.reports.index'))
        ->get(route('admin.reports.index', [
            'from' => '2030-04-02',
            'to' => '2030-04-01',
        ]))
        ->assertRedirect(route('admin.reports.index'))
        ->assertSessionHasErrors('to');
});

test('admin reports calculate scheduled utilization and export the selected period as CSV', function () {
    $this->travelTo('2030-04-15 12:00:00');
    $admin = User::factory()->create();
    $admin->assignRole('admin');
    $customer = User::factory()->create();
    $category = VehicleCategory::create([
        'name' => 'Utilization category',
        'slug' => 'utilization-category',
        'default_daily_rate' => '1000.00',
        'default_security_deposit' => '3000.00',
    ]);
    $vehicle = Vehicle::create([
        'category_id' => $category->id,
        'name' => 'Utilization sedan',
        'plate_number' => 'UT-1000',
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
    createReportReservation($vehicle, $customer, 'confirmed');

    $this->actingAs($admin)
        ->get(route('admin.reports.index', [
            'from' => '2030-04-20',
            'to' => '2030-04-20',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('report.utilization.booked_hours', '15.00')
            ->where('report.utilization.fleet_capacity_hours', '24.00')
            ->where('report.utilization.percent', '62.50')
            ->where('report.utilization.fleet_vehicle_count', 1));

    $download = $this->actingAs($admin)
        ->get(route('admin.reports.index', [
            'from' => '2030-04-20',
            'to' => '2030-04-20',
            'download' => 'csv',
        ]))
        ->assertDownload('drivent-report-2030-04-20-to-2030-04-20.csv');

    expect($download->streamedContent())
        ->toContain('"Fleet utilization percent",62.50')
        ->toContain('"Fleet capacity hours",24.00');
});

function createReportReservation(Vehicle $vehicle, User $customer, string $status): Reservation
{
    return Reservation::create([
        'customer_id' => $customer->id,
        'vehicle_id' => $vehicle->id,
        'status' => $status,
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
