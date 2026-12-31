import { clsx, type ClassValue } from 'clsx';

/**
 * Joins class names. When two of them set the same thing (`px-5 px-3`), the order in the CSS file
 * decides, not the order here: give the component a variant instead of overriding it from outside.
 */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
