# V16 النظام الإداري الداخلي

**Internal Administrative System** — React UI + own NestJS backend (no Base44 cloud required at runtime).

**Full guide (what the code is + setup):**  
→ **[`docs/SETUP_AND_CODE_GUIDE.md`](docs/SETUP_AND_CODE_GUIDE.md)**

---

## Quick start

### 1. Clone

```bash
git clone https://github.com/joudathashmi/comm-aliapps.git
cd comm-aliapps
```

### 2. Env files

Root `.env`:

```env
VITE_API_URL=http://localhost:3000
```

`backend/.env`:

```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="change-me-to-a-long-random-string"
JWT_EXPIRES_IN="7d"
PORT=3000
UPLOAD_DIR=./uploads
FRONTEND_URL=http://localhost:5173
```

### 3. Install & seed

```bash
npm install
npm run setup:backend
```

### 4. Run

```bash
# terminal 1
npm run dev:backend

# terminal 2
npm run dev
```

- UI: http://localhost:5173  
- API: http://localhost:3000  
- Login: `admin@local.dev` / `admin123`

---

## What this is

One authenticated workspace with multiple apps:

1. **Dashboard** — overview  
2. **Financial Approvals** — multi-level payment requests  
3. **Task Management** — assign/track/recur/report work  
4. **Signatures** — OTP sign/stamp  
5. **Card Wallet** — company cards  
6. **Central Templates** — versioned forms  
7. **Settings** — users, permissions, org, SMS/email  

Architecture:

```
React (src/) → ownClient.js → NestJS (backend/) → Prisma → SQLite/Postgres
```

---

## Documentation

| Doc | Topic |
|-----|--------|
| [`docs/SETUP_AND_CODE_GUIDE.md`](docs/SETUP_AND_CODE_GUIDE.md) | **Code explanation + full setup** |
| [`docs/APPS_OVERVIEW.md`](docs/APPS_OVERVIEW.md) | All apps explained |
| [`docs/TASK_MANAGEMENT.md`](docs/TASK_MANAGEMENT.md) | Task Management deep dive |
| [`SYSTEM_DOCUMENTATION.md`](SYSTEM_DOCUMENTATION.md) | Entities, permissions, flows |
| [`FEATURES.md`](FEATURES.md) | Features + screenshots |
| [`backend/README.md`](backend/README.md) | Backend API notes |
| [`azure-devops/`](azure-devops/) | Marketplace rebuild backlog |

---

## Optional PostgreSQL

```bash
docker compose up -d postgres
```

Then set `DATABASE_URL` to Postgres and switch Prisma `provider` to `postgresql` (see setup guide).
