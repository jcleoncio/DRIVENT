<?php

namespace App\Http\Requests;

use App\Models\Reservation;
use App\Services\RentalSettings;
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
        $enabledMethods = app(RentalSettings::class)
            ->availablePaymentChannels();
        $enabledMethods = array_column($enabledMethods, 'method');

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
