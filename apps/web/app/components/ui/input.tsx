import type { ComponentProps } from 'react';
import { cn } from '~/lib/utils';

/** 48 px tall, red border when `aria-invalid` (design/README.md "Components"). */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'min-h-12 w-full rounded-md border border-input bg-card px-4 text-base text-card-foreground aria-invalid:border-2 aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  );
}
