# Phase 9 — Mobile Device Verification Report (Android & iOS)

**Verification Date:** 2026-12-13  
**Target App:** React Native / Expo Router (`src/`, `app.json` scheme `thebriyaniheritageapp`)  
**Overall Verdict:** **NOT TESTED / BLOCKED IN SANDBOX (Pending Physical Device / Local Simulator Verification)**

---

## 1. Device & Simulator Availability Check (Phase 9 Step 7)

| Platform | Command Executed | Observed Result | Availability Status |
| :--- | :--- | :--- | :--- |
| **Android (`adb`)** | `adb devices -l` | `error: cannot connect to daemon at tcp:5037: Operation not permitted` | **BLOCKED** (ADB daemon socket blocked in sandbox; no physical Android device accessible here) |
| **iOS (`xcrun simctl`)** | `xcrun simctl list devices booted` | `CoreSimulatorService connection became invalid... Connection refused` | **BLOCKED** (Xcode CoreSimulatorService unreachable in sandbox; no booted iOS simulator or physical iPhone accessible here) |

---

## 2. Mobile Test Checklist Status (Labelled Pending Physical/Emulator Run)

| Scenario | Code / Static Configuration Observed | Device Execution Status | Notes & Prerequisites |
| :--- | :--- | :--- | :--- |
| **OTP Authentication** | Supabase Auth OTP endpoints wired in `src/services/backendApi.ts` | **NOT TESTED** | Pending hosted Supabase Phone OTP SMS config + device run |
| **Session Persistence** | Token persistence & `EXPO_PUBLIC_SUPABASE_*` / `EXPO_PUBLIC_BACKEND_URL` configured (`src/lib/supabaseClient.ts`) | **NOT TESTED** | Note: `.env` has `EXPO_PUBLIC_BACKEND_URL=http://localhost:5000`, which conflicts with `backend/.env` `PORT=5001` (and macOS `:5000`); `10.0.2.2` rewrite applies on Android emulator only (`Constants.isDevice === false`) |
| **Multi-Brand Navigation (`tbh` / `bawaal` / `crave-it`)** | TypeScript + Android/iOS Metro export verified in Phase 6/8; runtime on device unexecuted | **NOT TESTED** | Execute after fixing staging API URL |
| **Razorpay Checkout WebBrowser Callback** | Backend `payments.routes.js` (`isAllowedAppRedirect`) allows `thebriyaniheritageapp://`, `exp://`, `exps://`, `http(s)://localhost` | **NOT TESTED** | Test on physical Android/iOS development build (`npx expo run:android` / `eas build --profile development`) |
| **Deep Links (`thebriyaniheritageapp://`)** | Configured in `app.json` (`"scheme": "thebriyaniheritageapp"`) | **NOT TESTED** | Verify return-to-app payment redirect on device |
| **Order Tracking UI** | Tracking screen wired to central backend order lookup | **NOT TESTED** | Pending live staging order creation |
| **Supabase Realtime Updates** | `src/services/realtimeService.ts` connects over `ws(s)://.../realtime/v1/websocket` with JWT `accessToken` | **NOT TESTED** | Requires hosted staging Supabase Realtime + live status update |
| **Logout** | Session clear flow implemented | **NOT TESTED** | Verify token revocation & cart/brand state cleanup on device |

---

## 3. Physical Device Verification Instructions (Post-Staging Setup)

1. Point `EXPO_PUBLIC_BACKEND_URL` in `.env` to a reachable HTTPS staging backend URL (or LAN IP + matching port `5001` on local Wi-Fi — not `:5000`).
2. Run a development build on Android first (`npx expo run:android` or EAS development build), then iOS (`npx expo run:ios` / physical iPhone).
3. Execute all 8 rows above end-to-end and record device OS versions + pass evidence before release approval.
