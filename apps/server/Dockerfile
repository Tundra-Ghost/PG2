# Game server image for Fly.io. Build context is the repo root (see fly.toml),
# because the server imports packages/game-core from the pnpm workspace.
FROM node:22-slim

WORKDIR /app
RUN corepack enable

# Manifests first so the dependency layer caches between deploys.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/
COPY packages/game-core/package.json packages/game-core/
COPY game/package.json game/
RUN pnpm install --frozen-lockfile --filter @pigeon-chess/server...

COPY packages/game-core packages/game-core
COPY apps/server apps/server

# Bundle to plain JavaScript (build.mjs). Running the TypeScript through tsx at
# start used about 165 MB of the 256 MB VM; the bundle starts at about 100 MB.
WORKDIR /app/apps/server
RUN node build.mjs

ENV HOST=0.0.0.0 PORT=8080
EXPOSE 8080
# One plain node process. Starting through pnpm and the tsx CLI once ran three
# node processes (~300 MB), which the 256 MB VM killed the moment a sign-in
# hashed a password: a 502 the site showed as "did not wake up".
CMD ["node", "dist/main.mjs"]
