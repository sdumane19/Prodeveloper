# Native project scaffold workflow

PROMPTX AI can generate the Capacitor Android and iOS project source folders from the shared web application.

## Run it

1. Open the repository on GitHub.
2. Open **Actions**.
3. Select **PROMPTX Native Project Scaffold**.
4. Select **Run workflow** on the `main` branch.
5. Wait for the workflow to complete, then download the `promptx-native-projects` artifact.

The artifact contains the generated `android/` and `ios/` project source folders plus the Capacitor configuration and mobile testing guides. It is a source scaffold, not an APK, AAB, IPA, signed release, or store-ready application.

## What still needs to happen

- Configure a real HTTPS `VITE_API_BASE_URL` for the deployed PROMPTX API and the exact allowed CORS origins.
- Confirm the final application identifier before publishing; `com.promptxai.app` is currently provisional.
- Open the Android project in Android Studio with the Android SDK installed, then build and test on supported Android devices.
- Open the iOS project on a Mac with Xcode, then build and test on supported iPhones.
- Verify registration, login, secure token storage, session expiry, project generation and sync on physical devices.
- Complete signing, privacy disclosures, store assets and release review before distribution.

The workflow intentionally does not create cloud infrastructure, publish an app, sign binaries, or access production secrets. iOS compilation still requires macOS and Xcode. See [MOBILE_DEVICE_TESTING.md](./MOBILE_DEVICE_TESTING.md) for the device test matrix.
