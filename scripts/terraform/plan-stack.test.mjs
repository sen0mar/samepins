import { describe, expect, it } from 'vitest';
import { fakeShell } from '../shared/fake-shell.mjs';
import { planStack } from './plan-stack.mjs';

const json = JSON.stringify({ applyable: true, resource_changes: [] });

const answers = {
  'terraform -chdir=infra/data show -json': json,
  'terraform -chdir=infra/data show -no-color': 'sends to jane@example.com and Secret Street',
};

const options = { folder: '/tmp/plans', privateValues: ['secret street'] };

describe('planStack', () => {
  it('plans without the lock, which a read-only role cannot take', () => {
    const { commands, run } = fakeShell(answers);

    planStack('data', options, run);

    expect(commands).toEqual([
      'terraform -chdir=infra/data init -input=false -no-color -lockfile=readonly',
      'terraform -chdir=infra/data plan -input=false -no-color -lock=false -out=/tmp/plans/data.tfplan',
      'terraform -chdir=infra/data show -json /tmp/plans/data.tfplan',
      'terraform -chdir=infra/data show -no-color /tmp/plans/data.tfplan',
    ]);
  });

  it('can take the lock, for a role that is about to apply', () => {
    const { commands, run } = fakeShell(answers);

    planStack('data', { ...options, lock: true }, run);

    expect(commands[1]).toContain('-lock=true');
  });

  it('answers what would change, with nothing private in the text', () => {
    const { run } = fakeShell(answers);

    expect(planStack('data', options, run)).toMatchObject({
      stack: 'data',
      hasChanges: true,
      text: 'sends to (hidden) and (hidden)',
    });
  });

  it('never repeats a plan in an error: as JSON it holds every value in clear', () => {
    const error = Object.assign(new Error('Command failed'), { stdout: 'a value', stderr: 'why' });
    const { run } = fakeShell({ 'terraform -chdir=infra/data show -json': error });

    expect(() => planStack('data', options, run)).toThrow(/^data: terraform show failed\nwhy$/);
  });

  it('hides private values in an error too', () => {
    const error = Object.assign(new Error('Command failed'), {
      stderr: 'Error: jane@example.com is not confirmed',
    });
    const { run } = fakeShell({ 'terraform -chdir=infra/data plan': error });

    expect(() => planStack('data', options, run)).toThrow(
      /^data: terraform plan failed\nError: \(hidden\) is not confirmed$/,
    );
  });
});
