<?php

use App\Http\Controllers\Admin\StaffAccountController;
use App\Http\Controllers\PublicVehicleController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Admin\VehicleCategoryController;
use App\Http\Controllers\VehicleController;

Route::get('/', [PublicVehicleController::class, 'home'])->name('home');
Route::get('vehicles', [PublicVehicleController::class, 'index'])->name('vehicles.index');
Route::get('vehicles/{vehicle}', [PublicVehicleController::class, 'show'])->name('vehicles.show');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
});

Route::middleware(['auth', 'role:staff|admin'])->group(function () {
    Route::inertia('staff/dashboard', 'staff/dashboard')->name('staff.dashboard');
});

Route::middleware(['auth', 'role:admin'])->group(function () {
    Route::get('admin/staff-accounts', [StaffAccountController::class, 'index'])
        ->name('admin.staff-accounts.index');
    Route::post('admin/staff-accounts', [StaffAccountController::class, 'store'])
        ->name('admin.staff-accounts.store');

    Route::prefix('admin')->name('admin.')->group(function () {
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
        Route::patch('vehicles/{vehicle}/photos/{photo}/order', [VehicleController::class, 'updatePhotoOrder'])
            ->scopeBindings()
            ->name('vehicles.photos.order');
        Route::delete('vehicles/{vehicle}/photos/{photo}', [VehicleController::class, 'destroyPhoto'])
            ->scopeBindings()
            ->name('vehicles.photos.destroy');
    });
});

require __DIR__.'/settings.php';
