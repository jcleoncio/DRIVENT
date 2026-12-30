import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function StatCard({
    label,
    value,
    helper,
    icon: Icon,
    tone = 'default',
    className,
}: {
    label: string;
    value: ReactNode;
    helper?: string;
    icon?: LucideIcon;
    tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
    className?: string;
}) {
    const iconToneClasses: Record<typeof tone, string> = {
        default: 'bg-muted text-muted-foreground',
        primary: 'bg-primary/10 text-primary',
        success: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        warning: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
        danger: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    };

    return (
        <Card className={cn('py-4 shadow-xs', className)}>
            <CardContent className="flex items-start justify-between gap-3 px-5">
                <div className="min-w-0 space-y-1">
                    <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                        {label}
                    </p>
                    <div className="text-2xl font-semibold tracking-tight tabular-nums">
                        {value}
                    </div>
                    {helper && (
                        <p className="text-xs text-muted-foreground">{helper}</p>
                    )}
                </div>
                {Icon && (
                    <div
                        className={cn(
                            'flex size-9 shrink-0 items-center justify-center rounded-lg',
                            iconToneClasses[tone],
                        )}
                    >
                        <Icon className="size-4" />
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
