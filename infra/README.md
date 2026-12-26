# Terraform

Everything we have on AWS, as code. One folder per stack, each with its own state, so a mistake in one can't break the others. Why it is split this way: `docs/infra/decisions-platform.md` "Terraform".

| Stack | Holds | Destroyed? |
|---|---|---|
| `bootstrap` | the state bucket, GitHub's access to AWS, what read-only roles may see, the budget | never |
| `data` | the DNS zone, the buckets (photos, site, backups, audit log), the database disk and its daily copies, the image registries, the account's audit trail | never |
| `platform` | the network, the server with Kubernetes (k3s), its firewall and fixed address, CloudFront | yes, safely: the data is in `data` |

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

`platform` needs the address that gets the alarms: `infra/platform/terraform.tfvars`, `alert_email = "..."`. AWS sends a confirmation link to a new address first, one for the traffic alarms and one for the others.

## Reach the server and the cluster

There is no SSH and the Kubernetes API isn't on the internet. Both go through AWS Session Manager (SSM), with the admin role. It needs AWS's Session Manager plugin on the laptop.

`kubectl`: leave this running in one terminal,

```bash
infra/platform/connect.sh
```

and use the cluster from another one:

```bash
KUBECONFIG=~/.kube/samepins.yaml kubectl get nodes
```

A shell on the server itself (`exit` to leave; `sudo` works):

```bash
aws ssm start-session --profile samepins-admin --target "$(terraform -chdir=infra/platform output -json server | jq -r .id)"
```

That last command reads the state, so it needs credentials like a plan does. The server's id is also in the EC2 console.

**Never use Run Command** (`aws ssm send-command`): AWS keeps what it printed for 30 days. The read-only roles can't read it, but `AdminRole` can. Nothing blocks the command itself: Session Manager needs the same rights.

## Update the server

Amazon Linux gets no updates by itself (decided 25 Dec 2026: `docs/infra/decisions-platform.md` "Compute"). About once a month, replace the server with one built from the newest image:

1. Find it: `aws ssm get-parameter --profile samepins-readonly --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 --query Parameter.Value --output text`
2. Put it in `infra/platform/server.tf` (`server_image`), with its release name in the comment.
3. The plan must replace exactly two things, `aws_instance.server` and `aws_volume_attachment.database`, and update `aws_cloudwatch_metric_alarm.recover` (it names the server). Stop if it touches anything else.
4. Merge the PR first: the new server reads `main`. Then apply, and do the checks below.

To rehearse it without a new image: add `-replace=aws_instance.server` to `plan`.

**Terraform reports success even when the server's setup failed.** If the cluster doesn't answer after about 5 minutes, read `/var/log/cloud-init-output.log` in a shell on the server, fix the cause, and replace the server again. Never run `setup.sh` a second time by hand: it is written for an empty server.

The new server keeps its address, name and database disk, but its cluster starts empty, with new signing keys. It repairs both by itself (`server/setup.sh`, decided 25 Dec 2026): it publishes the new public keys to `https://samepins.com/cluster-identity/jwks.json`, so AWS recognises our pods again, and starts Flux, which installs everything else from `main`. Changing the k3s version or anything in `first-boot.tf` or `server/` replaces the server too.

### After a replacement

Wait about 5 minutes (rehearsed on 25 Dec 2026: Flux was back 90 seconds after the server started; the certificate needs about 2 minutes more), start `connect.sh` again (the old keys no longer work), and check with `export KUBECONFIG=~/.kube/samepins.yaml`:

1. Flux runs and has applied `main`: every line says `True`.

   ```bash
   kubectl get gitrepositories,kustomizations --namespace flux-system
   ```

2. The published keys are the new ones: this prints nothing.

   ```bash
   diff <(kubectl get --raw /openid/v1/jwks | jq '.keys[].kid') <(curl -s https://samepins.com/cluster-identity/jwks.json | jq '.keys[].kid')
   ```

3. Every pod is `Running` or `Completed`: `kubectl get pods --all-namespaces`.
4. The new certificate is there, `READY` is `True`: `kubectl get certificate --all-namespaces`. Until then visitors see "back soon".
5. The database disk is mounted: `findmnt /mnt/database`, in a shell on the server.

If one of the first two failed, look in `/var/log/cloud-init-output.log`, then repair it by hand. First the keys, then Flux:

```bash
kubectl get --raw /openid/v1/jwks | aws s3 cp - s3://samepins-site/cluster-identity/jwks.json --content-type application/json --profile samepins-admin
```

```bash
kubectl apply --server-side --kustomize deploy/flux/system
```

The second one must run twice on an empty cluster: the first time, it only teaches the cluster what Flux's own objects are. Run it from an up-to-date `main`.

### After a break-in

If someone may have controlled the server, a new one is not enough: AWS credentials copied from it work for up to about 6 hours more, and could publish their own signing keys. So, in this order (never rehearsed):

1. Stop the server in the EC2 console: it can't fetch new credentials any more.
2. In the IAM console, open the role `k3s-node` and choose "Revoke active sessions": every credential handed out until now is refused.
3. Replace only the server: `plan` with `-replace=aws_instance.server -target=aws_instance.server -target=aws_volume_attachment.database`. A normal `apply` would lift the block of step 2, so wait 6 hours before the next one.
4. Do the checks above. The published keys must be exactly the new server's.
5. Do step 2 again for every pod role (`infra/platform/pod-roles.tf`). Not earlier: until the new keys are published, the old ones could still ask for new credentials.
6. Change every secret under `/rti/prod/` in SSM, at its source first (Stripe, Google…): the server could read them all.
7. Revoke the old certificate at Let's Encrypt (its number is on https://crt.sh): its private key was on the server.

## CloudFront

Every visitor comes in through CloudFront. Which address goes where, and what may be cached: `infra/platform/cdn.tf`; why: `docs/infra/decisions-app.md` "Frontend".

- **The buckets' side is in `data`:** a bucket has one policy, and it names our CloudFront by its ID (`cdn_arn` in `infra/data/buckets.tf`). If CloudFront is ever destroyed and made again, put the new ID there (output `cdn` of `platform`) and apply `data`, or files answer 403.
- **Never cache an error for long:** give `Cache-Control: public, max-age=31536000, immutable` to the files in `assets/` when they are uploaded, not in CloudFront, or a missing file would stay missing for a year in someone's browser.

### What Traefik must do

CloudFront calls the server under **two names**: `origin.samepins.com` for pages, and `samepins.com` for `/api/*`, which gets the visitor's own headers. Traefik's settings are in `deploy/traefik/`; `deploy/k3d/check-traefik.sh` proves them on every PR.

- **Client certificate:** required and verified (`RequireAndVerifyClientCert`, trusting `deploy/traefik/origin-client-ca.crt`) in Traefik's **default** TLS option, never per name. Traefik picks TLS options by name, so a name without the check would let any AWS customer's CloudFront in, and nothing would look broken. If the trusted file is missing, Traefik refuses everyone.
- **Server certificate:** it must be valid for both names, or CloudFront answers 502. cert-manager gets it from Let's Encrypt and renews it by itself, after two thirds of its life (`deploy/certificate/`). See it with `kubectl get certificate --all-namespaces`.
- **A new server asks for a new certificate.** Let's Encrypt gives at most 5 in 7 days for the same names, and no exceptions: don't replace the server more than 4 times a week, or the site stays on "back soon" until the limit moves.
- **The visitor's address:** the last entry of `X-Forwarded-For` that CloudFront wrote. Traefik believes it because only our CloudFront passes the check. In the pods it is second from the right, because Traefik adds CloudFront's address after it: the API uses `CloudFront-Viewer-Address` instead (`docs/backend/overview.md`). The other headers a visitor could use to pretend something are removed.
- **No app:** Traefik answers 503, not 404, so CloudFront shows the "back soon" page.

### Bot flood

The traffic alarm fired, or the site is slow under strange traffic: plan and apply `platform` with `-var enable_waf=true`. It blocks an address that asks more than 1,000 times in 5 minutes, for about $6 a month. Apply without it to switch it off again.

### Renew CloudFront's certificate for the server

CloudFront proves to the server that it is ours with a certificate (`docs/infra/security.md` "Network"). It ends in **December 2036**. To replace it, without downtime:

1. `infra/platform/origin-certificate.sh <year-month>` makes a new one in AWS, not used yet, and adds its signer to `deploy/traefik/origin-client-ca.crt`.
2. Merge that file and wait until Flux has applied it (`deploy/flux/README.md` "See what Flux is doing"): Traefik then accepts both.
3. Put the new name in `infra/platform/cdn-certificates.tf` and apply `platform`.
4. Remove the old signer from the file, merge, and delete the old certificate in AWS (Certificate Manager, us-east-1).

## The database disk

It belongs to `data`; `platform` only plugs it in, and the server mounts it at `/mnt/database` by its label, `samepins-db`. No code can format it. A brand-new, empty disk is prepared once, by hand, in a shell on the server:

1. `sudo blkid -p /dev/nvme1n1` must print nothing. If it prints anything, the disk holds data: stop.
2. `sudo mkfs.ext4 -L samepins-db /dev/nvme1n1`: it then mounts by itself.
3. `findmnt /mnt/database && sudo install -d -o 999 -g 999 -m 700 /mnt/database/postgres`: the folder for Postgres, only once the disk is mounted.

If the disk is ever missing, `/mnt/database` is an empty folder nobody can write to, so Postgres fails instead of starting empty on the system disk.

## Backup missing

A new alert address must be confirmed first (AWS sends a link), or AWS drops the emails. The alarm only writes when its state changes, so the first "OK" email, after the first dump, is the proof that it works.

The email "samepins-backup-missing" means that S3 received no database dump for 26 hours. With the cluster reachable:

1. `kubectl get cronjob,jobs,pods --namespace prod`: did last night's job run, and how did it end?
2. `kubectl logs --namespace prod job/<its name>`: the last line says which step failed.
3. No job at all, or Postgres isn't `Running`: check the disk with `findmnt /mnt/database`, in a shell on the server.
4. Once it is fixed, don't wait for the night: `kubectl create job --namespace prod --from=cronjob/backup backup-by-hand`. A second email says it is fine again within about an hour.

Which dumps arrived, and their size, is in the CloudWatch log `/aws/events/samepins-backups` (30 days).

## Rules

- **No secret ever goes into the state.** The read-only roles can read it. Create SSM parameters by hand, or with Terraform's write-only arguments.
- **Apply a saved plan of `platform` from the folder that made it:** the plan only names the "back soon" zip file, which `plan` writes in `infra/platform/.terraform/`.
- A resource with `prevent_destroy` makes Terraform refuse any plan that would delete it.
- After changing a provider version, refresh the lock file for the laptop and CI: `terraform providers lock -platform=darwin_arm64 -platform=linux_arm64 -platform=linux_amd64`.

## First run (only for a brand-new account)

The state bucket can't hold the state that creates it, so the first apply keeps its state on the laptop and then moves it.

0. By hand, before Terraform: the IAM user, `ReadOnlyRole`, `AdminRole` (`docs/infra/security.md` "People") and the budget `samepins-monthly`, or remove the `import` block in `budget.tf`. Put the new account ID in `.github/workflows/terraform.yml`. In GitHub, create the Environments `build`, `release`, `nightly` and `terraform`, limited to `main`, with a required reviewer on `terraform`.

1. In `infra/bootstrap`, create `backend_override.tf` (git-ignored) with `terraform { backend "local" {} }`. Then `init`, `plan` and `apply`.
2. Delete `backend_override.tf` and run `terraform init -migrate-state` as admin: it copies the state into the bucket.
3. Check that `plan` reports no changes, then delete the local `terraform.tfstate*` and `*.tfplan` files: both hold the alert address.
