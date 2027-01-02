import { defineConfig } from 'tsup';

// One file with everything in it but sharp, which brings compiled code that can't go in there:
// scripts/copy-sharp.ts puts it next to the file. AWS gets both (.github/workflows/build.yml).
export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  platform: 'node',
  target: 'node24',
  outExtension: () => ({ js: '.mjs' }),
  clean: true,
  splitting: false,
  minify: true,
  noExternal: [/^(?!sharp$)/],
  external: ['sharp'],
  // Bundled CommonJS packages call require(); an ES module has none until we make one.
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
});
