#!/usr/bin/env node
// Lists every local cluster, container, image and volume, sorted by sort.mjs. Changes nothing.
// Run from the repo: node .claude/skills/docker-cleanup/report.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { sortDocker } from './sort.mjs';

const TITLES = {
  remove: 'REMOVE: leftovers that nothing uses',
  ask: 'ASK: look inside first, it may hold data or belong to another project',
  keep: 'KEEP',
};

const docker = (...args) =>
  execFileSync('docker', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const lines = (text) => [...new Set(text.split('\n').filter(Boolean))];

const inspect = (type, ids) => (ids.length ? JSON.parse(docker(type, 'inspect', ...ids)) : []);

function readContainers() {
  return inspect('container', lines(docker('ps', '-aq'))).map((found) => ({
    id: found.Id.slice(0, 12),
    name: found.Name.slice(1),
    imageId: found.Image,
    running: found.State.Running,
    labels: found.Config.Labels ?? {},
    volumes: found.Mounts.filter(({ Type }) => Type === 'volume').map(({ Name }) => Name),
  }));
}

// With -a: without it, Docker leaves out untagged images and build steps.
function readImages(sizes) {
  const ids = lines(docker('image', 'ls', '-aq', '--no-trunc'));

  return inspect('image', ids).map((found) => {
    const { Size: size, UniqueSize: ownSize } = sizes.find(({ ID }) => ID === found.Id) ?? {};
    // An image pulled by digest has no tag, only its digest.
    const names = found.RepoTags?.length ? found.RepoTags : (found.RepoDigests ?? []);

    return { id: found.Id, names, parent: found.Parent, size, ownSize };
  });
}

function readVolumes(sizes) {
  return inspect('volume', lines(docker('volume', 'ls', '-q'))).map((found) => ({
    name: found.Name,
    labels: found.Labels ?? {},
    size: sizes.find(({ Name }) => Name === found.Name)?.Size,
  }));
}

/** The files that name images: ours, and those of the projects next to this one. */
function readProjectFiles() {
  // In a worktree, the other projects sit next to the main checkout, not next to this folder.
  const gitFolder = execFileSync(
    'git',
    ['rev-parse', '--path-format=absolute', '--git-common-dir'],
    {
      cwd: import.meta.dirname,
      encoding: 'utf8',
    },
  ).trim();
  const projects = dirname(dirname(gitFolder));

  const found = globSync(
    [
      '*/{,*/,*/*/}{compose,docker-compose}*.{yml,yaml}',
      '*/{,*/,*/*/}*Dockerfile*',
      '*/deploy/**/*.{sh,yaml,yml}',
    ],
    { cwd: projects, exclude: (path) => basename(path) === 'node_modules' },
  );

  const project = (path) => path.split('/')[0];

  return found
    .sort((a, b) => Number(project(b) === 'samepins') - Number(project(a) === 'samepins'))
    .map((path) => ({ project: path, text: readFileSync(join(projects, path), 'utf8') }));
}

function print(items) {
  for (const [group, title] of Object.entries(TITLES)) {
    const found = items.filter((item) => item.group === group);

    console.log(`\n== ${title} (${found.length})`);

    for (const { kind, name, size, ownSize, why, volumes, command } of found) {
      const details = [size, ownSize && `${ownSize} not shared`, why].filter(Boolean).join(' · ');

      console.log(`${kind}  ${name} · ${details}`);
      if (group === 'keep') continue;
      if (volumes?.length) console.log(`    its volumes: ${volumes.join(', ')}`);
      console.log(`    ${command}`);
    }
  }
}

try {
  docker('info');
} catch {
  console.error("Docker isn't answering. Start it with: docker desktop start");
  process.exit(1);
}

const sizes = JSON.parse(docker('system', 'df', '-v', '--format', 'json'));

print(
  sortDocker({
    containers: readContainers(),
    images: readImages(sizes.Images ?? []),
    volumes: readVolumes(sizes.Volumes ?? []),
    files: readProjectFiles(),
    folderExists: existsSync,
  }),
);

console.log(`\n== DISK\n${docker('system', 'df')}`);
