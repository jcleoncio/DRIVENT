<?php

namespace App\Http\Requests;

use App\Models\Reservation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SubmitDownPaymentProofRequest extends FormRequest
{
    public function authorize(): bool
    {
        $reservation = $this->route('reservation');

        return $this->user()?->hasRole('customer') === true
            && $reservation instanceof Reservation
            && $reservation->customer_id === $this->user()->id;
    }

    public function rules(): array
    {
        $channels = config('payment.channels', []);
        $enabledMethods = collect($channels)
            ->filter(fn (array $channel): bool => (bool) ($channel['enabled'] ?? false))
            ->filter(fn (array $channel): bool => filled($channel['account_name'] ?? null))
            ->filter(fn (array $channel): bool => filled($channel['account_number'] ?? null))
            ->filter(fn (array $channel): bool => ($channel['method'] ?? null) !== 'bank_transfer'
                || filled($channel['bank_name'] ?? null))
            ->pluck('method')
            ->all();

        return [
            'method' => ['required', Rule::in($enabledMethods)],
            'reference' => ['required', 'string', 'max:100'],
            'proof' => [
                'required',
                'file',
                'mimes:jpg,jpeg,png,pdf',
                'extensions:jpg,jpeg,png,pdf',
                'max:5120',
            ],
        ];
    }
}
