import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import AppLayout from '@/layouts/app-layout';

export default function PublicCatalogLayout({ children }: { children: ReactNode }) {
    const { auth } = usePage().props;

    return auth.user ? <AppLayout>{children}</AppLayout> : children;
}
