import { describe, expect, it } from 'vitest';
import { describePlan } from './plan-report.mjs';

const plan = {
  stack: 'platform',
  hasChanges: true,
  changed: ['a', 'b'],
  removed: [],
  text: 'PLAN',
};

describe('describePlan', () => {
  it('says so when nothing changes, without a plan to read', () => {
    const text = describePlan({ ...plan, hasChanges: false, changed: [] });

    expect(text).toBe('### `platform`: no changes\n');
  });

  it('counts the changes and folds the plan', () => {
    const text = describePlan(plan);

    expect(text).toContain('### `platform`: 2 changes');
    expect(text).toMatch(/<details>[\s\S]*PLAN[\s\S]*<\/details>/);
    expect(text).not.toContain('Deletes or replaces');
  });

  it('counts one change, or only outputs, in words that fit', () => {
    expect(describePlan({ ...plan, changed: ['a'] })).toContain('1 change\n');
    expect(describePlan({ ...plan, changed: [] })).toContain('only outputs or the state');
  });

  it('puts what is deleted or replaced first, by name', () => {
    const text = describePlan({ ...plan, removed: ['aws_instance.server'] });

    expect(text).toContain('**Deletes or replaces:** `aws_instance.server`');
    expect(text).toContain('Run workflow');
  });

  it('says what stays for the laptop', () => {
    expect(describePlan({ ...plan, stack: 'bootstrap' })).toContain('from the laptop');
    expect(
      describePlan({ ...plan, stack: 'data', changed: ['aws_iam_role_policy.snapshots'] }),
    ).toContain('from the laptop');
    expect(
      describePlan({
        ...plan,
        stack: 'data',
        changed: ['module.backups.aws_s3_bucket_policy.this'],
      }),
    ).toContain('from the laptop');
    expect(
      describePlan({ ...plan, stack: 'data', changed: ['module.site.aws_s3_bucket_policy.this'] }),
    ).not.toContain('from the laptop');
  });

  it('never offers "Run workflow" for what the laptop must apply', () => {
    const text = describePlan({ ...plan, stack: 'bootstrap', changed: ['a'], removed: ['a'] });

    expect(text).toContain('**Deletes or replaces:** `a`');
    expect(text).toContain('from the laptop');
    expect(text).not.toContain('Run workflow');
  });

  it('cannot be closed early by a plan that holds a code fence', () => {
    expect(describePlan({ ...plan, text: '````\n</details>' })).toContain('`````text\n');
  });

  it('cuts a plan that is too long for GitHub', () => {
    const text = describePlan({ ...plan, text: 'x'.repeat(100) }, { longest: 10 });

    expect(text).toContain(`${'x'.repeat(10)}\n… cut`);
    expect(text).not.toContain('x'.repeat(11));
  });
});
