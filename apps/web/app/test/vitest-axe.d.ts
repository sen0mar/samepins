import type { AxeMatchers } from 'vitest-axe/matchers';

// `expect(await axe(container)).toHaveNoViolations()` (matchers added in ./setup.ts).
declare module 'vitest' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- the documented way to add matcher types
  interface Assertion extends AxeMatchers {}
}
