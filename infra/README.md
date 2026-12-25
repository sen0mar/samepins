# Terraform

Everything we have on AWS, as code. One folder per stack, each with its own state, so a mistake in one can't break the others. Why it is split this way: `docs/infra/decisions-platform.md` "Terraform".

| Stack | Holds | Destroyed? |
|---|---|---|
| `bootstrap` | the state bucket, GitHub's access to AWS, what read-only roles may see, the budget | never |
| `data` | the DNS zone, the buckets (photos, site, backups, audit log), the database disk, the image registries, the account's audit trail | never |

`modules/` holds the building blocks the stacks share.

## Words you'll meet

- **Plan:** Terraform compares the code with AWS and lists what it would change. Changes nothing.
- **Apply:** makes the changes of a plan.
- **State:** Terraform's memory of what it built, a file per stack in the S3 bucket `samepins-tfstate`. A lock file next to it stops two runs at once.

## Run a stack

Sign in once a day with `aws login --profile samepins` (your own user, not root). Terraform can't use the `samepins-readonly` and `samepins-admin` profiles itself (it doesn't support a role on top of `aws login` yet, 25 Dec 2026), so each command block hands it the role's temporary credentials. The parentheses keep them out of the rest of your terminal.

Plan with the read-only role, which can't take the lock:

```bash
(
  eval "$(aws configure export-credentials --profile samepins-readonly --format env)"
  terraform -chdir=infra/bootstrap init
  terraform -chdir=infra/bootstrap plan -lock=false -out=stack.tfplan
)
```

Read the plan, then apply exactly that plan with the admin role:

```bash
(
  eval "$(aws configure export-credentials --profile samepins-admin --format env)"
  terraform -chdir=infra/bootstrap apply stack.tfplan
)
```

Tests need no AWS account: `infra/test.sh`.

The other stacks work the same way: replace `bootstrap` with the stack's name.

## Settings

`bootstrap` needs the address that gets the budget alerts. It isn't committed: put it in `infra/bootstrap/terraform.tfvars` (git-ignored) as `budget_alert_email = "..."`.

## Rules

- **No secret ever goes into the state.** The read-only roles can read it. Create SSM parameters by hand, or with Terraform's write-only arguments.
- A resource with `prevent_destroy` makes Terraform refuse any plan that would delete it.
- After changing a provider version, refresh the lock file for the laptop and CI: `terraform providers lock -platform=darwin_arm64 -platform=linux_arm64 -platform=linux_amd64`.

## First run (only for a brand-new account)

The state bucket can't hold the state that creates it, so the first apply keeps its state on the laptop and then moves it.

0. By hand, before Terraform: the IAM user, `ReadOnlyRole`, `AdminRole` (`docs/infra/security.md` "People") and the budget `samepins-monthly`, or remove the `import` block in `budget.tf`. Put the new account ID in `.github/workflows/terraform.yml`. In GitHub, create the Environments `build`, `release`, `nightly` and `terraform`, limited to `main`, with a required reviewer on `terraform`.

1. In `infra/bootstrap`, create `backend_override.tf` (git-ignored) with `terraform { backend "local" {} }`. Then `init`, `plan` and `apply`.
2. Delete `backend_override.tf` and run `terraform init -migrate-state` as admin: it copies the state into the bucket.
3. Check that `plan` reports no changes, then delete the local `terraform.tfstate*` and `*.tfplan` files: both hold the alert address.
