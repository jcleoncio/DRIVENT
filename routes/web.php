<?php

use App\Http\Controllers\Admin\StaffAccountController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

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
});

require __DIR__.'/settings.php';
