// @ts-check
/**
 * @param {{ tailwindEntryPoint: string }} options
 * @returns {import('eslint').Linter.Config[]}
 */
export function reactConfig({ tailwindEntryPoint }) {
  return [{ name: `not implemented: ${tailwindEntryPoint}` }];
}

/** @type {import('eslint').Linter.Config} */
export const reactRouterThrows = {};
