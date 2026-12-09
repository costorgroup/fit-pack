# FitPack NestJS API image (runs database migrations on start).
# Used by the single-server Compose setup (docs/ops-runbooks/staging-deploy.md) and by
# DigitalOcean App Platform (.do/app.yaml, docs/ops-runbooks/digitalocean-deploy.md).
# Build context: the repository root (see /.dockerignore). Plain Dockerfile syntax on purpose:
# App Platform cannot pick a build stage and does not document BuildKit-only features.

FROM node:24-bookworm-slim
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true
RUN corepack enable && corepack prepare pnpm@12.5.1 --activate \
 && apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /repo

COPY . .
RUN pnpm install --frozen-lockfile --filter "@fitpack/api..."
RUN pnpm --filter @fitpack/api exec prisma generate \
 && pnpm --filter "@fitpack/api^..." --if-present run build \
 && pnpm --filter @fitpack/api run build

WORKDIR /repo/apps/api
EXPOSE 4000
# Migrations are idempotent; the API starts only when they succeed.
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && exec node --enable-source-maps dist/main.js"]
