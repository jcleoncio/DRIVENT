<?php

namespace App\Policies;

use App\Models\ReservationDocument;
use App\Models\User;

class ReservationDocumentPolicy
{
    public function view(User $user, ReservationDocument $document): bool
    {
        return $user->hasAnyRole(['staff', 'admin'])
            || (
                $user->hasRole('customer')
                && $document->reservation()->where('customer_id', $user->id)->exists()
            );
    }
}
