# PROMPTX AI — Mobile app foundation

## What this milestone adds

- A web-app manifest with standalone display settings and PROMPTX theme colors.
- A scalable PROMPTX SVG app icon.
- A service worker that caches the app shell and fingerprinted frontend assets.
- Offline navigation fallback to the cached shell.

## Data and security boundaries

The service worker never intercepts or caches /api/ requests, non-GET requests, or cross-origin requests. It does not cache account responses, project data, generated code, credentials, or AI responses. Offline mode therefore provides the application shell only; sign-in, cloud sync, AI generation and other API-backed actions still require a connection.

## Install and test

1. Serve the production build over HTTPS (or use localhost during development).
2. Open the site in a supported browser and inspect the Application/Manifest and Service Worker panels.
3. Confirm the manifest and icon load, the service worker activates, and the app can be installed where the browser supports installation.
4. Go offline and reload a page: the cached shell should load, while API-backed actions should show their normal connection/error state.
5. Sign in and sync while online, then inspect browser storage/network traffic to confirm API responses are not stored in the service-worker cache.

## What is not included yet

This is the PWA foundation, not native Android/iOS packaging. Capacitor projects, native signing, store identifiers, store screenshots, privacy disclosures and store submissions remain future work. Browser installation support and install prompts vary by browser and operating system; an SVG manifest icon may not satisfy every app-store packaging requirement. Native builds will need platform-ready raster icon assets and device testing.
