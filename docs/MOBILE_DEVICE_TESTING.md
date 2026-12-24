# PROMPTX AI — Android and iPhone device test matrix

## What this milestone covers

This milestone prepares repeatable device verification and tests the mobile build preflight. It does not claim that a native binary has been built, installed, signed, or tested. Native project generation and hands-on device checks still require the relevant development computers and devices.

## Test devices and tools

- Android: a physical Android phone, Android Studio, Android SDK/JDK, USB debugging enabled by its owner, and a debug build.
- iPhone: a physical iPhone, a Mac with a supported Xcode version, Apple development signing for installation, and a debug build.
- A staging PROMPTX API reachable over HTTPS with a test account and non-production test data.
- Exact staging origins configured in `PROMPTX_ALLOWED_ORIGINS`. Never use wildcard origins.

## Test matrix

| Area | Android checks | iPhone checks | Expected result |
|---|---|---|---|
| Install / launch | Install debug APK; cold launch; relaunch | Install debug build; cold launch; relaunch | App opens without blank screen or crash |
| Layout | Portrait, landscape, keyboard open, safe areas | Portrait, landscape, keyboard open, safe areas | Controls remain visible and usable |
| Navigation | Build, Projects, Status, Account | Build, Projects, Status, Account | Navigation changes views reliably |
| Authentication | Register, login, close/reopen, logout | Register, login, close/reopen, logout | Session restores securely and logout revokes it |
| Secure storage | Verify token is not in localStorage, logs or plain preferences; verify backup exclusion | Verify token uses Keychain and is not logged | Credentials remain in platform secure storage |
| API connectivity | Confirm requests use staging HTTPS origin and bearer auth | Confirm requests use staging HTTPS origin and bearer auth | No mixed content or requests to WebView localhost |
| Project journey | Plan, generate, inspect source, save, reopen | Plan, generate, inspect source, save, reopen | Project remains available after app restart |
| Cloud sync | Sync and retrieve a test project | Sync and retrieve a test project | Same test project appears on both platforms |
| Network changes | Airplane mode, reconnect, weak network | Airplane mode, reconnect, weak network | Clear recoverable errors; no data corruption |
| Session expiry | Test expired/revoked token | Test expired/revoked token | User is asked to sign in again |
| OS behavior | Background/resume, app switch, rotate | Background/resume, app switch, rotate | State remains stable |
| Permissions/privacy | Review permission prompts and app data handling | Review permission prompts and app data handling | Only required permissions are requested |

## Required evidence per test session

Record:
- Device model and OS version.
- App build commit SHA and debug build number.
- Staging API origin (never include credentials).
- Test case, pass/fail, and short notes.
- Screenshots or screen recordings with email addresses, bearer tokens, API keys and personal data hidden.
- Any crash logs with credentials and personal data removed.

Do not attach raw authentication headers, access tokens, database URLs, private keys or production user data to issues.

## Build preparation

Android, from a machine with Android Studio/SDK installed:

```bash
npm install
npm run cap:add:android   # first time only
VITE_API_BASE_URL=https://YOUR-STAGING-API-ORIGIN npm run mobile:prepare:android
npm run mobile:android
```

iPhone, from macOS with Xcode installed:

```bash
npm install
npm run cap:add:ios       # first time only
VITE_API_BASE_URL=https://YOUR-STAGING-API-ORIGIN npm run mobile:prepare:ios
npm run mobile:ios
```

Use a real HTTPS staging API origin, not the example text. The native platform folders are generated locally and are not committed by this milestone. Do not use production accounts or production data for initial testing.

## Release blockers

Do not publish or distribute a release build until:
- Android and iPhone debug builds both compile on their supported toolchains.
- The test matrix has been completed on physical devices.
- Secure-storage and logout/revocation behavior has been verified on-device.
- API origin and CORS behavior have been confirmed from each platform.
- Privacy, data deletion, support and app-store metadata have been reviewed.
- The final app identifier, signing identities and store ownership are confirmed by the account owner.

A developer or authorized account owner should handle signing and any paid developer-account enrollment. This repository does not enroll accounts, create signing keys, or publish apps.
