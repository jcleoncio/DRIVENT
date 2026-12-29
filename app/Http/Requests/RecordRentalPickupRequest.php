<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RecordRentalPickupRequest extends FormRequest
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
            'balance_method' => ['nullable', Rule::in(['cash', 'bank_transfer', 'e_wallet', 'other'])],
            'balance_reference' => ['nullable', 'string', 'max:100'],
            'deposit_method' => ['nullable', Rule::in(['cash', 'bank_transfer', 'e_wallet', 'other'])],
            'deposit_reference' => ['nullable', 'string', 'max:100'],
        ];
    }
}
