<?php

namespace App\Http\Controllers;

use App\Models\PaymentSubmission;
use App\Models\User;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PaymentSubmissionProofController extends Controller
{
    public function show(Request $request, PaymentSubmission $paymentSubmission): StreamedResponse|BinaryFileResponse
    {
        $user = $request->user();

        abort_unless($user instanceof User, 403);

        $canViewAsStaff = $user->hasAnyRole(['staff', 'admin']);
        $canViewAsOwner = $user->hasRole('customer')
            && $paymentSubmission->reservation()->where('customer_id', $user->id)->exists();

        abort_unless($canViewAsStaff || $canViewAsOwner, 403);
        abort_unless($paymentSubmission->disk === 'local', 404);

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('local');

        if ($request->boolean('inline')) {
            return response()->file($disk->path($paymentSubmission->path), [
                'Content-Type' => $paymentSubmission->mime_type,
                'Content-Disposition' => 'inline; filename="'.$paymentSubmission->original_name.'"',
            ]);
        }

        return $disk->download(
            $paymentSubmission->path,
            $paymentSubmission->original_name,
            ['Content-Type' => $paymentSubmission->mime_type],
        );
    }
}
