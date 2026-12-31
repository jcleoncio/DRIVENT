<?php

use App\Http\Controllers\Admin\RentalSettingsController;
use App\Http\Controllers\Admin\ReportController;
use App\Http\Controllers\Admin\StaffAccountController;
use App\Http\Controllers\Admin\VehicleCategoryController;
use App\Http\Controllers\Customer\ReservationController as CustomerReservationController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\PaymentProofController;
use App\Http\Controllers\PaymentSubmissionProofController;
use App\Http\Controllers\PublicVehicleController;
use App\Http\Controllers\RentalEventPhotoController;
use App\Http\Controllers\ReservationDocumentController;
use App\Http\Controllers\Staff\DashboardController as StaffDashboardController;
use App\Http\Controllers\Staff\ReservationController as StaffReservationController;
use App\Http\Controllers\VehicleController;
use Illuminate\Support\Facades\Route;

Route::get('/', [PublicVehicleController::class, 'home'])->name('home');
Route::get('vehicles', [PublicVehicleController::class, 'index'])->name('vehicles.index');
Route::get('vehicles/{vehicle}', [PublicVehicleController::class, 'show'])->name('vehicles.show');

Route::middleware(['auth'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');

    Route::get('reservation-documents/{document}', [ReservationDocumentController::class, 'show'])
        ->name('reservation-documents.show');
});

Route::middleware(['auth'])->get(
    'payment-submission-proofs/{paymentSubmission}',
    [PaymentSubmissionProofController::class, 'show'],
)->name('payment-submission-proofs.show');
Route::middleware(['auth'])->get(
    'payment-proofs/{payment}',
    [PaymentProofController::class, 'show'],
)->name('payment-proofs.show');
Route::middleware(['auth'])->get(
    'rental-event-photos/{rentalEventPhoto}',
    [RentalEventPhotoController::class, 'show'],
)->name('rental-event-photos.show');

Route::middleware(['auth', 'role:customer'])->group(function () {
    Route::get('my/reservations', [CustomerReservationController::class, 'index'])
        ->name('customer.reservations.index');
    Route::get('my/reservations/{reservation}', [CustomerReservationController::class, 'show'])
        ->name('customer.reservations.show');
    Route::post('vehicles/{vehicle}/reservations', [CustomerReservationController::class, 'store'])
        ->name('customer.reservations.store');
    Route::delete('my/reservations/{reservation}', [CustomerReservationController::class, 'destroy'])
        ->name('customer.reservations.destroy');
    Route::post('my/reservations/{reservation}/payment-submissions', [
        CustomerReservationController::class,
        'storePaymentProof',
    ])->name('customer.reservations.payment-submissions.store');
    Route::post('my/reservations/{reservation}/messages', [
        CustomerReservationController::class,
        'storeMessage',
    ])->name('customer.reservations.messages.store');
});

Route::middleware(['auth', 'role:staff|admin'])->group(function () {
    Route::get('staff/dashboard', StaffDashboardController::class)->name('staff.dashboard');

    Route::prefix('staff/reservations')->name('staff.reservations.')->group(function () {
        Route::get('/', [StaffReservationController::class, 'index'])->name('index');
        Route::get('{reservation}', [StaffReservationController::class, 'show'])->name('show');
        Route::post('{reservation}/approve', [StaffReservationController::class, 'approve'])
            ->name('approve');
        Route::post('{reservation}/reject', [StaffReservationController::class, 'reject'])
            ->name('reject');
        Route::post('{reservation}/payments', [StaffReservationController::class, 'storePayment'])
            ->name('payments.store');
        Route::post('{reservation}/pickup', [StaffReservationController::class, 'recordPickup'])
            ->name('pickup');
        Route::post('{reservation}/return', [StaffReservationController::class, 'recordReturn'])
            ->name('return');
        Route::post('{reservation}/charge-payments', [StaffReservationController::class, 'storeChargePayment'])
            ->name('charge-payments.store');
        Route::post('{reservation}/payment-submissions/{paymentSubmission}/approve', [
            StaffReservationController::class,
            'approvePaymentSubmission',
        ])->scopeBindings()->name('payment-submissions.approve');
        Route::post('{reservation}/payment-submissions/{paymentSubmission}/reject', [
            StaffReservationController::class,
            'rejectPaymentSubmission',
        ])->scopeBindings()->name('payment-submissions.reject');
        Route::post('{reservation}/cancel', [StaffReservationController::class, 'cancelByBusiness'])
            ->name('cancel');
        Route::patch('{reservation}/vehicle', [StaffReservationController::class, 'replaceVehicle'])
            ->name('vehicle.update');
        Route::patch('{reservation}/documents/{document}', [StaffReservationController::class, 'updateDocument'])
            ->scopeBindings()
            ->name('documents.update');
        Route::post('{reservation}/messages', [StaffReservationController::class, 'storeMessage'])
            ->name('messages.store');
        Route::get('{reservation}/archive', [StaffReservationController::class, 'downloadArchive'])
            ->name('archive');
    });
});

Route::middleware(['auth', 'role:admin'])->group(function () {
    Route::get('admin/staff-accounts', [StaffAccountController::class, 'index'])
        ->name('admin.staff-accounts.index');
    Route::post('admin/staff-accounts', [StaffAccountController::class, 'store'])
        ->name('admin.staff-accounts.store');
    Route::patch('admin/staff-accounts/{user}/password', [StaffAccountController::class, 'updatePassword'])
        ->name('admin.staff-accounts.password');
    Route::patch('admin/staff-accounts/{user}/status', [StaffAccountController::class, 'toggleStatus'])
        ->name('admin.staff-accounts.status');
    Route::delete('admin/staff-accounts/{user}', [StaffAccountController::class, 'destroy'])
        ->name('admin.staff-accounts.destroy');

    Route::prefix('admin')->name('admin.')->group(function () {
        Route::get('reports', [ReportController::class, 'index'])
            ->name('reports.index');
        Route::get('settings', [RentalSettingsController::class, 'edit'])
            ->name('settings.edit');
        Route::put('settings', [RentalSettingsController::class, 'update'])
            ->name('settings.update');

        Route::resource('categories', VehicleCategoryController::class)
            ->except('show');

        Route::get('vehicles', [VehicleController::class, 'index'])
            ->name('vehicles.index');
        Route::get('vehicles/create', [VehicleController::class, 'create'])
            ->name('vehicles.create');
        Route::post('vehicles', [VehicleController::class, 'store'])
            ->name('vehicles.store');
        Route::get('vehicles/{vehicle}/edit', [VehicleController::class, 'edit'])
            ->name('vehicles.edit');
        Route::put('vehicles/{vehicle}', [VehicleController::class, 'update'])
            ->name('vehicles.update');
        Route::delete('vehicles/{vehicle}', [VehicleController::class, 'destroy'])
            ->name('vehicles.destroy');
        Route::patch('vehicles/{vehicle}/photos/reorder', [VehicleController::class, 'reorderPhotos'])
            ->name('vehicles.photos.reorder');
        Route::patch('vehicles/{vehicle}/photos/{photo}/order', [VehicleController::class, 'updatePhotoOrder'])
            ->scopeBindings()
            ->name('vehicles.photos.order');
        Route::delete('vehicles/{vehicle}/photos/{photo}', [VehicleController::class, 'destroyPhoto'])
            ->scopeBindings()
            ->name('vehicles.photos.destroy');
    });
});

require __DIR__.'/settings.php';
