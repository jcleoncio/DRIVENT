import { ArrowLeft, ArrowRight } from 'lucide-react';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type CarouselContextProps = {
    currentIndex: number;
    itemCount: number;
    setItemCount: React.Dispatch<React.SetStateAction<number>>;
    scrollPrev: () => void;
    scrollNext: () => void;
    scrollTo: (index: number) => void;
    canScrollPrev: boolean;
    canScrollNext: boolean;
};

const CarouselContext = React.createContext<CarouselContextProps | null>(null);

function useCarousel() {
    const context = React.useContext(CarouselContext);
    if (!context) {
        throw new Error('useCarousel must be used within a <Carousel />');
    }
    return context;
}

function Carousel({
    className,
    children,
    ...props
}: React.ComponentProps<'div'>) {
    const [currentIndex, setCurrentIndex] = React.useState(0);
    const [itemCount, setItemCount] = React.useState(0);

    const canScrollPrev = currentIndex > 0;
    const canScrollNext = currentIndex < itemCount - 1;

    const scrollPrev = React.useCallback(() => {
        setCurrentIndex((prev) => Math.max(0, prev - 1));
    }, []);

    const scrollNext = React.useCallback(() => {
        setCurrentIndex((prev) => Math.min(Math.max(0, itemCount - 1), prev + 1));
    }, [itemCount]);

    const scrollTo = React.useCallback(
        (index: number) => {
            setCurrentIndex(
                Math.max(0, Math.min(Math.max(0, itemCount - 1), index)),
            );
        },
        [itemCount],
    );

    const handleKeyDown = React.useCallback(
        (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                scrollPrev();
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                scrollNext();
            }
        },
        [scrollPrev, scrollNext],
    );

    return (
        <CarouselContext.Provider
            value={{
                currentIndex,
                itemCount,
                setItemCount,
                scrollPrev,
                scrollNext,
                scrollTo,
                canScrollPrev,
                canScrollNext,
            }}
        >
            <div
                onKeyDownCapture={handleKeyDown}
                className={cn('relative', className)}
                role="region"
                aria-roledescription="carousel"
                data-slot="carousel"
                {...props}
            >
                {children}
            </div>
        </CarouselContext.Provider>
    );
}

function CarouselContent({
    className,
    children,
    ...props
}: React.ComponentProps<'div'>) {
    const { currentIndex, setItemCount } = useCarousel();
    const count = React.Children.count(children);

    React.useEffect(() => {
        setItemCount(count);
    }, [count, setItemCount]);

    return (
        <div className="overflow-hidden rounded-xl" data-slot="carousel-viewport">
            <div
                className={cn(
                    'flex transition-transform duration-300 ease-out',
                    className,
                )}
                style={{ transform: `translateX(-${currentIndex * 100}%)` }}
                data-slot="carousel-content"
                {...props}
            >
                {children}
            </div>
        </div>
    );
}

function CarouselItem({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            role="group"
            aria-roledescription="slide"
            data-slot="carousel-item"
            className={cn('min-w-0 shrink-0 grow-0 basis-full', className)}
            {...props}
        />
    );
}

function CarouselPrevious({
    className,
    variant = 'outline',
    size = 'icon',
    ...props
}: React.ComponentProps<typeof Button>) {
    const { scrollPrev, canScrollPrev } = useCarousel();

    return (
        <Button
            type="button"
            variant={variant}
            size={size}
            data-slot="carousel-previous"
            className={cn(
                'absolute top-1/2 left-3 z-10 size-9 -translate-y-1/2 rounded-full bg-background/85 shadow-sm backdrop-blur-xs',
                className,
            )}
            disabled={!canScrollPrev}
            onClick={scrollPrev}
            aria-label="Previous slide"
            {...props}
        >
            <ArrowLeft className="size-4" />
        </Button>
    );
}

function CarouselNext({
    className,
    variant = 'outline',
    size = 'icon',
    ...props
}: React.ComponentProps<typeof Button>) {
    const { scrollNext, canScrollNext } = useCarousel();

    return (
        <Button
            type="button"
            variant={variant}
            size={size}
            data-slot="carousel-next"
            className={cn(
                'absolute top-1/2 right-3 z-10 size-9 -translate-y-1/2 rounded-full bg-background/85 shadow-sm backdrop-blur-xs',
                className,
            )}
            disabled={!canScrollNext}
            onClick={scrollNext}
            aria-label="Next slide"
            {...props}
        >
            <ArrowRight className="size-4" />
        </Button>
    );
}

function CarouselDots({ className }: { className?: string }) {
    const { currentIndex, itemCount, scrollTo } = useCarousel();

    if (itemCount <= 1) {
        return null;
    }

    return (
        <div
            className={cn('mt-3 flex items-center justify-center gap-1.5', className)}
            role="tablist"
            aria-label="Slide indicators"
        >
            {Array.from({ length: itemCount }, (_, index) => (
                <button
                    key={index}
                    type="button"
                    role="tab"
                    aria-selected={currentIndex === index}
                    aria-label={`Go to slide ${index + 1}`}
                    onClick={() => scrollTo(index)}
                    className={cn(
                        'h-1.5 rounded-full transition-all',
                        currentIndex === index
                            ? 'w-6 bg-primary'
                            : 'w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/50',
                    )}
                />
            ))}
        </div>
    );
}

export {
    Carousel,
    CarouselContent,
    CarouselDots,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
};
