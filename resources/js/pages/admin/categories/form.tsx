import { Form, Head, Link } from '@inertiajs/react';
import {
    store,
    update,
} from '@/actions/App/Http/Controllers/Admin/VehicleCategoryController';
import { index as categoriesIndex } from '@/routes/admin/categories';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Category = {
    id: number;
    name: string;
    description: string | null;
    default_daily_rate: string;
    default_security_deposit: string;
};

export default function CategoryForm({
    category,
}: {
    category: Category | null;
}) {
    const form = category ? update.form(category.id) : store.form();

    return (
        <>
            <Head title={category ? 'Edit category' : 'Add category'} />
            <main className="mx-auto w-full max-w-3xl p-6">
                <Card>
                    <CardHeader>
                        <CardTitle>
                            {category ? 'Edit category' : 'Add category'}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Form
                            {...form}
                            disableWhileProcessing
                            className="grid gap-5"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="name">Name</Label>
                                        <Input
                                            id="name"
                                            name="name"
                                            required
                                            defaultValue={category?.name ?? ''}
                                        />
                                        <InputError message={errors.name} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="description">
                                            Description
                                        </Label>
                                        <textarea
                                            id="description"
                                            name="description"
                                            defaultValue={
                                                category?.description ?? ''
                                            }
                                            className="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        />
                                        <InputError
                                            message={errors.description}
                                        />
                                    </div>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="default_daily_rate">
                                                Default daily rate (PHP)
                                            </Label>
                                            <Input
                                                id="default_daily_rate"
                                                name="default_daily_rate"
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                required
                                                defaultValue={
                                                    category?.default_daily_rate ??
                                                    ''
                                                }
                                            />
                                            <InputError
                                                message={
                                                    errors.default_daily_rate
                                                }
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="default_security_deposit">
                                                Default security deposit (PHP)
                                            </Label>
                                            <Input
                                                id="default_security_deposit"
                                                name="default_security_deposit"
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                required
                                                defaultValue={
                                                    category?.default_security_deposit ??
                                                    ''
                                                }
                                            />
                                            <InputError
                                                message={
                                                    errors.default_security_deposit
                                                }
                                            />
                                        </div>
                                    </div>
                                    <div className="flex gap-3">
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                        >
                                            {category ? 'Save changes' : 'Create category'}
                                        </Button>
                                        <Link href={categoriesIndex()}>
                                            <Button variant="outline" type="button">
                                                Cancel
                                            </Button>
                                        </Link>
                                    </div>
                                </>
                            )}
                        </Form>
                    </CardContent>
                </Card>
            </main>
        </>
    );
}
