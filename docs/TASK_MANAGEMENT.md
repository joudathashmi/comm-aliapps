# Task Management App — Full Guide  
# نظام إدارة المهام — دليل كامل

**App name (AR):** نظام إدارة المهام  
**App name (EN):** Task Management System  
**System key (permissions):** `tasks`  
**Product:** V16 النظام الإداري الداخلي  

This document is the **task-management-specific** product & operations guide. For all apps together, see [`APPS_OVERVIEW.md`](APPS_OVERVIEW.md).

---

## 1. What this app is

Task Management is the workspace where people:

- Create **personal** or **assigned** work  
- Track status, priority, due dates, and progress  
- Collaborate with comments, history, and quality ratings  
- Run **recurring** tasks on a schedule  
- View **calendar / board / list / report**  
- Optionally pull work from **Outlook / Teams / email-style inbox**  
- Send **SMS** reminders when configured  

It is **not** the Financial Approvals app. Approvals = money requests. Tasks = operational work (and meetings).

---

## 2. Where to find it (screens)

| Screen (EN) | Arabic (nav) | Route (approx.) | Permission screen key |
|-------------|--------------|-----------------|------------------------|
| Tasks workspace | المهام | `/taskslist` | `tasks` |
| Recurring tasks | المهام الآلية | `/recurringtasks` | `recurring_tasks` |
| Tasks report | تقرير المهام | `/tasksreport` | `tasks_report` |
| Task settings | إعدادات نظام المهام | Settings `?tab=tasks` | `tasks_settings` |
| New / Edit / Details | — | `/newtask`, `/edittask`, … | via tasks |

Sidebar system title: **نظام إدارة المهام**.

---

## 3. Core concepts

### 3.1 Task categories

| Value | Meaning |
|-------|---------|
| **Personal** (`personal`) | Owned/worked mainly by the creator for themselves |
| **Assigned** (`assigned`) | Given to one or more people to execute/review |

### 3.2 Classification

| Value | Meaning |
|-------|---------|
| **Task** | Normal work item |
| **Meeting** | Meeting-type item (often calendar-linked) |

### 3.3 Assignment modes (`task_type`)

| Mode | Behavior |
|------|----------|
| **Individual** | Single execution path |
| **Multi parallel** | Several assignees work at the same time |
| **Multi sequential** | Handoff order via `current_assignee_index` |

### 3.4 Assignment type

| Type | Meaning |
|------|---------|
| **Execution** | Do the work |
| **Review** | Review / quality gate |

### 3.5 Hierarchy (work breakdown)

```
Parent Task
 ├── Child Task          (parent_task_id)
 └── Checklist sub-items (sub_tasks_checklist[])
```

- **Child tasks** = real related tasks in the system  
- **Checklist items** = lightweight steps inside one task card  

---

## 4. Task data model (fields that matter)

```
Task
 ├── title / description / number
 ├── task_category: personal | assigned
 ├── task_classification: task | meeting
 ├── task_type: individual | multi_parallel | multi_sequential
 ├── parent_task_id
 ├── sub_tasks_checklist[]
 ├── assigner_id
 ├── assignee_ids[] / executor_ids[]
 ├── assignment_type: execution | review
 ├── status_id → TaskStatus
 ├── priority_id → TaskPriority
 ├── start / due dates, reminders
 ├── progress %, estimated/actual hours
 ├── tags
 ├── quality rating (on completion/review)
 ├── recurrence rules (if recurring template)
 └── links: inbox item, Outlook event, related files
```

### Supporting records

| Entity | Role |
|--------|------|
| `TaskStatus` | Configurable statuses (settings) |
| `TaskPriority` | Configurable priorities (settings) |
| `TaskSettings` | Module defaults / behavior |
| `TaskComment` | Discussion thread |
| `TaskHistory` | Audit of changes / transitions |
| `Inbox` | External items waiting to become/link tasks |

---

## 5. Main workspace UX (Tasks list)

The primary screen is a **triage workspace**, not only a plain table.

### 5.1 Columns / areas (typical)

| Area | Purpose |
|------|---------|
| **Inbox (الوارد)** | Incoming items (manual + Email / WhatsApp / Outlook / Teams when enabled) |
| **Drafts (المسودة)** | Incomplete tasks not yet started/published |
| **Working board / drop zone** | Active triage; time buckets: All / Late / Today / Tomorrow / Future |
| **Calendar toggle** | Switch inbox ↔ calendar at bottom on mobile/desktop variants |

### 5.2 Filters & views

- Assigned to me / team / personal  
- Meeting vs task classification  
- Board / list / calendar / charts / gantt-style views (UI toggles)  
- Search by title or task number  
- Advanced filter sidebar  

### 5.3 Actions

| Action | Description |
|--------|-------------|
| **+ New task** | Opens create panel/form |
| **Actions menu** | Bulk and utility operations |
| **Export** | Export task lists/reports |
| **Import** | Excel import (`ImportTasks`) |
| **Link inbox** | Attach external inbox item to a task |

---

## 6. Lifecycle (happy path)

```
Create (draft or direct)
   → Assign people + due date + priority + status
   → Work / comment / update progress
   → (Optional) review / quality rating
   → Complete
   → Visible in reports & history
```

### Recurring path

```
Recurring template (cadence)
   → Generator job creates task instance
   → Appears in workspace for assignees
   → Same lifecycle as normal tasks
```

---

## 7. Recurring Tasks app area

**Screen:** المهام الآلية (`RecurringTasks`)

Configure schedules that auto-generate tasks:

- Cadence (daily / weekly / monthly / …)  
- Template fields (title, assignees, priority, …)  
- Next run time  
- Manual “generate now” where supported  

Backend reference functions (legacy names still used via own API adapter):  
`automatedTasksGeneration`, `automatedTasksTick`, `generateTaskNow`.

---

## 8. Tasks Report

**Screen:** تقرير المهام (`TasksReport`)

Use for management visibility:

- Volume by status / assignee / period  
- Performance / completion views  
- Export where enabled  

Feed the same underlying Task records — not a separate database.

---

## 9. Task Settings (admin)

Under **Settings → Tasks** (and related tabs):

| Setting | Purpose |
|---------|---------|
| Task statuses | Names, order, terminal states |
| Task priorities | Names, colors/weights |
| Task settings / defaults | Module defaults, card layout prefs |
| Operation permissions | Who may bulk-edit, import, etc. (via permission groups) |

Users also store **personal** task card/view defaults on their profile.

---

## 10. Bulk operations

Dedicated bulk pages/actions (examples in `src/pages/`):

| Bulk op | Purpose |
|---------|---------|
| Bulk assign | Change assignees on many tasks |
| Bulk change dates | Shift start/due |
| Bulk change priority | Set priority in batch |
| Bulk manage tags | Add/remove tags |
| Bulk set recurrence | Apply recurrence |
| Bulk set reminder | Reminders in batch |
| Bulk add comment | Comment many tasks |
| Duplicate task | Clone a task |

Always respect permission groups before exposing these actions.

---

## 11. Integrations that touch Tasks

| Source | How it helps Tasks |
|--------|--------------------|
| **Outlook mail** | Inbox items / replies linked to tasks |
| **Outlook calendar** | Meetings / events beside task calendar |
| **Teams** | Chats/messages into inbox / conversation UI |
| **SMS** | Task reminder / notification texts (`sendTaskSMS`) |

If credentials are empty, Task Management still works; inbox integrations stay idle.

---

## 12. Permissions (what to configure)

In Permission Groups, enable as needed:

| Key | Effect |
|-----|--------|
| System `tasks` | Show Task Management system in sidebar |
| Screen `tasks` | Open main workspace |
| Screen `recurring_tasks` | Recurring schedules |
| Screen `tasks_report` | Reports |
| Screen `tasks_settings` | Admin task settings |
| Fine permissions | create / edit / delete / bulk / import / export (as defined in group editor) |

Without `tasks` system access, the whole app is hidden from the nav.

---

## 13. How Tasks relate to other apps

| Other app | Relationship |
|-----------|--------------|
| **Dashboard** | Shows task delayed/stalled-style widgets when Tasks tracking is selected |
| **Approvals** | Separate money workflow — do not mix request statuses with task statuses |
| **Signatures** | Independent; a task may reference docs but signing is its own app |
| **Templates** | May inspire task content; templates are not tasks |
| **Notes / Notifications** | Notifications often fire on assign/complete/reminder |
| **Settings** | Users, departments, priorities, statuses live here |

---

## 14. End-to-end examples

### A) Simple assigned task
1. User opens **المهام** → **+ مهمة جديدة**  
2. Sets title, assignee, due date, priority, status  
3. Saves → appears in assignee’s “assigned to me” / board  
4. Assignee comments and completes  
5. History + report reflect completion  

### B) Meeting with calendar
1. Create task classification **Meeting**  
2. Link/create Outlook event if connected  
3. Track in calendar view  

### C) Recurring weekly ops task
1. Open **المهام الآلية**  
2. Define weekly template + assignees  
3. Generator creates instances  
4. Team clears them like normal tasks  

### D) Inbox → task
1. Item arrives in Inbox (Outlook/Teams/manual)  
2. User links or converts to a task  
3. Continues in normal lifecycle  

---

## 15. Implementation map (for developers)

| Area | Location |
|------|----------|
| Pages | `src/pages/TasksList.jsx`, `Tasks.jsx`, `NewTask.jsx`, `EditTask.jsx`, `RecurringTasks.jsx`, `TasksReport.jsx`, bulk pages |
| Components | `src/components/tasks/*` |
| Settings tabs | `src/components/settings/*Task*` |
| Nav / ACL | `src/Layout.jsx` (`tasksSystemItems`, `canAccessSystem('tasks')`) |
| API client | `src/api/ownClient.js` (entity + functions) |
| Backend | NestJS entities/functions modules; Prisma models for Task* |
| Legacy schemas | `base44/entities/Task.jsonc`, `TaskStatus.jsonc`, `TaskPriority.jsonc`, … |
| Standalone rebuild epics | Azure DevOps import — Epics **14** and **15** in `azure-devops/V16_AzureDevOps_Import.csv` |

---

## 16. Standalone / marketplace notes

For the rebuild (no Base44):

1. Persist Task / Status / Priority / Comments / History in **Postgres** (normalized tables).  
2. Keep the **same UI** (TasksList columns, filters, recurring, report).  
3. Recurrence via Nest scheduler job (replace Base44 tick functions).  
4. Inbox integrations remain **optional adapters**.  

See `azure-devops/STANDALONE_ARCHITECTURE.md` and backlog Epics 14–15.

---

## 17. Quick checklist (acceptance)

- [ ] User with `tasks` permission sees نظام إدارة المهام  
- [ ] Can create personal and assigned tasks  
- [ ] Filters: assigned-to-me, team, late/today work  
- [ ] Parent/child and checklist work  
- [ ] Comments + history recorded  
- [ ] Recurring schedule generates instances  
- [ ] Tasks report shows counts  
- [ ] Settings can edit statuses/priorities  
- [ ] Without permission, app is hidden and API returns 403  

---

## 18. Summary

**Task Management** is V16’s operational execution app: create work, assign people, track to done, recur what repeats, and report on it — with optional Outlook/Teams/SMS — while sharing the same login, companies, departments, and permission model as Approvals, Signatures, Wallet, and Templates.
