import { describe, expect, it } from 'vitest';
import { fakeShell } from '../shared/fake-shell.mjs';
import { applyStack } from './apply-stack.mjs';
import { readPlan } from './plan-result.mjs';

const change = { address: 'aws_eip.server', change: { actions: ['update'], after: { a: 1 } } };
const planned = { applyable: true, resource_changes: [change] };
const empty = { applyable: false, resource_changes: [] };

const input = {
  stack: 'platform',
  approved: readPlan(planned).fingerprint,
  allowed: [],
  clock: () => new Date('2027-01-15T12:00:00Z'),
  print: () => {},
  folder: '/tmp/plans',
  privateValues: ['secret street'],
};

const terraform = 'terraform -chdir=infra/platform';

/** Terraform that finds nothing left to do once it has applied. */
const connect = ({ before = planned, after = empty, ...answers } = {}) => {
  const shell = fakeShell({
    [`${terraform} apply`]: 'Apply complete, for jane@example.com',
    ...answers,
  });

  const run = (command, args) => {
    const output = shell.run(command, args);
    if (args[1] !== 'show' || args[2] !== '-json') return output;
    const applied = shell.commands.some((line) => line.startsWith(`${terraform} apply`));

    return JSON.stringify(applied ? after : before);
  };

  return { commands: shell.commands, run };
};

const applies = (commands) => commands.filter((line) => line.startsWith(`${terraform} apply`));

describe('applyStack', () => {
  it('applies the very plan file it checked, then finds nothing left to do', () => {
    const { commands, run } = connect();
    const printed = [];

    applyStack({ ...input, print: (text) => printed.push(text) }, run);

    expect(printed).toEqual(['Apply complete, for (hidden)']);
    expect(applies(commands)).toEqual([
      `${terraform} apply -input=false -no-color /tmp/plans/platform.tfplan`,
    ]);
  });

  it('stops when the plan is not the one that was approved', () => {
    const other = { ...change, change: { actions: ['update'], after: { a: 2 } } };
    const { commands, run } = connect({ before: { ...planned, resource_changes: [other] } });

    expect(() => applyStack(input, run)).toThrow('changed since');
    expect(applies(commands)).toEqual([]);
  });

  it('stops when main has newer code for this stack', () => {
    const { commands, run } = connect({
      'git diff --name-only HEAD origin/main -- infra/platform infra/modules':
        'infra/platform/x.tf',
    });

    expect(() => applyStack(input, run)).toThrow('newer');
    expect(commands[0]).toBe('git fetch --quiet --depth=1 origin main');
    expect(applies(commands)).toEqual([]);
  });

  it('stops while the backups run, before it does anything', () => {
    const { commands, run } = connect();

    const clock = () => new Date('2027-01-15T03:00:00Z');

    expect(() => applyStack({ ...input, clock }, run)).toThrow('04:30 UTC');
    expect(commands).toEqual([]);
  });

  it('looks at the clock again right before it applies', () => {
    const { commands, run } = connect();
    const times = ['01:14:00', '01:16:00'];
    const clock = () => new Date(`2027-01-15T${times.shift()}Z`);

    expect(() => applyStack({ ...input, clock }, run)).toThrow('04:30 UTC');
    expect(applies(commands)).toEqual([]);
  });

  it('stops when something would be removed that nobody named', () => {
    const removal = {
      ...planned,
      resource_changes: [{ ...change, change: { actions: ['delete'] } }],
    };
    const { commands, run } = connect({ before: removal });
    const approved = readPlan(removal).fingerprint;

    expect(() => applyStack({ ...input, approved }, run)).toThrow('Run workflow');
    expect(applies(commands)).toEqual([]);
  });

  it('fails when AWS still differs from the code afterwards', () => {
    const { run } = connect({ after: planned });
    const printed = [];

    expect(() => applyStack({ ...input, print: (text) => printed.push(text) }, run)).toThrow(
      'still',
    );
    expect(printed).toEqual(['Apply complete, for (hidden)']);
  });

  it('says how far it got when Terraform stops halfway, with nothing private in it', () => {
    const error = Object.assign(new Error('Command failed'), {
      stdout: 'aws_eip.server: Modifications complete, for jane@example.com',
      stderr: 'Error: the next one failed',
    });
    const { run } = connect({ [`${terraform} apply`]: error });

    expect(() => applyStack(input, run)).toThrow(
      /Modifications complete, for \(hidden\)\nError: the next one failed/,
    );
  });
});
