# PROMPTX AI — Capacitor setup

## Included in this milestone

- Capacitor Core, Android and iOS runtime dependencies (kept on the same 8.7.x release line).
- Capacitor CLI as a development dependency.
- `capacitor.config.ts` pointing at the Vite production output in `dist`.
- npm scripts to add, sync and open Android/iOS projects.
- Vite client type declarations required by the production TypeScript build.

The application identifier `com.promptxai.app` is a provisional reverse-domain identifier. The account owner must confirm ownership/availability and choose the final identifier before a store release. Changing it after publication can affect app identity and upgrades.

## Generate native project folders

After installing dependencies and building the web frontend:

```bash
npm install
npm run build
npm run cap:add:android
npm run cap:add:ios
npm run cap:sync
```

Android development requires Android Studio and its supported Android SDK/toolchain. iOS project generation and builds require macOS with Xcode. These platform projects are intentionally not generated in this repository yet; they must be created and tested in the corresponding native toolchains.

## Important integration gate

The React workspace now routes API requests through a shared `apiFetch` client. The server now provides separate mobile account endpoints (`/api/mobile/auth/register`, `/api/mobile/auth/login`, `/api/mobile/auth/me`, and `/api/mobile/auth/logout`) using dedicated, database-backed bearer sessions that expire after seven days. Mobile bearer tokens are hashed in PostgreSQL and can authorize cloud-project and GitHub account routes. Browser cookie sessions remain separate and unchanged. The optional build-time `VITE_API_BASE_URL` setting can point a packaged client at an HTTPS API origin; leave it unset for same-origin website requests. This is URL routing only. The account API still uses browser session cookies and same-origin request validation. A packaged Capacitor app has a different WebView origin, so native sign-in, cloud project sync and GitHub integration are not yet enabled. The native client still needs secure Keychain/Android Keystore token storage and a tested token-aware API client before those features work in the native shells. Configure `PROMPTX_ALLOWED_ORIGINS` with the exact production website origin and the exact Capacitor origins used by the built apps; the API now answers CORS preflights only for exact allowlisted origins. Never use `*` for this allowlist. Do not work around this by disabling HTTPS, weakening cookie settings, or embedding API/database secrets in the app.

No production API hostname has been selected or deployed yet. The native shells are therefore a setup foundation, not a functioning production mobile release.

## API client configuration\n\nFor a separately hosted API, configure the public API origin at frontend build time:\n\n```bash\nVITE_API_BASE_URL=https://api.example.com npm run build\n```\n\nUse the actual HTTPS API origin supplied by the deployment operator; `api.example.com` is an example only. This value is public routing configuration, never a secret. The current browser cookie and same-origin protections mean that setting this value alone does not enable native account access.\n\n## Mobile account API\n\n- `POST /api/mobile/auth/register` and `POST /api/mobile/auth/login` accept JSON `{ "email": "...", "password": "..." }` and return `{ user, token, expiresAt, tokenType: "Bearer" }`.\n- Send the returned token as `Authorization: Bearer <token>` to `/api/mobile/auth/me`, `/api/mobile/auth/logout`, and account/project endpoints.\n- Mobile sessions expire after seven days; signing in again creates a new session. Logout revokes that device session.\n- The token is returned only at sign-in/registration. Store it only in a native secure-storage facility (iOS Keychain / Android Keystore), never localStorage, Preferences, logs, or source code.\n- Add the exact website and native app origins to `PROMPTX_ALLOWED_ORIGINS`; CORS preflights are denied unless the origin is explicitly listed.\n\n## Next verification

1. Confirm the production API domain and HTTPS deployment.
2. Implement and test native API URL routing and a mobile-safe authentication flow.
3. Generate Android/iOS platform projects with the commands above.
4. Configure final app identifiers, raster icon sets and splash assets.
5. Build and test on a real Android device and an iPhone/simulator.
6. Complete privacy, support and store-release checks with the account owner.


## Native secure sessions (Milestone 26)

The app uses `capacitor-secure-storage-plugin@0.14.2`, pinned to the Capacitor 8-compatible release. On Android, the plugin encrypts values with AES/GCM using a key held by Android Keystore; on iOS, it stores values in Keychain. The React client loads the plugin only when Capacitor reports a native platform. Browser sign-in continues to use the existing same-origin cookie flow and never calls the plugin's browser fallback.

Native sign-in and registration use the dedicated `/api/mobile/auth/*` endpoints. The bearer token is written to secure storage before the signed-in state is shown; subsequent API requests attach it in the Authorization header and omit WebView cookies. Native sign-out revokes the server session first, then removes the local token. A 401 during startup clears an expired/revoked token. Token values are never written to localStorage, app preferences, application logs, or source code.

Install and sync the pinned plugin with `npm install` and `npm run cap:sync`. Android builds should exclude the plugin's `cap_sec.xml` encrypted preferences file from cloud/device backups using the plugin's documented backup rules, because the Keystore encryption key is not backed up. Keep the plugin's secure-storage error handling enabled; do not silently fall back to browser storage on a native device.

This milestone wires the native client but does not prove device-level behavior. Native project folders still need to be generated and built. Verify install, sign-in, app restart/session restore, logout/revocation, expired-token handling and backup exclusions on a real Android device and an iPhone/simulator before release. The production HTTPS API origin and exact allowed app origins must also be configured by the deployment operator.
