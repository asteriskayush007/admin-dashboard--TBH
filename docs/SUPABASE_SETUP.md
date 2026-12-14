# Phase 2 — Supabase Project Foundation & Environment Setup

**Approved Supabase Project Reference:** Existing Admin Dashboard configuration (`project_id = "fuoztaohourqtmpasida"` in `admin-dashboard/supabase/config.toml`)  
**Scope:** Shared PostgreSQL, Auth, and Storage foundation across **The Biryani Heritage Website**, **The Bawaal Food Website (`BawaalFood4`)**, **Crave It Website**, **React Native Customer App**, **Admin Dashboard PWA**, and the **Central Express Backend (`biryani-heritage-takeaway-website/backend/`)**.

---

## 1. Existing Project Verification & Config Alignment

- Inspected `admin-dashboard/.env.example` and `admin-dashboard/supabase/config.toml`. A valid hosted Supabase URL and public publishable key (`sb_publishable_*`) were already supplied by the workspace owner in `admin-dashboard/.env.example`.
- Per Phase 2 instructions, **no new Supabase project was created**; all five frontend applications and the Express backend configuration were aligned to this single approved project reference.
- Updated `admin-dashboard/supabase/config.toml` (`project_id`, `file_size_limit = "5MiB"`, `enable_anonymous_sign_ins = false`, `minimum_password_length = 8`, and `additional_redirect_urls` covering ports `4173`, `5173`, `5174`, `5175`, and `8081`).

---

## 2. Environment Configuration Across All 5 Projects (Secrets Protected)

| Project | Ignored Runtime Env File | Placeholder Template (Committed) | Public vs. Server-Only Variables |
| :--- | :--- | :--- | :--- |
| **Admin Dashboard PWA** (`admin-dashboard/`) | `.env` | `admin-dashboard/.env.example` | Public only: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_CENTRAL_API_URL` |
| **React Native Customer App** (workspace root) | `.env` | `.env.example` | Public only: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_BACKEND_URL` |
| **TBH Website** (`biryani-heritage-takeaway-website/`) | `.env` | `biryani-heritage-takeaway-website/.env.example` | Public only: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_BACKEND_URL`, `VITE_RAZORPAY_KEY_ID`, `VITE_EMAILJS_*` |
| **The Bawaal Food Website** (`BawaalFood4/`) | `.env` | `BawaalFood4/.env.example` | Public only: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_BACKEND_URL`, `VITE_RAZORPAY_KEY_ID` |
| **Crave It Website** (`CraveIt/`) | `.env` | `CraveIt/.env.example` | Public only: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_BACKEND_URL`, `VITE_RAZORPAY_KEY_ID` |
| **Central Express Backend** (`biryani-heritage-takeaway-website/backend/`) | `.env` *(existing secrets preserved)* | `biryani-heritage-takeaway-website/backend/.env.example` | Server-only: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `PRINTER_API_KEY`, `SMTP_PASSWORD` |
| **Electron Printer App** (`biryani-heritage-takeaway-website/printer-app/`) | `.env` | `biryani-heritage-takeaway-website/printer-app/.env.example` | Machine-only: `BACKEND_URL`, `PRINTER_API_KEY` |

---

## 3. `.gitignore` Hardening & Template Sanitization

- **Root `.gitignore`**: Added `.env`, `.env.*`, and `!.env.example` (previously ignored only `.env*.local`, leaving `backend/.env` exposed to accidental commits).
- **`admin-dashboard/.gitignore`**: Added `.env.*` + `!.env.example`.
- **`biryani-heritage-takeaway-website/.gitignore` & `CraveIt/.gitignore`**: Created clean ignore files blocking `node_modules/`, `dist/`, `.env`, and `.env.*` while allowing `!.env.example`.
- **Sanitized `.env.example` Templates**: Replaced real Supabase config in `admin-dashboard/.env.example` and real `RAZORPAY_KEY_ID` in `backend/.env.example` with safe placeholder values only.
- **No `SERVICE_ROLE` Key in Frontends**: Verified zero `SUPABASE_SERVICE_ROLE_KEY` references in any Vite bundle (`VITE_*`) or React Native bundle (`EXPO_PUBLIC_*`). Note: `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env` is left empty with an instructional comment until the operator injects it securely in server hosting env / `.env`.
