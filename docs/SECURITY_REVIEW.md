# Phase 8 Comprehensive Security Review

**Reviewer Role:** Security Engineer & Principal Architect  
**Scope:** Express API (`biryani-heritage-takeaway-website/backend/`), Supabase SQL/RLS Migrations (`admin-dashboard/supabase/migrations/`), Admin PWA (`admin-dashboard/`), Three Customer Websites (`biryani-heritage-takeaway-website/`, `BawaalFood4/`, `CraveIt/`), and Main React Native App (`src/`).

---

## 1. Security Control Matrix

| Control Area | Verification Evidence | Status |
| :--- | :--- | :--- |
| **Supabase Row Level Security (RLS)** | Migrations `202612120007` (`89` policy/RLS directives) and `202612130011` (`23` policy/RLS hardening directives) enable RLS on all tenant/customer/payment/admin tables and enforce server helper checks (`is_super_admin`, brand/outlet assignment scoping, customer ownership). | **VERIFIED IN SQL** |
| **Authentication & Token Integrity** | Customer Phone OTP & Admin sign-in use Supabase Auth (`auth/v1/otp`, `auth/v1/verify`). Backend validates Bearer JWTs via `verifySupabaseUserJwt` (`middleware/auth.js`) and never allows self-assignment of admin roles. | **PASS** |
| **RBAC Authorization** | All `/api/v1/admin/*` and `/api/v1/offers` management endpoints require `requirePermission(code, { scope })` (`brand` / `outlet` / `none`). Customer tokens are rejected with `403 FORBIDDEN_PERMISSION`. | **PASS** |
| **API Validation (Zod)** | Request bodies are schema-validated via `middleware/validateOrder.js` (`cartQuoteSchema`, `createV1OrderSchema`, `verifyRazorpayV1Schema`, `orderTransitionSchema`, `offerUpsertSchema`, `soldOutToggleSchema`). Unhandled Zod errors map cleanly to `400 VALIDATION_ERROR`. | **PASS** |
| **Payment Signature & Webhook Safety** | `utils/crypto.js` verifies Razorpay client & webhook HMAC-SHA256 using `crypto.timingSafeEqual`. `app.js` captures exact `req.rawBody` Buffer for webhooks. `paymentService.js` + `webhookEvents` deduplicate repeated deliveries. Clients never mark Paid without server verification. | **PASS** |
| **Rate Limiting & DoS Bounds** | `middleware/rateLimit.js` configures `publicLimiter` (`180/min`), `authLimiter` (`40/15min`), `checkoutLimiter` (`60/5min`), `adminLimiter` (`240/min`). JSON body size capped at `1mb` (`app.js`). | **PASS** |
| **CORS & Origin Isolation** | `app.js` enforces an explicit origin allowlist (`allowedOrigins`). `middleware/brandContext.js` locks pinned website origins to their brand (`FORBIDDEN_CROSS_BRAND_ORIGIN`). | **PASS** |
| **Customer PII & Secret Hygiene** | Kitchen Staff sees masked phone numbers & redacted street addresses (`shapeAdminOrder` in `admin.routes.js`). `brand_payment_settings` never exposes `keySecret` or `webhookSecret` to frontends. `.env`, `migration-backups/`, and `reconciliation-logs/` are gitignored. | **PASS** |
| **Audit Logging** | Sensitive mutations (`TRANSITION_ORDER_STATUS`, Sold Out toggles, Menu CRUD, Offer updates, Staff changes) write structured records via `repository.writeAuditLog`. | **PASS** |
| **Client Bundle Secret Audit** | Automated `grep` scan across `src/`, all 3 web `src/` folders, `admin-dashboard/src/`, and all compiled `dist/` bundles confirmed **zero** occurrences of `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, or `PRINTER_API_KEY`. | **PASS** |

---

## 2. Deployment Hardening Recommendations (DevOps Pre-Flight)

1. **Reverse Proxy Header (`trust proxy`):** If hosting Express behind Nginx, Cloudflare, Railway, or Render, enable `app.set('trust proxy', 1)` in production so `express-rate-limit` hashes the true client IP (`X-Forwarded-For`) rather than the load balancer IP.
2. **Credential Rotation Hygiene:** As noted in Phase 0, rotate any legacy `.env` credentials (`MONGODB_URI`, SMTP passwords, legacy Razorpay keys) that existed inside historical ZIP archives before switching production DNS.
3. **Database RLS Integration Execution:** Execute Supabase SQL migrations `0001`–`0012` sequentially against the hosted Supabase project and verify `pg_policies` + non-privileged JWT cross-tenant test queries in staging before opening live traffic.
