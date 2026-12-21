#!/usr/bin/env node
// Checks that every file and section named in docs/MAP.md exists, and that every doc is reachable from the map.
// Run: node scripts/check-docs-map.mjs  (exit 1 on any problem). Meant for CI and the pre-commit hook.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const docs = join(root, 'docs');
const map = readFileSync(join(docs, 'MAP.md'), 'utf8');
const problems = [];

const labelsOf = (text) => {
  const heads = text
    .split('\n')
    .filter((l) => l.startsWith('#'))
    .map((l) => l.replace(/^#+\s*/, '').trim());

  const bolds = [...text.matchAll(/\*\*(.+?)\*\*/g)].map((m) =>
    m[1].trim().replace(/:$/, '').replace(/^`|`$/g, ''),
  );

  return [...heads, ...bolds];
};

// 1. Every file and section the map names must exist.
const ref = /`([^`]+\.(?:md|css|html))`((?:\s+rows)?(?:\s*,?\s*"[^"]*")*)/g;
let count = 0;

for (const line of map.split('\n')) {
  if (!line.startsWith('|') || line.startsWith('|---')) continue;

  for (const [, rel, tail] of line.matchAll(ref)) {
    if (rel.includes('*') || !rel.includes('/')) continue; // placeholders like `tables-*.md`

    count += 1;
    const file = join(docs, rel);

    if (!existsSync(file)) {
      problems.push(`missing file: ${rel}`);
      continue;
    }

    const text = readFileSync(file, 'utf8');
    const labels = labelsOf(text);
    const rows = /\brows\b/.test(tail);

    for (const [, section] of tail.matchAll(/"([^"]+)"/g)) {
      const ok = rows
        ? text.includes(section)
        : labels.some((l) => l === section || l.startsWith(section));

      if (!ok) problems.push(`${rel}: section not found: "${section}"`);
    }
  }
}

// 2. Every doc must be reachable from the map (handovers and ADRs are exempt).
const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);

    return statSync(p).isDirectory() ? walk(p) : [p];
  });

for (const file of walk(docs)) {
  const rel = relative(docs, file);
  const exempt =
    !rel.endsWith('.md') ||
    rel === 'MAP.md' ||
    rel.endsWith('handovers.md') ||
    rel.startsWith('adr/');

  if (exempt) continue;

  if (!map.includes(`\`${rel}\``)) problems.push(`not reachable from the map: ${rel}`);
}

console.log(`docs map: ${count} references checked, ${problems.length} problem(s)`);
problems.forEach((p) => console.log(`  ${p}`));
process.exit(problems.length ? 1 : 0);
