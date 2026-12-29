<?php

namespace App\Services;

use App\Models\AppSetting;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class RentalSettings
{
    /**
     * @return array<string, mixed>
     */
    public function all(): array
    {
        $settings = config('rental', []);
        $storedValues = $this->storedValues();

        foreach ($storedValues as $key => $value) {
            if ($key !== 'payment_channels') {
                $settings[$key] = $value;
            }
        }

        $settings['payment_channels'] = $this->resolvePaymentChannels(
            $storedValues['payment_channels'] ?? [],
        );

        return $settings;
    }

    public function get(string $key): mixed
    {
        return $this->all()[$key] ?? null;
    }

    /**
     * @return array<string, array{
     *     enabled: bool,
     *     label: string,
     *     method: string,
     *     account_name: ?string,
     *     account_number: ?string,
     *     bank_name: ?string,
     *     qr_image_url: ?string
     * }>
     */
    public function paymentChannels(): array
    {
        return $this->resolvePaymentChannels($this->storedValues()['payment_channels'] ?? []);
    }

    /**
     * @return list<array{
     *     method: string,
     *     label: string,
     *     account_name: string,
     *     account_number: string,
     *     bank_name: ?string,
     *     qr_image_url: ?string
     * }>
     */
    public function availablePaymentChannels(): array
    {
        return collect($this->paymentChannels())
            ->filter(fn (array $channel): bool => $channel['enabled'])
            ->filter(fn (array $channel): bool => filled($channel['account_name']))
            ->filter(fn (array $channel): bool => filled($channel['account_number']))
            ->filter(fn (array $channel): bool => $channel['method'] !== 'bank_transfer'
                || filled($channel['bank_name']))
            ->map(fn (array $channel): array => [
                'method' => $channel['method'],
                'label' => $channel['label'],
                'account_name' => $channel['account_name'],
                'account_number' => $channel['account_number'],
                'bank_name' => $channel['bank_name'],
                'qr_image_url' => $channel['qr_image_url'],
            ])
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $policySettings
     * @param  array<string, array<string, bool|string|null>>  $paymentChannels
     */
    public function update(array $policySettings, array $paymentChannels, User $actor): void
    {
        $settings = [
            ...$policySettings,
            'payment_channels' => $paymentChannels,
        ];

        DB::transaction(function () use ($settings, $actor): void {
            foreach ($settings as $key => $value) {
                $setting = AppSetting::query()
                    ->where('key', $key)
                    ->lockForUpdate()
                    ->first();

                $oldValue = $setting?->value_json['value'] ?? null;

                if ($setting === null) {
                    $setting = new AppSetting(['key' => $key]);
                }

                $setting->value_json = ['value' => $value];
                $setting->description = $this->descriptions()[$key] ?? null;
                $setting->updated_by = $actor->id;
                $setting->save();

                if ($oldValue !== $value) {
                    AuditLog::create([
                        'actor_id' => $actor->id,
                        'action' => 'settings.updated',
                        'entity_type' => AppSetting::class,
                        'entity_id' => $setting->id,
                        'old_values' => $oldValue === null ? null : ['value' => $oldValue],
                        'new_values' => ['value' => $value],
                        'created_at' => now(),
                    ]);
                }
            }
        });
    }

    /**
     * @return array<string, mixed>
     */
    private function storedValues(): array
    {
        return AppSetting::query()
            ->get(['key', 'value_json'])
            ->mapWithKeys(fn (AppSetting $setting): array => [
                $setting->key => $setting->value_json['value'] ?? null,
            ])
            ->all();
    }

    /**
     * @return array<string, array{
     *     enabled: bool,
     *     label: string,
     *     method: string,
     *     account_name: ?string,
     *     account_number: ?string,
     *     bank_name: ?string,
     *     qr_image_url: ?string
     * }>
     */
    private function resolvePaymentChannels(mixed $overrides): array
    {
        $configuredChannels = config('payment.channels', []);
        $overrides = is_array($overrides) ? $overrides : [];

        foreach ($configuredChannels as $key => $channel) {
            $override = $overrides[$key] ?? [];
            $override = is_array($override) ? $override : [];

            $configuredChannels[$key] = [
                'enabled' => (bool) ($override['enabled'] ?? $channel['enabled'] ?? false),
                'label' => (string) ($channel['label'] ?? ''),
                'method' => (string) ($channel['method'] ?? ''),
                'account_name' => $this->nullableString($override, 'account_name', $channel),
                'account_number' => $this->nullableString($override, 'account_number', $channel),
                'bank_name' => $this->nullableString($override, 'bank_name', $channel),
                'qr_image_url' => $this->nullableString($override, 'qr_image_url', $channel),
            ];
        }

        return $configuredChannels;
    }

    /**
     * @param  array<string, mixed>  $override
     * @param  array<string, mixed>  $fallback
     */
    private function nullableString(array $override, string $key, array $fallback): ?string
    {
        $value = array_key_exists($key, $override)
            ? $override[$key]
            : ($fallback[$key] ?? null);

        return is_string($value) && $value !== '' ? $value : null;
    }

    /**
     * @return array<string, string>
     */
    private function descriptions(): array
    {
        return [
            'minimum_age' => 'Minimum customer age for a new reservation.',
            'vehicle_gap_hours' => 'Buffer after a reservation before a vehicle can be booked again.',
            'down_payment_percent' => 'Down-payment percentage applied to new reservations.',
            'down_payment_due_hours' => 'Hours allowed to pay the down payment after approval.',
            'cancellation_refund_hours' => 'Hours before pickup required for a full down-payment refund.',
            'no_show_after_hours' => 'Hours after pickup time before a reservation becomes a no-show.',
            'pickup_grace_minutes' => 'Grace period before late-return fees begin.',
            'hourly_late_fee' => 'Hourly late fee used for new reservations.',
            'extra_day_threshold_hours' => 'Late-hour threshold before daily late fees apply.',
            'payment_channels' => 'Customer-facing transfer payment instructions.',
        ];
    }
}
