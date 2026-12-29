<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateRentalSettingsRequest;
use App\Services\RentalSettings;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class RentalSettingsController extends Controller
{
    public function edit(RentalSettings $settings): Response
    {
        return Inertia::render('admin/settings', [
            'settings' => $settings->all(),
            'paymentChannels' => $settings->paymentChannels(),
        ]);
    }

    public function update(
        UpdateRentalSettingsRequest $request,
        RentalSettings $settings,
    ): RedirectResponse {
        $validated = $request->validated();

        $settings->update(
            [
                'minimum_age' => (int) $validated['minimum_age'],
                'vehicle_gap_hours' => (int) $validated['vehicle_gap_hours'],
                'down_payment_percent' => (string) $validated['down_payment_percent'],
                'down_payment_due_hours' => (int) $validated['down_payment_due_hours'],
                'cancellation_refund_hours' => (int) $validated['cancellation_refund_hours'],
                'no_show_after_hours' => (int) $validated['no_show_after_hours'],
                'pickup_grace_minutes' => (int) $validated['pickup_grace_minutes'],
                'hourly_late_fee' => (string) $validated['hourly_late_fee'],
                'extra_day_threshold_hours' => (int) $validated['extra_day_threshold_hours'],
            ],
            [
                'gcash' => [
                    'enabled' => $request->boolean('gcash_enabled'),
                    'account_name' => $validated['gcash_account_name'] ?? null,
                    'account_number' => $validated['gcash_account_number'] ?? null,
                    'qr_image_url' => $validated['gcash_qr_image_url'] ?? null,
                ],
                'bank_transfer' => [
                    'enabled' => $request->boolean('bank_transfer_enabled'),
                    'bank_name' => $validated['bank_name'] ?? null,
                    'account_name' => $validated['bank_account_name'] ?? null,
                    'account_number' => $validated['bank_account_number'] ?? null,
                    'qr_image_url' => $validated['bank_qr_image_url'] ?? null,
                ],
            ],
            $request->user(),
        );

        return to_route('admin.settings.edit')
            ->with('success', 'Business settings saved.');
    }
}
