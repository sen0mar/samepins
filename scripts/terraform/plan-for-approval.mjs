#!/usr/bin/env node
// Plans one stack on main, for the owner to approve. Prints the plan first, then stops if it is one
// that GitHub must not apply (check-plan.mjs), so nobody is asked to approve it.
// Run: node scripts/terraform/plan-for-approval.mjs <stack>
// (CI: .github/workflows/terraform-stack.yml)
import { findReasonToStop, LONGEST_READABLE } from './check-plan.mjs';
import { readAllowed, setOutputs, temporaryFolder } from './job.mjs';
import { describePlan } from './plan-report.mjs';
import { planStack } from './plan-stack.mjs';
import { readPrivateValues } from './private-values.mjs';

const options = { folder: temporaryFolder(), privateValues: readPrivateValues() };
const plan = planStack(process.argv[2], options);

console.info(describePlan(plan, { longest: LONGEST_READABLE }));

const reason = findReasonToStop(plan, readAllowed());
if (reason) throw new Error(reason);

setOutputs({ changes: plan.hasChanges, fingerprint: plan.fingerprint });
