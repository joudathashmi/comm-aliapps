# V16 — All Apps & Modules Overview  
# نظرة عامة على جميع الأنظمة

**Product:** V16 النظام الإداري الداخلي (Internal Administrative System)  
**Type:** One authenticated workspace containing **multiple operational apps (systems)**  
**Stack:** React + Vite UI · NestJS API · Prisma · PostgreSQL/SQLite · **no Base44 runtime**

This document explains **every app/module** in the product: what it is for, who uses it, main screens, and how they connect.

---

## 1. How the product is structured

```
V16 Workspace (one login)
│
├── 1. Dashboard (نظرة عامة)
├── 2. Financial Approvals App (نظام الموافقات المالية)
├── 3. Task Management App (نظام إدارة المهام)
├── 4. Signatures App (نظام التوقيعات)
├── 5. Card Wallet App (محفظة البطاقات)
├── 6. Central Templates App (نظام النماذج المركزي)
├── 7. Shell utilities (Notes, Notifications, Favorites)
├── 8. Settings & Administration
└── 9. Integrations (Outlook, Teams, SMS) — optional
```

Access to each **app** and **screen** is controlled by **Permission Groups** (`allowed_systems` / `allowed_screens` / fine permissions).

---

## 2. App catalog

### 2.1 Dashboard — نظرة عامة

| | |
|--|--|
| **Purpose** | Home overview across Approvals and Tasks |
| **Users** | Everyone with dashboard access |
| **Key screens** | `/Dashboard` |
| **Features** | Delayed / stalled requests, honor roll, status count cards, switch Approvals ↔ Tasks tracking |
| **Depends on** | Requests + Tasks data |

---

### 2.2 Financial Approvals — نظام الموافقات المالية

| | |
|--|--|
| **Purpose** | Create and approve financial / payment requests with multi-level workflow |
| **Users** | Requesters, approvers, finance, admins |
| **Key screens** | Requests board, New/Edit/Details, Recurring Requests, Approvals Report, Approvals Settings |
| **Features** | Kanban lifecycle, request types, approval policies, numbering (e.g. SP-000001), attachments, SMS alerts, recurring schedules |
| **Currency** | SAR by default |
| **Docs** | See `SYSTEM_DOCUMENTATION.md` §5.1 |

**Main flows:** Draft → Under approval → Financial execution → Invoice (if needed) → Accounting → Completed.

---

### 2.3 Task Management — نظام إدارة المهام

| | |
|--|--|
| **Purpose** | Assign, track, recur, and report operational work (personal + team) |
| **Users** | All employees; managers for team/report views |
| **Key screens** | Tasks workspace, Recurring Tasks, Tasks Report, Task Settings |
| **Features** | Inbox/drafts/board/calendar, parent/child tasks, multi-assignee modes, bulk ops, Excel import, Outlook/Teams inbox hooks, SMS reminders |
| **Docs** | **[`TASK_MANAGEMENT.md`](TASK_MANAGEMENT.md)** (full guide) |

---

### 2.4 Signatures & Stamps — نظام التوقيعات

| | |
|--|--|
| **Purpose** | Digitally sign or stamp documents with OTP verification |
| **Users** | Any authorized signer |
| **Key screens** | Sign Document, Signature History, Verify Signature |
| **Features** | User signature/stamp assets, OTP, signed file + hash, audit history, optional link to a financial request |

---

### 2.5 Card Wallet — محفظة البطاقات

| | |
|--|--|
| **Purpose** | Inventory of company cards and related taxonomy |
| **Users** | Admins / custodians with card_wallet permission |
| **Key screens** | Overview, Cards, Types, Categories, Usages, Issuers |
| **Features** | Card records, issuers/banks, custodian assignment, usage classification, sensitive field handling |

---

### 2.6 Central Templates — نظام النماذج المركزي

| | |
|--|--|
| **Purpose** | Governed library of official forms/templates with version approval |
| **Users** | Template owners, approvers, consumers |
| **Key screens** | Templates list, Categories, New/Details template |
| **Features** | Categories by company/department, versioning, approval workflow, Word/Excel/PDF/media files |

---

### 2.7 Notes, Notifications & Favorites (shell)

| | |
|--|--|
| **Purpose** | Day-to-day shell productivity inside the shared header/sidebar |
| **Users** | All logged-in users |
| **Features** | Personal notes, in-app notification bell, pin favorite screens in the sidebar |
| **Not a separate “system”** | Always available from the shell when permitted |

---

### 2.8 Settings & Administration — الإعدادات

| Tab / area | What it manages |
|------------|-----------------|
| **Profile** | Personal prefs, work periods, task view defaults, SMS short name |
| **General** | Companies, departments, banks, workspace settings |
| **Email** | Outlook / mail connection settings |
| **SMS** | Providers, default templates, diagnostics |
| **Users & Permissions** | Users, permission groups, request types, task priorities/statuses, signatures/stamps defaults |

This is the **control plane** for org structure and access — not a business “app” for daily ops, but required for all other apps to work.

---

### 2.9 Integrations (optional adapters)

| Integration | Role |
|-------------|------|
| **Outlook** | Mail sync, calendar events, task/inbox linkage |
| **Microsoft Teams** | Chats / messages into task inbox flows |
| **SMS** | Approval and task reminder messages |

Core product must run **without** these configured. They are adapters behind env credentials.

---

## 3. Shared foundation (all apps use this)

```
Company → Department → User → Permission Group
                ↓
     Requests / Tasks / Cards / Templates / Signatures
```

| Foundation piece | Role |
|------------------|------|
| **Tenant** (marketplace direction) | Isolate customer/install data |
| **Auth (JWT)** | Login/register; admin approve/activate |
| **RBAC** | Which apps/screens/actions a user may use |
| **Uploads** | Attachments for requests, templates, signatures |
| **i18n** | Arabic RTL + English UI toggle |

---

## 4. Who uses what (simple matrix)

| Role | Dashboard | Approvals | Tasks | Signatures | Wallet | Templates | Settings |
|------|:---------:|:---------:|:-----:|:----------:|:------:|:---------:|:--------:|
| Employee | ● | ● (own) | ● | ● | ○ | ○ | Profile |
| Approver / Manager | ● | ● | ● | ● | ○ | ○ | Limited |
| Finance | ● | ● | ○ | ● | ● | ○ | Limited |
| Admin | ● | ● | ● | ● | ● | ● | ● |

● = typical · ○ = only if permitted

---

## 5. Screenshots & feature sheets

| Document | Contents |
|----------|----------|
| [`FEATURES.md`](../FEATURES.md) | Feature list with screenshots |
| [`V16_Features.docx`](../V16_Features.docx) | Word copy with embedded screenshots |
| [`SYSTEM_DOCUMENTATION.md`](../SYSTEM_DOCUMENTATION.md) | Deep technical / entity documentation |
| [`TASK_MANAGEMENT.md`](TASK_MANAGEMENT.md) | Full Task Management app guide |
| [`../azure-devops/STANDALONE_ARCHITECTURE.md`](../azure-devops/STANDALONE_ARCHITECTURE.md) | Marketplace standalone rebuild architecture |

---

## 6. One-line summary per app

1. **Dashboard** — see what is late or stuck across the company.  
2. **Approvals** — control money requests from draft to paid/recorded.  
3. **Tasks** — get work done with assignees, due dates, and reports.  
4. **Signatures** — sign/stamp files with proof.  
5. **Card Wallet** — know who holds which company card.  
6. **Templates** — official forms under version control.  
7. **Settings** — companies, people, permissions, and integrations.  
8. **Integrations** — optional Outlook / Teams / SMS connectors.
