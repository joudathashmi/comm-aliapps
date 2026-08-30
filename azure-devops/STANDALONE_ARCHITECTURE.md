# V16 Standalone — Product & Architecture Brief

**Goal:** Ship the same UI, features, and behavior as today’s V16 admin system, as a **standalone marketplace-ready product** — own Postgres, own user management, **zero Base44 / proprietary SDK runtime**.

**Reuse:** Keep the existing React UI. Rebuild/harden the NestJS API and replace the generic JSON store with **real Postgres schemas**. Epics are sized **≤ 3 days** each (lots of UI already exists).

---

## Architecture principles (non-negotiable)

1. **Modular monolith** — one deployable API (`backend/`) with clear domain modules (Auth, Org, Approvals, Tasks, Signatures, CardWallet, Templates, Integrations, Notifications). No distributed microservices tax for v1.
2. **Postgres is the system of record** — normalized tables + FKs + indexes; not Base44 entities, not opaque JSON bags for core domain data.
3. **Own identity** — JWT (access + refresh), password hashing, admin approval, sessions; no hosted auth SDK.
4. **API-first** — versioned REST (`/api/v1/...`); frontend talks only to our API via a thin local client (no Base44 SDK).
5. **RBAC** — permission groups → systems / screens / actions enforced in API guards and UI nav.
6. **Multi-tenant ready** — `tenant_id` (or company workspace) on all tenant data from day one so marketplace installs stay isolated.
7. **12-factor ops** — env config, Docker Compose (API + Postgres + optional Redis), health checks, migrations via Prisma.
8. **Integrations are adapters** — Outlook / Teams / SMS behind interfaces; core product runs without them.
9. **Same product surface** — identical screens and flows; backend contracts match what the UI already expects (or a short adapter layer until screens are retargeted).
10. **Marketplace packaging** — single-tenant install package + clear admin bootstrap; no vendor lock-in SDKs in the critical path.

```
React UI (existing)
    → src/api/client (own, no Base44)
        → NestJS modular API
            → Prisma → PostgreSQL
            → optional: Redis (jobs), S3/local disk (uploads)
```

---

## Epic sizing rule

| Rule | Value |
|------|--------|
| Max duration per Epic | **3 days** |
| Typical contents | 1 Feature · 1 User Story · 3–6 Tasks |
| Assumption | UI largely exists; work is schema, API, wiring, polish, cutover |

---

## Import file

Upload **`V16_AzureDevOps_Import.csv`** via Boards → Queries → Import work items → Save items.  
See `README_IMPORT.md` for the column template.
