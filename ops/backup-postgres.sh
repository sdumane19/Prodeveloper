#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${PROMPTX_ENV_FILE:-$ROOT_DIR/.env.production}"
COMPOSE_FILE="$ROOT_DIR/compose.production.yaml"
BACKUP_DIR="${PROMPTX_BACKUP_DIR:-$ROOT_DIR/backups}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing env file: $ENV_FILE" >&2
  exit 1
fi
if [[ -z "${AGE_RECIPIENT:-}" ]]; then
  echo "Set AGE_RECIPIENT to the public age recipient. Never use a private key here." >&2
  exit 1
fi
command -v age >/dev/null || { echo "Install age first." >&2; exit 1; }
command -v docker >/dev/null || { echo "Install Docker first." >&2; exit 1; }
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
output="$BACKUP_DIR/promptx-postgres-$stamp.dump.age"
tmp="$output.tmp"
trap 'rm -f "$tmp"' EXIT

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  pg_dump -U promptx -d promptx -Fc \
  | age -r "$AGE_RECIPIENT" -o "$tmp"

test -s "$tmp"
mv "$tmp" "$output"
chmod 600 "$output"
sha256sum "$output" > "$output.sha256"
chmod 600 "$output.sha256"
echo "Encrypted PostgreSQL backup created: $output"
echo "Copy this encrypted file and checksum to separate off-host storage."
