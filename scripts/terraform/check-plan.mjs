// When a plan must not be applied, even though someone may approve it (docs/infra/ci-cd.md
// "Terraform").
import { findLaptopOnly } from './laptop-only.mjs';

/** The nightly dump starts at 02:15 UTC, the copy of the disk between 03:15 and 04:15. */
const BACKUPS = { from: 2 * 60, to: 4 * 60 + 30 };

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

  if (sameNames(plan.removed, allowed)) return null;

  return [
    `this plan deletes or replaces: ${plan.removed.join(', ') || 'nothing'}`,
    `named as allowed: ${allowed.join(', ') || 'nothing'}`,
    'If the plan is right, start "Terraform apply" with "Run workflow" and name exactly what it deletes or replaces.',
  ].join('\n');
}
