// What a plan would do, read from `terraform show -json`.
import { createHash } from 'node:crypto';

const NOT_A_CHANGE = ['no-op', 'read'];

/** `forget`: Terraform leaves the thing on AWS but no longer looks after it. */
const REMOVES = ['delete', 'forget'];

/** The value with its sensitive parts replaced. `marks` has the same shape, with `true` for those. */
function hideSensitive(value, marks) {
  if (marks === true) return '(sensitive)';
  if (value === null || typeof value !== 'object' || !marks) return value;
  if (Array.isArray(value)) return value.map((item, index) => hideSensitive(item, marks[index]));

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, hideSensitive(item, marks[key])]),
  );
}

/** Also what only moves in the state, or joins it: Terraform calls that `no-op`. */
const isTouched = ({ previous_address, change }) =>
  Boolean(previous_address || change.importing) ||
  change.actions.some((action) => !NOT_A_CHANGE.includes(action));

/** A change without its sensitive values: a fingerprint is public, and an address can be guessed. */
const publicPart = (change) => ({
  ...change,
  before: hideSensitive(change.before, change.before_sensitive),
  after: hideSensitive(change.after, change.after_sensitive),
});

function fingerprintOf(resources, outputs) {
  const content = [
    resources.map((resource) => ({ ...resource, change: publicPart(resource.change) })),
    Object.entries(outputs).map(([name, change]) => [name, publicPart(change)]),
  ];

  return createHash('sha256').update(JSON.stringify(content)).digest('hex');
}

/**
 * `changed` and `removed` are addresses; removed things (deleted, replaced, forgotten) are in both.
 * Two plans with the same `fingerprint` do the same, except that it can't tell one sensitive value
 * from another.
 */
export function readPlan({ applyable, resource_changes = [], output_changes = {} }) {
  if (typeof applyable !== 'boolean') throw new Error('the plan does not say if it is applyable');

  const resources = resource_changes.filter(isTouched);
  const removed = resources.filter(({ change }) =>
    change.actions.some((action) => REMOVES.includes(action)),
  );

  return {
    hasChanges: applyable,
    changed: resources.map(({ address }) => address),
    removed: removed.map(({ address }) => address),
    fingerprint: fingerprintOf(resources, output_changes),
  };
}
