# The web (SSR) image (docs/tech-stack/practices.md "Docker & local dev"): arm64, non-root, runs on
# a read-only filesystem. Build from the repo root:
#   docker build --platform linux/arm64 -f apps/web/Dockerfile -t samepins/web .
# Checked by scripts/check-image.mjs. The build stages run on the builder's own platform.

# 1. Keep only the web app and the workspace packages it uses; the turbo version comes from the catalog.
FROM --platform=$BUILDPLATFORM node:26.15.1-alpine3.25@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS prune
WORKDIR /repo
COPY . .
RUN npx --yes "turbo@$(sed -n 's/^  turbo: //p' pnpm-workspace.yaml)" prune @samepins/web --docker

# 2. Install (cached until a package.json or the lockfile changes), build, then keep only the
# production dependencies the server bundle imports.
FROM --platform=$BUILDPLATFORM node:26.15.1-alpine3.25@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /repo
COPY --from=prune /repo/out/json/ .
RUN npm install --global "$(node -p "require('./package.json').packageManager")"
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
  pnpm install --frozen-lockfile --ignore-scripts
COPY --from=prune /repo/out/full/ .
# app/app.css imports the design tokens; turbo prune only copies workspace packages.
COPY design/ ./design/
RUN pnpm --filter @samepins/web build
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
  pnpm --filter @samepins/web deploy --prod --legacy --ignore-scripts /prod

# 3. The runtime: node, the production dependencies and the build (server + browser files).
FROM node:26.15.1-alpine3.25@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33
# Alpine's security fixes land before a new node image does. npm, npx, corepack and yarn only
# install things: not needed at runtime, and a source of CVEs.
RUN apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /prod/package.json ./
COPY --from=build /prod/node_modules ./node_modules
COPY --from=build /repo/apps/web/build ./build
# The image's `node` user, by number so Kubernetes' runAsNonRoot can check it. Files stay root's.
USER 1000:1000
EXPOSE 4173
CMD ["node", "build/server/index.js"]
