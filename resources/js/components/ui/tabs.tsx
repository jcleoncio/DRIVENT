import * as React from 'react';

import { cn } from '@/lib/utils';

type TabsContextValue = {
    value: string;
    onValueChange: (value: string) => void;
};

const TabsContext = React.createContext<TabsContextValue | null>(null);

function useTabsContext() {
    const context = React.useContext(TabsContext);
    if (!context) {
        throw new Error('Tabs components must be used within <Tabs>.');
    }
    return context;
}

function Tabs({
    value: controlledValue,
    defaultValue = '',
    onValueChange,
    className,
    children,
    ...props
}: React.ComponentProps<'div'> & {
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
}) {
    const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue);
    const isControlled = controlledValue !== undefined;
    const value = isControlled ? controlledValue : uncontrolledValue;

    const handleValueChange = React.useCallback(
        (nextValue: string) => {
            if (!isControlled) {
                setUncontrolledValue(nextValue);
            }
            onValueChange?.(nextValue);
        },
        [isControlled, onValueChange],
    );

    return (
        <TabsContext.Provider value={{ value, onValueChange: handleValueChange }}>
            <div
                data-slot="tabs"
                className={cn('flex flex-col gap-3', className)}
                {...props}
            >
                {children}
            </div>
        </TabsContext.Provider>
    );
}

function TabsList({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            role="tablist"
            data-slot="tabs-list"
            className={cn(
                'inline-flex h-10 w-fit items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground',
                className,
            )}
            {...props}
        />
    );
}

function TabsTrigger({
    value,
    className,
    onClick,
    ...props
}: React.ComponentProps<'button'> & { value: string }) {
    const { value: activeValue, onValueChange } = useTabsContext();
    const isActive = activeValue === value;

    return (
        <button
            type="button"
            role="tab"
            aria-selected={isActive}
            data-state={isActive ? 'active' : 'inactive'}
            data-slot="tabs-trigger"
            onClick={(event) => {
                onValueChange(value);
                onClick?.(event);
            }}
            className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50',
                isActive
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                className,
            )}
            {...props}
        />
    );
}

function TabsContent({
    value,
    forceMount = false,
    className,
    ...props
}: React.ComponentProps<'div'> & { value: string; forceMount?: boolean }) {
    const { value: activeValue } = useTabsContext();
    const isActive = activeValue === value;

    if (!isActive && !forceMount) {
        return null;
    }

    return (
        <div
            role="tabpanel"
            hidden={!isActive}
            data-slot="tabs-content"
            className={cn('outline-none', !isActive && 'hidden', className)}
            {...props}
        />
    );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
