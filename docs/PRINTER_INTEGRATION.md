# Thermal Printer Integration & Outlet Isolation (Phase 3)

**Printer App Location:** `biryani-heritage-takeaway-website/printer-app/`  
**Backend Transport:** Authenticated Socket.IO rooms + Authenticated HTTP polling fallback (`/api/v1/printer/*` and legacy `/api/orders/unprinted`, `/api/orders/mark-printed`)  
**Persistence Table:** `printer_jobs` (Supabase PostgreSQL)

---

## 1. Security Fixes vs Legacy TBH Behavior

| Area | Legacy MongoDB Setup | Phase 3 Supabase Setup |
| :--- | :--- | :--- |
| **Broadcast Scope** | Global `io.emit('new-order', order)` sent customer phone & address to all sockets | Authenticated Socket.IO middleware (`configurePrinterSocket`) + per-outlet rooms `outlet:<outlet_id>` (`printer:default` only for authenticated single-outlet legacy keys) |
| **HTTP Endpoints** | Unauthenticated `GET /api/orders/unprinted` & `POST /api/orders/mark-printed` | Enforces `verifyPrinterApiKey` (constant-time comparison against `PRINTER_API_KEY`) on both `/api/v1/printer/*` and `/api/orders/unprinted` / `/mark-printed` |
| **Dispatch Timing** | Risk of firing unverified/unpaid jobs | Triggered inside `OrderService.dispatchApprovedOrderEffects` **only** after Razorpay payment verification or approved COD confirmation |
| **Print Tracking** | Single boolean `Order.printed` in MongoDB | Dedicated `printer_jobs` queue tracking `status` (`queued | printed | failed`), `attempts`, `last_error`, `printed_at`, and immutable `payload_snapshot` |

---

## 2. Printer Authentication & Outlet Assignment

Both Socket.IO and HTTP polling carry two headers / handshake fields configured in `printer-app/main.js`:
- `PRINTER_API_KEY`: Sent in Socket.IO `auth.apiKey` / header `x-printer-api-key` and Axios header `x-printer-api-key`. Missing or wrong keys are rejected with `401` (HTTP) or connection error `'Unauthorized printer connection: invalid API key'` (Socket.IO).
- `PRINTER_OUTLET_IDS`: Comma-separated list of outlet UUIDs (`x-printer-outlet-ids` / `auth.outletIds`).
  - Socket.IO joins `outlet:<id>` for each authorized outlet.
  - `GET /api/v1/printer/unprinted` returns only unprinted jobs matching those `outlet_id` values.
  - `POST /api/v1/printer/mark-printed` rejects attempts to acknowledge another outlet's order with `403 FORBIDDEN_OUTLET`.

---

## 3. Thermal Ticket Payload Schema (`buildPrinterPayload`)

Preserves the exact field contract expected by `printer-app/services/printer.js` while adding multi-brand metadata:
- `orderId` (`TBH-0101`, `BWL-0051`, etc.), `orderUuid`, `brandId`, `brandSlug`, `brandName`, `outletId`
- `customerName`, `phone`, `fulfillmentType`, `takeawayTime`, `note`
- `items`: `[{ itemName, quantity, price, plateSize }]` (prices formatted in whole INR from server integer paise)
- `subtotal`, `gst`, `discount`, `total`, `paymentMethod`, `paymentStatus`, `createdAt`

---

## 4. Electron App (`printer-app/main.js`) Configuration

Update `.env` in `biryani-heritage-takeaway-website/printer-app/` (never commit real secrets):
```env
BACKEND_URL=https://api.yourdomain.com
PRINTER_API_KEY=<matching-backend-PRINTER_API_KEY>
PRINTER_OUTLET_IDS=30000000-0000-0000-0000-000000000001
```
Socket.IO connection errors or `401`/`403` responses fail safely without leaking any cross-outlet order data, and manual reprint triggers are exposed to authorized outlet admins via `POST /api/v1/admin/orders/:orderId/reprint`.
