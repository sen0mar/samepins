// A plan as Markdown, for a PR comment, a run's summary or an issue.
import { findLaptopOnly } from './laptop-only.mjs';

/** GitHub refuses a comment over 65,536 characters; three stacks share one. */
const LONGEST_PLAN = 20_000;

const list = (addresses) => addresses.map((address) => `\`${address}\``).join(', ');

function describeSize({ hasChanges, changed }) {
  if (!hasChanges) return 'no changes';
  if (changed.length === 0) return 'only outputs or the state change';

  return `${changed.length} ${changed.length === 1 ? 'change' : 'changes'}`;
}

/** What happens after the merge, when GitHub doesn't simply apply it after the approval. */
function describeNextStep(plan) {
  if (findLaptopOnly(plan).length > 0)
    return '💻 Applied from the laptop after the merge, not by GitHub (`infra/README.md` "Run a stack").';

  return plan.removed.length > 0
    ? 'After the merge this waits until someone starts "Terraform apply" with "Run workflow" and names exactly what may be deleted or replaced.'
    : null;
}

function describeWarnings(plan) {
  const removed =
    plan.removed.length > 0 ? `⚠️ **Deletes or replaces:** ${list(plan.removed)}` : null;

  return [removed, describeNextStep(plan)].filter(Boolean);
}

/** A fence longer than any in the plan, so the plan can't end it. */
function fold(text) {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((ticks) => ticks.length));
  const fence = '`'.repeat(longest + 1);

  return `<details><summary>The plan</summary>\n\n${fence}text\n${text}\n${fence}\n\n</details>`;
}

const cut = (text, longest) =>
  text.length > longest ? `${text.slice(0, longest)}\n… cut: too long to show here` : text;

export function describePlan(plan, { longest = LONGEST_PLAN } = {}) {
  const parts = [`### \`${plan.stack}\`: ${describeSize(plan)}`];

  if (plan.hasChanges) parts.push(...describeWarnings(plan), fold(cut(plan.text, longest)));

  return `${parts.join('\n\n')}\n`;
}
