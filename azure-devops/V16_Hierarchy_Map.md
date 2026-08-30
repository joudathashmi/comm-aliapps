# V16 hierarchy map (expected parent → children)
After importing `V16_Fix_Hierarchy.csv`, open **Boards → Backlogs**, set level to **Epics**, expand each epic.
Or Queries → Query type **Tree of work items** → Parent/Child.

## Epic 144: 1. Postgres foundation & migrations
- Issue 145: Run API on PostgreSQL locally
  - Task 146: 1.1 Add docker-compose Postgres service with volume and DATABASE_URL
  - Task 147: 1.2 Convert Prisma schema to PostgreSQL provider
  - Task 148: 1.3 Baseline migration + migrate/seed npm scripts
  - Task 149: 1.4 Health endpoint /api/v1/health with DB check

## Epic 150: 2. Remove Base44 & third-party SDK lock-in
- Issue 151: Ship with zero Base44 runtime dependency
  - Task 152: 2.1 Purge @base44 packages and vite plugin from package.json
  - Task 153: 2.2 Replace remaining Base44 client calls with own API client
  - Task 154: 2.3 Remove Base44 URLs and app-params leftovers
  - Task 155: 2.4 Document standalone .env.example (FE+BE) with no Base44 keys

## Epic 156: 3. Tenant model for marketplace installs
- Issue 157: Isolate customer data by tenant
  - Task 158: 3.1 Add Tenant table and seed default tenant
  - Task 159: 3.2 Add tenant_id FKs to core domain tables
  - Task 160: 3.3 TenantContext middleware (JWT claim / host)
  - Task 161: 3.4 Update seed for one demo tenant + admin

## Epic 162: 4. Standalone identity & user management
- Issue 163: Own register login and admin approval
  - Task 164: 4.1 Postgres User model (email hash active admin_approved)
  - Task 165: 4.2 Auth APIs: register login refresh logout
  - Task 166: 4.3 Admin approve/activate user APIs
  - Task 167: 4.4 Wire Login UI to standalone auth and route guards

## Epic 168: 5. RBAC permission groups
- Issue 169: Permission groups control systems screens and API
  - Task 170: 5.1 PermissionGroup + membership tables
  - Task 171: 5.2 NestJS RequireSystem / RequirePermission guards
  - Task 172: 5.3 Wire Settings Users & Permission Groups UI
  - Task 173: 5.4 Seed Admin and Employee default groups

## Epic 174: 6. Org master data Companies & Departments
- Issue 175: Companies and department trees in Postgres
  - Task 176: 6.1 Company and Department Prisma models
  - Task 177: 6.2 REST CRUD + list/filter endpoints
  - Task 178: 6.3 Wire Settings org tabs to new APIs

## Epic 179: 7. Banks & request-type configuration
- Issue 180: Configure banks and request types
  - Task 181: 7.1 Bank and RequestType tables + migrations
  - Task 182: 7.2 CRUD APIs for banks and request types
  - Task 183: 7.3 Wire Approvals settings tabs (RequestTypes Banks)

## Epic 184: 8. Approval policies & numbering
- Issue 185: Approval chains and company request numbers
  - Task 186: 8.1 ApprovalPolicy tables (levels roles/users)
  - Task 187: 8.2 Request number sequence per company
  - Task 188: 8.3 API to resolve next approvers for a request

## Epic 189: 9. Financial requests CRUD & board
- Issue 190: Requests Kanban against Postgres
  - Task 191: 9.1 Request table + status enum + money fields
  - Task 192: 9.2 List/filter/search request APIs for Kanban
  - Task 193: 9.3 Create/update draft request APIs
  - Task 194: 9.4 Wire Requests board UI to own APIs

## Epic 195: 10. Request attachments uploads
- Issue 196: Attach files to requests without Base44 storage
  - Task 197: 10.1 Upload table + local storage driver
  - Task 198: 10.2 Upload/download endpoints with authz
  - Task 199: 10.3 Wire attachment UI on New/Edit Request

## Epic 200: 11. Approval actions workflow
- Issue 201: Approve reject return with history
  - Task 202: 11.1 RequestAction / history table
  - Task 203: 11.2 Approve reject return API endpoints
  - Task 204: 11.3 Wire RequestDetails action UI and timeline
  - Task 205: 11.4 In-app notification on decision

## Epic 206: 12. Recurring financial requests
- Issue 207: Schedule recurring requests into confirmation queue
  - Task 208: 12.1 RecurringRequest schedule tables
  - Task 209: 12.2 Generator job for pending-confirmation requests
  - Task 210: 12.3 Wire RecurringRequests UI pages

## Epic 211: 13. Approvals performance report
- Issue 212: Approvals report and dashboard metrics from Postgres
  - Task 213: 13.1 Aggregate endpoints (delayed stalled throughput)
  - Task 214: 13.2 Wire RequestsReport + dashboard widgets
  - Task 215: 13.3 Add indexes for report filters

## Epic 216: 14. Tasks core CRUD & workspace
- Issue 217: Tasks workspace on Postgres
  - Task 218: 14.1 Task + TaskAssignee tables
  - Task 219: 14.2 Task list/filter APIs (time buckets assigned-to-me)
  - Task 220: 14.3 Create/update/complete task APIs
  - Task 221: 14.4 Wire TasksList UI to own APIs

## Epic 222: 15. Task views calendar report settings
- Issue 223: Calendar recurring tasks report and settings
  - Task 224: 15.1 Calendar feed API by date range
  - Task 225: 15.2 Recurring tasks schedule + generator
  - Task 226: 15.3 TasksReport aggregates + UI wire
  - Task 227: 15.4 TaskStatus/Priority settings tables + UI

## Epic 228: 16. Digital signatures & stamps
- Issue 229: Sign stamp OTP and history on own stack
  - Task 230: 16.1 Signature/Stamp tables + file links
  - Task 231: 16.2 OTP issue/verify service with rate limit
  - Task 232: 16.3 Wire SignDocument + SignatureHistory UI

## Epic 233: 17. Card wallet domain
- Issue 234: Card wallet tabs on Postgres
  - Task 235: 17.1 Card wallet Prisma models
  - Task 236: 17.2 CRUD + overview metrics APIs
  - Task 237: 17.3 Wire CardWallet page tabs

## Epic 238: 18. Central templates & categories
- Issue 239: Templates library with version approval
  - Task 240: 18.1 Template TemplateVersion Category tables
  - Task 241: 18.2 Template CRUD + version approve APIs
  - Task 242: 18.3 Wire TemplatesList Categories NewTemplate UI

## Epic 243: 19. Notes notifications & favorites
- Issue 244: Shell notes notifications favorites persistence
  - Task 245: 19.1 Note Notification Favorite tables
  - Task 246: 19.2 APIs for notes notifications favorites
  - Task 247: 19.3 Wire header shell components

## Epic 248: 20. i18n AR/EN product polish
- Issue 249: Full bilingual AR/EN UI for marketplace
  - Task 250: 20.1 Expand translations dictionary for main modules
  - Task 251: 20.2 Replace hardcoded Arabic on top pages
  - Task 252: 20.3 Verify bilingual master-data preview sync

## Epic 253: 21. Integrations adapters Outlook Teams SMS
- Issue 254: Optional Outlook Teams SMS adapters
  - Task 255: 21.1 Define IntegrationPort interfaces (Mail Chat Sms)
  - Task 256: 21.2 Implement SMS + mail adapters from env
  - Task 257: 21.3 Wire Email/SMS settings tabs

## Epic 258: 22. Marketplace packaging & first-run
- Issue 259: One-command install for marketplace buyers
  - Task 260: 22.1 Production Dockerfile for API and UI
  - Task 261: 22.2 Install guide + production .env.example
  - Task 262: 22.3 First-run seed script (tenant + admin from env)
  - Task 263: 22.4 Post-install smoke test script

## Epic 264: 23. Security hardening for marketplace
- Issue 265: Production security baseline
  - Task 266: 23.1 Rate-limit auth and OTP routes
  - Task 267: 23.2 Helmet CORS upload size validation
  - Task 268: 23.3 Verify gitignore blocks secrets DB uploads

## Epic 269: 24. Parity QA & cutover checklist
- Issue 270: Confirm feature parity without Base44
  - Task 271: 24.1 Write module parity checklist
  - Task 272: 24.2 E2E smoke: login request approve task
  - Task 273: 24.3 Network audit: zero Base44 calls
  - Task 274: 24.4 Fix P0 parity gaps found in QA

