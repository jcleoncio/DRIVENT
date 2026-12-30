<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateRentalSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasRole('admin') ?? false;
    }

    public function rules(): array
    {
        return [
            'minimum_age' => ['required', 'integer', 'between:18,100'],
            'vehicle_gap_hours' => ['required', 'integer', 'between:0,72'],
            'down_payment_percent' => ['required', 'numeric', 'gt:0', 'lte:100'],
            'down_payment_due_hours' => ['required', 'integer', 'between:1,168'],
            'cancellation_refund_hours' => ['required', 'integer', 'between:0,8760'],
            'no_show_after_hours' => ['required', 'integer', 'between:1,72'],
            'pickup_grace_minutes' => ['required', 'integer', 'between:0,1440'],
            'hourly_late_fee' => ['required', 'numeric', 'min:0', 'max:9999999999.99'],
            'extra_day_threshold_hours' => ['required', 'integer', 'between:1,168'],
            'gcash_enabled' => ['nullable', 'boolean'],
            'gcash_account_name' => [
                Rule::requiredIf($this->boolean('gcash_enabled')),
                'nullable',
                'string',
                'max:255',
            ],
            'gcash_account_number' => [
                Rule::requiredIf($this->boolean('gcash_enabled')),
                'nullable',
                'string',
                'max:100',
            ],
            'gcash_qr_image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_gcash_qr' => ['nullable', 'boolean'],
            'bank_transfer_enabled' => ['nullable', 'boolean'],
            'bank_name' => [
                Rule::requiredIf($this->boolean('bank_transfer_enabled')),
                'nullable',
                'string',
                'max:255',
            ],
            'bank_account_name' => [
                Rule::requiredIf($this->boolean('bank_transfer_enabled')),
                'nullable',
                'string',
                'max:255',
            ],
            'bank_account_number' => [
                Rule::requiredIf($this->boolean('bank_transfer_enabled')),
                'nullable',
                'string',
                'max:100',
            ],
            'bank_qr_image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_bank_qr' => ['nullable', 'boolean'],
        ];
    }
}
