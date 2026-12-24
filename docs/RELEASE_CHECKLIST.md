# PROMPTX AI release checklist

This checklist is the final human-controlled gate before inviting real users. A green GitHub workflow is necessary but is not proof that a live service is deployed or safe for production traffic.

## Automated release gate

1. Review the exact source commit and its changes.
2. Create a version tag such as `v0.1.0` only after the release candidate is approved.
3. Confirm the **PROMPTX Release Gate** workflow passes for that tag.
4. Confirm **Publish PROMPTX containers** completes and publishes both API and web images with the version tag and commit-SHA tag.
5. Use the commit-SHA image tag in the production environment file. Do not deploy `latest`.

The release gate runs server/database tests, the production frontend build, Chromium end-to-end tests, both container builds, production Compose validation, and operational shell syntax checks.

## Required live-host checks

Before public launch, an operator must:

- Provision a maintained Linux host and configure firewall, DNS and TLS termination.
- Set production-only secrets through the host's protected secret/environment mechanism. Never commit them.
- Follow [the production deployment runbook](PRODUCTION_RUNBOOK.md) and pass `ops/preflight-production.sh`.
- Deploy the exact SHA-pinned API and web images.
- Verify `/api/health` through the public HTTPS URL and confirm database connectivity.
- Test account registration, login, session restoration, logout, cloud project create/update/delete, GitHub connection/publish/pull/safe sync, and an AI plan/generation using test accounts.
- Confirm the AI provider key and GitHub OAuth settings are configured only when those integrations are intended to be available.
- Confirm encrypted backups are copied off-host and a restore test has passed.
- Review server logs, rate-limit behavior, allowed origins, cookie security, and the incident/rollback contact.
- Keep the isolated Godot build runner disabled until a separately hardened worker host has been reviewed.

## Launch decision

- [ ] Release Gate workflow passed for the exact tag.
- [ ] Both versioned container images published and inspected.
- [ ] Production host, DNS, TLS and firewall configured.
- [ ] Production secrets entered securely.
- [ ] Preflight passed on the production host.
- [ ] Public HTTPS health check passed.
- [ ] Critical user journeys tested against the live service.
- [ ] Off-host backup and restore test passed.
- [ ] Rollback image and operator are ready.

Do not announce a public launch until every required item above is complete. The repository maintainer controls the hosting account, domain, billing and production secrets; CI cannot complete those account-specific steps on their behalf.
