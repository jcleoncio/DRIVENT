<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\RentalReportService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function index(Request $request, RentalReportService $reports): Response|StreamedResponse
    {
        $filters = $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
            'download' => ['nullable', Rule::in(['csv'])],
        ]);

        $fromDate = $filters['from'] ?? now()->startOfMonth()->toDateString();
        $toDate = $filters['to'] ?? now()->toDateString();

        if ($fromDate > $toDate) {
            throw ValidationException::withMessages([
                'to' => 'The end date must be on or after the start date.',
            ]);
        }

        $from = CarbonImmutable::parse($fromDate)->startOfDay();
        $to = CarbonImmutable::parse($toDate)->startOfDay();
        $report = $reports->summarize($from, $to);

        if (($filters['download'] ?? null) === 'csv') {
            return response()->streamDownload(
                static function () use ($report, $fromDate, $toDate): void {
                    $stream = fopen('php://output', 'wb');

                    if ($stream === false) {
                        throw new RuntimeException('Unable to open the report output stream.');
                    }

                    $rows = [
                        ['Drivent report', 'Value'],
                        ['From', $fromDate],
                        ['Through', $toDate],
                        ['Net revenue (PHP)', $report['revenue']['net_revenue']],
                        ['Rental payments (PHP)', $report['revenue']['rental_payments']],
                        ['Deposit deductions (PHP)', $report['revenue']['deposit_deductions']],
                        ['Refunds (PHP)', $report['revenue']['refunds']],
                        ['Outstanding charges (PHP)', $report['outstanding_charges']],
                        ['Booked hours', $report['utilization']['booked_hours']],
                        ['Fleet capacity hours', $report['utilization']['fleet_capacity_hours']],
                        ['Fleet utilization percent', $report['utilization']['percent'] ?? 'N/A'],
                        ['Fleet vehicle count', $report['utilization']['fleet_vehicle_count']],
                        [],
                        ['Reservation status', 'Count'],
                        ...array_map(
                            fn (array $status): array => [$status['status'], $status['count']],
                            $report['reservation_statuses'],
                        ),
                        [],
                        ['Charge type', 'Total (PHP)'],
                        ...array_map(
                            fn (array $charge): array => [$charge['type'], $charge['total']],
                            $report['charges_by_type'],
                        ),
                        [],
                        ['Fleet status', 'Count'],
                        ...array_map(
                            fn (array $vehicle): array => [$vehicle['status'], $vehicle['count']],
                            $report['fleet_by_status'],
                        ),
                    ];

                    foreach ($rows as $row) {
                        if (fputcsv($stream, $row, ',', '"', '') === false) {
                            fclose($stream);

                            throw new RuntimeException('Unable to write the report CSV.');
                        }
                    }

                    fclose($stream);
                },
                "drivent-report-{$fromDate}-to-{$toDate}.csv",
                ['Content-Type' => 'text/csv; charset=UTF-8'],
            );
        }

        return Inertia::render('admin/reports', [
            'filters' => [
                'from' => $fromDate,
                'to' => $toDate,
            ],
            'report' => $report,
        ]);
    }
}
