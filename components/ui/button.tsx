import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-bg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg/30 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-fg text-bg hover:bg-fg/90 active:bg-fg/80 border border-transparent',
        secondary:
          'bg-bg-panel text-fg hover:bg-bg-panelAlt border border-line',
        outline:
          'bg-transparent text-fg hover:bg-bg-panel border border-line',
        ghost:
          'bg-transparent text-fg-dim hover:bg-bg-panel hover:text-fg border border-transparent',
        destructive:
          'bg-accent-red/15 text-accent-red hover:bg-accent-red/25 border border-accent-red/30',
        amber:
          'bg-accent-amber/15 text-accent-amber hover:bg-accent-amber/25 border border-accent-amber/30',
        green:
          'bg-accent-green/15 text-accent-green hover:bg-accent-green/25 border border-accent-green/30',
        link: 'text-fg underline-offset-4 hover:underline border border-transparent',
      },
      size: {
        default: 'h-9 px-3 py-2',
        sm: 'h-8 px-2.5 text-xs',
        lg: 'h-10 px-4 text-sm',
        icon: 'h-8 w-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
