# Multi-Brand Food Admin Dashboard

Centralized, isolated Admin Dashboard for managing **TBH (The Biryani Heritage)**, **The Bawaal Food**, and **Crave It** and their outlets.

> **Isolation Rule:** This project lives strictly inside `admin-dashboard/` and has its own `package.json`, `package-lock.json`, `tsconfig.json`, and `node_modules/`. Always run commands from inside `admin-dashboard/`.

## Tech Stack

- **React 18 + TypeScript + Vite**
- **Tailwind CSS + shadcn/ui-style primitives (`class-variance-authority`, `clsx`, `tailwind-merge`, `@radix-ui/react-slot`)**
- **Lucide React** icons
- **React Router** (`react-router-dom`)
- **Zustand** (lightweight client state: Light/Dark theme, brand filter, sidebar UI state)
- **TanStack Query** (`@tanstack/react-query` QueryClient configured for future API integration)
- **Zod** (validation schemas decoupled from UI)

## Setup & Run Commands

All commands must be executed inside `admin-dashboard/`:

```bash
cd admin-dashboard
npm install
```

### Start Development Server (Port 5173)

```bash
npm run dev
```

### Typecheck

```bash
npm run typecheck
```

### Production Build

```bash
npm run build
```

### Preview Production Build (Port 4173)

```bash
npm run preview
```

## Documentation

- [Project Audit (Phase 0)](./docs/PROJECT_AUDIT.md)
- [Project Structure & Architecture](./docs/PROJECT_STRUCTURE.md)
