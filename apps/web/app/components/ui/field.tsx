import type { ReactNode } from 'react';

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: (control: { id: string }) => ReactNode;
}

export const Field: (props: FieldProps) => null = () => null;
