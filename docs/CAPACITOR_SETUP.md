# PROMPTX AI — Native app setup

## Milestone 27: platform build preparation

PROMPTX uses one React/TypeScript application and a shared API for its website, Android app and iPhone app. Capacitor packages the built web workspace inside native Android/iOS shells. The same account and cloud projects are used across platforms when the production API and database are deployed.

### Requirements

- Node.js 20.19+ or 22.12+ and npm.
- Android: Android Studio and a supported Android SDK/JDK toolchain.
- iPhone: macOS and Xcode. iOS project generation and signing cannot be completed on Windows, Linux or an Android phone.
- A deployed PROMPTX API with HTTPS, PostgreSQL account storage, and an AI provider configured on the server.
- The public API origin must be supplied at frontend build time as `VITE_API_BASE_URL`. This is a public endpoint, not a secret. Never place AI keys or database credentials in a `VITE_*` variable.

The app identifier `com.promptxai.app` is provisional. Confirm the final reverse-domain identifier before publishing; changing it after publication affects app identity and upgrades.

## First-time platform project generation

From a computer with the appropriate native tools installed:

```bash
npm install
npm run build
npm run cap:add:android
npm run cap:add:ios
```

Run `cap:add:ios` only on a Mac with Xcode. These commands create the native project folders; this repository does not commit generated platform build outputs.

## Configure the mobile API

Builds for Android and iOS must point to the real deployed HTTPS API origin. Example (replace with the actual API hostname):

```bash
VITE_API_BASE_URL=https://api.your-real-domain.example npm run mobile:prepare:android
```

Do not use the example hostname above literally. On PowerShell, set the environment variable for the current terminal before running the npm command:

```powershell
$env:VITE_API_BASE_URL = "https://YOUR-REAL-API-HOST"
npm run mobile:prepare:android
```

For iOS on macOS, use `npm run mobile:prepare:ios` after setting the same variable. The preflight script refuses to sync a native app if the production build, manifest, icon, native platform folder or HTTPS API origin is missing.

## Build and open

Android:

```bash
npm run mobile:android
```

iPhone (Mac only):

```bash
npm run mobile:ios
```

These commands build the frontend, run platform-specific preflight, sync the web assets/plugins, and open Android Studio or Xcode. Use the IDE to build and install a debug app on a test device. Store signing and publishing are later release steps.

## Mobile authentication and CORS

Native registration/login use `/api/mobile/auth/register` and `/api/mobile/auth/login`. The returned bearer token is stored through `capacitor-secure-storage-plugin`; API calls attach it in the Authorization header and omit WebView cookies. Android uses the plugin's encrypted storage backed by Android Keystore; iOS uses Keychain. Browser sign-in remains cookie-based and does not call native secure storage.

The server's `PROMPTX_ALLOWED_ORIGINS` must include the exact production website origin and the origins used by the native shells. Default Capacitor origins are commonly `https://localhost` on Android and `capacitor://localhost` on iOS; confirm the actual Origin header in device testing and allow only the exact origins required. Never use a wildcard. The API must be deployed with HTTPS and a valid database before mobile account sync can work.

Tokens are never written to localStorage, app preferences, logs or source code. Native sessions expire after seven days. Sign-out revokes the server session before clearing local secure storage. A 401 on startup clears a stale token. Android encrypted preference data must be excluded from cloud/device backup according to the secure-storage plugin's current documentation because its Keystore key is not backed up.

## Device verification still required

This repository contains the app code, Capacitor configuration and build preflight. It does not prove that native binaries have been generated, signed, installed or tested. Before release, test on real devices:

1. Fresh install and app launch.
2. Registration, login and session restore after closing/reopening.
3. Project planning, generation, cloud sync and GitHub actions.
4. Logout, server-side revocation and expired-token handling.
5. Offline/poor-network behavior, keyboard and safe-area layout.
6. Android backup exclusions, iOS Keychain behavior, privacy and permission declarations.

The iOS shell requires a Mac/Xcode. Do not claim App Store or Play Store readiness until the platform builds and device tests pass.
