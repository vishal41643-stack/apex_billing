
# ApexBilling — Restaurant POS & Commercial Billing Software

**ApexBilling** is a fast, local-LAN-first commercial **Restaurant Billing Software** built with **React, TypeScript, Tailwind CSS, Express.js, Prisma, and PostgreSQL**. It is focused strictly on high-speed POS counter billing, Indian GST invoicing, multi-tender payments, thermal ESC/POS receipt generation, cashier shift management, and financial auditability.

> **Scope Note:** This project is intentionally built as a dedicated **Restaurant Billing Software** (POS, GST billing, payments, shifts, and reports)—not a full RMS with KOT/KDS, table floor plans, or recipe-based inventory.

---

## Key Features

- **Fast Single-Screen POS Billing:** Category filter bar, instant item/shortcode search, portion/variant selector, and persistent cart (`Takeaway`, `Dine-In`, `Delivery` order labels).
- **Keyboard Shortcuts:**
  - `F1` — Keyboard shortcuts cheat sheet
  - `F2` — Focus item search
  - `F8` — Apply bill discount
  - `F9` — Open sales & financial reports
  - `F10` / `Space` — Open payment settlement modal
  - `Esc` — Close open modals
- **Dark & Light Mode:** Header and login screen theme toggle persisted in `localStorage` (`apex_theme`).
- **Indian GST Billing Engine:** Decimal-safe line-item and invoice calculations (`CGST + SGST` for intra-state, `IGST` for inter-state), item/bill discounts, round-off, sequential invoice numbering, and historical invoice snapshots (`src/shared/gst.ts`).
- **Multi-Tender Payment Settlement:** Cash (with tendered amount & change due calculation), Dynamic UPI QR code generation, Card reference tracking, split/partial payment support, and refund tracking.
- **Cashier Shift Management:** Shift opening float, petty cash `PAY_IN` / `PAY_OUT` entries, blind cash closing, variance calculation, X-Report, and Z-Report.
- **Security & RBAC:** Argon2id password hashing, JWT access + hashed refresh token sessions, failed login lockout, permission-based access control (`Admin`, `Manager`, `Cashier`), terminal hardware UUID binding, and supervisor override verification.
- **Reports & Dashboard:** Today's sales KPIs, payment collection breakdown, sales invoice list, item-wise sales ranking, and GSTR-1 slab summary.
- **LAN-Ready Backend:** Express + Socket.IO server listening on `0.0.0.0:4000` for multi-terminal local network access.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Zustand, Axios, Lucide Icons
- **Backend:** Node.js, Express.js, TypeScript, Socket.IO, Zod, Pino, Helmet
- **Database & ORM:** PostgreSQL, Prisma ORM (`NUMERIC` precision for financial fields)
- **Security:** Argon2id (`argon2`), JWT (`jsonwebtoken`), SHA-256 hashed refresh tokens
- **Testing:** Vitest, Supertest

---

## Project Structure

```text
├── docs/
│   └── ARCHITECTURE_AND_PRD.md        # Architecture & PRD specification
├── prisma/
│   ├── schema.prisma                  # PostgreSQL Prisma schema
│   └── seed.ts                        # Default org, roles, permissions, users, terminal & menu seed
├── src/
│   ├── shared/
│   │   ├── gst.ts                     # Decimal-safe GST & invoice calculation engine
│   │   └── types.ts                   # Shared TypeScript interfaces & enums
│   ├── backend/
│   │   ├── config/                    # Env validation (Zod), Prisma client, Pino logger
│   │   ├── controllers/               # HTTP request handlers
│   │   ├── middlewares/               # Auth, RBAC permissions, shift guard, validation, error handler
│   │   ├── routes/                    # Express v1 API routes (/api/v1/*)
│   │   ├── services/                  # Business logic (auth, menu, invoice, payment, printer, shift, report)
│   │   └── server.ts                  # Express + Socket.IO entry point
│   └── frontend/
│       ├── index.html
│       └── src/
│           ├── components/            # Header, CategoryBar, ItemGrid, Cart, PaymentModal, ShiftModal, ReportsView, LoginModal
│           ├── api.ts                 # Axios client with JWT & terminal header interceptors
│           ├── store.ts               # Zustand POS, theme & shift store
│           ├── App.tsx
│           └── main.tsx
├── tests/
│   ├── gst.test.ts                    # Unit tests for GST calculations
│   └── api.integration.test.ts        # API integration tests
├── .env.example
├── package.json
├── tailwind.config.js
└── vite.config.ts
```

---

## Prerequisites

- **Node.js** (v20+ recommended)
- **PostgreSQL** (v16 recommended)

---

## Setup & Installation

### 1. Install Dependencies
```powershell
npm install --legacy-peer-deps
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and update `DATABASE_URL` and secrets for your PostgreSQL instance:
```env
DATABASE_URL="postgresql://postgres:root@localhost:5432/apex_billing?schema=public"
PORT=4000
JWT_SECRET="replace_with_secure_random_key_at_least_16_chars"
JWT_REFRESH_SECRET="replace_with_secure_random_refresh_key_at_least_16_chars"
NODE_ENV="development"
```

### 3. Initialize & Seed Database
Make sure the `apex_billing` database exists in PostgreSQL, then run:
```powershell
npx prisma generate
npx prisma db push
npm run db:seed
```

---

## Running the Application

Start **Backend** and **Frontend** in two separate terminals:

**Terminal 1 — Backend Server (`http://localhost:4000`)**
```powershell
npm run dev:backend
```

**Terminal 2 — Frontend Dev Server (`http://localhost:5173`)**
```powershell
npm run dev:frontend
```

Open **`http://localhost:5173`** in your browser.

> **Note:** `package.json` includes `dev:electron` and `build:electron` scripts for future desktop packaging, but Electron `main`/`preload` source files are not added yet—use the browser + local backend workflow above for development.

---

## Default Seeded Credentials

Seeded automatically by `prisma/seed.ts`:

| Role | Username | Password |
| :--- | :--- | :--- |
| **Cashier** | `cashier1` | `Admin@123` |
| **Admin** | `admin` | `Admin@123` |

- Default registered terminal UUID: `DEFAULT-COUNTER-HW-UUID-01` (`COUNTER-01`)
- Before creating invoices, open a shift via the **Shift Open** button in the header.

---

## Available Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev:backend` | Run Express + Socket.IO backend with `tsx watch` |
| `npm run dev:frontend` | Run Vite React frontend dev server on port `5173` |
| `npm run build:frontend` | Build production frontend bundle to `dist/frontend` |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:migrate` | Run Prisma dev migrations |
| `npm run db:deploy` | Apply Prisma migrations in production |
| `npm run db:seed` | Seed default restaurant, roles, users, terminal, and menu |
| `npm run db:studio` | Open Prisma Studio database viewer |

---

## API Overview (`/api/v1`)

- `GET /api/v1/health` — Server health check
- **Auth (`/auth`):** `POST /login`, `POST /refresh`, `POST /logout`, `GET /me`, `POST /supervisor-override`
- **Menu (`/menu`):** `GET /catalog`, `GET /search`, `POST /categories`, `POST /items`, `PATCH /items/:id/toggle`
- **Invoices (`/invoices`):** `POST /`, `GET /`, `GET /:id`, `POST /:id/cancel`, `POST /:id/print`, `GET /held`, `POST /held`, `POST /held/:id/resume`
- **Payments (`/payments`):** `POST /settle`, `POST /dynamic-upi`, `POST /:id/refund`
- **Shifts (`/shifts`):** `POST /open`, `GET /current`, `POST /cash-movement`, `POST /:id/close`, `GET /:id/x-report`
- **Reports (`/reports`):** `GET /dashboard`, `GET /sales`, `GET /items`, `GET /gstr-1`

---

## Testing

Run GST unit tests from the project root:
```powershell
npx vitest run --root . tests/gst.test.ts
```

Run API integration tests (requires running PostgreSQL configured in `.env`):
```powershell
npx vitest run --root . tests/api.integration.test.ts
```

Build frontend bundle:
```powershell
npx vite build
```
