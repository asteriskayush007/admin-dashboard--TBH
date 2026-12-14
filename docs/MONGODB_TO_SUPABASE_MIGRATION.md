# MongoDB to Supabase PostgreSQL Migration Guide (Phase 3)

**Migration Script:** `biryani-heritage-takeaway-website/backend/scripts/migrateMongoToSupabase.js`  
**Legacy Models Preserved Read-Only:** `biryani-heritage-takeaway-website/backend/models/Order.js` (`Order`, `Counter`) and `config/db.js`  
**Status:** Script implemented & verified against unit transformation tests. **Production cutover has NOT been executed; zero MongoDB records have been modified or deleted.**

---

## 1. Design Principles

1. **Non-Destructive & Repeatable:** Reads MongoDB `Order` and `counters` (`_id: 'orderId'`) in read-only mode. Uses `deterministicUuid()` (`utils/crypto.js`) so running the script twice never inserts duplicate rows.
2. **Preserve Historical Financials:** Never recalculates historical MongoDB totals from current Supabase menu prices. Converts legacy rupee numbers (`subtotal`, `gst`, `total`, `item.price`) directly into integer paise (`Math.round(val * 100)`).
3. **Preserve Order Numbers & Lookup Tokens:** Keeps existing `TBH-xxxx` `order_number`, `order_token`, `razorpayOrderId`, `paymentId`, timestamps (`placed_at`, `updated_at`), and print status (`printed`).
4. **Sequence Alignment:** Updates `brands.order_seq` for TBH to the maximum seen `Counter.seq` or `TBH-<n>` number so post-cutover PostgreSQL orders continue seamlessly without colliding on `TBH-xxxx`.

---

## 2. Field Mapping Summary (`transformMongoOrderToPostgresRecords`)

| MongoDB `Order` Field | PostgreSQL Target Table | PostgreSQL Column / Value |
| :--- | :--- | :--- |
| `orderId` (`TBH-0042`) | `orders`, `printer_jobs` | `order_number` / `payload_snapshot.orderId` + deterministic UUID `id` |
| `orderToken` | `orders` | `order_token` |
| `phone`, `customerName`, `email` | `customers` + `orders.address_snapshot` | Upserted on `phone`; snapshot preserved verbatim |
| `takeawayTime`, `note` | `orders` | `takeaway_slot`, `delivery_instruction`, `fulfillment_type = 'takeaway'` |
| `subtotal`, `gst`, `total` (INR) | `orders` | `subtotal_paise`, `tax_paise`, `total_paise` (`* 100`), `discount_paise = 0` |
| `items[]` | `order_items` | `product_name_snapshot`, `portion_snapshot` (`half`/`full`), `unit_price_paise`, `quantity`, `line_total_paise` |
| `razorpayOrderId`, `paymentId`, `paid` | `payment_transactions` | `provider = 'razorpay'`, `status = paid ? 'paid' : 'pending'`, `signature_verified = paid` |
| `printed` | `orders` + `printer_jobs` | `orders.status = printed ? 'delivered' : 'confirmed'`; `printer_jobs.status = printed ? 'printed' : 'queued'`, `attempts = printed ? 1 : 0` |
| `createdAt`, `updatedAt` | All target rows | Preserved ISO-8601 timestamps |

---

## 3. Execution Runbook (Safe Cutover Procedure)

> [!IMPORTANT]
> Do not execute `--apply` or remove `MONGODB_URI` / legacy Mongoose files until Supabase schema migrations (`202612130010`–`0012`) are applied and seed `brands` (`tbh`) + initial `outlets` rows exist in the target Supabase PostgreSQL project.

```bash
cd biryani-heritage-takeaway-website/backend

# Step 1: Dry-run check (read-only from MongoDB, zero writes to Supabase)
npm run migrate:mongo

# Step 2: Execute idempotent backfill when approved for cutover window
node scripts/migrateMongoToSupabase.js --apply
```

After `--apply`:
1. Verify row counts between MongoDB `orders.countDocuments()` and PostgreSQL `SELECT count(*) FROM orders WHERE brand_id = ...`.
2. Verify `brands.order_seq` matches the highest historical `TBH-xxxx` sequence number.
3. Keep MongoDB Atlas backup snapshot intact for at least 30 days after DNS cutover before retiring the legacy cluster.
