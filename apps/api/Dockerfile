# The API image (docs/tech-stack/practices.md "Docker & local dev"): arm64, non-root, runs on a
# read-only filesystem, no node_modules (tsup bundles every dependency). Build from the repo root:
#   docker build --platform linux/arm64 -f apps/api/Dockerfile -t samepins/api .
# Checked by scripts/check-image.mjs. The build stages run on the builder's own platform.

# 1. Keep only the API and the workspace packages it uses; the turbo version comes from the catalog.
FROM --platform=$BUILDPLATFORM node:24.24.0-alpine3.25@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS prune
WORKDIR /repo
COPY . .
RUN npx --yes "turbo@$(sed -n 's/^  turbo: //p' pnpm-workspace.yaml)" prune @samepins/api --docker

# 2. Install (cached until a package.json or the lockfile changes), then bundle.
FROM --platform=$BUILDPLATFORM node:24.24.0-alpine3.25@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
WORKDIR /repo
COPY --from=prune /repo/out/json/ .
RUN npm install --global "$(node -p "require('./package.json').packageManager")"
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
  pnpm install --frozen-lockfile --ignore-scripts
COPY --from=prune /repo/out/full/ .
RUN pnpm --filter @samepins/api build

# 3. The runtime: node, the bundle, the migrations (read by `node dist/migrate.js`, the Job) and the
# sample guide's pictures (`dist/sample-guide.js`).
FROM node:24.24.0-alpine3.25@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
# Alpine's security fixes land before a new node image does. npm, npx, corepack and yarn only
# install things: not needed at runtime, and a source of CVEs.
RUN apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/packages/db/migrations ./migrations
COPY --from=build /repo/packages/db/sample-photos ./sample-photos
# The image's `node` user, by number so Kubernetes' runAsNonRoot can check it. Files stay root's.
USER 1000:1000
EXPOSE 3000 9464
CMD ["node", "--enable-source-maps", "dist/server.js"]
