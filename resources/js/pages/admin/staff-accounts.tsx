import { Form, Head, Link, router } from '@inertiajs/react';
import {
    KeyRound,
    MoreHorizontal,
    RotateCcw,
    Search,
    ShieldCheck,
    Trash2,
    UserCheck,
    UserMinus,
    UserPlus,
    Users,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import {
    destroy,
    index,
    store,
    toggleStatus,
    updatePassword,
} from '@/actions/App/Http/Controllers/Admin/StaffAccountController';
import { EmptyState } from '@/components/empty-state';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import PasswordInput from '@/components/password-input';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

type Account = {
    id: number;
    name: string;
    email: string;
    roles: string[];
    phone: string | null;
    date_of_birth: string | null;
    address: string | null;
    email_verified: boolean;
    is_active: boolean;
    deactivated_at: string | null;
    reservations_count: number;
    created_at: string | null;
    is_self: boolean;
};

type LinkItem = { url: string | null; label: string; active: boolean };
type Paginator<T> = {
    data: T[];
    links: LinkItem[];
    from: number | null;
    to: number | null;
    total: number;
};

type Filters = {
    search: string;
    role: string;
    status: string;
    sort: string;
};

type Counts = {
    all: number;
    admin: number;
    staff: number;
    customer: number;
    deactivated: number;
};

export default function StaffAccounts({
    users,
    filters,
    counts,
}: {
    users: Paginator<Account>;
    filters: Filters;
    counts: Counts;
}) {
    const [search, setSearch] = useState(filters.search);
    const [roleFilter, setRoleFilter] = useState(filters.role || 'all');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');
    const [sortBy, setSortBy] = useState(filters.sort || 'name_asc');

    const [createOpen, setCreateOpen] = useState(false);
    const [passwordUser, setPasswordUser] = useState<Account | null>(null);
    const [statusUser, setStatusUser] = useState<Account | null>(null);
    const [deleteUser, setDeleteUser] = useState<Account | null>(null);
    const [processingAction, setProcessingAction] = useState(false);

    function applyFilters(overrides?: Partial<{
        search: string;
        role: string;
        status: string;
        sort: string;
    }>) {
        const nextSearch = overrides?.search ?? search;
        const nextRole = overrides?.role ?? roleFilter;
        const nextStatus = overrides?.status ?? statusFilter;
        const nextSort = overrides?.sort ?? sortBy;

        router.get(
            index.url(),
            {
                search: nextSearch || undefined,
                role: nextRole !== 'all' ? nextRole : undefined,
                status: nextStatus !== 'all' ? nextStatus : undefined,
                sort: nextSort !== 'name_asc' ? nextSort : undefined,
            },
            { preserveState: true, preserveScroll: true },
        );
    }

    function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        applyFilters();
    }

    function resetFilters() {
        setSearch('');
        setRoleFilter('all');
        setStatusFilter('all');
        setSortBy('name_asc');
        router.get(index.url(), {}, { preserveScroll: true });
    }

    function confirmToggleStatus() {
        if (!statusUser) {
            return;
        }

        setProcessingAction(true);
        router.patch(
            toggleStatus.url(statusUser.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(
                        statusUser.is_active
                            ? `${statusUser.name} deactivated.`
                            : `${statusUser.name} reactivated.`,
                    );
                    setStatusUser(null);
                },
                onError: (errors) => {
                    if (errors.user) {
                        toast.error(errors.user);
                    }
                },
                onFinish: () => setProcessingAction(false),
            },
        );
    }

    function confirmDelete() {
        if (!deleteUser) {
            return;
        }

        setProcessingAction(true);
        router.delete(destroy.url(deleteUser.id), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(`${deleteUser.name} deleted.`);
                setDeleteUser(null);
            },
            onError: (errors) => {
                if (errors.user) {
                    toast.error(errors.user);
                }
            },
            onFinish: () => setProcessingAction(false),
        });
    }

    return (
        <>
            <Head title="User accounts" />

            <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="User Account Management"
                    description="Manage administrators, staff, and customer accounts, status, and access."
                    actions={
                        <Button size="sm" onClick={() => setCreateOpen(true)}>
                            <UserPlus className="mr-1.5 size-4" />
                            Create staff / admin
                        </Button>
                    }
                />

                {/* Summary Stat Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <StatCard
                        label="Total Users"
                        value={counts.all}
                        icon={Users}
                    />
                    <StatCard
                        label="Admins"
                        value={counts.admin}
                        icon={ShieldCheck}
                    />
                    <StatCard
                        label="Staff"
                        value={counts.staff}
                        icon={UserCheck}
                    />
                    <StatCard
                        label="Customers"
                        value={counts.customer}
                        icon={Users}
                    />
                    <StatCard
                        label="Deactivated"
                        value={counts.deactivated}
                        icon={UserMinus}
                        tone={counts.deactivated > 0 ? 'warning' : 'default'}
                    />
                </div>

                {/* Search, Filter & Sort Toolbar */}
                <Card className="py-4">
                    <CardContent>
                        <form
                            onSubmit={handleSearchSubmit}
                            className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto]"
                        >
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search name, email, or phone..."
                                    aria-label="Search users"
                                    className="pl-9"
                                />
                            </div>

                            <Select
                                value={roleFilter}
                                onValueChange={(value) => {
                                    setRoleFilter(value);
                                    applyFilters({ role: value });
                                }}
                            >
                                <SelectTrigger
                                    className="w-full"
                                    aria-label="Filter by role"
                                >
                                    <SelectValue placeholder="All roles" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        All roles
                                    </SelectItem>
                                    <SelectItem value="admin">Admin</SelectItem>
                                    <SelectItem value="staff">Staff</SelectItem>
                                    <SelectItem value="customer">
                                        Customer
                                    </SelectItem>
                                </SelectContent>
                            </Select>

                            <Select
                                value={statusFilter}
                                onValueChange={(value) => {
                                    setStatusFilter(value);
                                    applyFilters({ status: value });
                                }}
                            >
                                <SelectTrigger
                                    className="w-full"
                                    aria-label="Filter by status"
                                >
                                    <SelectValue placeholder="All statuses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        All statuses
                                    </SelectItem>
                                    <SelectItem value="active">
                                        Active
                                    </SelectItem>
                                    <SelectItem value="deactivated">
                                        Deactivated
                                    </SelectItem>
                                </SelectContent>
                            </Select>

                            <Select
                                value={sortBy}
                                onValueChange={(value) => {
                                    setSortBy(value);
                                    applyFilters({ sort: value });
                                }}
                            >
                                <SelectTrigger
                                    className="w-full"
                                    aria-label="Sort users"
                                >
                                    <SelectValue placeholder="Sort by" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="name_asc">
                                        Name (A–Z)
                                    </SelectItem>
                                    <SelectItem value="name_desc">
                                        Name (Z–A)
                                    </SelectItem>
                                    <SelectItem value="newest">
                                        Newest first
                                    </SelectItem>
                                    <SelectItem value="oldest">
                                        Oldest first
                                    </SelectItem>
                                </SelectContent>
                            </Select>

                            <div className="flex gap-1.5">
                                <Button type="submit" variant="secondary">
                                    Search
                                </Button>
                                {(search ||
                                    roleFilter !== 'all' ||
                                    statusFilter !== 'all' ||
                                    sortBy !== 'name_asc') && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={resetFilters}
                                        aria-label="Reset filters"
                                    >
                                        <RotateCcw className="size-4" />
                                    </Button>
                                )}
                            </div>
                        </form>
                    </CardContent>
                </Card>

                {/* Users Table */}
                <Card>
                    <CardContent className="pt-6">
                        {users.data.length > 0 ? (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>User</TableHead>
                                        <TableHead>Role</TableHead>
                                        <TableHead>Contact</TableHead>
                                        <TableHead>Bookings</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Email</TableHead>
                                        <TableHead>Joined</TableHead>
                                        <TableHead className="text-right">
                                            Actions
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {users.data.map((user) => (
                                        <TableRow key={user.id}>
                                            <TableCell>
                                                <div className="flex items-center gap-2 font-medium">
                                                    <span>{user.name}</span>
                                                    {user.is_self && (
                                                        <Badge
                                                            variant="outline"
                                                            className="text-[10px]"
                                                        >
                                                            You
                                                        </Badge>
                                                    )}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {user.email}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-wrap gap-1">
                                                    {user.roles.map((role) => (
                                                        <Badge
                                                            key={role}
                                                            variant="secondary"
                                                            className="capitalize"
                                                        >
                                                            {role}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                <div>{user.phone ?? '—'}</div>
                                                {user.date_of_birth && (
                                                    <div>
                                                        DOB:{' '}
                                                        {user.date_of_birth}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell className="tabular-nums">
                                                {user.reservations_count}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant="outline"
                                                    className={
                                                        user.is_active
                                                            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                                            : 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                                    }
                                                >
                                                    {user.is_active
                                                        ? 'Active'
                                                        : 'Deactivated'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        user.email_verified
                                                            ? 'outline'
                                                            : 'secondary'
                                                    }
                                                >
                                                    {user.email_verified
                                                        ? 'Verified'
                                                        : 'Pending'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground tabular-nums">
                                                {user.created_at ?? '—'}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        asChild
                                                    >
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="size-8"
                                                            aria-label={`Actions for ${user.name}`}
                                                        >
                                                            <MoreHorizontal className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem
                                                            onClick={() =>
                                                                setPasswordUser(
                                                                    user,
                                                                )
                                                            }
                                                        >
                                                            <KeyRound className="mr-2 size-4" />
                                                            Reset password
                                                        </DropdownMenuItem>
                                                        {!user.is_self && (
                                                            <>
                                                                <DropdownMenuItem
                                                                    onClick={() =>
                                                                        setStatusUser(
                                                                            user,
                                                                        )
                                                                    }
                                                                >
                                                                    {user.is_active ? (
                                                                        <>
                                                                            <UserMinus className="mr-2 size-4" />
                                                                            Deactivate
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <UserCheck className="mr-2 size-4" />
                                                                            Reactivate
                                                                        </>
                                                                    )}
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    className="text-destructive focus:text-destructive"
                                                                    onClick={() =>
                                                                        setDeleteUser(
                                                                            user,
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2 className="mr-2 size-4" />
                                                                    Delete
                                                                    account
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <EmptyState
                                icon={Users}
                                title="No matching users found"
                                description="Try adjusting your search or filter criteria."
                                action={
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={resetFilters}
                                    >
                                        Reset filters
                                    </Button>
                                }
                            />
                        )}
                    </CardContent>
                </Card>

                {users.links.length > 3 && (
                    <nav
                        className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"
                        aria-label="User pagination"
                    >
                        <p>
                            Showing {users.from ?? 0}–{users.to ?? 0} of{' '}
                            {users.total} accounts
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            {users.links.map((link, idx) =>
                                link.url ? (
                                    <Button
                                        key={idx}
                                        asChild
                                        size="sm"
                                        variant={
                                            link.active ? 'default' : 'outline'
                                        }
                                    >
                                        <Link
                                            href={link.url}
                                            preserveScroll
                                            dangerouslySetInnerHTML={{
                                                __html: link.label,
                                            }}
                                        />
                                    </Button>
                                ) : (
                                    <Button
                                        key={idx}
                                        size="sm"
                                        variant="outline"
                                        disabled
                                        dangerouslySetInnerHTML={{
                                            __html: link.label,
                                        }}
                                    />
                                ),
                            )}
                        </div>
                    </nav>
                )}
            </main>

            {/* Create Staff/Admin Account Modal */}
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Create staff / admin account</DialogTitle>
                        <DialogDescription>
                            Create an internal account, assign its role, and
                            send a verification email.
                        </DialogDescription>
                    </DialogHeader>

                    <Form
                        {...store.form()}
                        resetOnSuccess
                        disableWhileProcessing
                        onSuccess={() => {
                            setCreateOpen(false);
                            toast.success('Staff account created.');
                        }}
                        className="grid gap-4 py-2"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="name">Name</Label>
                                    <Input
                                        id="name"
                                        name="name"
                                        required
                                        autoComplete="name"
                                    />
                                    <InputError message={errors.name} />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="email">Email</Label>
                                    <Input
                                        id="email"
                                        name="email"
                                        type="email"
                                        required
                                        autoComplete="email"
                                    />
                                    <InputError message={errors.email} />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="password">
                                            Password
                                        </Label>
                                        <PasswordInput
                                            id="password"
                                            name="password"
                                            required
                                            autoComplete="new-password"
                                        />
                                        <InputError message={errors.password} />
                                    </div>

                                    <div className="grid gap-1.5">
                                        <Label htmlFor="password_confirmation">
                                            Confirm password
                                        </Label>
                                        <PasswordInput
                                            id="password_confirmation"
                                            name="password_confirmation"
                                            required
                                            autoComplete="new-password"
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="role">Role</Label>
                                    <Select name="role" defaultValue="staff">
                                        <SelectTrigger
                                            id="role"
                                            className="w-full"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="staff">
                                                Staff
                                            </SelectItem>
                                            <SelectItem value="admin">
                                                Admin
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.role} />
                                </div>

                                <DialogFooter className="pt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setCreateOpen(false)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        data-test="create-staff-account"
                                    >
                                        {processing && <Spinner />}
                                        Create account
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>

            {/* Reset Password Modal */}
            <Dialog
                open={passwordUser !== null}
                onOpenChange={(open) => !open && setPasswordUser(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Reset password</DialogTitle>
                        <DialogDescription>
                            Set a new password for{' '}
                            <span className="font-medium text-foreground">
                                {passwordUser?.name}
                            </span>
                            . Their active sessions will be signed out.
                        </DialogDescription>
                    </DialogHeader>
                    {passwordUser && (
                        <Form
                            {...updatePassword.form(passwordUser.id)}
                            resetOnSuccess
                            onSuccess={() => {
                                toast.success(
                                    `Password updated for ${passwordUser.name}.`,
                                );
                                setPasswordUser(null);
                            }}
                            className="grid gap-4 py-2"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="reset-password">
                                            New password
                                        </Label>
                                        <PasswordInput
                                            id="reset-password"
                                            name="password"
                                            required
                                            autoComplete="new-password"
                                        />
                                        <InputError message={errors.password} />
                                    </div>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="reset-password-confirm">
                                            Confirm new password
                                        </Label>
                                        <PasswordInput
                                            id="reset-password-confirm"
                                            name="password_confirmation"
                                            required
                                            autoComplete="new-password"
                                        />
                                    </div>
                                    <DialogFooter>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() =>
                                                setPasswordUser(null)
                                            }
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                        >
                                            {processing && <Spinner />}
                                            Update password
                                        </Button>
                                    </DialogFooter>
                                </>
                            )}
                        </Form>
                    )}
                </DialogContent>
            </Dialog>

            {/* Deactivate / Reactivate Modal */}
            <Dialog
                open={statusUser !== null}
                onOpenChange={(open) => !open && setStatusUser(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {statusUser?.is_active
                                ? 'Deactivate account'
                                : 'Reactivate account'}
                        </DialogTitle>
                        <DialogDescription>
                            {statusUser?.is_active
                                ? `Deactivating ${statusUser.name} signs them out immediately while preserving all reservation and audit records.`
                                : `Reactivating ${statusUser?.name} restores access to their account.`}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setStatusUser(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant={
                                statusUser?.is_active
                                    ? 'destructive'
                                    : 'default'
                            }
                            disabled={processingAction}
                            onClick={confirmToggleStatus}
                        >
                            {processingAction && <Spinner />}
                            {statusUser?.is_active
                                ? 'Deactivate'
                                : 'Reactivate'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Account Modal */}
            <Dialog
                open={deleteUser !== null}
                onOpenChange={(open) => !open && setDeleteUser(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Delete user account</DialogTitle>
                        <DialogDescription>
                            Permanently delete{' '}
                            <span className="font-medium text-foreground">
                                {deleteUser?.name}
                            </span>
                            ? Accounts with reservation, payment, or audit
                            history cannot be deleted — deactivate them instead.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeleteUser(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={processingAction}
                            onClick={confirmDelete}
                        >
                            {processingAction && <Spinner />}
                            Delete permanently
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
