# Phase 0 Technical Audit Report — Multi-Brand Admin Dashboard

**Prepared by:** CTO & Software Architecture Review  
**Date:** 2026-12-12  
**Workspace Root:** `/Users/anshyadav/Desktop/TheBriyaniHeritageApp`  
**Status:** Phase 0 Complete — Safe to initialize `admin-dashboard/` (documentation only; zero customer app changes made)

---

## 1. Executive Safety Assessment

Creating a new isolated directory `admin-dashboard/` at `/Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard` is **SAFE** for Phase 0 documentation and isolated Phase 1 scaffolding, provided strict boundaries are maintained:

- `admin-dashboard/` did **not** previously exist in the workspace root (verified prior to creation).
- The customer application uses **Expo Router** scoped strictly to `src/app/`, so directories outside `src/` are not registered as mobile/web app routes.
- Markdown documentation (`admin-dashboard/docs/PROJECT_AUDIT.md`) is not compiled by TypeScript or bundled by Metro.
- **Important Pre-Phase-1 Guardrail:** Root `tsconfig.json` currently includes `"**/*.ts"` and `"**/*.tsx"` without an `"exclude"` list. Adding TypeScript source files inside `admin-dashboard/` in Phase 1 will require either explicit approval to add `"admin-dashboard"` to root `tsconfig.json`'s `"exclude"` array (per Rule 3 & Rule 10) or running typechecks via `tsconfig` scoped strictly to `src/` — see **Section 5 & Section 8**.

---

## 2. Existing Project Structure

Verified root directory layout of `/Users/anshyadav/Desktop/TheBriyaniHeritageApp`:

```text
TheBriyaniHeritageApp/
├── .claude/
│   └── settings.json            # Claude Expo plugin enablement
├── .expo/                       # Generated Expo local state & types (gitignored)
├── .git/                        # Git repository (branch: main)
├── .gitignore                   # Ignores node_modules, .expo, dist, /ios, /android, etc.
├── .vscode/
│   └── settings.json            # Editor on-save code actions (fixAll, organizeImports, sortMembers)
├── AGENTS.md                    # Expo SDK 58 / EAS / CNG guidelines
├── LICENSE
├── README.md                    # Standard Expo starter instructions
├── android/                     # Generated Android native project (gitignored)
├── ios/                         # Generated iOS native project (gitignored)
├── app.json                     # Expo app manifest (Biryani Heritage, typedRoutes, reactCompiler)
├── assets/                      # Static icons, images, and restaurant media
│   ├── expo.icon/
│   ├── images/
│   └── restaurant/
├── expo-env.d.ts                # Generated Expo TypeScript ambient declarations (gitignored)
├── package.json                 # Customer app dependencies and scripts
├── package-lock.json            # npm lockfile (301,558 bytes)
├── scripts/
│   └── reset-project.js
├── tsconfig.json                # Root TypeScript config extending expo/tsconfig.base
├── src/                         # Customer app source code
│   ├── global.css
│   ├── app/                     # Expo Router file-based screens & layouts
│   │   ├── _layout.tsx          # Root Stack + Global BottomTabBar + AnimatedSplashOverlay
│   │   ├── index.tsx            # Home screen (TBH / Crave It / Bawaal Foods switcher)
│   │   ├── explore.tsx          # Menu & category explorer
│   │   ├── cart.tsx             # Per-brand cart & reorder tabs
│   │   ├── checkout.tsx         # Order checkout & 9th-order-free loyalty redemption
│   │   ├── orders.tsx           # Past orders & 1-tap reorder
│   │   ├── profile.tsx          # Profile & loyalty summary
│   │   ├── search.tsx           # Brand-scoped search
│   │   ├── addresses.tsx        # Saved delivery addresses
│   │   ├── about.tsx            # Brand story
│   │   ├── contact.tsx          # Contact & catering inquiry
│   │   ├── dish/[id].tsx        # Dynamic dish detail route
│   │   └── tracking/[orderId].tsx # Live order stage tracking
│   ├── components/              # UI cards, common header/modals, navigation, splash
│   ├── constants/               # theme.ts & brandThemes.ts (TBH, Crave It, Bawaal Foods)
│   ├── data/                    # Static menus, categories, banners, restaurant info
│   ├── hooks/                   # Theme & color-scheme hooks
│   ├── store/                   # Zustand persisted stores (brand, cart, diet, loyalty, order, user)
│   └── types/                   # Domain types (menu.ts: BrandId, Dish, CartItem, Order, etc.)
└── admin-dashboard/             # NEW ISOLATED WORKSPACE (created in Phase 0)
    └── docs/
        └── PROJECT_AUDIT.md
```

---

## 3. Existing Technologies & Package Manager

### Customer Application Stack (`package.json`)
| Layer | Technology | Version / Config |
| --- | --- | --- |
| Framework | Expo | `~58.0.23` (`output: "static"` for web) |
| UI Runtime | React / React Native / React Native Web | `19.3.0` / `0.88.1` / `~0.21.4` |
| Routing | Expo Router | `~58.0.30` (`experiments.typedRoutes: true`) |
| Compiler | React Compiler | Enabled (`experiments.reactCompiler: true`) |
| Language | TypeScript | `~6.0.3` (`strict: true`, path aliases `@/* -> ./src/*`) |
| State Management | Zustand | `^5.0.16` |
| Persistence | AsyncStorage (native) / `window.localStorage` (web) | `@react-native-async-storage/async-storage` `2.2.0` |
| Graphics & Icons | `react-native-svg` (`15.16.0`), `@expo/vector-icons` (`^15.0.2`), `expo-image` (`~58.0.18`), `expo-linear-gradient` (`~58.0.3`) |
| Animation & Gestures | `react-native-reanimated` (`4.7.1`), `react-native-gesture-handler` (`~3.3.0`), `react-native-worklets` (`0.13.0`) |
| Device APIs | `expo-location`, `expo-haptics`, `expo-splash-screen`, `expo-status-bar`, `expo-web-browser` |

### Package Manager
- **Detected Package Manager:** **npm**
- **Evidence:** `package-lock.json` exists at the repository root. No `bun.lock`, `yarn.lock`, or `pnpm-lock.yaml` is present.
- **Rule:** Do not run `npm install`, `npx expo install`, or lockfile updates in the repository root.

---

## 4. Current App Entry Points & Git State

### Entry Points
1. **Package Entry:** `package.json` → `"main": "expo-router/entry"`
2. **Root Navigator:** `src/app/_layout.tsx` (wraps `SafeAreaProvider`, `StatusBar`, `AnimatedSplashOverlay`, `Stack` with 12 named routes, and global `BottomTabBar`)
3. **Default Customer Route (`/`):** `src/app/index.tsx` (loads **TBH** by default, with multi-brand switcher for **Crave It** and **Bawaal Foods**)
4. **Native Projects:** `ios/BiryaniHeritage.xcworkspace` and `android/app/` (generated CNG directories, gitignored via `/ios` and `/android` in `.gitignore`)

### Git Status & Branch State
- **Branch:** `main` (tracking `origin/main` → `https://github.com/TechXITGit/The-Biriyani-Heritage.git`)
- **Latest Commits:**
  - `8eb8044` — *Add app icons and general image assets*
  - `54a89e6` — *Add project configuration and source code*
- **Working Tree:** Currently contains **uncommitted customer app changes**:
  - 28 modified tracked files (`src/**` and `.gitignore`)
  - 7 untracked files/directories (`assets/restaurant/`, `src/components/common/BrandSwitcherBar.tsx`, `src/components/common/HeaderCurveEdge.tsx`, `src/components/common/LoyaltyBanner.tsx`, `src/constants/brandThemes.ts`, `src/data/brandMenus.ts`, `src/store/brandStore.ts`, `src/store/loyaltyStore.ts`)
- **CTO Implication:** Because active customer-app work is uncommitted on `main`, any accidental edits to root files or `src/` would pollute customer-app changes and risk regressions. Strict isolation in `admin-dashboard/` is mandatory.

---

## 5. Shared Configuration & Untouchable Root Assets

The following files/directories belong exclusively to the customer app and **MUST NOT** be edited, deleted, or overwritten:

| Path | Reason It Must Remain Untouched |
| --- | --- |
| `package.json`, `package-lock.json` | Customer app dependencies, Expo SDK 58 pins, and scripts |
| `app.json` | Expo bundle IDs (`com.rimjhimmishra.TheBriyaniHeritageApp`), icons, splash screen, React Compiler & typed routes |
| `tsconfig.json`, `expo-env.d.ts` | Customer TypeScript path mappings (`@/*`) and Expo Router generated types |
| `.gitignore`, `.vscode/settings.json`, `.claude/settings.json`, `AGENTS.md`, `README.md` | Root repo & tooling configuration |
| `src/**`, `assets/**`, `scripts/**` | Customer mobile/web application code and assets |
| `ios/**`, `android/**`, `.expo/**`, `node_modules/**` | Native builds, Expo cache, and customer dependency tree |

---

## 6. Potential File & Tooling Conflicts

1. **Root `tsconfig.json` Recursive Include (`CRITICAL`):**
   - Root `tsconfig.json` specifies `"include": ["**/*.ts", "**/*.tsx", ".expo/types/**/*.ts", "expo-env.d.ts"]` with **no `"exclude"` array**.
   - **Impact:** As soon as `.ts`/`.tsx` files are added inside `admin-dashboard/` in Phase 1+, running `tsc --noEmit` from the repository root will traverse `admin-dashboard/` and fail on web/DOM vs. React Native type mismatches (or `admin-dashboard/node_modules`).
   - **Mitigation:** Do **not** modify root `tsconfig.json` without explicit user approval (Rule 3 & Rule 10). Before adding TypeScript code in Phase 1, request approval to add `"admin-dashboard"` to root `tsconfig.json`'s `"exclude"` list (or confirm an alternative non-overlapping setup).
2. **Git Ignore Scope for Build Artifacts:**
   - Root `.gitignore` ignores `node_modules/`, `dist/`, `.env*.local`, and `*.tsbuildinfo` by name, which covers `admin-dashboard/node_modules` and `admin-dashboard/dist`. However, Next.js (`.next/`), Vite cache (`.vite/`), or `build/`/`out/` folders are **not** ignored by root `.gitignore`.
   - **Mitigation:** Create a self-contained `admin-dashboard/.gitignore` inside `admin-dashboard/` rather than editing root `.gitignore`.
3. **Metro Bundler & Watchman Traversal:**
   - Metro starts from `expo-router/entry` and watches the root directory. Never import any file from `admin-dashboard/` inside `src/`, and never import `src/` from `admin-dashboard/` directly (which would pull React Native/Expo modules into the web admin bundle or vice versa).
4. **Dev Server Port Conflicts:**
   - Expo Metro / web uses port `8081`. The admin dashboard dev server must explicitly bind a separate port (e.g., `5173` for Vite or `3001` for Next.js).
5. **VS Code On-Save Auto-Formatting (`.vscode/settings.json`):**
   - Workspace settings run `source.fixAll`, `source.organizeImports`, and `source.sortMembers` on save. Keep `admin-dashboard` code clean and lint-compliant so editor saves stay deterministic.

---

## 7. Isolation Strategy

To guarantee **zero blast radius** on the customer app:

1. **Filesystem Isolation:** All Admin Dashboard code, docs, configs, dependencies, and build outputs live strictly inside `admin-dashboard/`.
2. **Independent Package Boundary:** `admin-dashboard/` maintains its own `admin-dashboard/package.json`, `admin-dashboard/package-lock.json`, `admin-dashboard/node_modules/`, `admin-dashboard/tsconfig.json`, and `admin-dashboard/.gitignore`.
3. **No Cross-Imports:** Zero runtime imports between `src/` and `admin-dashboard/`. Shared domain concepts (`BrandId`, `OrderStage`, dish/outlet schemas) should be defined cleanly inside `admin-dashboard/src/types/` (or later synced via documented API contracts / OpenAPI schemas once a backend exists).
4. **Dedicated Scripts & Ports:** All admin commands (`npm install`, `npm run dev`, `npm run build`, `npm run lint`) run strictly with working directory `admin-dashboard/` on a non-`8081` port.
5. **Separate State & Mock/Storage Keys:** Any local browser persistence used during frontend prototyping in `admin-dashboard` must use a distinct key prefix (e.g., `admin_ecosystem_*`) so it never collides with customer web `localStorage` keys (`tbh-multi-brand-carts-v1`, `tbh-multi-brand-loyalty-v1`, `biryani-heritage-*`) on `localhost`.

---

## 8. Admin Project Development Recommendations

### Recommended Frontend Architecture (Inside `admin-dashboard/`)
- **Framework:** **React + TypeScript + Vite** (or **Next.js App Router** if SSR/server routes are desired later; **Vite + React 19 + TypeScript** is ideal for a fast, purely client-side isolated admin SPA that mirrors the customer app's React 19 ecosystem without interfering with Expo's static server).
- **UI & Styling:** Tailwind CSS + clean component primitives (e.g., Lucide icons, Recharts/lightweight SVG charts for order/outlet analytics) — zero dependency on React Native or Expo packages.
- **State & Data Layer:** TanStack Query (or Zustand for local UI/mock state) behind a clean **Service / Repository abstraction** (`admin-dashboard/src/services/`) so mock/local data can be swapped cleanly for REST/GraphQL APIs when backend integration begins.

### Core Domain Modules for Multi-Brand & Outlet Management
1. **Brand Switcher & Scoped Context:** Global + per-view filter for **All Brands**, **TBH (The Biryani Heritage)**, **The Bawaal Food (Bawaal Foods)**, and **Crave It**, matching their visual identities (`#E36B9A`, `#C94A29`/`#D92720`, `#FFBE0B`) so operators never confuse brands.
2. **Outlet Management:** Outlet directory per brand (Lucknow sectors: LDA Colony, Ashiyana, Alambagh, Gomti Nagar, Hazratganj, etc.), live open/pause toggles, prep-time SLAs, delivery zones, and operating hours.
3. **Menu & Pricing Catalog:** Brand-specific dish CRUD, Veg/Non-Veg classification, Half/Full portion pricing, stock availability toggles (`In Stock` / `Sold Out`), and bestseller/spice badges.
4. **Live Order Operations Board:** Unified order queue across all 3 brands (`Order Placed` → `Order Confirmed` → `Preparing Your Food` → `Out for Delivery` → `Delivered`), courier assignment, and 9th-Order-Free loyalty audit flags (`isFreeRewardOrder`).
5. **Promotions & 8+1 Loyalty Controls:** Brand-scoped coupon rules (`ROYAL50`, `BAWAAL50`, `BAWAALCOMBO`, etc.) and monitoring of 8-order streak redemptions.
6. **Role-Based Access Control (RBAC) Readiness:** Design routes/UI guards for `Super Admin` (all 3 brands), `Brand Manager` (single brand), and `Outlet Manager` (single kitchen outlet).

---

## 9. Risks & Prevention Measures

| Risk | Severity | Prevention Measure |
| --- | --- | --- |
| Root `tsconfig.json` (`"**/*.ts"`) scans `admin-dashboard/` once Phase 1 code is added | **High** | Request explicit user approval before Phase 1 coding to add `"admin-dashboard"` to `exclude` in root `tsconfig.json` (or keep root `tsc` scoped). |
| Accidental dependency installation in root `package.json` | **High** | Enforce `cd admin-dashboard` before any `npm install`; never run `npm` or `expo install` at root. |
| Customer web `localStorage` collision on `localhost` | **Medium** | Prefix all admin storage keys with `tbh_admin_` and run admin dev server on a separate port (`5173` / `3001`). |
| Uncommitted customer changes overwritten or mixed in git commits | **Medium** | Never stage or modify `src/`, `assets/`, or root configs during admin phases; keep git diffs scoped strictly to `admin-dashboard/`. |
| Brand terminology mismatch across teams (`The Bawaal Food` vs `Bawaal Foods` / `bawaal` vs `crave-it`) | **Low** | Standardize canonical `BrandId` enum (`tbh`, `bawaal`, `crave-it`) and display aliases in `admin-dashboard/docs/` and types. |
| Production backend / DB modification | **High** | Phase 0 & initial UI phases operate strictly against typed mock adapters/repositories; no backend/DB writes until explicitly authorized. |

---

## 10. Pre-Phase-1 Approval Checklist

Before writing any application code in Phase 1, confirm with the stakeholder:
1. Approval to initialize `admin-dashboard/` with its own `package.json` (Vite + React + TypeScript + Tailwind CSS) on dev port `5173`.
2. Approval to add `"admin-dashboard"` to root `tsconfig.json` `"exclude"` (only if root `npx tsc --noEmit` must continue passing cleanly without scanning `admin-dashboard/`).
