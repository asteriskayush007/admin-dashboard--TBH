# Phase 7 Data Migration & Reconciliation Report

**Migration Script:** [migrateMongoToSupabase.js](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/biryani-heritage-takeaway-website/backend/scripts/migrateMongoToSupabase.js)  
**Test Suite:** [phase7_migration.test.js](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/biryani-heritage-takeaway-website/backend/tests/phase7_migration.test.js)  
**Cutover Status:** **READY FOR APPROVAL — NOT YET EXECUTED ON PRODUCTION.** Zero MongoDB records were altered or deleted. Zero database credentials or private customer PII appear in any logs or artifacts.

---

## 1. Preserved Historical Fields & Transformation Rules

| Legacy MongoDB Field | Target PostgreSQL Table & Column | Validation & Transformation Rule |
| :--- | :--- | :--- |
| `orderId` (`TBH-xxxx`) | `orders.order_number` + deterministic UUID `orders.id` | Validated non-empty & unique in source; duplicate `orderId` fails validation into `rejected` log. |
| `orderToken` | `orders.order_token` | Preserved verbatim (deterministic fallback only when absent) so existing customer "My Orders" lookup tokens continue working. |
| `phone`, `customerName`, `email` | `customers` + `orders.address_snapshot` | 10-digit Indian phone numbers normalized to `+91XXXXXXXXXX`; existing Supabase OTP customer UUID preserved via `resolveOrCreateCustomer` lookup on `phone` before order insert. |
| `razorpayOrderId`, `paymentId`, `signature`, `paid` | `payment_transactions` | Preserved on `provider = 'razorpay'`; `paid: true` missing `paymentId` or duplicate `paymentId` is rejected and logged for manual reconciliation. |
| `items[]` | `order_items` | Preserves `product_name_snapshot`, `portion_snapshot` (`half`/`full`), historical `unit_price_paise` (`Math.round(price * 100)`), `quantity`, `line_total_paise`. |
| `subtotal`, `gst`, `total` | `orders` (`*_paise`) | Preserves exact integer paise totals (`subtotal_paise`, `tax_paise`, `total_paise`). Validates `itemsSum == subtotal` and `subtotal + gst == total` within `100` paise rounding tolerance. |
| `printed`, `createdAt`, `updatedAt` | `orders` & `printer_jobs` | Preserves ISO timestamps (`placed_at`, `updated_at`) and print status (`printed` → `printer_jobs.status = 'printed'`, unprinted → `'queued'`). |
| `counters` (`_id: 'orderId'`) | `brands.order_seq` | Monotonically aligned to `Math.max(currentBrandSeq, mongoMaxSeq, max(TBH-<n>))` so new Supabase orders never collide on `TBH-xxxx`. |

---

## 2. Error Handling & Anti-Silent-Drop Guarantees

- **Zero Silent Failures:** Upgraded all Supabase target writes (`customers`, `orders`, `order_items`, `payment_transactions`, `printer_jobs`, `brands.order_seq`) to check `{ error }` and surface/halt failed upserts cleanly instead of ignoring errors.
- **Rejected Records Quarantine:** Any source document failing field validation, uniqueness checks, financial total balance, or database constraint enforcement is excluded from silent skip and written to `reconciliation-logs/rejected_records_<timestamp>.json` (gitignored) with redacted phone masks (`******1513`), `orderId`, `paymentId`, and explicit failure reasons for operator reconciliation.

---

## 3. Source-vs-Target Reconciliation Verification (`reconcileSourceAndTarget`)

Both CLI `--verify` (`npm run verify:migration`) and the automated test suite check:
1. **Total source documents vs. valid migrated orders & rejected count.**
2. **Missing or duplicate `order_number` rows in PostgreSQL.**
3. **Unique customer phone count vs. unique matched `orders.customer_id`.**
4. **Payment reference parity (`provider_payment_id`) & duplicates.**
5. **Sum of `sourceTotalPaiseSum` vs. `targetTotalPaiseSum` (`totalPaiseDelta === 0`).**
6. **Foreign key & scope checks:** zero `brandMismatchCount`, zero `outletMismatchCount`, zero orphaned `order_items` / `payment_transactions` / `printer_jobs`, and `brands.order_seq >= expectedMinSeq`.

---

## 4. Pre-Cutover Test Results

- **Command:** `cd biryani-heritage-takeaway-website/backend && npm test`
- **Result:** **21 passed, 0 failed, 0 skipped across 5 suites (`1526.09 ms`)**:
  - Phase 3 Core Backend Suite (`9/9` pass)
  - Phase 4 Admin Operations & RBAC Suite (`5/5` pass)
  - Phase 5 Customer Websites Isolation & Checkout Suite (`3/3` pass)
  - Phase 6 React Native App & Payment Bridge Suite (`1/1` pass)
  - Phase 7 Migration Validation, Phone Normalization, OTP Customer Reuse, Idempotency & Reconciliation Suite (`3/3` pass)

*Note: Production MongoDB Atlas counts and live hosted Supabase PostgreSQL counts will be populated dynamically in `reconciliation-logs/reconciliation_<timestamp>.json` when `--export`, `--apply`, and `--verify` execute during the approved cutover maintenance window.*
