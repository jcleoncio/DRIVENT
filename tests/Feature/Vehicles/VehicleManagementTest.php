<?php

use App\Models\Vehicle;
use App\Models\VehicleCategory;
use App\Models\VehiclePhoto;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->withoutVite();

    foreach (['customer', 'staff', 'admin'] as $roleName) {
        Role::findOrCreate($roleName, 'web');
    }
});

test('staff can view the vehicle list and a vehicle detail', function () {
    $staff = User::factory()->create();
    $staff->assignRole('staff');
    $vehicle = createVehicleForTest();

    $this->actingAs($staff)
        ->get(route('vehicles.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('vehicles/index')
            ->has('vehicles.data', 1));

    $this->get(route('vehicles.show', $vehicle))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('vehicles/show')
            ->where('vehicle.id', $vehicle->id));
});

test('customers can browse the public vehicle catalog', function () {
    $customer = User::factory()->create();
    $customer->assignRole('customer');

    $this->actingAs($customer)
        ->get(route('vehicles.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('vehicles/index'));
});

test('guests can browse the public vehicle list', function () {
    $this->get(route('vehicles.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('vehicles/index'));
});

test('staff cannot change vehicles or manage categories', function () {
    $staff = User::factory()->create();
    $staff->assignRole('staff');
    $vehicle = createVehicleForTest();

    $this->actingAs($staff)
        ->get(route('admin.vehicles.create'))
        ->assertForbidden();

    $this->get(route('admin.vehicles.index'))
        ->assertForbidden();

    $this->delete(route('admin.vehicles.destroy', $vehicle))
        ->assertForbidden();

    $this->get(route('admin.categories.index'))
        ->assertForbidden();
});

test('admin can create categories and remove an unused category', function () {
    $admin = User::factory()->create();
    $admin->assignRole('admin');

    $response = $this->actingAs($admin)->post(route('admin.categories.store'), [
        'name' => 'Compact SUV',
        'description' => 'Local sample category',
        'default_daily_rate' => '2500.00',
        'default_security_deposit' => '7000.00',
    ]);

    $category = VehicleCategory::where('slug', 'compact-suv')->firstOrFail();
    $response->assertRedirect(route('admin.categories.edit', $category));
    $this->assertModelExists($category);

    $this->delete(route('admin.categories.destroy', $category))
        ->assertRedirect(route('admin.categories.index'));
    $this->assertDatabaseMissing('vehicle_categories', ['id' => $category->id]);
});

test('admin category list counts soft-deleted vehicles', function () {
    $admin = User::factory()->create();
    $admin->assignRole('admin');
    $category = createCategoryForTest();
    $vehicle = createVehicleForTest($category);
    $vehicle->delete();

    $this->actingAs($admin)
        ->get(route('admin.categories.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/categories/index')
            ->where('categories.data.0.vehicles_count', 1));
});

test('admin can create a vehicle with multiple public images', function () {
    Storage::fake('public');
    $admin = User::factory()->create();
    $admin->assignRole('admin');
    $category = createCategoryForTest();

    $response = $this->actingAs($admin)->post(route('admin.vehicles.store'), [
        ...vehicleAttributesForTest($category),
        'photos' => [
            UploadedFile::fake()->image('front.jpg'),
            UploadedFile::fake()->image('side.png'),
        ],
    ]);

    $vehicle = Vehicle::where('plate_number', 'ABC-1234')->firstOrFail();
    $response->assertRedirect(route('admin.vehicles.edit', $vehicle));
    expect($vehicle->photos)->toHaveCount(2);
    $this->assertDatabaseHas('vehicles', [
        'id' => $vehicle->id,
        'daily_rate' => '1800.00',
    ]);

    foreach ($vehicle->photos as $photo) {
        expect($photo->disk)->toBe('public');
        Storage::disk('public')->assertExists($photo->path);
    }
});

test('vehicle creation rejects photos outside image type and size limits', function (
    string $filename,
    string $contentType,
    int $size,
) {
    Storage::fake('public');
    $admin = User::factory()->create();
    $admin->assignRole('admin');
    $category = createCategoryForTest();
    $photo = $contentType === 'image'
        ? UploadedFile::fake()->image($filename)->size($size)
        : UploadedFile::fake()->create($filename, $size, $contentType);

    $this->actingAs($admin)
        ->from(route('admin.vehicles.create'))
        ->post(route('admin.vehicles.store'), [
            ...vehicleAttributesForTest($category),
            'photos' => [$photo],
        ])
        ->assertRedirect(route('admin.vehicles.create'))
        ->assertSessionHasErrors('photos.0');

    $this->assertDatabaseMissing('vehicles', ['plate_number' => 'ABC-1234']);
    Storage::disk('public')->assertDirectoryEmpty('vehicles');
})->with([
    'not an image' => ['manual.txt', 'text/plain', 10],
    'over 2 MB' => ['large.jpg', 'image', 2049],
]);

test('admin can update a vehicle and its category', function () {
    $admin = User::factory()->create();
    $admin->assignRole('admin');
    $category = createCategoryForTest();
    $vehicle = createVehicleForTest($category);
    $newCategory = createCategoryForTest('Wagon');

    $this->actingAs($admin)
        ->put(route('admin.vehicles.update', $vehicle), [
            ...vehicleAttributesForTest($newCategory),
            'plate_number' => $vehicle->plate_number,
            'name' => 'Updated Sedan',
        ])
        ->assertRedirect(route('admin.vehicles.edit', $vehicle));

    expect($vehicle->fresh()->name)->toBe('Updated Sedan')
        ->and($vehicle->fresh()->category_id)->toBe($newCategory->id);
});

test('a category with a vehicle cannot be deleted', function () {
    $admin = User::factory()->create();
    $admin->assignRole('admin');
    $category = createCategoryForTest();
    createVehicleForTest($category);

    $this->actingAs($admin)
        ->delete(route('admin.categories.destroy', $category))
        ->assertSessionHasErrors('category');

    $this->assertModelExists($category);
});

test('admin can reorder and delete photos and soft-delete a vehicle', function () {
    Storage::fake('public');
    $admin = User::factory()->create();
    $admin->assignRole('admin');
    $vehicle = createVehicleForTest();
    $photo = $vehicle->photos()->create([
        'disk' => 'public',
        'path' => UploadedFile::fake()->image('vehicle.jpg')->storePublicly('vehicles', 'public'),
        'alt_text' => 'Vehicle front',
        'sort_order' => 0,
    ]);

    $this->actingAs($admin)
        ->patch(route('admin.vehicles.photos.order', [$vehicle, $photo]), [
            'sort_order' => 3,
        ])
        ->assertRedirect();
    expect($photo->fresh()->sort_order)->toBe(3);

    $this->delete(route('admin.vehicles.photos.destroy', [$vehicle, $photo]))
        ->assertRedirect();
    Storage::disk('public')->assertMissing($photo->path);
    $this->assertDatabaseMissing('vehicle_photos', ['id' => $photo->id]);

    $this->delete(route('admin.vehicles.destroy', $vehicle))
        ->assertRedirect(route('admin.vehicles.index'));
    expect(Vehicle::withTrashed()->findOrFail($vehicle->id)->trashed())->toBeTrue();
});

test('admin fleet list filters by search, category, and status', function () {
    $admin = User::factory()->create();
    $admin->assignRole('admin');
    $category = createCategoryForTest();
    $target = createVehicleForTest($category);
    $target->update(['status' => 'maintenance']);

    createVehicleForTest(createCategoryForTest('Other Category'), 'XYZ-9999');

    $this->actingAs($admin)
        ->get(route('admin.vehicles.index', [
            'search' => 'Toyota',
            'category_id' => $category->id,
            'status' => 'maintenance',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/vehicles/index')
            ->has('vehicles.data', 1)
            ->where('vehicles.data.0.id', $target->id));
});

function createCategoryForTest(string $name = 'Sedan'): VehicleCategory
{
    return VehicleCategory::create([
        'name' => $name,
        'slug' => str($name)->slug(),
        'default_daily_rate' => '1800.00',
        'default_security_deposit' => '5000.00',
    ]);
}

function createVehicleForTest(
    ?VehicleCategory $category = null,
    string $plate = 'ABC-1234',
): Vehicle {
    $category ??= createCategoryForTest();

    return Vehicle::create([
        'category_id' => $category->id,
        'name' => 'Test Vehicle',
        'plate_number' => $plate,
        'make' => 'Toyota',
        'model' => 'Vios',
        'year' => 2024,
        'seats' => 5,
        'transmission' => 'automatic',
        'current_mileage' => 12000,
        'status' => 'available',
        'daily_rate' => '1800.00',
        'security_deposit' => '5000.00',
    ]);
}

/**
 * @return array<string, mixed>
 */
function vehicleAttributesForTest(VehicleCategory $category): array
{
    return [
        'category_id' => $category->id,
        'name' => 'Test Vehicle',
        'plate_number' => 'ABC-1234',
        'make' => 'Toyota',
        'model' => 'Vios',
        'year' => 2024,
        'seats' => 5,
        'transmission' => 'automatic',
        'current_mileage' => 12000,
        'status' => 'available',
        'daily_rate' => '1800.00',
        'security_deposit' => '5000.00',
    ];
}
