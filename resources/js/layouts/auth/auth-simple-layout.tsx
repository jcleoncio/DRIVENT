import { Link } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="flex min-h-svh items-center justify-center p-4 sm:p-6 md:p-10">
            <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-black/10 bg-card/75 shadow-[0_24px_60px_rgb(0,0,0,0.1),inset_0_1px_0_0_rgba(255,255,255,0.85)] backdrop-blur-2xl backdrop-saturate-150 lg:grid-cols-2 dark:border-white/15 dark:bg-neutral-900/70 dark:shadow-[0_24px_60px_rgb(0,0,0,0.55),inset_0_1px_0_0_rgba(255,255,255,0.1)]">
                {/* Left column: video background with Drivent title & slogan */}
                <div className="relative flex min-h-56 flex-col justify-between overflow-hidden bg-black p-6 text-white sm:p-8 lg:min-h-[580px]">
                    <video
                        src="/dvbg.mp4"
                        autoPlay
                        loop
                        muted
                        playsInline
                        aria-hidden="true"
                        className="absolute inset-0 size-full object-cover"
                    />
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/35 to-black/85"
                    />

                    <div className="relative z-10">
                        <Link
                            href={home()}
                            className="inline-flex items-center gap-2.5"
                        >
                            <AppLogoIcon className="size-9 border-white/20" />
                            <span className="text-lg font-semibold tracking-tight text-white">
                                Drivent
                            </span>
                        </Link>
                    </div>

                    <div className="relative z-10 mt-8 space-y-2 lg:mt-0">
                        <p className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                            Drive on your own terms.
                        </p>
                        <p className="text-sm text-white/75">
                            Reliable self-drive rentals with transparent rates,
                            instant availability checks, and seamless handovers.
                        </p>
                    </div>
                </div>

                {/* Right column: Auth form */}
                <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
                    <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
                        {(title || description) && (
                            <div className="space-y-1 text-center lg:text-left">
                                {title && (
                                    <h1 className="text-xl font-semibold tracking-tight">
                                        {title}
                                    </h1>
                                )}
                                {description && (
                                    <p className="text-sm text-muted-foreground">
                                        {description}
                                    </p>
                                )}
                            </div>
                        )}
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
