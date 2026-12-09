#!/usr/bin/env bash
# From your computer: copy the code to the server and deploy it there.
#   infra/deploy/push.sh root@<server-ip>
# Uses rsync over SSH; the server keeps its own infra/deploy/.env and data.
set -euo pipefail
TARGET="${1:?usage: infra/deploy/push.sh user@server}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DIR="${FITPACK_DIR:-/opt/fitpack}"

rsync -az --delete \
  --exclude node_modules --exclude '.next' --exclude dist --exclude '.turbo' \
  --exclude '.expo' --exclude '.git' --exclude '.local' \
  --exclude '/.env' --exclude 'infra/deploy/.env' --exclude 'infra/deploy/backups' \
  --exclude 'e2e/test-results' --exclude 'apps/api/src/generated' \
  "$ROOT/" "$TARGET:$DIR/"

ssh "$TARGET" "cd $DIR/infra/deploy && ./deploy.sh"
