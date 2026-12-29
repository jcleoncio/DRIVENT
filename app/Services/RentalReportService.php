<?php

namespace App\Services;

use App\Models\DepositDeduction;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\ReservationCharge;
use App\Models\Vehicle;
use Carbon\CarbonImmutable;

class RentalReportService
{
    /**
     * @return array{
     *     revenue: array<string, string>,
     *     outstanding_charges: string,
     *     reservation_statuses: list<array{status: string, count: int}>,
     *     charges_by_type: list<array{type: string, total: string}>,
     *     fleet_by_status: list<array{status: string, count: int}>,
     *     utilization: array{
     *         booked_hours: string,
     *         fleet_capacity_hours: string,
     *         percent: string|null,
     *         fleet_vehicle_count: int
     *     },
     *     recent_reservations: list<array{
     *         id: int,
     *         status: string,
     *         created_at: string,
     *         customer: string,
     *         vehicle: string,
     *         rental_fee: string
     *     }>
     * }
     */
    public function summarize(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $endExclusive = $to->addDay();

        $paymentsByKind = Payment::query()
            ->where('paid_at', '>=', $from)
            ->where('paid_at', '<', $endExclusive)
            ->selectRaw('kind, SUM(amount) as total')
            ->groupBy('kind')
            ->pluck('total', 'kind');

        $rentalPaymentsMinorUnits = $this->sumMinorUnits(
            $paymentsByKind->only(['down_payment', 'balance', 'charge_payment'])->all(),
        );
        $refundsMinorUnits = $this->toMinorUnits($paymentsByKind->get('refund', '0.00'));
        $depositDeductionsMinorUnits = $this->toMinorUnits(
            DepositDeduction::query()
                ->where('deducted_at', '>=', $from)
                ->where('deducted_at', '<', $endExclusive)
                ->sum('amount'),
        );

        $reservationStatusCounts = Reservation::query()
            ->where('created_at', '>=', $from)
            ->where('created_at', '<', $endExclusive)
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $chargesByType = ReservationCharge::query()
            ->where('charged_at', '>=', $from)
            ->where('charged_at', '<', $endExclusive)
            ->selectRaw('charge_type, SUM(amount) as total')
            ->groupBy('charge_type')
            ->orderBy('charge_type')
            ->get()
            ->map(fn (object $charge): array => [
                'type' => (string) $charge->charge_type,
                'total' => $this->fromMinorUnits($this->toMinorUnits($charge->total)),
            ])
            ->all();

        $fleetCounts = Vehicle::query()
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $bookedSeconds = 0;
        Reservation::query()
            ->whereIn('status', ['awaiting_down_payment', 'confirmed', 'active', 'completed'])
            ->where('pickup_at', '<', $endExclusive)
            ->where('expected_return_at', '>', $from)
            ->select(['id', 'pickup_at', 'expected_return_at'])
            ->lazy(500)
            ->each(function (Reservation $reservation) use ($from, $endExclusive, &$bookedSeconds): void {
                $pickupAt = CarbonImmutable::instance($reservation->pickup_at);
                $returnAt = CarbonImmutable::instance($reservation->expected_return_at);
                $clippedStart = $pickupAt->gt($from) ? $pickupAt : $from;
                $clippedEnd = $returnAt->lt($endExclusive) ? $returnAt : $endExclusive;

                if ($clippedStart->lt($clippedEnd)) {
                    $bookedSeconds += (int) $clippedStart->diffInSeconds($clippedEnd);
                }
            });
        $fleetVehicleCount = (int) Vehicle::query()
            ->whereIn('status', ['available', 'maintenance'])
            ->count();
        $fleetCapacitySeconds = $fleetVehicleCount * (int) $from->diffInSeconds($endExclusive);

        $allChargesMinorUnits = $this->toMinorUnits(
            ReservationCharge::query()->sum('amount'),
        );
        $allDepositDeductionsMinorUnits = $this->toMinorUnits(
            DepositDeduction::query()->sum('amount'),
        );
        $allChargePaymentsMinorUnits = $this->toMinorUnits(
            Payment::query()->where('kind', 'charge_payment')->sum('amount'),
        );

        $recentReservations = Reservation::query()
            ->where('created_at', '>=', $from)
            ->where('created_at', '<', $endExclusive)
            ->with(['customer:id,name', 'vehicle:id,name'])
            ->latest('created_at')
            ->limit(10)
            ->get()
            ->map(fn (Reservation $reservation): array => [
                'id' => $reservation->id,
                'status' => $reservation->status,
                'created_at' => $reservation->created_at->toDateTimeString(),
                'customer' => $reservation->customer->name,
                'vehicle' => $reservation->vehicle->name,
                'rental_fee' => $reservation->rental_fee,
            ])
            ->all();

        $netRevenueMinorUnits = $rentalPaymentsMinorUnits
            + $depositDeductionsMinorUnits
            - $refundsMinorUnits;

        return [
            'revenue' => [
                'rental_payments' => $this->fromMinorUnits($rentalPaymentsMinorUnits),
                'deposit_deductions' => $this->fromMinorUnits($depositDeductionsMinorUnits),
                'refunds' => $this->fromMinorUnits($refundsMinorUnits),
                'net_revenue' => $this->fromMinorUnits($netRevenueMinorUnits),
            ],
            'outstanding_charges' => $this->fromMinorUnits(max(
                0,
                $allChargesMinorUnits - $allDepositDeductionsMinorUnits - $allChargePaymentsMinorUnits,
            )),
            'reservation_statuses' => collect(Reservation::STATUSES)
                ->map(fn (string $status): array => [
                    'status' => $status,
                    'count' => (int) $reservationStatusCounts->get($status, 0),
                ])
                ->all(),
            'charges_by_type' => $chargesByType,
            'fleet_by_status' => collect(['available', 'maintenance', 'retired'])
                ->map(fn (string $status): array => [
                    'status' => $status,
                    'count' => (int) $fleetCounts->get($status, 0),
                ])
                ->all(),
            'utilization' => [
                'booked_hours' => number_format($bookedSeconds / 3600, 2, '.', ''),
                'fleet_capacity_hours' => number_format($fleetCapacitySeconds / 3600, 2, '.', ''),
                'percent' => $fleetCapacitySeconds === 0
                    ? null
                    : number_format($bookedSeconds / $fleetCapacitySeconds * 100, 2, '.', ''),
                'fleet_vehicle_count' => $fleetVehicleCount,
            ],
            'recent_reservations' => $recentReservations,
        ];
    }

    /**
     * @param  array<string, mixed>  $amounts
     */
    private function sumMinorUnits(array $amounts): int
    {
        return array_sum(array_map(
            fn (mixed $amount): int => $this->toMinorUnits($amount),
            $amounts,
        ));
    }

    private function toMinorUnits(mixed $amount): int
    {
        [$whole, $fraction] = array_pad(explode('.', (string) ($amount ?? '0'), 2), 2, '0');

        return ((int) $whole * 100) + (int) str_pad(substr($fraction, 0, 2), 2, '0');
    }

    private function fromMinorUnits(int $amount): string
    {
        $absoluteAmount = abs($amount);
        $sign = $amount < 0 ? '-' : '';

        return $sign.intdiv($absoluteAmount, 100).'.'.str_pad(
            (string) ($absoluteAmount % 100),
            2,
            '0',
            STR_PAD_LEFT,
        );
    }
}
