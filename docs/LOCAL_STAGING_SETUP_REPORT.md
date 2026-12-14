# Local Staging Environment Setup & Application Compatibility Report

**Report Date:** 2026-12-13  
**Target:** Isolated local Supabase / PostgreSQL development runtime + local staging env strategy for all 6 applications  
**Overall Verdict:** **BLOCKED (Docker & Supabase CLI Runtime Unavailable in Sandbox) / PASS (Non-Destructive Multi-App Env Compatibility)**

---

## 1. Local Supabase & PostgreSQL Runtime Availability Check (Step 3)

| Prerequisite | Binary / Tool Checked | Observed Output | Status |
| :--- | :--- | :--- | :--- |
| **Supabase CLI** | `which supabase` | `supabase not found` (also `admin-dashboard/supabase/.temp/` absent) | **BLOCKED** |
| **Docker Engine** | `/Applications/Docker.app/Contents/Resources/bin/docker` + `docker info` | Socket/config denied in sandbox: `open /Users/anshyadav/.docker/config.json: operation not permitted`; `connect /var/run/docker.sock: operation not permitted` | **BLOCKED** |
| **Fallback PostgreSQL 18 (`initdb`)** | `/Library/PostgreSQL/18/bin/initdb -D /tmp/pg_local_verify` | `FATAL: could not create shared memory segment: Operation not permitted` (`shmget`), cluster auto-removed; `/tmp:5432 - no response` | **BLOCKED** |
| **Hosted Production Isolation** | Fallback policy check | Per Step 2 & Step 3 rules, hosted `fuoztaohourqtmpasida` (`main` PRODUCTION) was **NOT** used as a substitute | **PASS** |

---

## 2. Application Compatibility for Separate Local Staging Environments (Step 5)

Verified `.gitignore`, bundler env loading, and backend env loading across all 6 components so local staging can run cleanly **without** modifying or overwriting production `.env` configurations:

| Application | Ignored Env Patterns Verified | Local Staging Override Strategy (Preserves `.env`) | Compatibility Status |
| :--- | :--- | :--- | :--- |
| **Admin Dashboard PWA** (`admin-dashboard/`) | `.env`, `.env.*`, `.env*.local`, `!.env.example` | Run `npx vite --mode localstaging` reading `admin-dashboard/.env.localstaging` (`VITE_SUPABASE_URL=http://127.0.0.1:54321`, local anon key, `VITE_CENTRAL_API_URL=http://localhost:5001`) | **PASS** |
| **TBH Website** (`biryani-heritage-takeaway-website/`) | `.env`, `.env.*`, `!.env.example` | Run `npx vite --mode localstaging` reading `.env.localstaging` with local Supabase + `VITE_BACKEND_URL=http://localhost:5001` | **PASS** |
| **The Bawaal Food Website** (`BawaalFood4/`) | `.env`, `.env.*`, `!.env.example` | Run `npx vite --mode localstaging` reading `.env.localstaging` with local Supabase + `VITE_BACKEND_URL=http://localhost:5001` + `VITE_BRAND_SLUG=bawaal` + `VITE_RAZORPAY_KEY_ID` | **PASS** |
| **Crave It Website** (`CraveIt/`) | `.env`, `.env.*`, `!.env.example` | Run `npx vite --mode localstaging` reading `.env.localstaging` with local Supabase + `VITE_BACKEND_URL=http://localhost:5001` + `VITE_BRAND_SLUG=crave-it` + `VITE_RAZORPAY_KEY_ID` | **PASS** |
| **React Native App** (`src/`) | `.env`, `.env.*`, `!.env.example` | Expo loads `.env.local` automatically ahead of `.env` (`EXPO_PUBLIC_SUPABASE_URL`, Android `10.0.2.2` backend URL rewrite already built into [supabaseClient.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/lib/supabaseClient.ts#L16-L27)) — use matching backend port (`5001` instead of occupied `:5000`) | **PASS** |
| **Central Express Backend** (`biryani-heritage-takeaway-website/backend/`) | Covered by root `.gitignore` `.env.*` | Node `v22.23.1` supports `node --env-file=.env.localstaging server.js` (or `DOTENV_CONFIG_PATH=.env.localstaging`) cleanly overriding [server.js](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/biryani-heritage-takeaway-website/backend/server.js#L1) `dotenv` without altering `backend/.env` | **PASS** |

---

## 3. How to Unblock Step 3 Locally on Host Terminal

Outside the restricted sandbox:
1. Install Supabase CLI (`brew install supabase/tap/supabase`) and ensure Docker Desktop is running.
2. Inside `admin-dashboard/`, start isolated local Supabase (`supabase start`) — **do not run `supabase link` or `supabase db push` against `fuoztaohourqtmpasida`**.
3. Reset/apply only the local container DB (`supabase db reset --local`), then launch clients/backend via `--mode localstaging` / `--env-file`.
