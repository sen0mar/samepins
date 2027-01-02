# Terraform

Everything we have on AWS, as code. One folder per stack, each with its own state, so a mistake in one can't break the others. Why it is split this way: `docs/infra/decisions-platform.md` "Terraform".

| Stack | Holds | Destroyed? |
|---|---|---|
| `bootstrap` | the state bucket, GitHub's access to AWS, what read-only roles may see, the budget | never |
| `data` | the DNS zone, the buckets (photos, site, world map, backups, audit log), the database disk and its daily copies, the image registries, the account's audit trail | never |
| `platform` | the network, the server with Kubernetes (k3s), its firewall and fixed address, CloudFront, the email domain | yes, safely: the data is in `data` |

`modules/` holds the building blocks the stacks share.

## Words you'll meet

- **Plan:** Terraform compares the code with AWS and lists what it would change. Changes nothing.
- **Apply:** makes the changes of a plan.
- **State:** Terraform's memory of what it built, a file per stack in the S3 bucket `samepins-tfstate`. A lock file next to it stops two runs at once.

## Change something

GitHub applies `data` and `platform` (why, and what stays on the laptop: `docs/infra/ci-cd.md` "Terraform"):

1. Open a PR. Its comment shows the plan of every stack: read it like code.
2. Merge it. On GitHub, Actions → "Terraform apply" shows the run: `plan` is made again from `main`.
3. **You** approve: open the run, read the plan on its page, then "Review deployments" → tick `terraform` → "Approve and deploy". Nothing to change means nothing to approve. If both stacks change, each asks once, `data` first.
4. The run is green once AWS matches the code.

Changes marked 💻 in the comment are applied from the laptop after the merge ("Run a stack").

**It stopped, and nothing was applied.** The red job says why:

- *Deletes or replaces something:* if the plan is right, Actions → "Terraform apply" → "Run workflow": choose the stack and give the names exactly as the plan shows them, with commas in between.
- *The plan changed since it was approved:* something moved in between. "Re-run all jobs", and read the new plan.
- *Newer code on `main`:* approve the newest run instead. If it can't be approved yet, reject the older one that still waits.
- *The backups run* (or soon will, from 01:15 UTC): re-run the job after 04:30 UTC.

**When `data` stops, `platform` isn't applied either.** Once `data` is right, start "Terraform apply" with "Run workflow" for `platform` too.

**It failed halfway.** Terraform keeps what it did in the state: fix the cause, then "Re-run all jobs". If the job was killed, its lock stays: `terraform force-unlock <ID>` from the laptop, as admin, once you are sure nothing runs.

**An issue "AWS differs from the code"** comes from the nightly check, and says what to do. The check runs from GitHub's schedule at 05:17 UTC, or by hand: Actions → Nightly → "Run workflow".

## Run a stack

From the laptop: `bootstrap`, the backups, the audit log, the state of `data` when the database disk is swapped ("Restore the database"), and emergencies when GitHub is down.

Sign in once a day with `aws login --profile samepins` (your own user, not root). Terraform can't use the `samepins-readonly` and `samepins-admin` profiles itself (it doesn't support a role on top of `aws login` yet, 25 Dec 2026), so each command block hands it the role's temporary credentials. The parentheses keep them out of the rest of your terminal. "Failed to load assume role" means that `AWS_PROFILE` is still set: `unset AWS_PROFILE` first.

Plan with the read-only role, which can't take the lock:

```bash
(
  eval "$(aws configure export-credentials --profile samepins-readonly --format env)"
  terraform -chdir=infra/bootstrap init -lockfile=readonly
  terraform -chdir=infra/bootstrap plan -lock=false -out=stack.tfplan
)
```

**If `init` complains about the lock file, stop:** the state asks for a provider that isn't in our code. GitHub's apply role can write the states of `data` and `platform`, so a hijacked job could plant a program there that would run on your laptop with `AdminRole`. Only leave out `-lockfile=readonly` when you change a provider version yourself ("Rules").

Read the plan, then, from an up-to-date `main`, apply exactly that plan with the admin role:

```bash
(
  eval "$(aws configure export-credentials --profile samepins-admin --format env)"
  terraform -chdir=infra/bootstrap apply stack.tfplan
)
```

Tests need no AWS account: `infra/test.sh`. A PR shows the plan of all three stacks as a comment, so you only need one on the laptop to try something out, or to apply from there.

The other stacks work the same way: replace `bootstrap` with the stack's name.

## Settings

`bootstrap` needs the address that gets the budget alerts. It isn't committed: put it in `infra/bootstrap/terraform.tfvars` (git-ignored) as `budget_alert_email = "..."`.

`platform` needs the address that gets the alarms: `infra/platform/terraform.tfvars`, `alert_email = "..."`. AWS sends a confirmation link to a new address first, one for the traffic alarms and one for the others.

GitHub needs both too, for the plans on PRs: they are the repository secrets `BUDGET_ALERT_EMAIL` and `ALERT_EMAIL` (GitHub → Settings → Secrets and variables → Actions). Change an address in both places, or the next plan undoes it.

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

"Connection refused", while `connect.sh` says "Starting session"? The first tunnel after a start of the server hangs (seen each time on 29 Dec 2026, cause unknown): stop it with Ctrl-C and run it again.

A shell on the server itself (`exit` to leave; `sudo` works):

```bash
aws ssm start-session --profile samepins-admin --target "$(terraform -chdir=infra/platform output -json server | jq -r .id)"
```

That last command reads the state, so it needs credentials like a plan does. The server's id is also in the EC2 console.

**Never use Run Command** (`aws ssm send-command`): AWS keeps what it printed for 30 days. The read-only roles can't read it, but `AdminRole` can. Nothing blocks the command itself: Session Manager needs the same rights.

## Update the server

Amazon Linux gets no updates by itself (decided 25 Dec 2026: `docs/infra/decisions-platform.md` "Compute"). About once a month, replace the server with one built from the newest image. The nightly check opens an issue when it is time: ours is over 30 days old, and a newer one exists.

1. Find it: `aws ssm get-parameter --profile samepins-readonly --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 --query Parameter.Value --output text`
2. Put it in `infra/platform/server.tf` (`server_image`), with its release name in the comment.
3. The plan must replace exactly two things, `aws_instance.server` and `aws_volume_attachment.database`, and update the two alarms that name the server, `aws_cloudwatch_metric_alarm.recover` and `aws_cloudwatch_metric_alarm.cpu_credits`. Stop if it touches anything else.
4. Merge the PR. The run on `main` stops, because it would replace the server: start it by hand with those two names ("Change something"), approve, and do the checks below.

To replace the server without a new image: change the date at the top of `infra/platform/server/setup.sh` instead of steps 1 and 2 (add the time if it is already today's).

**Terraform reports success even when the server's setup failed.** If the cluster doesn't answer after about 10 minutes, read `/var/log/cloud-init-output.log` in a shell on the server, fix the cause, and replace the server again. Never run `setup.sh` a second time by hand: it is written for an empty server.

The new server keeps its address, name and database disk, but its cluster starts empty, with new signing keys. It repairs both by itself (`server/setup.sh`, decided 25 Dec 2026): it publishes the new public keys to `https://samepins.com/cluster-identity/jwks.json`, so AWS recognises our pods again, and starts Flux, which installs everything else from `main`. Changing the k3s version or anything in `first-boot.tf` or `server/` replaces the server too.

### After a replacement

Wait about 10 minutes: everything starts at once, on a server without CPU credits. Rehearsed on 29 Dec 2026, through GitHub: the site came back without any repair by hand (how long it was away: `docs/infra/operations.md` "Accepted trade-offs"). Until then "Liveness probe failed" and "Unhealthy" in the events are normal. Start `connect.sh` again (the old keys no longer work), and check with `export KUBECONFIG=~/.kube/samepins.yaml`:

1. Flux runs and has applied `main`: every line says `True`.

   ```bash
   kubectl get gitrepositories,kustomizations --namespace flux-system
   ```

2. The published keys are the new ones: this prints nothing.

   ```bash
   diff <(kubectl get --raw /openid/v1/jwks | jq '.keys[].kid') <(curl -s https://samepins.com/cluster-identity/jwks.json | jq '.keys[].kid')
   ```

3. Every pod is `Running` or `Completed`: `kubectl get pods --all-namespaces`. After a normal restart, the pods from before stay listed as `Completed` or `Error`: harmless, each has a new one.
4. The new certificate is there, `READY` is `True`: `kubectl get certificate --all-namespaces`. Until then visitors see "back soon".
5. The database disk is mounted: `findmnt /mnt/database`, in a shell on the server.

An email "samepins-cpu-credits" is normal: a new server starts without CPU credits and needs about 6 hours to earn 75. A second email says when it is fine.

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
6. Change every secret under `/rti/prod/` in SSM, at its source first (Stripe, Google…): the server could read them all. For the database passwords, Postgres must learn the new ones too: once External Secrets has copied them (up to an hour), run `infra/platform/set-up-database.sh`. Until then the nightly dump can't sign in.
7. Revoke the old certificate at Let's Encrypt (its number is on https://crt.sh): its private key was on the server.

## CloudFront

Every visitor comes in through CloudFront. Which address goes where, and what may be cached: `infra/platform/cdn.tf`; why: `docs/infra/decisions-app.md` "Frontend".

- **The buckets' side is in `data`:** a bucket has one policy, and it names our CloudFront by its ID (`cdn_arn` in `infra/data/buckets.tf`). If CloudFront is ever destroyed and made again, put the new ID there (output `cdn` of `platform`) and apply `data`, or files answer 403.
- **Never cache an error for long:** give `Cache-Control: public, max-age=31536000, immutable` to the files in `assets/` when they are uploaded, not in CloudFront, or a missing file would stay missing for a year in someone's browser.

### What Traefik must do

CloudFront calls the server under **two names**: `origin.samepins.com` for pages, and `samepins.com` for `/api/*`, which gets the visitor's own headers. Traefik's settings are in `deploy/traefik/`; `deploy/k3d/check-traefik.sh` proves them on every PR that changes `deploy/`, and on `main`.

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

1. Is it the right disk? `ls -l /dev/disk/by-id | grep <volume ID without the dash>` must point to `nvme1n1`. Then `sudo blkid -p /dev/nvme1n1` must print nothing. If it prints anything, the disk holds data: stop.
2. `sudo mkfs.ext4 -L samepins-db /dev/nvme1n1`: it then mounts by itself.
3. `findmnt /mnt/database && sudo install -d -o 999 -g 999 -m 700 /mnt/database/postgres`: the folder for Postgres, only once the disk is mounted.

If the disk is ever missing, `/mnt/database` is an empty folder nobody can write to, so Postgres waits instead of starting empty on the system disk.

Flux installs Postgres on it (`deploy/database/`). Removing those files, or Postgres itself, never removes the data: `deploy/k3d/check-database.sh` proves it on every PR that changes `deploy/`, and on `main`. If the claim `data-postgres-0` was deleted by hand, the volume stays "Released" and Postgres "Pending": `kubectl delete persistentvolume database`, and Flux puts it back within 10 minutes. The files aren't touched.

### Database passwords

Four random passwords in SSM, under `/rti/prod/database/`. Nobody needs to see them. For a brand-new account only (it refuses to replace an existing one):

```bash
for name in superuser owner app backup; do aws ssm put-parameter --profile samepins-admin --region eu-west-1 --name "/rti/prod/database/$name-password" --type SecureString --value "$(openssl rand -hex 24)" --query Version; done
```

### Sign-in secrets

Three values in SSM, under `/rti/prod/auth/`, copied into the cluster as the Secret `samepins-auth` (`deploy/secrets/sign-in.yaml`, 30 Dec 2026). Two are random, and nobody needs to see them. For a brand-new account only (it refuses to replace an existing one):

```bash
for name in session-secret ip-hash-key; do aws ssm put-parameter --profile samepins-admin --region eu-west-1 --name "/rti/prod/auth/$name" --type SecureString --value "$(openssl rand -hex 32)" --query Version; done
```

`turnstile-secret` comes from Cloudflare: dashboard, "Turnstile", the widget `samepins`. Its other half, the site key, is public: `turnstile.siteKey` in `deploy/charts/samepins/values-prod.yaml`. A new `session-secret` signs everybody out; a new `ip-hash-key` starts the rate limits from zero. The pods read them when they start, so restart the API after changing one.

### Stripe

Two values in SSM, under `/rti/prod/stripe/`, copied into the cluster as the Secret `samepins-stripe` (`deploy/secrets/stripe.yaml`, 30 Dec 2026). Both come from the Stripe **sandbox**: the live ones join at launch.

```bash
read -rs "value?Paste the sandbox's secret key (sk_test_…), then Enter: "; aws ssm put-parameter --profile samepins-admin --region eu-west-1 --name /rti/prod/stripe/test-secret-key --type SecureString --overwrite --value "$value" --query Version; unset value
```

```bash
read -rs "value?Paste the webhook's signing secret (whsec_…), then Enter: "; aws ssm put-parameter --profile samepins-admin --region eu-west-1 --name /rti/prod/stripe/test-webhook-secret --type SecureString --overwrite --value "$value" --query Version; unset value
```

The second belongs to the sandbox's webhook: Stripe dashboard, "Webhooks", events **on connected accounts** (`account.updated`, `account.application.deauthorized`, and since 31 Dec 2026 `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`: without them no sale is ever confirmed), sent to `https://samepins.com/api/webhooks/stripe/test`. The pods read both when they start, so restart the API after changing one. Without them only selling is off.

**The nightly journey has a key of its own** (1 Jan 2027, `docs/infra/ci-cd.md` "The browser journey"): a restricted test key, `rk_test_…`, in the GitHub Environment `nightly` as `STRIPE_TEST_SECRET_KEY`. Make it in the sandbox, "API keys", with custom permissions: write for Checkout Sessions, PaymentMethods and Stripe CLI; read for PaymentIntents, Charges and Application fees. If the night fails because a right is missing, add it to the same key in Stripe. The log names the right when Stripe's own tool was refused. When our API was, it only gives a request number (`req_…`): look it up in the sandbox, "Workbench" → "Logs".

### Photo links

CloudFront opens a photo only with a link that the API signed (`infra/platform/photo-links.tf`, 31 Dec 2026). The key has two halves:

- **Private**, which signs: in SSM as `/rti/prod/photos/signing-key`, copied into the cluster as the Secret `samepins-photos`, and nowhere else.
- **Public**, which only checks: `infra/platform/cdn/photo-links-public-key.txt`. Not a secret.

This makes both. The private half goes straight into SSM; only the public one is shown. It refuses to replace a key that is there, because every link signed with that one would stop working:

```bash
key=$(openssl genrsa 2048 2>/dev/null) && printf '%s\n' "$key" | aws ssm put-parameter --profile samepins-admin --region eu-west-1 --name /rti/prod/photos/signing-key --type SecureString --value file:///dev/stdin --query Version && printf '%s\n' "$key" | openssl rsa -pubout; unset key
```

Put the public half in its file, apply `platform`, and copy the name CloudFront gives it (output `cdn`, `photo_key_id`, `K…`) to `photos.signingKeyId` in `deploy/charts/samepins/values-prod.yaml`. For a new key without broken photos: add the second public key to the group first, let the API sign with it, and remove the first one two weeks later, when no page has its links any more.

### Set up the database

On a new, empty disk Postgres starts without our users and tables. With `connect.sh` running, `infra/platform/set-up-database.sh` creates them, from an up-to-date `main`. It is safe to run again, and every app release does the same. It also gives Postgres the passwords that are in the cluster now, the superuser's included: run it after changing that one in SSM (External Secrets copies it within an hour).

## Restore the database

Two kinds of copy, made every night: a **dump** (the data in one file, S3, 30 days) and a **snapshot** (the whole disk, 7 days).

| What happened | Use |
|---|---|
| Data deleted or broken by a mistake, the disk works | the last good dump |
| The disk is broken or gone | the newest snapshot: faster, and it holds everything |
| The snapshots are gone or broken too | the last dump, on a new, empty disk |

Both lose what happened since the copy, up to 24 hours. After either one: replay the Stripe events since then, and clean up orphan photos (`docs/database/operations.md` "Backups, restore, RDS").

### From a dump

Rehearsed on the laptop cluster on 26 Dec 2026, and on the real server on 29 Dec 2026, on an empty disk (so without step 4). `connect.sh` runs in another terminal, and `export KUBECONFIG=~/.kube/samepins.yaml`.

1. Choose a dump (the time is UTC) and download it, as admin: nobody else may read one. It holds every user's data.

   ```bash
   aws s3 ls s3://samepins-backups/database/ --profile samepins-readonly
   ```

   ```bash
   aws s3 cp s3://samepins-backups/database/<name>.dump ~/restore.dump --profile samepins-admin
   ```

2. Check it on the laptop first, without touching prod: `RESTORE_DUMP=~/restore.dump pnpm --filter @samepins/db exec vitest run src/backup/restore.test.ts`
3. Stop Flux from repairing the app, then the app itself. Visitors see "back soon". Without `--field-manager`, Flux undoes the first command within 10 minutes and starts the app in the middle of the restore.

   ```bash
   kubectl patch helmrelease samepins --namespace flux-system --field-manager=flux-client-side-apply --type merge --patch '{"spec":{"suspend":true}}'
   ```

   ```bash
   kubectl scale deployment api --namespace prod --replicas 0
   ```

   Before going on, this must print `true`: `kubectl get helmrelease samepins --namespace flux-system --output jsonpath='{.spec.suspend}'`

4. Put the broken database aside, don't delete it (on a new, empty disk there is none: skip this step). If Postgres says it is in use, something is still connected.

   ```bash
   kubectl exec --namespace prod postgres-0 -- psql -U postgres -c 'ALTER DATABASE samepins RENAME TO samepins_old'
   ```

5. Make an empty one with its users: `infra/platform/set-up-database.sh --empty`
6. Restore. After an error nothing is restored: fix the cause and run it again.

   ```bash
   kubectl exec -i --namespace prod postgres-0 -- sh -c 'cat >/tmp/restore.dump' <~/restore.dump
   ```

   ```bash
   kubectl exec --namespace prod postgres-0 -- env PGUSER=postgres PGDATABASE=samepins restore-database.sh /tmp/restore.dump
   ```

7. `infra/platform/set-up-database.sh`: applies the migrations made since the dump, if any.
8. Start the app: the command of step 3 with `false`, then `kubectl scale deployment api --namespace prod --replicas 2`.
9. Delete the dump on the laptop and in the pod (`/tmp/restore.dump`). Drop `samepins_old` only when everything is checked: it can't be undone.

### From a snapshot

Rehearsed on the real server on 29 Dec 2026, with a copy made by hand the same morning: the API was away for 2 min 25 s, and Postgres had only what was in the copy.

The new disk replaces the old one in three places: its name tag, the state of `data`, and the server. The site stays up until step 6 (if it still is). The commands run on the laptop as admin, each with the user's OK (why: `docs/infra/ci-cd.md` "Terraform"), and every `aws` command needs `--profile samepins-admin --region eu-west-1`.

**Between 01:15 and 04:30 UTC GitHub refuses steps 5 and 6** ("Change something"): the restore then waits until 04:30.

1. Find the newest copy, the old disk and the server:

   ```bash
   aws ec2 describe-snapshots --owner-ids self --filters Name=tag:Name,Values=samepins-database-daily --query 'Snapshots[].[StartTime,SnapshotId,State]' --output text
   ```

   ```bash
   aws ec2 describe-volumes --filters Name=tag:Name,Values=samepins-database --query 'Volumes[].[VolumeId,State]' --output text
   ```

   ```bash
   aws ec2 describe-instances --filters Name=tag:Name,Values=samepins-server --query 'Reservations[].Instances[].[InstanceId,State.Name]' --output text
   ```

2. Rename the old disk **first**, if it still exists. `platform` finds the disk by the name `samepins-database`, and stops if there are two: `aws ec2 create-tags --resources <old volume> --tags Key=Name,Value=samepins-database-old`
3. Make the new disk, in the server's zone (any other zone would make Terraform replace the network too) and with **all four tags**: GitHub may not change the tags of a disk with this name, so its apply would fail on a missing one.

   ```bash
   aws ec2 create-volume --snapshot-id <snapshot> --availability-zone eu-west-1a --volume-type gp3 --encrypted --tag-specifications 'ResourceType=volume,Tags=[{Key=Name,Value=samepins-database},{Key=Project,Value=samepins},{Key=ManagedBy,Value=terraform},{Key=Stack,Value=data}]'
   ```

4. Tell Terraform. Never add `snapshot_id` to the code: Terraform would want to delete the old disk, and `prevent_destroy` refuses that. Instead, swap the disk in the state of `data`. This changes nothing on AWS:

   ```bash
   (
     unset AWS_PROFILE
     eval "$(aws configure export-credentials --profile samepins-admin --format env)"
     terraform -chdir=infra/data init -lockfile=readonly || exit 1
     terraform -chdir=infra/data state rm aws_ebs_volume.database
     terraform -chdir=infra/data import aws_ebs_volume.database <new volume>
   )
   ```

   If `init` complains about the lock file, stop ("Run a stack").

5. Only once both commands succeeded: on GitHub, Actions → "Terraform apply" → "Run workflow" for `data`, and approve it. The plan may only add `final_snapshot` to the new disk.
6. The same for `platform`, with `aws_volume_attachment.database` as what may be replaced (nothing, if the old disk no longer exists: then it is only added). The plan must show just that one. **The site goes away now:** GitHub stops the server, unplugs the old disk and plugs in the new one. **Never plug in both:** they have the same label, `samepins-db`, and the server could mount the wrong one.
7. Start the server as soon as the run is green, because GitHub leaves it stopped: `aws ec2 start-instances --instance-ids <server>`. The API answered 40 seconds later. Then do the checks of "After a replacement".
8. Postgres's log says "was interrupted" and repairs itself: normal here, the copy was made while it ran.
9. Run `infra/platform/set-up-database.sh`: it gives Postgres today's passwords, in case one changed since the snapshot.
10. Keep `samepins-database-old` until everything is checked, and the next night made a dump and a copy of the new disk. It costs about $0.90 a month, and deleting it can't be undone. AWS doesn't clean up its daily copies any more: delete those by hand too, later.

**It went wrong?** The old disk is untouched. Give the two disks each other's names, swap the state back, and do steps 5 to 7 again.

### On a new, empty disk

For when there is no good snapshot. Rehearsed on the real server on 29 Dec 2026: the API was away for 12 minutes, 5 of them on purpose, to see the alert. The steps named here are those of "From a snapshot".

1. Rename the old disk if it still exists (its step 2).
2. Take it out of the state (its step 4), but leave out `import`. Then "Run workflow" for `data`: GitHub makes an empty disk.
3. "Run workflow" for `platform` (its step 6), and start the server (its step 7, but without the checks yet). Postgres now waits for a prepared disk (`ContainerCreating`), the API says "not ready", and after 5 minutes the alert "Database down, or its disk is missing" fires.
4. Prepare the disk ("The database disk"). Postgres starts by itself within half a minute.
5. Restore a dump ("From a dump"). It took 15 seconds, with a nearly empty database.
6. Do the checks of "After a replacement", then its step 10.

## Backup missing

A new alert address must be confirmed first (AWS sends a link), or AWS drops the emails. The alarm only writes when its state changes, so the first "OK" email, after the first dump, is the proof that it works (seen on 26 Dec 2026).

The email "samepins-backup-missing" means that S3 received no database dump for 26 hours. With the cluster reachable:

1. `kubectl get cronjob,jobs,pods --namespace prod`: did last night's job run, and how did it end?
2. `kubectl logs --namespace prod job/<its name>`: the last line says which step failed.
3. No job at all, or Postgres isn't `Running`: check the disk with `findmnt /mnt/database`, in a shell on the server.
4. Once it is fixed, don't wait for the night: `kubectl create job --namespace prod --from=cronjob/backup backup-by-hand`. A second email says it is fine again within about two hours: the alarm checks once an hour and only counts hours that are over.

Which dumps arrived, and their size, is in the CloudWatch log `/aws/events/samepins-backups` (30 days).

## Disk copy missing

The email "samepins-snapshot-missing" means that AWS finished no daily copy of the database disk for 28 hours. The site isn't affected, and the nightly dump is a separate backup.

1. Which copies exist: `aws ec2 describe-snapshots --profile samepins-readonly --region eu-west-1 --owner-ids self --filters Name=tag:Name,Values=samepins-database-daily --query 'Snapshots[].[StartTime,State]' --output text`
2. Is AWS's schedule on, and what does it say? `aws dlm get-lifecycle-policies --profile samepins-readonly --region eu-west-1`. `ERROR` usually means that its role `disk-snapshots` lost a right (`infra/data/snapshots.tf`).
3. The schedule was made again, and copies are there? Then it has a new ID: put it in `infra/platform/snapshot-alarm.tf`.

A second email says when a new copy is there.

## World map

The map behind the pins is one file of Protomaps, about 140 GB, in the bucket `samepins-map`. The tiles Lambda (`lambdas/tiles`) cuts small squares out of it. Why: `docs/infra/decisions-app.md` "Maps".

**A newer map**, a few times a year at most: each copy costs about $1.30 for every month it stays, and one month at least.

1. Choose a day on maps.protomaps.com/builds (they keep about a week). Actions → "World map" → "Run workflow", with that day as `20261231`. If it stops, run it again within a week with the same day: it sends only what is missing.
2. Put that day in `packages/shared/src/constants/map.ts` (`MAP_VERSION`) and release. Tile addresses hold the day, so nothing old stays on screen.
3. A month later, delete the old file with `AdminRole`. Not sooner: open pages and a rollback still use it.

**New letters or icons:** change `MAP_ASSETS_COMMIT` in the same file, merge, and run "World map" again with the map that is there: it only adds what is missing.

**Our map is broken, and the site needs one now:** put `https://tiles.openfreemap.org/styles/liberty` (OpenFreeMap, free) in `map.styleUrl` of `deploy/charts/samepins/values-prod.yaml`, merge and release. Empty it again to go back.

**The tiles Lambda was made again** (`platform` built from zero): it answers 503 until a release moves `live` to a version of `build.yml`. To do it by hand, take the number from the job `publish` of the last build:

```bash
aws lambda update-alias --profile samepins-admin --region eu-west-1 --function-name samepins-map-tiles --name live --function-version <number>
```

**Squares stay empty?** Try one: `curl -I https://samepins.com/tiles/20261231/0/0/0` with the day of `MAP_VERSION`. 404: that map isn't in the bucket. 503: the Lambda still has its first placeholder. 429: too many tiles at once. 502: it failed; it writes no logs, so see its errors in the AWS console (Lambda → `samepins-map-tiles` → Monitor).

## Photos that fail

The email "samepins-photos-failed" means that something waits in the queue `samepins-photo-failed`: a photo that the Lambda gave up on after 3 tries, or a message that the API couldn't read 3 times. What waits there is gone after a day. Read it only with `AdminRole`, and only if you must: it can hold an IP address, or the place of a photo.

1. **Right after the Lambda was made** (`platform` built from zero): it is the placeholder. Move `live` by hand, as for the map ("World map"), with the function `samepins-photo-processor`.
2. **The Lambda:** AWS console → Lambda → `samepins-photo-processor` → Monitor: errors, or calls that were refused because 10 run at once? It writes no logs, so try the same kind of photo on the laptop (`docs/backend/testing.md` "Photos on the laptop").
3. **The API:** `kubectl logs --namespace prod deployment/api | grep -i photo`.

The person sees "This takes too long" after 10 minutes and can send the photo again. An original that stays behind is deleted after a day. A second email says when the queue is empty.

## A security finding

The email "Someone outside our AWS account can reach …" comes from IAM Access Analyzer. Open the finding in the AWS console (IAM → Access Analyzer, Ireland).

- **A new role of ours** (a pod's, or GitHub's), and its trust policy names exactly that pod or our repo: add its name in `infra/data/audit.tf`. A rule only archives what comes after it, so archive this finding by hand.
- **Anything else:** close it first (block the bucket, remove the trust), then find out who made it, in CloudTrail.

## Alerts of a failed release

When a release fails, Flux writes a message in Discord and a failed status on GitHub (`docs/infra/ci-cd.md` "Deploy order"). Both secrets are in SSM, under `/rti/prod/flux/`; External Secrets copies them into the cluster within an hour (`deploy/alerts/secrets.yaml`).

**The GitHub App `samepins-flux`** may only write commit statuses on this repo. Replace its key once a year, or at once if someone may have seen it:

1. On its page (GitHub → Settings → Developer settings → GitHub Apps → `samepins-flux`), "Generate a private key": a `.pem` file lands in Downloads.
2. Store it. This prints the new version number:

   ```bash
   aws ssm put-parameter --profile samepins-admin --region eu-west-1 --name /rti/prod/flux/github-app-key --type SecureString --overwrite --value "$(cat ~/Downloads/samepins-flux.*.private-key.pem)" --query Version
   ```

3. Wait an hour, or ask for it now: `kubectl annotate --overwrite externalsecret flux-github --namespace prod force-sync="$(date +%s)"`. Then delete the old key on the App's page, and the file.

A new App also needs its two numbers in `deploy/alerts/secrets.yaml`, and its name in `.github/workflows/rollback.yml`.

**The Discord address:** whoever has it can write in the channel. To replace it, delete the webhook in Discord (Server Settings → Integrations → Webhooks), make a new one, and store its address:

```bash
read -rs "address?Paste the webhook address, then Enter: "; aws ssm put-parameter --profile samepins-admin --region eu-west-1 --name /rti/prod/flux/discord-address --type SecureString --overwrite --value "$address" --query Version; unset address
```

**No alert arrived?** What Flux tried to send, and why it failed: `kubectl logs deployment/notification-controller --namespace flux-system`.

## Monitoring

What is watched, and which alert goes where: `docs/infra/monitoring.md`. The dashboard: <https://sincerelarch2535.grafana.net/d/overview>.

- **Change an alert or the dashboard:** edit `deploy/grafana/` and merge. GitHub sends it to Grafana. An alert in `alerts.json` is `urgent` (phone) or not (email).
- **Send another number or log:** `deploy/monitoring/config.alloy`. Then `deploy/k3d/check-monitoring.sh` on the laptop cluster.

**Three keys, each good for one year.** Nothing says when one is about to expire, but an email comes once it has:

| Key | Made in | Kept in | Without it |
|---|---|---|---|
| `alloy`: `metrics:write`, `logs:write` | grafana.com → Access Policies | SSM `/rti/prod/grafana/alloy-token` | no numbers and logs: "No numbers from the server" |
| `nightly`: `logs:write` | grafana.com → Access Policies | GitHub Environment `nightly`, `GRAFANA_LOGS_TOKEN` | the nightly run turns red, and "The nightly check didn't run" |
| `github`: a service account, role Editor | Grafana → Administration → Service accounts | GitHub Environment `grafana`, `GRAFANA_TOKEN` | the workflow "Grafana" turns red |

To replace the first (a new token on the same policy, then delete the old one):

```bash
read -rs "token?Paste the alloy token, then Enter: "; aws ssm put-parameter --profile samepins-admin --region eu-west-1 --name /rti/prod/grafana/alloy-token --type SecureString --overwrite --value "$token" --query Version; unset token
```

External Secrets copies it within an hour, but Alloy reads it only when it starts: `kubectl rollout restart deployment/alloy --namespace prod`.

In a new Grafana the first run of the workflow "Grafana" fails with 403, because it just made the folder: run it again.

**By hand, so they are gone if the account is:** the contact points `Discord` and `Email` in Grafana (the alerts use exactly these names), and in UptimeRobot two monitors, `https://samepins.com` and `https://samepins.com/api/health`, every 5 minutes, with push and email. The second one matters most: CloudFront can keep showing the home page while the server is down.

## Check an image's signature

Proves that an image was built by our workflow on `main`, and by nothing else. Needs `cosign` (`brew install cosign`) and Docker running. For the Postgres image, use its address and `postgres-image.yml`.

1. Sign in to ECR:

   ```bash
   aws ecr get-login-password --profile samepins-readonly --region eu-west-1 | docker login --username AWS --password-stdin 226618802506.dkr.ecr.eu-west-1.amazonaws.com
   ```

2. Check the signature (a `deploy/releases/prod.yaml` tag works too; `web` or `api`):

   ```bash
   cosign verify --certificate-identity https://github.com/sen0mar/samepins/.github/workflows/build.yml@refs/heads/main --certificate-oidc-issuer https://token.actions.githubusercontent.com 226618802506.dkr.ecr.eu-west-1.amazonaws.com/samepins/web:<tag>
   ```

3. Its SBOM (what is inside): `cosign verify-attestation --type spdxjson` with the same options. The list is in the answer's `payload`, in base64.

## Rules

- **No secret ever goes into the state.** The read-only roles can read it. Create SSM parameters by hand, or with Terraform's write-only arguments.
- **Apply a saved plan of `platform` from the folder that made it:** the plan only names the zip files of "back soon" and of the tiles Lambda's placeholder, which `plan` writes in `infra/platform/.terraform/`.
- **A role in `data` or `platform` must carry the limit `ci-limits`** (`permissions_boundary`) before GitHub can create it or change its rights. Not `disk-snapshots`: the laptop applies that one. A role that needs a new AWS service or action needs a line in `infra/bootstrap/apply-limits.tf` first, applied from the laptop. Why: `docs/infra/security.md` "Machines".
- A resource with `prevent_destroy` makes Terraform refuse any plan that would delete it.
- After changing a provider version, refresh the lock file for the laptop and CI: `terraform providers lock -platform=darwin_arm64 -platform=linux_arm64 -platform=linux_amd64`.

## First run (only for a brand-new account)

The state bucket can't hold the state that creates it, so the first apply keeps its state on the laptop and then moves it.

0. By hand, before Terraform: the IAM user, `ReadOnlyRole`, `AdminRole` (`docs/infra/security.md` "People") and the budget `samepins-monthly`, or remove the `import` block in `budget.tf`. Put the new account ID in `.github/workflows/` (`terraform.yml`, `terraform-stack.yml`, `nightly.yml`). In GitHub, create the Environments `build`, `release`, `nightly` and `terraform`, limited to `main`, with a required reviewer on `terraform` and no bypass for admins (`map` makes itself). Add the two repository secrets ("Settings").

1. In `infra/bootstrap`, create `backend_override.tf` (git-ignored) with `terraform { backend "local" {} }`. Then `init`, `plan` and `apply`.
2. Delete `backend_override.tf` and run `terraform init -migrate-state` as admin: it copies the state into the bucket.
3. Check that `plan` reports no changes, then delete the local `terraform.tfstate*` and `*.tfplan` files: both hold the alert address.
