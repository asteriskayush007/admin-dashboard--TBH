# Payment & Webhook Security Flow (Phase 3)

All monetary calculations, Razorpay order initialization, signature checks, and webhook ingestion run exclusively inside the centralized Express server (`modules/orders/orderService.js`, `modules/payments/paymentService.js`, `utils/crypto.js`, `utils/pricing.js`). Client-submitted prices, totals, or payment success booleans are never trusted.

---

## 1. Per-Brand Payment Configuration

Each brand resolves its own Razorpay credentials on the server via `getBrandRazorpayCredentials(brandSlug)` (`config/env.js`):
- Override pattern: `RAZORPAY_KEY_ID_<SLUG>`, `RAZORPAY_KEY_SECRET_<SLUG>`, `RAZORPAY_WEBHOOK_SECRET_<SLUG>` (e.g., `_TBH`, `_BAWAAL`, `_CRAVE_IT`).
- Default fallback: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
- Public config endpoint `GET /api/v1/brands/:brandSlug/config` exposes **only** `publicKeyId`, `codEnabled`, `upiEnabled`, and `cardEnabled`. `keySecret` and `webhookSecret` remain strictly in server memory.

---

## 2. Authoritative End-to-End Razorpay Flow

```mermaid
sequenceDiagram
  autonumber
  participant C as Client App / Web
  participant E as Express API
  participant DB as Supabase PostgreSQL
  participant R as Razorpay API
  participant P as Printer / Email

  C->>E: POST /api/v1/orders (items, brandSlug, outletId, idempotencyKey)
  E->>DB: Fetch brand, outlet, variants, addons, availability, offer, loyalty
  E->>E: Compute integer-paise subtotal, tax, delivery, discount, total
  alt Duplicate idempotencyKey found
    E-->>C: 200 OK (existing order + payment tx)
  else New order
    E->>R: orders.create({ amount: totalPaise, currency: "INR", receipt })
    E->>DB: Insert orders (status=pending, payment_status=pending) + payment_transactions
    E-->>C: 201 Created ({ order, orderToken, razorpay })
  end

  C->>R: Complete Razorpay Checkout popup
  C->>E: POST /api/v1/payments/razorpay/verify (order_id, payment_id, signature)
  E->>E: timingSafeEqual HMAC-SHA256(razorpay_order_id|razorpay_payment_id, keySecret)
  alt Invalid Signature
    E->>DB: Record failed payment_transactions, update payment_status=failed
    E-->>C: 400 INVALID_PAYMENT_SIGNATURE (zero printer dispatch)
  else Duplicate payment_id already paid
    E-->>C: 200 OK ({ alreadyVerified: true })
  else Valid Signature
    E->>DB: Upsert paid tx, promote order -> confirmed, credit loyalty_ledger (idempotent)
    E->>P: Emit Socket.IO 'new-order' to outlet:<outlet_id> + Send SMTP receipt
    E-->>C: 200 OK ({ alreadyVerified: false, order })
  end
```

---

## 3. Webhook Verification & Replay Protection

Endpoint: `POST /api/v1/payments/razorpay/webhook/:brandSlug?`

1. **Exact Wire Bytes:** `app.js` configures `express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } })` so HMAC validation runs over the untouched wire buffer (`req.rawBody`), never re-serialized JSON.
2. **Constant-Time Signature Check:** `verifyRazorpayWebhookSignature` computes `HMAC-SHA256(rawBody, brandWebhookSecret)` and validates equality via `crypto.timingSafeEqual` (hex length + buffer equality). Missing or tampered `x-razorpay-signature` headers return `401 INVALID_WEBHOOK_SIGNATURE`.
3. **Deduplication:** `payment_webhook_events` records `(provider, event_id)` (using `x-razorpay-event-id` or SHA-256 of raw body). Duplicate webhook deliveries return `{ received: true, duplicate: true }` with `200 OK` without re-triggering side effects.
4. **Supported Events:**
   - `payment.captured`: Marks transaction & order `paid`/`confirmed`, credits loyalty ledger, and dispatches printer/email only if the order was not already processed.
   - `payment.failed`: Marks transaction & order `failed` and guarantees zero printer dispatch.
