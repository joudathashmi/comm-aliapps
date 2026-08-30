# V16 — النظام الإداري الداخلي  
# Internal Administrative System — Detailed Documentation

**App name (config):** `V16 النظام الإداري الداخلي`  
**Platform:** Standalone React + Vite frontend · NestJS + Prisma backend (Base44 cloud **not** required)  
**UI language:** Arabic (RTL primary) + English toggle  
**App catalog:** [`docs/APPS_OVERVIEW.md`](docs/APPS_OVERVIEW.md)  
**Task Management guide:** [`docs/TASK_MANAGEMENT.md`](docs/TASK_MANAGEMENT.md)

---

## 1. What This System Is

This is an **internal enterprise operations platform** for an organization (typically Arabic-speaking / KSA, amounts default to **SAR**). It consolidates several operational **apps** into one authenticated workspace:

| App / Domain | Purpose |
|--------|---------|
| **Financial Approvals** | Multi-level approval of payment / financial requests |
| **Task Management** | Assign, track, recur, and report on work — see [`docs/TASK_MANAGEMENT.md`](docs/TASK_MANAGEMENT.md) |
| **Digital Signatures & Stamps** | Sign/stamp documents with OTP verification |
| **Card Wallet** | Inventory of company cards, issuers, usages |
| **Central Templates** | Controlled document templates with version approval |
| **Notes & Notifications** | Personal notes and in-app alerts |
| **Integrations** | Outlook mail/calendar, Microsoft Teams, SMS (optional) |

It is **not** a public website. Access is gated by **own JWT auth**, **admin approval** (`User.admin_approved`), and **permission groups**.

---

## 2. High-Level Product Hierarchy

The product is organized as **one workspace → multiple systems → screens/tabs → records**.

```
Workspace (النظام الإداري الداخلي)
│
├── نظرة عامة (Dashboard)
│
├── نظام الموافقات المالية (Financial Approvals System)
│   ├── الطلبات (Requests)
│   ├── الطلبات الآلية (Recurring / Automated Requests)
│   ├── تقرير أداء الموافقات (Approval Performance Report)
│   └── إعدادات نظام الموافقات
│
├── نظام إدارة المهام (Task Management System)
│   ├── المهام (Tasks)
│   ├── المهام الآلية (Recurring Tasks)
│   ├── تقرير المهام (Tasks Report)
│   └── إعدادات نظام المهام
│
├── نظام التوقيعات (Signatures System)
│   ├── توقيع أو ختم مستند
│   └── سجل التوقيعات والأختام
│
├── محفظة البطاقات (Card Wallet)
│   ├── نظرة عامة
│   ├── البطاقات
│   ├── أنواع البطاقات
│   ├── تصنيفات البطاقات
│   ├── استخدامات البطاقات
│   └── الجهات المصدرة / البنوك
│
├── نظام النماذج المركزي (Central Templates)
│   ├── النماذج
│   └── التصنيفات
│
└── الإعدادات (Settings)
    ├── الملف الشخصي
    ├── الإعدادات العامة
    ├── إعدادات البريد الإلكتروني
    ├── إعدادات الرسائل النصية
    └── المستخدمين والصلاحيات
```

Access to each **system** and **screen** is controlled by `PermissionGroup.allowed_systems` and `PermissionGroup.allowed_screens`.

---

## 3. Organizational Hierarchy (Master Data)

Organizational structure is hierarchical and multi-company.

```
Company (شركة)
 └── Department (قسم) ── optional parent_department_id (tree)
      └── User (موظف) ── department, company_ids[], job_title, employee_number
           └── PermissionGroup(s) ── permission_group_ids[]
```

### 3.1 Company (`Company`)
- Legal / operational entity: name (AR/EN), code, tax/CR/unified numbers, contact info.
- `company_code` is used in **request number prefixes**.
- Per-company SMS enablement (`is_sms_enabled`).

### 3.2 Department (`Department`)
- Belongs to one `company_id`.
- Supports nesting via `parent_department_id` (department tree).
- Arabic / English names + department code.

### 3.3 User (`User`)
- Employee profile: display name, phone, employee number, job title, department.
- Can belong to **multiple companies** (`company_ids`).
- Can belong to **multiple permission groups** (`permission_group_ids`).
- Must be **admin-approved** and **active** to use the system.
- Personal prefs: work periods, sidebar favorites, task card/view defaults, SMS short name.

### 3.4 Banks (`Bank`)
- Payment / transfer counterparties used in request types and financial flows.
- Import/export supported.

### Supporting master data
- `AccountingDocumentType` — types used when posting accounting entries.
- `RequestType` — configurable financial request kinds per company/department.
- `TaskStatus`, `TaskPriority`, `TaskSettings` — task taxonomy and defaults.
- `SMSProvider`, `DefaultSMSTemplates` — messaging infrastructure.
- `WorkspaceSettings` — workspace-wide configuration.

---

## 4. Permission & Access Hierarchy

Access is layered from coarse to fine:

```
1. Authentication (Base44 login)
2. User.is_active + User.admin_approved
3. PermissionGroup.allowed_systems     → which product modules appear
4. PermissionGroup.allowed_screens     → which pages/menus appear
5. PermissionGroup.allowed_tabs        → which settings/tabs appear
6. PermissionGroup.permissions{}       → create/edit/delete/view actions
7. Scoped data filters:
   - allowed companies / request types / accounting docs
   - card-wallet record-level allowlists
   - task visibility by user/creator/assignee rules
```

### 4.1 Systems (`allowed_systems`)
Enum values used in code:

| Key | Module |
|-----|--------|
| `dashboard` | Overview dashboard |
| `approvals` | Financial approvals |
| `tasks` | Task management |
| `card_wallet` | Card wallet |
| `templates` | Central templates |

Signatures UI is shown broadly in navigation (not gated the same way as the enum systems above).

### 4.2 Company / type scoping
A permission group can:
- Allow **all companies** or a list (`allowed_company_ids`)
- Allow **all request types** or a list (`allowed_request_type_ids`)
- Allow **all accounting document types** or a list
- Scope card-wallet entities (cards, types, categories, usages, issuers) via allow-all or ID lists

### 4.3 Users ↔ groups
```
PermissionGroup
   └── assigned to many Users (via User.permission_group_ids)

User effective access = union of permissions from all their active groups
```

---

## 5. Subsystem Deep Dive

### 5.1 Financial Approvals System (نظام الموافقات المالية)

**Purpose:** Digitize and control financial request lifecycle — from draft through multi-level approval, financial execution, invoice upload, accounting entry, and completion.

#### Request types (`RequestType`)
Configurable per company (and optionally department). Examples baked into `Request` enum for display:
- Supplier payment, cash advance, employee advance, settlement  
- Bank transfer, invoice approval, credit limit, customer discount  

Each type defines:
- Form fields & required attachments  
- Numbering prefix/digits  
- SMS provider & notification templates  
- Which approval levels handle **financial execution** and **accounting entry**  
- Invoice upload rules and time limits  

#### Request lifecycle (`Request.status`)

```
draft
  → automated_generated          (if created by recurring template)
  → returned_for_edit
  → pending                      (in approval chain)
  → rejected | cancelled
  → financially_executed
  → invoice_uploaded             (when required)
  → accounting_recorded
  → completed
```

#### Approval hierarchy (`ApprovalSettings` + `Approval`)

Approvals are **level-based** and tied to a request type:

```
RequestType
 └── ApprovalSettings (level 1..N)
      ├── approver_user_ids[]
      ├── amount_threshold (optional gate)
      ├── time_limit_minutes
      ├── is_financial_execution_stage
      └── is_accounting_entry_stage

Request
 └── current_level
 └── Approval records (one per level / approver step)
      statuses: awaiting_arrival → pending → approved | rejected
```

Typical flow:

```
Creator submits request
   → Level 1 approver(s) notified (SMS optional)
   → Approve / Reject / Return for edit
   → Next level (if amount thresholds / config require it)
   → Financial execution level (payment/execution)
   → Optional final invoice upload
   → Accounting entry level
   → Completed
```

Delay exceptions can be marked on requests or approval levels (`confirmation_exception`, `is_exception`).

#### Automated / recurring requests (`AutomatedRequest`)
Templates that generate `Request` records on a schedule:
- Pattern: minutely / hourly / daily / weekly / monthly / yearly  
- Fixed vs variable amount/attachments  
- Assigned confirmers must confirm within a time limit before full approval starts  

#### Related entities
`Comment`, `AttachmentViewHistory`, `Inbox` (linked mail items), notifications, banks.

---

### 5.2 Task Management System (نظام إدارة المهام)

> **Full guide:** [`docs/TASK_MANAGEMENT.md`](docs/TASK_MANAGEMENT.md) — screens, lifecycle, permissions, integrations, developer map, acceptance checklist.

**Purpose:** Personal and assigned work tracking with collaboration, recurrence, bulk ops, and reporting.

#### Task structure

```
Task
 ├── task_category: personal | assigned
 ├── task_classification: task | meeting
 ├── task_type: individual | multi_parallel | multi_sequential
 ├── parent_task_id          (parent/child hierarchy)
 ├── sub_tasks_checklist[]   (checklist inside a task)
 ├── assigner_id
 ├── assignee_ids / executor_ids
 ├── assignment_type: execution | review
 ├── status_id → TaskStatus
 └── priority_id → TaskPriority
```

#### Task hierarchy (work breakdown)

```
Parent Task
 ├── Child Task (parent_task_id)
 └── Sub-task checklist items (inline checklist)
```

Multi-assignee modes:
- **Individual** — one path  
- **Multi parallel** — several people at once  
- **Multi sequential** — handoff by `current_assignee_index`  

#### Main screens
- **Tasks workspace** (`TasksList`) — inbox, drafts, board, filters, calendar  
- **Recurring tasks** — schedule templates + generator  
- **Tasks report** — volume / performance  
- **Task settings** — statuses, priorities, defaults  

#### Recurring tasks
Generated/managed via recurring task screens and backend functions (`automatedTasksGeneration`, `automatedTasksTick`, `generateTaskNow`, etc.).

#### Supporting features
- Comments (`TaskComment`), history (`TaskHistory`)  
- Quality rating, progress %, hours estimates  
- Bulk: assign, dates, priority, tags, recurrence, reminders, comments  
- Import from Excel; performance/export reports  
- Outlook calendar event sync; SMS task reminders  

---

### 5.3 Signatures System (نظام التوقيعات)

**Purpose:** Apply user signature or stamp to documents, with OTP and verification hash.

```
UserSignature / UserStamp (stored assets)
        ↓
SignDocument (UI)
        ↓
SignatureOTP (send / verify)
        ↓
SignedDocument (original + signed file, position, hash, signer)
        ↓
VerifySignature (public-style verification)
SignatureHistory (audit trail)
```

Can optionally relate a signed file to a request (`related_request_id`).

---

### 5.4 Card Wallet (محفظة البطاقات)

**Purpose:** Secure inventory of company payment/identity cards and metadata.

```
Company
 └── CardIssuer (جهات مصدرة / بنوك)
 └── CardType
 └── CardCategory
 └── CardUsage
 └── Card
      ├── custodian_id (user holding the card)
      ├── card_type_id / card_category_id
      ├── card_usage_ids[]
      └── sensitive fields (number, CVV, expiry) + attachments
```

Default card display/settings: `DefaultCardSettings`.  
Permissions can restrict which wallet records a group may see.

---

### 5.5 Central Templates (نظام النماذج المركزي)

**Purpose:** Governed repository of official forms/templates with versioning and approval.

```
TemplateCategory
 └── Template
      ├── company_id / department_id
      ├── current version + file
      ├── status: draft → pending_approval → approved | rejected | archived
      ├── TemplateVersion (history)
      ├── TemplateApproval (approvers / decisions)
      └── TemplateLog (audit)
```

Supports Word / Excel / PDF / image / video / other file types.

---

### 5.6 Dashboard, Notes, Notifications

- **Dashboard:** cross-system overview (metrics/widgets under `components/dashboard`).  
- **Notes:** personal/workspace notes (`Note`).  
- **Notifications:** in-app alerts (`Notification`), often created by backend function `createNotification`.

---

## 6. Entity Relationship Overview

```
                    ┌─────────────┐
                    │  Company    │
                    └──────┬──────┘
           ┌───────────────┼────────────────┐
           ▼               ▼                ▼
     Department        RequestType        Card / Bank / Template
           │               │
           ▼               ▼
         User ──────► PermissionGroup
           │               │
           │               ▼
           │        ApprovalSettings (levels)
           │               │
           ▼               ▼
         Task          Request ──► Approval
           │               │
           ▼               ▼
     TaskComment       Comment / Attachments
     TaskHistory       AutomatedRequest (generator)
```

---

## 7. Integrations Hierarchy

```
Workspace
 ├── Outlook
 │    ├── OutlookAccount (OAuth)
 │    ├── sync emails / folders / replies / send
 │    └── OutlookEvent (calendar)
 ├── Microsoft Teams
 │    ├── TeamsAccount
 │    ├── TeamsChat
 │    └── sync chats / messages / photos
 └── SMS
      ├── SMSProvider (per company / request type)
      ├── DefaultSMSTemplates
      └── sendTaskSMS / approval SMS / Signature OTP
```

Backend functions under `base44/functions/` implement OAuth callbacks, sync jobs, secure attachments, exports, recurrence generation, and signature OTP.

---

## 8. Settings Hierarchy

```
Settings
 ├── Profile (all users)
 ├── General (companies, departments, banks, workspace)
 ├── Email (Outlook connection / OAuth settings)
 ├── SMS (providers, templates, diagnostics)
 └── Users & Permissions
      ├── Users management / EditUser
      ├── Permission groups / editor
      ├── Request types & form builder
      ├── Accounting document types
      ├── Departments
      ├── Task priorities / operation permissions
      ├── Default card & sort settings
      └── User signatures / stamps
```

---

## 9. Technical Architecture

```
Browser (RTL Arabic UI)
   │  React 18 + Vite + React Router + TanStack Query
   │  Tailwind + Radix/shadcn UI
   ▼
Own API client  (src/api/ownClient.js → exported as base44)
   │  JWT Bearer token
   ▼
NestJS backend  (backend/ on :3000)
   ├── Auth (JWT)
   ├── Entities (Prisma EntityRecord JSON store + User table)
   ├── Functions (ported Base44 function names)
   ├── Uploads (local disk)
   └── Integrations hooks (Outlook / Teams / SMS via env credentials)
```

| Layer | Location |
|-------|----------|
| Pages / routes | `src/pages/`, `src/pages.config.js`, `src/App.jsx` |
| Shell / nav / ACL | `src/Layout.jsx` |
| Feature UI | `src/components/{requests,tasks,settings,...}` |
| API adapter | `src/api/ownClient.js`, `src/api/base44Client.js` |
| Backend | `backend/src/` |
| DB schema | `backend/prisma/schema.prisma` |
| Legacy Base44 schemas (reference) | `base44/entities/*.jsonc` |

### Local run

```bash
# terminal 1
cd backend && npm run start:dev

# terminal 2
npm run dev
```

Default admin: `admin@local.dev` / `admin123`

---

## 10. Typical End-to-End Flows

### Financial request
1. Admin configures Company → Department → Users → Permission Groups → Request Types → Approval Levels.  
2. Employee creates Request (manual or from AutomatedRequest).  
3. Request moves through Approval levels with SMS/in-app alerts.  
4. Financial execution → optional invoice → accounting entry → completed.  
5. Optional: sign related documents; link Outlook/Teams context.

### Task
1. User creates personal or assigned task (optionally from template/recurrence).  
2. Assignees execute (parallel or sequential); comments and history recorded.  
3. Review / quality rating / completion; reports and exports available.

### Template governance
1. Upload template under category/company/department.  
2. Submit for TemplateApproval.  
3. On approve, current version updates; prior versions retained.

---

## 11. Summary

**V16 النظام الإداري الداخلي** is a multi-module internal ERP-lite platform focused on:

1. **Controlled financial approvals** (multi-level, SMS-aware, accounting-aware)  
2. **Operational task execution** (hierarchical, recurring, collaborative)  
3. **Document trust** (signatures/stamps + template governance)  
4. **Corporate card inventory**  
5. **Microsoft 365 + SMS connectivity**  

The structural spine is:

```
Company → Department → User → PermissionGroup → System/Screen/Action
                              ↓
                    Requests / Tasks / Cards / Templates
```

Everything else (approvals, recurrence, reports, integrations) hangs off that organizational and permission hierarchy.
