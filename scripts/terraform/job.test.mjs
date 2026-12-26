import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readAllowed, setOutputs } from './job.mjs';

describe('readAllowed', () => {
  it('reads names with commas in between', () => {
    expect(readAllowed({ ALLOW_REMOVAL: 'aws_instance.server, module.x["a b"].y,' })).toEqual([
      'aws_instance.server',
      'module.x["a b"].y',
    ]);
  });

  it('allows nothing when nothing was named', () => {
    expect(readAllowed({})).toEqual([]);
    expect(readAllowed({ ALLOW_REMOVAL: ' ' })).toEqual([]);
  });
});

describe('setOutputs', () => {
  it('adds one line per value for later steps', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'outputs-')), 'file');

    setOutputs({ changes: true, fingerprint: 'abc' }, { GITHUB_OUTPUT: file });

    expect(readFileSync(file, 'utf8')).toBe('changes=true\nfingerprint=abc\n');
  });
});
