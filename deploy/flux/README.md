# Flux: what runs in the cluster

Flux is a robot inside the cluster (GitOps). Every minute it reads this repo's `main` branch, and makes the cluster match these files. So a merged PR is the deployment, and nobody changes the cluster by hand: Flux would put it back within 10 minutes.

It reads the public repo over HTTPS, without any key, and can't write to it. Inside the cluster it may do everything, so **whoever can merge to `main` controls the cluster**: the branch protection is part of its security.

| Path | What it is |
|---|---|
| `system/` | Flux itself. `components.yaml` is generated: never edit it. Our changes (memory limits, security) are in `kustomization.yaml`; what Flux reads is in `sync.yaml` |
| `pieces/` | what Flux runs: **one file per piece** (cert-manager, the app…) |
| `generate.sh` | writes `components.yaml` |

## Add a piece

Add `pieces/<name>.yaml`; no other file changes. Flux picks up every file in the folder. It holds either plain Kubernetes objects, or one of these:

- a chart from the internet: a `HelmRepository` (or `OCIRepository`) and a `HelmRelease`, with an exact version;
- a chart from this repo: a `HelmRelease` whose chart is `./deploy/charts/<name>`, from the `GitRepository` named `samepins`;
- a folder of our own files: a Flux `Kustomization` with `path: ./deploy/<name>`. Needed when files must wait for another piece (`dependsOn`), for example a certificate that needs cert-manager first.

Rules:

- **Flux's own objects live in the namespace `flux-system`,** the only one it looks at. Say where the result goes with `targetNamespace`.
- **Always set memory requests and limits,** and one replica: the server has 2 GB (`docs/infra/open-questions.md`).
- Removing a file removes its piece from the cluster, data included. To keep an object, give it the annotation `kustomize.toolkit.fluxcd.io/prune: disabled`.

Test on the laptop: `deploy/k3d/up.sh`, then `deploy/k3d/check-flux.sh`. CI does the same on every PR.

## See what Flux is doing

With the cluster reachable (`infra/README.md` "Reach the server and the cluster"):

```bash
kubectl get gitrepositories,kustomizations,helmreleases --namespace flux-system
```

`READY` must be `True`, and the revision the last commit of `main`. Otherwise the `STATUS` column says why. To make it read the repo now instead of within a minute:

```bash
kubectl annotate --overwrite gitrepository samepins --namespace flux-system reconcile.fluxcd.io/requestedAt="$(date)"
```

## Upgrade Flux

Change the version and the checksum in `generate.sh`, run it, and open a PR. After the merge, Flux replaces itself.
