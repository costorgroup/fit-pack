# syntax=docker/dockerfile:1.7
# FitPack images for a single server (docs/ops-runbooks/staging-deploy.md).
#   target `api`  — NestJS API (runs database migrations on start)
#   target `next` — one Next.js app, chosen with --build-arg APP=web|app|admin
# Build context: the repository root (see /.dockerignore).

FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true \
    NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@12.5.1 --activate \
 && apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /repo

# ── API ──────────────────────────────────────────────────────────────────────
FROM base AS api
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@fitpack/api..."
RUN pnpm --filter @fitpack/api exec prisma generate \
 && pnpm --filter "@fitpack/api^..." --if-present run build \
 && pnpm --filter @fitpack/api run build
WORKDIR /repo/apps/api
EXPOSE 4000
# Migrations are idempotent; the API starts only when they succeed.
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && exec node --enable-source-maps dist/main.js"]

# ── Next.js apps ─────────────────────────────────────────────────────────────
FROM base AS next
ARG APP
# Public values are compiled into the browser bundle, so they are build arguments.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_WEBSITE_URL
ARG NEXT_PUBLIC_MAP_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
ARG NEXT_PUBLIC_MAP_ATTRIBUTION="© OpenStreetMap contributors"
ENV APP=${APP} \
    NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    NEXT_PUBLIC_WEBSITE_URL=${NEXT_PUBLIC_WEBSITE_URL} \
    NEXT_PUBLIC_MAP_TILE_URL=${NEXT_PUBLIC_MAP_TILE_URL} \
    NEXT_PUBLIC_MAP_ATTRIBUTION=${NEXT_PUBLIC_MAP_ATTRIBUTION}
COPY . .
RUN test -n "$APP" || (echo "Build with --build-arg APP=web|app|admin" && exit 1)
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@fitpack/${APP}..."
RUN pnpm --filter "@fitpack/${APP}^..." --if-present run build \
 && pnpm --filter "@fitpack/${APP}" run build
WORKDIR /repo/apps/${APP}
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["sh", "-c", "exec node_modules/.bin/next start --hostname 0.0.0.0 --port ${PORT}"]
