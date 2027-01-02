// Budgets: docs/frontend/quality.md "Performance budgets". Run after a build: `pnpm size`.
import { readdirSync, readFileSync } from 'node:fs';

const CLIENT = 'build/client';

/** React Router's own list, which the browser follows too: the files of each page. */
function readPages() {
  const assets = `${CLIENT}/assets`;
  const name = readdirSync(assets).find((file) => /^manifest-.*\.js$/.test(file));
  if (!name) throw new Error('No build to measure: run `pnpm build` first');

  const script = readFileSync(`${assets}/${name}`, 'utf8');

  return JSON.parse(script.slice(script.indexOf('{'), script.lastIndexOf('}') + 1));
}

const { entry, routes } = readPages();

/**
 * All the JavaScript a page loads before anything happens on it: its own files and those of the
 * layouts around it. What loads later (the map, the buy sheet, a signed-in header) doesn't count.
 */
function firstLoad(page) {
  if (!routes[page]) throw new Error(`The build has no page ${page}`);

  const files = [entry.module, ...entry.imports];

  for (let route = routes[page]; route; route = routes[route.parentId]) {
    files.push(route.module, ...route.imports);
  }

  return [...new Set(files)].map((file) => CLIENT + file);
}

// Just above what the pages load, so that a library like Zod (23 kB) can't come back unseen.
export default [
  {
    name: 'JS, first load of the home page (gzip)',
    path: firstLoad('routes/public/home'),
    gzip: true,
    limit: '152 kB',
  },
  {
    name: 'JS, first load of a guide page (gzip)',
    path: firstLoad('routes/public/guide'),
    gzip: true,
    limit: '160 kB',
  },
  {
    name: 'CSS (gzip)',
    path: `${CLIENT}/assets/*.css`,
    gzip: true,
    limit: '25 kB',
  },
];
