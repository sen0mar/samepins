import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '~/lib/utils';

// shadcn Badge, styled per design/README.md "Components": 24 px pills.
const badgeVariants = cva(
  'inline-flex min-h-6 items-center gap-1 rounded-full px-2.5 text-xs font-semibold',
  {
    variants: {
      variant: {
        neutral: 'bg-muted text-foreground',
        trusted: 'bg-trusted text-trusted-foreground',
        adult: 'bg-adult text-adult-foreground',
        highlight: 'bg-highlight text-highlight-foreground',
        destructive: 'bg-destructive text-destructive-foreground',
      },
    },
    defaultVariants: { variant: 'neutral' },
  },
);

export type BadgeProps = ComponentProps<'span'> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
