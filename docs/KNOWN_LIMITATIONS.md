# Phase 8 Known Limitations & Pre-Release Notes

1. **Test Execution Scope (In-Memory vs. Hosted Cloud):**
   - All `23` automated tests (`npm test` across 6 backend/integration suites) executed cleanly against `InMemoryPlatformRepository`, stubbed JWT verifiers, and mocked Razorpay API order creation (using genuine HMAC-SHA256 verification and real Zod/RBAC logic).
   - Live end-to-end execution against hosted Supabase PostgreSQL RLS policies, live Supabase Phone OTP SMS delivery, and interactive Razorpay Checkout UI remains to be smoke-tested in the target staging/production environment once runtime `.env` secrets are provisioned.

2. **Physical Android / iOS Device Interactive Runs & Push Notifications:**
   - React Native verification in this session confirmed `npx tsc --noEmit` (`0` errors) and full Android (`1871` modules `.hbc`) + iOS (`1778` modules `.hbc`) Metro production exports. Interactive device/emulator runs, deep-link `thebriyaniheritageapp://checkout-callback` Chrome Custom Tabs / `ASWebAuthenticationSession` redirects, and live GPS permission flows should be smoke-tested on device via Expo Dev Client / EAS build.
   - `expo-notifications` is not installed in root `package.json`; in-app notifications sync via `/api/v1/notifications` + Supabase Realtime `notifications`, while OS push notifications (FCM/APNs) require adding `expo-notifications` in a future EAS native release.

3. **Multi-Instance Rate Limiting Store:**
   - `express-rate-limit` (`middleware/rateLimit.js`) uses its built-in in-memory store per Node process and currently relies on Express default `trust proxy` settings. Behind multi-replica load balancers or reverse proxies, configure `app.set('trust proxy', 1)` and swap to a shared Redis rate-limit store if scaling horizontally beyond one Node instance.

4. **Crave It Website Branding Copy:**
   - Per the Phase 0/5 preservation rule and identity audit (`CRAVEIT_WEBSITE_AUDIT.md`), `CraveIt/` keeps its existing Hinglish copy and legacy `"Bawaal Foods"` UI labels/metadata while isolating all backend requests to `brandSlug = 'crave-it'`. Marketing copy updates can be applied independently without backend changes.

5. **Root Workspace ESLint Configuration:**
   - Root React Native workspace does not contain an `.eslintrc` / `eslint.config` file (`npx expo lint` interactively prompts to install ESLint); ESLint can be configured explicitly when devDependencies are updated.
