# One FitPack Next.js app per image, chosen with the APP build argument (web | app | admin).
# Used by the single-server Compose setup (docs/ops-runbooks/staging-deploy.md) and by
# DigitalOcean App Platform (.do/app.yaml), which passes BUILD_TIME variables as build arguments.
# Build context: the repository root (see /.dockerignore). Plain Dockerfile syntax on purpose:
# App Platform cannot pick a build stage and does not document BuildKit-only features.

FROM node:24-bookworm-slim
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true \
    NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@12.5.1 --activate \
 && apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /repo

ARG APP
# Public values are compiled into the browser bundle, so they are build arguments.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_WEBSITE_URL
ARG NEXT_PUBLIC_MAP_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
ARG NEXT_PUBLIC_MAP_ATTRIBUTION="© OpenStreetMap contributors"
# The website's next.config reads it while building its response headers (noindex or not).
ARG SITE_INDEXABLE=false
# The website prerenders its pages at build time, so links to the customer app and its own
# canonical URL are baked into the HTML: they must be known while building, not only at run time.
ARG WEBSITE_PUBLIC_URL
ARG WEB_APP_PUBLIC_URL
ENV APP=${APP} \
    SITE_INDEXABLE=${SITE_INDEXABLE} \
    WEBSITE_PUBLIC_URL=${WEBSITE_PUBLIC_URL} \
    WEB_APP_PUBLIC_URL=${WEB_APP_PUBLIC_URL} \
    NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    NEXT_PUBLIC_WEBSITE_URL=${NEXT_PUBLIC_WEBSITE_URL} \
    NEXT_PUBLIC_MAP_TILE_URL=${NEXT_PUBLIC_MAP_TILE_URL} \
    NEXT_PUBLIC_MAP_ATTRIBUTION=${NEXT_PUBLIC_MAP_ATTRIBUTION}

COPY . .
RUN test -n "$APP" || (echo "Build with --build-arg APP=web|app|admin" && exit 1)
RUN pnpm install --frozen-lockfile --filter "@fitpack/${APP}..."
RUN pnpm --filter "@fitpack/${APP}^..." --if-present run build \
 && pnpm --filter "@fitpack/${APP}" run build

WORKDIR /repo/apps/${APP}
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["sh", "-c", "exec node_modules/.bin/next start --hostname 0.0.0.0 --port ${PORT}"]
