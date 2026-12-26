/** The settings that must never show up in public (infra/README.md "Settings"). */
const PRIVATE_SETTINGS = ['TF_VAR_alert_email', 'TF_VAR_budget_alert_email'];

/** Their values. A missing one stops everything: Terraform would ask for it, or plan without it. */
export function readPrivateValues(env = process.env) {
  const missing = PRIVATE_SETTINGS.filter((name) => !env[name]);
  if (missing.length > 0) throw new Error(`missing: ${missing.join(', ')}`);

  return PRIVATE_SETTINGS.map((name) => env[name]);
}
