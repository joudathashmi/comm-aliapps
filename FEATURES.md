# V16 — Feature Overview / نظرة على الميزات

**Product:** V16 النظام الإداري الداخلي (Internal Administrative System)  
**Stack:** React + Vite frontend · NestJS + Prisma backend · Arabic RTL (English UI toggle)  
**Screenshots:** embedded in each section below (source files also in `docs/screenshots/`)  
**Word document (screenshots included):** [`V16_Features.docx`](V16_Features.docx)

---

## 1. Login & language

Secure local sign-in (no Base44 hosted auth). Supports login/register, default admin bootstrap, and Arabic ↔ English language switching.

### Screenshot
![Login](docs/screenshots/01-login.png)

| Feature | Description |
|--------|-------------|
| Local JWT auth | Email/password against your own API |
| Registration | New accounts can be created (admin approval still applies) |
| Language toggle | AR / EN UI direction and chrome |
| Default admin | `admin@local.dev` / `admin123` for first run |

---

## 2. Dashboard (نظرة عامة)

Workspace home with cross-system status for financial approvals and tasks.

![Dashboard](docs/screenshots/02-dashboard.png)

| Feature | Description |
|--------|-------------|
| Multi-system shell | Sidebar for Approvals, Tasks, Signatures, Card Wallet, Templates |
| Performance tracking | Delayed / stalled requests and honor-roll views |
| Status cards | Counts by draft, pending approval, returned, recurring, totals |
| Quick switch | Flip tracking between **Approvals** and **Tasks** |
| Header tools | Notes, notifications, language, profile |

---

## 3. Financial approvals — requests

Kanban (and alternate views) for payment / financial requests through their lifecycle.

![Requests board](docs/screenshots/03-requests.png)

| Feature | Description |
|--------|-------------|
| New request | Create financial approval requests |
| Status columns | Draft → returned → confirmation → under approval → financial execution → invoice |
| Search | By number, name, amount |
| Filter & export | Narrow and export request lists |
| View modes | Board / list / other layouts |
| Request cards | Number, amount (SAR), creator, date, source |

### New request form

![New request](docs/screenshots/12-new-request.png)

| Feature | Description |
|--------|-------------|
| Multi-step wizard | Guided creation of a financial request |
| Attachments | Supporting documents |
| Company / type driven | Request types and numbering per company |

### Recurring (automated) requests

![Recurring requests](docs/screenshots/11-recurring-requests.png)

| Feature | Description |
|--------|-------------|
| Schedules | Repeat requests on a cadence |
| Confirmation queue | Auto-generated items awaiting confirmation |
| Same approval path | Generated requests flow into the approvals board |

### Approvals settings (request types & org data)

![Approvals settings](docs/screenshots/10-settings-approvals.png)

![Request types table](docs/screenshots/request-types.png)

| Feature | Description |
|--------|-------------|
| Request types | Per-company/department kinds with AR/EN names |
| Approval policies | Multi-level approval chains |
| Companies / departments / banks | Master data for requests |
| Bilingual fields | Name / subtitle / description language preview synced to app language |

---

## 4. Task management

Assign, triage, and track work with inbox, drafts, team/personal filters, and calendar.

![Tasks](docs/screenshots/04-tasks.png)

| Feature | Description |
|--------|-------------|
| New task | Create tasks with assignees and due dates |
| Inbox | Collect from Email / WhatsApp / Outlook / Teams (when configured) |
| Drafts | Hold incomplete tasks |
| Filters | Assigned to me, team vs personal, meeting vs task |
| Time buckets | All / late / today / tomorrow / future |
| Views | Board, list, calendar, charts |
| Recurring tasks | Automated task schedules |
| Tasks report | Performance / volume reporting |
| Task settings | Statuses, priorities, module defaults |

---

## 5. Digital signatures & stamps

Sign or stamp documents with verification history.

![Sign document](docs/screenshots/05-sign-document.png)

![Signature history](docs/screenshots/06-signature-history.png)

| Feature | Description |
|--------|-------------|
| Sign / stamp | Apply signature or stamp to a document |
| OTP verification | Extra confirmation for signing flows |
| History | Searchable log of past signatures and stamps |
| Verify | Traceability of who signed what and when |

---

## 6. Card wallet

Inventory of company cards, types, categories, usages, and issuers.

![Card wallet](docs/screenshots/07-card-wallet.png)

| Feature | Description |
|--------|-------------|
| Overview | Summary of wallet holdings |
| Cards | Card records and details |
| Types / categories | Classification taxonomy |
| Usages | How cards are used operationally |
| Issuers / banks | Issuing institutions |

---

## 7. Central templates

Controlled document templates with categories and version/approval workflow.

![Templates](docs/screenshots/08-templates.png)

| Feature | Description |
|--------|-------------|
| Template library | Browse and manage central forms |
| Categories | Organize templates |
| Versioning / approval | Controlled publishing of template changes |

---

## 8. Users, permissions & settings

Org administration and workspace configuration.

![Users and permissions](docs/screenshots/09-settings-users.png)

| Feature | Description |
|--------|-------------|
| Users | Activate/deactivate, approve, edit profile fields |
| Permission groups | Systems + screens + fine-grained permissions |
| Profile | Personal preferences |
| General settings | Workspace-wide options |
| Email settings | Outlook / mail integration knobs |
| SMS settings | Providers and default templates |

---

## 9. Cross-cutting capabilities

| Capability | Notes |
|------------|--------|
| Arabic RTL + English | UI language toggle; bilingual master-data fields |
| Permission-gated nav | Systems/screens hidden unless allowed |
| Favorites | Pin frequent screens in the sidebar |
| Notifications | In-app alerts |
| Notes | Personal notes from the header |
| File uploads | Attachments on requests and related flows |
| Own backend | NestJS API + Prisma (SQLite by default); no Base44 runtime |

---

## Screenshot index

| File | Screen |
|------|--------|
| `docs/screenshots/01-login.png` | Login |
| `docs/screenshots/02-dashboard.png` | Dashboard |
| `docs/screenshots/03-requests.png` | Requests board |
| `docs/screenshots/04-tasks.png` | Tasks |
| `docs/screenshots/05-sign-document.png` | Sign document |
| `docs/screenshots/06-signature-history.png` | Signature history |
| `docs/screenshots/07-card-wallet.png` | Card wallet |
| `docs/screenshots/08-templates.png` | Templates |
| `docs/screenshots/09-settings-users.png` | Users & permissions |
| `docs/screenshots/10-settings-approvals.png` | Approvals settings |
| `docs/screenshots/11-recurring-requests.png` | Recurring requests |
| `docs/screenshots/12-new-request.png` | New request |
| `docs/screenshots/request-types.png` | Request types table |

For deeper architecture (entities, approval flows, permissions), see [`SYSTEM_DOCUMENTATION.md`](SYSTEM_DOCUMENTATION.md).
