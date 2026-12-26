import { describe, expect, it } from 'vitest';
import { findReasonToStop, isBackupTime } from './check-plan.mjs';

const plan = { stack: 'platform', changed: ['a', 'b'], removed: [] };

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

describe('isBackupTime', () => {
  const at = (time) => isBackupTime(new Date(`2027-01-15T${time}Z`));

  it('is from 02:00 to 04:30 UTC', () => {
    expect([at('01:59:59'), at('02:00:00'), at('04:29:59'), at('04:30:00')]).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });
});
