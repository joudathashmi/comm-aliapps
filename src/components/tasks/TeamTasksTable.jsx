import React, { useState, useMemo, useEffect } from "react";
import { parseISO, format } from "date-fns";
import { ar } from "date-fns/locale";
import { PanelLeftOpen, Search, ChevronDown } from "lucide-react";

// جدول مهام الشريك بنفس تصميم جدول ضغط العمل
export default function TeamTasksTable({ tasks = [], allUsers = [], partnerUserId, statuses = [], onOpenTask, searchPlaceholder = "ابحث بالعنوان أو رقم المهمة..." }) {
  const [search, setSearch] = useState("");
  const [workFilter, setWorkFilter] = useState("all");
  const [selectedStatusIds, setSelectedStatusIds] = useState(null);
  const [showStatusFilter, setShowStatusFilter] = useState(false);

  // الحالات النشطة والمستبعدة افتراضياً (النهائية + التي تتطلب مراجعة)
  const activeStatuses = useMemo(
    () => statuses.filter(s => !s.is_final && !s.requires_assigner_review),
    [statuses]
  );
  const excludedStatuses = useMemo(
    () => statuses.filter(s => s.is_final || s.requires_assigner_review),
    [statuses]
  );
  const activeStatusIds = useMemo(() => activeStatuses.map(s => s.id), [activeStatuses]);
  const effectiveSelectedStatusIds = selectedStatusIds === null ? activeStatusIds : selectedStatusIds;

  // تهيئة الحالات المختارة بالحالات النشطة عند توفر البيانات
  useEffect(() => {
    if (selectedStatusIds === null && statuses.length > 0) {
      setSelectedStatusIds(activeStatusIds);
    }
  }, [statuses, selectedStatusIds, activeStatusIds]);

  // إغلاق dropdown الحالات عند النقر خارجه
  useEffect(() => {
    if (!showStatusFilter) return;
    const handler = (e) => {
      if (!e.target.closest('[data-status-filter]')) setShowStatusFilter(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showStatusFilter]);

  const partnerUser = useMemo(
    () => allUsers.find(u => u.id === partnerUserId),
    [allUsers, partnerUserId]
  );

  // إجمالي ساعات الدوام اليومية للشريك
  const totalDailyWorkHours = useMemo(() => {
    let total = 0;
    const periods = partnerUser?.work_periods?.length > 0
      ? partnerUser.work_periods
      : [{ start_time: "09:00", end_time: "17:00" }];
    periods.forEach(p => {
      const [sh, sm] = (p.start_time || "09:00").split(":").map(Number);
      const [eh, em] = (p.end_time || "17:00").split(":").map(Number);
      total += (eh + em / 60) - (sh + sm / 60);
    });
    return total || 8;
  }, [partnerUser]);

  const getAssigneeDisplay = (id) => {
    const u = allUsers.find(u => u.id === id);
    return {
      name: u?.display_name || u?.full_name || u?.email || "—",
      image: u?.profile_image || null,
    };
  };

  const fmtTime = (dateStr) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    const hh = String(d.getHours() % 12 || 12).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ap = d.getHours() < 12 ? "ص" : "م";
    return `${format(parseISO(dateStr), "yyyy/MM/dd")} - ${hh}:${mm} ${ap}`;
  };

  const fmtHours = (decimalHours) => {
    if (!decimalHours || decimalHours === 0) return "-";
    const hours = Math.floor(decimalHours);
    const minutes = Math.round((decimalHours - hours) * 60);
    if (hours === 0) return `${minutes} د`;
    if (minutes === 0) return `${hours} س`;
    return `${hours} س و ${minutes} د`;
  };

  // مدة المهمة بالساعات
  const calcDuration = (task) => {
    if (task.start_date && task.due_date) {
      const s = new Date(task.start_date);
      const e = new Date(task.due_date);
      if (s.toDateString() === e.toDateString()) {
        return parseFloat(((e - s) / 3600000).toFixed(2));
      }
    }
    if (task.estimated_hours) return task.estimated_hours;
    if (task.daily_hours) return task.daily_hours;
    return null;
  };

  // حالة الدوام: داخل / جزئي / خارج
  const getWorkTimeStatus = (task) => {
    if (!task.start_date || !task.due_date) return null;
    const periods = partnerUser?.work_periods?.length > 0
      ? partnerUser.work_periods
      : [{ start_time: "09:00", end_time: "17:00" }];
    const tStart = new Date(task.start_date);
    const tEnd = new Date(task.due_date);
    const isMultiDay = tStart.toDateString() !== tEnd.toDateString();
    const tStartMins = tStart.getHours() * 60 + tStart.getMinutes();
    const tEndMins = tEnd.getHours() * 60 + tEnd.getMinutes();
    for (const p of periods) {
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
        جزئي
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

  // فلترة البحث + الدوام + الحالات
  const filteredTasks = useMemo(() => {
    let result = tasks;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(t =>
        (t.title || "").toLowerCase().includes(q) ||
        (t.task_number || "").toLowerCase().includes(q)
      );
    }
    if (workFilter !== "all") {
      result = result.filter(t => getWorkTimeStatus(t) === workFilter);
    }
    if (effectiveSelectedStatusIds.length > 0) {
      result = result.filter(t => effectiveSelectedStatusIds.includes(t.status_id));
    }
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, search, workFilter, effectiveSelectedStatusIds]);

  if (filteredTasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center gap-3">
        <Search className="w-7 h-7 text-gray-300" />
        <p className="text-sm text-gray-500">
          {search.trim() ? "لا توجد نتائج مطابقة للبحث" : "لا توجد مهام في هذه الفئة"}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {/* البحث + الفلاتر */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* مربع البحث */}
        <div className="relative flex-1 min-w-[180px] max-w-sm">
          <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pr-9 pl-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
            dir="rtl"
          />
        </div>

        {/* فلتر الدوام */}
        <div className="flex border rounded-lg overflow-hidden text-xs shrink-0">
          <button
            onClick={() => setWorkFilter("all")}
            className={`px-2.5 py-2 font-medium transition-colors ${workFilter === "all" ? "bg-gray-900 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
          >الكل</button>
          <button
            onClick={() => setWorkFilter("inside")}
            className={`px-2.5 py-2 font-medium transition-colors border-r border-l ${workFilter === "inside" ? "bg-green-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
          >خلال الدوام</button>
          <button
            onClick={() => setWorkFilter("partial")}
            className={`px-2.5 py-2 font-medium transition-colors border-l ${workFilter === "partial" ? "bg-amber-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
          >جزئي</button>
          <button
            onClick={() => setWorkFilter("outside")}
            className={`px-2.5 py-2 font-medium transition-colors ${workFilter === "outside" ? "bg-red-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
          >خارج الدوام</button>
        </div>

        {/* فلتر الحالات */}
        <div className="relative shrink-0" data-status-filter>
          <button
            onClick={() => setShowStatusFilter(v => !v)}
            className={`flex items-center gap-1 px-2.5 py-2 text-xs font-medium border rounded-lg transition-colors ${effectiveSelectedStatusIds.length !== activeStatusIds.length ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"}`}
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
              {activeStatuses.map(status => (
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
                  <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: status.color || "#6b7280" }} />
                  <span className="text-xs text-gray-700">{status.name}</span>
                </label>
              ))}
              {/* الحالات المستبعدة افتراضياً */}
              {excludedStatuses.length > 0 && (
                <div className="border-t my-1.5 pt-1">
                  <p className="text-[10px] text-gray-400 px-1 mb-1">مستبعدة افتراضياً</p>
                  {excludedStatuses.map(status => (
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
                      <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: status.color || "#6b7280" }} />
                      <span className="text-xs text-gray-500">{status.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* الجدول */}
      <div className="border border-gray-200 rounded-lg overflow-x-auto bg-white">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#f0f4f9] text-[#2c3e50] border-b border-gray-200">
              <th className="px-3 py-2.5 font-semibold border-l border-gray-200 text-right whitespace-nowrap">رقم المهمة</th>
              <th className="px-3 py-2.5 font-semibold border-l border-gray-200 text-center whitespace-nowrap">المسند له المهمة</th>
              <th className="px-3 py-2.5 font-semibold border-l border-gray-200 text-right">العنوان</th>
              <th className="px-3 py-2.5 font-semibold border-l border-gray-200 text-center whitespace-nowrap">البداية</th>
              <th className="px-3 py-2.5 font-semibold border-l border-gray-200 text-center whitespace-nowrap">الاستحقاق</th>
              <th className="px-3 py-2.5 font-semibold border-l border-gray-200 text-center whitespace-nowrap">مدة المهمة</th>
              <th className="px-3 py-2.5 font-semibold border-l border-gray-200 text-center whitespace-nowrap">% من الدوام</th>
              <th className="px-3 py-2.5 font-semibold border-l border-gray-200 text-center whitespace-nowrap">الدوام</th>
              <th className="px-3 py-2.5 font-semibold border-l border-gray-200 text-center whitespace-nowrap">الحالة</th>
              <th className="px-3 py-2.5 font-semibold text-center whitespace-nowrap sticky left-0 bg-[#f0f4f9]">فتح</th>
            </tr>
          </thead>
          <tbody>
            {filteredTasks.map((task, ti) => {
              const status = statuses.find(s => s.id === task.status_id);
              const duration = calcDuration(task);
              const percentage = (duration && totalDailyWorkHours > 0)
                ? Math.round((duration / totalDailyWorkHours) * 100)
                : null;
              const workStatus = getWorkTimeStatus(task);
              return (
                <tr
                  key={task.id}
                  className={`border-b border-gray-100 hover:bg-blue-50/40 transition-colors ${ti % 2 === 0 ? "bg-white" : "bg-[#f9fafb]"}`}
                >
                  <td className="px-3 py-2 border-l border-gray-100 whitespace-nowrap">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-gray-500 font-mono">{task.task_number || "—"}</span>
                        {task.task_category === "personal" ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-green-100 text-green-700">شخصية</span>
                        ) : (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-700">مسندة</span>
                        )}
                      </div>
                      <WorkTimeBadge status={workStatus} />
                    </div>
                  </td>
                  <td className="px-3 py-2 text-center border-l border-gray-100 whitespace-nowrap">
                    {(() => {
                      const ids = task.assignee_ids || [];
                      if (ids.length === 0) return <span className="text-gray-400">—</span>;
                      const first = getAssigneeDisplay(ids[0]);
                      return (
                        <div className="inline-flex items-center gap-1.5 justify-center">
                          <div className="w-6 h-6 rounded-full bg-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                            {first.image ? (
                              <img src={first.image} alt={first.name} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-[10px] font-bold text-gray-500">
                                {(first.name || "؟").charAt(0)}
                              </span>
                            )}
                          </div>
                          <span className="text-gray-700 font-medium">{first.name}</span>
                          {ids.length > 1 && (
                            <span className="text-[10px] text-gray-400 bg-gray-100 px-1 rounded-full">+{ids.length - 1}</span>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-3 py-2 text-gray-800 font-medium border-l border-gray-100 max-w-[220px] truncate" title={task.title}>
                    {task.title || "—"}
                  </td>
                  <td className="px-3 py-2 text-center text-gray-500 border-l border-gray-100 whitespace-nowrap">
                    {fmtTime(task.start_date)}
                  </td>
                  <td className="px-3 py-2 text-center text-gray-500 border-l border-gray-100 whitespace-nowrap">
                    {fmtTime(task.due_date)}
                  </td>
                  <td className="px-3 py-2 text-center text-gray-600 border-l border-gray-100 whitespace-nowrap">
                    {fmtHours(duration)}
                  </td>
                  <td className="px-3 py-2 text-center border-l border-gray-100">
                    {percentage !== null ? (
                      <span className={`font-semibold ${percentage > 50 ? "text-red-600" : percentage > 25 ? "text-amber-600" : "text-green-600"}`}>
                        {percentage}%
                      </span>
                    ) : "-"}
                  </td>
                  <td className="px-3 py-2 text-center border-l border-gray-100">
                    {(() => {
                      const now = new Date();
                      const isOverdue = task.due_date && new Date(task.due_date) < now && !(status?.is_final);
                      if (isOverdue) return (
                        <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 text-xs font-medium px-2 py-0.5 rounded-md">
                          متأخرة
                        </span>
                      );
                      return (
                        <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 text-xs font-medium px-2 py-0.5 rounded-md">
                          ✓ لا يوجد
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-3 py-2 text-center border-l border-gray-100">
                    {status ? (
                      <span
                        className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium"
                        style={{ backgroundColor: (status.color || "#6b7280") + "20", color: status.color || "#6b7280", border: `1px solid ${(status.color || "#6b7280")}40` }}
                      >
                        {status.name}
                      </span>
                    ) : "-"}
                  </td>
                  <td className="px-3 py-2 text-center sticky left-0 bg-inherit">
                    <button
                      onClick={() => onOpenTask(task.id)}
                      className="inline-flex items-center justify-center text-blue-500 hover:text-blue-700"
                      title="فتح المهمة"
                    >
                      <PanelLeftOpen className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="px-1">
        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-medium">
          {filteredTasks.length} مهمة
        </span>
      </div>
    </div>
  );
}