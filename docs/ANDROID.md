# Android app (Google Play)

App ID `com.evalixon.deardraw`. The ID can never change once the app is published.

The app is this repository's React code inside a [Capacitor](https://capacitorjs.com) shell. The web files ship inside the
app; only results come from the network.

## Release 1: results only

Home, the 1 PM, 6 PM and 8 PM draws, history, settings, about and privacy. Result sheets show warm numbers (lines and flames)
and past wins on tap, by owner decision of 24 December 2026. The flames are a still picture: animated ones made scrolling lag. Risk: Google Play may read them as gambling tips at review. `src/android/routes.tsx` lists every screen.

Not in the app: sign-in, saved numbers, the number check, number history page, insights, near numbers, shops,
ledgers, payments, ads, server alerts and synthetic data. They are left out of the bundle, not hidden:

- `src/android/` is its own entry point and never imports the website's routes.
- `RESULTS_ONLY` (`src/app/features.ts`) switches off the extra parts of shared components at compile time.
- `vite.android.config.ts` fails the build if code for them reaches the bundle.
- Only the translated strings allowed by `src/android/strings.ts` are kept.

To add a feature in a later release, add its route and take its folder off the `NOT_IN_RELEASE_1` list.

## Network

The app reads the published results files (`VITE_RESULTS_URL`, `src/api/files.ts`; the backend's `docs/RESULTS_FILES.md`) or, for testing,
the results API (`VITE_API_BASE_URL`). Both go through the phone's own network stack (`src/android/nativeFetch.ts`), so it needs no
entry in any browser allow-list. The first result sheet opened downloads every month in the background
(about 4.6 MB uncompressed); `src/android/monthStore.ts` keeps them on the phone and only changed months are fetched again. It fails closed without an https address.

## Result reminders

`src/android/reminders.ts`: off by default, one switch per draw in Settings. The phone makes them itself 30 minutes after the
scheduled draw (`REMIND_AFTER_MS`), so they say "time to check", never that a result is out. They are set 14 days ahead and
renewed each time the app opens. Without exact alarms Android may deliver them some minutes late.

Permissions: `INTERNET`, and for reminders `POST_NOTIFICATIONS` (asked when one is turned on), `RECEIVE_BOOT_COMPLETED` and `WAKE_LOCK`.

## Lantern game

`src/android/LanternGame.tsx`, at `/play`, opened from the lantern on Home. It keeps one number on the phone, the best score. Keep it free of
prizes, coins, spins, streaks and lucky numbers: next to lottery results those can read as gambling. Sound is off until turned on.

## Build

Needs Java 21, the Android SDK (platform 37) with `ANDROID_HOME` set, and Node 24 for `android:sync` (Capacitor's
requirement; everything else runs on Node 22).

Test build, installs next to the store app as "Dear Draw Test":

```bash
export VITE_API_BASE_URL=<staging results API address>   # or VITE_RESULTS_URL=<results files address>
# staging files: https://pub-0147ccd3361244149f895cfeb8172551.r2.dev (test address, rate-limited)
npm run android:sync
cd android && ./gradlew assembleDebug
# android/app/build/outputs/apk/debug/app-debug.apk
```

Store build:

```bash
export ANDROID_STORE_BUILD=1                     # refuses staging, and the API
export VITE_RESULTS_URL=<production results files address>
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

- [ ] Production results files (built, not deployed; staging is for testing only)
- [ ] Sambad's written answer on serving its results to our app from our own server
- [ ] Google Play's gambling policy read in full against this app
- [ ] Legal review
- [ ] Privacy policy on a public web page, with the same text as `src/android/PrivacyPage.tsx`
- [ ] Hindi and Bengali checked by a native speaker; the privacy page is English only (`docs/TRANSLATION.md`)
- [ ] Tested on real phones, including an old, low-cost one
- [ ] Store listing: icon, feature graphic, screenshots, descriptions, Data safety, content rating, target age 18+
- [ ] Closed test, if the Play Console account requires one
