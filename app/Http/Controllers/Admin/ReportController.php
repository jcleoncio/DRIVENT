<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\RentalReportService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ReportController extends Controller
{
    public function index(Request $request, RentalReportService $reports): Response
    {
        $filters = $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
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

        return Inertia::render('admin/reports', [
            'filters' => [
                'from' => $fromDate,
                'to' => $toDate,
            ],
            'report' => $reports->summarize($from, $to),
        ]);
    }
}
