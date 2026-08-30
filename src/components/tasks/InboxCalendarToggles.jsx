import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Mail, CalendarDays, Pin, PinOff } from "lucide-react";
import { base44 } from "@/api/base44Client";

/**
 * زرّا تبديل لإظهار/إخفاء عمود الوارد ولوحة التقويم داخل صفحة المهام.
 * النمط مطابق لأزرار "مسندة لي / شخصية" (segmented).
 *  - النقر على جسم الزر: يبدّل الإظهار/الإخفاء للجلسة الحالية (URL param).
 *  - النقر على أيقونة الدبوس 📌: يثبّت التفضيل على حساب المستخدم (updateMe)
 *    فيصبح اللواء يظهر افتراضياً عند كل فتح. تثبيت = "افتراضي دائم".
 *  - الحالة الافتراضية عند فتح الصفحة (بدون بارامتر صريح) = التفضيل المثبّت.
 *
 * الحقول على المستخدم: inbox_pinned (افتراضياً true)، calendar_pinned (افتراضياً false).
 */
export default function InboxCalendarToggles() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialized = React.useRef(false);

  const [pinned, setPinned] = React.useState({ inbox: true, calendar: false });

  // جلب تفضيلات المستخدم ومزامنتها مع الـ URL عند أول تحميل
  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const user = await base44.auth.me();
        if (!mounted) return;
        const inboxPinned = user?.inbox_pinned !== false; // افتراضي true
        const calendarPinned = user?.calendar_pinned === true; // افتراضي false
        setPinned({ inbox: inboxPinned, calendar: calendarPinned });

        // إذا لم يوجد بارامتر صريح، اضبط الحالة حسب التثبيت
        if (initialized.current) return;
        initialized.current = true;
        // اقرأ الـ URL الحيّ للحفاظ على بارامترات أخرى (مثل myTasksFilter) قد ضبطها مكوّن آخر
        const params = new URLSearchParams(window.location.search);
        let changed = false;
        if (params.get("showInbox") === null) {
          params.set("showInbox", inboxPinned ? "true" : "false");
          changed = true;
        }
        if (params.get("showCalendar") === null) {
          params.set("showCalendar", calendarPinned ? "true" : "false");
          changed = true;
        }
        if (changed) {
          navigate(`${window.location.pathname}?${params.toString()}`, { replace: true });
        }
      } catch (e) {
        // تجاهل - المستخدم قد لا يكون مسجلاً
      }
    })();
    return () => { mounted = false; };
  }, []);

  const params = new URLSearchParams(location.search);
  const inboxActive = params.get("showInbox") !== "false";
  const calendarActive = params.get("showCalendar") === "true";

  const setUrlParam = (key, value) => {
    const p = new URLSearchParams(location.search);
    if (value) p.set(key, "true"); else p.set(key, "false");
    navigate(`${location.pathname}?${p.toString()}`);
  };

  const toggleVisibility = (key, currentActive) => {
    setUrlParam(key === "inbox" ? "showInbox" : "showCalendar", !currentActive);
  };

  const togglePin = async (key) => {
    const newValue = !pinned[key];
    setPinned((prev) => ({ ...prev, [key]: newValue }));
    // اضبط الرؤية لتطابق التثبيت الجديد فوراً
    setUrlParam(key === "inbox" ? "showInbox" : "showCalendar", newValue);
    try {
      await base44.auth.updateMe({
        [key === "inbox" ? "inbox_pinned" : "calendar_pinned"]: newValue,
      });
    } catch (e) {
      // تجاهل خطأ الحفظ
    }
  };

  const renderButton = ({ key, label, Icon, active, pinOn }) => (
    <button
      onClick={() => toggleVisibility(key, active)}
      title={active ? `إخفاء ${label}` : `إظهار ${label}`}
      className={`inline-flex items-center justify-center gap-1.5 px-4 h-9 text-sm font-medium leading-none transition-colors ${
        key === "inbox" ? "border-l" : ""
      } ${active ? "primary-bg text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span className="leading-none">{label}</span>
      <span
        role="button"
        tabIndex={0}
        onClick={(e) => { e.stopPropagation(); togglePin(key); }}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); togglePin(key); } }}
        title={pinOn ? `إلغاء تثبيت ${label}` : `تثبيت ${label} افتراضياً`}
        className={`inline-flex items-center justify-center w-5 h-5 rounded shrink-0 transition-colors ${
          pinOn
            ? (active ? "text-white" : "text-amber-500")
            : (active ? "text-white/60 hover:text-white" : "text-gray-400 hover:text-gray-600")
        }`}
      >
        {pinOn ? <Pin className="w-3.5 h-3.5 fill-current" /> : <PinOff className="w-3.5 h-3.5" />}
      </span>
    </button>
  );

  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex bg-white rounded-full shadow-lg border border-gray-200 overflow-hidden opacity-50 hover:opacity-100 transition-opacity duration-200"
      dir="rtl"
    >
      {renderButton({ key: "inbox", label: "الوارد", Icon: Mail, active: inboxActive, pinOn: pinned.inbox })}
      {renderButton({ key: "calendar", label: "التقويم", Icon: CalendarDays, active: calendarActive, pinOn: pinned.calendar })}
    </div>
  );
}