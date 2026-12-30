import type { ComponentProps } from 'react';
import { cn } from '~/lib/utils';

export interface CodeInputProps extends Omit<ComponentProps<'input'>, 'value' | 'onChange'> {
  digits: number;
  value: string;
  onChange: (code: string) => void;
}

/**
 * A code in one box per digit. It is one real input behind the boxes, so pasting, a phone's
 * "code from Mail" and screen readers work like in any other.
 */
export function CodeInput({ digits, value, onChange, className, ...props }: CodeInputProps) {
  return (
    <div className={cn('relative', className)}>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        className="peer absolute inset-0 size-full cursor-text opacity-0"
        value={value}
        onChange={(event) => {
          onChange(event.target.value.replace(/\D/g, '').slice(0, digits));
        }}
        {...props}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none grid auto-cols-fr grid-flow-col gap-2 rounded-md outline-ring peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-aria-invalid:[&>span]:border-destructive"
      >
        {Array.from({ length: digits }, (_, index) => (
          <span
            key={index}
            className="flex min-h-14 items-center justify-center rounded-md border border-input bg-card text-xl font-extrabold"
          >
            {value[index] ?? ''}
          </span>
        ))}
      </div>
    </div>
  );
}
