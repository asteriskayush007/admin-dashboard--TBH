# FoodOps — Management Demonstration Script & Verification Runbook

**Architecture Demonstrated:**  
`TBH Web (:5173)` + `Bawaal Web (:5174)` + `Crave It Web (:5176)` + `Admin PWA (:4173)` + `React Native (:8081)` → **Central Express API (`:5001`)** → **Supabase PostgreSQL (`fuoztaohourqtmpasida`)**

---

## 1. Exact Local Startup Commands (All Aligned to Port `5001`)

Open separate terminals from workspace root `/Users/anshyadav/Desktop/TheBriyaniHeritageApp`:

```bash
# Terminal 1 — Central Express Backend (port 5001)
cd biryani-heritage-takeaway-website/backend
npm start
# Expected: Express listening on http://localhost:5001
```

```bash
# Terminal 2 — Admin Dashboard PWA (port 4173)
cd admin-dashboard
npm run dev -- --port 4173
# Open: http://localhost:4173/integration-status
```

```bash
# Terminal 3 — The Biryani Heritage Website (port 5173)
cd biryani-heritage-takeaway-website
npm run dev -- --port 5173
# Open: http://localhost:5173
```

```bash
# Terminal 4 — The Bawaal Food Website (port 5174)
cd BawaalFood4
npm run dev -- --port 5174
# Open: http://localhost:5174
```

```bash
# Terminal 5 — Crave It Website (port 5176)
cd CraveIt
npm run dev -- --port 5176
# Open: http://localhost:5176
```

```bash
# Terminal 6 — React Native App (optional web/device Metro on port 8081)
npx expo start --port 8081
```

---

## 2. Automated Pre-Demo Verification (Safe Test Harness — Zero Production Writes)

Before presenting, verify the complete 26-test cross-application suite cleanly in-process (`InMemoryPlatformRepository`):

```bash
cd biryani-heritage-takeaway-website/backend
npm test
```

Verifies:
- `GET /health`, `GET /api/health/database` (including fail-closed `503` check when unconfigured), `GET /api/integration/status`
- Shared `GET /api/brands`, `GET /api/brands/:brandSlug/outlets`, `GET /api/brands/:brandSlug/menu` across `tbh`, `bawaal`, `crave-it`
- Safe labelled order lifecycle (`POST /api/orders` → Admin lookup → status transition → `GET /api/orders`)
- Cross-brand `403` isolation and independent Global Offers targeting

---

## 3. Live Management Demo Walkthrough (Once Live Test/Staging DB Is Populated)

> [!CAUTION]
> **Only run live order creation when Express `backend/.env` connects to an explicitly initialized database with non-production `TEST-DEMO` outlets/items and Razorpay Test Mode (`rzp_test_*`). Never place fake orders on live production outlets.**

### Step 1 — Show Live Infrastructure Health in Admin PWA
1. Open `http://localhost:4173/integration-status`.
2. Click **Refresh Live Checks**:
   - **Central Express API** reads live `GET /health`.
   - **Supabase PostgreSQL** reads live `GET /api/health/database` (shows real latency + active brand count when connected, or real `BLOCKED`/`503` reason when unconfigured — never faked green).
   - **Brand Connectivity Cards** display live outlet/category/product counts per brand (`tbh`, `bawaal`, `crave-it`).
3. Click **Run Live Endpoint Probes** to execute live HTTP checks against `/api/brands`, outlets/menus for all three brands, and RBAC-guarded `/api/v1/admin/orders`.

### Step 2 — Safe Labelled Order Lifecycle Test (CLI or Brand Storefront)
Use an explicit **`TEST-DEMO-*`** idempotency key and Razorpay Test Mode / COD so records are unambiguously identifiable:

```bash
# Example safe API lifecycle check (requires valid customer JWT + live seeded outlet/product IDs)
curl -s http://localhost:5001/api/brands | jq '.data[] | {slug, name}'
curl -s http://localhost:5001/api/brands/tbh/outlets | jq '.data[0] | {id, code, name}'
curl -s http://localhost:5001/api/brands/bawaal/outlets | jq '.data[0] | {id, code, name}'
curl -s http://localhost:5001/api/brands/crave-it/outlets | jq '.data[0] | {id, code, name}'
```

Place one labelled test order per brand (`idempotencyKey: "TEST-DEMO-TBH-001"`, `"TEST-DEMO-BWL-001"`, `"TEST-DEMO-CRV-001"`):
1. Verify order appears immediately in Admin Dashboard → **Order Management** (`/orders`) for that brand only.
2. Transition status (`confirmed` → `preparing` → `ready`) using the Admin API/UI.
3. Confirm updated status appears immediately on the customer storefront tracking / `GET /api/orders`.
4. Confirm a brand-scoped admin for `bawaal` receives `403` when requesting `tbh` orders.

### Step 3 — Safe Test Record Cleanup Instructions (Strict)
Remove ONLY explicitly labelled `TEST-DEMO-*` orders after the live demonstration (never touch real orders or MongoDB):

```sql
-- Inspect first (READ-ONLY) before deleting any demo record
SELECT id, order_number, brand_id, idempotency_key, status, placed_at
FROM public.orders
WHERE idempotency_key LIKE 'TEST-DEMO-%';

-- Targeted cleanup of labelled demo orders ONLY (cascades order_items, order_status_history, printer_jobs)
DELETE FROM public.orders
WHERE idempotency_key LIKE 'TEST-DEMO-%';
```
