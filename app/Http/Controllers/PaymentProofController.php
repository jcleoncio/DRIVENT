<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Models\User;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PaymentProofController extends Controller
{
    public function show(Request $request, Payment $payment): StreamedResponse|BinaryFileResponse
    {
        $user = $request->user();

        abort_unless($user instanceof User, 403);

        $canViewAsStaff = $user->hasAnyRole(['staff', 'admin']);
        $canViewAsOwner = $user->hasRole('customer')
            && $payment->reservation()->where('customer_id', $user->id)->exists();

        abort_unless($canViewAsStaff || $canViewAsOwner, 403);
        abort_unless(
            $payment->proof_disk === 'local'
            && is_string($payment->proof_path)
            && $payment->proof_path !== '',
            404,
        );

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('local');
        $filename = $payment->proof_original_name ?? basename($payment->proof_path);

        if ($request->boolean('inline')) {
            return response()->file($disk->path($payment->proof_path), [
                'Content-Type' => $payment->proof_mime_type ?? 'application/octet-stream',
                'Content-Disposition' => 'inline; filename="'.$filename.'"',
            ]);
        }

        return $disk->download(
            $payment->proof_path,
            $filename,
            ['Content-Type' => $payment->proof_mime_type ?? 'application/octet-stream'],
        );
    }
}
