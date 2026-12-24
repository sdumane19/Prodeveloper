# PROMPTX AI production security checklist

This checklist is for an owner and a qualified deployment operator. Do not expose the API or database directly to the public internet.

## Network boundary

- Publish only the web container through a public reverse proxy that terminates HTTPS.
- Keep the web container bound to loopback as configured in `compose.production.yaml`.
- Keep PostgreSQL on the private `data` network. Do not publish port 5432.
- Keep the API reachable only from the web proxy and trusted internal services.
- Configure the public TLS proxy to redirect HTTP to HTTPS and set/overwrite `X-Forwarded-Proto: https`. The proxy must not pass a client-supplied forwarded-proto value through unchanged.
- Enable HSTS at that public TLS proxy only after HTTPS is working for the entire domain. The internal Nginx container is HTTP-only and intentionally does not emit HSTS.
- Set `PROMPTX_ALLOWED_ORIGINS` to exact HTTPS origins only. Do not use `*`.

## Secrets and accounts

- Copy `.env.production.example` to `.env.production`; replace every placeholder with unique values.
- Use a long, randomly generated URL-safe database password. The compose connection string uses that value, so avoid characters that require URL encoding.
- Keep `AI_API_KEY` server-side. Never put provider keys in Vite variables, frontend source, mobile app bundles, GitHub commits, screenshots, or logs.
- Restrict access to the deployment host and environment file. Set the environment file permissions to owner-read/write only.
- Use a different database password and AI key for every environment. Rotate credentials immediately if they are exposed.
- Require strong, unique passwords for user accounts and enable any available provider-side account protections.
- Mobile bearer tokens are credentials: store them only through the native secure-storage integration; never log or place them in browser local storage.

## Request and browser protections

The bundled Nginx configuration applies baseline response headers, a 2 MB request-body ceiling, and per-IP API request/connection limits. These are defense-in-depth controls, not a substitute for application-level authentication, authorization, validation, and abuse monitoring.

- Review rate-limit thresholds against real usage before launch. Nginx limits are per source IP and can affect users behind shared networks.
- Keep build execution disabled in production until an isolated build-worker service has been separately threat-modelled and tested.
- Do not expose Docker socket, database ports, internal service ports, debug endpoints, or source maps publicly.
- Configure monitoring and alerting for repeated authentication failures, unexpected 4xx/5xx spikes, database exhaustion, and provider errors.
- Use a trusted upstream proxy that overwrites forwarded headers; do not trust arbitrary client-supplied forwarding headers.

## Backups and recovery

- Take encrypted, access-controlled PostgreSQL backups on a schedule appropriate to the data-loss tolerance.
- Store backups outside the application host and test restoring one before launch.
- Define retention and deletion procedures for user projects and account data.
- Record the currently deployed image tag and keep a tested rollback image available.

## Release gate

Before inviting real users, the owner/operator must verify:

- [ ] HTTPS works and HTTP redirects to HTTPS.
- [ ] Only intended public ports are reachable from outside the host.
- [ ] Database is not publicly reachable.
- [ ] Exact allowed origins are configured and unlisted origins are rejected.
- [ ] Secrets are absent from repository history, client bundles, and logs.
- [ ] Registration, login, logout, project access control, and account deletion are tested.
- [ ] Rate limits do not block normal usage and do slow repeated abusive requests.
- [ ] Backup restore has been tested.
- [ ] Privacy notice, terms, support contact, and data-retention policy are ready.
- [ ] Monitoring and an incident-response contact are in place.

## Cost and deployment ownership

A public deployment, database, domain, AI provider, backups, and traffic can create ongoing charges. Review prices and usage limits before enabling them. A parent/guardian or other authorized account owner should approve and manage any paid hosting or provider account. Do not create paid resources until the owner has reviewed the expected costs.

## Current limitations

This checklist does not mean PROMPTX AI is already deployed or independently security-certified. The bundled proxy controls are basic protections. A production operator still needs to configure the public TLS proxy, verify the live host firewall, test restore procedures, and perform an application security review.
