import { describe, expect, it } from 'vitest';
import { findReasonToStop, isBackupTime, LONGEST_READABLE } from './check-plan.mjs';

const plan = { stack: 'platform', changed: ['a', 'b'], removed: [], text: 'the plan' };

describe('findReasonToStop', () => {
  it('lets a plan through that only adds and changes', () => {
    expect(findReasonToStop(plan, [])).toBeNull();
  });

  it('stops a plan that removes something nobody named', () => {
    const reason = findReasonToStop({ ...plan, removed: ['a'] }, []);

    expect(reason).toContain('a');
    expect(reason).toContain('Run workflow');
  });

  it('lets exactly the named things go, in any order', () => {
    expect(findReasonToStop({ ...plan, removed: ['a', 'b'] }, ['b', 'a'])).toBeNull();
  });

  it('stops when more or less would be removed than was named', () => {
    expect(findReasonToStop({ ...plan, removed: ['a', 'b'] }, ['a'])).not.toBeNull();
    expect(findReasonToStop({ ...plan, removed: ['a'] }, ['a', 'b'])).not.toBeNull();
    expect(findReasonToStop(plan, ['a'])).not.toBeNull();
  });

  it('never applies what is for the laptop, even when it is named', () => {
    const backups = { stack: 'data', changed: ['module.backups.x'], removed: ['module.backups.x'] };

    expect(findReasonToStop(backups, ['module.backups.x'])).toContain('laptop');
  });
});

describe('findReasonToStop, for a plan too long to show in full', () => {
  it('stops, because nobody can approve what they cannot read', () => {
    expect(findReasonToStop({ ...plan, text: 'x'.repeat(LONGEST_READABLE) }, [])).toBeNull();
    expect(findReasonToStop({ ...plan, text: 'x'.repeat(LONGEST_READABLE + 1) }, [])).toContain(
      'too long',
    );
  });
});

describe('isBackupTime', () => {
  const at = (time) => isBackupTime(new Date(`2027-01-15T${time}Z`));

  it('starts early enough for the longest apply to end before 02:00, and ends at 04:30 UTC', () => {
    expect([at('01:14:59'), at('01:15:00'), at('04:29:59'), at('04:30:00')]).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });
});
