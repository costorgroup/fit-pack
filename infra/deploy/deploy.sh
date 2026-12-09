#!/usr/bin/env bash
# Build and (re)start FitPack on this server. Run from infra/deploy after updating the code.
# The API applies database migrations before it starts; sites restart one by one.
set -euo pipefail
cd "$(dirname "$0")"

[ -f .env ] || { echo "Missing infra/deploy/.env (copy .env.example and fill it in)."; exit 1; }
if grep -Eq "=['\"]?<" .env; then
  echo "infra/deploy/.env still has <placeholders>:"; grep -En "=['\"]?<" .env; exit 1
fi

export DOCKER_BUILDKIT=1
# One image at a time: a small server runs out of memory building three Next.js apps at once.
export COMPOSE_PARALLEL_LIMIT=1

echo "→ Building images (first time ~10–15 min)…"
docker compose build

echo "→ Starting database, cache and API (migrations run first)…"
docker compose up -d postgres redis api
docker compose up -d --wait api

echo "→ Starting websites and HTTPS…"
docker compose up -d web app admin caddy

docker image prune -f >/dev/null
docker compose ps
echo "✓ Done. API health: https://$(grep '^API_HOST=' .env | cut -d= -f2)/v1/health"
