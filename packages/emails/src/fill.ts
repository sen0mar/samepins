/** Puts values in a text: `{{guide}}`. A value is never read as a pattern, whatever it holds. */
export function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (blank, name: string) => values[name] ?? blank);
}
