import type { ComponentProps } from 'react';
import { cn } from '~/lib/utils';
import { CONTROL } from './control';

/** The browser's own list, which phones show in their own way. */
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(CONTROL, className)} {...props} />;
}
