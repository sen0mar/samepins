// What GitHub's apply role may never touch, so it is applied from the laptop with AdminRole (why:
// docs/infra/security.md "Machines"). AWS refuses it anyway (infra/bootstrap); this only says so
// before anyone approves.
const EVERYTHING = '';

const LAPTOP_ONLY = {
  // GitHub's own rights.
  bootstrap: [EVERYTHING],

  // The backups (dumps and daily disk copies), and the record of who did what.
  data: [
    'module.backups.',
    'aws_dlm_lifecycle_policy.',
    'aws_iam_role.snapshots',
    'aws_iam_role_policy.snapshots',
    'module.audit.',
    'aws_cloudtrail.',
  ],
};

/** The addresses among `changed` that only the laptop may apply. */
export function findLaptopOnly({ stack, changed }) {
  const starts = LAPTOP_ONLY[stack] ?? [];

  return changed.filter((address) => starts.some((start) => address.startsWith(start)));
}
