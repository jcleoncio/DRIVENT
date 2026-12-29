<?php

namespace App\Http\Requests;

use App\Services\RentalSettings;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreReservationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasRole('customer') ?? false;
    }

    public function rules(): array
    {
        return [
            'pickup_at' => ['required', 'date', 'after:now'],
            'return_at' => ['required', 'date', 'after:pickup_at'],
            'phone' => ['required', 'string', 'max:32'],
            'date_of_birth' => ['required', 'date', 'before:today'],
            'address' => ['required', 'string', 'max:500'],
            'license_expires_at' => ['required', 'date'],
            'drivers_license' => [
                'required',
                'file',
                'mimes:jpg,jpeg,png,pdf',
                'extensions:jpg,jpeg,png,pdf',
                'max:5120',
            ],
            'secondary_id' => [
                'required',
                'file',
                'mimes:jpg,jpeg,png,pdf',
                'extensions:jpg,jpeg,png,pdf',
                'max:5120',
            ],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if (! $validator->errors()->has('date_of_birth')) {
                    $age = CarbonImmutable::parse($this->input('date_of_birth'))->age;

                    if ($age < (int) app(RentalSettings::class)->get('minimum_age')) {
                        $validator->errors()->add(
                            'date_of_birth',
                            'You must meet the minimum age requirement to rent a vehicle.',
                        );
                    }
                }

                if (
                    ! $validator->errors()->hasAny(['license_expires_at', 'return_at'])
                    && CarbonImmutable::parse($this->input('license_expires_at'))->startOfDay()
                        ->lt(CarbonImmutable::parse($this->input('return_at'))->startOfDay())
                ) {
                    $validator->errors()->add(
                        'license_expires_at',
                        'Your driver\'s license must be valid through the return date.',
                    );
                }
            },
        ];
    }
}
