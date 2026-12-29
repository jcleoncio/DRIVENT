<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class VehicleCatalogSearchRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer', Rule::exists('vehicle_categories', 'id')],
            'transmission' => ['nullable', Rule::in(['automatic', 'manual'])],
            'seats' => ['nullable', 'integer', 'min:1', 'max:255'],
            'min_price' => ['nullable', 'numeric', 'min:0', 'decimal:0,2'],
            'max_price' => ['nullable', 'numeric', 'min:0', 'decimal:0,2', 'gte:min_price'],
            'pickup_at' => ['nullable', 'date', 'required_with:return_at', 'after:now'],
            'return_at' => ['nullable', 'date', 'required_with:pickup_at', 'after:pickup_at'],
        ];
    }
}
