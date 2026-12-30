<?php

namespace App\Http\Controllers;

use App\Http\Requests\VehicleCatalogSearchRequest;
use App\Models\Vehicle;
use App\Models\VehicleBookingBlock;
use App\Models\VehicleCategory;
use App\Models\VehiclePhoto;
use App\Services\VehicleAvailabilityService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PublicVehicleController extends Controller
{
    public function home(Request $request): Response
    {
        $featuredVehicles = Vehicle::query()
            ->where('status', 'available')
            ->with(['category:id,name', 'photos:id,vehicle_id,disk,path,alt_text,sort_order'])
            ->orderByDesc('id')
            ->limit(6)
            ->get()
            ->map(fn (Vehicle $vehicle): array => $this->vehicleData($vehicle));

        return Inertia::render('welcome', [
            'featuredVehicles' => $featuredVehicles,
            'isAuthenticated' => $request->user() !== null,
        ]);
    }

    public function index(
        VehicleCatalogSearchRequest $request,
        VehicleAvailabilityService $availability,
    ): Response {
        $filters = $request->validated();
        $vehicles = Vehicle::query()
            ->where('status', 'available')
            ->with(['category:id,name', 'photos:id,vehicle_id,disk,path,alt_text,sort_order'])
            ->when($filters['search'] ?? null, function ($query, string $search): void {
                $query->where(function ($query) use ($search): void {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('make', 'like', "%{$search}%")
                        ->orWhere('model', 'like', "%{$search}%");
                });
            })
            ->when($filters['category_id'] ?? null, fn ($query, string $categoryId) => $query->where('category_id', $categoryId))
            ->when($filters['transmission'] ?? null, fn ($query, string $transmission) => $query->where('transmission', $transmission))
            ->when($filters['seats'] ?? null, fn ($query, string $seats) => $query->where('seats', $seats))
            ->when($filters['min_price'] ?? null, fn ($query, string $minPrice) => $query->where('daily_rate', '>=', $minPrice))
            ->when($filters['max_price'] ?? null, fn ($query, string $maxPrice) => $query->where('daily_rate', '<=', $maxPrice));

        $pickupAt = isset($filters['pickup_at']) ? CarbonImmutable::parse($filters['pickup_at']) : null;
        $returnAt = isset($filters['return_at']) ? CarbonImmutable::parse($filters['return_at']) : null;

        if ($pickupAt !== null && $returnAt !== null) {
            $availability->constrainToAvailable($vehicles, $pickupAt, $returnAt);
        }

        return Inertia::render('vehicles/index', [
            'vehicles' => $vehicles
                ->orderBy('name')
                ->paginate(12)
                ->withQueryString()
                ->through(fn (Vehicle $vehicle): array => $this->vehicleData($vehicle)),
            'categories' => VehicleCategory::query()->orderBy('name')->get(['id', 'name']),
            'filters' => $this->filterValues($filters),
            'isAuthenticated' => $request->user() !== null,
        ]);
    }

    public function show(
        VehicleCatalogSearchRequest $request,
        Vehicle $vehicle,
        VehicleAvailabilityService $availability,
    ): Response {
        abort_unless($vehicle->status === 'available', 404);

        $vehicle->load([
            'category:id,name',
            'photos:id,vehicle_id,disk,path,alt_text,sort_order',
        ]);

        $filters = $request->validated();
        $pickupAt = isset($filters['pickup_at']) ? CarbonImmutable::parse($filters['pickup_at']) : null;
        $returnAt = isset($filters['return_at']) ? CarbonImmutable::parse($filters['return_at']) : null;
        $isAvailable = null;

        if ($pickupAt !== null && $returnAt !== null) {
            $isAvailable = $availability->constrainToAvailable(
                Vehicle::query()->whereKey($vehicle->getKey()),
                $pickupAt,
                $returnAt,
            )->exists();
        }

        $user = $request->user();
        $canBook = $user?->hasRole('customer') ?? false;
        $customerProfile = $canBook ? $user->customerProfile : null;

        $bookedRanges = VehicleBookingBlock::query()
            ->where('vehicle_id', $vehicle->id)
            ->where('blocked_end_at', '>', now())
            ->orderBy('blocked_start_at')
            ->get(['blocked_start_at', 'blocked_end_at'])
            ->map(fn (VehicleBookingBlock $block): array => [
                'start_at' => $block->blocked_start_at->toDateTimeString(),
                'end_at' => $block->blocked_end_at->toDateTimeString(),
            ])
            ->values()
            ->all();

        return Inertia::render('vehicles/show', [
            'vehicle' => $this->vehicleData($vehicle),
            'bookedRanges' => $bookedRanges,
            'filters' => $this->filterValues($filters),
            'availability' => $isAvailable,
            'isAuthenticated' => $user !== null,
            'canBook' => $canBook,
            'profile' => $customerProfile === null ? null : [
                'phone' => $customerProfile->phone,
                'date_of_birth' => $customerProfile->date_of_birth?->toDateString(),
                'address' => $customerProfile->address,
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function vehicleData(Vehicle $vehicle): array
    {
        return [
            'id' => $vehicle->id,
            'name' => $vehicle->name,
            'make' => $vehicle->make,
            'model' => $vehicle->model,
            'year' => $vehicle->year,
            'color' => $vehicle->color,
            'seats' => $vehicle->seats,
            'transmission' => $vehicle->transmission,
            'current_mileage' => $vehicle->current_mileage,
            'daily_rate' => $vehicle->daily_rate,
            'security_deposit' => $vehicle->security_deposit,
            'category' => [
                'id' => $vehicle->category->id,
                'name' => $vehicle->category->name,
            ],
            'photos' => $vehicle->photos->map(fn (VehiclePhoto $photo): array => [
                'id' => $photo->id,
                'url' => $photo->url(),
                'alt_text' => $photo->alt_text,
                'sort_order' => $photo->sort_order,
            ])->all(),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, string>
     */
    private function filterValues(array $filters): array
    {
        return [
            'search' => (string) ($filters['search'] ?? ''),
            'category_id' => (string) ($filters['category_id'] ?? ''),
            'transmission' => (string) ($filters['transmission'] ?? ''),
            'seats' => (string) ($filters['seats'] ?? ''),
            'min_price' => (string) ($filters['min_price'] ?? ''),
            'max_price' => (string) ($filters['max_price'] ?? ''),
            'pickup_at' => (string) ($filters['pickup_at'] ?? ''),
            'return_at' => (string) ($filters['return_at'] ?? ''),
        ];
    }
}
