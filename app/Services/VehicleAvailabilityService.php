<?php

namespace App\Services;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;

class VehicleAvailabilityService
{
    /**
     * @param  Builder<\App\Models\Vehicle>  $vehicles
     * @return Builder<\App\Models\Vehicle>
     */
    public function constrainToAvailable(
        Builder $vehicles,
        CarbonInterface $pickupAt,
        CarbonInterface $returnAt,
    ): Builder {
        $blockedEndAt = CarbonImmutable::instance($returnAt)
            ->addHours((int) config('rental.vehicle_gap_hours'));
        $now = now();

        return $vehicles->whereNotExists(function (QueryBuilder $query) use ($blockedEndAt, $pickupAt, $now): void {
            $query->selectRaw('1')
                ->from('vehicle_booking_blocks as booking_blocks')
                ->join('reservations', 'reservations.id', '=', 'booking_blocks.reservation_id')
                ->whereColumn('booking_blocks.vehicle_id', 'vehicles.id')
                ->where('booking_blocks.blocked_start_at', '<', $blockedEndAt)
                ->where(function (QueryBuilder $conflict) use ($pickupAt, $now): void {
                    $conflict->where('booking_blocks.blocked_end_at', '>', $pickupAt)
                        ->orWhere(function (QueryBuilder $overdue) use ($now): void {
                            $overdue->where('reservations.status', 'active')
                                ->where('reservations.expected_return_at', '<', $now)
                                ->whereNotExists(function (QueryBuilder $returnEvent): void {
                                    $returnEvent->selectRaw('1')
                                        ->from('rental_events')
                                        ->whereColumn('rental_events.reservation_id', 'reservations.id')
                                        ->where('rental_events.event_type', 'return');
                                });
                        });
                });
        });
    }
}
