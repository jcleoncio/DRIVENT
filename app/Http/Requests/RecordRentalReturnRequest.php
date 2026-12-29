<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RecordRentalReturnRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasAnyRole(['staff', 'admin']) ?? false;
    }

    public function rules(): array
    {
        return [
            'odometer' => ['required', 'integer', 'min:0', 'max:9223372036854775807'],
            'fuel_level' => ['required', 'integer', 'between:0,8'],
            'damage_notes' => ['nullable', 'string', 'max:5000'],
            'notes' => ['nullable', 'string', 'max:5000'],
            'photos' => ['required', 'array', 'min:1', 'max:12'],
            'photos.*' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
            'charges' => ['nullable', 'array'],
            'charges.*.charge_type' => [
                'required',
                Rule::in(['fuel', 'damage', 'cleaning', 'other']),
            ],
            'charges.*.description' => ['required', 'string', 'max:500'],
            'charges.*.amount' => [
                'required',
                'numeric',
                'gt:0',
                'max:9999999999.99',
                'decimal:0,2',
            ],
            'deposit_refund_method' => [
                'nullable',
                Rule::in(['cash', 'bank_transfer', 'e_wallet', 'other']),
            ],
            'deposit_refund_reference' => ['nullable', 'string', 'max:100'],
            'charge_payment_amount' => [
                'nullable',
                'numeric',
                'gt:0',
                'max:9999999999.99',
                'decimal:0,2',
            ],
            'charge_payment_method' => [
                'nullable',
                Rule::in(['cash', 'bank_transfer', 'e_wallet', 'other']),
            ],
            'charge_payment_reference' => ['nullable', 'string', 'max:100'],
        ];
    }
}
