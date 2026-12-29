<?php

namespace App\Http\Controllers;

use App\Models\ReservationDocument;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReservationDocumentController extends Controller
{
    public function show(ReservationDocument $document): StreamedResponse
    {
        Gate::authorize('view', $document);
        abort_unless($document->disk === 'local', 404);

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('local');

        return $disk->download(
            $document->path,
            $document->original_name,
            ['Content-Type' => $document->mime_type],
        );
    }
}
