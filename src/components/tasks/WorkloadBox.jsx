import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { BarChart2, AlertCircle, ChevronDown, ChevronUp, ExternalLink, ChevronLeft, ChevronRight, AlertTriangle, PanelLeftOpen, Video } from "lucide-react";
import { format, addDays, parseISO, startOfDay, endOfDay, addWeeks } from "date-fns";
import { ar } from "date-fns/locale";
import { createPageUrl } from "@/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import TaskSlidePanel from "./TaskSlidePanel";
import OutlookEventSlidePanel from "./OutlookEventSlidePanel";
import { useUsersMeetings, normalizeMeeting } from "@/hooks/useUserMeetings";

export default function WorkloadBox({ assigneeIds = [], startDate, dueDate, users = [], currentTaskId = null, dailyHours = null, currentTaskNumber = null, currentTaskTitle = null, currentUser = null, permissionGroups = [], allUsers = [], taskSettings = null }) {
  // التحقق من الصلاحيات
  const canViewTaskDetails = React.useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    if (!allUsers?.length || !permissionGroups?.length) return false;

    const currentUserData = allUsers.find(u => u.id === currentUser.id);
    if (!currentUserData) return false;
    const userGroupIds = currentUserData.permission_group_ids || [];
    if (!userGroupIds.length) return false;

    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (group?.permissions?.view_workload_task_details === true) {
        const allowedUserIds = group.allowed_user_ids_for_tasks?.view_workload_task_details_users || [];
        if (!allowedUserIds.length) return true;
        return assigneeIds.some(id => allowedUserIds.includes(id));
      }
    }
    return false;
  }, [currentUser, allUsers, assigneeIds, permissionGroups]);

  const canViewWorkload = React.useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    // إذا لم تكن البيانات محملة بعد، انتظر
    if (!allUsers?.length || !permissionGroups?.length) return false;

    const currentUserData = allUsers.find(u => u.id === currentUser.id);
    if (!currentUserData) return false;
    const userGroupIds = currentUserData.permission_group_ids || [];
    if (!userGroupIds.length) return false;

    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (group?.permissions?.view_workload_for_employees === true) {
        const allowedUserIds = group.allowed_user_ids_for_tasks?.view_workload_for_employees_users || [];
        if (!allowedUserIds.length) return true;
        return assigneeIds.some(id => allowedUserIds.includes(id));
      }
    }
    return false;
  }, [currentUser, allUsers, assigneeIds, permissionGroups]);

  const show = assigneeIds.length > 0 && canViewWorkload;

  const { data: allTasks = [], isLoading } = useQuery({
    queryKey: ["tasks-workload"],
    queryFn: () => base44.entities.Task.list(),
    enabled: show,
    staleTime: 30000,
  });

  const { data: taskStatuses = [] } = useQuery({
    queryKey: ["task-statuses-workload"],
    queryFn: () => base44.entities.TaskStatus.list("order"),
    enabled: show,
  });

  const [slidePanelTaskId, setSlidePanelTaskId] = React.useState(null);
  const [slidePanelOpen, setSlidePanelOpen] = React.useState(false);

  const openTaskPanel = (taskId) => {
    setSlidePanelTaskId(taskId);
    setSlidePanelOpen(true);
  };

  const [viewEvent, setViewEvent] = React.useState(null);

  const openMeetingPanel = (meetingId) => {
    const raw = (meetings || []).find((m) => m.id === meetingId);
    if (raw) setViewEvent(raw);
  };

  const [expandedDays, setExpandedDays] = React.useState(new Set());
  const [showOverdueTasks, setShowOverdueTasks] = React.useState(false);
  const [workFilter, setWorkFilter] = React.useState("all"); // "all" | "inside" | "outside" | "partial"
  const [selectedUserId, setSelectedUserId] = React.useState(null);
  const [weekOffset, setWeekOffset] = React.useState(0); // التنقل بين الأسابيع
  const [monthOffset, setMonthOffset] = React.useState(0); // التنقل بين الشهور
  const [viewMode, setViewMode] = React.useState("workWeek"); // "fullWeek" | "workWeek" | "month"
  // الحالات المستبعدة افتراضياً (requires_assigner_review + is_final)
  // تُحسب بعد تحميل taskStatuses - انظر defaultExcludedStatusIds
  const [selectedStatusIds, setSelectedStatusIds] = React.useState(null); // null = لم يُهيَّأ بعد
  const [showStatusFilter, setShowStatusFilter] = React.useState(false);

  // إغلاق dropdown الحالات عند النقر خارجه
  React.useEffect(() => {
    if (!showStatusFilter) return;
    const handler = (e) => {
      if (!e.target.closest('[data-status-filter]')) setShowStatusFilter(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showStatusFilter]);

  // عرض جميع الموظفين المسندين بدون تصفية حسب الصلاحيات
  const allAssignedUsers = React.useMemo(
    () => users.filter(u => assigneeIds.includes(u.id)),
    [users, assigneeIds]
  );

  // إذا كان هناك موظف واحد فقط، يُستخدم مباشرة؛ وإلا يُستخدم المختار من الـ dropdown
  const selectedUsers = React.useMemo(() => {
    if (allAssignedUsers.length <= 1) return allAssignedUsers;
    if (selectedUserId) return allAssignedUsers.filter(u => u.id === selectedUserId);
    return allAssignedUsers.length > 0 ? [allAssignedUsers[0]] : [];
  }, [allAssignedUsers, selectedUserId]);

  // تعيين الموظف الأول تلقائياً عند تغيير المسندين
  React.useEffect(() => {
    if (allAssignedUsers.length > 0) {
      setSelectedUserId(allAssignedUsers[0].id);
    }
  }, [assigneeIds.join(",")]);

  // جلب اجتماعات Outlook للموظفين المختارين فقط
  const selectedUserIds = (selectedUsers || []).map(u => u.id);
  const { data: meetings = [] } = useUsersMeetings(selectedUserIds, show);

  const totalDailyWorkHours = React.useMemo(() => {
    let total = 0;
    selectedUsers.forEach(u => {
      (u.work_periods || [{ start_time: "09:00", end_time: "17:00" }]).forEach(p => {
        const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
        const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
        total += (eh + em / 60) - (sh + sm / 60);
      });
    });
    return total || 8;
  }, [selectedUsers]);

  React.useEffect(() => {
    if (!show) return;
    if (!startDate && !dueDate) return;
    const newExpanded = new Set();
    const todayLocal = startOfDay(new Date());
    const daysLocal = Array.from({ length: 7 }, (_, i) => addDays(todayLocal, i));
    daysLocal.forEach((day, idx) => {
      const s = startDate ? startOfDay(parseISO(startDate)) : null;
      const e = dueDate ? endOfDay(parseISO(dueDate)) : null;
      const d = startOfDay(day);
      const inRange = (s && e) ? (d >= s && d <= e) : s ? d.getTime() === s.getTime() : e ? d.getTime() === startOfDay(parseISO(dueDate)).getTime() : false;
      if (inRange) newExpanded.add(idx);
    });
    setExpandedDays(newExpanded);
  }, [startDate, dueDate, show]);

  const today = startOfDay(new Date());
  const weekStart = addWeeks(today, weekOffset);
  
  // حساب شهر العرض للوضع "month"
  const monthDate = React.useMemo(() => {
    const d = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    return d;
  }, [monthOffset]);

  // حساب الأيام بناءً على وضع العرض
  let days;
  if (viewMode === "fullWeek") {
    days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  } else if (viewMode === "workWeek") {
    const allWorkDayNumbers = new Set();
    selectedUsers.forEach(u => {
      if (u.work_periods && u.work_periods.length > 0) {
        u.work_periods.forEach(p => {
          if (p.day_of_week !== undefined) {
            allWorkDayNumbers.add(p.day_of_week);
          }
        });
      }
    });
    if (allWorkDayNumbers.size === 0) {
      [0, 1, 2, 3, 4].forEach(d => allWorkDayNumbers.add(d));
    }
    days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
      .filter(d => allWorkDayNumbers.has(d.getDay()));
  } else {
    // شهر كامل - جميع أيام الشهر
    const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
    days = Array.from({ length: daysInMonth }, (_, i) =>
      new Date(monthDate.getFullYear(), monthDate.getMonth(), i + 1)
    );
  }

  const isTaskInWorkPeriod = React.useCallback((task) => {
    if (!task.start_date && !task.due_date) return "all";
    const taskAssignees = selectedUsers.filter(u => task.assignee_ids?.includes(u.id));
    const checkInside = (dateStr) => {
      if (!dateStr) return false;
      const d = new Date(dateStr);
      const timeInMins = d.getHours() * 60 + d.getMinutes();
      return taskAssignees.some(u => {
        const wp = u.work_periods?.length > 0 ? u.work_periods : [{ start_time: "09:00", end_time: "17:00" }];
        return wp.some(p => {
          const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
          const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
          return timeInMins >= sh * 60 + sm && timeInMins <= eh * 60 + em;
        });
      });
    };
    const startInside = task.start_date ? checkInside(task.start_date) : true;
    const endInside = task.due_date ? checkInside(task.due_date) : true;
    if (startInside && endInside) return "inside";
    if (!startInside && !endInside) return "outside";
    return "partial"; // كلاهما
  }, [selectedUsers]);

  // حساب تحذيرات خارج الدوام للمهمة الجديدة
  const outsideWorkWarnings = React.useMemo(() => {
    if (!startDate || !dueDate || !selectedUsers.length) return [];
    const warnings = [];
    const tStart = new Date(startDate);
    const tEnd = new Date(dueDate);
    const dayList = [];
    let cur = startOfDay(tStart);
    const endDay = startOfDay(tEnd);
    while (cur <= endDay) {
      dayList.push(new Date(cur));
      cur = addDays(cur, 1);
    }
    const isTimeInPeriods = (timeMins, periodsForDay) => periodsForDay.some(p => {
      const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
      const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
      return timeMins >= sh * 60 + sm && timeMins <= eh * 60 + em;
    });

    selectedUsers.forEach(u => {
      const wp = u.work_periods?.length > 0 ? u.work_periods : [{ start_time: "09:00", end_time: "17:00", days: [0, 1, 2, 3, 4] }];
      const userName = u.display_name || u.full_name || u.email;

      // فحص يوم البداية
      const startDayOfWeek = tStart.getDay();
      const startPeriods = wp.filter(p => !p.days || p.days.length === 0 || p.days.includes(startDayOfWeek));
      if (startPeriods.length === 0) {
        warnings.push({ user: userName, day: tStart, type: "off_day" });
      } else {
        const startMins = tStart.getHours() * 60 + tStart.getMinutes();
        if (!isTimeInPeriods(startMins, startPeriods)) {
          warnings.push({ user: userName, day: tStart, type: "outside_hours", time: format(tStart, "HH:mm"), isStart: true });
        }
      }

      // فحص يوم النهاية (إذا كان مختلفاً)
      const endDayOfWeek = tEnd.getDay();
      const endPeriods = wp.filter(p => !p.days || p.days.length === 0 || p.days.includes(endDayOfWeek));
      if (tEnd.toDateString() !== tStart.toDateString()) {
        if (endPeriods.length === 0) {
          warnings.push({ user: userName, day: tEnd, type: "off_day" });
        } else {
          const endMins = tEnd.getHours() * 60 + tEnd.getMinutes();
          if (!isTimeInPeriods(endMins, endPeriods)) {
            warnings.push({ user: userName, day: tEnd, type: "outside_hours", time: format(tEnd, "HH:mm"), isStart: false });
          }
        }
      } else {
        // نفس اليوم: فحص وقت النهاية أيضاً
        const endMins = tEnd.getHours() * 60 + tEnd.getMinutes();
        if (!isTimeInPeriods(endMins, startPeriods)) {
          warnings.push({ user: userName, day: tEnd, type: "outside_hours", time: format(tEnd, "HH:mm"), isStart: false });
        }
      }

      // فحص الأيام الوسطى (أيام الإجازة فقط)
      dayList.forEach(dayItem => {
        const isFirst = dayItem.toDateString() === tStart.toDateString();
        const isLast = dayItem.toDateString() === tEnd.toDateString();
        if (isFirst || isLast) return;
        const dow = dayItem.getDay();
        const periods = wp.filter(p => !p.days || p.days.length === 0 || p.days.includes(dow));
        if (periods.length === 0) {
          warnings.push({ user: userName, day: dayItem, type: "off_day" });
        }
      });
    });
    return warnings;
  }, [startDate, dueDate, selectedUsers]);

  // المهام المتأخرة للموظفين المسندين (من جميع المهام بغض النظر عن الفلتر)
  const overdueTasks = React.useMemo(() => {
    if (!allTasks.length || !assigneeIds.length) return [];
    const now = new Date();
    const finalStatusIds = taskStatuses.filter(s => s.is_final).map(s => s.id);
    return allTasks.filter(task => {
      if (task.is_draft) return false;
      if (task.id === currentTaskId) return false;
      if (!assigneeIds.some(id => task.assignee_ids?.includes(id))) return false;
      if (!task.due_date) return false;
      if (finalStatusIds.includes(task.status_id)) return false;
      return new Date(task.due_date) < now;
    }).sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
  }, [allTasks, assigneeIds, taskStatuses, currentTaskId]);

  if (!show) return null;

  // الحالات المستبعدة افتراضياً: النهائية (is_final) + التي تتطلب مراجعة (requires_assigner_review)
  const defaultExcludedStatusIds = taskStatuses
    .filter(s => s.is_final || s.requires_assigner_review)
    .map(s => s.id);

  // تهيئة selectedStatusIds بالحالات النشطة (ماعدا المستبعدة افتراضياً) عند أول تحميل
  const activeStatusIds = taskStatuses
    .filter(s => !s.is_final && !s.requires_assigner_review)
    .map(s => s.id);

  // إذا لم يُهيَّأ بعد وتوفرت الحالات، نُهيِّئه
  if (selectedStatusIds === null && taskStatuses.length > 0) {
    setSelectedStatusIds(activeStatusIds);
  }

  const effectiveSelectedStatusIds = selectedStatusIds === null ? activeStatusIds : selectedStatusIds;

  // جلب جميع المهام المرتبطة بالموظف المختار
  const relevantTasks = [
    ...allTasks.filter(task => {
      if (task.is_draft) return false;
      if (task.id === currentTaskId) return false;
      const activeIds = selectedUsers.map(u => u.id);
      if (!activeIds.some(id => task.assignee_ids?.includes(id))) return false;
      // فلتر الحالات المختارة
      if (effectiveSelectedStatusIds.length > 0 && !effectiveSelectedStatusIds.includes(task.status_id)) return false;
      return true;
    }),
    ...(meetings || []).map(normalizeMeeting),
  ];

  const getDayData = (day) => {
    const dayStart = startOfDay(day);
    const dayEnd = endOfDay(day);
    const tasksForDay = relevantTasks.filter(task => {
      if (!task.start_date && !task.due_date) return false;
      const taskStart = task.start_date ? startOfDay(parseISO(task.start_date)) : null;
      const taskEnd = task.due_date ? endOfDay(parseISO(task.due_date)) : null;
      if (taskStart && taskEnd) return dayStart <= taskEnd && dayEnd >= taskStart;
      if (taskStart) return dayStart <= taskStart && taskEnd >= taskStart;
      if (taskEnd) return dayStart <= taskEnd && dayEnd >= taskEnd;
      return false;
    });
    const totalHours = tasksForDay.reduce((sum, t) => sum + (t.estimated_hours || 0), 0);
    return { count: tasksForDay.length, hours: totalHours, tasks: tasksForDay };
  };

  const getPressureLevel = (count, hoursPercentage = null) => {
    if (count === 0) return { label: "لا يوجد", color: "#e5e7eb", textColor: "#6b7280", bg: "#f9fafb" };
    const lowThreshold = taskSettings?.workload_low_threshold ?? 50;
    const highThreshold = taskSettings?.workload_high_threshold ?? 80;
    // إذا كانت لدينا نسبة ساعات، نستخدمها؛ وإلا نرجع لعدد المهام
    if (hoursPercentage !== null) {
      if (hoursPercentage < lowThreshold) return { label: "خفيف", color: "#16a34a", textColor: "#16a34a", bg: "#f0fdf4" };
      if (hoursPercentage < highThreshold) return { label: "متوسط", color: "#ca8a04", textColor: "#ca8a04", bg: "#fefce8" };
      return { label: "مرتفع", color: "#dc2626", textColor: "#dc2626", bg: "#fef2f2" };
    }
    if (count <= 2) return { label: "خفيف", color: "#16a34a", textColor: "#16a34a", bg: "#f0fdf4" };
    if (count <= 4) return { label: "متوسط", color: "#ca8a04", textColor: "#ca8a04", bg: "#fefce8" };
    return { label: "مرتفع", color: "#dc2626", textColor: "#dc2626", bg: "#fef2f2" };
  };

  const isInNewTaskRange = (day) => {
    const s = startDate ? startOfDay(parseISO(startDate)) : null;
    const e = dueDate ? endOfDay(parseISO(dueDate)) : null;
    const d = startOfDay(day);
    if (s && e) return d >= s && d <= e;
    if (s) return d.getTime() === s.getTime();
    if (e) return d.getTime() === endOfDay(parseISO(dueDate)).getTime();
    return false;
  };

  const formatWorkPeriods = (workPeriods) => {
    if (!workPeriods || workPeriods.length === 0) return null;
    return workPeriods.map((p) => `${p.start_time} - ${p.end_time}`).join(" | ");
  };

  // يحدد نوع التقاطع بين المهمة وفترات الدوام: inside / partial / outside
  const getWorkTimeStatus = (taskStartDate, taskDueDate, taskAssigneeIds) => {
    if (!taskStartDate || !taskDueDate) return null;
    const taskAssignees = selectedUsers.filter(u => taskAssigneeIds?.includes(u.id));
    if (taskAssignees.length === 0) return null;

    const tStart = new Date(taskStartDate);
    const tEnd = new Date(taskDueDate);
    const isMultiDay = tStart.toDateString() !== tEnd.toDateString();
    const tStartMins = tStart.getHours() * 60 + tStart.getMinutes();
    const tEndMins = tEnd.getHours() * 60 + tEnd.getMinutes();

    for (const u of taskAssignees) {
      const wp = u.work_periods?.length > 0 ? u.work_periods : [{ start_time: "09:00", end_time: "17:00" }];
      for (const p of wp) {
        const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
        const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
        const pStartMins = sh * 60 + sm;
        const pEndMins = eh * 60 + em;

        if (isMultiDay) {
          if (tStartMins <= pStartMins && tEndMins >= pEndMins) return "inside";
          return "partial";
        }
        if (tStartMins >= pStartMins && tEndMins <= pEndMins) return "inside";
        if (tStartMins < pEndMins && tEndMins > pStartMins) return "partial";
      }
    }
    return "outside";
  };

  const WorkTimeBadge = ({ status }) => {
    if (status === "inside") return (
      <span className="inline-flex items-center gap-0.5 text-green-600 text-[10px] font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block"></span>
        داخل الدوام
      </span>
    );
    if (status === "partial") return (
      <span className="inline-flex items-center gap-0.5 text-amber-500 text-[10px] font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block"></span>
        جزئي (داخل وخارج)
      </span>
    );
    if (status === "outside") return (
      <span className="inline-flex items-center gap-0.5 text-red-500 text-[10px] font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block"></span>
        خارج الدوام
      </span>
    );
    return null;
  };

  return (
    <Card className="p-4 shadow-lg border-none" dir="rtl">
      <div className="mb-3">
        <div className="flex items-center gap-3 mb-3 flex-wrap">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-blue-600" />
            <h3 className="font-semibold text-gray-700 text-sm">ضغط العمل</h3>
            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{relevantTasks.filter(t => !t.isMeeting).length} مهمة + {relevantTasks.filter(t => t.isMeeting).length} اجتماع</span>
          </div>
          
          {/* Dropdown اختيار الموظف عند تعدد المسندين - مباشرة بعد العنوان */}
          {allAssignedUsers.length > 1 && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-500 font-medium">للموظف:</label>
              <select
                value={selectedUserId || ""}
                onChange={e => setSelectedUserId(e.target.value)}
                className="text-sm border border-gray-300 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
                dir="rtl"
              >
                {allAssignedUsers.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.display_name || u.full_name || u.email}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* بيانات الموظف المختار */}
          {selectedUsers.map(u => {
            const periods = formatWorkPeriods(u.work_periods);
            return (
              <div key={u.id} className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5">
                <span className="text-xs text-blue-700 font-medium">{u.display_name || u.full_name || u.email}</span>
                {periods && (
                  <>
                    <span className="text-blue-300 text-xs">|</span>
                    <span className="text-xs text-blue-500">🕐 {periods}</span>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* بانر تحذير خارج الدوام */}
        {outsideWorkWarnings.length > 0 && (
          <div className="mb-3 bg-orange-50 border border-orange-300 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <span className="text-orange-500 text-base shrink-0">⚠️</span>
              <div className="flex-1">
                <p className="text-sm font-bold text-orange-800 mb-1">تحذير: المهمة تمتد خارج فترات الدوام</p>
                <ul className="space-y-0.5">
                  {outsideWorkWarnings.map((w, i) => (
                    <li key={i} className="text-xs text-orange-700 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0"></span>
                      {w.type === "off_day"
                        ? `${w.user}: يوم ${format(w.day, "EEEE yyyy/MM/dd", { locale: ar })} يوم إجازة`
                        : `${w.user}: وقت ${w.isStart ? "البداية" : "النهاية"} (${w.time}) في ${format(w.day, "EEEE yyyy/MM/dd", { locale: ar })} خارج الدوام`
                      }
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* قسم المهام المتأخرة */}
        {overdueTasks.length > 0 && (
          <div className="mb-3 border border-red-200 rounded-lg overflow-hidden">
            <button
              onClick={() => setShowOverdueTasks(v => !v)}
              className="w-full flex items-center gap-2 p-3 bg-red-50 hover:bg-red-100 transition-colors text-right"
            >
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <h3 className="font-semibold text-red-700 text-sm flex-1 text-right">مهام متأخرة</h3>
              <span className="text-xs bg-red-600 text-white px-2 py-0.5 rounded-full font-bold">{overdueTasks.length}</span>
              {showOverdueTasks ? <ChevronUp className="w-4 h-4 text-red-500 shrink-0" /> : <ChevronDown className="w-4 h-4 text-red-500 shrink-0" />}
            </button>
            {showOverdueTasks && (
            <div className="border-t border-red-200 overflow-x-auto bg-white">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-red-100 text-red-700 border-b border-red-200">
                    <th className="text-right px-3 py-2 font-semibold border-l border-red-200">رقم المهمة / الاجتماع</th>
                    <th className="text-right px-3 py-2 font-semibold border-l border-red-200">العنوان</th>
                    <th className="text-center px-3 py-2 font-semibold border-l border-red-200">البداية</th>
                    <th className="text-center px-3 py-2 font-semibold border-l border-red-200">الاستحقاق</th>
                    <th className="text-center px-3 py-2 font-semibold border-l border-red-200">مدة المهمة</th>
                    <th className="text-center px-3 py-2 font-semibold border-l border-red-200">الحالة</th>
                    <th className="text-center px-3 py-2 font-semibold sticky left-0 bg-red-100">فتح</th>
                  </tr>
                </thead>
                <tbody>
                  {overdueTasks.map((t, ti) => {
                    const daysOverdue = Math.floor((new Date() - new Date(t.due_date)) / (1000 * 60 * 60 * 24));
                    const status = taskStatuses.find(s => s.id === t.status_id);
                    const taskHours = t.start_date && t.due_date
                      ? parseFloat(((new Date(t.due_date) - new Date(t.start_date)) / 3600000).toFixed(2))
                      : (t.estimated_hours || null);
                    const fmtH = (h) => {
                      if (!h || h === 0) return "-";
                      const hh = Math.floor(h); const mm = Math.round((h - hh) * 60);
                      if (hh === 0) return `${mm} د`; if (mm === 0) return `${hh} س`;
                      return `${hh} س و ${mm} د`;
                    };
                    const taskPercentage = totalDailyWorkHours > 0 && taskHours ? Math.round((taskHours / totalDailyWorkHours) * 100) : null;
                    return (
                      <tr key={t.id} className={`border-b border-red-100 hover:bg-red-50 transition-colors ${ti % 2 === 0 ? "bg-white" : "bg-red-50/30"}`}>
                        <td className="px-3 py-2 border-l border-red-100 whitespace-nowrap">
                         <div className="flex flex-col gap-0.5">
                           <div className="flex items-center gap-1.5">
                             <span className="text-red-600 font-mono font-semibold">{t.task_number || "—"}</span>
                             {t.task_category === "personal" ? (
                               <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-green-100 text-green-700">شخصية</span>
                             ) : (
                               <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-700">مسندة</span>
                             )}
                           </div>
                           <span className="text-[10px] text-red-500 font-medium">متأخرة {daysOverdue} يوم</span>
                         </div>
                        </td>
                        <td className="px-3 py-2 text-gray-800 font-medium border-l border-red-100 max-w-[160px] truncate">
                          {canViewTaskDetails ? t.title : "—"}
                        </td>
                        <td className="px-3 py-2 text-center text-gray-500 border-l border-red-100 whitespace-nowrap">
                          {t.start_date ? format(parseISO(t.start_date), "yyyy/MM/dd") + " " + format(parseISO(t.start_date), "hh:mm") + (new Date(t.start_date).getHours() < 12 ? " ص" : " م") : "-"}
                        </td>
                        <td className="px-3 py-2 text-center text-red-600 border-l border-red-100 whitespace-nowrap font-medium">
                          {t.due_date ? format(parseISO(t.due_date), "yyyy/MM/dd") + " " + format(parseISO(t.due_date), "hh:mm") + (new Date(t.due_date).getHours() < 12 ? " ص" : " م") : "-"}
                        </td>
                        <td className="px-3 py-2 text-center text-gray-600 border-l border-red-100">{fmtH(taskHours)}</td>
                        <td className="px-3 py-2 text-center border-l border-red-100">
                          {status ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium" style={{ backgroundColor: status.color + "20", color: status.color, border: `1px solid ${status.color}40` }}>
                              {status.name}
                            </span>
                          ) : "-"}
                        </td>
                        <td className="px-3 py-2 text-center sticky left-0 bg-white">
                         {canViewTaskDetails ? (
                           <button
                             onClick={() => openTaskPanel(t.id)}
                             className="inline-flex items-center justify-center text-blue-500 hover:text-blue-700"
                             title="فتح المهمة"
                           >
                             <PanelLeftOpen className="w-3.5 h-3.5" />
                           </button>
                         ) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            )}
          </div>
        )}

        {/* التنقل والعرض والفلترة في صف واحد */}
        <div className="flex items-center gap-2 flex-wrap pb-2">
          {/* خيارات العرض (أسبوع كامل، أسبوع عمل، شهر) */}
          <div className="flex border rounded-lg overflow-hidden text-xs shrink-0">
            <button
              onClick={() => setViewMode("workWeek")}
              className={`px-2.5 py-1.5 font-medium transition-colors ${viewMode === "workWeek" ? "bg-purple-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
              title="أيام العمل فقط"
            >أسبوع عمل</button>
            <button
              onClick={() => setViewMode("fullWeek")}
              className={`px-2.5 py-1.5 font-medium transition-colors border-r border-l ${viewMode === "fullWeek" ? "bg-indigo-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
              title="أسبوع كامل (7 أيام)"
            >أسبوع كامل</button>
            <button
              onClick={() => setViewMode("month")}
              className={`px-2.5 py-1.5 font-medium transition-colors ${viewMode === "month" ? "bg-teal-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
              title="شهر كامل"
            >شهر</button>
          </div>

          {/* التنقل بين الأسابيع/الشهور */}
          {viewMode === "month" ? (
            <div className="flex items-center gap-1 border rounded-lg shrink-0">
              <button
                onClick={() => setMonthOffset(m => m - 1)}
                className="p-1.5 hover:bg-gray-100 transition-colors"
                title="الشهر السابق"
              >
                <ChevronRight className="w-4 h-4 text-gray-600" />
              </button>
              <div className="px-2 py-1 text-xs font-medium text-gray-700 min-w-[140px] text-center">
                {format(monthDate, "yyyy/MM")} ({new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate()} يوم)
              </div>
              <button
                onClick={() => setMonthOffset(m => m + 1)}
                className="p-1.5 hover:bg-gray-100 transition-colors"
                title="الشهر التالي"
              >
                <ChevronLeft className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 border rounded-lg shrink-0">
              <button
                onClick={() => setWeekOffset(w => w - 1)}
                className="p-1.5 hover:bg-gray-100 transition-colors"
                title="الأسبوع السابق"
              >
                <ChevronRight className="w-4 h-4 text-gray-600" />
              </button>
              <div className="px-2 py-1 text-xs font-medium text-gray-700 min-w-[140px] text-center">
                من {format(weekStart, "yyyy/MM/dd")} إلى {format(addDays(weekStart, 6), "yyyy/MM/dd")}
              </div>
              <button
                onClick={() => setWeekOffset(w => w + 1)}
                className="p-1.5 hover:bg-gray-100 transition-colors"
                title="الأسبوع التالي"
              >
                <ChevronLeft className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          )}

          {/* فلترة حسب نوع المهام */}
          <div className="flex border rounded-lg overflow-hidden text-xs shrink-0">
            <button
              onClick={() => setWorkFilter("all")}
              className={`px-2.5 py-1.5 font-medium transition-colors ${workFilter === "all" ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
            >الكل</button>
            <button
              onClick={() => setWorkFilter("inside")}
              className={`px-2.5 py-1.5 font-medium transition-colors border-r border-l ${workFilter === "inside" ? "bg-green-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
            >خلال الدوام</button>
            <button
              onClick={() => setWorkFilter("partial")}
              className={`px-2.5 py-1.5 font-medium transition-colors border-l ${workFilter === "partial" ? "bg-amber-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
            >جزئي</button>
            <button
              onClick={() => setWorkFilter("outside")}
              className={`px-2.5 py-1.5 font-medium transition-colors ${workFilter === "outside" ? "bg-orange-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
            >خارج الدوام</button>
          </div>

          {/* فلتر الحالات - مدمج مع شريط الأدوات */}
          <div className="relative shrink-0" data-status-filter>
            <button
              onClick={() => setShowStatusFilter(v => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border rounded-lg transition-colors ${effectiveSelectedStatusIds.length !== activeStatusIds.length ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"}`}
            >
              الحالات
              <span className={`rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold ${effectiveSelectedStatusIds.length !== activeStatusIds.length ? "bg-white text-indigo-600" : "bg-gray-100 text-gray-600"}`}>
                {effectiveSelectedStatusIds.length}
              </span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {showStatusFilter && (
              <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 min-w-[190px] p-2">
                <div className="flex items-center justify-between mb-2 pb-1 border-b">
                  <span className="text-xs font-semibold text-gray-700">فلترة الحالات</span>
                  <button
                    onClick={() => setSelectedStatusIds(activeStatusIds)}
                    className="text-[10px] text-blue-500 hover:text-blue-700"
                    title="إعادة للافتراضي"
                  >افتراضي</button>
                </div>
                {/* الحالات النشطة */}
                {taskStatuses.filter(s => !s.is_final && !s.requires_assigner_review).map(status => (
                  <label key={status.id} className="flex items-center gap-2 px-1 py-1 rounded hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={effectiveSelectedStatusIds.includes(status.id)}
                      onChange={() => {
                        setSelectedStatusIds(prev => {
                          const current = prev === null ? activeStatusIds : prev;
                          return current.includes(status.id)
                            ? current.filter(id => id !== status.id)
                            : [...current, status.id];
                        });
                      }}
                      className="w-3 h-3"
                    />
                    <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: status.color }} />
                    <span className="text-xs text-gray-700">{status.name}</span>
                  </label>
                ))}
                {/* فاصل */}
                {taskStatuses.filter(s => s.is_final || s.requires_assigner_review).length > 0 && (
                  <div className="border-t my-1.5 pt-1">
                    <p className="text-[10px] text-gray-400 px-1 mb-1">مستبعدة افتراضياً</p>
                    {taskStatuses.filter(s => s.is_final || s.requires_assigner_review).map(status => (
                      <label key={status.id} className="flex items-center gap-2 px-1 py-1 rounded hover:bg-gray-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={effectiveSelectedStatusIds.includes(status.id)}
                          onChange={() => {
                            setSelectedStatusIds(prev => {
                              const current = prev === null ? activeStatusIds : prev;
                              return current.includes(status.id)
                                ? current.filter(id => id !== status.id)
                                : [...current, status.id];
                            });
                          }}
                          className="w-3 h-3"
                        />
                        <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: status.color }} />
                        <span className="text-xs text-gray-500">{status.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
       </div>

      {isLoading ? (
        <div className="flex justify-center py-4">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
        </div>
      ) : (
        <div className="space-y-1.5">
          {days.map((day, idx) => {
            const { count, hours, tasks: dayTasks } = getDayData(day);
            const inRange = isInNewTaskRange(day);

            // تصنيف المهام: داخل/جزئي/خارج الدوام
            const getTaskWorkType = (t) => {
              if (!t.start_date || !t.due_date) return "outside";
              const tStart = new Date(t.start_date);
              const tEnd = new Date(t.due_date);
              const isMultiDay = tStart.toDateString() !== tEnd.toDateString();
              const usersToCheck = selectedUsers.length > 0 ? selectedUsers : [{ work_periods: [{ start_time: "09:00", end_time: "17:00" }] }];

              for (const u of usersToCheck) {
                const wp = u.work_periods?.length > 0 ? u.work_periods : [{ start_time: "09:00", end_time: "17:00" }];
                for (const p of wp) {
                  const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
                  const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
                  const pStartMins = sh * 60 + sm;
                  const pEndMins = eh * 60 + em;

                  if (isMultiDay) {
                    // متعدد الأيام: تقاطع جزئي دائماً (تبدأ قبل الدوام وتنتهي بعده)
                    const tStartMins = tStart.getHours() * 60 + tStart.getMinutes();
                    const tEndMins = tEnd.getHours() * 60 + tEnd.getMinutes();
                    if (tStartMins <= pStartMins && tEndMins >= pEndMins) return "inside"; // يغطي الدوام كاملاً
                    return "partial";
                  }

                  // نفس اليوم
                  const tStartMins = tStart.getHours() * 60 + tStart.getMinutes();
                  const tEndMins = tEnd.getHours() * 60 + tEnd.getMinutes();
                  if (tStartMins >= pStartMins && tEndMins <= pEndMins) return "inside"; // داخل الدوام كاملاً
                  if (tStartMins < pEndMins && tEndMins > pStartMins) return "partial"; // تقاطع جزئي
                }
              }
              return "outside";
            };

            // فلترة المهام حسب الفلتر المختار
            const filteredDayTasks = workFilter === "all"
              ? dayTasks
              : dayTasks.filter(t => getTaskWorkType(t) === workFilter);

            const effectiveCount = filteredDayTasks.length + (inRange ? 1 : 0);
            const isToday = day.toDateString() === new Date().toDateString();
            const isExpanded = expandedDays.has(idx);

            const toggleDay = () => {
              setExpandedDays(prev => {
                const next = new Set(prev);
                next.has(idx) ? next.delete(idx) : next.add(idx);
                return next;
              });
            };

            // بناء قائمة المدخلات المدمجة مرتبة حسب الوقت
            const newStart = startDate ? new Date(startDate) : null;
            const newEnd = dueDate ? new Date(dueDate) : null;

            // تحويل الساعات العشرية إلى صيغة "س و د"
            const formatHoursAndMinutes = (decimalHours) => {
              if (!decimalHours || decimalHours === 0) return "-";
              const hours = Math.floor(decimalHours);
              const minutes = Math.round((decimalHours - hours) * 60);
              if (hours === 0) return `${minutes} د`;
              if (minutes === 0) return `${hours} س`;
              return `${hours} س و ${minutes} د`;
            };

            // حساب الساعات اليومية للمهمة الجديدة بمراعاة ثلاث حالات
            const calcWorkHoursForDay = (taskStart, taskEnd, workDay, users) => {
              if (!taskStart || !taskEnd || !inRange) return 0;

              const isSameDay = taskStart.toDateString() === taskEnd.toDateString();

              // الحالة 1: نفس اليوم → فرق الوقت الفعلي
              if (isSameDay) {
                return parseFloat(((taskEnd.getTime() - taskStart.getTime()) / 3600000).toFixed(2));
              }

              // الحالة 2: متعدد الأيام + daily_hours محدد → استخدمه مباشرة
              if (dailyHours && dailyHours > 0) {
                return parseFloat(dailyHours);
              }

              // الحالة 3: متعدد الأيام بدون daily_hours → تقاطع مع الدوام
              const periods = [];
              const usersToCheck = users.length > 0 ? users : [{ work_periods: [{ start_time: "09:00", end_time: "17:00" }] }];
              usersToCheck.forEach(u => {
                const wp = u.work_periods && u.work_periods.length > 0
                  ? u.work_periods
                  : [{ start_time: "09:00", end_time: "17:00" }];
                wp.forEach(p => {
                  const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
                  const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
                  const periodStart = new Date(workDay);
                  periodStart.setHours(sh, sm, 0, 0);
                  const periodEnd = new Date(workDay);
                  periodEnd.setHours(eh, em, 0, 0);
                  // تقاطع فترة الدوام مع أيام المهمة
                  const dayStart2 = startOfDay(workDay);
                  const dayEnd2 = endOfDay(workDay);
                  const effectiveTaskStart = new Date(Math.max(taskStart.getTime(), dayStart2.getTime()));
                  const effectiveTaskEnd = new Date(Math.min(taskEnd.getTime(), dayEnd2.getTime()));
                  const start = Math.max(effectiveTaskStart.getTime(), periodStart.getTime());
                  const end = Math.min(effectiveTaskEnd.getTime(), periodEnd.getTime());
                  if (end > start) periods.push((end - start) / 3600000);
                });
              });
              return parseFloat(periods.reduce((a, b) => a + b, 0).toFixed(2));
            };

            // احتساب ساعات المهام الموجودة لهذا اليوم
            const calcExistingTaskHours = (t, workDay) => {
              if (t.isMeeting && t.is_all_day) return totalDailyWorkHours;
              if (!t.start_date || !t.due_date) return t.estimated_hours || null;
              const tStart = new Date(t.start_date);
              const tEnd = new Date(t.due_date);
              const isSameDay2 = tStart.toDateString() === tEnd.toDateString();
              if (isSameDay2) return parseFloat(((tEnd - tStart) / 3600000).toFixed(2));
              if (t.daily_hours && t.daily_hours > 0) return parseFloat(t.daily_hours);
              // تقاطع مع الدوام
              let total = 0;
              const usersToCheck = selectedUsers.length > 0 ? selectedUsers : [{ work_periods: [{ start_time: "09:00", end_time: "17:00" }] }];
              usersToCheck.forEach(u => {
                const wp = u.work_periods?.length > 0 ? u.work_periods : [{ start_time: "09:00", end_time: "17:00" }];
                wp.forEach(p => {
                  const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
                  const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
                  const pStart = new Date(workDay); pStart.setHours(sh, sm, 0, 0);
                  const pEnd = new Date(workDay); pEnd.setHours(eh, em, 0, 0);
                  const dStart = startOfDay(workDay);
                  const dEnd = endOfDay(workDay);
                  const s = Math.max(Math.max(tStart.getTime(), dStart.getTime()), pStart.getTime());
                  const e = Math.min(Math.min(tEnd.getTime(), dEnd.getTime()), pEnd.getTime());
                  if (e > s) total += (e - s) / 3600000;
                });
              });
              return total > 0 ? parseFloat(total.toFixed(2)) : (t.estimated_hours || null);
            };

            // حساب إجمالي ساعات المهام في اليوم بناءً على الفلتر المختار (بغض النظر عن الدوام)
            const totalDayHours = filteredDayTasks.reduce((sum, t) => {
              const hours = calcExistingTaskHours(t, day);
              return sum + (hours || 0);
            }, 0);

            const workHours = calcWorkHoursForDay(newStart, newEnd, day, selectedUsers);
            const estHours = workHours > 0 ? workHours : null;
            const newPercentage = totalDailyWorkHours > 0 && estHours ? Math.round((estHours / totalDailyWorkHours) * 100) : null;
            const newWorkStatus = inRange ? getWorkTimeStatus(startDate, dueDate, assigneeIds) : null;

            // إجمالي الساعات مع المهمة الجديدة (إن وجدت)
            const totalWithNew = totalDayHours + (estHours || 0);
            const totalDayPercentage = totalDailyWorkHours > 0 ? Math.round((totalWithNew / totalDailyWorkHours) * 100) : 0;
            const pressure = getPressureLevel(effectiveCount, totalWithNew > 0 ? totalDayPercentage : null);
            const percentagePressure = totalWithNew > 0 ? getPressureLevel(effectiveCount, totalDayPercentage) : pressure;

            const newTaskEntry = inRange ? {
              isNew: true,
              sortTime: newStart ? newStart.getTime() : Infinity,
              newStart, newEnd, estHours, percentage: newPercentage, workStatus: newWorkStatus
            } : null;

            const existingEntries = filteredDayTasks.map(task => ({
              isNew: false,
              sortTime: task.start_date ? new Date(task.start_date).getTime() : Infinity,
              task
            })).sort((a, b) => a.sortTime - b.sortTime);

            const allEntries = newTaskEntry
              ? [...existingEntries, newTaskEntry].sort((a, b) => a.sortTime - b.sortTime)
              : existingEntries;

            return (
              <div key={idx}>
                <div
                  onClick={() => (count > 0 || inRange) && toggleDay()}
                  className={`flex items-center gap-2 p-2 rounded-lg transition-all ${
                    (count > 0 || inRange) ? "cursor-pointer hover:opacity-90" : ""
                  } ${inRange ? "ring-2 ring-blue-400 ring-offset-1" : ""}`}
                  style={{ backgroundColor: inRange ? "#eff6ff" : pressure.bg }}
                >
                  <div className="w-20 shrink-0">
                    <div className={`text-xs font-semibold ${isToday ? "text-blue-600" : "text-gray-700"}`}>
                      {isToday ? `اليوم - ${format(day, "EEEE", { locale: ar })}` : format(day, "EEE", { locale: ar })}
                    </div>
                    <div className="text-xs text-gray-400">{format(day, "yyyy/MM/dd")}م</div>
                  </div>

                  <div className="flex-1">
                    <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${Math.min((count / 6) * 100, 100)}%`, backgroundColor: pressure.color }}
                      />
                    </div>
                  </div>

                  <div className="text-left shrink-0 flex flex-row items-stretch gap-0 border border-gray-200 rounded-lg overflow-hidden">
                    <div style={{ backgroundColor: pressure.backgroundColor }} className="px-2 py-1 flex items-center gap-1">
                      <span style={{ color: pressure.textColor }} className="font-semibold text-xs whitespace-nowrap">{filteredDayTasks.filter(t => !t.isMeeting).length + (inRange ? 1 : 0)} مهمة</span>
                      {filteredDayTasks.filter(t => t.isMeeting).length > 0 && (
                        <span style={{ color: pressure.textColor }} className="font-semibold text-xs whitespace-nowrap">+ {filteredDayTasks.filter(t => t.isMeeting).length} اجتماع</span>
                      )}
                    </div>
                    {(totalWithNew > 0) && (
                      <>
                        <div className="bg-blue-100 font-medium text-xs px-2 py-1 border-r border-gray-200 flex items-center whitespace-nowrap gap-1">
                          <span className="text-blue-700">{formatHoursAndMinutes(totalWithNew)}</span>
                          <span className="text-black">من</span>
                          <span className="text-black">{totalDailyWorkHours} س</span>
                        </div>
                        <div
                          className="text-[10px] px-2 py-1 font-medium flex items-center whitespace-nowrap border-r border-gray-200"
                          style={{
                            backgroundColor: percentagePressure.color + "20",
                            color: percentagePressure.textColor,
                          }}
                        >
                          {totalDayPercentage}%
                        </div>
                      </>
                    )}
                  </div>

                  {effectiveCount > 0 && (
                    <div className="text-xs px-1.5 py-0.5 rounded shrink-0" style={{ backgroundColor: pressure.color + "20", color: pressure.textColor }}>
                      {pressure.label}
                    </div>
                  )}

                  {inRange && currentTaskNumber && (
                    <div className="text-xs shrink-0 text-amber-600">
                      ◀ الحالية
                    </div>
                  )}
                  {inRange && !currentTaskNumber && (
                    <div className="text-xs shrink-0 text-blue-600">
                      ◀ جديدة
                    </div>
                  )}

                  {(count > 0 || inRange) && (
                    <div className="shrink-0 text-gray-400">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  )}
                </div>

                {isExpanded && allEntries.length > 0 && (
                  <div className="mt-1 mb-1 border border-blue-100 rounded-lg overflow-hidden bg-white">
                    <table className="w-full text-xs">
                      <thead>
                      <tr className="bg-blue-50 text-blue-700 border-b border-blue-100">
                        <th className="text-right px-3 py-2 font-semibold border-l border-blue-100">رقم المهمة / الاجتماع</th>
                        <th className="text-right px-3 py-2 font-semibold border-l border-blue-100">العنوان</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">البداية</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">الاستحقاق</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">مدة المهمة المتوقع</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">% من الدوام</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">تعارض</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">الحالة</th>
                        <th className="text-center px-3 py-2 font-semibold">فتح</th>
                      </tr>
                      </thead>
                      <tbody>
                        {allEntries.map((entry, ti) => {
                          if (entry.isNew) {
                            return (
                              <tr key="new-task" className="border-b border-blue-200 bg-blue-50">
                                <td className="px-3 py-2 border-l border-blue-200 whitespace-nowrap">
                                  <div className="flex flex-col gap-0.5">
                                    {currentTaskNumber ? (
                                      <>
                                        <span className="text-gray-700 font-bold font-mono">{currentTaskNumber}</span>
                                        <span className="inline-flex items-center gap-1 bg-amber-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md w-fit">
                                          ✏ الحالية
                                        </span>
                                      </>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-blue-600 font-bold">
                                        <span className="w-2 h-2 rounded-full bg-blue-500 inline-block"></span>
                                        جديدة
                                      </span>
                                    )}
                                    <WorkTimeBadge status={entry.workStatus} />
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-blue-800 font-semibold border-l border-blue-200 max-w-[140px] truncate">
                                  {currentTaskTitle || "المهمة الجديدة"}
                                </td>
                                <td className="px-3 py-2 text-center text-blue-600 border-l border-blue-200 whitespace-nowrap">
                                  {entry.newStart ? format(entry.newStart, "hh:mm") + (entry.newStart.getHours() < 12 ? " ص" : " م") : "-"}
                                </td>
                                <td className="px-3 py-2 text-center text-blue-600 border-l border-blue-200 whitespace-nowrap">
                                  {entry.newEnd ? format(entry.newEnd, "hh:mm") + (entry.newEnd.getHours() < 12 ? " ص" : " م") : "-"}
                                </td>
                                <td className="px-3 py-2 text-center text-blue-700 font-semibold border-l border-blue-200">
                                  {entry.estHours ? formatHoursAndMinutes(entry.estHours) : "-"}
                                </td>
                                <td className="px-3 py-2 text-center border-l border-blue-200">
                                  {entry.percentage !== null ? (
                                    <span className={`font-semibold ${entry.percentage > 50 ? "text-red-600" : entry.percentage > 25 ? "text-amber-600" : "text-green-600"}`}>
                                      {entry.percentage}%
                                    </span>
                                  ) : "-"}
                                </td>
                                <td className="px-3 py-2 text-center border-l border-blue-200">-</td>
                                <td className="px-3 py-2 text-center border-l border-blue-200">-</td>
                                <td className="px-3 py-2 text-center text-blue-400 text-xs italic">-</td>
                              </tr>
                            );
                          }

                          const { task } = entry;
                          const existingTaskHours = calcExistingTaskHours(task, day);
                          const taskPercentage = totalDailyWorkHours > 0 && existingTaskHours
                            ? Math.round((existingTaskHours / totalDailyWorkHours) * 100) : null;
                          const workTimeStatus = getWorkTimeStatus(task.start_date, task.due_date, task.assignee_ids);

                          // كشف التعارض الزمني مع المهمة الجديدة
                          // قارن الأوقات فقط (بدون النظر إلى التاريخ إذا كانت في نفس اليوم)
                          const getTimeOnly = (date) => {
                            if (!date) return null;
                            const d = new Date(date);
                            return d.getHours() * 60 + d.getMinutes(); // دقائق من بداية اليوم
                          };

                          const newStartMinutes = newStart ? newStart.getHours() * 60 + newStart.getMinutes() : null;
                          const newEndMinutes = newEnd ? newEnd.getHours() * 60 + newEnd.getMinutes() : null;

                          const taskStartMinutes = getTimeOnly(task.start_date);
                          const taskEndMinutes = getTimeOnly(task.due_date);

                          // التعارض يحدث فقط إذا كان هناك تقاطع زمني حقيقي
                          const hasConflict = inRange && 
                            newStartMinutes !== null && newEndMinutes !== null &&
                            taskStartMinutes !== null && taskEndMinutes !== null &&
                            newStartMinutes < taskEndMinutes && newEndMinutes > taskStartMinutes;

                          // البحث عن جميع المهام المتعارضة
                          const conflictingTasks = hasConflict ? relevantTasks.filter(t => {
                            if (t.id === task.id) return false;
                            if (!t.start_date || !t.due_date) return false;
                            const tStartMin = getTimeOnly(t.start_date);
                            const tEndMin = getTimeOnly(t.due_date);
                            return tStartMin !== null && tEndMin !== null &&
                              newStartMinutes < tEndMin && newEndMinutes > tStartMin;
                          }) : [];

                          return (
                            <tr key={task.id} className={`border-b border-gray-100 hover:bg-red-50 transition-colors ${hasConflict ? "bg-red-50" : ti % 2 === 0 ? "bg-white" : "bg-gray-50/50"}`}>
                              <td className={`px-3 py-2 border-l border-gray-100 whitespace-nowrap ${hasConflict ? "border-r-4 border-r-red-500" : ""} ${task.isMeeting ? "bg-purple-50/40" : ""}`}>
                                 <div className="flex flex-col gap-0.5">
                                   <div className="flex items-center gap-1.5">
                                     {task.isMeeting ? (
                                       <>
                                         <Video className="w-3.5 h-3.5 text-purple-600" />
                                         <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-100 text-purple-700">اجتماع</span>
                                       </>
                                     ) : (
                                       <>
                                         <span className="text-gray-500">{task.task_number || "-"}</span>
                                         {task.task_category === "personal" ? (
                                           <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-green-100 text-green-700">شخصية</span>
                                         ) : (
                                           <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-700">مسندة</span>
                                         )}
                                       </>
                                     )}
                                   </div>
                                   <WorkTimeBadge status={workTimeStatus} />
                                 </div>
                               </td>
                              <td className="px-3 py-2 text-gray-800 font-medium border-l border-gray-100 max-w-[140px] truncate">{canViewTaskDetails ? task.title : "—"}</td>
                              <td className="px-3 py-2 text-center text-gray-500 border-l border-gray-100 whitespace-nowrap">
                                {task.start_date ? format(parseISO(task.start_date), "hh:mm") + (new Date(task.start_date).getHours() < 12 ? " ص" : " م") : "-"}
                              </td>
                              <td className="px-3 py-2 text-center text-gray-500 border-l border-gray-100 whitespace-nowrap">
                                {task.due_date ? format(parseISO(task.due_date), "hh:mm") + (new Date(task.due_date).getHours() < 12 ? " ص" : " م") : "-"}
                              </td>
                              <td className="px-3 py-2 text-center text-gray-600 border-l border-gray-100">
                                {existingTaskHours ? formatHoursAndMinutes(existingTaskHours) : "-"}
                              </td>
                              <td className="px-3 py-2 text-center border-l border-gray-100">
                                {taskPercentage !== null ? (
                                  <span className={`font-semibold ${taskPercentage > 50 ? "text-red-600" : taskPercentage > 25 ? "text-amber-600" : "text-green-600"}`}>
                                    {taskPercentage}%
                                  </span>
                                ) : "-"}
                              </td>
                              <td className="px-3 py-2 text-center border-l border-gray-100">
                                {hasConflict ? (
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <span className="inline-flex items-center gap-1 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-md shadow-sm cursor-help">
                                          ⚠ تعارض
                                        </span>
                                      </TooltipTrigger>
                                      <TooltipContent side="left" className="bg-gray-900 text-white border-none p-3 max-w-sm">
                                        <div className="text-xs space-y-2">
                                          <div className="font-bold text-red-400 mb-2">⚠️ شرح التعارض:</div>
                                          
                                          <div className="bg-gray-800 rounded p-2 space-y-1">
                                            <div className="text-yellow-300 font-semibold">المهمة الحالية:</div>
                                            <div className="text-gray-300">
                                              <span className="font-medium">{currentTaskNumber || "المهمة الجديدة"}</span>
                                              <br/>
                                              ⏰ من <span className="font-mono bg-gray-700 px-1 rounded">{newStart ? format(newStart, "HH:mm") : "-"}</span> إلى <span className="font-mono bg-gray-700 px-1 rounded">{newEnd ? format(newEnd, "HH:mm") : "-"}</span>
                                            </div>
                                          </div>

                                          <div className="text-center text-gray-400">↕️</div>

                                          {conflictingTasks.length > 0 ? (
                                            <div className="space-y-2">
                                              <div className="font-semibold text-red-300">تتعارض مع:</div>
                                              {conflictingTasks.map(conflictTask => {
                                                const cStart = conflictTask.start_date ? new Date(conflictTask.start_date) : null;
                                                const cEnd = conflictTask.due_date ? new Date(conflictTask.due_date) : null;
                                                const cStartMin = cStart ? cStart.getHours() * 60 + cStart.getMinutes() : null;
                                                const cEndMin = cEnd ? cEnd.getHours() * 60 + cEnd.getMinutes() : null;
                                                const newStartMin = newStart ? newStart.getHours() * 60 + newStart.getMinutes() : null;
                                                const newEndMin = newEnd ? newEnd.getHours() * 60 + newEnd.getMinutes() : null;
                                                
                                                // حساب الوقت المتقاطع
                                                const overlapStart = Math.max(newStartMin || 0, cStartMin || 0);
                                                const overlapEnd = Math.min(newEndMin || 1440, cEndMin || 1440);
                                                const overlapStartHours = Math.floor(overlapStart / 60);
                                                const overlapStartMins = overlapStart % 60;
                                                const overlapEndHours = Math.floor(overlapEnd / 60);
                                                const overlapEndMins = overlapEnd % 60;
                                                
                                                return (
                                                  <a
                                                    key={conflictTask.id}
                                                    href={conflictTask.isMeeting ? (conflictTask.web_link || "#") : (createPageUrl("EditTask") + `?id=${conflictTask.id}`)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="block bg-gray-800 rounded p-2 hover:bg-gray-700 transition-colors"
                                                  >
                                                    <div className="font-medium text-blue-300 hover:text-blue-100">{conflictTask.isMeeting ? `اجتماع: ${conflictTask.title || ""}` : conflictTask.task_number}</div>
                                                    <div className="text-gray-400 text-[10px] mb-1">{conflictTask.title?.substring(0, 25)}</div>
                                                    <div className="text-gray-300">
                                                      ⏰ من <span className="font-mono bg-gray-700 px-1 rounded">{String(cStartMin ? Math.floor(cStartMin / 60) : 0).padStart(2, '0')}:{String(cStartMin ? cStartMin % 60 : 0).padStart(2, '0')}</span> إلى <span className="font-mono bg-gray-700 px-1 rounded">{String(cEndMin ? Math.floor(cEndMin / 60) : 0).padStart(2, '0')}:{String(cEndMin ? cEndMin % 60 : 0).padStart(2, '0')}</span>
                                                    </div>
                                                    <div className="text-orange-300 text-[10px] mt-1 border-t border-gray-600 pt-1">
                                                      📍 التقاطع: {String(overlapStartHours).padStart(2, '0')}:{String(overlapStartMins).padStart(2, '0')} - {String(overlapEndHours).padStart(2, '0')}:{String(overlapEndMins).padStart(2, '0')}
                                                    </div>
                                                  </a>
                                                );
                                              })}
                                            </div>
                                          ) : (
                                            <div className="text-gray-400 italic text-center">لم يتم العثور على مهام متعارضة</div>
                                          )}
                                          
                                          <div className="border-t border-gray-700 pt-2 mt-2 text-gray-400 text-[10px]">
                                            ❌ لا يمكن تعيين مهمتين متداخلتين زمنياً لنفس الموظف
                                          </div>
                                        </div>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                ) : (
                                  <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 text-xs font-medium px-2 py-0.5 rounded-md">
                                    ✓ لا يوجد
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-center border-l border-gray-100">
                                {task.isMeeting ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200">
                                    <Video className="w-3 h-3" />
                                    اجتماع
                                  </span>
                                ) : (() => {
                                  const status = taskStatuses.find(s => s.id === task.status_id);
                                  if (!status) return <span className="text-gray-400">-</span>;
                                  return (
                                    <span
                                      className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium"
                                      style={{ backgroundColor: status.color + "20", color: status.color, border: `1px solid ${status.color}40` }}
                                    >
                                      {status.name}
                                    </span>
                                  );
                                })()}
                              </td>
                              <td className="px-3 py-2 text-center">
                                {task.isMeeting ? (
                                  <button
                                    onClick={() => openMeetingPanel(task.id)}
                                    className="inline-flex items-center justify-center text-purple-500 hover:text-purple-700"
                                    title="فتح الاجتماع"
                                  >
                                    <PanelLeftOpen className="w-3.5 h-3.5" />
                                  </button>
                                ) : canViewTaskDetails ? (
                                  <button
                                    onClick={() => openTaskPanel(task.id)}
                                    className="inline-flex items-center justify-center text-blue-500 hover:text-blue-700"
                                    title="فتح المهمة"
                                  >
                                    <PanelLeftOpen className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <span className="text-gray-300 text-xs">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-3 pt-3 border-t flex items-start gap-2">
        <AlertCircle className="w-3 h-3 text-gray-400 mt-0.5 shrink-0" />
        <p className="text-xs text-gray-400">
          انقر على أي يوم لعرض مهامه. المهام المميزة بـ ◀ تقع ضمن فترة المهمة الجديدة.
        </p>
      </div>

      <TaskSlidePanel
        taskId={slidePanelTaskId}
        open={slidePanelOpen}
        onOpenChange={setSlidePanelOpen}
        currentUser={currentUser}
      />

      <OutlookEventSlidePanel
        open={!!viewEvent}
        onOpenChange={(o) => { if (!o) setViewEvent(null); }}
        currentUser={currentUser}
        event={viewEvent}
        mode="view"
        onDeleted={() => setViewEvent(null)}
      />
    </Card>
  );
}