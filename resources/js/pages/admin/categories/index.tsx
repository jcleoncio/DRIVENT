import { Head, Link, router, useForm } from '@inertiajs/react';
import { Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import {
    destroy,
    store,
    update,
} from '@/actions/App/Http/Controllers/Admin/VehicleCategoryController';
import { EmptyState } from '@/components/empty-state';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';

type Category = {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    default_daily_rate: string;
    default_security_deposit: string;
    vehicles_count: number;
};

type PaginationLink = { url: string | null; label: string; active: boolean };

type CategoryFormData = {
    _modal: boolean;
    name: string;
    description: string;
    default_daily_rate: string;
    default_security_deposit: string;
};

const peso = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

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
    const [formOpen, setFormOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(
        null,
    );
    const [deletingCategory, setDeletingCategory] = useState<Category | null>(
        null,
    );

    const form = useForm<CategoryFormData>({
        _modal: true,
        name: '',
        description: '',
        default_daily_rate: '0.00',
        default_security_deposit: '0.00',
    });

    function openCreateModal() {
        setEditingCategory(null);
        form.clearErrors();
        form.setData({
            _modal: true,
            name: '',
            description: '',
            default_daily_rate: '0.00',
            default_security_deposit: '0.00',
        });
        setFormOpen(true);
    }

    function openEditModal(category: Category) {
        setEditingCategory(category);
        form.clearErrors();
        form.setData({
            _modal: true,
            name: category.name,
            description: category.description ?? '',
            default_daily_rate: category.default_daily_rate,
            default_security_deposit: category.default_security_deposit,
        });
        setFormOpen(true);
    }

    function submitCategoryForm(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (editingCategory) {
            form.put(update(editingCategory.id).url, {
                preserveScroll: true,
                onSuccess: () => {
                    setFormOpen(false);
                    toast.success('Category updated.');
                },
            });

            return;
        }

        form.post(store().url, {
            preserveScroll: true,
            onSuccess: () => {
                setFormOpen(false);
                toast.success('Category created.');
            },
        });
    }

    function confirmDeleteCategory() {
        if (!deletingCategory) {
            return;
        }

        router.delete(destroy(deletingCategory.id).url, {
            preserveScroll: true,
            onSuccess: () => {
                setDeletingCategory(null);
                toast.success('Category removed.');
            },
        });
    }

    return (
        <>
            <Head title="Vehicle categories" />

            <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Vehicle Categories"
                    description="Define vehicle classes and default daily rates and security deposits."
                    actions={
                        <Button size="sm" onClick={openCreateModal}>
                            <Plus className="mr-1.5 size-4" />
                            Add category
                        </Button>
                    }
                />

                <Card>
                    <CardContent className="pt-6">
                        {categories.data.length > 0 ? (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Name</TableHead>
                                        <TableHead>Default Daily Rate</TableHead>
                                        <TableHead>Default Deposit</TableHead>
                                        <TableHead>Vehicles</TableHead>
                                        <TableHead className="text-right">
                                            Actions
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {categories.data.map((category) => (
                                        <TableRow key={category.id}>
                                            <TableCell>
                                                <div className="font-medium">
                                                    {category.name}
                                                </div>
                                                {category.description && (
                                                    <div className="max-w-md truncate text-xs text-muted-foreground">
                                                        {category.description}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell className="tabular-nums">
                                                {peso.format(
                                                    Number(
                                                        category.default_daily_rate,
                                                    ),
                                                )}
                                            </TableCell>
                                            <TableCell className="tabular-nums">
                                                {peso.format(
                                                    Number(
                                                        category.default_security_deposit,
                                                    ),
                                                )}
                                            </TableCell>
                                            <TableCell className="tabular-nums">
                                                {category.vehicles_count}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-1.5">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            openEditModal(
                                                                category,
                                                            )
                                                        }
                                                    >
                                                        <Pencil className="mr-1 size-3.5" />
                                                        Edit
                                                    </Button>
                                                    {category.vehicles_count ===
                                                        0 && (
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            className="text-destructive hover:text-destructive"
                                                            onClick={() =>
                                                                setDeletingCategory(
                                                                    category,
                                                                )
                                                            }
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <EmptyState
                                icon={Tags}
                                title="No vehicle categories"
                                description="Create your first vehicle category to organize your fleet and default pricing."
                                action={
                                    <Button size="sm" onClick={openCreateModal}>
                                        <Plus className="mr-1.5 size-4" />
                                        Add category
                                    </Button>
                                }
                            />
                        )}
                    </CardContent>
                </Card>

                {categories.links.length > 3 && (
                    <nav
                        className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"
                        aria-label="Category pages"
                    >
                        <span>
                            Showing {categories.from ?? 0}–{categories.to ?? 0}{' '}
                            of {categories.total}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                            {categories.links.map((link, index) =>
                                link.url ? (
                                    <Button
                                        key={index}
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
                                        key={index}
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

            {/* Add / Edit Category Modal */}
            <Dialog open={formOpen} onOpenChange={setFormOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            {editingCategory ? 'Edit category' : 'Add category'}
                        </DialogTitle>
                        <DialogDescription>
                            Set the category name and default pricing used when
                            adding vehicles.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={submitCategoryForm}
                        className="grid gap-4 py-2"
                    >
                        <div className="grid gap-1.5">
                            <Label htmlFor="category-name">Name</Label>
                            <Input
                                id="category-name"
                                value={form.data.name}
                                onChange={(event) =>
                                    form.setData('name', event.target.value)
                                }
                                placeholder="e.g. Compact Sedan"
                                required
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="grid gap-1.5">
                            <Label htmlFor="category-description">
                                Description
                            </Label>
                            <Textarea
                                id="category-description"
                                rows={3}
                                value={form.data.description}
                                onChange={(event) =>
                                    form.setData(
                                        'description',
                                        event.target.value,
                                    )
                                }
                            />
                            <InputError message={form.errors.description} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-1.5">
                                <Label htmlFor="category-daily-rate">
                                    Default daily rate (PHP)
                                </Label>
                                <Input
                                    id="category-daily-rate"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={form.data.default_daily_rate}
                                    onChange={(event) =>
                                        form.setData(
                                            'default_daily_rate',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={form.errors.default_daily_rate}
                                />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="category-deposit">
                                    Default security deposit (PHP)
                                </Label>
                                <Input
                                    id="category-deposit"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={form.data.default_security_deposit}
                                    onChange={(event) =>
                                        form.setData(
                                            'default_security_deposit',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={
                                        form.errors.default_security_deposit
                                    }
                                />
                            </div>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setFormOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing && <Spinner />}
                                {editingCategory
                                    ? 'Save changes'
                                    : 'Create category'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Category Modal */}
            <Dialog
                open={deletingCategory !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingCategory(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Remove category</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to remove{' '}
                            <span className="font-medium text-foreground">
                                {deletingCategory?.name}
                            </span>
                            ? This cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeletingCategory(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={confirmDeleteCategory}
                        >
                            Remove category
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
