import { Form, Head, Link } from '@inertiajs/react';
import { store } from '@/actions/App/Http/Controllers/Admin/StaffAccountController';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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

type Account = {
    id: number;
    name: string;
    email: string;
    roles: string[];
    email_verified: boolean;
};

type LinkItem = { url: string | null; label: string; active: boolean };
type Paginator<T> = {
    data: T[];
    links: LinkItem[];
    from: number | null;
    to: number | null;
    total: number;
};

export default function StaffAccounts({ users }: { users: Paginator<Account> }) {
    return (
        <>
            <Head title="Staff accounts" />

            <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
                <Card>
                    <CardHeader>
                        <CardTitle>Create staff account</CardTitle>
                        <CardDescription>
                            Create an account, assign its role, and send an email verification link.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Form
                            {...store.form()}
                            resetOnSuccess
                            disableWhileProcessing
                            className="grid gap-4 md:grid-cols-2"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="name">Name</Label>
                                        <Input
                                            id="name"
                                            name="name"
                                            required
                                            autoComplete="name"
                                        />
                                        <InputError message={errors.name} />
                                    </div>

                                    <div className="grid gap-2">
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

                                    <div className="grid gap-2">
                                        <Label htmlFor="password">Password</Label>
                                        <PasswordInput
                                            id="password"
                                            name="password"
                                            required
                                            autoComplete="new-password"
                                        />
                                        <InputError message={errors.password} />
                                    </div>

                                    <div className="grid gap-2">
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

                                    <div className="grid gap-2">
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

                                    <div className="flex items-end">
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            data-test="create-staff-account"
                                        >
                                            {processing && <Spinner />}
                                            Create account
                                        </Button>
                                    </div>
                                </>
                            )}
                        </Form>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Staff and admin accounts</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="border-b text-left">
                                    <tr>
                                        <th className="py-3 pr-4">Name</th>
                                        <th className="py-3 pr-4">Email</th>
                                        <th className="py-3">Roles</th>
                                        <th className="py-3">Verification</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.data.map((user) => (
                                        <tr
                                            key={user.id}
                                            className="border-b last:border-0"
                                        >
                                            <td className="py-3 pr-4">
                                                {user.name}
                                            </td>
                                            <td className="py-3 pr-4">
                                                {user.email}
                                            </td>
                                            <td className="py-3">
                                                {user.roles.join(', ') || 'None'}
                                            </td>
                                            <td className="py-3">
                                                {user.email_verified ? 'Verified' : 'Pending'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <nav
                            className="mt-4 flex flex-wrap items-center justify-between gap-3"
                            aria-label="Staff account pages"
                        >
                            <p className="text-sm text-muted-foreground">
                                Showing {users.from ?? 0}–{users.to ?? 0} of {users.total}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {users.links.map((link, index) =>
                                    link.url ? (
                                        <Link
                                            key={`${link.label}-${index}`}
                                            href={link.url}
                                            className={`rounded-md border px-3 py-1.5 text-sm ${link.active ? 'bg-primary text-primary-foreground' : 'bg-background'}`}
                                        >
                                            {link.label.replace(/&laquo;|&raquo;/g, '')}
                                        </Link>
                                    ) : null,
                                )}
                            </div>
                        </nav>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

StaffAccounts.layout = {
    title: 'Staff accounts',
};
