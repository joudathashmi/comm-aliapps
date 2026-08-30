# V16 النظام الإداري الداخلي

Local full-stack version: **kept frontend UI** + **own NestJS backend** (no Base44 cloud required).

## Run locally

### 1. Backend

```bash
cd backend
npm install
npx prisma db push
npm run seed
npm run start:dev
```

Backend: http://localhost:3000

### 2. Frontend

```bash
# from repo root
npm install
npm run dev
```

Frontend: http://localhost:5173

Login: `admin@local.dev` / `admin123`

## Architecture

```
React UI (src/)
  → src/api/ownClient.js  (Base44-compatible adapter)
  → NestJS API (backend/)
  → SQLite/Postgres via Prisma
```

## Documentation

| Document | What it covers |
|----------|----------------|
| [`docs/APPS_OVERVIEW.md`](docs/APPS_OVERVIEW.md) | **All apps/modules** explained (Approvals, Tasks, Signatures, Wallet, Templates, Settings, Integrations) |
| [`docs/TASK_MANAGEMENT.md`](docs/TASK_MANAGEMENT.md) | **Task Management** full product & ops guide |
| [`SYSTEM_DOCUMENTATION.md`](SYSTEM_DOCUMENTATION.md) | Deep hierarchy, entities, approvals, permissions, flows |
| [`FEATURES.md`](FEATURES.md) | Features + screenshots |
| [`backend/README.md`](backend/README.md) | API / backend runbook |
| [`azure-devops/`](azure-devops/) | Standalone rebuild backlog CSV + architecture for marketplace |

## Environment

Frontend `.env`:

```env
VITE_API_URL=http://localhost:3000
```

Backend `backend/.env` — see backend README for JWT, uploads, Outlook/Teams/SMS keys.
