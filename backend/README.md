# V16 Backend (Own API)

NestJS + Prisma backend that replaces Base44 for the V16 frontend.

## Stack

- NestJS (TypeScript)
- Prisma ORM
- SQLite by default (zero Docker required)
- JWT auth
- Local file uploads
- Base44-compatible REST surface:
  - `GET/POST/PATCH/DELETE /api/entities/:Entity`
  - `POST /api/functions/:name`
  - `POST /api/auth/login|register`
  - `GET/PATCH /api/auth/me`
  - `POST /api/uploads`

## Quick start

```bash
cd backend
npm install
npx prisma db push
npm run seed
npm run start:dev
```

API: http://localhost:3000

### Default admin

- Email: `admin@local.dev`
- Password: `admin123`

## PostgreSQL (optional)

If Docker is available:

```bash
# from repo root
docker compose up -d postgres
```

Then set in `backend/.env`:

```env
DATABASE_URL="postgresql://v16:v16@localhost:5432/v16"
```

Change Prisma datasource provider to `postgresql` in `prisma/schema.prisma`, then:

```bash
npx prisma db push
npm run seed
```

## Integrations (your credentials)

Set in `backend/.env`:

```env
OUTLOOK_CLIENT_ID=
OUTLOOK_CLIENT_SECRET=
OUTLOOK_REDIRECT_URI=http://localhost:3000/api/integrations/outlook/callback
TEAMS_CLIENT_ID=
TEAMS_CLIENT_SECRET=
SMS_PROVIDER_URL=
SMS_PROVIDER_API_KEY=
```

Check status: `GET /api/integrations/status`

## Entity model

Most business entities are stored in `EntityRecord` as JSON documents (Base44-compatible).  
Users live in the dedicated `User` table for auth.
