# The Bawaal Food (`BawaalFood4/`) — Website Technical Audit

**Project Folder:** `BawaalFood4/`  
**Package Name:** `bawaal-food` v1.0.0 (`private: true`)  
**Confirmed Identity:** Single-kitchen Lucknow brand **BAWAAAL FOOD** (`Khane Mein Bawaal, Taste Mein Kamaal!`), sharing the physical kitchen address and contact line with **The Biryani Heritage** (`Power House Chauraha, opposite Shakuntalam Hotel, Sector G, LDA Colony, Lucknow 226012`, Phone `+91 99191 21513`, Hours `Mon - Sun, 6:00 AM - 11:30 PM`).

---

## 1. Technology Stack & Architecture

- **Framework & Tooling**: React `19.0.0`, TypeScript `~5.7.2`, Vite `^6.1.0`, Tailwind CSS `^4.0.9` (`@tailwindcss/vite`), Framer Motion `^12.0.0`, GSAP `^3.12.7`, Lucide React `^0.475.0`.
- **Entry Point**: `BawaalFood4/index.html` -> `src/main.tsx` -> `src/App.tsx`.
- **Routing (`src/context/RouterContext.tsx`)**:
  - Custom `window.history.pushState` / `popstate` client router (no `react-router-dom`).
  - Routes: `/`, `/menu` (`?cat=ROLLS|MOMOS|CHINESE|RICE & NOODLES`), `/combos`, `/about`, `/gallery`, `/contact`.
- **Environment Configuration**: **Zero `.env` or `.env.example` files exist.** Zero environment variable reads (`import.meta.env` / `process.env`) anywhere in `BawaalFood4/src/`.

---

## 2. Feature & Capability Audit

| Area | Current Implementation | Real vs. Demo Classification |
| :--- | :--- | :--- |
| **API Clients & Backend** | **None.** Zero `fetch`/`axios`/SDK calls anywhere in the project. | Demo / Static Client-Only |
| **Authentication & Profiles** | **None.** No login, signup, OTP, or customer account state. Checkout collects Name, Phone, Address inline per order. | Not Implemented |
| **Menu, Categories & Variants** | Static arrays in `src/data/menu.ts`: 4 categories (`ROLLS`, `MOMOS`, `CHINESE`, `RICE & NOODLES`), **73 `MENU_ITEMS`** (`MenuItem`), **4 `COMBO_OFFERS`**, **8 `GALLERY_PHOTOS`**. Supports `halfPrice` / `full` portion toggle and `styleOptions` (e.g. Steamed/Crispy/Tandoori) in `ProductModal.tsx`. | **Demo / Hardcoded Static Data** |
| **Cart & Pricing (`CartContext.tsx`)** | React Context persisted to `localStorage['bawaal_food_cart_v1']`. Key format `` `${id}__${portionLabel}__${styleLabel ?? 'std'}` ``. Packaging explicitly `'FREE'`; **no GST, no delivery fee calculation, no coupon engine**. | Client State Only |
| **Offers & Coupons** | 4 static combo cards on `CombosPage.tsx` (`save ₹...` against hardcoded `originalPrice`). No promo code input or global offer integration. | **Demo / Static Bundles** |
| **Checkout & Payment Gateway (`CartDrawer.tsx`)** | Form collects `customerName`, `phone`, `address`, `note`, `paymentMethod` (`'Cash on Delivery'` \| `'UPI / QR on Delivery'`). `handleCheckout()` constructs a formatted WhatsApp message and opens `https://wa.me/919919121513?text=...` via `window.open(..., '_blank', 'noopener,noreferrer')`. | **WhatsApp Redirect Only (Zero online payment gateway, zero server order persistence)** |
| **Contact Page (`ContactPage.tsx`)** | Embedded Google Maps iframe for LDA Colony address + contact form that redirects submission to WhatsApp (`wa.me/919919121513`). | Static Map + WhatsApp Redirect |
| **Order History, Tracking & Notifications** | None. Only shows local banner `"WhatsApp Order Ready!"` until manually cleared. | Not Implemented |
| **Inventory / Sold-Out / Admin** | None. Every hardcoded dish is permanently orderable. | Not Implemented |
| **Image Storage** | Local static files under `BawaalFood4/public/images/food/dishes/` and `originals/` (referenced by RN app via `https://bawaal-food4.vercel.app/images/food/...`). | Static Assets in Git/Vite `public/` |

---

## 3. Integration Requirements to Unify onto Centralized Backend

1. **Catalog Replacement**: Migrate the 73 `BAWAAAL FOOD` dishes + half/full variants + style add-ons (`Steamed`, `Crispy`, `Tandoori`, etc.) and 4 combos into Supabase `categories`, `products`, `product_variants`, and `product_addons` scoped to `brand_id = 'bawaal'`.
2. **Checkout Upgrade**: Replace `window.open(whatsappUrl)`-only checkout with the centralized Express API (`POST /api/orders/create`, `POST /api/orders/verify`, plus COD order placement) so orders persist to Supabase PostgreSQL, trigger shared offers/loyalty (`8+1`), and route straight to the unified kitchen thermal printer (`printer-app/`) with a `BAWAAAL FOOD` receipt header.
3. **Customer History & Auth**: Integrate customer Phone OTP auth + Order Tracking + Saved Addresses + Sold-Out checks (`outlet_product_availability`), plus `react-router-dom` with deep-link order tracking routes (`/order/:id` or `/my-orders`).
4. **Media Hosting**: Move product photos to centralized object storage (Supabase Storage or shared CDN) or keep versioned CDN assets mapped by `product.image_url`.
