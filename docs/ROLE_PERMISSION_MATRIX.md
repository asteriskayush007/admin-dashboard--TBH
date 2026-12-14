# Phase 1 — Role & Permission Matrix (`RBAC`)

This matrix defines access governance across **Super Admin**, **Brand Admin**, **Outlet Manager**, **Kitchen Staff**, **Offer Manager**, and **Customer**. Authorization is enforced strictly server-side via PostgreSQL RBAC tables (`roles`, `permissions`, `role_permissions`, `user_brand_access`, `user_outlet_access`) and verified inside both Express middleware and Supabase RLS policies.

---

## 1. Role Definitions & Scope Boundaries

| Role Code | Scope Boundary | Operational Responsibility |
| :--- | :--- | :--- |
| **`super_admin`** | Global (`is_all_brands = true`) | Full platform governance across TBH, The Bawaal Food, Crave It, Global Offers, payment gateway config, role assignments, and audit logs. |
| **`brand_admin`** | Assigned `brand_id`(s) via `user_brand_access` | Full control over all outlets, menus, categories, offers targeted to their brand, order oversight, payments, staff, and analytics within their brand only. |
| **`outlet_manager`** | Assigned `(brand_id, outlet_id)`(s) via `user_outlet_access` | Daily operations for assigned outlet(s): order transitions, Sold Out toggles, inventory/reorders, outlet operating hours, outlet staff roster. Zero access to other brands or unassigned outlets. |
| **`kitchen_staff`** | Assigned `(brand_id, outlet_id)`(s) via `user_outlet_access` | Kitchen display queue (`confirmed` -> `preparing` -> `ready`), thermal reprint triggers, and instant item Sold Out toggles for their assigned outlet only. Zero access to financial, refund, or global settings. |
| **`offer_manager`** | Independent / Cross-Brand (`offers:manage`) | Manages **Global Offers** across TBH, The Bawaal Food, and Crave It without requiring outlet-workspace selection; can read brands/outlets/catalog targets solely for configuring offer eligibility. Zero access to PII orders, payments, or refunds. |
| **`customer`** | Own `customers.auth_user_id = auth.uid()` | Reads public catalogs/outlets/applicable offers; reads/writes own `customers`, `customer_addresses`, `customer_favorites`, and places/tracks own orders. Zero access to other patrons or admin endpoints. |

---

## 2. Permission Matrix

Legend: `All` = Platform-wide | `Brand` = Assigned `brand_id` | `Outlet` = Assigned `outlet_id` | `Own` = `auth.uid()` owned | `—` = Denied

| Capability / Permission Code | Super Admin | Brand Admin | Outlet Manager | Kitchen Staff | Offer Manager | Customer |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **`brands:view` / `:manage`** | All / All | Brand / Brand (settings) | Brand (read) / — | Brand (read) / — | All (read target list) / — | Public active |
| **`outlets:view` / `:manage`** | All / All | Brand / Brand | Outlet / Outlet (hours) | Outlet (read) / — | All (read target list) / — | Public active |
| **`menu:view`** (Categories, Products, Variants, Addons, Images) | All | Brand | Outlet's Brand | Outlet's Brand | All (targets only) | Public active |
| **`menu:manage`** (Create/Edit/Archive Menu Items & Pricing) | All | Brand | — | — | — | — |
| **`availability:manage`** (Sold Out Toggle & Reason) | All | Brand | Outlet | Outlet | — | — |
| **`inventory:view` / `:manage`** (Stock & Reorders) | All | Brand | Outlet | Outlet (read) | — | — |
| **`orders:view`** (Order Headers, Items, Timeline) | All | Brand | Outlet | Outlet (prep fields) | — | Own (`customer_id`) |
| **`orders:manage`** (Transition Order Status) | All | Brand | Outlet | Outlet (`preparing`/`ready`) | — | — |
| **`printer:dispatch`** (View Queue / Reprint Ticket) | All | Brand | Outlet | Outlet | — | — |
| **`payments:view`** (Transactions & Gateway Public Settings) | All | Brand | Outlet (read summary) | — | — | Own (`payment_status`) |
| **`payments:manage` / `payments:refund`** | All | Brand (Read + Refund) | — | — | — | — |
| **`offers:view` / `:manage`** (Independent Global Offers) | All | Targeted Brand (read) / Brand-scoped only* | — | — | All / All | Public active |
| **`customers:view`** | All | Brand | Outlet (delivery contact on orders) | — | — | Own |
| **`analytics:view`** (Revenue, AOV, Offer Redemptions) | All | Brand | Outlet | — | Offer performance only | — |
| **`staff:view` / `:manage`** | All | Brand | Outlet | — | — | — |
| **`settings:manage`** (Tax, Gateway Secret Aliases, Global Config) | All | Brand (non-secret) | — | — | — | — |
| **`rbac:manage` / `audit:view`** | All | — / Brand (read) | — | — | — | — |

*\*Note: `brand_admin` can create/edit offers ONLY if all targets belong exclusively to their `brand_id`; cross-brand offers and `all_brands = true` campaigns are restricted to `super_admin` and `offer_manager`.*

---

## 3. Anti-Escalation Safeguards

1. **No Self-Granting `super_admin`**: Database `BEFORE INSERT OR UPDATE` triggers on `user_brand_access` and `user_outlet_access` verify that the acting `auth.uid()` already holds an active `super_admin` grant (or executes as backend `service_role`), blocking any self-promotion even if an operator obtains an API token.
2. **Express + Database Dual Enforcement**: Even though the central Express API uses a server-side Supabase client to orchestrate checkout, payments, and printer operations, admin user requests must still pass explicit permission + `(brand_id, outlet_id)` verification in Express middleware **and** carry caller authorization context or enforce scoped predicates so direct Supabase REST calls cannot bypass rules.
3. **Never Trust Frontend Scope Parameters**: Selecting `"Crave It"` in a React UI dropdown sends `brandId` in a request, which the server checks against `can_access_brand(auth.uid(), requested_brand_id)` before returning or modifying any data.
