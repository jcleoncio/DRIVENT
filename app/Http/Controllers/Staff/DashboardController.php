<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\PaymentSubmission;
use App\Models\Reservation;
use App\Models\Vehicle;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(): Response
    {
        $now = now();
        $weekFromNow = $now->copy()->addDays(7);
        $todayStart = $now->copy()->startOfDay();
        $todayEnd = $todayStart->copy()->addDay();

        $upcomingPickups = Reservation::query()
            ->where('status', 'confirmed')
            ->whereBetween('pickup_at', [$now, $weekFromNow])
            ->with(['customer:id,name', 'vehicle:id,name,make,model'])
            ->orderBy('pickup_at')
            ->limit(6)
            ->get();

        $upcomingReturns = Reservation::query()
            ->where('status', 'active')
            ->whereBetween('expected_return_at', [$now, $weekFromNow])
            ->whereDoesntHave('rentalEvents', fn ($query) => $query->where('event_type', 'return'))
            ->with(['customer:id,name', 'vehicle:id,name,make,model'])
            ->orderBy('expected_return_at')
            ->limit(6)
            ->get();

        $readyVehicleCount = Vehicle::query()
            ->where('status', 'available')
            ->whereDoesntHave('bookingBlocks', function ($query) use ($now): void {
                $query->where(function ($activeBlock) use ($now): void {
                    $activeBlock->where('blocked_start_at', '<=', $now)
                        ->where('blocked_end_at', '>', $now);
                })->orWhereHas('reservation', function ($reservation) use ($now): void {
                    $reservation->where('status', 'active')
                        ->where('expected_return_at', '<', $now)
                        ->whereDoesntHave(
                            'rentalEvents',
                            fn ($event) => $event->where('event_type', 'return'),
                        );
                });
            })
            ->count();

        return Inertia::render('staff/dashboard', [
            'today' => $now->toDateString(),
            'metrics' => [
                'pickups_today' => Reservation::query()
                    ->where('status', 'confirmed')
                    ->where('pickup_at', '>=', $todayStart)
                    ->where('pickup_at', '<', $todayEnd)
                    ->count(),
                'active_rentals' => Reservation::query()->where('status', 'active')->count(),
                'overdue_returns' => Reservation::query()
                    ->where('status', 'active')
                    ->where('expected_return_at', '<', $now)
                    ->whereDoesntHave('rentalEvents', fn ($query) => $query->where('event_type', 'return'))
                    ->count(),
                'ready_vehicles' => $readyVehicleCount,
                'pending_requests' => Reservation::query()->where('status', 'pending')->count(),
                'payment_proofs_to_review' => PaymentSubmission::query()
                    ->where('status', 'pending')
                    ->count(),
            ],
            'upcomingPickups' => $upcomingPickups->map(fn (Reservation $reservation): array => [
                'id' => $reservation->id,
                'pickup_at' => $reservation->pickup_at->toDateTimeString(),
                'customer' => $reservation->customer->name,
                'vehicle' => $reservation->vehicle->name,
                'vehicle_details' => "{$reservation->vehicle->make} {$reservation->vehicle->model}",
            ])->all(),
            'upcomingReturns' => $upcomingReturns->map(fn (Reservation $reservation): array => [
                'id' => $reservation->id,
                'return_at' => $reservation->expected_return_at->toDateTimeString(),
                'customer' => $reservation->customer->name,
                'vehicle' => $reservation->vehicle->name,
                'vehicle_details' => "{$reservation->vehicle->make} {$reservation->vehicle->model}",
            ])->all(),
        ]);
    }
}
