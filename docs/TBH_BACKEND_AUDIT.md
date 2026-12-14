# The Biryani Heritage (`biryani-heritage-takeaway-website/`) — Website, Express Backend & Printer Audit

**Project Folder:** `biryani-heritage-takeaway-website/`  
**Role in Ecosystem:** Existing production single-brand takeaway ordering system (`THE BIRYANI HERITAGE`), slated to evolve its Express backend into the **centralized API & Socket.IO/printer hub** backed by Supabase PostgreSQL instead of MongoDB.

---

## 1. Architecture & Components Overview

`biryani-heritage-takeaway-website/` contains **three sub-applications**:
1. **Customer Web Storefront** (`src/`, `package.json`) — React `19.2.3`, Vite `7.3.2` (`vite-plugin-singlefile`), React Router DOM `7.15.0`, Tailwind CSS `v4.1.17`, Framer Motion `12.38.0`, Lucide React.
2. **Express Backend Server** (`backend/`) — Node `>=18`, Express `4.21.2`, Mongoose `8.13.2` (MongoDB Atlas), Socket.IO `4.8.1`, Razorpay SDK `2.9.5`, Nodemailer `8.0.7`, Helmet `8.1.0`, CORS `2.8.5`, Morgan `1.10.0`.
3. **Windows Desktop Thermal Printer App** (`printer-app/`) — Electron `33.3.1`, `socket.io-client 4.8.1`, `axios 1.7.9`, `escpos` + `escpos-usb`, `auto-launch 5.0.6`.

---

## 2. Customer Web Storefront Audit (`biryani-heritage-takeaway-website/src/`)

- **Entry Point & Routing (`src/main.jsx`, `src/App.jsx`)**:
  - `BrowserRouter` routes: `/`, `/biryanis`, `/menu`, `/gallery`, `/contact`, `/about`, `/cart`, `/checkout`, `/order-success`, `/offers`, `/my-orders`.
- **Product Catalog & Pricing (`src/data.js`)**:
  - **Hardcoded Demo-Style Catalog**: 9 categories (`Biryanis`, `Rolls`, `Kebabs`, `Grilled`, `Chicken Gravy`, `Mutton Gravy`, `Breads`, `Fried`, `Combo Meals`), **27 active items** (26 dishes IDs `1`–`26` with `halfPrice`/`fullPrice` options + 1 active combo `101` `"Biryani + Coke Combo"` dynamically priced `₹99` on Mondays/Thursdays (`getDay() === 1 || 4`) else `₹170`; 5 additional combos `102`–`106` are commented out).
  - **Media Storage**: Static images and hero video served from local `public/images/` and `public/videos/` (`/images/menu/*.png`, `/images/showcase/*.png`, `/videos/hero...`). Note that the React Native app also hotlinks these assets from the deployed Netlify URL (`https://clinquant-shortbread-e4c92f.netlify.app/images/...`).
- **Cart & Offers (`src/context/CartContext.jsx`, `src/pages/Offers.jsx`)**:
  - Client `localStorage` persistence under `'biryani-heritage-cart'`, composite key `` `${item.id}-${item.plateSize || 'full'}` ``.
  - No coupon input engine; offers page only shows the Monday/Thursday `Biryani + Coke Combo`.
- **Checkout & Razorpay (`src/pages/Checkout.jsx`)**:
  - Dynamically injects `https://checkout.razorpay.com/v1/checkout.js`.
  - Pickup time slots generated locally (`6:00 AM`–`11:30 PM`, 15-min intervals, 30-min prep buffer). Takeaway only (no delivery address form).
  - Flow: `POST ${VITE_BACKEND_URL}/api/orders/create` -> opens Razorpay modal with `VITE_RAZORPAY_KEY_ID` -> `POST ${VITE_BACKEND_URL}/api/orders/verify` -> appends `{ id: verifyData.orderId, token: verifyData.orderToken }` to `localStorage['biryani-heritage-orders']`, stores `sessionStorage['lastOrder']`, clears cart, redirects to `/order-success`.
- **Customer History / Tracking (`src/pages/MyOrders.jsx`, `src/pages/OrderSuccess.jsx`)**:
  - No customer login. `MyOrders.jsx` sends stored `{ id, token }` pairs to `POST ${VITE_BACKEND_URL}/api/orders/my-orders`.
  - **Config Bug**: `Checkout.jsx` defaults `VITE_BACKEND_URL || 'http://localhost:5000'`, whereas `MyOrders.jsx` defaults to `'http://localhost:5001'`.
- **Contact Form (`src/pages/Contact.jsx`)**:
  - **Demo-Only Form**: `onSubmit={(e) => e.preventDefault()}` — does nothing! `.env` lists placeholder `VITE_EMAILJS_*` variables that are not wired in code.

---

## 3. Express Backend Deep Audit (`biryani-heritage-takeaway-website/backend/`)

### A. Server & CORS (`backend/server.js`)
- Attaches Socket.IO (`new Server(server)`) to HTTP server and stores `io` on Express via `app.set('io', io)`.
- Applies `helmet()`, `morgan('dev')`, `cors` (whitelist: `FRONTEND_URL || 'http://localhost:5173'` and `'http://localhost:3000'`, `methods: ['GET', 'POST']`, `credentials: true`), `express.json({ limit: '1mb' })`.
- Routes: `/api/orders` (`orderRoutes.js`) and `GET /api/health`.

### B. Database Layer (`backend/config/db.js`, `backend/models/Order.js`)
- Connects to MongoDB Atlas via `mongoose.connect(process.env.MONGODB_URI)`. On failure, calls `process.exit(1)`.
- **Collections**:
  1. `Counter` (`_id: String`, `seq: Number`): Atomic `$inc` counter used inside `orderSchema.pre('save')` to generate sequential `orderId` values (`TBH-0001`, `TBH-0002`, ...).
  2. `Order`:
     - `orderId` (unique String), `orderToken` (UUID v4 via `crypto.randomUUID()` for anti-IDOR lookup)
     - `razorpayOrderId`, `paymentId`, `signature`
     - `customerName`, `phone`, `email`, `takeawayTime`, `note`
     - `items`: `[{ itemName, quantity, price, plateSize ('half' | 'full') }]`
     - `subtotal`, `gst`, `total`, `paid` (`Boolean`, default `true`), `printed` (`Boolean`, default `false`), `timestamps: true`.

### C. Pricing, Razorpay Creation & Verification (`backend/utils/pricing.js`, `backend/controllers/orderController.js`, `backend/middleware/validateOrder.js`)
1. `POST /api/orders/create`:
   - Middleware `validateCreateOrder` checks non-empty `items[]` with `itemName` and `quantity >= 1`.
   - `calculateOrderTotal(items)` looks up `itemName` against a **hardcoded 27-item menu copy** (`getPrices()`) and sums `fullPrice`/`halfPrice * quantity` (with `gst = Math.round(subtotal * 0)`, i.e. 0% GST).
   - Creates Razorpay order (`amount: Math.round(total * 100)` paise, `currency: 'INR'`, `receipt: receipt_<timestamp>`).
2. `POST /api/orders/verify`:
   - `validateVerifyPayment` validates Razorpay fields (`razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`), customer fields, items, and pricing.
   - Recomputes `{ subtotal, gst, total }` server-side via `calculateOrderTotal(items)` and verifies HMAC-SHA256 (`crypto.createHmac('sha256', RAZORPAY_KEY_SECRET).update(orderId + '|' + paymentId).digest('hex')`).
   - Saves `Order` (`paid: true`, `printed: false`), emits Socket.IO `'new-order'` globally (`io.emit('new-order', {...})`), triggers async `sendReceiptEmails(order)`, returns `{ success: true, orderId, orderToken }`.
   - **Critical Logic & Security Flaws Identified**:
     - **Client-supplied item price persisted**: While `subtotal/gst/total` use server calculation, line 105 persists `price: item.price` directly from `req.body` into `Order.items` instead of the authoritative server menu price!
     - **No payment idempotency**: Double submissions with the same `razorpay_payment_id` create duplicate `Order` documents and print/email twice (`paymentId` / `razorpayOrderId` lack unique DB indexes).
     - **No Razorpay amount-paid check or webhook fallback**: Does not fetch/verify the payment entity from Razorpay API or handle async Razorpay webhooks if the client browser closes before `/verify`.
     - **Timing/Day boundary risk on combo pricing**: Uses server local timezone `new Date().getDay()` at payment verification time; if a Monday/Thursday combo crosses midnight between `/create` and `/verify`, stored total diverges from Razorpay authorized amount.
3. `POST /api/orders/my-orders`:
   - Queries `$or: validTokens.map(t => ({ orderId: t.id, orderToken: t.token }))`.
   - Strips `orderToken` from response, **but leaves `signature`, `paymentId`, and `razorpayOrderId` exposed** in the returned MongoDB document!

### D. Email Receipts (`backend/services/emailService.js`)
- Uses `nodemailer.createTransport({ service: 'gmail', auth: { user: SMTP_EMAIL, pass: SMTP_PASSWORD } })`.
- Sends customer receipt (if `order.email` present) and seller copy to `SELLER_EMAIL || SMTP_EMAIL`.
- **Bugs Found**:
  - Email HTML/Text templates hardcode label `"GST (5%)"` while `pricing.js` calculates `0%` GST (`₹0`).
  - Unescaped interpolation of `${order.customerName}`, `${order.note}`, etc., inside HTML email body risks HTML injection.

---

## 4. Electron Thermal Printer App Audit (`biryani-heritage-takeaway-website/printer-app/`)

### A. Workflow & Socket.IO / HTTP Polling (`printer-app/main.js`, `services/printer.js`, `renderer/app.js`)
- Runs as a Windows auto-launched system-tray Electron app (`nodeIntegration: true`, `contextIsolation: false`).
- **Channel 1 (Real-Time Push)**: `io(BACKEND_URL)` listens on `'new-order'` -> prints ESC/POS thermal receipt via `escpos-usb` (`width: 48`, retries up to `3` times every `2s`, tracks in-flight IDs in `printingOrders` Set) -> calls `POST ${BACKEND_URL}/api/orders/mark-printed`.
- **Channel 2 (Polling Fallback)**: Every `2,000ms`, polls `GET ${BACKEND_URL}/api/orders/unprinted` for `{ paid: true, printed: false }`.

### B. MongoDB Dependency Assessment & Bugs
- **Does `printer-app` connect to MongoDB directly?** **No.** It communicates exclusively with Express (`Socket.IO` + `/api/orders/unprinted` + `/api/orders/mark-printed`).
- **Does the printer workflow depend on MongoDB via the backend?** **Yes, strictly through the Express backend**:
  1. `GET /api/orders/unprinted` queries `Order.find({ paid: true, printed: false }).sort({ createdAt: 1 })`.
  2. `POST /api/orders/mark-printed` updates `Order.findOneAndUpdate({ orderId }, { printed: true })`.
  3. **Migration Impact**: Moving `Order` from MongoDB to Supabase PostgreSQL requires updating those two Express controller queries (`WHERE payment_status = 'paid' AND printed = false ORDER BY placed_at ASC` and `UPDATE orders SET printed = true WHERE order_number = $1`), keeping `printer-app`'s HTTP/Socket protocol completely intact (or optionally enhancing `new-order` / polling with `brandId` / `outletId` routing).
- **Critical Printer Bugs Discovered**:
  1. **Broken Authentication in Polling & Mark-Printed**: `backend/middleware/auth.js` requires header `x-printer-api-key === process.env.PRINTER_API_KEY`, **but `printer-app/main.js` sends NO `x-printer-api-key` header on either Axios call** and `printer-app/.env.example` omits `PRINTER_API_KEY`! Thus HTTP polling & `mark-printed` always fail `401 Unauthorized`, leaving receipts un-marked (`printed: false`) whenever the app prints via Socket.IO.
  2. **Unauthenticated Socket.IO**: Meanwhile, Socket.IO `'connection'` accepts any client without checking `PRINTER_API_KEY`, broadcasting customer names and phone numbers in `'new-order'`.
  3. **Hardcoded Branding in `services/printer.js`**: Always prints `'THE BIRYANI HERITAGE'` + `'PAID ONLINE'` + `'GST (5%)'` — needs dynamic `brand.name`, payment method/status (`COD` vs `PAID ONLINE`), and outlet support for the unified multi-brand kitchen.
  4. **XSS in Renderer**: `renderer/app.js` uses `entry.innerHTML` with raw `order.orderId` and `order.customerName` inside Electron with `nodeIntegration: true`!
