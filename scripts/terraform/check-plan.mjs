// When a plan must not be applied, even though someone may approve it (docs/infra/ci-cd.md
// "Terraform").
import { findLaptopOnly } from './laptop-only.mjs';

/**
 * No apply may run from 02:00 to 04:30 UTC: the nightly dump starts at 02:15, the copy of the disk
 * between 03:15 and 04:15. An apply may take 45 minutes (the job's limit in terraform-stack.yml), so
 * none starts after 01:15.
 */
const BACKUPS = { from: 60 + 15, to: 4 * 60 + 30 };

/** A run's page holds 1 MB. Nobody can approve what they cannot read. */
export const LONGEST_READABLE = 900_000;

export function isBackupTime(now) {
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();

  return minutes >= BACKUPS.from && minutes < BACKUPS.to;
}

const sameNames = (some, others) =>
  JSON.stringify(some.toSorted()) === JSON.stringify(others.toSorted());

/** `allowed`: what may be deleted or replaced. It must be exactly what the plan removes. */
export function findReasonToStop(plan, allowed) {
  const laptopOnly = findLaptopOnly(plan);
  if (laptopOnly.length > 0)
    return `only the laptop may apply this (infra/README.md "Run a stack"): ${laptopOnly.join(', ')}`;

  if (plan.text.length > LONGEST_READABLE)
    return 'this plan is too long to show in full, so nobody can approve it: split the change';

  if (sameNames(plan.removed, allowed)) return null;

  return [
    `this plan deletes or replaces: ${plan.removed.join(', ') || 'nothing'}`,
    `named as allowed: ${allowed.join(', ') || 'nothing'}`,
    'If the plan is right, start "Terraform apply" with "Run workflow" and name exactly what it deletes or replaces.',
  ].join('\n');
}
