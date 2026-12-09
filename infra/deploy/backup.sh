#!/usr/bin/env bash
# Daily database backup on the server (cron, see the guide). Keeps 14 days in ./backups.
# Copy them off the server too (e.g. a Hetzner Storage Box): a backup on the same disk is not
# a backup.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p backups
FILE="backups/fitpack-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose exec -T postgres pg_dump -U fitpack -d fitpack -Fc > "$FILE"
[ -s "$FILE" ] || { echo "Backup is empty: $FILE"; exit 1; }
find backups -name 'fitpack-*.dump' -mtime +14 -delete
echo "✓ $FILE ($(du -h "$FILE" | cut -f1))"
