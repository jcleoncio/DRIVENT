import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import * as React from "react"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[color,box-shadow] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_2px_10px_rgb(0,0,0,0.12),inset_0_1px_0_0_rgba(255,255,255,0.2)] hover:bg-primary/90 active:scale-[0.98]",
        destructive:
          "bg-destructive/90 text-white backdrop-blur-md shadow-[0_2px_10px_rgb(0,0,0,0.12),inset_0_1px_0_0_rgba(255,255,255,0.2)] hover:bg-destructive focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 active:scale-[0.98]",
        outline:
          "border border-black/10 bg-white/60 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.8)] hover:bg-white/85 hover:text-accent-foreground dark:border-white/12 dark:bg-white/5 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] dark:hover:bg-white/10 active:scale-[0.98]",
        secondary:
          "bg-secondary/75 text-secondary-foreground backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.5)] hover:bg-secondary/95 dark:bg-white/10 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] dark:hover:bg-white/15 active:scale-[0.98]",
        ghost: "hover:bg-black/5 hover:text-accent-foreground dark:hover:bg-white/10",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 rounded-md px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
