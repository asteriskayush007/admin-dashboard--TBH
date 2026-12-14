# Admin Dashboard — Project Structure & Architecture

## Overview

`admin-dashboard/` is a completely independent React + TypeScript + Vite web application located inside the parent workspace (`/Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard`). It manages three customer-facing food brands:

1. **TBH** (`tbh`)
2. **The Bawaal Food** (`bawaal`)
3. **Crave It** (`crave-it`)

No files, dependencies, or configurations of the parent Expo/React Native customer app are modified or imported by this project.

---

## Directory Breakdown

```text
admin-dashboard/
├── public/                     # Static public assets served at / (favicon.svg)
├── src/
│   ├── main.tsx                # Vite browser mount entry point
│   ├── app/
│   │   ├── App.tsx             # Top-level App combining Providers + RouterProvider
│   │   └── providers.tsx       # QueryClientProvider + theme DOM class synchronizer
│   ├── assets/                 # Local bundled images/icons
│   ├── components/
│   │   ├── ui/                 # shadcn/ui primitives (Button, Card, Badge, Input, Separator)
│   │   ├── common/             # Shared domain UI (BrandBadge, BrandSelector, ThemeToggle, StatCard, PageHeader, EmptyState, ModuleFoundationView)
│   │   └── layout/             # Responsive shell (AdminShell, Sidebar, Topbar, MobileNavDrawer)
│   ├── features/               # Feature-sliced domain modules (Phase 1 foundation)
│   │   ├── auth/               # Role-based access control view
│   │   ├── brands/             # 3-brand directory overview
│   │   ├── outlets/            # Brand-scoped outlet directory & search
│   │   ├── dashboard/          # Ecosystem KPI & outlet overview
│   │   ├── offers/             # Coupons & 8+1 loyalty rules module
│   │   ├── orders/             # Live order operations module
│   │   ├── menu/               # Menu & pricing catalog module
│   │   ├── inventory/          # Kitchen stock & item availability module
│   │   ├── payments/           # Payment & settlement reconciliation module
│   │   ├── customers/          # Customer directory & loyalty streak module
│   │   ├── analytics/          # Cross-brand reporting module
│   │   ├── staff/              # Staff & courier management module
│   │   └── settings/           # Workspace & brand settings module
│   ├── hooks/                  # Custom hooks (useTheme, useBrandFilter)
│   ├── lib/                    # Non-UI singletons & static preview data (cn, queryClient, brands, mockData)
│   ├── routes/                 # routeConfig.ts (sidebar nav metadata) + router.tsx (createBrowserRouter)
│   ├── stores/                 # Zustand stores (themeStore [default: light], brandContextStore, uiStore)
│   ├── styles/                 # globals.css (Tailwind layers + Light/Dark CSS variables)
│   ├── types/                  # Domain & navigation TypeScript interfaces
│   └── utils/                  # Pure helpers (formatters.ts, Zod validation.ts)
├── docs/
│   ├── PROJECT_AUDIT.md        # Phase 0 safety & architecture audit
│   └── PROJECT_STRUCTURE.md    # This document
├── index.html                  # HTML shell mounting /src/main.tsx
├── package.json                # Independent admin dependencies & npm scripts
├── tsconfig.json               # TypeScript project references
├── tsconfig.app.json           # Browser/DOM strict TypeScript config (@/* -> ./src/*)
├── tsconfig.node.json          # Vite/Tailwind config TypeScript settings
├── vite.config.ts              # Vite build config with @ alias & port 5173
├── tailwind.config.ts          # Tailwind CSS class-based dark mode + CSS token mapping
├── postcss.config.js           # PostCSS pipeline
└── README.md                   # Setup and run commands
```

---

## Architectural Guardrails

1. **Zero Coupling to Customer App:** Never import from `../../src` or install dependencies in the parent `package.json`.
2. **Logic vs. UI Separation:** Validation (`src/utils/validation.ts`), formatting (`src/utils/formatters.ts`), brand metadata (`src/lib/brands.ts`), and state stores (`src/stores/*`) live outside presentational components.
3. **Theme Foundation:** Light theme is the default (`useThemeStore` initialized to `'light'`). Toggling adds/removes the `.dark` class on `document.documentElement`, updating CSS variables in `src/styles/globals.css`.
4. **API-Ready Query Client:** `QueryClientProvider` is wired in `src/app/providers.tsx` using `src/lib/queryClient.ts`. Phase 1 uses clearly marked static data in `src/lib/mockData.ts` with zero fake network calls.
