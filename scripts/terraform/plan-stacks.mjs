#!/usr/bin/env node
// Plans the given stacks, changes nothing, and prints a report that is safe to publish.
// Run: node scripts/terraform/plan-stacks.mjs <stack>...
// (CI: .github/workflows/terraform.yml for a PR, nightly.yml for the drift)
import { setOutputs, temporaryFolder } from './job.mjs';
import { describePlan } from './plan-report.mjs';
import { planStack } from './plan-stack.mjs';
import { readPrivateValues } from './private-values.mjs';

const options = { folder: temporaryFolder(), privateValues: readPrivateValues() };
const plans = process.argv.slice(2).map((stack) => planStack(stack, options));

for (const plan of plans) console.info(describePlan(plan));

setOutputs({ changes: plans.some(({ hasChanges }) => hasChanges) });
