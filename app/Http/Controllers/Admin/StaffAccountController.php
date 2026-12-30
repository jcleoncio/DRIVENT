<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class StaffAccountController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', Rule::in(['admin', 'staff', 'customer'])],
            'status' => ['nullable', Rule::in(['active', 'deactivated'])],
            'sort' => ['nullable', Rule::in(['name_asc', 'name_desc', 'newest', 'oldest'])],
        ]);

        $search = (string) ($filters['search'] ?? '');
        $role = (string) ($filters['role'] ?? '');
        $status = (string) ($filters['status'] ?? '');
        $sort = (string) ($filters['sort'] ?? 'name_asc');

        $query = User::query()
            ->with(['roles:id,name', 'customerProfile:user_id,phone,date_of_birth,address'])
            ->withCount('reservations')
            ->when($search !== '', function ($query) use ($search): void {
                $query->where(function ($subQuery) use ($search): void {
                    $subQuery->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhereHas('customerProfile', fn ($profileQuery) => $profileQuery->where('phone', 'like', "%{$search}%"));
                });
            })
            ->when($role !== '', fn ($query) => $query->whereHas('roles', fn ($roleQuery) => $roleQuery->where('name', $role)))
            ->when($status === 'active', fn ($query) => $query->whereNull('deactivated_at'))
            ->when($status === 'deactivated', fn ($query) => $query->whereNotNull('deactivated_at'));

        match ($sort) {
            'name_desc' => $query->orderByDesc('name'),
            'newest' => $query->orderByDesc('created_at')->orderByDesc('id'),
            'oldest' => $query->orderBy('created_at')->orderBy('id'),
            default => $query->orderBy('name'),
        };

        $users = $query
            ->paginate(15)
            ->withQueryString()
            ->through(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'roles' => $user->roles->pluck('name')->values(),
                'phone' => $user->customerProfile?->phone,
                'date_of_birth' => $user->customerProfile?->date_of_birth?->toDateString(),
                'address' => $user->customerProfile?->address,
                'email_verified' => $user->hasVerifiedEmail(),
                'is_active' => ! $user->isDeactivated(),
                'deactivated_at' => $user->deactivated_at?->toDateTimeString(),
                'reservations_count' => $user->reservations_count,
                'created_at' => $user->created_at?->toDateString(),
                'is_self' => $user->id === $request->user()?->id,
            ]);

        return Inertia::render('admin/staff-accounts', [
            'users' => $users,
            'filters' => [
                'search' => $search,
                'role' => $role,
                'status' => $status,
                'sort' => $sort,
            ],
            'counts' => [
                'all' => User::query()->count(),
                'admin' => User::query()->role('admin')->count(),
                'staff' => User::query()->role('staff')->count(),
                'customer' => User::query()->role('customer')->count(),
                'deactivated' => User::query()->whereNotNull('deactivated_at')->count(),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'password' => ['required', 'string', 'confirmed', 'min:8'],
            'role' => ['required', Rule::in(['staff', 'admin'])],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => $validated['password'],
        ]);
        $user->assignRole($validated['role']);
        event(new Registered($user));

        AuditLog::create([
            'actor_id' => $request->user()->id,
            'action' => 'user.created',
            'entity_type' => User::class,
            'entity_id' => $user->id,
            'new_values' => ['role' => $validated['role'], 'email' => $user->email],
            'created_at' => now(),
        ]);

        return to_route('admin.staff-accounts.index')
            ->with('success', 'Staff account created. A verification email was sent.');
    }

    public function updatePassword(Request $request, User $user): RedirectResponse
    {
        $validated = $request->validate([
            'password' => ['required', 'string', 'confirmed', 'min:8'],
        ]);

        $user->update(['password' => $validated['password']]);

        DB::table('sessions')->where('user_id', $user->id)->delete();

        AuditLog::create([
            'actor_id' => $request->user()->id,
            'action' => 'user.password_reset_by_admin',
            'entity_type' => User::class,
            'entity_id' => $user->id,
            'created_at' => now(),
        ]);

        return back()->with('success', "Password updated for {$user->name}.");
    }

    public function toggleStatus(Request $request, User $user): RedirectResponse
    {
        if ($user->id === $request->user()->id) {
            throw ValidationException::withMessages([
                'user' => 'You cannot deactivate your own account.',
            ]);
        }

        $willDeactivate = ! $user->isDeactivated();

        $user->forceFill([
            'deactivated_at' => $willDeactivate ? now() : null,
        ])->save();

        if ($willDeactivate) {
            DB::table('sessions')->where('user_id', $user->id)->delete();
        }

        AuditLog::create([
            'actor_id' => $request->user()->id,
            'action' => $willDeactivate ? 'user.deactivated' : 'user.reactivated',
            'entity_type' => User::class,
            'entity_id' => $user->id,
            'created_at' => now(),
        ]);

        return back()->with(
            'success',
            $willDeactivate
                ? "{$user->name} has been deactivated."
                : "{$user->name} has been reactivated.",
        );
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        if ($user->id === $request->user()->id) {
            throw ValidationException::withMessages([
                'user' => 'You cannot delete your own account.',
            ]);
        }

        try {
            $userName = $user->name;
            $user->delete();
        } catch (QueryException $exception) {
            if ($exception->getCode() !== '23000') {
                throw $exception;
            }

            throw ValidationException::withMessages([
                'user' => 'This user has reservation, payment, or audit history and cannot be permanently deleted. Deactivate the account instead.',
            ]);
        }

        return back()->with('success', "{$userName} has been deleted.");
    }
}
