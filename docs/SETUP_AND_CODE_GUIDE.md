# V16 — What This Code Is & How To Set It Up

Complete guide for developers and operators: what the product is, how the code is organized, how data flows, and how to run it from zero.

---

## 1. What this project is

**V16 النظام الإداري الداخلي** (Internal Administrative System) is a **private enterprise web app** for an organization (Arabic RTL primary, English UI toggle available). It is **one login / one workspace** that contains several operational apps:

| App | Arabic | What it does |
|-----|--------|--------------|
| Dashboard | نظرة عامة | Cross-system overview (late/stalled work, status counts) |
| Financial Approvals | الموافقات المالية | Multi-level payment/financial request workflow |
| Task Management | إدارة المهام | Assign, track, recur, report work |
| Signatures | التوقيعات | Sign/stamp documents with OTP |
| Card Wallet | محفظة البطاقات | Company card inventory |
| Central Templates | النماذج المركزي | Versioned official forms |
| Settings | الإعدادات | Users, permissions, companies, SMS/email |
| Integrations | — | Optional Outlook / Teams / SMS |

It is **not** a public marketing website. Users must log in; access to each app/screen is controlled by **permission groups**.

### Where this code came from

1. Originally exported / built as a **Base44** React app (hosted entities + cloud functions).  
2. This repo keeps the **same React UI and features**, but runs against an **own NestJS backend**.  
3. Goal: **standalone / marketplace-ready** product — **no Base44 cloud account** required at runtime.

Repo on GitHub: https://github.com/joudathashmi/comm-aliapps

---

## 2. High-level architecture

```
┌─────────────────────────────────────────┐
│  Browser (Arabic RTL / English)         │
│  React 18 + Vite + React Router         │
│  TanStack Query + Tailwind + shadcn/ui  │
└──────────────────┬──────────────────────┘
                   │ HTTP + JWT Bearer
                   ▼
┌─────────────────────────────────────────┐
│  src/api/ownClient.js                   │
│  (exported as "base44" for old imports) │
│  Talks only to YOUR API — not Base44    │
└──────────────────┬──────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────┐
│  NestJS backend  (backend/)  :3000      │
│  Auth · Users · Entities · Functions    │
│  Uploads · Integrations hooks           │
└──────────────────┬──────────────────────┘
                   │ Prisma
                   ▼
┌─────────────────────────────────────────┐
│  Database                               │
│  Default: SQLite (file:./dev.db)        │
│  Optional: PostgreSQL via Docker        │
└─────────────────────────────────────────┘
```

**Important idea:** The frontend still calls APIs in a **Base44-compatible shape** (`entities`, `functions`, `auth`). The Nest backend implements that shape so **hundreds of existing UI files** did not need a full rewrite.

---

## 3. Repository map (what each folder is)

```
comm-aliapps / v7-copy-...
│
├── src/                     # FRONTEND (React UI) — the product screens
│   ├── api/                 # HTTP client to own backend
│   │   ├── ownClient.js     # Real client (JWT, entities, functions, uploads)
│   │   ├── base44Client.js  # Re-exports own client (compatibility)
│   │   ├── entities.js      # Entity helpers used by pages
│   │   └── integrations.js  # Integration-related client helpers
│   ├── pages/               # Route screens (Dashboard, Requests, Tasks, …)
│   ├── components/          # Feature UI (tasks, requests, settings, …)
│   ├── lib/                 # AuthContext, i18n, utilities
│   ├── Layout.jsx           # Shell: sidebar, permissions, header
│   ├── App.jsx              # Router + providers
│   └── pages.config.js      # Page registry
│
├── backend/                 # BACKEND (NestJS API)
│   ├── prisma/
│   │   ├── schema.prisma    # DB models
│   │   └── seed.ts          # Default admin + bootstrap data
│   └── src/
│       ├── auth/            # Login, register, JWT, me
│       ├── users/           # User admin APIs
│       ├── entities/        # Generic CRUD for all Base44-like entities
│       ├── functions/       # Named server operations (approvals, SMS, …)
│       ├── uploads/         # File upload/download
│       ├── integrations/    # Outlook / Teams / SMS hooks
│       └── main.ts          # App bootstrap
│
├── base44/                  # REFERENCE ONLY (legacy schemas & function stubs)
│   ├── entities/*.jsonc     # Original entity field definitions
│   └── functions/*/entry.ts # Original cloud function source (reference)
│
├── docs/                    # Product documentation
│   ├── APPS_OVERVIEW.md     # All apps explained
│   ├── TASK_MANAGEMENT.md   # Task app deep dive
│   └── screenshots/         # UI screenshots
│
├── azure-devops/            # Backlog CSV for rebuilding as marketplace product
├── docker-compose.yml       # Optional Postgres + Redis
├── FEATURES.md              # Features + screenshots
├── SYSTEM_DOCUMENTATION.md  # Deep product/tech documentation
└── README.md                # Short entry point
```

### What you should NOT treat as “the live backend”

- `base44/` is **reference / history**. Runtime uses `backend/` + `src/api/ownClient.js`.

---

## 4. Frontend code — how it works

### 4.1 Boot sequence

1. `index.html` → `src/main.jsx`  
2. `App.jsx` wraps:
   - React Query
   - Auth provider (`AuthContext`)
   - Language provider (AR/EN)
   - Router  
3. Unauthenticated users see **Login**  
4. Authenticated users get **Layout** (sidebar + header) + page content  

### 4.2 Auth

- Login calls `POST /api/auth/login`  
- JWT stored in `localStorage` (`v16_access_token`)  
- `AuthContext` loads `GET /api/auth/me`  
- Users must typically be **active** and **admin_approved**  

Default seed admin:

- Email: `admin@local.dev`  
- Password: `admin123`  

### 4.3 Data access pattern

Most pages do **not** call `fetch` directly. They use:

```js
import { base44 } from '@/api/base44Client';
// which is really ownClient

await base44.entities.Request.list('-created_date', 50);
await base44.functions.invoke('createNotification', { ... });
```

`ownClient.js` maps that to:

- `GET/POST/PATCH/DELETE /api/entities/:Entity`  
- `POST /api/functions/:name`  
- Auth + upload helpers  

### 4.4 Permissions in the UI

`Layout.jsx` decides which systems appear in the sidebar using the user’s permission groups:

- `allowed_systems` — e.g. `approvals`, `tasks`, `card_wallet`  
- `allowed_screens` — e.g. `requests`, `tasks_report`  

If a user lacks access, the nav item is hidden (API should also enforce 403).

### 4.5 i18n

- `src/lib/i18n/translations.js` — AR/EN strings  
- `LanguageContext` — `language`, `dir` (rtl/ltr), `t()`  
- Toggle in header / login  
- Preference persisted in `localStorage`  

### 4.6 Main page areas (`src/pages/`)

| Area | Example pages |
|------|----------------|
| Auth | `Login.jsx` |
| Home | `Dashboard.jsx`, `Home.jsx` |
| Approvals | `Requests.jsx`, `NewRequest.jsx`, `RequestDetails.jsx`, `RecurringRequests.jsx`, `RequestsReport.jsx` |
| Tasks | `TasksList.jsx`, `NewTask.jsx`, `RecurringTasks.jsx`, `TasksReport.jsx`, bulk pages |
| Signatures | `SignDocument.jsx`, `SignatureHistory.jsx`, `VerifySignature.jsx` |
| Wallet | `CardWallet.jsx` |
| Templates | `TemplatesList.jsx`, `TemplateCategories.jsx`, `NewTemplate.jsx` |
| Settings | `Settings.jsx`, `EditUser.jsx`, `EditPermissionGroup.jsx`, … |

Feature UI lives under `src/components/{requests,tasks,settings,signatures,templates,...}`.

---

## 5. Backend code — how it works

### 5.1 Stack

- **NestJS** (TypeScript)  
- **Prisma** ORM  
- **JWT** + bcrypt passwords  
- **Multer** local uploads  
- Default DB: **SQLite** file (`backend/prisma/dev.db`)  

### 5.2 Modules (`backend/src/`)

| Module | Responsibility |
|--------|----------------|
| `auth` | register, login, me, JWT strategy |
| `users` | user listing/admin updates |
| `entities` | generic JSON store for Request, Task, Company, … |
| `functions` | named operations matching old Base44 function names |
| `uploads` | store files under `UPLOAD_DIR`, return URLs |
| `integrations` | Outlook / Teams / SMS credential hooks |
| `prisma` | DB client |

### 5.3 Database models (current)

From `backend/prisma/schema.prisma`:

| Model | Purpose |
|-------|---------|
| `User` | Real auth users (email, passwordHash, profile, permissions JSON fields) |
| `EntityRecord` | Generic store: `entity` name + JSON `data` (Request, Task, …) |
| `RefreshToken` | Refresh tokens |
| `UploadedFile` | File metadata |

**Today:** most business records still live in `EntityRecord` (fast Base44 compatibility).  
**Marketplace direction:** normalize into real Postgres tables (see `azure-devops/` backlog and `STANDALONE_ARCHITECTURE.md`).

### 5.4 Main API surface

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Get JWT |
| GET | `/api/auth/me` | Current user |
| PATCH | `/api/auth/me` | Update profile |
| * | `/api/entities/:Entity` | List/create/get/update/delete entity rows |
| POST | `/api/functions/:name` | Invoke named server function |
| POST | `/api/uploads` | Upload file |

Frontend env: `VITE_API_URL=http://localhost:3000`  
Vite may also proxy `/api` in `vite.config.js` depending on config.

---

## 6. What each “app” means in code terms

| Product app | Primary frontend | Backend data (entity names / functions) |
|-------------|------------------|----------------------------------------|
| Approvals | `pages/Requests*`, `components/requests*` | `Request`, `RequestType`, `Approval*`, recurrence functions |
| Tasks | `pages/Tasks*`, `components/tasks*` | `Task`, `TaskStatus`, `TaskPriority`, task automation functions |
| Signatures | `pages/Sign*`, `components/signatures*` | `SignedDocument`, OTP send/verify functions |
| Card Wallet | `pages/CardWallet.jsx` | `Card`, `CardType`, `CardCategory`, `CardUsage`, `CardIssuer` |
| Templates | `pages/Template*` | `Template`, `TemplateVersion`, `TemplateCategory`, approvals |
| Settings | `pages/Settings.jsx`, `components/settings*` | `Company`, `Department`, `PermissionGroup`, `Bank`, SMS/email settings |
| Dashboard | `pages/Dashboard.jsx` | Aggregates from requests/tasks |

Detailed product docs:

- All apps: [`docs/APPS_OVERVIEW.md`](docs/APPS_OVERVIEW.md)  
- Tasks only: [`docs/TASK_MANAGEMENT.md`](docs/TASK_MANAGEMENT.md)  
- Deep system: [`SYSTEM_DOCUMENTATION.md`](SYSTEM_DOCUMENTATION.md)  

---

## 7. Prerequisites

Install on your machine:

1. **Node.js 20+** (recommended) and npm  
2. **Git**  
3. (Optional) **Docker Desktop** — only if you want Postgres instead of SQLite  

Check:

```bash
node -v
npm -v
```

---

## 8. Setup from zero (SQLite — simplest)

### Step 1 — Clone

```bash
git clone https://github.com/joudathashmi/comm-aliapps.git
cd comm-aliapps
```

### Step 2 — Frontend env

Create `.env` in the **repo root**:

```env
VITE_API_URL=http://localhost:3000
```

### Step 3 — Backend env

Create `backend/.env`:

```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="change-me-to-a-long-random-string"
JWT_EXPIRES_IN="7d"
PORT=3000
UPLOAD_DIR=./uploads
FRONTEND_URL=http://localhost:5173
SMS_PROVIDER_URL=
SMS_PROVIDER_API_KEY=
OUTLOOK_CLIENT_ID=
OUTLOOK_CLIENT_SECRET=
```

### Step 4 — Install & prepare database

```bash
# Frontend deps
npm install

# Backend deps + schema + seed admin
cd backend
npm install
npx prisma generate
npx prisma db push
npm run seed
cd ..
```

Or from root:

```bash
npm run setup:backend
```

### Step 5 — Run both servers

Terminal A (API):

```bash
cd backend
npm run start:dev
```

→ http://localhost:3000

Terminal B (UI):

```bash
npm run dev
```

→ http://localhost:5173

### Step 6 — Login

Open http://localhost:5173  

- Email: `admin@local.dev`  
- Password: `admin123`  

Change the password before any shared/demo use.

---

## 9. Setup with PostgreSQL (optional)

1. Start Postgres:

```bash
docker compose up -d postgres
```

2. In `backend/.env`:

```env
DATABASE_URL="postgresql://v16:v16@localhost:5432/v16"
```

3. Change `backend/prisma/schema.prisma` datasource provider from `sqlite` to `postgresql` (required for real Postgres).

4. Then:

```bash
cd backend
npx prisma generate
npx prisma db push
npm run seed
npm run start:dev
```

SQLite remains the default for fastest local start without Docker.

---

## 10. Useful npm scripts

### Root (`package.json`)

| Script | Meaning |
|--------|---------|
| `npm run dev` | Start Vite frontend |
| `npm run build` | Production frontend build |
| `npm run setup:backend` | Install backend + db push + seed |
| `npm run seed:backend` | Re-seed backend |
| `npm run dev:backend` | Start Nest in watch mode |

### Backend (`backend/package.json`)

| Script | Meaning |
|--------|---------|
| `npm run start:dev` | Nest watch mode |
| `npm run prisma:push` | Push schema to DB |
| `npm run prisma:migrate` | Create migrations (when using migrate workflow) |
| `npm run seed` | Seed admin/data |

---

## 11. Typical development workflow

1. Start backend + frontend (sections above).  
2. Change UI in `src/pages` or `src/components` — Vite hot-reloads.  
3. Change API in `backend/src` — `tsx watch` reloads Nest.  
4. If Prisma schema changes: `npx prisma db push` (or migrate) + `prisma generate`.  
5. Keep entity field names compatible with what the UI already expects (see `base44/entities/*.jsonc`).  

---

## 12. Production-oriented notes (high level)

Before marketplace / real deploy:

1. Use **PostgreSQL**, not SQLite.  
2. Set a strong `JWT_SECRET`.  
3. Put uploads on durable disk or object storage.  
4. Put API + UI behind HTTPS.  
5. Lock CORS to your real frontend origin.  
6. Rate-limit login.  
7. Do **not** commit `.env`, `*.db`, or `uploads/`.  
8. Follow rebuild epics in `azure-devops/` for normalized schemas and packaging.

---

## 13. Troubleshooting

| Problem | What to check |
|---------|----------------|
| Login fails | Backend running? Seed ran? Correct `VITE_API_URL`? |
| Blank data after login | Backend logs; browser Network tab for `/api/entities/...` |
| CORS errors | `FRONTEND_URL` and Nest CORS config |
| Port in use | Change `PORT` or stop other process on 3000/5173 |
| Prisma errors | `DATABASE_URL`, run `prisma generate` + `db push` |
| Permission denied in UI | User’s `permission_group_ids`; admin seed group |
| File upload fails | `UPLOAD_DIR` exists and is writable |

---

## 14. Documentation index

| File | Contents |
|------|----------|
| **This file** (`docs/SETUP_AND_CODE_GUIDE.md`) | What the code is + setup |
| [`docs/APPS_OVERVIEW.md`](APPS_OVERVIEW.md) | Every app explained |
| [`docs/TASK_MANAGEMENT.md`](TASK_MANAGEMENT.md) | Task Management deep dive |
| [`../SYSTEM_DOCUMENTATION.md`](../SYSTEM_DOCUMENTATION.md) | Entities, approvals, permissions, flows |
| [`../FEATURES.md`](../FEATURES.md) | Features with screenshots |
| [`../backend/README.md`](../backend/README.md) | Backend-focused README |
| [`../azure-devops/STANDALONE_ARCHITECTURE.md`](../azure-devops/STANDALONE_ARCHITECTURE.md) | Marketplace rebuild architecture |
| [`../azure-devops/V16_AzureDevOps_Import.csv`](../azure-devops/V16_AzureDevOps_Import.csv) | Epic/Issue/Task backlog import |

---

## 15. One-paragraph summary

This repository is the **V16 internal admin platform**: a React SPA for financial approvals, tasks, signatures, card wallet, templates, and settings, talking to a **NestJS + Prisma** backend that replaces Base44. Clone it, set two `.env` files, install, push/seed the DB, run backend on `:3000` and frontend on `:5173`, then log in as `admin@local.dev` / `admin123` to explore the same product UI on your own stack.
