#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${PROMPTX_ENV_FILE:-$ROOT_DIR/.env.production}"
COMPOSE_FILE="$ROOT_DIR/compose.production.yaml"
if [[ ! -f "$ENV_FILE" ]]; then echo "Missing env file: $ENV_FILE" >&2; exit 1; fi
command -v curl >/dev/null || { echo "Install curl first." >&2; exit 1; }

# The public HTTPS URL should be supplied by the operator; no secrets are sent.
if [[ -z "${PROMPTX_HEALTH_URL:-}" ]]; then
  echo "Set PROMPTX_HEALTH_URL, e.g. https://promptx.example/api/health" >&2
  exit 2
fi
curl --fail --silent --show-error --max-time 10 "$PROMPTX_HEALTH_URL"
printf '\\n'
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps
