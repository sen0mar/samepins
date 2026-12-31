import type { ReactNode } from 'react';

interface FieldControl {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': boolean;
}

export interface FieldProps {
  id: string;
  label: string;
  /** Always there, under the label. */
  hint?: string | undefined;
  /** What to correct. Read out as soon as it appears. */
  error?: string | undefined;
  /** Renders the input, with what ties it to its label, hint and error. */
  children: (control: FieldControl) => ReactNode;
}

/** A label, its input, a hint and an error, tied together for screen readers. */
export function Field({ id, label, hint, error, children }: FieldProps) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {children({
        id,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': Boolean(error),
      })}
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <FieldError id={errorId} message={error} />
    </div>
  );
}

/** Red, with a sign that doesn't rely on the colour. */
export function FieldError({ id, message }: { id: string; message: string | undefined }) {
  return (
    <p id={id} role="alert" className="text-sm font-semibold text-destructive empty:hidden">
      {message && (
        <>
          <span aria-hidden="true">! </span>
          {message}
        </>
      )}
    </p>
  );
}
