import { Link, usePage } from '@inertiajs/react';
import { dashboard, home, login, register } from '@/routes';
import { index as vehiclesIndex } from '@/routes/vehicles';
import type { Auth } from '@/types';

export default function PublicCatalogHeader({
    isAuthenticated,
    hideForStaffAndAdmin = false,
}: {
    isAuthenticated: boolean;
    hideForStaffAndAdmin?: boolean;
}) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const hasStaffNavigation = auth.user?.roles?.some((role) => ['staff', 'admin'].includes(role)) ?? false;

    if (hideForStaffAndAdmin && hasStaffNavigation) {
        return null;
    }

    return (
        <header className="border-b bg-background">
            <nav className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
                <Link href={home()} className="text-lg font-bold tracking-tight">
                    Drivent
                </Link>
                <div className="flex items-center gap-3 text-sm">
                    <Link href={vehiclesIndex()} className="text-muted-foreground hover:text-foreground">
                        Browse cars
                    </Link>
                    {isAuthenticated ? (
                        <Link href={dashboard()} className="rounded-md border px-3 py-2 hover:bg-muted">
                            Dashboard
                        </Link>
                    ) : (
                        <>
                            <Link href={login()} className="text-muted-foreground hover:text-foreground">
                                Log in
                            </Link>
                            <Link href={register()} className="rounded-md border px-3 py-2 hover:bg-muted">
                                Create account
                            </Link>
                        </>
                    )}
                </div>
            </nav>
        </header>
    );
}
