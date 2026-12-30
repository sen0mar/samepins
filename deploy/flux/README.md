# Flux: what runs in the cluster

Flux is a robot inside the cluster (GitOps). Every minute it reads this repo's `main` branch, and makes the cluster match these files. So a merged PR is the deployment, except for our app: that one only changes when a release PR is merged. Nobody changes the cluster by hand: Flux puts its files back within 10 minutes.

It reads the public repo over HTTPS, without any key, and can't write to it. Inside the cluster it may do everything, so **whoever can merge to `main` controls the cluster**: the branch protection is part of its security. Who merges what: `docs/infra/ci-cd.md` "Release PR".

| Path | What it is |
|---|---|
| `system/` | Flux itself. `components.yaml` is generated: never edit it. Our changes (memory limits, security) are in `kustomization.yaml`; what Flux reads is in `sync.yaml` |
| `pieces/` | what Flux runs: **one file per piece** (cert-manager, the app…) |
| `../releases/`, `../app/` | our app: which commit runs, and how Flux deploys it. The piece `release` applies the first, from `main`; the second is read from the released commit (`docs/infra/ci-cd.md` "Release PR") |
| `generate.sh` | writes `components.yaml` |

## Add a piece

Add `pieces/<name>.yaml`: Flux picks up every file in the folder. It holds either plain Kubernetes objects, or one of these:

- a chart from the internet: a `HelmRepository` (or `OCIRepository`) and a `HelmRelease`, with an exact version;
- a chart from this repo: a `HelmRelease` whose chart is `./deploy/charts/<name>`, from the `GitRepository` named `samepins`. Flux only notices a change when the `version` in its `Chart.yaml` goes up (or with `reconcileStrategy: Revision`, at every commit);
- a folder of our own files: a Flux `Kustomization` with `path: ./deploy/<name>`. Needed when files must wait for another piece (`dependsOn`), for example a certificate that needs cert-manager first.

A piece with more than a few objects keeps them in `deploy/<name>/`, like cert-manager. Add a chart from the internet to `charts` in `deploy/k3d/check-charts.sh`, and a folder that uses its kinds to `uses`: otherwise CI never tries them.

A piece that sends or receives data outside, like `monitoring`, gets a check of its own (`deploy/k3d/check-monitoring.sh`).

Rules:

- **Flux's own objects live in the namespace `flux-system`,** the only one it looks at. Say where the result goes with `targetNamespace`. One exception: alerts (`Provider`, `Alert`) live in `prod`, next to their secrets (`docs/infra/security.md` "Kubernetes").
- **A `HelmRelease` sets `driftDetection: { mode: enabled }`,** or Flux doesn't undo changes made by hand to what the chart installed.
- **Always set memory requests and limits,** and one replica: the server has 2 GB (`docs/infra/open-questions.md`).
- Removing a file removes its piece from the cluster, data included. To keep an object, give it the annotation `kustomize.toolkit.fluxcd.io/prune: disabled`.

Test on the laptop: `deploy/k3d/up.sh`, then every `deploy/k3d/check-*.sh`. CI does the same on a PR that changes `deploy/`, and on `main`.

## Give a pod an AWS role

No key is stored anywhere (IRSA). Kubernetes gives the pod a signed token that says "namespace X, service account Y" and expires; AWS checks it against our public keys, and lends the role that trusts exactly that pair.

1. **The role**, a new entry in the `pod_roles` table of `infra/platform/pod-roles.tf`, with only the rights the pod needs:

   ```hcl
   example = {
     pod        = "prod/example" # namespace/service account
     statements = [{ Effect = "Allow", Action = "s3:PutObject", Resource = "arn:aws:s3:::example/*" }]
   }
   ```

   The role also gets the limit `ci-limits`, whatever its statements say. If the pod needs an AWS service or action that isn't in `infra/bootstrap/apply-limits.tf` yet, add it there first (applied from the laptop). Otherwise the plan and the apply look fine, and the pod gets AccessDenied when it runs.

2. **The pod**, with that service account and these settings. AWS's libraries find them by themselves:

   ```yaml
   spec:
     serviceAccountName: example
     containers:
       - name: example
         env:
           - { name: AWS_REGION, value: eu-west-1 }
           - { name: AWS_ROLE_ARN, value: 'arn:aws:iam::226618802506:role/example' }
           - { name: AWS_WEB_IDENTITY_TOKEN_FILE, value: /var/run/secrets/aws/token }
         volumeMounts:
           - { name: aws-token, mountPath: /var/run/secrets/aws, readOnly: true }
     volumes:
       - name: aws-token
         projected:
           sources:
             - serviceAccountToken: { path: token, audience: sts.amazonaws.com, expirationSeconds: 3600 }
   ```

The region is needed because pods can't ask the server for it. AWS's "pod identity webhook" would add these lines by itself, but it is one more pod on a 2 GB server (decided 25 Dec 2026). Some programs, like cert-manager, ask for the token themselves: look in their docs first. External Secrets could too, but it uses the settings above on purpose: asking needs a right to make tokens.

## See what Flux is doing

With the cluster reachable (`infra/README.md` "Reach the server and the cluster"):

```bash
kubectl get gitrepositories,kustomizations,helmreleases --namespace flux-system
```

`READY` must be `True`, and the revision the last commit of `main`. Otherwise the `STATUS` column says why. To make it read the repo now instead of within a minute:

```bash
kubectl annotate --overwrite gitrepository samepins --namespace flux-system reconcile.fluxcd.io/requestedAt="$(date)"
```

The app is the exception: the revision of the Kustomization `app` and the HelmRelease `samepins` is the released commit. What happened to a release, and why it failed:

```bash
kubectl describe helmrelease samepins --namespace flux-system
```

```bash
kubectl logs job/smoke-test --namespace prod
```

The other Jobs are `db-bootstrap`, `db-migrate` and `cdn-invalidation`. Each stays until the next release or rollback replaces it, so after a rollback `cdn-invalidation` is the rollback's.

## Try a failed release again

A failed release is rolled back and not tried again (a failed first install: stays, and is tried once more). If the cause was outside (AWS or the internet was down), this tries the same one once more:

```bash
now=$(date +%s); kubectl annotate --overwrite helmrelease samepins --namespace flux-system reconcile.fluxcd.io/requestedAt="$now" reconcile.fluxcd.io/resetAt="$now"
```

If it works now, close the rollback PR. The red mark on the commit stays, and if it fails again no new one comes: then start the rollback PR by hand (`docs/infra/ci-cd.md` "Rollback").

## Upgrade Flux

Change the version and the checksum in `generate.sh`, run it, and open a PR. After the merge, Flux replaces itself.
