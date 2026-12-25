# Samepins

A marketplace where travellers sell the exact trip they took: the day-by-day
plan, map pins, real prices and photos. Buyers in the EU pay €5–50 per guide.

Built by one developer as a real product and a portfolio piece, on about
€20 a month of AWS: React Router v8 (SSR), Express 5, Postgres/PostGIS,
k3s on a single arm64 instance, Terraform and Flux.

## Status

Design is done; code is being built step by step.

## Run it locally

Needs Node 24, pnpm and Docker.

```bash
pnpm install
cp .env.example .env    # then fill in every value (the comments say what goes where)
docker compose up -d --build --wait
pnpm db:setup
pnpm dev        # API on http://127.0.0.1:3000/api/health, docs on /api/docs
```

Before opening a PR, run CI's main checks (needs [pipx](https://pipx.pypa.io) for the coverage gate):

```bash
pnpm check:pr
```

Build the production images (arm64, from the repo root):

```bash
docker build --platform linux/arm64 -f apps/api/Dockerfile -t samepins/api .
docker build --platform linux/arm64 -f apps/web/Dockerfile -t samepins/web .
node scripts/check-image.mjs api samepins/api   # same for web
```

Run it in a throwaway Kubernetes cluster (needs k3d, helm and kubectl), then the smoke and network checks:

```bash
deploy/k3d/up.sh                                          # http://127.0.0.1:8080
BASE_URL=http://127.0.0.1:8080 pnpm --filter @samepins/web e2e
deploy/k3d/check-network.sh                               # what the NetworkPolicies must block
deploy/k3d/check-flux.sh                                  # Flux starts and accepts every file
deploy/k3d/check-charts.sh                                # Flux installs the charts from the internet
deploy/k3d/check-traefik.sh                               # who gets through the front door
deploy/k3d/report.sh                                      # pods and their memory
k3d cluster delete samepins
```

## Where to look

- [`docs/MAP.md`](docs/MAP.md): what to read for each part of the app.
- [`docs/tech-stack/`](docs/tech-stack/): stack, repository layout, coding practices.
- [`docs/adr/`](docs/adr/): architecture decisions.
- [`design/`](design/): visual identity and mockups.
- [`CLAUDE.md`](CLAUDE.md): the rules every coding session follows.

## Licence

All rights reserved: see [`LICENSE`](LICENSE).
