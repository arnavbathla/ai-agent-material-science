import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-2xs font-medium uppercase tracking-wide',
  {
    variants: {
      variant: {
        default: 'border-line bg-bg-panel text-fg-dim',
        outline: 'border-line bg-transparent text-fg-dim',
        amber: 'border-accent-amber/40 bg-accent-amber/10 text-accent-amber',
        green: 'border-accent-green/40 bg-accent-green/10 text-accent-green',
        red: 'border-accent-red/40 bg-accent-red/10 text-accent-red',
        blue: 'border-accent-blue/40 bg-accent-blue/10 text-accent-blue',
        muted: 'border-line bg-bg-panel text-fg-muted',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
