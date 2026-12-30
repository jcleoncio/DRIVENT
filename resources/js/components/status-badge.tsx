import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<string, { label: string; className: string }> = {
    pending: {
        label: 'Pending',
        className:
            'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    },
    awaiting_down_payment: {
        label: 'Awaiting down payment',
        className:
            'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    },
    confirmed: {
        label: 'Confirmed',
        className:
            'border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    },
    active: {
        label: 'Active',
        className:
            'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    },
    completed: {
        label: 'Completed',
        className:
            'border-slate-500/25 bg-slate-500/10 text-slate-700 dark:text-slate-300',
    },
    rejected: {
        label: 'Rejected',
        className:
            'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    },
    cancelled: {
        label: 'Cancelled',
        className:
            'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    },
    expired: {
        label: 'Expired',
        className:
            'border-zinc-500/25 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
    },
    no_show: {
        label: 'No-show',
        className:
            'border-orange-500/25 bg-orange-500/10 text-orange-700 dark:text-orange-300',
    },
    available: {
        label: 'Available',
        className:
            'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    },
    maintenance: {
        label: 'Maintenance',
        className:
            'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    },
    retired: {
        label: 'Retired',
        className:
            'border-zinc-500/25 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
    },
    verified: {
        label: 'Verified',
        className:
            'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    },
    approved: {
        label: 'Approved',
        className:
            'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    },
};

export function StatusBadge({
    status,
    label,
    className,
}: {
    status: string;
    label?: string;
    className?: string;
}) {
    const normalized = status.toLowerCase();
    const config = STATUS_STYLES[normalized] ?? {
        label: status.replaceAll('_', ' '),
        className: 'border-border bg-muted text-muted-foreground',
    };

    return (
        <Badge
            variant="outline"
            className={cn('font-medium capitalize', config.className, className)}
        >
            {label ?? config.label}
        </Badge>
    );
}
