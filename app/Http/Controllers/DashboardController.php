<?php

namespace App\Http\Controllers;

use App\Models\PaymentSubmission;
use App\Models\Reservation;
use App\Models\User;
use App\Services\RentalReportService;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, RentalReportService $reports): Response|RedirectResponse
    {
        $user = $request->user();
        $isAdmin = $user !== null && $user->hasRole('admin');

        if ($user !== null && ! $isAdmin && $user->hasRole('staff')) {
            return to_route('staff.dashboard');
        }

        if (! $isAdmin) {
            return Inertia::render('dashboard', [
                'adminOverview' => null,
            ]);
        }

        $now = CarbonImmutable::now();
        $from = $now->startOfMonth()->startOfDay();
        $to = $now->startOfDay();

        return Inertia::render('dashboard', [
            'adminOverview' => [
                'period' => [
                    'from' => $from->toDateString(),
                    'to' => $to->toDateString(),
                ],
                'report' => $reports->summarize($from, $to),
                'operations' => [
                    'pending_approvals' => Reservation::query()->where('status', 'pending')->count(),
                    'pending_payment_proofs' => PaymentSubmission::query()->where('status', 'pending')->count(),
                    'active_rentals' => Reservation::query()->where('status', 'active')->count(),
                    'overdue_returns' => Reservation::query()
                        ->where('status', 'active')
                        ->where('expected_return_at', '<', $now)
                        ->count(),
                    'total_customers' => User::query()->role('customer')->count(),
                ],
            ],
        ]);
    }
}
