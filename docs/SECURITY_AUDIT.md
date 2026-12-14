# Ecosystem Security Audit Report (All 5 Projects)

> **Compliance Notice:** In accordance with Phase 0 strict security rules, **zero actual secret values, passwords, API keys, tokens, or connection strings are printed or copied in this report.** Only variable names, key classifications, and file locations are documented.

---

## 1. Environment Variable Inventory (Names & Exposure Status Only)

| Project File | Variable Names Present | Status in Workspace / Risk Assessment |
| :--- | :--- | :--- |
| `biryani-heritage-takeaway-website/backend/.env` | `PORT`, `MONGODB_URI`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `FRONTEND_URL`, `SMTP_EMAIL`, `SMTP_PASSWORD`, `SELLER_EMAIL`, `PRINTER_API_KEY` | **CRITICAL EXPOSURE**: Live `.env` file bundled inside extracted project archive with populated values for MongoDB Atlas URI, Razorpay Test Secret, Gmail SMTP App Password, and Printer API Key. **Ignored by NO `.gitignore`!** |
| `biryani-heritage-takeaway-website/backend/.env.example` | `PORT`, `MONGODB_URI`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `PRINTER_API_KEY`, `FRONTEND_URL`, `SMTP_EMAIL`, `SMTP_PASSWORD`, `SELLER_EMAIL` | **MEDIUM EXPOSURE**: Contains a real non-placeholder `RAZORPAY_KEY_ID` value instead of a dummy template string. |
| `biryani-heritage-takeaway-website/.env` | `VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, `VITE_EMAILJS_PUBLIC_KEY`, `VITE_RAZORPAY_KEY_ID`, `VITE_BACKEND_URL` | `VITE_RAZORPAY_KEY_ID` (public test key) and `VITE_BACKEND_URL` are populated in unignored `.env`; `VITE_EMAILJS_*` vars are empty/placeholders. |
| `biryani-heritage-takeaway-website/printer-app/.env` & `.env.example` | `BACKEND_URL` | Populated URL; **missing `PRINTER_API_KEY`**, causing polling calls to fail backend auth! |
| `admin-dashboard/.env.example` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Safe template only; no `.env` file exists in `admin-dashboard/`. |
| Root App `.gitignore` | Ignores `.env*.local` only (line 34) | **HIGH RISK**: Does NOT ignore bare `.env` files! Running `git add .` at root would commit `biryani-heritage-takeaway-website/**/.env`. |
| `BawaalFood4/`, `CraveIt/`, `src/` | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (referenced in `src/lib/supabaseClient.ts`) | No `.env` files present; zero service-role or gateway secrets in client source. |

---

## 2. Immediate Credential Rotation Required

Because `biryani-heritage-takeaway-website/backend/.env` (and `.env.example`) was packaged inside an uploaded ZIP archive and sits unignored inside the workspace, **rotate all of the following immediately**:
1. **`MONGODB_URI` database user password** (and restrict MongoDB Atlas IP allowlist until decommissioned).
2. **`RAZORPAY_KEY_SECRET`** (regenerate test/live key pair in Razorpay Dashboard).
3. **`SMTP_PASSWORD`** (revoke the existing Google App Password in Google Account Security and issue a new one).
4. **`PRINTER_API_KEY`** (generate a new random 256-bit API key and configure it identically on the Express backend and `printer-app`).

---

## 3. Code & Architecture Vulnerabilities Discovered

### Critical / High Severity
1. **Unauthenticated Socket.IO Broadcast (`biryani-heritage-takeaway-website/backend/server.js`)**:
   - Any Socket.IO client connecting from allowed origins (or bypassing origin headers in non-browser clients) receives live `'new-order'` events containing customer names, phone numbers, items, and notes without supplying `PRINTER_API_KEY`.
   - **Remediation**: Require Socket.IO handshake token verification (`io.use(...)` validating `socket.handshake.auth.apiKey === process.env.PRINTER_API_KEY` or scoped outlet token).
2. **Client-Supplied Item Price Persisted in Order Document (`orderController.js` L102–107)**:
   - Although `subtotal`, `gst`, and `total` come from `calculateOrderTotal(items)`, `order.items[].price` stores raw `item.price` from `req.body` — allowing tampered line-item receipts/prints while paying full total.
   - **Remediation**: Reconstruct sanitized `items` array using authoritative DB/server prices only.
3. **Missing Payment Idempotency (`orderController.js`)**:
   - `verifyPayment` does not enforce a unique DB index on `razorpayOrderId` or `paymentId`; replaying a valid verification payload creates duplicate orders, kitchen prints, and receipt emails.
   - **Remediation**: Enforce unique DB constraints (`orders_payment_id_key` / idempotency key) and check prior verification inside a transaction.
4. **Electron RCE Surface (`printer-app/main.js` & `renderer/app.js`)**:
   - `BrowserWindow` runs with `nodeIntegration: true` and `contextIsolation: false`, while `renderer/app.js` injects `${order.orderId}` and `${order.customerName}` into `entry.innerHTML`. A crafted customer name could trigger arbitrary Node code execution on the kitchen PC!
   - **Remediation**: Enable `contextIsolation: true`, `nodeIntegration: false`, expose a minimal `preload.js` bridge, and replace `innerHTML` with `textContent`.
5. **Client-Writable Loyalty & Coupons (`src/store/loyaltyStore.ts`, `cartStore.ts`)**:
   - The React Native app stores `totalOrdersPlaced` (`8+1` free order unlock) and evaluates coupons inside client `AsyncStorage`/`localStorage` when unconfigured.
   - **Remediation**: Validate all coupons, `global_offers`, and 9th-order free eligibility strictly on the server (PostgreSQL RPC + Express checkout controller).

### Medium Severity
6. **Razorpay `signature` & `paymentId` Exposed in `/api/orders/my-orders` (`orderController.js` L257)**: Deletes `orderToken` before returning, but still returns raw `signature`, `paymentId`, and `razorpayOrderId` to client `localStorage` callers.
7. **Broken `printer-app` Auth Headers (`printer-app/main.js` L184, L224)**: Polling `/unprinted` and `/mark-printed` omits `x-printer-api-key`, returning `401`.
8. **HTML Injection in Order Receipt Emails (`emailService.js`)**: Customer name and order notes are interpolated unescaped into HTML emails.
9. **Client-Side Auth Bypass Risk (`CraveIt/` & `BawaalFood4/`)**: `CraveIt/` uses hardcoded OTP `"1234"`; both web apps lack authenticated backend sessions or server order verification.
10. **RN `checkout.tsx` Passes Delivery Address ID as `outletId` (L106)**: When Supabase is configured, `outletId: selectedAddr.id` sends a customer address UUID instead of the restaurant's `outlet_id` UUID, causing foreign-key/outlet mismatch.
11. **Missing Rate Limiting on Public Express Endpoints**: `/api/orders/create`, `/verify`, and `/my-orders` lack `express-rate-limit`.

---

## 4. Isolation Verification Summary

- Zero source files, `package.json` files, lockfiles, `.env` files, or Supabase migrations were modified during this Phase 0 audit.
- Only read-only inspections and creation of the 8 audit deliverables in `admin-dashboard/docs/` were performed.
