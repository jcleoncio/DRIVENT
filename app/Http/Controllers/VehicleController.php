<?php

namespace App\Http\Controllers;

use App\Models\Vehicle;
use App\Models\VehicleCategory;
use App\Models\VehiclePhoto;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Throwable;

class VehicleController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer', Rule::exists('vehicle_categories', 'id')],
            'status' => ['nullable', Rule::in(['available', 'maintenance', 'retired'])],
        ]);

        $vehicles = Vehicle::query()
            ->with([
                'category:id,name',
                'photos:id,vehicle_id,path,disk,alt_text,sort_order',
            ])
            ->when($filters['search'] ?? null, function ($query, string $search): void {
                $query->where(function ($query) use ($search): void {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('make', 'like', "%{$search}%")
                        ->orWhere('model', 'like', "%{$search}%")
                        ->orWhere('plate_number', 'like', "%{$search}%")
                        ->orWhere('vin', 'like', "%{$search}%");
                });
            })
            ->when($filters['category_id'] ?? null, fn ($query, int|string $categoryId) => $query->where('category_id', $categoryId))
            ->when($filters['status'] ?? null, fn ($query, string $status) => $query->where('status', $status))
            ->orderByDesc('id')
            ->paginate(12)
            ->withQueryString()
            ->through(fn (Vehicle $vehicle): array => $this->vehicleData($vehicle));

        return Inertia::render('admin/vehicles/index', [
            'vehicles' => $vehicles,
            'categories' => VehicleCategory::query()
                ->orderBy('name')
                ->get(['id', 'name', 'default_daily_rate', 'default_security_deposit']),
            'filters' => [
                'search' => $filters['search'] ?? '',
                'category_id' => $filters['category_id'] ?? '',
                'status' => $filters['status'] ?? '',
            ],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/vehicles/form', [
            'vehicle' => null,
            'categories' => VehicleCategory::query()
                ->orderBy('name')
                ->get(['id', 'name', 'default_daily_rate', 'default_security_deposit']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $attributes = $this->validatedAttributes($request);
        $photos = $attributes['photos'] ?? [];
        unset($attributes['photos']);

        $vehicle = $this->withPhotoCleanup(
            fn (array &$storedPaths): Vehicle => DB::transaction(function () use ($attributes, $photos, &$storedPaths): Vehicle {
                $vehicle = Vehicle::create($attributes);
                $this->storePhotos($vehicle, $photos, $storedPaths);

                return $vehicle;
            }),
        );

        if ($request->boolean('_modal')) {
            return back()->with('success', 'Vehicle created.');
        }

        return to_route('admin.vehicles.edit', $vehicle)
            ->with('success', 'Vehicle created.');
    }

    public function edit(Vehicle $vehicle): Response
    {
        $vehicle->load('photos:id,vehicle_id,path,disk,alt_text,sort_order');

        return Inertia::render('admin/vehicles/form', [
            'vehicle' => $this->vehicleData($vehicle),
            'categories' => VehicleCategory::query()->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function update(Request $request, Vehicle $vehicle): RedirectResponse
    {
        $attributes = $this->validatedAttributes($request, $vehicle);
        $photos = $attributes['photos'] ?? [];
        unset($attributes['photos']);

        $this->withPhotoCleanup(
            function (array &$storedPaths) use ($vehicle, $attributes, $photos): void {
                DB::transaction(function () use ($vehicle, $attributes, $photos, &$storedPaths): void {
                    $vehicle->update($attributes);
                    $this->storePhotos($vehicle, $photos, $storedPaths);
                });
            },
        );

        if ($request->boolean('_modal')) {
            return back()->with('success', 'Vehicle updated.');
        }

        return to_route('admin.vehicles.edit', $vehicle)
            ->with('success', 'Vehicle updated.');
    }

    public function destroy(Vehicle $vehicle): RedirectResponse
    {
        $vehicle->delete();

        return to_route('admin.vehicles.index')
            ->with('success', 'Vehicle removed.');
    }

    public function updatePhotoOrder(Request $request, Vehicle $vehicle, VehiclePhoto $photo): RedirectResponse
    {
        abort_unless($photo->vehicle_id === $vehicle->id, 404);

        $validated = $request->validate([
            'sort_order' => ['required', 'integer', 'min:0', 'max:65535'],
        ]);

        $photo->update($validated);

        return back()->with('success', 'Photo order updated.');
    }

    public function reorderPhotos(Request $request, Vehicle $vehicle): RedirectResponse
    {
        $validated = $request->validate([
            'photo_ids' => ['required', 'array', 'min:1'],
            'photo_ids.*' => ['required', 'integer', Rule::exists('vehicle_photos', 'id')->where('vehicle_id', $vehicle->id)],
        ]);

        DB::transaction(function () use ($vehicle, $validated): void {
            foreach ($validated['photo_ids'] as $index => $photoId) {
                $vehicle->photos()
                    ->whereKey($photoId)
                    ->update(['sort_order' => $index]);
            }
        });

        return back()->with('success', 'Photo order updated.');
    }

    public function destroyPhoto(Vehicle $vehicle, VehiclePhoto $photo): RedirectResponse
    {
        abort_unless($photo->vehicle_id === $vehicle->id, 404);

        if (! Storage::disk($photo->disk)->delete($photo->path)) {
            throw new RuntimeException('Unable to remove the vehicle photo from storage.');
        }

        $photo->delete();

        return back()->with('success', 'Photo removed.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validatedAttributes(Request $request, ?Vehicle $vehicle = null): array
    {
        return $request->validate([
            'category_id' => ['required', 'integer', Rule::exists('vehicle_categories', 'id')],
            'name' => ['required', 'string', 'max:150'],
            'plate_number' => [
                'required',
                'string',
                'max:32',
                Rule::unique('vehicles', 'plate_number')->ignore($vehicle?->id),
            ],
            'vin' => [
                'nullable',
                'string',
                'max:32',
                Rule::unique('vehicles', 'vin')->ignore($vehicle?->id),
            ],
            'make' => ['required', 'string', 'max:100'],
            'model' => ['required', 'string', 'max:100'],
            'year' => ['required', 'integer', 'between:1900,'.(now()->year + 1)],
            'color' => ['nullable', 'string', 'max:50'],
            'seats' => ['required', 'integer', 'between:1,99'],
            'transmission' => ['required', Rule::in(['automatic', 'manual'])],
            'current_mileage' => ['required', 'integer', 'min:0'],
            'status' => ['required', Rule::in(['available', 'maintenance', 'retired'])],
            'daily_rate' => ['required', 'decimal:0,2', 'min:0'],
            'security_deposit' => ['required', 'decimal:0,2', 'min:0'],
            'photos' => ['nullable', 'array', 'max:10'],
            'photos.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);
    }

    /**
     * @param  array<int, UploadedFile>  $photos
     * @param  array<int, string>  $storedPaths
     */
    private function storePhotos(Vehicle $vehicle, array $photos, array &$storedPaths): void
    {
        $nextSortOrder = ($vehicle->photos()->max('sort_order') ?? -1) + 1;

        foreach ($photos as $index => $photo) {
            $path = $photo->storePublicly('vehicles', 'public');

            if (! is_string($path)) {
                throw new RuntimeException('Unable to store the uploaded vehicle photo.');
            }

            $storedPaths[] = $path;
            $vehicle->photos()->create([
                'disk' => 'public',
                'path' => $path,
                'alt_text' => pathinfo($photo->getClientOriginalName(), PATHINFO_FILENAME),
                'sort_order' => $nextSortOrder + $index,
            ]);
        }
    }

    private function withPhotoCleanup(Closure $operation): mixed
    {
        $storedPaths = [];

        try {
            return $operation($storedPaths);
        } catch (Throwable $exception) {
            if ($storedPaths !== [] && ! Storage::disk('public')->delete($storedPaths)) {
                throw new RuntimeException('The operation failed and uploaded photos could not be cleaned up.', previous: $exception);
            }

            throw $exception;
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function vehicleData(Vehicle $vehicle): array
    {
        return [
            ...$vehicle->only([
                'id',
                'category_id',
                'name',
                'plate_number',
                'vin',
                'make',
                'model',
                'year',
                'color',
                'seats',
                'transmission',
                'current_mileage',
                'status',
                'daily_rate',
                'security_deposit',
            ]),
            'category' => [
                'id' => $vehicle->category->id,
                'name' => $vehicle->category->name,
            ],
            'photos' => $vehicle->photos->map(fn (VehiclePhoto $photo): array => [
                'id' => $photo->id,
                'url' => $photo->url(),
                'alt_text' => $photo->alt_text,
                'sort_order' => $photo->sort_order,
            ])->values(),
        ];
    }
}
