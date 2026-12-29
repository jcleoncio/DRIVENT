import { Head, Link } from '@inertiajs/react';
import { destroy } from '@/actions/App/Http/Controllers/Admin/VehicleCategoryController';
import {
    create as createCategory,
    edit as editCategory,
} from '@/routes/admin/categories';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

type Category = {
    id: number;
    name: string;
    slug: string;
    default_daily_rate: string;
    default_security_deposit: string;
    vehicles_count: number;
};
type PaginationLink = { url: string | null; label: string; active: boolean };

export default function CategoriesIndex({
    categories,
}: {
    categories: {
        data: Category[];
        links: PaginationLink[];
        from: number | null;
        to: number | null;
        total: number;
    };
}) {
    return (
        <>
            <Head title="Vehicle categories" />
            <main className="flex flex-col gap-6 p-6">
                <header className="flex items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            Vehicle categories
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Manage fleet categories and their default rates.
                        </p>
                    </div>
                    <Link href={createCategory()}>
                        <Button>Add category</Button>
                    </Link>
                </header>

                <Card>
                    <CardHeader>
                        <CardTitle>Categories</CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="border-b text-left">
                                <tr>
                                    <th className="py-3 pr-4">Name</th>
                                    <th className="py-3 pr-4">Default daily rate</th>
                                    <th className="py-3 pr-4">Default deposit</th>
                                    <th className="py-3 pr-4">Vehicles</th>
                                    <th className="py-3">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {categories.data.map((category) => (
                                    <tr
                                        key={category.id}
                                        className="border-b last:border-0"
                                    >
                                        <td className="py-3 pr-4">
                                            {category.name}
                                        </td>
                                        <td className="py-3 pr-4">
                                            PHP {category.default_daily_rate}
                                        </td>
                                        <td className="py-3 pr-4">
                                            PHP {category.default_security_deposit}
                                        </td>
                                        <td className="py-3 pr-4">
                                            {category.vehicles_count}
                                        </td>
                                        <td className="flex gap-2 py-3">
                                            <Link
                                                href={editCategory(category.id)}
                                            >
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                >
                                                    Edit
                                                </Button>
                                            </Link>
                                            {category.vehicles_count === 0 && (
                                                <Link
                                                    href={destroy(
                                                        category.id,
                                                    ).url}
                                                    method="delete"
                                                    as="button"
                                                    className="rounded-md bg-destructive px-3 py-1.5 text-sm text-destructive-foreground"
                                                >
                                                    Remove
                                                </Link>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>
                <nav
                    className="flex flex-wrap items-center justify-between gap-3"
                    aria-label="Category pages"
                >
                    <p className="text-sm text-muted-foreground">
                        Showing {categories.from ?? 0}–{categories.to ?? 0} of{' '}
                        {categories.total}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {categories.links.map((link, index) =>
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
            </main>
        </>
    );
}
