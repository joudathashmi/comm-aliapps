import React, { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  format,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  startOfMonth,
  endOfMonth,
  isSameDay,
  addDays,
  addWeeks,
  addMonths,
  isSameMonth,
  isToday,
} from "date-fns";
import { arSA } from "date-fns/locale";
import {
  Calendar as CalendarIcon,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Plus,
  RefreshCw,
  Clock,
  MapPin,
  Users as UsersIcon,
  AlertCircle,
  Video,
  Star,
  Pin,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useOutlookAccounts } from "@/hooks/useOutlookAccounts";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import OutlookEventSlidePanel from "./OutlookEventSlidePanel";
import AccountColorPicker, { getAccountColor } from "./AccountColorPicker";

const VIEW_MODES = [
  { key: "day", label: "يومي" },
  { key: "week", label: "أسبوعي" },
  { key: "month", label: "شهري" },
];

const WEEK_STARTS_ON = 6; // السبت

function formatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const ampm = h < 12 ? "ص" : "م";
  h = h % 12 || 12;
  return `${String(h).padStart(2, "0")}:${m} ${ampm}`;
}

function fmtSyncStamp(date) {
  const pad = (n) => String(n).padStart(2, "0");
  let h = date.getHours();
  const ampm = h < 12 ? "ص" : "م";
  h = h % 12 || 12;
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} - ${pad(h)}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${ampm}`;
}

function fmtSyncDate(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}`;
}

function fmtSyncTime(date) {
  const pad = (n) => String(n).padStart(2, "0");
  let h = date.getHours();
  const ampm = h < 12 ? "ص" : "م";
  h = h % 12 || 12;
  return `${pad(h)}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${ampm}`;
}

function EventCard({ event, color, showAccountBadge, onView }) {
  return (
    <div
      className="bg-white border border-gray-200 rounded-lg p-2 hover:shadow-md transition-all cursor-pointer"
      style={{ borderRightWidth: "3px", borderRightColor: color }}
      onClick={() => onView?.(event)}
    >
      <div className="flex items-start gap-2">
        <div className="shrink-0 mt-0.5">
          <Clock className="w-3.5 h-3.5" style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-xs font-semibold text-gray-800 truncate flex-1">{event.subject}</p>
            {showAccountBadge && event.account_email && (
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} title={event.account_email} />
            )}
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {event.is_all_day ? "طوال اليوم" : `${formatTime(event.start)} - ${formatTime(event.end)}`}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function OutlookCalendarColumn({ currentUser, isCollapsed, onToggleCollapse }) {
  const { toast } = useToast();
  const [viewMode, setViewMode] = useState(() => localStorage.getItem("outlook_calendar_default_view") || "week");
  const [defaultView, setDefaultView] = useState(() => localStorage.getItem("outlook_calendar_default_view") || "week");
  const [refDate, setRefDate] = useState(new Date());
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [viewEvent, setViewEvent] = useState(null);
  const [connected, setConnected] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState(() => localStorage.getItem("outlook_calendar_last_sync_at") || null);
  const [accountColors, setAccountColors] = useState({});
  const didInitialSync = React.useRef(false);
  const { accounts, loading: loadingAccounts, refresh: refreshAccounts } = useOutlookAccounts();
  const [selectedAccountId, setSelectedAccountId] = useState(null); // null = عرض الكل
  // افتراضياً: اعرض مهام/اجتماعات اليوم أسفل التقويم الشهري (كأن المستخدم نقر الجزء السفلي لخانة اليوم)
  const [previewDay, setPreviewDay] = useState(() => new Date()); // اليوم المعروض اجتماعاته أسفل التقويم الشهري

  const handleSetDefault = async (accountId) => {
    try {
      await base44.functions.invoke("outlookAccountsManage", { action: "set_default", account_id: accountId });
      refreshAccounts();
      toast({ title: "✓ تم تعيين الحساب الافتراضي" });
    } catch (e) {
      const rd = e?.response?.data || {};
      toast({ title: "تعذر التعيين", description: rd.error || rd.message || rd.detail || e?.message, variant: "destructive" });
    }
  };

  useEffect(() => {
    if (currentUser) {
      base44.auth.me()
        .then((u) => {
          if (u?.calendar_account_colors) setAccountColors(u.calendar_account_colors);
          if (u?.outlook_calendar_default_view) {
            setDefaultView(u.outlook_calendar_default_view);
            setViewMode(u.outlook_calendar_default_view);
            localStorage.setItem("outlook_calendar_default_view", u.outlook_calendar_default_view);
          }
        })
        .catch(() => {});
    }
  }, [currentUser?.id]);

  const handleSetDefaultView = async (view) => {
    setDefaultView(view);
    localStorage.setItem("outlook_calendar_default_view", view);
    try {
      await base44.auth.updateMe({ outlook_calendar_default_view: view });
      toast({ title: "✓ تم تعيين طريقة العرض الافتراضية" });
    } catch (e) {
      toast({ title: "تعذر الحفظ", variant: "destructive" });
    }
  };

  const handleSaveColor = async (email, color) => {
    const newColors = { ...accountColors, [email]: color };
    setAccountColors(newColors);
    try {
      await base44.auth.updateMe({ calendar_account_colors: newColors });
    } catch {}
  };

  const getEventColor = (email) => getAccountColor(email, accountColors);

  const { data: events = [], refetch } = useQuery({
    queryKey: ["outlook-events", currentUser?.id, accounts.map((a) => a.account_email).join(",")],
    queryFn: async () => {
      const list = await base44.entities.OutlookEvent.list("start", 200);
      const myEmails = new Set((accounts || []).map((a) => a.account_email).filter(Boolean));
      // عرض أحداث المستخدم الحالي فقط: حساباته المربوطة أو ما أُنشئ باسمه
      return (list || []).filter((e) =>
        (e.user_id && e.user_id === currentUser?.id) ||
        (e.account_email && myEmails.has(e.account_email)) ||
        (e.created_by_id && e.created_by_id === currentUser?.id)
      );
    },
    enabled: !!currentUser && !!accounts,
  });

  const handleSync = async () => {
    if (syncing) return;
    if (!accounts || accounts.length === 0) {
      setConnected(false);
      toast({ title: "لا توجد حسابات مربوطة", variant: "destructive" });
      return;
    }
    setSyncing(true);
    setConnected(true);
    try {
      if (selectedAccountId) {
        const res = await base44.functions.invoke("syncOutlookCalendar", { account_id: selectedAccountId, days_ahead: 60 });
        if (res?.data?.error) {
          if (res.data.not_connected || res.data.needs_reauth) setConnected(false);
          toast({ title: "تعذرت المزامنة", description: res.data.error, variant: "destructive" });
        } else {
          toast({ title: "✓ تمت مزامنة التقويم", description: res?.data?.message });
        }
      } else if (accounts.length === 0) {
        toast({ title: "لا توجد حسابات مربوطة", variant: "destructive" });
      } else {
        let ok = 0, fail = 0;
        for (const acc of accounts) {
          try {
            const res = await base44.functions.invoke("syncOutlookCalendar", { account_id: acc.id, days_ahead: 60 });
            if (res?.data?.error) fail++;
            else ok++;
          } catch { fail++; }
        }
        toast({
          title: fail > 0 ? "تمت المزامنة جزئياً" : "✓ تمت مزامنة جميع الحسابات",
          description: `نجاح: ${ok}${fail > 0 ? `، فشل: ${fail}` : ""}`,
          variant: fail > 0 ? "destructive" : "default",
        });
      }
      const now = new Date().toISOString();
      setLastSyncAt(now);
      localStorage.setItem("outlook_calendar_last_sync_at", now);
      refetch();
    } catch (e) {
      const rd = e?.response?.data || {};
      const msg = rd.error || rd.message || rd.detail || e?.message || "فشل الاتصال بـ Outlook";
      if (rd.not_connected || rd.needs_reauth || e?.response?.status === 401) setConnected(false);
      toast({ title: "تعذرت المزامنة", description: msg, variant: "destructive" });
    } finally {
      setSyncing(false);
    }
  };

  // مزامنة جميع الحسابات تلقائياً عند أول تحميل للصفحة (مثل البريد)
  useEffect(() => {
    if (currentUser && !loadingAccounts && accounts.length > 0 && !didInitialSync.current) {
      didInitialSync.current = true;
      setSyncing(true);
      (async () => {
        for (const acc of accounts) {
          try {
            await base44.functions.invoke("syncOutlookCalendar", { account_id: acc.id, days_ahead: 60 });
          } catch {}
        }
        setSyncing(false);
        const now = new Date().toISOString();
        setLastSyncAt(now);
        localStorage.setItem("outlook_calendar_last_sync_at", now);
        refetch();
      })();
    }
    // eslint-disable-next-line
  }, [currentUser?.id, loadingAccounts, accounts.length]);

  // إذا لا توجد حسابات مربوطة، اعتبر التقويم غير متصل (لإخفاء توقيت المزامنة وإظهار banner الربط)
  React.useEffect(() => {
    if (!loadingAccounts && accounts.length === 0) setConnected(false);
  }, [loadingAccounts, accounts.length]);

  const accountFilteredEvents = useMemo(() => {
    if (!selectedAccountId) return events;
    const acc = accounts.find((a) => a.id === selectedAccountId);
    if (!acc) return events;
    return events.filter((e) => e.account_email === acc.account_email);
  }, [events, selectedAccountId, accounts]);

  const periodEvents = useMemo(() => {
    if (viewMode === "day") {
      return accountFilteredEvents.filter((e) => isSameDay(new Date(e.start), refDate));
    }
    if (viewMode === "week") {
      const start = startOfWeek(refDate, { weekStartsOn: WEEK_STARTS_ON });
      const end = endOfWeek(refDate, { weekStartsOn: WEEK_STARTS_ON });
      return accountFilteredEvents.filter((e) => {
        const d = new Date(e.start);
        return d >= start && d <= end;
      });
    }
    const start = startOfMonth(refDate);
    const end = endOfMonth(refDate);
    return accountFilteredEvents.filter((e) => {
      const d = new Date(e.start);
      return d >= start && d <= end;
    });
  }, [accountFilteredEvents, viewMode, refDate]);

  const headerLabel = useMemo(() => {
    if (viewMode === "day") return format(refDate, "yyyy/MM/dd");
    if (viewMode === "week") {
      const s = startOfWeek(refDate, { weekStartsOn: WEEK_STARTS_ON });
      const e = endOfWeek(refDate, { weekStartsOn: WEEK_STARTS_ON });
      return `${format(s, "yyyy/MM/dd")} - ${format(e, "yyyy/MM/dd")}`;
    }
    return format(refDate, "yyyy/MM");
  }, [viewMode, refDate]);

  const navigate = (dir) => {
    if (dir === "prev") {
      if (viewMode === "day") setRefDate((d) => addDays(d, -1));
      else if (viewMode === "week") setRefDate((d) => addWeeks(d, -1));
      else setRefDate((d) => addMonths(d, -1));
    } else if (dir === "next") {
      if (viewMode === "day") setRefDate((d) => addDays(d, 1));
      else if (viewMode === "week") setRefDate((d) => addWeeks(d, 1));
      else setRefDate((d) => addMonths(d, 1));
    } else {
      const today = new Date();
      setRefDate(today);
      setPreviewDay(today); // في العرض الشهري: يحدد خانة اليوم ويُظهر مهامه أسفل التقويم
    }
  };

  if (isCollapsed) {
    return (
      <div
        className="bg-indigo-50 rounded-lg p-2 shrink-0 flex flex-col items-center gap-2 cursor-pointer hover:opacity-75 transition-opacity min-w-[50px] w-[50px] max-w-[50px]"
        style={{ minHeight: "calc(100vh - 200px)" }}
        onClick={onToggleCollapse}
        title="فتح عمود التقويم"
      >
        <CalendarIcon className="w-4 h-4 text-indigo-600" />
        <div className="text-xs font-semibold text-indigo-600" style={{ writingMode: "vertical-rl", textOrientation: "mixed", transform: "rotate(180deg)", letterSpacing: "0.05em", maxHeight: "200px", overflow: "hidden" }}>
          التقويم
        </div>
        {events.length > 0 && (
          <span className="text-[10px] font-bold text-indigo-600 bg-indigo-100 rounded-full px-1 py-0.5 min-w-[18px] text-center">{events.length}</span>
        )}
        <ChevronLeft className="w-4 h-4 text-indigo-400" />
      </div>
    );
  }

  return (
    <div
      className="bg-indigo-50/60 rounded-lg p-3 md:p-4 shrink-0 flex flex-col border-2 border-indigo-200 min-w-[100vw] md:min-w-[420px] w-[100vw] md:w-[420px] max-w-[100vw] md:max-w-[420px]"
      style={{ minHeight: "calc(100vh - 200px)" }}
    >
      <div className="mb-3">
        <div className="flex items-center gap-2 pb-2 border-b-2 border-indigo-300">
          <CalendarIcon className="w-4 h-4 text-indigo-600 shrink-0" />
          <div className="flex flex-col leading-tight flex-1 min-w-0">
            <h3 className="font-semibold text-indigo-700">تقويم Outlook</h3>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="text-[11px] text-indigo-500 truncate flex items-center gap-1 hover:text-indigo-700 transition-colors text-right max-w-full">
                  <span className="truncate">
                    {loadingAccounts
                      ? "جاري التحميل..."
                      : selectedAccountId
                        ? (accounts.find((a) => a.id === selectedAccountId)?.account_email || "عرض الكل")
                        : `عرض الكل (${accounts.length})`}
                  </span>
                  <ChevronDown className="w-3 h-3 shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-[220px]">
                <DropdownMenuItem onClick={() => setSelectedAccountId(null)} className="gap-2 justify-between">
                  <span>عرض الكل</span>
                  <span className="text-[10px] text-gray-400">{accounts.length} حساب</span>
                </DropdownMenuItem>
                {accounts.length > 0 && <DropdownMenuSeparator />}
                {accounts.map((acc) => {
                  const c = getAccountColor(acc.account_email, accountColors);
                  return (
                    <DropdownMenuItem key={acc.id} onClick={() => setSelectedAccountId(acc.id)} className="gap-2 justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0 border border-gray-200" style={{ backgroundColor: c }} />
                        <span className="truncate">{acc.account_email}</span>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleSetDefault(acc.id); }}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="shrink-0 p-0.5 rounded hover:bg-amber-50 transition-colors"
                        title={acc.is_default_send ? "الحساب الافتراضي" : "تعيين كافتراضي"}
                      >
                        <Star className={`w-3.5 h-3.5 ${acc.is_default_send ? "text-amber-500 fill-amber-400" : "text-gray-300 hover:text-amber-400"}`} />
                      </button>
                    </DropdownMenuItem>
                  );
                })}
                {accounts.length === 0 && !loadingAccounts && (
                  <DropdownMenuItem disabled className="text-gray-400 text-xs text-center justify-center">لا توجد حسابات مربوطة</DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <AccountColorPicker accounts={accounts} accountColors={accountColors} onSaveColor={handleSaveColor} />
          <button
            onClick={onToggleCollapse}
            className="p-1 rounded text-indigo-400 hover:bg-indigo-100 shrink-0"
            title="طي عمود التقويم"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 mt-2 bg-white rounded-lg p-1 border border-indigo-100">
          <button
            onClick={() => navigate("today")}
            className="shrink-0 text-xs font-medium py-1.5 px-2.5 rounded-md text-indigo-600 hover:bg-indigo-50 border border-indigo-200"
            title="اليوم"
          >
            اليوم
          </button>
          {VIEW_MODES.map((v) => (
            <div key={v.key} className="flex-1 relative group">
              <button
                onClick={() => setViewMode(v.key)}
                className={`w-full text-xs font-medium py-1.5 px-2 rounded-md transition-all ${
                  viewMode === v.key
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-indigo-600 hover:bg-indigo-50"
                }`}
              >
                {v.label}
              </button>
              <button
                onClick={() => handleSetDefaultView(v.key)}
                className={`absolute top-0.5 left-0.5 p-0.5 rounded transition-all ${
                  defaultView === v.key
                    ? "text-amber-500 opacity-100"
                    : "text-gray-300 opacity-0 group-hover:opacity-100 hover:text-amber-400"
                }`}
                title={defaultView === v.key ? "طريقة العرض الافتراضية" : "تعيين كافتراضية"}
              >
                <Pin className={`w-3 h-3 ${defaultView === v.key ? "fill-amber-400" : ""}`} />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-2 flex items-stretch border border-indigo-200 rounded-md overflow-hidden bg-white">
          <button
            onClick={() => navigate("prev")}
            className="flex items-center justify-center px-2 hover:bg-indigo-50 text-indigo-600"
            title="السابق"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="w-px bg-indigo-200" />
          <span className="text-[11px] font-semibold text-indigo-700 flex-1 min-w-0 flex items-center justify-center px-2 py-1.5 text-center leading-tight whitespace-nowrap overflow-hidden">
            {headerLabel}
          </span>
          <div className="w-px bg-indigo-200" />
          <button
            onClick={() => navigate("next")}
            className="flex items-center justify-center px-2 hover:bg-indigo-50 text-indigo-600"
            title="التالي"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="w-px bg-indigo-200" />
          <button
            onClick={handleSync}
            disabled={syncing}
            className="flex items-center justify-center gap-1.5 px-2.5 hover:bg-indigo-50 text-indigo-600 disabled:opacity-50 whitespace-nowrap"
            title={selectedAccountId ? "مزامنة هذا الحساب" : "مزامنة جميع الحسابات"}
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${syncing ? "animate-spin" : ""}`} />
            <span className="flex flex-col leading-tight text-[10px]">
              {syncing ? (
                <span className="text-indigo-600">جاري المزامنة...</span>
              ) : (connected && accounts.length > 0 && lastSyncAt) ? (
                <>
                  <span className="text-gray-500">آخر مزامنة</span>
                  <span className="flex items-center gap-1">
                    <span className="text-indigo-600" dir="ltr">{fmtSyncDate(new Date(lastSyncAt))}</span>
                    <span className="text-indigo-400">-</span>
                    <span className="text-indigo-600" dir="ltr">{fmtSyncTime(new Date(lastSyncAt))}</span>
                  </span>
                </>
              ) : (
                <span className="text-indigo-600">مزامنة</span>
              )}
            </span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-3">
        {connected && (
        <Button
          size="sm"
          onClick={() => setShowCreateDialog(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white h-9 text-xs flex-1"
        >
          <Plus className="w-4 h-4 ml-1" />
          اجتماع جديد
        </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto space-y-2">
        {!connected && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-center">
            <AlertCircle className="w-5 h-5 text-amber-500 mx-auto mb-1" />
            <p className="text-xs text-amber-700 font-medium mb-1">لم يتم ربط التقويم</p>
            <p className="text-[11px] text-amber-600">يرجى ربط حساب Outlook مع صلاحية التقويم من الإعدادات</p>
          </div>
        )}

        {connected && periodEvents.length === 0 && viewMode !== "month" && (
          <div className="text-center text-indigo-400 text-xs py-10">
            <CalendarIcon className="w-8 h-8 mx-auto mb-2 opacity-40" />
            لا توجد اجتماعات في هذه الفترة
          </div>
        )}

        {connected && viewMode === "month" && (
          <>
            <MonthGrid
              refDate={refDate}
              events={accountFilteredEvents}
              getColor={getEventColor}
              previewDay={previewDay}
              onGoToDay={(d) => { setRefDate(d); setViewMode("day"); setPreviewDay(null); }}
              onPreviewDay={(d) => setPreviewDay((prev) => (prev && isSameDay(prev, d) ? null : d))}
            />
            {previewDay && (
              <div className="mt-2 border border-indigo-100 rounded-lg bg-white overflow-hidden">
                <div className="px-2 py-1.5 bg-indigo-50 border-b border-indigo-100 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-indigo-700" dir="rtl">
                    {AR_DAY_NAMES[previewDay.getDay()]} <span dir="ltr">{format(previewDay, "yyyy/MM/dd")}</span>
                  </span>
                  <button onClick={() => setPreviewDay(null)} className="text-indigo-400 hover:text-indigo-600 text-xs">✕</button>
                </div>
                <div className="p-1.5 space-y-1.5">
                  {accountFilteredEvents.filter((e) => isSameDay(new Date(e.start), previewDay)).length === 0 ? (
                    <p className="text-[11px] text-gray-400 text-center py-3">لا توجد اجتماعات في هذا اليوم</p>
                  ) : (
                    accountFilteredEvents
                      .filter((e) => isSameDay(new Date(e.start), previewDay))
                      .slice().sort((a, b) => new Date(a.start) - new Date(b.start))
                      .map((ev) => (
                        <EventCard key={ev.id} event={ev} color={getEventColor(ev.account_email)} showAccountBadge={!selectedAccountId} onView={(ev) => setViewEvent(ev)} />
                      ))
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {connected && viewMode === "week" && (
          <WeekView refDate={refDate} events={periodEvents} getColor={getEventColor} onView={(ev) => setViewEvent(ev)} />
        )}

        {connected && viewMode === "day" && (
          <div className="space-y-2">
            {periodEvents
              .slice().sort((a, b) => new Date(a.start) - new Date(b.start))
              .map((ev) => (
                <EventCard key={ev.id} event={ev} color={getEventColor(ev.account_email)} showAccountBadge={!selectedAccountId} onView={(ev) => setViewEvent(ev)} />
              ))}
          </div>
        )}
      </div>

      <OutlookEventSlidePanel
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        currentUser={currentUser}
        defaultDate={viewMode === "day" ? refDate : new Date()}
        accountId={selectedAccountId}
        mode="create"
        onCreated={() => handleSync()}
      />

      <OutlookEventSlidePanel
        open={!!viewEvent}
        onOpenChange={(o) => { if (!o) setViewEvent(null); }}
        currentUser={currentUser}
        event={viewEvent}
        accountId={viewEvent ? (accounts.find((a) => a.account_email === viewEvent.account_email)?.id) : undefined}
        mode="view"
        onDeleted={() => { setViewEvent(null); handleSync(); }}
      />
    </div>
  );
}

const AR_DAY_NAMES = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

const WEEKDAY_COLORS = {
  0: "#ec4899", // الأحد (pink)
  1: "#6366f1", // الاثنين (indigo)
  2: "#f59e0b", // الثلاثاء (amber)
  3: "#ef4444", // الأربعاء (red)
  4: "#14b8a6", // الخميس (teal)
  5: "#0ea5e9", // الجمعة (sky)
  6: "#8b5cf6", // السبت (violet)
};

function WeekView({ refDate, events, getColor, onView }) {
  const days = eachDayOfInterval({
    start: startOfWeek(refDate, { weekStartsOn: WEEK_STARTS_ON }),
    end: endOfWeek(refDate, { weekStartsOn: WEEK_STARTS_ON }),
  });
  // افتراضياً: جميع الأيام مطوية عدا اليوم
  const [collapsed, setCollapsed] = useState(() => {
    const ids = days.map((d) => d.toDateString());
    const t = new Date().toDateString();
    return ids.filter((id) => id !== t);
  });
  const toggle = (id) => setCollapsed((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  return (
    <div className="space-y-2.5">
      {days.map((day) => {
        const dayEvents = events.filter((e) => isSameDay(new Date(e.start), day));
        const today = isToday(day);
        const accent = today ? "#4f46e5" : "#94a3b8";
        const id = day.toDateString();
        const isCollapsed = collapsed.includes(id);
        return (
          <div
            key={day.toISOString()}
            className="rounded-lg overflow-hidden bg-white shadow-sm"
            style={{ borderRightWidth: "4px", borderRightColor: accent, borderTop: "1px solid #eef2ff", borderBottom: "1px solid #eef2ff", borderLeft: "1px solid #eef2ff" }}
          >
            <button
              type="button"
              onClick={() => toggle(id)}
              className="w-full px-2 py-1.5 flex items-center justify-between border-b cursor-pointer"
              style={{ backgroundColor: today ? "#e0e7ff" : "#f8fafc", borderColor: today ? "#c7d2fe" : "#e2e8f0" }}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accent }} />
                <span className={`text-xs font-semibold ${today ? "text-indigo-700" : "text-gray-700"}`}>
                  {format(day, "EEEE", { locale: arSA })}
                </span>
                {today && (
                  <span className="text-[9px] bg-indigo-600 text-white px-1 rounded shrink-0">اليوم</span>
                )}
                {dayEvents.length > 0 && (
                  <span className="text-[9px] text-gray-400 shrink-0">({dayEvents.length})</span>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className={`text-[11px] ${today ? "text-indigo-700 font-bold" : "text-gray-500"}`}>
                  {format(day, "yyyy/MM/dd")}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${isCollapsed ? "" : "rotate-180"}`} />
              </div>
            </button>
            {!isCollapsed && (
              <div className="p-1.5 space-y-1.5 min-h-[44px]">
                {dayEvents.length === 0 ? (
                  <p className="text-[10px] text-gray-300 text-center py-1">—</p>
                ) : (
                  dayEvents.slice().sort((a, b) => new Date(a.start) - new Date(b.start)).map((ev) => (
                    <div key={ev.id} className="bg-gray-50 rounded px-1.5 py-1 cursor-pointer hover:bg-gray-100 transition-colors" style={{ borderRightWidth: "2px", borderRightColor: getColor(ev.account_email) }} onClick={() => onView?.(ev)}>
                      <p className="text-[11px] font-medium text-gray-700 truncate">{ev.subject}</p>
                      <p className="text-[10px] text-gray-400">{ev.is_all_day ? "طوال اليوم" : `${formatTime(ev.start)} - ${formatTime(ev.end)}`}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function MonthGrid({ refDate, events, onGoToDay, onPreviewDay, getColor, previewDay }) {
  const monthStart = startOfMonth(refDate);
  const monthEnd = endOfMonth(refDate);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: WEEK_STARTS_ON });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: WEEK_STARTS_ON });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
  const dayNames = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];

  return (
    <div className="border border-indigo-100 rounded-lg overflow-hidden bg-white">
      <div className="grid grid-cols-7 bg-indigo-50 border-b border-indigo-100">
        {dayNames.map((d) => (
          <div key={d} className="text-center text-[10px] font-semibold text-indigo-600 py-1.5 border-l border-indigo-100 last:border-l-0">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const dayEvents = events.filter((e) => isSameDay(new Date(e.start), day));
          const inMonth = isSameMonth(day, refDate);
          const today = isToday(day);
          const isPreview = previewDay && isSameDay(previewDay, day);
          return (
            <div
              key={day.toISOString()}
              className={`min-h-[52px] border-l border-b border-indigo-100 flex flex-col ${!inMonth ? "opacity-40" : ""} ${isPreview ? "ring-2 ring-inset ring-indigo-400" : ""}`}
            >
              {/* الجزء العلوي: الانتقال لعرض اليوم */}
              <button
                onClick={() => onGoToDay(day)}
                className="flex-1 flex items-center justify-center pt-1 hover:bg-indigo-50 transition-colors cursor-pointer"
                title="فتح عرض اليوم"
              >
                <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] ${
                  today ? "bg-indigo-600 text-white font-bold" : inMonth ? "text-gray-700 hover:text-indigo-700" : "text-gray-400"
                }`}>
                  {format(day, "d")}
                </span>
              </button>
              {/* الجزء السفلي: معاينة اجتماعات اليوم أسفل التقويم */}
              <button
                onClick={() => onPreviewDay(day)}
                className="flex-1 flex items-center justify-center pb-1 hover:bg-indigo-50 transition-colors cursor-pointer min-h-[20px]"
                title="معاينة اجتماعات اليوم"
              >
                {dayEvents.length > 0 ? (
                  <div className="flex justify-center gap-0.5">
                    {dayEvents.slice(0, 3).map((ev, i) => (
                      <span key={i} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getColor(ev.account_email) }} />
                    ))}
                    {dayEvents.length > 3 && <span className="text-[9px] text-indigo-500">+</span>}
                  </div>
                ) : (
                  <span className="text-[9px] text-gray-200">·</span>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}