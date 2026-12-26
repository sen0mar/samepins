#!/usr/bin/env node
// Applies one stack after the approval, but only the plan that was approved. It plans again, as the
// approved plan file never leaves its job (it holds every value in clear), and compares.
// Run: node scripts/terraform/apply-stack.mjs <stack>   (CI: .github/workflows/terraform-stack.yml)
import { runCommand } from '../shared/run-command.mjs';
import { findReasonToStop, isBackupTime } from './check-plan.mjs';
import { planStack, terraformIn } from './plan-stack.mjs';
import { readPrivateValues } from './private-values.mjs';
import { readAllowed, temporaryFolder } from './job.mjs';
import { redact } from './redact.mjs';

function stopIf(problem, message) {
  if (problem) throw new Error(message);
}

/** The run applies the commit it started from. If `main` moved on, its own run has the newer plan. */
function hasNewerCode(stack, run) {
  run('git', ['fetch', '--quiet', '--depth=1', 'origin', 'main']);

  const paths = [`infra/${stack}`, 'infra/modules'];
  return run('git', ['diff', '--name-only', 'HEAD', 'origin/main', '--', ...paths]).trim() !== '';
}

export function applyStack(input, run = runCommand) {
  const { stack, approved, allowed, clock, print, folder, privateValues } = input;
  const plan = () => planStack(stack, { folder, privateValues, lock: true }, run);

  const stopForBackups = () =>
    stopIf(isBackupTime(clock()), 'too close to the backups: re-run this job after 04:30 UTC');

  stopForBackups();
  stopIf(
    hasNewerCode(stack, run),
    `main has newer code for ${stack}: approve the run of the newest commit instead`,
  );

  const today = plan();
  stopIf(
    today.fingerprint !== approved,
    `the plan changed since it was approved. Nothing was applied: re-run all jobs and read the new plan`,
  );
  const reason = findReasonToStop(today, allowed);
  stopIf(reason, reason);

  stopForBackups();
  const terraform = terraformIn(stack, privateValues, run);
  const output = terraform('apply', '-input=false', '-no-color', `${folder}/${stack}.tfplan`);
  print(redact(output, privateValues));

  stopIf(plan().hasChanges, `applied, but AWS still differs from the code of ${stack}`);
}

if (import.meta.main) {
  applyStack({
    stack: process.argv[2],
    approved: process.env.APPROVED_PLAN,
    allowed: readAllowed(),
    clock: () => new Date(),
    print: (output) => console.info(`\`\`\`text\n${output}\n\`\`\``),
    folder: temporaryFolder(),
    privateValues: readPrivateValues(),
  });
}
