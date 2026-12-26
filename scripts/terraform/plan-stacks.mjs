#!/usr/bin/env node
// Plans the given stacks, changes nothing, and prints a report that is safe to publish.
// Run: node scripts/terraform/plan-stacks.mjs <stack>...   (CI: .github/workflows/terraform.yml)
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describePlan } from './plan-report.mjs';
import { planStack } from './plan-stack.mjs';
import { readPrivateValues } from './private-values.mjs';

const folder = mkdtempSync(join(tmpdir(), 'plans-'));
const privateValues = readPrivateValues();

for (const stack of process.argv.slice(2))
  console.info(describePlan(planStack(stack, { folder, privateValues })));
