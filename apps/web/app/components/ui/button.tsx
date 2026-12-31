import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '~/lib/utils';

// shadcn Button, styled per design/README.md "Components": pill-shaped, 44/48/56 px tall,
// the primary one with the hard "pop" shadow.
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-full text-center font-semibold transition disabled:pointer-events-none disabled:opacity-60',
  {
    variants: {
      variant: {
        primary:
          'border-2 border-pop bg-primary text-primary-foreground shadow-pop hover:shadow-pop-hover active:translate-x-0.5 active:translate-y-0.5 active:shadow-pop-active',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-accent',
        outline: 'border-2 border-input bg-transparent text-foreground hover:bg-accent',
        ghost: 'bg-transparent text-foreground hover:bg-accent',
        destructive: 'bg-destructive text-destructive-foreground',
      },
      size: {
        // Narrow sides, for a quiet button that lines up with the text around it.
        compact: 'min-h-11 px-3 py-2 text-sm',
        md: 'min-h-11 px-5 py-2 text-sm',
        lg: 'min-h-12 px-5 py-2 text-base',
        xl: 'min-h-14 px-5 py-3 text-lg',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot.Root : 'button';

  return <Component className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
