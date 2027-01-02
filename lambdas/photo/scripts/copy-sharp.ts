// Copies sharp, and every package it needs, next to the built code, as plain folders: pnpm keeps
// packages as links, which a zip for AWS can't hold. They are the ones pnpm installed here, so only a
// Linux machine with an ARM processor makes what AWS runs (.github/workflows/build.yml).
import { cpSync, existsSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const TARGET = join(ROOT, 'dist/node_modules');

/** Only needed to build sharp, or to read about it. */
const LEFT_OUT = new Set(['node_modules', 'src', 'install', 'README.md']);

/** In pnpm's store, a package's dependencies are in the folder that it is in. */
function folderOf(name: string, neighbours: string): string | undefined {
  const link = join(neighbours, name);

  return existsSync(link) ? realpathSync(link) : undefined;
}

interface Manifest {
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
}

function copy(name: string, folder: string, done = new Set<string>()): void {
  if (done.has(name)) return;
  done.add(name);

  cpSync(folder, join(TARGET, name), {
    recursive: true,
    filter: (path) => path === folder || !LEFT_OUT.has(basename(path)),
  });

  const { dependencies = {}, optionalDependencies = {} } = JSON.parse(
    readFileSync(join(folder, 'package.json'), 'utf8'),
  ) as Manifest;
  const neighbours = name.startsWith('@') ? dirname(dirname(folder)) : dirname(folder);

  for (const needed of Object.keys({ ...dependencies, ...optionalDependencies })) {
    const found = folderOf(needed, neighbours);
    if (found) copy(needed, found, done);
    else if (needed in dependencies) throw new Error(`${name} needs ${needed}`);
  }
}

copy('sharp', realpathSync(join(ROOT, 'node_modules/sharp')));
