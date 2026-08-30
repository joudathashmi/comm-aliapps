import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { CheckSquare, Users, User, UserCheck, Loader2 } from "lucide-react";
import TaskSlidePanel from "@/components/tasks/TaskSlidePanel";
import TeamFilterPicker from "@/components/tasks/TeamFilterPicker";
import TeamTasksTable from "@/components/tasks/TeamTasksTable";

// ─── المكون الرئيسي ─────────────────────────────────────────────────────────

export default function TeamsUserTasks({ partnerEmail, partnerExternalId, partnerName, currentUser }) {
  const [activeTab, setActiveTab]         = useState("assigned_to_me");
  const [teamSubFilter, setTeamSubFilter] = useState(null);
  // فلاتر المستخدمين لكل فئة
  const [assigneesFilter, setAssigneesFilter] = useState([]);   // لـ partner_assigned_others
  const [assignersFilter, setAssignersFilter] = useState([]);   // لـ assigned_to_him

  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [showTaskPanel, setShowTaskPanel]   = useState(false);

  // بيانات النظام
  const [allTasks, setAllTasks]           = useState([]);
  const [allUsers, setAllUsers]           = useState([]);
  const [statuses, setStatuses]           = useState([]);
  const [permissionGroups, setPermissionGroups] = useState([]);

  const [loading, setLoading]             = useState(false);
  const [usersReady, setUsersReady]       = useState(false);
  const [partnerUserId, setPartnerUserId] = useState(null);

  // صلاحيات المستخدم الحالي
  const [taskPermissions, setTaskPermissions]                   = useState({});
  const [allowedUserIdsCreatedAssigned, setAllowedCreatedAssigned] = useState([]);
  const [allowedUserIdsPersonal, setAllowedPersonal]             = useState([]);
  const [allowedUserIdsAssigned, setAllowedAssigned]             = useState([]);
  const [isAdmin, setIsAdmin]                                    = useState(false);

  // جلب كل البيانات الأساسية دفعة واحدة
  useEffect(() => {
    setUsersReady(false);
    setPartnerUserId(null);

    Promise.all([
      base44.functions.invoke("getAllUsers").catch(() => ({ data: { users: [] } })),
      base44.entities.TaskStatus.list().catch(() => []),
      base44.entities.PermissionGroup.list().catch(() => []),
    ]).then(([usersRes, statusesRes, groupsRes]) => {
      const users  = usersRes?.data?.users || [];
      const groups = groupsRes || [];
      setAllUsers(users);
      setStatuses(statusesRes || []);
      setPermissionGroups(groups);

      // تحديد partnerUserId
      let found = null;
      if (partnerEmail?.includes("@"))
        found = users.find(u => (u.email || "").toLowerCase() === partnerEmail.toLowerCase());
      if (!found && partnerName) {
        const m = partnerName.match(/^(\d+)/);
        if (m) found = users.find(u => String(u.employee_number || "").trim() === m[1]);
      }
      if (!found && partnerName) {
        const nameOnly = partnerName.replace(/^\d+\s*[-–]\s*/, "").trim().toLowerCase();
        if (nameOnly) found = users.find(u =>
          (u.full_name || "").toLowerCase() === nameOnly ||
          (u.display_name || "").toLowerCase() === nameOnly
        );
      }
      setPartnerUserId(found?.id || null);

      // حساب صلاحيات المستخدم الحالي
      if (!currentUser) { setUsersReady(true); return; }

      if (currentUser.role === "admin") {
        setIsAdmin(true);
        setTaskPermissions({
          view_tasks_created_by_user_assigned: true,
          view_tasks_created_by_user_personal: true,
          view_tasks_assigned_to_user: true,
        });
        setAllowedCreatedAssigned(users.map(u => u.id));
        setAllowedPersonal(users.map(u => u.id));
        setAllowedAssigned(users.map(u => u.id));
        setUsersReady(true);
        return;
      }

      // مستخدم عادي — قراءة من مجموعات الصلاحيات
      const currentUserData = users.find(u => u.id === currentUser.id);
      const userGroupIds = currentUserData?.permission_group_ids || [];

      const perms = {
        view_tasks_created_by_user_assigned: false,
        view_tasks_created_by_user_personal: false,
        view_tasks_assigned_to_user: false,
      };
      const createdAssignedIds = new Set();
      const personalIds        = new Set();
      const assignedIds        = new Set();

      userGroupIds.forEach(gid => {
        const g = groups.find(x => x.id === gid && x.is_active);
        if (!g) return;
        const tp = g.allowed_user_ids_for_tasks || {};

        if (g.permissions?.view_tasks_created_by_user_assigned) {
          perms.view_tasks_created_by_user_assigned = true;
          (tp.view_tasks_created_by_user_assigned_users || []).forEach(id => createdAssignedIds.add(id));
        }
        if (g.permissions?.view_tasks_created_by_user_personal) {
          perms.view_tasks_created_by_user_personal = true;
          (tp.view_tasks_created_by_user_personal_users || []).forEach(id => personalIds.add(id));
        }
        if (g.permissions?.view_tasks_assigned_to_user) {
          perms.view_tasks_assigned_to_user = true;
          (tp.view_tasks_assigned_to_user_users || []).forEach(id => assignedIds.add(id));
        }
      });

      setTaskPermissions(perms);
      setAllowedCreatedAssigned([...createdAssignedIds]);
      setAllowedPersonal([...personalIds]);
      setAllowedAssigned([...assignedIds]);
      setUsersReady(true);
    });
  }, [partnerEmail, partnerExternalId, partnerName, currentUser?.id]);

  // جلب المهام — مرة واحدة عند توفر البيانات الأساسية
  useEffect(() => {
    if (!usersReady || !currentUser || !partnerUserId) return;

    let cancelled = false;
    setLoading(true);

    base44.entities.Task.list()
      .then(tasks => {
        if (cancelled) return;
        tasks.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
        setAllTasks(tasks);
      })
      .catch(() => { if (!cancelled) setAllTasks([]); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [partnerUserId, usersReady, currentUser?.id]);

  // ─── حساب المهام المرئية + قوائم الفلتر ──────────────────────────────────

  // دالة الصلاحية الموحدة (نفس منطق taskVisibilityFilter)
  const canView = (task) => {
    if (isAdmin) return true;
    const uid   = currentUser?.id;
    const email = currentUser?.email;

    const isCreatedByMeAssignedToOthers =
      (task.assigner_id === uid || task.created_by === email) &&
      task.task_category !== "personal" &&
      !task.assignee_ids?.includes(uid);

    const canViewOwnCreatedAssigned = (() => {
      const ud = allUsers.find(u => u.id === uid);
      for (const gid of (ud?.permission_group_ids || [])) {
        const g = permissionGroups.find(x => x.id === gid && x.is_active);
        if (g?.permissions?.view_own_created_tasks_assigned === true) return true;
      }
      return false;
    })();

    const isMyOwn =
      task.assignee_ids?.includes(uid) ||
      (task.task_category === "personal" && (task.assigner_id === uid || task.created_by === email)) ||
      (isCreatedByMeAssignedToOthers && canViewOwnCreatedAssigned);

    if (isMyOwn) return true;

    if (taskPermissions.view_tasks_created_by_user_assigned) {
      const ok = allowedUserIdsCreatedAssigned.some(uid2 => {
        const u = allUsers.find(x => x.id === uid2);
        return (task.assigner_id === uid2 || task.created_by === u?.email) &&
          task.task_category !== "personal" &&
          task.assignee_ids?.length > 0 &&
          !task.assignee_ids?.includes(task.assigner_id);
      });
      if (ok) return true;
    }

    if (taskPermissions.view_tasks_created_by_user_personal) {
      const ok = allowedUserIdsPersonal.some(uid2 => {
        const u = allUsers.find(x => x.id === uid2);
        return (task.assigner_id === uid2 || task.created_by === u?.email) &&
          task.task_category === "personal";
      });
      if (ok) return true;
    }

    if (taskPermissions.view_tasks_assigned_to_user) {
      if (task.task_category !== "personal") {
        if (task.assignee_ids?.some(id => allowedUserIdsAssigned.includes(id))) return true;
      }
    }

    return false;
  };

  // المهام المصفاة حسب التبويب + الفلتر + الصلاحيات
  const visibleTasks = React.useMemo(() => {
    if (!partnerUserId || !currentUser || allTasks.length === 0) return [];

    let base = [];

    if (activeTab === "assigned_to_me") {
      // أنشأها هو وأسندها لي
      base = allTasks.filter(
        t => t.assigner_id === partnerUserId && t.assignee_ids?.includes(currentUser.id)
      );
    } else if (activeTab === "assigned_by_me") {
      // أنشأتها أنا وأسندتها له
      base = allTasks.filter(
        t => t.assigner_id === currentUser.id && t.assignee_ids?.includes(partnerUserId)
      );
    } else if (activeTab === "team" && teamSubFilter) {
      if (teamSubFilter === "partner_assigned_others") {
        base = allTasks.filter(
          t => t.assigner_id === partnerUserId && t.task_category === "assigned"
        );
        // تطبيق فلتر المُسند إليه
        if (assigneesFilter.length > 0) {
          base = base.filter(t => t.assignee_ids?.some(id => assigneesFilter.includes(id)));
        }
      } else if (teamSubFilter === "partner_personal") {
        base = allTasks.filter(
          t => t.assigner_id === partnerUserId && t.task_category === "personal"
        );
      } else if (teamSubFilter === "assigned_to_him") {
        base = allTasks.filter(
          t => t.assignee_ids?.includes(partnerUserId) && t.task_category === "assigned"
        );
        // تطبيق فلتر المُنشئ
        if (assignersFilter.length > 0) {
          base = base.filter(t => assignersFilter.includes(t.assigner_id));
        }
      }
      // تطبيق الصلاحيات على مهام الفريق
      base = base.filter(t => canView(t));
    }

    return base;
  }, [allTasks, activeTab, teamSubFilter, partnerUserId, currentUser?.id, assigneesFilter, assignersFilter, taskPermissions, allowedUserIdsCreatedAssigned, allowedUserIdsPersonal, allowedUserIdsAssigned, isAdmin]);

  // استخراج المستخدمين لقوائم الفلتر — تُحتسب دائماً (بغض النظر عن الفلتر المطبق)
  // لأن المستخدم يتصفح القائمة الفرعية قبل تطبيق الفلتر
  const assigneeUsersForFilter = React.useMemo(() => {
    if (!partnerUserId) return [];
    const base = allTasks.filter(
      t => t.assigner_id === partnerUserId && t.task_category === "assigned" && canView(t)
    );
    const ids = new Set(base.flatMap(t => t.assignee_ids || []));
    return allUsers.filter(u => ids.has(u.id));
  }, [allTasks, partnerUserId, allUsers, isAdmin, taskPermissions, allowedUserIdsCreatedAssigned, allowedUserIdsAssigned]);

  const assignerUsersForFilter = React.useMemo(() => {
    if (!partnerUserId) return [];
    const base = allTasks.filter(
      t => t.assignee_ids?.includes(partnerUserId) && t.task_category === "assigned" && canView(t)
    );
    const ids = new Set(base.map(t => t.assigner_id).filter(Boolean));
    return allUsers.filter(u => ids.has(u.id));
  }, [allTasks, partnerUserId, allUsers, isAdmin, taskPermissions, allowedUserIdsCreatedAssigned, allowedUserIdsAssigned]);

  // ─── helpers ──────────────────────────────────────────────────────────────

  // ─── guards ───────────────────────────────────────────────────────────────
  if (!usersReady) return (
    <div className="flex items-center justify-center py-10">
      <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
    </div>
  );

  if (!partnerUserId) return (
    <div className="flex flex-col items-center justify-center py-12 text-center gap-2">
      <Users className="w-8 h-8 text-gray-300" />
      <p className="text-sm text-gray-500">لم يتم العثور على هذا المستخدم في النظام</p>
      <p className="text-xs text-gray-400">{partnerName || partnerEmail || "—"}</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-3" dir="rtl">

      {/* ─── شريط التبويبات ─────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1">
        <button
          onClick={() => { setActiveTab("assigned_to_me"); setTeamSubFilter(null); setAssigneesFilter([]); setAssignersFilter([]); }}
          className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeTab === "assigned_to_me" ? "bg-gray-900 text-white shadow" : "text-gray-600 hover:bg-gray-200"
          }`}
        >
          <User className="w-3.5 h-3.5 shrink-0" />
          مسندة لي
        </button>

        <button
          onClick={() => { setActiveTab("assigned_by_me"); setTeamSubFilter(null); setAssigneesFilter([]); setAssignersFilter([]); }}
          className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeTab === "assigned_by_me" ? "bg-gray-900 text-white shadow" : "text-gray-600 hover:bg-gray-200"
          }`}
        >
          <UserCheck className="w-3.5 h-3.5 shrink-0" />
          أسندتها له
        </button>

        {/* تبويبة الفريق — تستخدم نفس منتقي فلتر صفحة المهام */}
        <div className="flex-1">
          <TeamFilterPicker
            filterType={
              teamSubFilter === "partner_assigned_others" ? "assigned"
              : teamSubFilter === "partner_personal" ? "personal"
              : teamSubFilter === "assigned_to_him" ? "assigned_to"
              : null
            }
            selectedUserIds={teamSubFilter === "partner_assigned_others" ? assigneesFilter : assignersFilter}
            onChange={(type, ids) => {
              const mapped =
                type === "assigned" ? "partner_assigned_others"
                : type === "personal" ? "partner_personal"
                : type === "assigned_to" ? "assigned_to_him"
                : null;
              setActiveTab("team");
              setTeamSubFilter(mapped);
              if (mapped === "partner_assigned_others") {
                setAssigneesFilter(ids);
                setAssignersFilter([]);
              } else if (mapped === "assigned_to_him") {
                setAssignersFilter(ids);
                setAssigneesFilter([]);
              } else {
                setAssigneesFilter([]);
                setAssignersFilter([]);
              }
            }}
            currentUser={currentUser}
            forceShowAllTypes
            usersByType={{
              assigned: assigneeUsersForFilter,
              personal: [],
              assigned_to: assignerUsersForFilter,
            }}
          />
        </div>
      </div>

      {/* ─── قائمة المهام (جدول بنفس تصميم ضغط العمل) ──────────────────── */}
      {(activeTab !== "team" || teamSubFilter) && (
        loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
          </div>
        ) : (
          <TeamTasksTable
            tasks={visibleTasks}
            allUsers={allUsers}
            partnerUserId={partnerUserId}
            statuses={statuses}
            onOpenTask={(id) => { setSelectedTaskId(id); setShowTaskPanel(true); }}
          />
        )
      )}

      {showTaskPanel && selectedTaskId && (
        <TaskSlidePanel
          taskId={selectedTaskId}
          open={showTaskPanel}
          onOpenChange={(open) => { setShowTaskPanel(open); if (!open) setSelectedTaskId(null); }}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}