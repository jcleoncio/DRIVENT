<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReviewReservationDocumentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasAnyRole(['staff', 'admin']) ?? false;
    }

    public function rules(): array
    {
        return [
            'verification_status' => ['required', Rule::in(['verified', 'rejected'])],
            'reason' => ['required', 'string', 'max:500'],
        ];
    }
}
