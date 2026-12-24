#!/usr/bin/env bash
# Production configuration preflight. Does not start containers or print secrets.
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${PROMPTX_ENV_FILE:-$ROOT_DIR/.env.production}"
COMPOSE_FILE="$ROOT_DIR/compose.production.yaml"

fail() { echo "FAIL: $*" >&2; exit 1; }
pass() { echo "PASS: $*"; }
warn() { echo "WARN: $*" >&2; }

[[ -f "$ENV_FILE" ]] || fail "Environment file not found: $ENV_FILE"
[[ -f "$COMPOSE_FILE" ]] || fail "Production Compose file not found: $COMPOSE_FILE"
command -v docker >/dev/null 2>&1 || fail "Docker is required."
docker compose version >/dev/null 2>&1 || fail "Docker Compose plugin is required."
pass "Docker and Compose are available."

# Parse simple KEY=value dotenv entries without sourcing or executing the file.
env_value() {
  local key="$1"
  awk -v key="$key" '
    /^[[:space:]]*#/ { next }
    {
      line=$0
      sub(/^[[:space:]]*/, "", line)
      if (index(line, "=") == 0) next
      name=substr(line, 1, index(line, "=")-1)
      if (name == key) {
        value=substr(line, index(line, "=")+1)
        sub(/^[[:space:]]*/, "", value)
        sub(/[[:space:]]*$/, "", value)
        if (value ~ /^".*"$/ || value ~ /^\x27.*\x27$/) value=substr(value, 2, length(value)-2)
        print value
        exit
      }
    }
  ' "$ENV_FILE"
}

password="$(env_value POSTGRES_PASSWORD)"
origin_list="$(env_value PROMPTX_ALLOWED_ORIGINS)"
image_tag="$(env_value PROMPTX_IMAGE_TAG)"
web_port="$(env_value PROMPTX_WEB_PORT)"
ai_key="$(env_value AI_API_KEY)"

[[ "$password" =~ ^[A-Za-z0-9]{32,}$ ]] || fail "POSTGRES_PASSWORD must be at least 32 URL-safe letters/digits."
pass "Database password meets the minimum format and length."

[[ -n "$origin_list" ]] || fail "PROMPTX_ALLOWED_ORIGINS is required."
IFS=',' read -r -a origins <<< "$origin_list"
(("${#origins[@]}" > 0)) || fail "At least one browser origin is required."
for origin in "${origins[@]}"; do
  origin="${origin//[[:space:]]/}"
  [[ "$origin" =~ ^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?$ ]] || fail "Each allowed origin must be an exact HTTPS origin without a path or trailing slash."
done
pass "Allowed browser origins use exact HTTPS origins."

[[ "$image_tag" =~ ^sha-[a-f0-9]{7,40}$ ]] || fail "PROMPTX_IMAGE_TAG must pin a published commit tag such as sha-1a2b3c4."
pass "Container image tag is pinned to a commit."

if [[ -z "$web_port" ]]; then web_port=8080; fi
[[ "$web_port" =~ ^[0-9]{1,5}$ ]] && ((web_port >= 1024 && web_port <= 65535)) || fail "PROMPTX_WEB_PORT must be between 1024 and 65535."
pass "Web port is valid."

if [[ -z "$ai_key" ]]; then
  warn "AI_API_KEY is empty; planning and generation will remain unavailable until configured."
else
  pass "Server-side AI key is configured (value hidden)."
fi

if command -v stat >/dev/null 2>&1; then
  mode="$(stat -c '%a' "$ENV_FILE" 2>/dev/null || true)"
  if [[ -n "$mode" ]] && (( (8#$mode & 077) != 0 )); then
    warn "Restrict $ENV_FILE permissions (recommended: chmod 600)."
  fi
fi

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" config --quiet || fail "Production Compose configuration is invalid."
pass "Production Compose configuration is valid."
echo "Preflight complete. No containers were started or changed."
