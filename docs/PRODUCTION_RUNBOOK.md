# PROMPTX AI production deployment runbook

This runbook prepares the existing Docker Compose deployment. It does not provision a domain, TLS certificate, cloud VM, managed database, or external backup destination.

## 1. Prepare a production host

Use a maintained Linux host with Docker Engine and the Docker Compose plugin. Put a TLS-terminating reverse proxy or load balancer in front of the PROMPTX web service. The Compose web port binds to loopback only; do not expose the plain HTTP port directly to the public internet.

Use a dedicated host and a least-privilege operational account. Restrict inbound network access to the required HTTPS endpoint and administrative access.

## 2. Create the environment file

From the repository root:

```bash
cp .env.production.example .env.production
chmod 600 .env.production
```

Set:
- `POSTGRES_PASSWORD`: at least 32 URL-safe letters and digits; do not use URL-reserved characters.
- `PROMPTX_ALLOWED_ORIGINS`: exact public frontend origin(s), comma-separated, such as `https://promptx.example`. Do not include paths or trailing slashes.
- `PROMPTX_IMAGE_TAG`: the immutable `sha-<7-to-40-hex-characters>` tag published by GitHub Actions for the commit you intend to deploy. Avoid `latest` for production rollouts.
- `PROMPTX_WEB_PORT`: an unused local port, default `8080`.
- `AI_API_KEY`: optional during initial infrastructure setup; without it, AI planning and generation are unavailable. Keep it server-side only.

Never commit `.env.production`, paste secrets into issue reports, or put server credentials in frontend variables.

## 3. Run the preflight

```bash
bash ops/preflight-production.sh
```

The preflight checks the environment file without sourcing or printing it, validates password format, exact HTTPS origins, pinned image tag and web port, warns if the AI key is missing or file permissions are broad, and validates the production Compose configuration. It does not start or modify containers.

Resolve every FAIL before deployment. Address WARN messages before inviting users.

## 4. Deploy the pinned release

```bash
docker compose --env-file .env.production -f compose.production.yaml pull
docker compose --env-file .env.production -f compose.production.yaml up -d
docker compose --env-file .env.production -f compose.production.yaml ps
```

Configure the external TLS proxy to forward HTTPS traffic to the loopback-bound web port. Preserve the original host and HTTPS scheme when proxying so secure cookies and origin checks work as intended.

Verify the public endpoint:

```bash
PROMPTX_ENV_FILE=.env.production \
PROMPTX_HEALTH_URL=https://promptx.example/api/health \
bash ops/check-production-health.sh
```

Confirm the health response reports database connectivity. Then test registration, login, session restoration, cloud project save/sync/delete, logout, and an AI plan/generation using non-production test accounts before opening registration.

## 5. Backups and recovery

Install `age` and configure an encryption recipient. Create encrypted database backups using:

```bash
AGE_RECIPIENT='age1your-public-recipient' \
bash ops/backup-postgres.sh
```

Copy the encrypted backup and checksum to separate off-host storage. Do not store the only backup on the same machine or volume as the database.

Periodically test a restore into a temporary database:

```bash
AGE_IDENTITY_FILE=/secure/location/age-identity.txt \
age -d -i "$AGE_IDENTITY_FILE" /path/to/backup.dump.age \
  | docker compose --env-file .env.production -f compose.production.yaml exec -T db \
      pg_restore -U promptx -d promptx_restore_test --no-owner --no-privileges
```

The repository's `ops/verify-postgres-backup.sh` automates checksum validation and a temporary-database restore test. Set `AGE_IDENTITY_FILE=/secure/location/age-identity.txt` when running it so the script can decrypt the backup; never copy the private identity into the repository or production env file.

## 6. Rollback

Keep the previous working `PROMPTX_IMAGE_TAG`. To roll back application containers, change the tag to the previous immutable SHA tag, rerun the preflight, then run `docker compose ... pull` and `up -d`. Do not automatically roll back PostgreSQL data or restore an older database dump unless a separately reviewed recovery plan requires it.

## Release limitations

- The Compose database is a single PostgreSQL container with a persistent local volume; it is not managed high availability.
- TLS termination, DNS, firewall rules, host patching, monitoring, alerting and off-host backup retention are operator responsibilities.
- In-memory rate limits and generation jobs assume a single API process; multi-replica deployment needs shared state and routing changes.
- The isolated Godot build runner is disabled in the production Compose configuration. Public project builds require a dedicated hardened worker host and separate review.
- A green CI workflow validates code and deployment configuration; it does not prove a live production environment is secure or available.
