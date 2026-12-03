# NAMAMI Native Android Integration (Kotlin + WebView)

This document describes how the existing React PWA is hosted inside the native Kotlin Android app (`android/`), how the JavaScript–Native bridge works, and how to build, configure permissions, and test.

---

## 1. Architecture Overview

- **Frontend:** Existing React + Vite PWA (`src/`, built to `dist/`).
- **WebView Host:** `MainActivity.kt` loads `dist/` via `WebViewAssetLoader` on the trusted origin `https://appassets.androidplatform.net/` (preventing `file://` CORS issues and blocking untrusted navigation).
- **JavaScript–Native Bridge:** `NamamiBridge.kt` (`window.__NAMAMI_NATIVE__`) + `src/utils/nativeBridge.js` (`window.NAMAMI`). All browser PWA users receive clean fallback responses without errors.
- **Native Storage:** Room SQLite (`NamamiDatabase`) stores cached device metrics, automatic verification evidence, reminder schedules, and home screen widget progress (`namami_native.db`). Existing React habit state continues using IndexedDB (`localforage`).
- **Native Capabilities:**
  - `ScreenTimeTracker.kt`: `UsageStatsManager` daily total, per-app usage, custom date ranges, and after-10 PM usage.
  - `HealthConnectTracker.kt`: Health Connect `StepsRecord` aggregation and `SleepSessionRecord` queries with overlapping-interval merging (`SleepDurationCalculator`).
  - `NotificationScheduler.kt` & `ReminderReceiver.kt`: Daily habit reminder alarms and notification channels.
  - `NamamiWidgetProvider.kt`: Home screen AppWidget displaying `completed / total`, progress bar, refresh button, and tap-to-open.
  - `VerificationSyncWorker.kt`: `WorkManager` periodic background sync.

---

## 2. Bridge API (`window.NAMAMI`)

All methods return `Promise<{ ok: boolean, data?: any, error?: { code, message }, fallback?: boolean }>`:

- `window.NAMAMI.getDeviceCapabilities()`
- `window.NAMAMI.getScreenTime(date, endDate?)` (`YYYY-MM-DD`)
- `window.NAMAMI.getSteps(date)` (`YYYY-MM-DD`)
- `window.NAMAMI.getSleepData(date)` (`YYYY-MM-DD`)
- `window.NAMAMI.scheduleReminder({ habitId, habitName, hour, minute, enabled })`
- `window.NAMAMI.requestPermission('usage_stats' | 'health_connect' | 'notifications')`
- `window.NAMAMI.syncWidgetSummary({ dateKey, completedCount, totalCount, globalStreak, mithuraPoints })`

---

## 3. Permissions & Privacy

Permissions are requested **only when the user enables the relevant feature** in Settings or Habit Detail. All data stays on-device; no screen time, step, or sleep data is transmitted externally.

Declared in `android/app/src/main/AndroidManifest.xml`:
- `android.permission.PACKAGE_USAGE_STATS` — User-granted via Android Usage Access Settings (`Settings.ACTION_USAGE_ACCESS_SETTINGS`) for screen-time tracking.
- `android.permission.health.READ_STEPS` & `android.permission.health.READ_SLEEP` — User-granted via Health Connect permission dialog.
- `android.permission.POST_NOTIFICATIONS` — Runtime permission on Android 13+ (API 33+) for daily habit reminders.

---

## 4. Setup & Build Instructions

### Prerequisites
- Node.js 20.19+ / 22.12+
- JDK 17+ (local builds tested with JDK 23 using `JavaVersion.VERSION_17` bytecode target)
- Android SDK (API 35) configured in `android/local.properties` (`sdk.dir=...`)

### Build Web Bundle + Android Debug APK
```powershell
npm run build
cd android
.\gradlew.bat assembleDebug
```
The APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## 5. Testing Instructions

### Web & Verification Engine Tests
```powershell
npm test -- --maxWorkers=2
npm run lint
```

### Android Unit Tests
```powershell
cd android
.\gradlew.bat testDebugUnitTest
```

### Device / Emulator Smoke Test
1. Install `app-debug.apk` on an Android device or API 34/35 emulator (`adb install -r app/build/outputs/apk/debug/app-debug.apk`).
2. Open **Settings → NATIVE ANDROID & PERMISSIONS** to grant Usage Access, Health Connect, and Notification permissions.
3. Add a habit with **Automatic Verification** (e.g., `Daily steps >= 8000` or `Screen time < 240`) and verify from **Habit Detail → Verify now**.
4. Add the **NAMAMI** widget to the Android home screen and confirm it updates as habits are completed.
