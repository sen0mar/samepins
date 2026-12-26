import { runCommand } from '../shared/run-command.mjs';
import { readPlan } from './plan-result.mjs';
import { redact } from './redact.mjs';

/** What an apply did before it failed. Any other output stays out: `show` prints every value in clear. */
const explain = (action, { stdout, stderr, message }) =>
  [action === 'apply' ? stdout : null, stderr ?? message].filter(Boolean).join('\n');

/** Runs Terraform in one stack's folder. Its errors come out without private values. */
export function terraformIn(stack, privateValues, run = runCommand) {
  return (action, ...options) => {
    try {
      return run('terraform', [`-chdir=infra/${stack}`, action, ...options]);
    } catch (error) {
      const reason = redact(explain(action, error), privateValues);

      // Not passed on as `cause`: Node would print the original error too, with its values.
      throw new Error(`${stack}: terraform ${action} failed\n${reason}`);
    }
  };
}

/**
 * Plans one stack. The plan file stays in `folder`, for the same job only: it holds every value in
 * clear, so it is never uploaded. `text` is safe to publish. Only a role that may write the state can
 * take the `lock`.
 */
export function planStack(stack, { folder, privateValues, lock = false }, run = runCommand) {
  const terraform = terraformIn(stack, privateValues, run);
  const file = `${folder}/${stack}.tfplan`;

  terraform('init', '-input=false', '-no-color', '-lockfile=readonly');
  terraform('plan', '-input=false', '-no-color', `-lock=${lock}`, `-out=${file}`);

  return {
    stack,
    ...readPlan(JSON.parse(terraform('show', '-json', file))),
    text: redact(terraform('show', '-no-color', file).trim(), privateValues),
  };
}
