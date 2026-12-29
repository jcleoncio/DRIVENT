import { Head } from '@inertiajs/react';
import { dashboard } from '@/routes/staff';
import {
    Card,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

export default function StaffDashboard() {
    return (
        <>
            <Head title="Staff dashboard" />
            <div className="p-6">
                <Card>
                    <CardHeader>
                        <CardTitle>Staff dashboard</CardTitle>
                        <CardDescription>
                            Operational rental tools will be available here.
                        </CardDescription>
                    </CardHeader>
                </Card>
            </div>
        </>
    );
}

StaffDashboard.layout = {
    breadcrumbs: [
        {
            title: 'Staff dashboard',
            href: dashboard(),
        },
    ],
};
