import { CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseIsoDate(value: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
    }

    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
}

function toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

export function DatePicker({
    value,
    onChange,
    name,
    placeholder = 'Pick a date',
    className,
}: {
    value: string;
    onChange: (nextValue: string) => void;
    name?: string;
    placeholder?: string;
    className?: string;
}) {
    const selectedDate = parseIsoDate(value);
    const [open, setOpen] = useState(false);
    const [viewDate, setViewDate] = useState<Date>(
        () => selectedDate ?? new Date(),
    );

    const monthLabel = useMemo(
        () =>
            new Intl.DateTimeFormat(undefined, {
                month: 'long',
                year: 'numeric',
            }).format(viewDate),
        [viewDate],
    );

    const days = useMemo(() => {
        const year = viewDate.getFullYear();
        const month = viewDate.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const cells: (Date | null)[] = [];
        for (let i = 0; i < firstDay; i += 1) {
            cells.push(null);
        }
        for (let day = 1; day <= daysInMonth; day += 1) {
            cells.push(new Date(year, month, day));
        }

        return cells;
    }, [viewDate]);

    const formattedValue = selectedDate
        ? new Intl.DateTimeFormat(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
          }).format(selectedDate)
        : placeholder;

    return (
        <>
            {name && <input type="hidden" name={name} value={value} />}
            <DropdownMenu open={open} onOpenChange={setOpen}>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className={cn(
                            'h-9 justify-start gap-2 font-normal',
                            !selectedDate && 'text-muted-foreground',
                            className,
                        )}
                    >
                        <CalendarIcon className="size-3.5 text-muted-foreground" />
                        <span>{formattedValue}</span>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-64 p-3" align="start">
                    <div className="mb-2 flex items-center justify-between">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={() =>
                                setViewDate(
                                    new Date(
                                        viewDate.getFullYear(),
                                        viewDate.getMonth() - 1,
                                        1,
                                    ),
                                )
                            }
                        >
                            <ChevronLeft className="size-4" />
                        </Button>
                        <span className="text-xs font-semibold">
                            {monthLabel}
                        </span>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={() =>
                                setViewDate(
                                    new Date(
                                        viewDate.getFullYear(),
                                        viewDate.getMonth() + 1,
                                        1,
                                    ),
                                )
                            }
                        >
                            <ChevronRight className="size-4" />
                        </Button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
                        {WEEKDAYS.map((day) => (
                            <div key={day} className="py-1">
                                {day}
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                        {days.map((date, idx) => {
                            if (!date) {
                                return <div key={`empty-${idx}`} />;
                            }

                            const iso = toIsoDate(date);
                            const isSelected = iso === value;

                            return (
                                <button
                                    key={iso}
                                    type="button"
                                    onClick={() => {
                                        onChange(iso);
                                        setOpen(false);
                                    }}
                                    className={cn(
                                        'flex size-8 items-center justify-center rounded-md text-xs transition-colors',
                                        isSelected
                                            ? 'bg-primary font-semibold text-primary-foreground'
                                            : 'hover:bg-accent hover:text-accent-foreground',
                                    )}
                                >
                                    {date.getDate()}
                                </button>
                            );
                        })}
                    </div>
                </DropdownMenuContent>
            </DropdownMenu>
        </>
    );
}
