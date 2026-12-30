import { cn } from '@/lib/utils';

export default function AppLogoIcon({ className }: { className?: string }) {
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/60 bg-background',
                className,
            )}
        >
            <img
                src="/drivent_lght.jpeg"
                alt="Drivent"
                className="size-full object-cover dark:hidden"
            />
            <img
                src="/drivent_drk.jpeg"
                alt="Drivent"
                className="hidden size-full object-cover dark:block"
            />
        </span>
    );
}
