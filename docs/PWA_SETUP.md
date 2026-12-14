# FoodOps Admin Dashboard — PWA Setup & Architecture

This document covers the Progressive Web App (PWA) configuration implemented inside `admin-dashboard/`. The Admin Dashboard runs as an installable Vite + React web application for **TBH — The Biryani Heritage**, **The Bawaal Food**, and **Crave It**, completely isolated from the customer-facing Expo mobile app.

---

## 1. Web App Manifest & Icons

- **Manifest**: `admin-dashboard/public/manifest.webmanifest`
  - `id`: `"/"`
  - `name`: `"FoodOps Multi-Brand Admin"`
  - `short_name`: `"FoodOps Admin"`
  - `display`: `"standalone"`
  - `start_url`: `"/"`, `scope`: `"/"`, `orientation`: `"any"`
  - `theme_color`: `"#ffffff"` (default Light theme), `background_color`: `"#ffffff"`
- **HTML Metadata**: `admin-dashboard/index.html`
  - Links `/manifest.webmanifest`, `/favicon.svg`, `/icons/icon-192.png`, and `/icons/apple-touch-icon.png`.
  - Sets `viewport-fit=cover`, `mobile-web-app-capable`, `apple-mobile-web-app-capable`, and dynamic `<meta name="theme-color">`.
- **Dynamic Theme-Color Sync**: `admin-dashboard/src/hooks/useTheme.ts`
  - Synchronizes `<meta name="theme-color">` on theme load and toggle:
    - Light theme (default): `#ffffff`
    - Dark theme: `#101217`
- **Generated PWA Icons (`admin-dashboard/public/icons/`)**:
  - `icon-192.png` (`192x192`, `image/png`, `purpose: "any"`)
  - `icon-512.png` (`512x512`, `image/png`, `purpose: "any"`)
  - `icon-maskable-512.png` (`512x512`, `image/png`, `purpose: "maskable"`)
  - `apple-touch-icon.png` (`180x180`, `image/png`)

---

## 2. Service Worker & Build Versioning

- **Source Service Worker**: `admin-dashboard/public/sw.js`
- **Vite Build Plugin (`pwaSwVersionPlugin`)**: `admin-dashboard/vite.config.ts`
  - Replaces `__PWA_CACHE_VERSION__` in `dist/sw.js` with a fresh base-36 build timestamp (`Date.now().toString(36)`) on every `npm run build`.
  - Automatically rotates cache key `foodops-admin-static-<version>` and removes previous `foodops-admin-static-*` caches during the `activate` event.
- **Pre-cached Safe Static Resources (`SAFE_PRECACHE_URLS`)**:
  - `/offline.html`
  - `/manifest.webmanifest`
  - `/favicon.svg`
  - `/icons/icon-192.png`
  - `/icons/icon-512.png`
  - `/icons/icon-maskable-512.png`
  - `/icons/apple-touch-icon.png`
- **Runtime Cache Strategy**:
  - Versioned `/assets/*`, `/icons/*`, and `SAFE_PRECACHE_URLS`: Cache-first within `foodops-admin-static-<version>` (same-origin HTTP `200` `basic` responses only).
  - Document navigation (`request.mode === 'navigate'`): Network-first with `/offline.html` fallback on network failure.

---

## 3. Strict Offline Security Policy

Implemented across `admin-dashboard/public/sw.js`, `admin-dashboard/src/stores/pwaStore.ts`, `admin-dashboard/src/components/common/PwaStatusBar.tsx`, and mutation-bearing screens:

1. **Zero Sensitive API or Token Caching (`isSensitiveRequest`)**:
   - Any cross-origin request (`url.origin !== self.location.origin`), any request carrying `Authorization` or `apikey` headers, and any URL matching `SENSITIVE_PATH_PATTERNS` (`/auth/`, `/rest/v1/`, `/functions/v1/`, `/storage/`, `supabase`, `razorpay`, `cashfree`, `payu`, `stripe`, `token`, `payment`, `orders`) bypasses `CacheStorage` completely and executes `fetch(request, { cache: 'no-store' })`.
2. **Zero Offline Writes / Background Sync Queuing**:
   - Non-`GET` requests are never cached or queued. While offline, `sw.js` rejects non-`GET` requests immediately with HTTP `503` JSON (`Offline: order, payment, and admin mutations are disabled while offline.`).
3. **UI Offline Guards**:
   - `admin-dashboard/src/components/common/PwaStatusBar.tsx` renders `<PwaStatusBanner />` globally via `admin-dashboard/src/app/providers.tsx`, warning operators when offline.
   - Order transitions (`admin-dashboard/src/features/orders/OrdersPage.tsx`), Sold Out / stock status mutations (`admin-dashboard/src/features/sold-out/SoldOutPage.tsx`), and Global Offer create/edit/duplicate/pause/resume/archive mutations (`admin-dashboard/src/features/offers/OffersPage.tsx`) disable interactive mutation triggers when `!isOnline` and show an `"Offline Security Guard"` error toast if invoked offline.

---

## 4. Installability & App Update Lifecycle

- **State Store**: `admin-dashboard/src/stores/pwaStore.ts` (`usePwaStore`) tracks `isOnline`, `isStandalone`, `installPromptEvent`, `updateAvailable`, and `waitingRegistration`.
- **Lifecycle Initialization**: `admin-dashboard/src/lib/pwa.ts` (`initPwaLifecycle()`) is invoked once in `admin-dashboard/src/main.tsx`:
  - Listens for `online` / `offline` events and `(display-mode: standalone)` changes.
  - Captures `beforeinstallprompt` (calling `event.preventDefault()`) and enables `<PwaInstallButton />` in:
    - `admin-dashboard/src/components/layout/Topbar.tsx`
    - `admin-dashboard/src/features/workspace/BrandOutletSelectionPage.tsx`
    - `admin-dashboard/src/features/auth/AuthLayout.tsx`
  - Registers `/sw.js` with `{ scope: '/' }`, detects waiting service workers via `registration.waiting` and `updatefound`, displays the update banner in `<PwaStatusBanner />`, sends `{ type: 'SKIP_WAITING' }`, and reloads cleanly on `controllerchange`.

---

## 5. Performance & Code Splitting

- **Route-Level Code Splitting**: `admin-dashboard/src/routes/router.tsx` loads feature pages lazily via `React.lazy(...)` wrapped in `<Suspense fallback={<LoadingSpinner />}>` (`LazyRoute`), keeping `LoginPage` eager for immediate first-paint authentication.
- **Manual Vendor Chunking**: `admin-dashboard/vite.config.ts` splits third-party dependencies into cacheable chunks:
  - `react-vendor`: `react`, `react-dom`, `react-router-dom`
  - `state-vendor`: `@tanstack/react-query`, `zustand`
  - `ui-vendor`: `lucide-react`, `@radix-ui/react-slot`, `class-variance-authority`, `clsx`, `tailwind-merge`
  - `schema-vendor`: `zod`

---

## 6. Local Verification Commands

```bash
cd admin-dashboard
npm install
npm run typecheck
npm run build
npm run preview
```
