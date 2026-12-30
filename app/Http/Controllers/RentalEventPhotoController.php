<?php

namespace App\Http\Controllers;

use App\Models\RentalEventPhoto;
use App\Models\User;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RentalEventPhotoController extends Controller
{
    public function show(Request $request, RentalEventPhoto $rentalEventPhoto): StreamedResponse|BinaryFileResponse
    {
        $user = $request->user();

        abort_unless($user instanceof User, 403);

        $rentalEventPhoto->loadMissing('rentalEvent.reservation');
        $reservation = $rentalEventPhoto->rentalEvent->reservation;
        $canViewAsStaff = $user->hasAnyRole(['staff', 'admin']);
        $canViewAsOwner = $user->hasRole('customer')
            && $reservation->customer_id === $user->id;

        abort_unless($canViewAsStaff || $canViewAsOwner, 403);
        abort_unless($rentalEventPhoto->disk === 'local', 404);

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('local');

        if ($request->boolean('inline')) {
            return response()->file($disk->path($rentalEventPhoto->path), [
                'Content-Disposition' => 'inline; filename="'.basename($rentalEventPhoto->path).'"',
            ]);
        }

        return $disk->download(
            $rentalEventPhoto->path,
            basename($rentalEventPhoto->path),
        );
    }
}
