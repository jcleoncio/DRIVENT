<?php

namespace App\Http\Controllers;

use App\Models\ReservationDocument;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReservationDocumentController extends Controller
{
    public function show(Request $request, ReservationDocument $document): StreamedResponse|BinaryFileResponse
    {
        Gate::authorize('view', $document);
        abort_unless($document->disk === 'local', 404);

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('local');

        if ($request->boolean('inline')) {
            return response()->file($disk->path($document->path), [
                'Content-Type' => $document->mime_type,
                'Content-Disposition' => 'inline; filename="'.$document->original_name.'"',
            ]);
        }

        return $disk->download(
            $document->path,
            $document->original_name,
            ['Content-Type' => $document->mime_type],
        );
    }
}
