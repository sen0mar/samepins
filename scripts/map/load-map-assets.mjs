#!/usr/bin/env node
// Copies the letters (Noto Sans) and icons drawn on the map from Protomaps' repository to our bucket
// (infra/README.md "World map"). Files that are there already stay as they are.
// Run: node scripts/map/load-map-assets.mjs   (CI: .github/workflows/world-map.yml)
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { MAP_ASSETS, MAP_ASSETS_COMMIT } from '../../packages/shared/src/constants/map.ts';
import { runCommand } from '../shared/run-command.mjs';

/** What goes where, and as what: CloudFront only compresses types it knows. */
const FILES = [
  { from: 'fonts', only: '*.pbf', type: 'application/protobuf' },
  { from: 'fonts', only: '*.txt', type: 'text/plain' },
  { from: 'sprites/v4', only: '*.json', type: 'application/json' },
  { from: 'sprites/v4', only: '*.png', type: 'image/png' },
];

export function loadMapAssets(run = runCommand) {
  const folder = mkdtempSync(path.join(tmpdir(), 'map-assets-'));
  const archive = path.join(folder, 'assets.tar.gz');
  const address = `https://codeload.github.com/protomaps/basemaps-assets/tar.gz/${MAP_ASSETS_COMMIT}`;

  try {
    run('curl', ['-sSf', '--retry', '3', '--output', archive, address]);
    run('tar', ['-xzf', archive, '-C', folder, '--strip-components', '1']);

    for (const { from, only, type } of FILES) {
      run('aws', [
        ...['s3', 'cp', path.join(folder, from), `s3://samepins-site${MAP_ASSETS}/${from}`],
        ...['--recursive', '--no-overwrite', '--no-progress', '--only-show-errors'],
        ...['--exclude', '*', '--include', only, '--content-type', type],
        ...['--cache-control', 'public, max-age=31536000, immutable'],
      ]);
    }
  } finally {
    rmSync(folder, { recursive: true });
  }

  return `The letters and icons are in ${MAP_ASSETS}.`;
}

if (import.meta.main) console.info(loadMapAssets());
