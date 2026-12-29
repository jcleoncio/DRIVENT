<?php

namespace App\Services;

use App\Models\Vehicle;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\DB;

class VehicleAvailabilityService
{
    public function __construct(
        private readonly RentalSettings $settings,
    ) {}

    /**
     * @param  Builder<Vehicle>  $vehicles
     * @return Builder<Vehicle>
     */
    public function constrainToAvailable(
        Builder $vehicles,
        CarbonInterface $pickupAt,
        CarbonInterface $returnAt,
    ): Builder {
        $blockedEndAt = $this->blockedEndAt($returnAt);
        $now = now();

        return $vehicles->whereNotExists(function (QueryBuilder $query) use ($blockedEndAt, $pickupAt, $now): void {
            $query->selectRaw('1')
                ->from('vehicle_booking_blocks as booking_blocks')
                ->join('reservations', 'reservations.id', '=', 'booking_blocks.reservation_id')
                ->whereColumn('booking_blocks.vehicle_id', 'vehicles.id');

            $this->applyOverlapRules($query, $pickupAt, $blockedEndAt, $now);
        });
    }

    public function hasConflictForVehicle(
        int $vehicleId,
        CarbonInterface $pickupAt,
        CarbonInterface $returnAt,
        ?int $exceptReservationId = null,
        bool $lockForUpdate = false,
    ): bool {
        return $this->hasConflictForWindow(
            $vehicleId,
            $pickupAt,
            $this->blockedEndAt($returnAt),
            $exceptReservationId,
            $lockForUpdate,
        );
    }

    public function hasConflictForBlockedWindow(
        int $vehicleId,
        CarbonInterface $blockedStartAt,
        CarbonInterface $blockedEndAt,
        int $exceptReservationId,
        bool $lockForUpdate = false,
    ): bool {
        return $this->hasConflictForWindow(
            $vehicleId,
            $blockedStartAt,
            $blockedEndAt,
            $exceptReservationId,
            $lockForUpdate,
        );
    }

    private function hasConflictForWindow(
        int $vehicleId,
        CarbonInterface $blockedStartAt,
        CarbonInterface $blockedEndAt,
        ?int $exceptReservationId,
        bool $lockForUpdate,
    ): bool {
        $query = DB::table('vehicle_booking_blocks as booking_blocks')
            ->join('reservations', 'reservations.id', '=', 'booking_blocks.reservation_id')
            ->where('booking_blocks.vehicle_id', $vehicleId)
            ->when(
                $exceptReservationId !== null,
                fn (QueryBuilder $query) => $query->where('booking_blocks.reservation_id', '<>', $exceptReservationId),
            );

        $this->applyOverlapRules($query, $blockedStartAt, $blockedEndAt, now());

        if ($lockForUpdate) {
            return $query->lockForUpdate()->first(['booking_blocks.reservation_id']) !== null;
        }

        return $query->exists();
    }

    private function blockedEndAt(CarbonInterface $returnAt): CarbonImmutable
    {
        return CarbonImmutable::instance($returnAt)
            ->addHours((int) $this->settings->get('vehicle_gap_hours'));
    }

    private function applyOverlapRules(
        QueryBuilder $query,
        CarbonInterface $pickupAt,
        CarbonInterface $blockedEndAt,
        CarbonInterface $now,
    ): void {
        $query->where('booking_blocks.blocked_start_at', '<', $blockedEndAt)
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
    }
}
