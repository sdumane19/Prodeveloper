# PROMPTX AI

**Imagine it. Prompt it. Build it.**

PROMPTX AI is a cross-platform AI app, website and game development workspace. This repository now includes the React workspace and a first server-side AI planning API.

## Current capabilities
- Responsive React + TypeScript workspace\n- Device-local project manager with reopen, rename, delete and version snapshots
- App, website, 2D game and 3D game project types
- AI project planning endpoint (server-side provider key)
- Structured plans with features, architecture, milestones and risks
- AI source generation with reviewable project files
- Automated Godot project QA: project configuration, main scene and scene-resource checks
- Opt-in isolated Godot 4 headless import/parse validation using Docker
- Basic request validation, body-size limits, rate limiting and provider timeouts
- Vite development proxy to the API

## Requirements
Node.js 20.19+ or 22.12+.

## Configure the AI provider
Copy `.env.example` to `.env` and set `AI_API_KEY`. The default endpoint is OpenAI-compatible Chat Completions. You may set `AI_BASE_URL` and `AI_MODEL` for a compatible provider.

**Important:** Keep `AI_API_KEY` on the server. Never place it in a `VITE_*` variable or commit your real `.env` file.

## Run locally
```bash
npm install
npm run dev
```
The Vite app runs at http://localhost:5173 and proxies `/api` requests to the planning API at http://localhost:8787.

Production frontend build:
```bash
npm run build
```

Run the API alone:
```bash
npm run start
```

## Project storage and version history\nThe workspace stores project plans, prompts and generated source files in browser local storage and supports project history, `.promptx.json` backup/import, account screens and a manual cloud-sync action. Cloud sync requires a configured PostgreSQL database and a deployed API. The ChatGPT GitHub connection used to develop this repository is not an authentication system for PROMPTX end users.\n\n## API
- `GET /api/health` — reports API status, AI/build configuration, and PostgreSQL connectivity when configured.
- `POST /api/plan` — accepts JSON: `{ "kind": "3D Game", "prompt": "..." }`; returns a structured project plan.
- `POST /api/generate` — returns reviewable project source files from a brief and approved plan.
- `POST /api/build` — runs static project checks and, when those pass, Godot headless import/parse validation in an isolated Docker container.

## Isolated Godot build runner
The build runner is opt-in. Install Docker on the machine running the API and configure `PROMPTX_GODOT_RUNNER_IMAGE` to a trusted image that contains the Godot 4 executable (`godot`). The image is not downloaded automatically. Then set `PROMPTX_BUILD_ENABLED=true` only after reviewing and hardening the host's Docker setup.

The runner currently supports Godot 2D/3D projects only. Each check uses a temporary folder and a separate container with networking disabled, a read-only container filesystem, CPU/memory/process limits, dropped Linux capabilities, and a 90-second timeout. The temporary project is deleted after the check. This is a development baseline, not a guarantee against every container escape; use a dedicated isolated worker host for public production workloads. Never mount the Docker socket into generated project containers.

## Automated QA, preview and export status
The QA report checks that `project.godot` exists, the configured `res://` main scene is included, scene resource references resolve, and at least one `.tscn` scene is present. If these checks pass and the trusted Docker runner is configured, Godot 4 runs headless editor import/parse validation. The API returns named checks, statuses, details, elapsed time and bounded engine output.

For App and Website projects, the workspace can display a static preview when generated files include `index.html`. The preview runs in a sandboxed iframe with scripts, network access, forms, embedded frames and external resource loading restricted by sandbox/CSP policy. Generated CSS files are inlined for display. This is intentionally not a full interactive runtime: JavaScript-dependent features and backend calls will not work in this preview.

Generated project files can be exported from the browser as a `.tar` source archive with a `PROMPTX-PROJECT.json` manifest. Extract the archive to continue development locally. This export contains source files only; it does not install dependencies, compile native applications, or publish to app stores. Native Godot game preview/export and one-click publishing remain future work.

## Architecture
- `src/` — React workspace
- `server/index.mjs` — planning, generation and build API routes
- `server/build-runner.mjs` — temporary-file and Docker isolation boundary
- AI provider secrets remain on the server

## Safety and execution boundary
The planning and generation services treat user briefs and generated files as untrusted. Generated project code is never executed inside the API process. The opt-in Godot runner checks projects in a separate resource-limited Docker container with networking disabled and a temporary workspace. This is an initial development safeguard, not a guarantee against every container escape; public production workloads need a dedicated isolated worker host and further hardening.

## Native app build preparation (Milestone 27)

Capacitor Android/iOS setup now includes platform-specific preflight scripts and mobile build/open commands. The preflight requires a generated native project, a production web build, manifest/icon assets, and a real HTTPS `VITE_API_BASE_URL` so packaged apps do not silently call their own WebView origin. Mobile layouts account for device safe areas and touch input. See [docs/CAPACITOR_SETUP.md](docs/CAPACITOR_SETUP.md). Native folders, signed binaries and device verification are still outstanding and require Android Studio/SDK or macOS/Xcode.

## Roadmap
1. Workspace and project planning API
2. Persistent accounts and project storage
3. Code generation with reviewable files
4. Isolated Godot validation runner (initial implementation)
5. Automated Godot project QA (initial implementation)
6. Sandboxed static web preview and source archive export (initial implementation)
7. Device-local project manager and version snapshots (initial implementation)\n8. Secure account storage and user-authorized GitHub sync\n9. Native game preview, export pipelines, QA repair and publishing

PROMPTX AI is a developing product foundation. It does not yet generate full applications or commercial-scale games automatically.


### Multi-stage AI generation

Project generation now runs as an ordered pipeline: the AI first proposes a small file manifest, PROMPTX validates its paths and required entry points, and then generates each dependency-aware stage in sequence. Later stages receive the earlier generated source as context. Each stage must return exactly its assigned files; unexpected, missing, duplicate or unsafe paths are rejected. The final combined source is run through the existing project-level structural validator. The generation report shows each completed stage, its goal and file count. Generation remains bounded to 2–3 stages, 4–8 files, 16 KB per file and 60 KB total. This is sequential generation, not a guarantee of feature completeness; build/preview QA and human review remain necessary.

### AI generation quality gates

The generation prompt now asks for a connected implementation rather than disconnected placeholder files. It emphasizes core user journeys, state/data flow, accessible responsive UI, meaningful states, consistent references and explicit integration boundaries. Godot projects must include a project configuration, a scene and a GDScript file; App and Website projects must include a semantic HTML entry point and local CSS. The API rejects missing required entry points and returns a generation report showing file count, character count and recommended quality checks. These checks are structural only: they do not prove that every feature works. Use the isolated Godot QA or browser preview and review the source before release.

### AI source generation

```http
POST /api/generate
Content-Type: application/json

{
  "kind": "3D Game",
  "prompt": "Build a small 3D football prototype...",
  "plan": { "projectName": "Example", "summary": "...", "features": [], "milestones": [] }
}
```

The endpoint returns a bounded set of reviewable source files (`path`, `language`, `purpose`, and `content`). It validates relative paths, rejects hidden/secret locations, limits the response to 8 files and 60 KB total, and never executes generated code. The workspace displays the returned files for review. A separate isolated build worker and validation pipeline are available as initial foundations; native game export and publishing remain future milestones.


## Account and cloud-storage API foundation

The server includes an opt-in PostgreSQL account store. Set `DATABASE_URL` to a PostgreSQL database before starting the API; the service creates its required tables on startup. Set `PROMPTX_ALLOWED_ORIGINS` to the exact browser origin(s) allowed to make account-changing requests (comma-separated). For a local Vite workspace, use `http://localhost:5173`. If your database requires verified TLS, set `PROMPTX_DB_SSL=true` and configure the database certificate chain on the host.

Available endpoints:
- `POST /api/auth/register` — create an account with an email and a password of at least 12 characters.
- `POST /api/auth/login` — sign in.
- `POST /api/auth/logout` — revoke the current session.
- `GET /api/auth/me` — read the current signed-in user.
- `GET /api/projects` — list the signed-in user's cloud projects.
- `POST /api/projects` — save a cloud project.
- `PUT /api/projects/:id` and `DELETE /api/projects/:id` — update or delete an owned cloud project.

Passwords are stored using Node's scrypt password hashing with unique salts. Session tokens are random, stored as SHA-256 hashes, and sent only in HttpOnly, SameSite=Strict cookies (Secure in production). Account-changing routes verify the request Origin. Project reads and writes are scoped to the authenticated user in SQL. The health endpoint reports whether database configuration is present.

The browser UI includes sign-up/sign-in screens and a manual cloud-sync action. Cloud storage remains unavailable until an operator provisions PostgreSQL, configures the environment variables, and deploys the updated server. Use HTTPS in production, keep database credentials server-side, and configure a least-privilege database user. The API health endpoint now checks actual database connectivity and returns HTTP 503 when a configured database is unreachable. The server also closes its database pool during SIGTERM/SIGINT shutdown.


## Workspace account interface and cloud sync

The workspace includes a sign-in/create-account dialog, restores an existing session on load, and provides a manual **Sync cloud** action in My Projects. After successful sign-in, local projects are uploaded to the signed-in account and cloud projects not already present locally are merged into the workspace. Each synced local project stores its cloud record ID so later syncs update the existing record. If a saved cloud ID is not present for the current account, the client creates a new record owned by that account.

Cloud sync is intentionally manual; editing or deleting a local project does not silently change the cloud copy. A local delete does not delete the cloud record. Use the cloud API with an authenticated session for cloud-side deletion when that UI is added.

The interface requires the PostgreSQL account API described above to be deployed and configured. Until `DATABASE_URL` and `PROMPTX_ALLOWED_ORIGINS` are configured on the server, account requests will report that cloud storage is unavailable. This repository does not include a hosted database or production deployment credentials.


## Account security checks

The API uses separate in-memory request limits: authentication endpoints are limited to 10 requests per 15 minutes per source address, while ordinary API routes allow up to 240 requests per minute to avoid blocking normal project synchronization. These in-memory limits are a baseline for a single API process; multi-instance production deployments should use a shared rate-limit store and a trusted reverse-proxy configuration.

The account helper tests run with `npm test` and cover session cookie flags, production Secure cookies, malformed cookie handling, and exact-origin validation. GitHub Actions runs these tests alongside JavaScript syntax checks and the frontend production build. Database-backed integration tests and production deployment checks are still outstanding.


## Deployment readiness checks

The `GET /api/health` endpoint now verifies PostgreSQL connectivity when a database is configured. It returns HTTP 503 if the database is configured but unreachable, and reports `accountStorageConnected` separately from `accountStorageConfigured`. The API closes its PostgreSQL pool on SIGTERM and SIGINT to support orderly container shutdown.

Before enabling public account registration:
1. Provision a managed PostgreSQL database and create a least-privilege application user.
2. Set `DATABASE_URL`, `PROMPTX_DB_SSL=true` when the provider requires verified TLS, and `PROMPTX_ALLOWED_ORIGINS` to the exact deployed frontend origin.
3. Deploy the API behind HTTPS and verify `GET /api/health` reports `accountStorageConnected: true`.
4. Test registration, login, session restoration, project sync, account switching and logout using test accounts.
5. Configure backups, database monitoring, shared rate limiting for multi-instance deployments, and an account recovery process before inviting real users.

The current CI suite validates source syntax, account helper tests and the frontend build. It does not provision PostgreSQL or prove a production deployment. Do not store real user data until the deployment and database integration tests have been completed.


## Local PostgreSQL and API deployment with Docker Compose

A repeatable local database/API stack is included for development and deployment preparation.

1. Install Docker Engine/Desktop with the Compose plugin.
2. Copy `.env.compose.example` to `.env`.
3. Replace `POSTGRES_PASSWORD` with a long, unique, alphanumeric password (at least 32 random characters is recommended). Avoid URL-reserved characters because the password is included in the PostgreSQL connection URI.
4. Optionally add `AI_API_KEY` to `.env` to enable planning and generation endpoints. Keep this file private and never commit it.
5. Start the services with `docker compose up --build -d`.
6. Check service state with `docker compose ps` and API readiness with `curl http://localhost:8787/api/health`.
7. Stop with `docker compose down`. The named PostgreSQL volume remains. To permanently erase the local database, `docker compose down -v` removes that volume and its data.

The Compose stack starts PostgreSQL 17 with a persistent named volume, waits for its health check before starting the API, and builds the API from the repository Dockerfile. The API container runs as the unprivileged `node` user. Only the database connection string and explicitly required AI/runtime settings are passed to the API container; the separate `POSTGRES_PASSWORD` variable is not passed through.

This Compose setup is for local development and deployment rehearsal. It does not publish the service to the internet, configure a domain or TLS, create managed backups, or provide production-grade secret management. For a public service, use a managed PostgreSQL provider or hardened database host, HTTPS reverse proxy, protected secret store, automated backups and monitoring. Do not expose the database port publicly.

CI now builds the API Docker image after the syntax checks, security tests and frontend production build. A successful image build verifies packaging only; it does not prove a live database connection or a public deployment.


## Publish the API container to GitHub Container Registry

The `.github/workflows/publish-container.yml` workflow builds and publishes the API image to GitHub Container Registry (GHCR) whenever relevant API/container files change on `main`. It also supports a manual run from the GitHub Actions tab. The workflow uses the repository-provided `GITHUB_TOKEN` with read-only repository and package-write permissions; no personal access token is required.

Published image naming:
- Latest: `ghcr.io/sdumane19/prodeveloper:latest`
- Commit-specific: `ghcr.io/sdumane19/prodeveloper:sha-<commit>`

After the first successful publish, inspect the package under the repository owner's GitHub Packages. Check its visibility and access settings before connecting an external host. Keep it private unless public distribution is intended.

GHCR stores the built container image; it does not run the API. PROMPTX still needs an application host to run this image and a persistent PostgreSQL service. Configure database credentials, AI provider keys, allowed frontend origins and HTTPS on the hosting platform, never in the image or repository. The current image contains the API server, not the Vite frontend.


## Full-stack web container

PROMPTX now has a separate production frontend image:
- `Dockerfile.web` builds the React/Vite frontend and serves the static output with Nginx.
- `nginx.promptx.conf` serves the frontend and reverse-proxies same-origin `/api/` requests to the internal API service.
- `compose.yaml` includes the `web` service on port `8080`, alongside the API and PostgreSQL services.
- The publishing workflow publishes the API image as `ghcr.io/sdumane19/prodeveloper` and the frontend image as `ghcr.io/sdumane19/prodeveloper-web`, each with `latest` and commit-specific tags.

For local deployment on a computer with Docker Compose, configure the values in `.env.compose.example` and run `docker compose up --build -d`. Open the frontend at `http://localhost:8080`. The database remains on the internal Compose network and uses a persistent named volume. Do not expose PostgreSQL publicly. This setup is a deployment package; it is not a hosted public service until deployed to an always-on host with persistent storage, HTTPS and production secrets.


## Production Compose deployment (single server)

The repository includes `compose.production.yaml` for a single Linux host with Docker Compose. It runs the published API and web images with PostgreSQL on a private internal network. PostgreSQL has a persistent named volume and is not published to the host. The web container binds only to `127.0.0.1:8080`, so place a host-level HTTPS reverse proxy (for example, Caddy or Nginx) in front of it.

1. Provision a Linux server with Docker Engine and the Docker Compose plugin. Configure firewall rules to allow SSH and HTTPS only; do not expose ports 5432 or 8787.
2. Clone this repository on the server and copy `.env.production.example` to `.env.production`. Set a unique, long URL-safe database password and the exact public HTTPS origin. Keep this file private.
3. Choose a published immutable image tag from GitHub Container Registry (for example, `sha-1610b46`) and set `PROMPTX_IMAGE_TAG` to that tag. The GHCR packages must be public or the server must authenticate to GHCR.
4. Start the stack with `docker compose --env-file .env.production -f compose.production.yaml up -d`.
5. Configure the host HTTPS reverse proxy to forward to `http://127.0.0.1:8080`, preserving the original host and HTTPS scheme. Set the allowed origin to the exact public origin, such as `https://promptx.example`.
6. Verify `https://your-domain.example/api/health` reports database connectivity and account storage connected. Test account registration, sign-in, project sync, container restarts, and a database backup/restore before inviting users.

The Compose database volume persists across container recreation but is not a backup. Schedule encrypted off-host PostgreSQL backups and test restores. Store `.env.production` securely, rotate credentials if exposed, and never commit real secrets. For higher availability, use managed PostgreSQL with verified TLS and a dedicated production secrets manager. This template is a deployment recipe, not a hosted service; no cloud server or domain has been provisioned by this repository.


## PostgreSQL backups and production health checks

The production operations helpers live in `ops/`:

- `backup-postgres.sh` streams a custom-format PostgreSQL dump directly into `age` encryption. It does not write an unencrypted dump to disk. Set `AGE_RECIPIENT` to the public age recipient, and keep the matching private identity key offline and protected.
- `verify-postgres-backup.sh` checks the optional SHA-256 checksum, decrypts the archive as a stream, restores it into a temporary database, checks the restored table catalog, and drops that temporary database. It does not overwrite the production database. The operator must have the age identity available to the `age` command.
- `check-production-health.sh` checks the operator-supplied public HTTPS health URL and displays Compose service status.

Example setup on the production host:

```bash
# Install age using the operating system's trusted package manager.
age-keygen -o "$HOME/promptx-backup-identity.txt"
chmod 600 "$HOME/promptx-backup-identity.txt"
age-keygen -y "$HOME/promptx-backup-identity.txt"  # copy this public recipient into AGE_RECIPIENT

export AGE_RECIPIENT="age1..."
bash ops/backup-postgres.sh
bash ops/verify-postgres-backup.sh backups/promptx-postgres-YYYYMMDDTHHMMSSZ.dump.age
PROMPTX_HEALTH_URL="https://your-domain.example/api/health" bash ops/check-production-health.sh
```

Schedule backups daily and health checks every few minutes using the host's scheduler (cron or systemd timers). Copy encrypted backup files and their checksum files to separate off-host storage; a local backup directory alone does not protect against host or disk loss. Keep the age private identity separate from the server and backup destination. Restrict backup-directory permissions and test recovery regularly. These scripts are operator-run helpers; this repository does not configure a cloud backup destination, scheduler, alert service, or production host automatically.

The restore verification intentionally restores into a temporary database and removes it after the test. It is a recovery test, not a command to overwrite production data.


## System status dashboard

The workspace includes a read-only **System status** view. It calls the existing `GET /api/health` endpoint on demand and displays API readiness, PostgreSQL account-storage configuration/connectivity, AI provider key presence, and the isolated Godot build-runner feature flag. It does not expose secret values, perform administrative actions, restart services, or provide CPU/memory/disk metrics. A successful health response confirms only the checks implemented by the API; it is not a substitute for host monitoring, uptime alerting, or production observability.


## Interactive web preview (restricted browser runtime)

The workspace can run generated local HTML/CSS/JavaScript inside an opaque-origin iframe sandbox with scripts enabled but without same-origin access, network connections, external scripts, forms, embedded frames, or top-level navigation. Local classic JavaScript files referenced by script tags are inlined for the preview; module scripts and remote scripts are omitted. Runtime errors and unhandled promise rejections are reported in a small preview console, and users can refresh the frame to reset the preview. This is a development convenience, not a hardened multi-tenant execution service: do not treat browser sandboxing as a substitute for server-side isolation, and do not place secrets or sensitive data in generated preview projects. Some applications that require APIs, module bundlers, backend services, external assets or package installation will not work in this preview.


## Project source editor

Generated projects include an in-workspace source editor with a file explorer, editable source text, a bounded 50-step undo history, and explicit save. Saving edits updates the active local project and records a version-history snapshot when the project is already saved. Changes to generated HTML/CSS/JavaScript feed the restricted browser preview; edits to Godot files can be sent through the isolated build checks. This first editor is a lightweight text editor: syntax highlighting, language services, multi-file search, collaborative editing and cloud autosave are not included yet. Use project backup/export to keep an independent copy of important work.


## AI-assisted source repair

When a Godot QA run fails or the restricted web preview reports runtime errors, users can request an AI repair proposal. The server sends the project brief, approved plan, source files and bounded error context to the configured AI provider. The repair response is validated so it can replace only existing project files; it cannot add, rename or delete files. The workspace displays proposed file contents for review and applies them only after the user chooses **Apply reviewed changes**. Applying a repair clears the previous QA result so the project must be checked again. Repair is an AI suggestion, not a guarantee of correctness; keep backups and review changes before applying. The API key remains server-side.


## GitHub OAuth integration (public repository access)

PROMPTX includes a server-side GitHub OAuth foundation for signed-in users. Configure a GitHub OAuth App with the callback URL set to `https://YOUR_DOMAIN/api/integrations/github/callback`, then set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_OAUTH_REDIRECT_URI`, and a stable 32-byte hexadecimal `GITHUB_TOKEN_ENCRYPTION_KEY` in the API host's secret manager. Generate the encryption key with `openssl rand -hex 32`. Never put these values in frontend environment variables or commit real secrets. If the encryption key is lost or rotated without re-encrypting stored tokens, existing connections cannot be used.

The OAuth flow uses a random, single-use state value stored against the signed-in PROMPTX user with a 10-minute expiry. Access tokens are encrypted at rest using AES-256-GCM and are never returned to the browser. The initial permission is `public_repo`; the repository browser lists public repositories only. Endpoints are:
- `POST /api/integrations/github/connect` — create a short-lived OAuth authorization URL.
- `GET /api/integrations/github/callback` — verify and consume OAuth state, exchange the code and save the encrypted connection.
- `GET /api/integrations/github/status` — read the connected GitHub username.
- `GET /api/integrations/github/repositories` — list up to 50 recently updated public repositories.
- `POST /api/integrations/github/disconnect` — remove the stored connection.

The workspace can create public repositories, browse recently updated public repositories, publish the active project's source, and pull supported text/source files from a public repository owned by the connected GitHub account. Initial publish uses one GitHub Contents API commit per file and may partially publish if a later file fails. Pull imports up to 8 files (60 KB total) and replaces the active project's generated file list; save a backup first. A pull records a local baseline. **Preview sync** compares local and remote edits against that baseline. **Apply safe sync** pushes local-only changes as a single Git data commit, then refreshes the workspace from GitHub. The server verifies the branch head has not changed since preview; stale previews are rejected and must be refreshed. Conflicting edits and deletions are blocked for manual resolution. Sync is limited to 8 changed files / 60 KB, public repositories owned by the connected account, and supported text/source files. This is not yet a general-purpose Git merge engine. The API requires PostgreSQL and HTTPS in production. Test with a dedicated GitHub OAuth App and test account before enabling it for users.

### GitHub sync preview

Pulling a repository stores a per-project baseline containing imported file contents and Git blob SHAs. **Preview sync** reports local-only edits, GitHub-only edits, new files, and conflicts. When there are no conflicts, **Apply safe sync** pushes local-only edits in one commit and pulls the resulting remote state, including remote-only additions/edits. A first pull is required. If the branch changes after preview, the server rejects the write and asks for a fresh preview. Deletions and divergent edits are intentionally blocked rather than guessed or overwritten.


## Focused AI file regeneration

The source editor can request a replacement for one selected file without rebuilding the whole project. The request includes the approved brief and plan plus the other project files as compatibility context. The API validates the project and target path, asks the configured model for exactly one replacement, checks that the path is unchanged and the file remains within size and project validation limits, then returns a reviewable replacement. The workspace updates only that file, records a local project version when the project is saved, and clears stale QA/preview errors. Save or undo unsaved editor changes before requesting regeneration. This is a focused AI proposal, not a guarantee of correctness; review the file and rerun QA.


## Live multi-stage generation progress

The code-generation API starts a short-lived background job and returns a random job ID. The workspace polls a read-only job-status endpoint and displays progress for manifest planning, each sequential generation stage, and final validation. Job status and completed source are held in API-process memory for up to 30 minutes after the last update; a server restart or routing a poll to another API replica can lose the job. This first version therefore expects a single API process or sticky routing and is not a durable distributed queue. The API caps concurrent in-memory generation jobs and does not expose provider tokens or intermediate source files. Progress updates occur at stage boundaries, not token-by-token.


### Milestone 15 — Static web project QA

The `POST /api/qa` endpoint checks App and Website projects without executing their code. It validates bounded, safe relative file paths and reports HTML entry point, page title, responsive viewport metadata, semantic landmarks, local stylesheet presence, local asset references, classic JavaScript syntax (parse-only), and balanced CSS blocks. Reports include passed, failed and warning checks plus a concise summary. Recommendations such as missing accessibility-oriented document structure are warnings; missing entry points, unresolved local assets, JavaScript parse errors and malformed CSS block structure are failures.

This is static validation, not a full browser compatibility or end-to-end test. JavaScript is parsed but never executed by the QA endpoint. External services, browser-specific behavior, module bundlers, backend routes and visual design still require manual preview and testing. Godot projects continue to use the separate isolated Godot build runner.


### Milestone 16 — Sandboxed browser interaction audit

The interactive preview includes a browser-side audit command. It inspects the rendered page for accessible names on buttons, usable link destinations and in-page targets, labels on input/select/textarea controls, and basic form-container structure. It reports control counts and pass/warning/fail results in the workspace. The preview continues to block network requests, form submission, top-level navigation and embedded frames.

The audit runs inside the preview iframe and sends only a bounded summary to the parent workspace. It does not click controls, submit forms, validate business logic, call backend APIs or prove that every button action works. Treat it as a browser DOM smoke audit, not full end-to-end testing. The previous static source QA remains available separately.


### Milestone 17 — Automated browser end-to-end tests

The CI pipeline now installs a real Chromium browser and runs Playwright tests against the live Vite workspace. The initial browser suite verifies the workspace shell and title, navigation between the build and projects views, the empty-project state, the account dialog, and the system-status page using a controlled mocked health response. These tests exercise real browser rendering and user interactions, but they do not test external AI-provider calls, GitHub OAuth, production credentials, database provisioning or native mobile/game exports. Expand the suite as new user journeys are added.


### Milestone 18 — Cloud project deletion safety

Deleting a project that has a cloud ID now requires an active PROMPTX account session and removes the server-side copy before removing the local copy. If the user is signed out, the app keeps the local project and opens the account flow; if the cloud delete fails, it preserves the local project and reports the error. A missing remote record is treated as already deleted. Browser end-to-end coverage verifies that the remote DELETE request succeeds before the project disappears from the workspace.


### Milestone 19 — Production deployment preflight and runbook

Production setup now has a preflight command at `ops/preflight-production.sh`. It checks the production environment file without sourcing it or printing secrets, requires a long URL-safe database password, exact HTTPS browser origins, an immutable GitHub Actions commit image tag, a valid web port, and a valid production Compose configuration. It warns when the server-side AI key is absent or the environment file permissions are broad. The preflight never starts or changes containers.

The production environment example now uses a placeholder for a pinned `sha-<commit>` image tag rather than defaulting to `latest`. CI syntax-checks the new preflight script. See [the production deployment runbook](docs/PRODUCTION_RUNBOOK.md) for host/TLS assumptions, setup, deploy, health verification, encrypted backup, restore testing and rollback steps.

This milestone improves repeatability but does not deploy a live hosted service or provision DNS, TLS, cloud infrastructure, monitoring or managed database availability. A real production launch still requires an operator-controlled host and secrets.


### Milestone 20 — Live API HTTP smoke tests

The Node test suite now starts the actual API server as a child process with production-like configuration and no AI/database secrets. It checks the health response and cache/security headers, rejects unsupported content types and malformed JSON, rejects web QA requests for unsupported project types, confirms the isolated build route stays disabled when not explicitly enabled, and verifies unknown routes return a structured 404. The test shuts down the child server after the checks. CI also syntax-checks this test file.

These smoke tests exercise the HTTP server and route handling, unlike frontend-only tests that mock API responses. They do not replace a live deployment test with real OAuth credentials, a real AI provider, external TLS, mobile devices or the optional Godot worker.


### Milestone 21 — Final release gate and launch checklist

The repository now has a tagged **PROMPTX Release Gate** workflow. It reruns server/database tests, the production frontend build, Chromium browser tests, both production container builds, production Compose validation and operational script checks for a release candidate. The container publishing workflow also runs for version tags and publishes version-tagged plus commit-SHA-tagged API and frontend images.

See [the final release checklist](docs/RELEASE_CHECKLIST.md) for the human-controlled live-host requirements and [the production runbook](docs/PRODUCTION_RUNBOOK.md) for deployment, health checks, backups and rollback.

This is release automation and launch preparation, not a claim of a live public deployment. A production host, DNS/TLS, production secrets, a real AI provider, and live user-journey/restore checks still need to be configured and verified by the account owner.


### Milestone 22 — Installable mobile web foundation (PWA)

The frontend now includes a web-app manifest, PROMPTX SVG icon, mobile web-app metadata and a production-only service-worker registration. The service worker caches the application shell and fingerprinted frontend assets, and provides an offline navigation fallback. It deliberately does not intercept or cache API traffic, account responses, project data, generated code or credentials. Offline mode is therefore limited to loading the shell; server-backed features still require a connection. See `docs/MOBILE_APP_FOUNDATION.md` for the install and verification checklist.

This milestone is a PWA foundation, not native Android/iOS packaging. Capacitor wrappers, platform-ready raster icon sets, native signing, device testing and store release configuration remain future work.


### Milestone 25 — Native authentication API foundation\n\n- Added dedicated mobile registration, login, session-check and logout endpoints.\n- Mobile bearer sessions are stored as SHA-256 hashes in a separate PostgreSQL table and expire after seven days.\n- Account/project/GitHub routes can authenticate with a valid mobile bearer token without weakening browser cookie sessions.\n- Added exact-origin CORS preflight handling using `PROMPTX_ALLOWED_ORIGINS`; wildcard origins are not supported.\n- Native secure token storage and token-aware client wiring remain required before mobile account access is production-ready.\n\n## Milestone 24 — Shared API client foundation\n\n- Centralized frontend API requests in `src/lib/api.ts`.\n- Added optional HTTPS-only `VITE_API_BASE_URL` routing for separately hosted API deployments (localhost HTTP allowed for development).\n- Kept same-origin browser cookie behavior and server security checks unchanged.\n- Native authentication, CORS/origin policy and secure credential storage remain explicit follow-up work; URL routing alone does not enable native sign-in.\n\n## Milestone 23 — Capacitor native-shell preparation

The repository now declares aligned Capacitor 8.7.x Core, Android and iOS packages, the local Capacitor CLI, a `capacitor.config.ts` targeting the Vite `dist` output, and scripts to add/sync/open native platform projects. The TypeScript Vite client declaration was also added to keep the PWA production build type-safe. See `docs/CAPACITOR_SETUP.md` for native project generation and required integration gates.

The Android and iOS project folders have not yet been generated or device-tested. Native API routing and authentication are not ready: the current workspace uses same-origin `/api` requests and browser session cookies, which need a dedicated mobile-safe API/auth design before packaged apps can sign in or sync. No app-store build or release is claimed.


## Milestone 26 — Native secure authentication

PROMPTX now includes a Capacitor 8-compatible secure-storage adapter for native Android/iOS sessions. Native sign-in and registration use the dedicated mobile auth endpoints, store bearer tokens through the native secure-storage plugin (Android Keystore-backed encryption and iOS Keychain), attach bearer authorization to API requests, and revoke/remove the session on sign-out. Browser authentication remains cookie-based and does not use the plugin's browser storage fallback. See [Capacitor setup](docs/CAPACITOR_SETUP.md) for installation, Android backup exclusions and required device verification. Native shells are not yet built or device-verified.


## M28 — Mobile workspace navigation

The responsive mobile workspace now uses a dedicated bottom navigation bar for Build, Projects, and System status. The desktop sidebar remains the desktop navigation. On small screens, the account action is available in the top bar, the navigation respects device safe-area insets, and the main workspace reserves space so the bottom bar does not cover content.

Validation: run `npm run build` and `npm run test:e2e`, then verify navigation, account access, project counts, keyboard behavior, and safe-area spacing on real Android and iPhone devices. This UI update does not itself generate native app binaries.


## M29 — End-to-end project workflow coverage

The Playwright browser suite now exercises a complete mocked user journey: submit a project brief, receive and render a structured plan, start source generation, poll the generation job to completion, inspect the generated source, reload the workspace, and confirm the project remains available in local storage. Additional browser checks verify that a planning-service error is shown without presenting a false successful plan, and that the mobile Build/Projects navigation switches views at a phone-sized viewport.

The tests use controlled API responses; they do not call a live AI provider, prove model output quality, validate production database persistence, or replace native Android/iOS device testing. Cloud account and project endpoints still require a configured PostgreSQL service and real signed-in test account for a production integration test.

## Production security

Before deployment, follow the [production security checklist](docs/PRODUCTION_SECURITY.md). The bundled Nginx proxy includes baseline security headers, API request/connection limits, and a request-body ceiling. Public HTTPS termination, trusted forwarded headers, secrets management, backups, monitoring, and paid-resource approval remain operator responsibilities.

## Android and iPhone device testing (Milestone 31)

The mobile build preflight now has automated tests for missing native projects, missing or unsafe API origins, unsupported platforms, and a valid HTTPS staging origin. See [the Android/iPhone device test matrix](docs/MOBILE_DEVICE_TESTING.md) for the physical-device test plan and release blockers. Native projects and signed binaries are still generated and tested on the relevant Android/macOS toolchains; CI does not claim real-device verification.
