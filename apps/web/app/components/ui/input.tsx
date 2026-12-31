import type { ComponentProps } from 'react';
import { cn } from '~/lib/utils';
import { CONTROL } from './control';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(CONTROL, className)} {...props} />;
}
