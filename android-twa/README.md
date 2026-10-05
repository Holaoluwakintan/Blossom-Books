# Blossom Books Android app (Trusted Web Activity)

A tiny Android wrapper that opens https://blossombooks-ng.vercel.app full screen in Chrome (android-browser-helper LauncherActivity).
Because it is the live site, web updates reach the app without a new APK.

- Package: `com.holaoluwakintan.blossombooks` · versionCode 1 · versionName 1.0.0 · minSdk 23 · targetSdk 35 · compileSdk 36
- AGP 8.12.0, Gradle 9.3.1 wrapper
- Signed v1+v2+v3. No native libs, so one universal APK fits every phone.
- Opens `https://blossombooks-ng.vercel.app/?app=android`
- Signing cert SHA-256: `F5:50:28:54:0C:B0:96:53:A0:12:A1:E3:61:C1:38:B0:D5:F9:AA:EF:5E:6E:00:71:16:A2:72:41:56:F9:9F:B9`
- Site side (in this branch): `client/public/.well-known/assetlinks.json`, the APK at `client/public/download/blossom-books.apk`
  (served at /download/blossom-books.apk), and a footer "Get the Android app" pill (hidden inside the app).

## Build
1. Create `local.properties` with `sdk.dir=/path/to/android-sdk` (not committed).
2. `./gradlew --no-daemon :app:assembleRelease`
3. `zipalign -p 4` the unsigned APK, then `apksigner sign --ks <your keystore> --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true ...`

## Signing key
The release keystore and its passwords are NOT in this repo on purpose. Keep them safe and private:
every future update must be signed with the same key, and the site's `/.well-known/assetlinks.json`
must list that key's SHA-256 fingerprint, or the app falls back to showing a browser URL bar.

To update the app shell: bump versionCode, rebuild, re-sign with the SAME keystore, re-upload the APK.
