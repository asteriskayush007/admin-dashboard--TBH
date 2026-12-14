# Crave It / `bawaal-foods` (`CraveIt/`) — Website Technical & Identity Audit

**Project Folder:** `CraveIt/` (source archive `Crave-It.zip`, internally named `bawaal-foods` per prompt Section 4)  
**Deployed Prototype Counterpart Referenced in Mobile App:** `https://venerable-kataifi-f7d90b.netlify.app/`

---

## 1. Identity Verification (`CraveIt/` vs. `BawaalFood4/`) — DO NOT MERGE

Audit Inspection #4 specifically required verifying whether the `bawaal-foods` codebase inside the Crave It archive belongs to **The Bawaal Food (`BawaalFood4/`)** or is distinct:

- **Direct Evidence Inside `CraveIt/`**:
  1. `CraveIt/index.html`: `<title>Bawaal Foods | Bhookh lagi hai? Bawaal ho jayega</title>` and `<meta name="description" content="Bawaal Foods. Biryani, momos, chaat...">`.
  2. `CraveIt/README.md`: `# Bawaal Foods` — *"A food-ordering front end with a street-food-poster attitude... Demo login: any valid 10-digit mobile number (starts with 6–9), OTP 1234."*
  3. `CraveIt/src/components/ui/Logo.tsx`: SVG Haldi starburst + lowercase **`bawaal foods`** wordmark.
  4. `CraveIt/src/components/layout/Footer.tsx`: `© 2026 Bawaal Foods.`, support email `madad@bawaal.food`.
  5. `CraveIt/tailwind.config.js`: Header comment `/** Bawaal design tokens... */` (`cream #FFF8EC`, `haldi #FFBE0B`, `gulabi #FF4F81`, `pudina #0E9F6E`, `chili #D92D20`).
  6. `CraveIt/src/store/cart.ts` & `user.ts`: `localStorage` persist keys `'bawaal-cart'` and `'bawaal-user'`.
  7. `CraveIt/src/pages/HelpPage.tsx`: Explicitly describes itself as *"Bawaal Foods ek demo ordering experience hai. Saare restaurants aur orders kaalpanik hain."*
- **Comparison Against `BawaalFood4/` (`BAWAAAL FOOD`)**:
  - `BawaalFood4/` is an authentic **single-kitchen Lucknow outlet** (`Power House Chauraha, LDA Colony`, `+91 99191 21513`, same physical location & phone as **The Biryani Heritage**) serving Rolls, Momos, Chinese & Rice/Noodles with local photography.
  - `CraveIt/` is a **multi-vendor Swiggy/Zomato-style aggregator demo** featuring **28 fictional restaurants** (`Nawabi Dastarkhwan`, `Pizza Pagal`, `Mithai Mafia`, etc.) across **10 Indian cities**, Pexels stock photos, Mixkit video, and Hinglish copy.
- **Conclusion**:
  - **`CraveIt/` must NOT be merged with `BawaalFood4/`.** They represent completely different products, visual brands, catalogs, and data models.
  - Meanwhile, the mobile app (`src/constants/brandThemes.ts`) links the **Crave It** tab to `https://venerable-kataifi-f7d90b.netlify.app/` with the same `#FFF8EC` / `#FFBE0B` / `#1C1917` theme tokens and **`BAWAAL50` / `CHATORA75` / `MUFTKHOR`** coupons found inside `CraveIt/` — proving `CraveIt/` is the UI codebase intended to power the **Crave It** brand slot after its accidental `"Bawaal Foods"` branding strings/logo are renamed to **Crave It** (subject to product sign-off).

---

## 2. Technology Stack & Architecture

- **Framework & Tooling**: React `19.2.6`, TypeScript `5.9.3`, Vite `7.3.7` (`vite-plugin-singlefile` inlining lazy routes into `dist/index.html`), React Router DOM `^7.18.7` (`HashRouter`), Tailwind CSS `^4.1.17`, Framer Motion `^14.14.0`, Zustand `^5.1.0`, Lucide React.
- **Note**: `CraveIt/dist/` already contains a compiled build artifact (`dist/index.html` compiled with inline `"Bawaal Foods"` strings).
- **Entry Point & Routes (`src/App.tsx`)**:
  - `HashRouter` with lazy-loaded pages wrapped in `AppShell`: `/`, `/restaurant/:id`, `/search`, `/offers`, `/about`, `/help`, `/contact`, `/checkout`, `/order/:id`, `/orders`, `/profile`, `/favorites`, `*`.
- **Environment Configuration**: Zero `.env` files, zero `import.meta.env` / `process.env` references.

---

## 3. Feature & Demo Implementation Audit

| Area | Current Implementation | Real vs. Demo Status |
| :--- | :--- | :--- |
| **Service Layer (`src/lib/api.ts`)** | Exports clean async signatures (`getCategories`, `getOffers`, `listRestaurants`, `getRestaurant`, `search`, `sendOtp`, `verifyOtp`, `placeOrder`) backed by `setTimeout(250–1400ms)` fake latency (`wait()`). | **100% Mock Async Service** (well-structured adapter boundary) |
| **Authentication (`AuthSheet.tsx`, `api.ts`)** | Accepts any phone matching `/^[6-9]\d{9}$/`, shows toast `"Demo ke liye 1234 daalo"`, and `verifyOtp` passes strictly if `otp === "1234"`. Logs into local `useUser` Zustand store (`localStorage['bawaal-user']`). | **Demo Auth (`OTP = 1234`)** |
| **User Profiles & Addresses (`user.ts`, `seed.ts`)** | Seeds `"Foodie"` user, 2 addresses (`Gomti Nagar`, `Hazratganj`), 3 favorites, and 3 past orders (`BWL-4F2K9`, `BWL-8D1QX`, `BWL-2M7ZP`) into browser `localStorage` on demo login. | **Demo Local Storage Only** |
| **Catalog, Categories & Variants (`restaurants.ts`, `dishes.ts`)** | **28 fictional restaurants**, **16 categories**, **72 master `dish()` entries**, option presets (`biryani`, `pizza`, `meal` customizations/add-ons). Per-restaurant menu dynamically scales base prices by `rest.priceFactor` rounded to nearest `₹5`! | **Demo Procedural Catalog** |
| **Cart & Pricing (`store/cart.ts`, `lib/pricing.ts`)** | Single-restaurant cart enforcement (`ReplaceDialog` when switching kitchens), persisted in `localStorage['bawaal-cart']`. Computes `FREE_DELIVERY_ABOVE = 499`, `GST_RATE = 0.05` (5%), `PLATFORM_FEE = ₹5`. | Client-Side Calculation Only |
| **Offers & Coupons (`data/offers.ts`, `lib/pricing.ts`)** | 5 hardcoded coupons: `BAWAAL50` (50% up to ₹100, min ₹199), `CHATORA75` (₹75 off, min ₹399), `MUFTKHOR` (free delivery, min ₹249), `PEHLAPYAR` (40% up to ₹120, min ₹299), `MEETHA60` (₹60 off, min ₹249). | **Demo Static Coupons** |
| **Checkout & Payments (`CheckoutPage.tsx`)** | Radio options: `UPI` (regex check only), `Card` (16-digit/MM-YY/3-digit format check only — never charged/sent anywhere), `Wallets` (`"Bawaal Wallet"`, `"PayZaap"`, `"Rupaiya Pay"`), `Cash on delivery`. Calls mock `placeOrder()` generating `BWL-...` ID and navigating to `/order/:id`. | **100% Simulated Payment & Checkout** |
| **Order Tracking (`TrackingPage.tsx`)** | Progresses visually on client timer/stage using 4 fictional delivery riders (`seed.ts`). | **Demo Client Simulation** |
| **Image & Video Storage (`data/images.ts`, `Hero.tsx`)** | External URLs: hardcoded Pexels photo IDs (`images.pexels.com`) and Mixkit video (`assets.mixkit.co/videos/49231/49231-720.mp4`). | External Unowned Stock Media |
| **Inventory / Sold-Out / Admin** | None. | Not Implemented |

---

## 4. Reusability & Migration Recommendations

1. **Brand Re-skinning Required**: Update `index.html`, `Logo.tsx`, `Footer.tsx`, `AppShell.tsx`, `offers.ts` (`BAWAAL50`, wallet `"Bawaal Wallet"`), and `localStorage` keys if this project is officially designated as **Crave It** (`crave-it`).
2. **Clean API Swap Boundary**: Every screen reads from `src/lib/api.ts`, making it straightforward to replace the `wait()` bodies with real `fetch()` calls against the **Central Express + Supabase Backend** (passing `brandSlug = 'crave-it'`).
3. **Gateway & Auth Replacement**: Replace OTP `1234` with real Supabase Phone OTP (`/auth/v1/otp` + `/auth/v1/verify`) and replace fake Card/Wallet/UPI forms with server-driven Razorpay order creation + signature verification (plus COD).
4. **Catalog & Restaurant Decision**: Business decision needed on whether `crave-it` launches as a single curated menu (matching `craveItDishes` in the mobile app) or a multi-kitchen catalog in Supabase PostgreSQL.
