#!/usr/bin/env node
// Checks a built app image against the image rules (docs/tech-stack/practices.md "Docker & local
// dev"): arm64, a non-root numeric user, under 100 MB compressed, and it starts and answers its
// probe on a read-only filesystem with every Linux capability dropped. Its crashes name the line of
// our own code, and visitors can't download the browser's source maps.
// Run: node scripts/check-image.mjs <api|web> <image>   (CI: .github/actions/app-image)
import { execFileSync, spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

/** Compressed size, as the registry stores it and the node pulls it. */
const MAX_COMPRESSED_MB = 100;

const START_TIMEOUT_MS = 20_000;

// A syntactically valid URL that nothing listens on: the checks never need a database or an API.
const NOWHERE = '127.0.0.1:9';

// Long enough for every secret, and used by nothing: the checks call no outside service.
const NO_SECRET = 'check'.repeat(8);

const APPS = {
  api: {
    port: 9464,
    probe: '/health/live',
    env: {
      DATABASE_URL: `postgres://check:check@${NOWHERE}/check`,
      SITE_URL: `http://${NOWHERE}`,
      BETTER_AUTH_SECRET: NO_SECRET,
      IP_HMAC_KEY: NO_SECRET,
      TURNSTILE_SECRET: NO_SECRET,
    },
    files: [
      'dist/server.js',
      'dist/migrate.js',
      'dist/bootstrap.js',
      'dist/clear-pages.js',
      'dist/smoke-test.js',
      'dist/sample-guide.js',
      'dist/cli.js',
      'migrations/0000_extensions.sql',
      'sample-photos/019a0000-0000-7000-8000-0000000000a1/og.jpg',
    ],
  },
  web: {
    port: 4173,
    probe: '/',
    env: {
      SITE_URL: `http://${NOWHERE}`,
      API_INTERNAL_URL: `http://${NOWHERE}`,
      TURNSTILE_SITE_KEY: NO_SECRET,
    },
    files: ['build/server/index.js', 'build/client/favicon.svg'],
    publicFolder: 'build/client',
    sourceMaps: 'source-maps',
  },
};

function docker(...args) {
  return execFileSync('docker', args, { encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024 }).trim();
}

function checkPlatform(image) {
  const platform = docker('image', 'inspect', image, '--format', '{{.Os}}/{{.Architecture}}');

  return platform === 'linux/arm64' ? null : `platform is ${platform}, not linux/arm64`;
}

function checkUser(image) {
  const user = docker('image', 'inspect', image, '--format', '{{.Config.User}}');
  const uid = /^(\d+)(:\d+)?$/.exec(user)?.[1];

  // Kubernetes' runAsNonRoot can only verify a numeric user.
  if (uid === undefined) return `user is "${user}", not a numeric uid`;

  return Number(uid) === 0 ? 'user is root' : null;
}

function checkSize(image) {
  const bytes = Number(
    execFileSync('sh', ['-c', 'docker save "$1" | gzip -c | wc -c', 'sh', image], {
      encoding: 'utf8',
    }),
  );
  const megabytes = bytes / 1_000_000;
  console.info(`  compressed size: ${megabytes.toFixed(1)} MB`);

  return megabytes < MAX_COMPRESSED_MB ? null : `compressed size is over ${MAX_COMPRESSED_MB} MB`;
}

function checkFiles(image, files) {
  const missing = files.filter((file) => {
    try {
      docker('run', '--rm', '--entrypoint', 'test', image, '-f', file);

      return false;
    } catch {
      return true;
    }
  });

  return missing.length ? `missing files: ${missing.join(', ')}` : null;
}

/** Browser maps are kept for Sentry (.github/workflows/build.yml), next to nothing the server serves. */
function checkSourceMaps(image, { publicFolder, sourceMaps }) {
  if (!publicFolder) return null;

  const maps = docker('run', '--rm', '--entrypoint', 'find', image, '.', '-name', '*.map');
  if (maps.includes(`./${publicFolder}/`))
    return `visitors could download a map in ${publicFolder}`;

  return maps.includes(`./${sourceMaps}/`) ? null : `no source maps in ${sourceMaps}`;
}

/** Without its settings each app stops at once, with an error of our own. */
function checkCrash(image) {
  const { status, stdout, stderr } = spawnSync('docker', ['run', '--rm', image], {
    encoding: 'utf8',
    timeout: START_TIMEOUT_MS,
  });

  if (status !== 1) return `stopped with ${String(status)} without its settings, not with 1`;

  return /\.ts:\d+:\d+/.test(stdout + stderr) ? null : 'a crash names no line of our own code';
}

async function checkStarts(image, { port, probe, env }) {
  const envArgs = Object.entries(env).flatMap(([key, value]) => ['--env', `${key}=${value}`]);
  const id = docker(
    ...['run', '--detach', '--read-only', '--cap-drop=ALL'],
    ...['--security-opt=no-new-privileges', '--publish', `127.0.0.1::${String(port)}`],
    ...envArgs,
    image,
  );

  try {
    const address = docker('port', id, String(port)).split('\n')[0];

    return (await waitForProbe(`http://${address}${probe}`))
      ? null
      : `no 200 from ${probe} within ${String(START_TIMEOUT_MS / 1000)} s:\n${docker('logs', id)}`;
  } finally {
    docker('rm', '--force', id);
  }
}

async function waitForProbe(url) {
  const deadline = Date.now() + START_TIMEOUT_MS;

  while (Date.now() < deadline) {
    const status = await fetch(url).then(
      (response) => response.status,
      () => 0,
    );

    if (status === 200) return true;
    await sleep(500);
  }

  return false;
}

async function main() {
  const [name, image] = process.argv.slice(2);
  const app = APPS[name];

  if (!app || !image) {
    console.error('usage: node scripts/check-image.mjs <api|web> <image>');
    process.exit(2);
  }

  console.info(`checking ${image} (${name})`);
  const problems = [
    checkPlatform(image),
    checkUser(image),
    checkSize(image),
    checkFiles(image, app.files),
    checkSourceMaps(image, app),
    checkCrash(image),
    await checkStarts(image, app),
  ].filter(Boolean);

  for (const problem of problems) console.error(`  ✗ ${problem}`);
  if (problems.length) process.exit(1);

  console.info('  ✓ arm64, non-root, small, starts on a read-only filesystem');
}

await main();
