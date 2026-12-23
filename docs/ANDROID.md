# Android app (Google Play)

App ID `com.evalixon.deardraw`. The ID can never change once the app is published.

The app is this repository's React code inside a [Capacitor](https://capacitorjs.com) shell. The web files ship inside the
app; only results come from the network.

## Release 1: results only

Home, the 1 PM, 6 PM and 8 PM draws, history, settings, about and privacy. `src/android/routes.tsx` lists every screen.

Not in the app: sign-in, saved numbers, the number check, number history, insights, warm numbers, near numbers, shops,
ledgers, payments, ads, alerts and synthetic data. They are left out of the bundle, not hidden:

- `src/android/` is its own entry point and never imports the website's routes.
- `RESULTS_ONLY` (`src/app/features.ts`) switches off the extra parts of shared components at compile time.
- `vite.android.config.ts` fails the build if code for them reaches the bundle.
- Only the translated strings allowed by `src/android/strings.ts` are kept.

To add a feature in a later release, add its route and take its folder off the `NOT_IN_RELEASE_1` list.

## Network

The app reads the public results API through the phone's own network stack (`src/android/nativeFetch.ts`), so it needs no
entry in the API's `CORS_ALLOWED_ORIGINS`. It fails closed without an https address. The only permission is `INTERNET`.

## Build

Needs Java 21, the Android SDK (platform 37) with `ANDROID_HOME` set, and Node 24 for `android:sync` (Capacitor's
requirement; everything else runs on Node 22).

Test build, installs next to the store app as "Dear Draw Test":

```bash
export VITE_API_BASE_URL=<results API address>
npm run android:sync
cd android && ./gradlew assembleDebug
# android/app/build/outputs/apk/debug/app-debug.apk
```

Store build:

```bash
export ANDROID_STORE_BUILD=1                     # refuses the staging API
export VITE_API_BASE_URL=<production API address>
export ANDROID_KEYSTORE_FILE=/absolute/path/upload.jks ANDROID_KEY_ALIAS=upload
export ANDROID_KEYSTORE_PASSWORD=... ANDROID_KEY_PASSWORD=...
npm run android:sync
cd android && ./gradlew bundleRelease
# android/app/build/outputs/bundle/release/app-release.aab
```

Raise `versionCode` in `android/version.properties` for every upload to Google Play.

## Upload key

Create it once, on your own computer, and keep a backup of the file and its password. Never commit it or paste it in chat.

```bash
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

## Before the first upload

- [ ] Production results API (none exists yet; staging is for testing only)
- [ ] Sambad's written answer on serving its results through our API and app
- [ ] Google Play's gambling policy read in full against this app
- [ ] Legal review
- [ ] Privacy policy on a public web page, with the same text as `src/android/PrivacyPage.tsx`
- [ ] Hindi and Bengali checked by a native speaker; the privacy page is English only (`docs/TRANSLATION.md`)
- [ ] Tested on real phones, including an old, low-cost one
- [ ] Store listing: icon, feature graphic, screenshots, descriptions, Data safety, content rating, target age 18+
- [ ] Closed test, if the Play Console account requires one
