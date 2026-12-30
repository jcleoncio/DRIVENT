import { Link } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import { dashboard, home, login, register } from '@/routes';
import { index as vehiclesIndex } from '@/routes/vehicles';

export default function PublicCatalogHeader({
    isAuthenticated,
    hideWhenAuthenticated = false,
}: {
    isAuthenticated: boolean;
    hideWhenAuthenticated?: boolean;
}) {
    if (hideWhenAuthenticated && isAuthenticated) {
        return null;
    }

    return (
        <header className="sticky top-0 z-30 border-b border-black/8 bg-background/70 backdrop-blur-xl backdrop-saturate-150 dark:border-white/10">
            <nav className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
                <Link href={home()} className="flex items-center gap-2.5">
                    <AppLogoIcon className="size-8" />
                    <span className="text-base font-semibold tracking-tight">
                        Drivent
                    </span>
                </Link>
                <div className="flex items-center gap-2 text-sm sm:gap-3">
                    <Button asChild variant="ghost" size="sm">
                        <Link href={vehiclesIndex()}>Browse cars</Link>
                    </Button>
                    {isAuthenticated ? (
                        <Button asChild variant="outline" size="sm">
                            <Link href={dashboard()}>Dashboard</Link>
                        </Button>
                    ) : (
                        <>
                            <Button asChild variant="ghost" size="sm">
                                <Link href={login()}>Log in</Link>
                            </Button>
                            <Button asChild size="sm">
                                <Link href={register()}>Create account</Link>
                            </Button>
                        </>
                    )}
                </div>
            </nav>
        </header>
    );
}
