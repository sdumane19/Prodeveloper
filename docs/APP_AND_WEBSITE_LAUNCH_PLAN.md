# PROMPTX AI — App and Website Launch Plan

**Product promise:** Imagine it. Prompt it. Build it.

This plan treats PROMPTX AI as one cross-platform product with a website, installable mobile app experiences, and one shared backend. It does not create paid cloud resources or publish an app-store listing.

## 1. Current verified starting point

The repository `sdumane19/Prodeveloper` contains:
- A React 19 + TypeScript + Vite browser workspace.
- A Node.js API for AI planning, source generation, project QA, accounts and integrations.
- PostgreSQL-backed account/project storage support.
- Production API and frontend Dockerfiles, Compose files and deployment runbooks.
- GitHub Actions checks and a container publishing workflow.

The latest checked CI run and container publishing run both completed successfully. The API and frontend container images were built, published to GitHub Container Registry, and smoke-tested/inspected by the workflow.

**Important current limitation:** the repository currently builds a web frontend. It does not yet contain a Capacitor/native mobile wrapper, Android project, iOS project, or app-store release configuration. The web app is not automatically an Android/iPhone store app just because it is responsive.

## 2. Target product

### Website
- Public HTTPS website with responsive desktop, tablet and phone layouts.
- PROMPTX workspace, account access, project dashboard, generation, editor, preview and project export.
- One canonical production web origin, such as `https://app.example.com` (domain to be chosen by the owner).

### Mobile app
- Shared React interface and shared account/project backend.
- First deliver an installable Progressive Web App (PWA) where supported.
- Then package the same frontend with Capacitor for Android and iOS, adding native navigation/status-bar behavior, app icons, splash screens and secure platform configuration.
- Build and test Android packages on Android tooling; build and test iOS packages with Xcode on macOS.
- App-store submission is a separate, owner-controlled step and requires the relevant developer accounts and store review.

### Shared backend
- One API for web, Android and iOS.
- PostgreSQL for user accounts and cloud projects.
- AI provider credentials remain server-side.
- HTTPS, secure session cookies, origin/app request controls, rate limiting, monitoring and tested backups.
- Mobile API authentication must be reviewed before release; browser cookie assumptions must not be copied blindly into native clients.

## 3. Delivery stages

### Stage A — Finish the mobile-ready web experience
1. Audit all workspace screens at phone widths and fix overflow, touch targets, keyboard handling and navigation.
2. Add PWA manifest, app icons, theme colors and service-worker behavior with safe update handling.
3. Keep sensitive project/account data out of offline caches.
4. Add responsive and browser tests for key mobile journeys.
5. Verify sign-up/sign-in, project save/sync, generation, source editing, preview and export against a deployed test API.

**Exit condition:** the website works on desktop and mobile browsers, and the PWA can be installed and launched on supported devices.

### Stage B — Create Android and iOS app shells
1. Add Capacitor and initialize Android/iOS native projects.
2. Configure app identifier, display name, icons, splash screen and production API origin.
3. Implement reliable sign-in/session handling for native clients.
4. Add safe external-link handling, app lifecycle handling and offline/error states.
5. Test on a real Android phone and iPhone/simulator; fix device-specific issues.
6. Produce signed Android test builds and an iOS test build for owner review.

**Exit condition:** both native shells open the real PROMPTX workspace and complete core user journeys against the same backend.

### Stage C — Host the website and API
1. Resolve the DigitalOcean account's current warning/droplet-limit status with the account owner before provisioning anything.
2. Select a hosting plan only after reviewing recurring costs and having the account owner approve them.
3. Deploy the frontend and API containers; provision PostgreSQL with private networking and backups.
4. Configure the AI provider key, database URL, allowed origins, GitHub OAuth settings and encryption keys as server-side secrets.
5. Configure a domain, DNS and HTTPS.
6. Run production preflight, health checks, real account/project journeys, backup and restore verification, and rollback rehearsal.

**Exit condition:** a public HTTPS website and API are live, monitored, backed up and verified. No public launch before the checklist passes.

### Stage D — Store release
1. Complete privacy disclosures, support contact, screenshots, descriptions and age/content declarations.
2. Use the account owner's eligible Google Play and Apple developer accounts.
3. Submit Android and iOS builds for review.
4. Address review feedback and release gradually after approval.

**Exit condition:** each store independently approves and publishes its app. Store approval is not guaranteed by a successful code build.

## 4. Release gates

- CI passes on the exact release commit.
- Frontend and API images are pinned to an immutable commit SHA.
- No secrets are committed or embedded in frontend/mobile bundles.
- HTTPS and production environment checks pass.
- Database backup and restore have been tested.
- Account isolation, session expiry/logout, GitHub OAuth and project sync are tested.
- Mobile sign-in, app lifecycle and network failure states are tested on devices.
- Monitoring, abuse controls, support and rollback are ready.

## 5. Hosting and cost safety

No DigitalOcean resources have been created by this plan. The connected account reported a warning and a droplet-limit message, and its current balance was reported as USD 0.00. Resolve account status and review current pricing with the account owner before creating any billable service. Do not enable automatic wallet reload or purchase credits without explicit owner approval.

## 6. Honest launch status

- Web workspace and backend foundation: implemented in the repository.
- Automated CI and API/frontend container publishing: verified in the latest checked runs.
- PWA foundation: manifest, SVG icon, production service worker and safe app-shell caching implemented; device installation still needs verification.
- Capacitor setup: aligned runtime/CLI dependencies, config and native project scripts committed; native platform folders are not generated yet.
- Native API routing/authentication: not implemented; required before native sign-in, cloud sync or AI features can work.
- Public production hosting and domain: not deployed.
- App-store builds and approvals: not completed.
