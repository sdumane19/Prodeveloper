#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${PROMPTX_ENV_FILE:-$ROOT_DIR/.env.production}"
COMPOSE_FILE="$ROOT_DIR/compose.production.yaml"
BACKUP_FILE="${1:-}"

if [[ -z "$BACKUP_FILE" || ! -f "$BACKUP_FILE" ]]; then
  echo "Usage: $0 /path/to/promptx-postgres-<timestamp>.dump.age" >&2
  exit 2
fi
if [[ ! -f "$ENV_FILE" ]]; then echo "Missing env file: $ENV_FILE" >&2; exit 1; fi
command -v age >/dev/null || { echo "Install age first." >&2; exit 1; }
command -v docker >/dev/null || { echo "Install Docker first." >&2; exit 1; }
if [[ -f "$BACKUP_FILE.sha256" ]]; then
  (cd "$(dirname "$BACKUP_FILE")" && sha256sum -c "$(basename "$BACKUP_FILE").sha256")
fi

test_db="promptx_restore_check_$(date -u +%s)"
cleanup() {
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
    dropdb -U promptx --if-exists "$test_db" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  createdb -U promptx -T template0 "$test_db"

age_args=()
if [[ -n "${AGE_IDENTITY_FILE:-}" ]]; then
  [[ -f "$AGE_IDENTITY_FILE" ]] || { echo "AGE_IDENTITY_FILE does not point to a readable identity file." >&2; exit 1; }
  age_args+=(-i "$AGE_IDENTITY_FILE")
fi

age -d "${age_args[@]}" "$BACKUP_FILE" | docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  pg_restore -U promptx -d "$test_db" --no-owner --no-privileges --exit-on-error

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -U promptx -d "$test_db" -v ON_ERROR_STOP=1 -c "SELECT count(*) AS restored_tables FROM pg_catalog.pg_tables WHERE schemaname='public';"

echo "Restore test passed. The production promptx database was not modified."
