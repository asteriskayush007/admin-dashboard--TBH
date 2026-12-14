# Phase 3 Backend Test Report

**Test Runner:** Node.js built-in test runner (`node --test tests/*.test.js` on Node `v26.5.0`)  
**Suite Location:** `biryani-heritage-takeaway-website/backend/tests/backend.test.js`  
**Test Repository:** `tests/inMemoryRepository.js` (models PostgreSQL tables, constraints, offers, RBAC assignments, sequence generation, payment transactions, webhook deduplication, and printer jobs without touching external production Supabase or MongoDB)

---

## 1. Execution Summary (Latest Verified Run)

Command run inside `biryani-heritage-takeaway-website/backend/`:
```bash
npm test
node --check app.js && node --check server.js && node --check scripts/migrateMongoToSupabase.js && node --check repositories/supabaseRepository.js
cd .. && node --check printer-app/main.js
```

**Latest Results:**
- **Suites:** `1`
- **Total Tests:** `9` (covering all 12 Phase 3 requirements)
- **Passed:** `9`
- **Failed:** `0`
- **Cancelled / Skipped / Todo:** `0`
- **Duration:** `1659.14 ms`
- **Syntax Checks (`node --check`):** Passed (`app.js`, `server.js`, `migrateMongoToSupabase.js`, `supabaseRepository.js`, `printer-app/main.js`)

---

## 2. Test Cases Verified

| Test Case | Requirement Covered | Verified Behavior |
| :--- | :--- | :--- |
| `1 & 10` | TBH legacy order creation & server-side pricing | `POST /api/orders/create` resolves TBH catalog prices from repository (ignoring spoofed client item prices) and initializes Razorpay order (`22000` paise for Half Mutton Biryani). |
| `2 & 5` | Payment verification & duplicate callback idempotency | Valid timing-safe HMAC signature verifies `POST /api/orders/verify`, creates paid order (`TBH-0101`), emits Socket.IO `'new-order'` once to `outlet:30000000-0000-0000-0000-000000000001`, sends 1 receipt email, and returns `200` on duplicate `razorpay_payment_id` replay with zero extra dispatches. |
| `4` | Invalid payment signature rejection | Tampered signature on `POST /api/orders/verify` returns `400`, inserts `0` orders, and queues `0` printer jobs. |
| `3 & 5b` | Raw-body Razorpay webhook, failure handling & deduplication | Missing/tampered `x-razorpay-signature` returns `401`; valid raw-body HMAC processes `payment.failed`, sets `payment_status = 'failed'`, dispatches `0` print jobs, and safely deduplicates replay with identical `x-razorpay-event-id`. |
| `6` | Authenticated printer endpoints & outlet isolation | Unauthenticated or wrong-key `/api/v1/printer/*` and `/api/orders/unprinted` fail with `401`. Outlet B printer (`x-printer-outlet-ids`) receives `0` TBH Outlet A jobs and receives `403 FORBIDDEN_OUTLET` when marking Outlet A printed. Socket.IO middleware rejects unauthorized connections and joins authorized `outlet:<id>` rooms. |
| `7` | Order lookup authorization & secret redaction | Another customer JWT is blocked (`403 FORBIDDEN_ORDER_ACCESS`); owning customer retrieves order (`200`) with `order_token` redacted. |
| `8 & 9` | Brand isolation & Outlet isolation (RBAC) | Bawaal Brand Admin receives `403` querying or transitioning TBH orders. TBH Outlet A Manager receives `403` querying TBH Outlet B orders. Cross-brand product inside TBH `/api/v1/cart/quote` fails `400`. Outlet A manager succeeds (`200`) transitioning Outlet A order to `preparing`. |
| `11` | Global Offer eligibility server-side enforcement | `TBH20` calculates `8400` paise discount on TBH Outlet A (`200`), is rejected with `400 OFFER_INELIGIBLE` on excluded TBH Outlet B, and `EXPIRED50` is rejected (`400`). |
| `12` | MongoDB-to-PostgreSQL migration transform | `transformMongoOrderToPostgresRecords` preserves `TBH-0042` `order_number`, `order_token`, historical INR-to-paise amounts (`68000` subtotal, `3400` GST, `71400` total), `order_items`, `payment_transactions`, and `printed` status deterministically and idempotently. |

---

## 3. Defects Caught & Fixed During Testing

1. **Zod v4 PostgreSQL Seed UUID Compatibility (`middleware/validateOrder.js`):** Zod v4's built-in `.uuid()` enforces RFC-4122 version/variant nibble bits, which rejected valid PostgreSQL deterministic UUIDs (such as `20000000-0000-0000-0000-000000000001`). Replaced with `PG_UUID_REGEX` (`/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`) and updated `z.record(z.string(), z.unknown())` for Zod v4 compatibility.
2. **Express Rate Limit Import (`middleware/rateLimit.js`):** Updated to named `{ rateLimit }` import for clean startup.
3. **In-Memory Request Stream Socket Stub (`tests/backend.test.js`):** Used `stream.PassThrough` for `req.socket` so Node v26 `http.IncomingMessage.prototype._destroy` cleanly closes test streams in sandboxed environments without local loopback TCP sockets.

---

## 4. Known Non-Blocking Test Boundaries

- Live Supabase cloud PostgreSQL queries (`SupabaseRepository`) and live MongoDB Atlas cursor scans (`runMigration`) require network/cloud credentials and were kept offline inside this Phase 3 unit/integration test harness. Full live smoke tests will run after environment population and deployment approval.
