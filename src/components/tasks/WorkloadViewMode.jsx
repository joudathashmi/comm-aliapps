import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { BarChart2, AlertCircle, ChevronDown, ChevronUp, PanelLeftOpen, ChevronLeft, ChevronRight, AlertTriangle, Video, ExternalLink } from "lucide-react";
import { format, addDays, parseISO, startOfDay, endOfDay, addWeeks } from "date-fns";
import { ar } from "date-fns/locale";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import TaskSlidePanel from "./TaskSlidePanel";
import OutlookEventSlidePanel from "./OutlookEventSlidePanel";
import { useUserMeetings, normalizeMeeting } from "@/hooks/useUserMeetings";

export default function WorkloadViewMode({ tasks = [], users = [], taskStatuses = [], taskSettings = null, currentUser = null }) {
  const [expandedDays, setExpandedDays] = React.useState(new Set());
  const [slidePanelTaskId, setSlidePanelTaskId] = React.useState(null);
  const [slidePanelOpen, setSlidePanelOpen] = React.useState(false);
  const [viewEvent, setViewEvent] = React.useState(null);

  const openTaskPanel = (taskId) => {
    setSlidePanelTaskId(taskId);
    setSlidePanelOpen(true);
  };

  const openMeetingPanel = (meetingId) => {
    const raw = (meetings || []).find((m) => m.id === meetingId);
    if (raw) setViewEvent(raw);
  };
  const [showOverdueTasks, setShowOverdueTasks] = React.useState(false);
  const [workFilter, setWorkFilter] = React.useState("all");
  const [selectedUserId, setSelectedUserId] = React.useState(null);
  const [weekOffset, setWeekOffset] = React.useState(0);
  const [monthOffset, setMonthOffset] = React.useState(0);
  const [viewMode, setViewMode] = React.useState("workWeek");
  const [selectedStatusIds, setSelectedStatusIds] = React.useState(null);
  const [showStatusFilter, setShowStatusFilter] = React.useState(false);

  // إغلاق dropdown عند النقر خارجه
  React.useEffect(() => {
    if (!showStatusFilter) return;
    const handler = (e) => {
      if (!e.target.closest('[data-status-filter]')) setShowStatusFilter(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showStatusFilter]);

  // جلب جميع المستخدمين إذا لم يُمرَّروا
  const [allUsersState, setAllUsersState] = React.useState(users);
  React.useEffect(() => {
    if (users.length === 0) {
      base44.functions.invoke("getAllUsers").then(res => {
        setAllUsersState(res.data?.users || []);
      }).catch(() => {});
    } else {
      setAllUsersState(users);
    }
  }, [users]);

  // الحالات المستبعدة افتراضياً
  const activeStatusIds = React.useMemo(
    () => taskStatuses.filter(s => !s.is_final && !s.requires_assigner_review).map(s => s.id),
    [taskStatuses]
  );

  // تهيئة selectedStatusIds بالحالات النشطة عند تحميل الحالات
  React.useEffect(() => {
    if (selectedStatusIds === null && taskStatuses.length > 0) {
      setSelectedStatusIds(activeStatusIds);
    }
  }, [taskStatuses.length]);

  const effectiveSelectedStatusIds = selectedStatusIds === null ? activeStatusIds : selectedStatusIds;

  // تجميع الموظفين الذين لديهم مهام
  const usersWithTasks = React.useMemo(() => {
    const userIds = new Set();
    tasks.forEach(t => (t.assignee_ids || []).forEach(id => userIds.add(id)));
    return Array.from(userIds).map(id => allUsersState.find(u => u.id === id)).filter(Boolean);
  }, [tasks, allUsersState]);

  // تعيين أول موظف تلقائياً
  React.useEffect(() => {
    if (usersWithTasks.length > 0 && !selectedUserId) {
      setSelectedUserId(usersWithTasks[0].id);
    }
  }, [usersWithTasks.length]);

  const selectedUser = usersWithTasks.find(u => u.id === selectedUserId) || usersWithTasks[0] || null;

  // جلب اجتماعات Outlook للموظف المختار فقط
  const { data: meetings = [] } = useUserMeetings(selectedUser?.id);

  // ساعات دوام الموظف المختار
  const totalDailyWorkHours = React.useMemo(() => {
    if (!selectedUser) return 8;
    const wp = selectedUser.work_periods?.length > 0
      ? selectedUser.work_periods
      : [{ start_time: "09:00", end_time: "17:00" }];
    return wp.reduce((total, p) => {
      const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
      const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
      return total + (eh + em / 60) - (sh + sm / 60);
    }, 0) || 8;
  }, [selectedUser]);

  const today = startOfDay(new Date());
  const weekStart = addWeeks(today, weekOffset);

  const monthDate = React.useMemo(() => {
    return new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  }, [monthOffset]);

  // حساب الأيام بناءً على وضع العرض
  let days;
  if (viewMode === "fullWeek") {
    days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  } else if (viewMode === "workWeek") {
    const allWorkDayNumbers = new Set();
    if (selectedUser?.work_periods?.length > 0) {
      selectedUser.work_periods.forEach(p => {
        if (p.day_of_week !== undefined) allWorkDayNumbers.add(p.day_of_week);
      });
    }
    if (allWorkDayNumbers.size === 0) [0, 1, 2, 3, 4].forEach(d => allWorkDayNumbers.add(d));
    days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
      .filter(d => allWorkDayNumbers.has(d.getDay()));
  } else {
    const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
    days = Array.from({ length: daysInMonth }, (_, i) =>
      new Date(monthDate.getFullYear(), monthDate.getMonth(), i + 1)
    );
  }

  // المهام المرتبطة بالموظف المختار والحالات المختارة
  const relevantTasks = React.useMemo(() => {
    if (!selectedUser) return [];
    return tasks.filter(task => {
      if (task.is_draft) return false;
      if (!task.assignee_ids?.includes(selectedUser.id)) return false;
      if (effectiveSelectedStatusIds.length > 0 && !effectiveSelectedStatusIds.includes(task.status_id)) return false;
      return true;
    });
  }, [tasks, selectedUser, effectiveSelectedStatusIds]);

  const getPressureLevel = (count, hoursPercentage = null) => {
    if (count === 0) return { label: "لا يوجد", color: "#e5e7eb", textColor: "#6b7280", bg: "#f9fafb" };
    const lowThreshold = taskSettings?.workload_low_threshold ?? 50;
    const highThreshold = taskSettings?.workload_high_threshold ?? 80;
    if (hoursPercentage !== null) {
      if (hoursPercentage < lowThreshold) return { label: "خفيف", color: "#16a34a", textColor: "#16a34a", bg: "#f0fdf4" };
      if (hoursPercentage < highThreshold) return { label: "متوسط", color: "#ca8a04", textColor: "#ca8a04", bg: "#fefce8" };
      return { label: "مرتفع", color: "#dc2626", textColor: "#dc2626", bg: "#fef2f2" };
    }
    if (count <= 2) return { label: "خفيف", color: "#16a34a", textColor: "#16a34a", bg: "#f0fdf4" };
    if (count <= 4) return { label: "متوسط", color: "#ca8a04", textColor: "#ca8a04", bg: "#fefce8" };
    return { label: "مرتفع", color: "#dc2626", textColor: "#dc2626", bg: "#fef2f2" };
  };

  const formatHoursAndMinutes = (decimalHours) => {
    if (!decimalHours || decimalHours === 0) return "-";
    const h = Math.floor(decimalHours);
    const m = Math.round((decimalHours - h) * 60);
    if (h === 0) return `${m} د`;
    if (m === 0) return `${h} س`;
    return `${h} س و ${m} د`;
  };

  const getWorkTimeStatus = (taskStartDate, taskDueDate) => {
    if (!taskStartDate || !taskDueDate || !selectedUser) return null;
    const wp = selectedUser.work_periods?.length > 0
      ? selectedUser.work_periods
      : [{ start_time: "09:00", end_time: "17:00" }];
    const tStart = new Date(taskStartDate);
    const tEnd = new Date(taskDueDate);
    const isMultiDay = tStart.toDateString() !== tEnd.toDateString();
    const tStartMins = tStart.getHours() * 60 + tStart.getMinutes();
    const tEndMins = tEnd.getHours() * 60 + tEnd.getMinutes();
    for (const p of wp) {
      const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
      const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
      const pStart = sh * 60 + sm;
      const pEnd = eh * 60 + em;
      if (isMultiDay) {
        if (tStartMins <= pStart && tEndMins >= pEnd) return "inside";
        return "partial";
      }
      if (tStartMins >= pStart && tEndMins <= pEnd) return "inside";
      if (tStartMins < pEnd && tEndMins > pStart) return "partial";
    }
    return "outside";
  };

  const calcTaskHoursForDay = (task, day) => {
    if (task.isMeeting && task.is_all_day) return totalDailyWorkHours;
    if (!task.start_date || !task.due_date) return task.estimated_hours || null;
    const tStart = new Date(task.start_date);
    const tEnd = new Date(task.due_date);
    const isSameDay = tStart.toDateString() === tEnd.toDateString();
    if (isSameDay) return parseFloat(((tEnd - tStart) / 3600000).toFixed(2));
    if (task.daily_hours) return parseFloat(task.daily_hours);
    // تقاطع مع الدوام
    if (!selectedUser) return task.estimated_hours || null;
    const wp = selectedUser.work_periods?.length > 0
      ? selectedUser.work_periods
      : [{ start_time: "09:00", end_time: "17:00" }];
    let total = 0;
    wp.forEach(p => {
      const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
      const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
      const pStart = new Date(day); pStart.setHours(sh, sm, 0, 0);
      const pEnd = new Date(day); pEnd.setHours(eh, em, 0, 0);
      const dStart = startOfDay(day);
      const dEnd = endOfDay(day);
      const s = Math.max(Math.max(tStart.getTime(), dStart.getTime()), pStart.getTime());
      const e = Math.min(Math.min(tEnd.getTime(), dEnd.getTime()), pEnd.getTime());
      if (e > s) total += (e - s) / 3600000;
    });
    return total > 0 ? parseFloat(total.toFixed(2)) : (task.estimated_hours || null);
  };

  const getDayData = (day) => {
    const dayStart = startOfDay(day);
    const dayEnd = endOfDay(day);
    const tasksForDay = relevantTasks.filter(task => {
      if (!task.start_date && !task.due_date) return false;
      const tStart = task.start_date ? startOfDay(parseISO(task.start_date)) : null;
      const tEnd = task.due_date ? endOfDay(parseISO(task.due_date)) : null;
      if (tStart && tEnd) return dayStart <= tEnd && dayEnd >= tStart;
      if (tStart) return dayStart.getTime() === tStart.getTime();
      if (tEnd) return dayStart <= tEnd && dayEnd >= tEnd;
      return false;
    });
    // دمج اجتماعات Outlook للموظف المختار ضمن نفس اليوم
    const meetingsForDay = (meetings || [])
      .filter(ev => {
        if (!ev.start || !ev.end) return false;
        const mStart = startOfDay(parseISO(ev.start));
        const mEnd = endOfDay(parseISO(ev.end));
        return dayStart <= mEnd && dayEnd >= mStart;
      })
      .map(normalizeMeeting);
    return [...tasksForDay, ...meetingsForDay];
  };

  const getTaskWorkType = (task) => {
    if (!task.start_date || !task.due_date || !selectedUser) return "outside";
    const wp = selectedUser.work_periods?.length > 0
      ? selectedUser.work_periods
      : [{ start_time: "09:00", end_time: "17:00" }];
    const tStart = new Date(task.start_date);
    const tEnd = new Date(task.due_date);
    const isMultiDay = tStart.toDateString() !== tEnd.toDateString();
    const tStartMins = tStart.getHours() * 60 + tStart.getMinutes();
    const tEndMins = tEnd.getHours() * 60 + tEnd.getMinutes();
    for (const p of wp) {
      const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
      const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
      const pStart = sh * 60 + sm;
      const pEnd = eh * 60 + em;
      if (isMultiDay) {
        if (tStartMins <= pStart && tEndMins >= pEnd) return "inside";
        return "partial";
      }
      if (tStartMins >= pStart && tEndMins <= pEnd) return "inside";
      if (tStartMins < pEnd && tEndMins > pStart) return "partial";
    }
    return "outside";
  };

  const WorkTimeBadge = ({ status }) => {
    if (status === "inside") return (
      <span className="inline-flex items-center gap-0.5 text-green-600 text-[10px] font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block"></span>داخل الدوام
      </span>
    );
    if (status === "partial") return (
      <span className="inline-flex items-center gap-0.5 text-amber-500 text-[10px] font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block"></span>جزئي
      </span>
    );
    if (status === "outside") return (
      <span className="inline-flex items-center gap-0.5 text-red-500 text-[10px] font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block"></span>خارج الدوام
      </span>
    );
    return null;
  };

  const toggleDay = (idx) => {
    setExpandedDays(prev => {
      const next = new Set(prev);
      next.has(idx) ? next.delete(idx) : next.add(idx);
      return next;
    });
  };

  const formatWorkPeriods = (user) => {
    if (!user?.work_periods?.length) return null;
    return user.work_periods.map(p => `${p.start_time} - ${p.end_time}`).join(" | ");
  };

  // المهام المتأخرة (تاريخ استحقاق في الماضي) - من جميع المهام بغض النظر عن الفلتر
  const overdueTasks = React.useMemo(() => {
    if (!selectedUser) return [];
    const now = new Date();
    const finalStatusIds = taskStatuses.filter(s => s.is_final).map(s => s.id);
    return tasks
      .filter(task => {
        if (task.is_draft) return false;
        if (!task.assignee_ids?.includes(selectedUser.id)) return false;
        if (!task.due_date) return false;
        if (finalStatusIds.includes(task.status_id)) return false;
        const dueDate = new Date(task.due_date);
        return dueDate < now;
      })
      .sort((a, b) => new Date(b.due_date) - new Date(a.due_date));
  }, [tasks, selectedUser, taskStatuses]);

  return (
    <Card className="p-4 shadow-lg border-none" dir="rtl">
      <div className="mb-3">
        {/* رأس البطاقة */}
        <div className="flex items-center gap-3 mb-3 flex-wrap">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-blue-600" />
            <h3 className="font-semibold text-gray-700 text-sm">ضغط العمل</h3>
            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{relevantTasks.filter(t => !t.isMeeting).length} مهمة + {relevantTasks.filter(t => t.isMeeting).length} اجتماع</span>
          </div>

          {/* اختيار الموظف */}
          {usersWithTasks.length > 1 && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-500 font-medium">للموظف:</label>
              <select
                value={selectedUserId || ""}
                onChange={e => setSelectedUserId(e.target.value)}
                className="text-sm border border-gray-300 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
                dir="rtl"
              >
                {usersWithTasks.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.display_name || u.full_name || u.email}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* بيانات الموظف */}
          {selectedUser && (
            <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5">
              <span className="text-xs text-blue-700 font-medium">{selectedUser.display_name || selectedUser.full_name || selectedUser.email}</span>
              {formatWorkPeriods(selectedUser) && (
                <>
                  <span className="text-blue-300 text-xs">|</span>
                  <span className="text-xs text-blue-500">🕐 {formatWorkPeriods(selectedUser)}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* شريط الأدوات */}
        <div className="flex items-center gap-2 flex-wrap pb-2">
          {/* خيارات العرض */}
          <div className="flex border rounded-lg overflow-hidden text-xs shrink-0">
            <button onClick={() => setViewMode("workWeek")} className={`px-2.5 py-1.5 font-medium transition-colors ${viewMode === "workWeek" ? "bg-purple-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>أسبوع عمل</button>
            <button onClick={() => setViewMode("fullWeek")} className={`px-2.5 py-1.5 font-medium transition-colors border-r border-l ${viewMode === "fullWeek" ? "bg-indigo-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>أسبوع كامل</button>
            <button onClick={() => setViewMode("month")} className={`px-2.5 py-1.5 font-medium transition-colors ${viewMode === "month" ? "bg-teal-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>شهر</button>
          </div>

          {/* التنقل بين الفترات */}
          {viewMode === "month" ? (
            <div className="flex items-center gap-1 border rounded-lg shrink-0">
              <button onClick={() => setMonthOffset(m => m - 1)} className="p-1.5 hover:bg-gray-100 transition-colors"><ChevronRight className="w-4 h-4 text-gray-600" /></button>
              <div className="px-2 py-1 text-xs font-medium text-gray-700 min-w-[140px] text-center">
                {format(monthDate, "yyyy/MM")} ({new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate()} يوم)
              </div>
              <button onClick={() => setMonthOffset(m => m + 1)} className="p-1.5 hover:bg-gray-100 transition-colors"><ChevronLeft className="w-4 h-4 text-gray-600" /></button>
            </div>
          ) : (
            <div className="flex items-center gap-1 border rounded-lg shrink-0">
              <button onClick={() => setWeekOffset(w => w - 1)} className="p-1.5 hover:bg-gray-100 transition-colors"><ChevronRight className="w-4 h-4 text-gray-600" /></button>
              <div className="px-2 py-1 text-xs font-medium text-gray-700 min-w-[140px] text-center">
                من {format(weekStart, "yyyy/MM/dd")} إلى {format(addDays(weekStart, 6), "yyyy/MM/dd")}
              </div>
              <button onClick={() => setWeekOffset(w => w + 1)} className="p-1.5 hover:bg-gray-100 transition-colors"><ChevronLeft className="w-4 h-4 text-gray-600" /></button>
            </div>
          )}

          {/* فلتر الدوام */}
          <div className="flex border rounded-lg overflow-hidden text-xs shrink-0">
            <button onClick={() => setWorkFilter("all")} className={`px-2.5 py-1.5 font-medium transition-colors ${workFilter === "all" ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>الكل</button>
            <button onClick={() => setWorkFilter("inside")} className={`px-2.5 py-1.5 font-medium transition-colors border-r border-l ${workFilter === "inside" ? "bg-green-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>خلال الدوام</button>
            <button onClick={() => setWorkFilter("partial")} className={`px-2.5 py-1.5 font-medium transition-colors border-l ${workFilter === "partial" ? "bg-amber-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>جزئي</button>
            <button onClick={() => setWorkFilter("outside")} className={`px-2.5 py-1.5 font-medium transition-colors ${workFilter === "outside" ? "bg-orange-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>خارج الدوام</button>
          </div>

          {/* فلتر الحالات */}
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
                  <button onClick={() => setSelectedStatusIds(activeStatusIds)} className="text-[10px] text-blue-500 hover:text-blue-700">افتراضي</button>
                </div>
                {taskStatuses.filter(s => !s.is_final && !s.requires_assigner_review).map(status => (
                  <label key={status.id} className="flex items-center gap-2 px-1 py-1 rounded hover:bg-gray-50 cursor-pointer">
                    <input type="checkbox" checked={effectiveSelectedStatusIds.includes(status.id)} onChange={() => {
                      setSelectedStatusIds(prev => {
                        const current = prev === null ? activeStatusIds : prev;
                        return current.includes(status.id) ? current.filter(id => id !== status.id) : [...current, status.id];
                      });
                    }} className="w-3 h-3" />
                    <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: status.color }} />
                    <span className="text-xs text-gray-700">{status.name}</span>
                  </label>
                ))}
                {taskStatuses.filter(s => s.is_final || s.requires_assigner_review).length > 0 && (
                  <div className="border-t my-1.5 pt-1">
                    <p className="text-[10px] text-gray-400 px-1 mb-1">مستبعدة افتراضياً</p>
                    {taskStatuses.filter(s => s.is_final || s.requires_assigner_review).map(status => (
                      <label key={status.id} className="flex items-center gap-2 px-1 py-1 rounded hover:bg-gray-50 cursor-pointer">
                        <input type="checkbox" checked={effectiveSelectedStatusIds.includes(status.id)} onChange={() => {
                          setSelectedStatusIds(prev => {
                            const current = prev === null ? activeStatusIds : prev;
                            return current.includes(status.id) ? current.filter(id => id !== status.id) : [...current, status.id];
                          });
                        }} className="w-3 h-3" />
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

      {/* قسم المهام المتأخرة */}
      {overdueTasks.length > 0 && <div className="mb-4 border border-red-200 rounded-lg overflow-hidden">
        <button
          onClick={() => setShowOverdueTasks(v => !v)}
          className="w-full flex items-center gap-2 p-3 bg-red-50 hover:bg-red-100 transition-colors text-right"
        >
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <h3 className="font-semibold text-red-700 text-sm flex-1 text-right">مهام متأخرة</h3>
          <span className="text-xs bg-red-600 text-white px-2 py-0.5 rounded-full font-bold">{overdueTasks.length}</span>
          {showOverdueTasks ? <ChevronUp className="w-4 h-4 text-red-500 shrink-0" /> : <ChevronDown className="w-4 h-4 text-red-500 shrink-0" />}
        </button>
        {showOverdueTasks && <div className="border-t border-red-200 overflow-x-auto bg-white">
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
              {overdueTasks.map((task, ti) => {
                const daysOverdue = Math.floor((new Date() - new Date(task.due_date)) / (1000 * 60 * 60 * 24));
                const status = taskStatuses.find(s => s.id === task.status_id);
                const taskHours = task.start_date && task.due_date
                  ? parseFloat(((new Date(task.due_date) - new Date(task.start_date)) / 3600000).toFixed(2))
                  : (task.estimated_hours || null);
                const taskPercentage = totalDailyWorkHours > 0 && taskHours ? Math.round((taskHours / totalDailyWorkHours) * 100) : null;
                return (
                  <tr key={task.id} className={`border-b border-red-100 hover:bg-red-50 transition-colors ${ti % 2 === 0 ? "bg-white" : "bg-red-50/30"}`}>
                    <td className="px-3 py-2 border-l border-red-100 whitespace-nowrap">
                     <div className="flex flex-col gap-0.5">
                       <div className="flex items-center gap-1.5">
                         <span className="text-red-600 font-mono font-semibold">{task.task_number || "—"}</span>
                         {task.task_category === "personal" ? (
                           <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-green-100 text-green-700">شخصية</span>
                         ) : (
                           <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-700">مسندة</span>
                         )}
                       </div>
                       <span className="text-[10px] text-red-500 font-medium">متأخرة {daysOverdue} يوم</span>
                     </div>
                    </td>
                    <td className="px-3 py-2 text-gray-800 font-medium border-l border-red-100 max-w-[160px] truncate">{task.title}</td>
                    <td className="px-3 py-2 text-center text-gray-500 border-l border-red-100 whitespace-nowrap">
                      {task.start_date ? format(parseISO(task.start_date), "yyyy/MM/dd") + " " + format(parseISO(task.start_date), "hh:mm") + (new Date(task.start_date).getHours() < 12 ? " ص" : " م") : "-"}
                    </td>
                    <td className="px-3 py-2 text-center text-red-600 border-l border-red-100 whitespace-nowrap font-medium">
                      {task.due_date ? format(parseISO(task.due_date), "yyyy/MM/dd") + " " + format(parseISO(task.due_date), "hh:mm") + (new Date(task.due_date).getHours() < 12 ? " ص" : " م") : "-"}
                    </td>
                    <td className="px-3 py-2 text-center text-gray-600 border-l border-red-100">
                      {taskHours ? formatHoursAndMinutes(taskHours) : "-"}
                    </td>
                    <td className="px-3 py-2 text-center border-l border-red-100">
                      {status ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium" style={{ backgroundColor: status.color + "20", color: status.color, border: `1px solid ${status.color}40` }}>
                          {status.name}
                        </span>
                      ) : "-"}
                    </td>
                    <td className="px-3 py-2 text-center sticky left-0 bg-white">
                      <button onClick={() => openTaskPanel(task.id)} className="inline-flex items-center justify-center text-blue-500 hover:text-blue-700" title="فتح المهمة">
                        <PanelLeftOpen className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>}
      </div>}

      {/* قائمة الأيام */}
      <div className="space-y-1.5">
        {days.map((day, idx) => {
          const allDayTasks = getDayData(day);
          const filteredDayTasks = workFilter === "all"
            ? allDayTasks
            : allDayTasks.filter(t => getTaskWorkType(t) === workFilter);

          const count = filteredDayTasks.length;
          const tasksCount = filteredDayTasks.filter(t => !t.isMeeting).length;
          const meetingsCount = filteredDayTasks.filter(t => t.isMeeting).length;
          const isToday = day.toDateString() === new Date().toDateString();
          const isExpanded = expandedDays.has(idx);

          const totalDayHours = filteredDayTasks.reduce((sum, t) => sum + (calcTaskHoursForDay(t, day) || 0), 0);
          const totalDayPercentage = totalDailyWorkHours > 0 ? Math.round((totalDayHours / totalDailyWorkHours) * 100) : 0;
          const pressure = getPressureLevel(count, totalDayHours > 0 ? totalDayPercentage : null);

          return (
            <div key={idx}>
              <div
                onClick={() => count > 0 && toggleDay(idx)}
                className={`flex items-center gap-2 p-2 rounded-lg transition-all ${count > 0 ? "cursor-pointer hover:opacity-90" : ""}`}
                style={{ backgroundColor: pressure.bg }}
              >
                <div className="w-20 shrink-0">
                  <div className={`text-xs font-semibold ${isToday ? "text-blue-600" : "text-gray-700"}`}>
                    {isToday ? `اليوم - ${format(day, "EEEE", { locale: ar })}` : format(day, "EEE", { locale: ar })}
                  </div>
                  <div className="text-xs text-gray-400">{format(day, "yyyy/MM/dd")}م</div>
                </div>

                <div className="flex-1">
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min((count / 6) * 100, 100)}%`, backgroundColor: pressure.color }} />
                  </div>
                </div>

                <div className="text-left shrink-0 flex flex-row items-stretch gap-0 border border-gray-200 rounded-lg overflow-hidden">
                  <div className="px-2 py-1 flex items-center">
                    <span style={{ color: pressure.textColor }} className="font-semibold text-xs whitespace-nowrap">
                      {tasksCount} مهمة + {meetingsCount} اجتماع
                    </span>
                  </div>
                  {totalDayHours > 0 && (
                    <>
                      <div className="bg-blue-100 font-medium text-xs px-2 py-1 border-r border-gray-200 flex items-center whitespace-nowrap gap-1">
                        <span className="text-blue-700">{formatHoursAndMinutes(totalDayHours)}</span>
                        <span className="text-black">من</span>
                        <span className="text-black">{totalDailyWorkHours} س</span>
                      </div>
                      <div className="text-[10px] px-2 py-1 font-medium flex items-center whitespace-nowrap border-r border-gray-200" style={{ backgroundColor: pressure.color + "20", color: pressure.textColor }}>
                        {totalDayPercentage}%
                      </div>
                    </>
                  )}
                </div>

                {count > 0 && (
                  <div className="text-xs px-1.5 py-0.5 rounded shrink-0" style={{ backgroundColor: pressure.color + "20", color: pressure.textColor }}>
                    {pressure.label}
                  </div>
                )}

                {count > 0 && (
                  <div className="shrink-0 text-gray-400">
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                )}
              </div>

              {isExpanded && filteredDayTasks.length > 0 && (
                <div className="mt-1 mb-1 border border-blue-100 rounded-lg overflow-hidden bg-white">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-blue-50 text-blue-700 border-b border-blue-100">
                        <th className="text-right px-3 py-2 font-semibold border-l border-blue-100">رقم المهمة / الاجتماع</th>
                        <th className="text-right px-3 py-2 font-semibold border-l border-blue-100">العنوان</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">البداية</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">الاستحقاق</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">مدة المهمة</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">% من الدوام</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">تعارض</th>
                        <th className="text-center px-3 py-2 font-semibold border-l border-blue-100">الحالة</th>
                        <th className="text-center px-3 py-2 font-semibold">فتح</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...filteredDayTasks].sort((a, b) => {
                        const aT = a.start_date ? new Date(a.start_date).getTime() : Infinity;
                        const bT = b.start_date ? new Date(b.start_date).getTime() : Infinity;
                        return aT - bT;
                      }).map((task, ti) => {
                        const taskHours = calcTaskHoursForDay(task, day);
                        const taskPercentage = totalDailyWorkHours > 0 && taskHours ? Math.round((taskHours / totalDailyWorkHours) * 100) : null;
                        const workTimeStatus = getWorkTimeStatus(task.start_date, task.due_date);

                        const getTimeOnly = (dateStr) => {
                          if (!dateStr) return null;
                          const d = new Date(dateStr);
                          return d.getHours() * 60 + d.getMinutes();
                        };
                        const taskStartMin = getTimeOnly(task.start_date);
                        const taskEndMin = getTimeOnly(task.due_date);

                        const conflictingTasks = taskStartMin !== null && taskEndMin !== null
                          ? filteredDayTasks.filter(other => {
                              if (other.id === task.id) return false;
                              const oStart = getTimeOnly(other.start_date);
                              const oEnd = getTimeOnly(other.due_date);
                              if (oStart === null || oEnd === null) return false;
                              return taskStartMin < oEnd && taskEndMin > oStart;
                            })
                          : [];
                        const hasConflict = conflictingTasks.length > 0;

                        return (
                          <tr key={task.id} className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${hasConflict ? "bg-red-50" : ti % 2 === 0 ? "bg-white" : "bg-gray-50/50"}`}>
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
                                      <span className="text-gray-500 font-mono">{task.task_number || "-"}</span>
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
                            <td className="px-3 py-2 text-gray-800 font-medium border-l border-gray-100 max-w-[160px] truncate">{task.title}</td>
                            <td className="px-3 py-2 text-center text-gray-500 border-l border-gray-100 whitespace-nowrap">
                              {task.start_date ? format(parseISO(task.start_date), "hh:mm") + (new Date(task.start_date).getHours() < 12 ? " ص" : " م") : "-"}
                            </td>
                            <td className="px-3 py-2 text-center text-gray-500 border-l border-gray-100 whitespace-nowrap">
                              {task.due_date ? format(parseISO(task.due_date), "hh:mm") + (new Date(task.due_date).getHours() < 12 ? " ص" : " م") : "-"}
                            </td>
                            <td className="px-3 py-2 text-center text-gray-600 border-l border-gray-100">
                              {taskHours ? formatHoursAndMinutes(taskHours) : "-"}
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
                                            <span className="font-medium">{task.task_number}</span><br />
                                            ⏰ من <span className="font-mono bg-gray-700 px-1 rounded">{task.start_date ? format(parseISO(task.start_date), "HH:mm") : "-"}</span> إلى <span className="font-mono bg-gray-700 px-1 rounded">{task.due_date ? format(parseISO(task.due_date), "HH:mm") : "-"}</span>
                                          </div>
                                        </div>
                                        <div className="text-center text-gray-400">↕️</div>
                                        <div className="space-y-2">
                                          <div className="font-semibold text-red-300">تتعارض مع:</div>
                                          {conflictingTasks.map(ct => {
                                            const ctStart = getTimeOnly(ct.start_date);
                                            const ctEnd = getTimeOnly(ct.due_date);
                                            const overlapStart = Math.max(taskStartMin || 0, ctStart || 0);
                                            const overlapEnd = Math.min(taskEndMin || 1440, ctEnd || 1440);
                                            return (
                                              <a key={ct.id} href={ct.isMeeting ? (ct.web_link || "#") : `/EditTask?id=${ct.id}`} target="_blank" rel="noopener noreferrer" className="block bg-gray-800 rounded p-2 hover:bg-gray-700 transition-colors">
                                                <div className="font-medium text-blue-300">{ct.isMeeting ? `اجتماع: ${ct.title || ""}` : ct.task_number}</div>
                                                <div className="text-gray-400 text-[10px] mb-1">{ct.title?.substring(0, 30)}</div>
                                                <div className="text-gray-300">
                                                  ⏰ من <span className="font-mono bg-gray-700 px-1 rounded">{ct.start_date ? format(parseISO(ct.start_date), "HH:mm") : "-"}</span> إلى <span className="font-mono bg-gray-700 px-1 rounded">{ct.due_date ? format(parseISO(ct.due_date), "HH:mm") : "-"}</span>
                                                </div>
                                                <div className="text-orange-300 text-[10px] mt-1 border-t border-gray-600 pt-1">
                                                  📍 التقاطع: {String(Math.floor(overlapStart / 60)).padStart(2, '0')}:{String(overlapStart % 60).padStart(2, '0')} - {String(Math.floor(overlapEnd / 60)).padStart(2, '0')}:{String(overlapEnd % 60).padStart(2, '0')}
                                                </div>
                                              </a>
                                            );
                                          })}
                                        </div>
                                        <div className="border-t border-gray-700 pt-2 mt-2 text-gray-400 text-[10px]">❌ لا يمكن تعيين مهمتين متداخلتين زمنياً لنفس الموظف</div>
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              ) : (
                                <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 text-xs font-medium px-2 py-0.5 rounded-md">✓ لا يوجد</span>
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
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium" style={{ backgroundColor: status.color + "20", color: status.color, border: `1px solid ${status.color}40` }}>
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
                              ) : (
                                <button onClick={() => openTaskPanel(task.id)} className="inline-flex items-center justify-center text-blue-500 hover:text-blue-700" title="فتح المهمة">
                                  <PanelLeftOpen className="w-3.5 h-3.5" />
                                </button>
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

      <div className="mt-3 pt-3 border-t flex items-start gap-2">
        <AlertCircle className="w-3 h-3 text-gray-400 mt-0.5 shrink-0" />
        <p className="text-xs text-gray-400">انقر على أي يوم لعرض مهامه.</p>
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