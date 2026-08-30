# V16 النظام الإداري الداخلي

Local full-stack version: **kept Base44 frontend** + **own NestJS backend** (no Base44 cloud required).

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

See [SYSTEM_DOCUMENTATION.md](SYSTEM_DOCUMENTATION.md) for product hierarchy and [backend/README.md](backend/README.md) for API details.

## Environment

Frontend `.env`:

```env
VITE_API_URL=http://localhost:3000
```

Backend `backend/.env` — see backend README for JWT, uploads, Outlook/Teams/SMS keys.
