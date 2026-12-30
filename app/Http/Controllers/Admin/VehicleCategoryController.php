<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Vehicle;
use App\Models\VehicleCategory;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class VehicleCategoryController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/categories/index', [
            'categories' => VehicleCategory::query()
                ->withCount([
                    'vehicles as vehicles_count' => fn ($query) => $query->withTrashed(),
                ])
                ->orderBy('name')
                ->paginate(15),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/categories/form', [
            'category' => null,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $category = VehicleCategory::create($this->validatedAttributes($request));

        if ($request->boolean('_modal')) {
            return back()->with('success', 'Vehicle category created.');
        }

        return to_route('admin.categories.edit', $category)
            ->with('success', 'Vehicle category created.');
    }

    public function edit(VehicleCategory $category): Response
    {
        return Inertia::render('admin/categories/form', [
            'category' => $category,
        ]);
    }

    public function update(Request $request, VehicleCategory $category): RedirectResponse
    {
        $category->update($this->validatedAttributes($request, $category));

        if ($request->boolean('_modal')) {
            return back()->with('success', 'Vehicle category updated.');
        }

        return to_route('admin.categories.edit', $category)
            ->with('success', 'Vehicle category updated.');
    }

    public function destroy(VehicleCategory $category): RedirectResponse
    {
        if (Vehicle::withTrashed()->whereBelongsTo($category, 'category')->exists()) {
            return back()->withErrors([
                'category' => 'A category cannot be removed while vehicles are assigned to it.',
            ]);
        }

        $category->delete();

        return to_route('admin.categories.index')
            ->with('success', 'Vehicle category removed.');
    }

    /**
     * @return array{name: string, slug: string, description: ?string, default_daily_rate: string, default_security_deposit: string}
     */
    private function validatedAttributes(Request $request, ?VehicleCategory $category = null): array
    {
        $name = $request->input('name');
        $attributes = [
            ...$request->only([
                'name',
                'description',
                'default_daily_rate',
                'default_security_deposit',
            ]),
            'slug' => Str::slug(is_string($name) ? $name : ''),
        ];

        return Validator::make($attributes, [
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('vehicle_categories', 'name')->ignore($category?->id),
            ],
            'slug' => [
                'required',
                'string',
                'max:100',
                Rule::unique('vehicle_categories', 'slug')->ignore($category?->id),
            ],
            'description' => ['nullable', 'string'],
            'default_daily_rate' => ['required', 'decimal:0,2', 'min:0'],
            'default_security_deposit' => ['required', 'decimal:0,2', 'min:0'],
        ])->validate();
    }
}
