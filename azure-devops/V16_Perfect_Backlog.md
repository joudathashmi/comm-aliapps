# V16 Backlog Tree

Epics=24, Issues=49, Tasks=83

Import: `V16_AzureDevOps_Import.csv`


## 1. Postgres foundation & migrations

### 1.1 Docker Postgres service ready for local/prod-like run
- **1.1.1 Add Compose Postgres service and volume**
- **1.1.2 Document DATABASE_URL for Postgres**

### 1.2 Prisma PostgreSQL provider + baseline migration
- **1.2.1 Switch Prisma datasource to postgresql**
- **1.2.2 Create and apply baseline migration**

### 1.3 API health check against database
- **1.3.1 Implement /api/v1/health with DB ping**

## 2. Remove Base44 & SDK lock-in

### 2.1 Remove Base44 packages and build plugins
- **2.1.1 Strip Base44 from package.json and Vite**

### 2.2 Own API client only + purge leftover Base44 usage
- **2.2.1 Replace remaining Base44 client calls**
- **2.2.2 Clean env examples (no Base44 keys)**

## 3. Tenant model for marketplace

### 3.1 Tenant table and seed default tenant
- **3.1.1 Add Tenant Prisma model + migration**
- **3.1.2 Seed default tenant record**

### 3.2 tenantId on domain tables + request scoping
- **3.2.1 Add tenantId FKs and migrate data**
- **3.2.2 TenantContext middleware on API**

## 4. Standalone identity & user management

### 4.1 User model and auth API endpoints
- **4.1.1 Implement User model security fields**
- **4.1.2 Build register/login/me JWT endpoints**

### 4.2 Admin approval + Login UI wiring
- **4.2.1 Admin approve/activate user APIs**
- **4.2.2 Wire Login UI and route guards**

## 5. RBAC permission groups

### 5.1 PermissionGroup schema and membership
- **5.1.1 Create PermissionGroup tables + migrate**
- **5.1.2 Seed Admin and Employee groups**

### 5.2 API guards + Settings UI enforcement
- **5.2.1 Implement Nest permission guards**
- **5.2.2 Wire Permission Groups Settings UI**

## 6. Org master data Companies & Departments

### 6.1 Company & Department data model + APIs
- **6.1.1 Create Company/Department Prisma models**
- **6.1.2 Implement org CRUD REST endpoints**

### 6.2 Wire Settings org tabs to own APIs
- **6.2.1 Connect Settings org UI to APIs**

## 7. Banks & request types configuration

### 7.1 Banks + RequestType schema and CRUD APIs
- **7.1.1 Create Bank and RequestType tables**
- **7.1.2 CRUD APIs for banks and request types**

### 7.2 Wire Approvals settings tabs (types & banks)
- **7.2.1 Connect Request Types and Banks UI**

## 8. Approval policies & request numbering

### 8.1 Approval policy levels model + APIs
- **8.1.1 Create ApprovalPolicy tables**
- **8.1.2 Next-approver resolution API**

### 8.2 Per-company request number sequences
- **8.2.1 Implement request number allocator**

## 9. Financial requests board & CRUD

### 9.1 Request schema + create/list APIs
- **9.1.1 Create Request Prisma model**
- **9.1.2 Implement request create and list APIs**

### 9.2 Wire Requests board + New Request UI
- **9.2.1 Connect New Request form**
- **9.2.2 Connect Requests Kanban board**

## 10. Request attachments

### 10.1 Upload storage + metadata APIs
- **10.1.1 Add Upload model and local storage driver**
- **10.1.2 Secure upload/download endpoints**

### 10.2 Wire attachments on New/Edit Request UI
- **10.2.1 Connect request attachment UI controls**

## 11. Approval actions workflow

### 11.1 Decision APIs + history table
- **11.1.1 Create RequestAction history model**
- **11.1.2 Implement approve/reject/return endpoints**

### 11.2 RequestDetails UI + notifications on decision
- **11.2.1 Wire RequestDetails actions and timeline**
- **11.2.2 Create in-app notification on decision**

## 12. Recurring financial requests

### 12.1 Recurring schedule model + generator job
- **12.1.1 Create recurring schedule tables**
- **12.1.2 Implement generator job**

### 12.2 Recurring Requests UI pages
- **12.2.1 Wire RecurringRequests screens**

## 13. Approvals reporting & dashboard metrics

### 13.1 Aggregate endpoints + indexes
- **13.1.1 Build approvals aggregate API**
- **13.1.2 Add DB indexes for report filters**

### 13.2 Wire RequestsReport + Dashboard widgets
- **13.2.1 Connect report and dashboard to aggregates**

## 14. Tasks workspace (core)

### 14.1 Task schema + CRUD/filter APIs
- **14.1.1 Create Task models and migrate**
- **14.1.2 Implement task CRUD and filter APIs**

### 14.2 Wire TasksList inbox/drafts/board UI
- **14.2.1 Connect TasksList to own APIs**

## 15. Tasks calendar, recurrence, report, settings

### 15.1 Calendar feed + recurring tasks backend
- **15.1.1 Calendar feed API**
- **15.1.2 Recurring tasks schedule + generator**

### 15.2 Wire calendar/recurring/report/settings UI
- **15.2.1 Connect calendar and recurring UI**
- **15.2.2 Connect TasksReport and task settings UI**

## 16. Digital signatures & stamps

### 16.1 Signature data model + OTP service
- **16.1.1 Create Signature/Stamp tables**
- **16.1.2 OTP issue/verify + sign API**

### 16.2 Wire SignDocument + SignatureHistory UI
- **16.2.1 Connect SignDocument page**
- **16.2.2 Connect SignatureHistory page**

## 17. Card wallet

### 17.1 Card wallet schema + APIs
- **17.1.1 Create card wallet Prisma models**
- **17.1.2 CRUD + overview metrics APIs**

### 17.2 Wire CardWallet tabs UI
- **17.2.1 Connect CardWallet page tabs**

## 18. Central templates

### 18.1 Template schema + version APIs
- **18.1.1 Create template tables**
- **18.1.2 Implement version approve/publish APIs**

### 18.2 Wire Templates list/categories/new UI
- **18.2.1 Connect templates screens**

## 19. Notes, notifications, favorites

### 19.1 Shell tables + APIs
- **19.1.1 Create Note/Notification/Favorite models**
- **19.1.2 Implement shell data APIs**

### 19.2 Wire header shell components
- **19.2.1 Connect Layout notes/notifications/favorites**

## 20. AR/EN i18n polish

### 20.1 Expand translations for main modules
- **20.1.1 Add translation keys for core screens**
- **20.1.2 Smoke AR and EN on main flows**

### 20.2 Bilingual master-data preview sync
- **20.2.1 Sync master-data language previews to app language**

## 21. Integrations Outlook Teams SMS

### 21.1 Integration ports + env adapters
- **21.1.1 Define IntegrationPort interfaces**
- **21.1.2 Implement env adapters and no-ops**

### 21.2 Email/SMS settings UI + test send path
- **21.2.1 Wire Email and SMS settings tabs**

## 22. Marketplace packaging & first-run

### 22.1 Production Docker images for API and UI
- **22.1.1 Write API production Dockerfile**
- **22.1.2 Write UI production Dockerfile**

### 22.2 Install guide, seed wizard, smoke test
- **22.2.1 First-run seed from env + install docs**
- **22.2.2 Post-install smoke script**

## 23. Security hardening

### 23.1 API abuse protections
- **23.1.1 Rate-limit auth and OTP routes**
- **23.1.2 Helmet CORS and upload validation**

### 23.2 Secrets and package hygiene
- **23.2.1 Audit gitignore and remove secret files**

## 24. Parity QA & cutover sign-off

### 24.1 Parity checklist + E2E smoke
- **24.1.1 Write module parity checklist**
- **24.1.2 Run E2E smoke happy path**

### 24.2 Base44 network audit + P0 fixes + sign-off
- **24.2.1 Network audit for Base44 calls**
- **24.2.2 Fix P0 parity gaps and record sign-off**
