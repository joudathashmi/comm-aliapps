import React, { useState, useEffect } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { useOutlookAccounts } from "@/hooks/useOutlookAccounts";
import { getAccountColor } from "./AccountColorPicker";
import QuickTimeButtons from "./QuickTimeButtons";
import AttendeesTagInput from "./AttendeesTagInput";

const DURATION_OPTIONS = [
  { mins: 5, label: "5 دقائق" },
  { mins: 10, label: "10 دقائق" },
  { mins: 15, label: "15 دقيقة" },
  { mins: 30, label: "30 دقيقة" },
  { mins: 60, label: "ساعة" },
  { mins: 120, label: "ساعتان" },
  { mins: 240, label: "4 ساعات" },
];

function DurationPicker({ disabled, onPick, selectedLabel }) {
  const [open, setOpen] = useState(false);
  const apply = (mins) => { onPick(mins); setOpen(false); };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className="h-9 px-2.5 rounded-md border border-amber-300 bg-amber-50 text-amber-700 text-xs font-medium hover:bg-amber-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 shrink-0 whitespace-nowrap"
          title="مدة الاجتماع"
        >
          <Timer className="w-3.5 h-3.5" />
          {selectedLabel ? `المدة: ${selectedLabel}` : "المدة"}
        </button>
      </PopoverTrigger>
      <PopoverContent align="center" className="w-auto p-1" side="top">
        <div className="flex flex-col">
          {DURATION_OPTIONS.map((opt) => (
            <button
              key={opt.mins}
              type="button"
              onClick={() => apply(opt.mins)}
              className="flex items-center justify-between gap-3 px-3 py-1.5 text-sm rounded hover:bg-amber-50 text-right"
            >
              <span>{opt.label}</span>
              {selectedLabel === opt.label && <Check className="w-3.5 h-3.5 text-amber-600" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function computeQuickDate(val, baseDate) {
  const base = baseDate ? new Date(baseDate) : new Date();
  let newDate;
  switch (val) {
    case "now":
      newDate = new Date();
      break;
    case "1min":
      newDate = new Date(base.getTime() + 60000);
      break;
    case "15min":
      newDate = new Date(base.getTime() + 900000);
      break;
    case "30min":
      newDate = new Date(base.getTime() + 1800000);
      break;
    case "1hour":
      newDate = new Date(base.getTime() + 3600000);
      break;
    case "next-hour-start": {
      const nh = new Date(base);
      nh.setHours(nh.getHours() + 1, 0, 0, 0);
      newDate = nh;
      break;
    }
    case "2hours":
      newDate = new Date(base.getTime() + 7200000);
      break;
    case "tomorrow":
      newDate = new Date(base.getTime() + 86400000);
      break;
    case "after-tomorrow":
      newDate = new Date(base.getTime() + 172800000);
      break;
    case "week":
      newDate = new Date(base.getTime() + 604800000);
      break;
    case "month": {
      const m = new Date(base);
      m.setMonth(m.getMonth() + 1);
      newDate = m;
      break;
    }
    default:
      newDate = base;
  }
  return newDate;
}
import {
  Clock,
  MapPin,
  Users as UsersIcon,
  Video,
  ExternalLink,
  Save,
  CalendarDays,
  Copy,
  Check,
  Trash2,
  Timer,
} from "lucide-react";

function toLocalInput(d) {
  if (!d) return "";
  const dt = new Date(d);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}
function toIso(value) {
  if (!value) return null;
  return new Date(value).toISOString();
}
const AR_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
function fmtDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  const h12 = d.getHours() % 12 || 12;
  const ampm = d.getHours() < 12 ? "ص" : "م";
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} - ${pad(h12)}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${ampm}`;
}

export default function OutlookEventSlidePanel({ open, onOpenChange, currentUser, defaultDate, accountId, onCreated, onDeleted, mode = "create", event }) {
  const { toast } = useToast();
  const { accounts, loading: loadingAccounts } = useOutlookAccounts();
  const [deleting, setDeleting] = useState(false);
  const [subject, setSubject] = useState("");
  const [location, setLocation] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [isAllDay, setIsAllDay] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [attendees, setAttendees] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [defaultStartTimeOption, setDefaultStartTimeOption] = useState(null);
  const [defaultEndTimeOption, setDefaultEndTimeOption] = useState(null);
  const [durationLabel, setDurationLabel] = useState("");

  const readOnly = mode === "view";

  useEffect(() => {
    if (!open || readOnly) return;
    base44.auth.me().then((u) => {
      if (u?.quick_time_defaults) {
        setDefaultStartTimeOption(u.quick_time_defaults.start_time || null);
        setDefaultEndTimeOption(u.quick_time_defaults.due_time || null);
      }
    }).catch(() => {});
  }, [open, readOnly]);

  const saveDefaultTimeOption = async (type, value) => {
    try {
      const user = await base44.auth.me();
      const currentDefaults = user.quick_time_defaults || { start_time: null, due_time: null };
      const newDefaults = {
        ...currentDefaults,
        [type === "start" ? "start_time" : "due_time"]: value,
      };
      await base44.auth.updateMe({ quick_time_defaults: newDefaults });
    } catch (e) {}
  };

  useEffect(() => {
    if (!open) return;
    if (mode === "view" && event) {
      setSubject(event.subject || "");
      setLocation(event.location || "");
      setBodyText(event.body_preview || "");
      setIsAllDay(!!event.is_all_day);
      setStart(event.start ? toLocalInput(event.start) : "");
      setEnd(event.end ? toLocalInput(event.end) : "");
      setAttendees((event.attendees || []).map((a) => a.email).filter(Boolean));
      setSelectedAccount("");
    } else {
      const base = defaultDate || new Date();
      const s = new Date(base);
      s.setHours(9, 0, 0, 0);
      const e = new Date(base);
      e.setHours(10, 0, 0, 0);
      setStart(toLocalInput(s));
      setEnd(toLocalInput(e));
      setSubject("");
      setLocation("");
      setBodyText("");
      setAttendees([]);
      setIsAllDay(false);
      if (accountId) setSelectedAccount(accountId);
      else {
        const def = accounts.find((a) => a.is_default_send) || accounts[0];
        setSelectedAccount(def?.id || "");
      }
    }
  }, [open, mode, event, defaultDate, accountId, accounts]);

  const handleDelete = async () => {
    if (!event?.id) return;
    const ok = window.confirm("هل تريد حذف هذا الاجتماع؟ سيتم حذفه من Outlook ومن النظام.");
    if (!ok) return;
    setDeleting(true);
    try {
      const res = await base44.functions.invoke("deleteOutlookEvent", {
        event_id: event.id,
        account_id: accountId || undefined,
      });
      if (res?.data?.error) {
        toast({ title: "تعذر حذف الاجتماع", description: res.data.error, variant: "destructive" });
        setDeleting(false);
        return;
      }
      toast({ title: "✓ تم حذف الاجتماع" });
      onOpenChange(false);
      onDeleted?.();
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || "فشل حذف الاجتماع";
      toast({ title: "تعذر حذف الاجتماع", description: msg, variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !start || !end) {
      toast({ title: "يرجى تعبئة العنوان والوقت", variant: "destructive" });
      return;
    }
    if (!isAllDay && new Date(end) <= new Date(start)) {
      toast({ title: "وقت النهاية يجب أن يكون بعد وقت البداية", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const attendeeList = (Array.isArray(attendees) ? attendees : [])
        .map((a) => a.trim())
        .filter((a) => a && /\S+@\S+\.\S+/.test(a))
        .map((a) => ({ email: a, name: a }));

      const res = await base44.functions.invoke("createOutlookEvent", {
        subject: subject.trim(),
        start: toIso(start),
        end: toIso(end),
        is_all_day: isAllDay,
        location: location.trim(),
        body_text: bodyText.trim(),
        attendees: attendeeList,
        account_id: selectedAccount || undefined,
      });
      if (res?.data?.error) {
        toast({ title: "تعذر إنشاء الاجتماع", description: res.data.error, variant: "destructive" });
        setSubmitting(false);
        return;
      }
      toast({ title: "✓ تم إنشاء الاجتماع في Outlook" });
      onOpenChange(false);
      onCreated?.();
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || "فشل إنشاء الاجتماع";
      toast({ title: "تعذر إنشاء الاجتماع", description: msg, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const selectedAccountObj = accounts.find((a) => a.id === selectedAccount);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="sm:max-w-xl w-full sm:w-[560px] p-0 flex flex-col" dir="rtl">
        {/* ترويسة اللوحة */}
        <SheetHeader className="px-5 pt-5 pb-3 border-b">
          <div className="flex items-center justify-between">
            <SheetTitle className="text-right">
              {readOnly ? "تفاصيل الاجتماع" : "اجتماع جديد"}
            </SheetTitle>
            {readOnly && (
              <div className="flex items-center gap-2">
                {event?.web_link && (
                  <Button asChild variant="outline" size="sm" className="h-8">
                    <a href={event.web_link} target="_blank" rel="noreferrer">
                      <ExternalLink className="w-3.5 h-3.5 ml-1" />
                      فتح في Outlook
                    </a>
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  <Trash2 className="w-3.5 h-3.5 ml-1" />
                  {deleting ? "جاري الحذف..." : "حذف الاجتماع"}
                </Button>
              </div>
            )}
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto">
          {readOnly ? (
            <ViewBody event={event} account={selectedAccountObj} />
          ) : (
            <form id="outlook-event-form" onSubmit={handleSubmit} className="p-5 space-y-4">
              {/* حساب البريد */}
              <div>
                <Label className="mb-1.5 block text-sm font-medium">حساب البريد *</Label>
                <Select value={selectedAccount} onValueChange={setSelectedAccount} disabled={loadingAccounts || accounts.length === 0}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={loadingAccounts ? "جاري التحميل..." : accounts.length === 0 ? "لا توجد حسابات مربوطة" : "اختر الحساب"} />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((acc) => {
                      const c = getAccountColor(acc.account_email, {});
                      return (
                        <SelectItem key={acc.id} value={acc.id}>
                          <div className="flex items-center gap-2 w-full">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0 border border-gray-200" style={{ backgroundColor: c }} />
                            <span className="truncate">{acc.account_email}</span>
                            {acc.is_default_send && <span className="text-[9px] bg-amber-100 text-amber-700 px-1 rounded shrink-0 mr-auto">افتراضي</span>}
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              {/* العنوان */}
              <div>
                <Label className="mb-1.5 block text-sm font-medium">عنوان الاجتماع *</Label>
                <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="مثال: اجتماع المتابعة الأسبوعي" />
              </div>

              {/* الموقع */}
              <div>
                <Label className="mb-1.5 block text-sm font-medium">
                  <MapPin className="inline w-3.5 h-3.5 ml-1 text-gray-400" />
                  الموقع
                </Label>
                <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="إضافة غرفة أو موقع" />
              </div>

              {/* طوال اليوم */}
              <div className="flex items-center justify-between gap-3 bg-gray-50 rounded-lg px-3 py-2.5">
                <Label className="text-sm flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-gray-400" />
                  طوال اليوم
                </Label>
                <Switch checked={isAllDay} onCheckedChange={setIsAllDay} />
              </div>

              {/* من / المدة / إلى */}
              <div className="flex items-stretch gap-2">
                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Label className="text-sm font-medium shrink-0 whitespace-nowrap">
                      <Clock className="inline w-3.5 h-3.5 ml-1 text-gray-400" />
                      من *
                    </Label>
                    {!isAllDay && !readOnly && (
                      <QuickTimeButtons
                        onSelect={(val) => {
                          const newDate = computeQuickDate(val);
                          setStart(toLocalInput(newDate));
                        }}
                        defaultOption={defaultStartTimeOption}
                        onSetDefault={(val) => {
                          setDefaultStartTimeOption(val);
                          saveDefaultTimeOption("start", val);
                        }}
                        placeholder="سريع"
                      />
                    )}
                  </div>
                  <Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} disabled={isAllDay} className="w-full min-w-0 text-xs" />
                </div>

                <div className="shrink-0 flex flex-col justify-end pb-0.5">
                  <DurationPicker
                    disabled={isAllDay || readOnly || !start}
                    selectedLabel={durationLabel}
                    onPick={(mins) => {
                      if (!start) return;
                      const newEnd = new Date(new Date(start).getTime() + mins * 60000);
                      setEnd(toLocalInput(newEnd));
                      setDurationLabel(DURATION_OPTIONS.find((o) => o.mins === mins)?.label || "");
                    }}
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Label className="text-sm font-medium shrink-0 whitespace-nowrap">إلى *</Label>
                    {!isAllDay && !readOnly && (
                      <QuickTimeButtons
                        onSelect={(val) => {
                          const refStart = start ? new Date(start) : null;
                          const newDate = computeQuickDate(val, refStart);
                          setEnd(toLocalInput(newDate));
                        }}
                        defaultOption={defaultEndTimeOption}
                        onSetDefault={(val) => {
                          setDefaultEndTimeOption(val);
                          saveDefaultTimeOption("end", val);
                        }}
                        placeholder="سريع"
                      />
                    )}
                  </div>
                  <Input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} disabled={isAllDay} className="w-full min-w-0 text-xs" />
                </div>
              </div>

              {/* المدعوون */}
              <div>
                <Label className="mb-1.5 block text-sm font-medium">
                  <UsersIcon className="inline w-3.5 h-3.5 ml-1 text-gray-400" />
                  المدعوون
                </Label>
                <AttendeesTagInput value={attendees} onChange={setAttendees} placeholder="ابحث بالاسم أو الرقم الوظيفي أو البريد..." />
              </div>

              {/* الوصف */}
              <div>
                <Label className="mb-1.5 block text-sm font-medium">الوصف</Label>
                <Textarea value={bodyText} onChange={(e) => setBodyText(e.target.value)} rows={6} placeholder="تفاصيل الاجتماع..." />
              </div>
            </form>
          )}
        </div>

        {!readOnly && (
          <SheetFooter className="px-5 py-4 border-t flex-row gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting} className="flex-1">
              إلغاء
            </Button>
            <Button type="submit" form="outlook-event-form" disabled={submitting} className="bg-indigo-600 hover:bg-indigo-700 text-white flex-1">
              <Save className="w-4 h-4 ml-1.5" />
              {submitting ? "جاري الإنشاء..." : "حفظ الاجتماع"}
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

function JoinLinkRow({ link }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast({ title: "✓ تم نسخ رابط الانضمام" });
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast({ title: "تعذر النسخ", variant: "destructive" });
    }
  };
  return (
    <div className="flex items-center justify-between gap-2 bg-indigo-50 rounded-lg px-3 py-2.5 border border-indigo-100">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-indigo-400 mb-0.5">رابط الانضمام</p>
        <p className="text-sm text-indigo-700 font-semibold truncate">Microsoft Teams</p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={copy}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-white text-indigo-600 border border-indigo-200 hover:bg-indigo-50 transition-colors text-xs font-medium"
          title="نسخ الرابط"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "تم النسخ" : "نسخ"}
        </button>
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 transition-colors text-xs font-medium"
          title="فتح الرابط"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          فتح
        </a>
      </div>
    </div>
  );
}

function CopyField({ label, value, mono }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast({ title: "✓ تم النسخ" });
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  return (
    <div className="flex items-center justify-between gap-2 bg-gray-50 rounded-lg px-3 py-2 border border-gray-100">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-gray-400 mb-0.5">{label}</p>
        <p className={`text-sm text-gray-800 truncate ${mono ? "font-mono" : ""}`}>{value}</p>
      </div>
      <button onClick={copy} className="shrink-0 p-1.5 rounded-md hover:bg-white text-gray-400 hover:text-indigo-600 transition-colors" title="نسخ">
        {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
      </button>
    </div>
  );
}

function fmtDuration(ms) {
  if (!ms || ms <= 0) return "";
  const totalMin = Math.round(ms / 60000);
  if (totalMin < 60) return `${totalMin} دقيقة`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (m === 0) return `${h} ${h === 1 ? "ساعة" : h === 2 ? "ساعتان" : "ساعات"}`;
  return `${h} ${h === 1 ? "ساعة" : h === 2 ? "ساعتان" : "ساعات"} و ${m} دقيقة`;
}

function parseTeamsInfo(text) {
  if (!text) return {};
  const link = (text.match(/https:\/\/teams\.microsoft\.com\/\S+/) || [])[0];
  const idMatch = text.match(/معرف الاجتماع:\s*([\d\s]+)/);
  const passMatch = text.match(/رمز المرور:\s*(\S+)/);
  return {
    link,
    meetingId: idMatch ? idMatch[1].replace(/\s+/g, " ").trim() : null,
    passcode: passMatch ? passMatch[1] : null,
  };
}

function ViewBody({ event, account }) {
  if (!event) return <div className="p-5 text-gray-400 text-sm">لا توجد بيانات</div>;
  const c = account ? getAccountColor(account.account_email, {}) : "#6366f1";
  const attendees = event.attendees || [];
  const teams = parseTeamsInfo(event.body_preview);
  const cleanDesc = event.body_preview
    ? event.body_preview
        .replace(/https:\/\/teams\.microsoft\.com\/\S+/, "")
        .replace(/معرف الاجتماع:[\s\S]*?(?=رمز المرور|$)/, "")
        .replace(/رمز المرور:\s*\S+/, "")
        .replace(/^اجتماع Microsoft Teams\s*/, "")
        .replace(/_{3,}|-{3,}/g, "")
        .trim()
    : "";

  return (
    <div className="p-5 space-y-3">
      {/* العنوان - بطاقة مستقلة بارزة */}
      <div className="rounded-xl px-4 py-4 border shadow-sm" style={{ backgroundColor: c + "12", borderColor: c + "40" }}>
        <div className="flex items-center gap-1.5 mb-1.5">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c }} />
          <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: c }}>العنوان</span>
        </div>
        <h2 className="text-base font-bold text-gray-900 leading-snug">{event.subject || "(بدون عنوان)"}</h2>
      </div>

      {/* الوقت - بطاقة مستقلة (من + إلى + المدة) */}
      <div className="flex items-start gap-3 bg-white rounded-xl px-4 py-3.5 border border-gray-200 shadow-sm">
        <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0">
          <Clock className="w-4 h-4 text-indigo-600" />
        </div>
        <div className="flex-1 min-w-0 flex items-stretch">
          <div className="flex-1 min-w-0 grid grid-cols-2 gap-2">
            <div>
              <p className="text-[11px] text-gray-400 mb-0.5">من</p>
              <p className="text-sm text-gray-800 font-semibold">{fmtDateTime(event.start)}</p>
            </div>
            <div>
              <p className="text-[11px] text-gray-400 mb-0.5">إلى</p>
              <p className="text-sm text-gray-800 font-semibold">{fmtDateTime(event.end)}</p>
            </div>
          </div>
          {!event.is_all_day && (
            <div className="flex items-center">
              <div className="w-px h-full bg-gray-200 mx-2" />
              <div className="min-w-0">
                <p className="text-[11px] text-gray-400 mb-0.5">المدة</p>
                <p className="text-sm text-indigo-700 font-semibold whitespace-nowrap">
                  {fmtDuration(new Date(event.end).getTime() - new Date(event.start).getTime())}
                </p>
              </div>
            </div>
          )}
        </div>
        {event.is_all_day && <span className="text-[11px] text-indigo-600 bg-indigo-50 rounded-full px-2 py-0.5 shrink-0 self-center">طوال اليوم</span>}
      </div>

      {/* الموقع - بطاقة مستقلة بصف كامل */}
      {event.location && (
        <div className="flex items-center gap-3 bg-white rounded-xl px-4 py-3.5 border border-gray-200 shadow-sm">
          <div className="w-9 h-9 rounded-lg bg-gray-50 flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4 text-gray-500" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] text-gray-400 mb-0.5">الموقع</p>
            <p className="text-sm text-gray-800 font-medium truncate">{event.location}</p>
          </div>
        </div>
      )}

      {/* المنظّم - بطاقة مستقلة */}
      {(event.organizer_name || event.organizer_email) && (
        <div className="flex items-center gap-3 bg-white rounded-xl px-4 py-3.5 border border-gray-200 shadow-sm">
          <div className="w-9 h-9 rounded-lg bg-gray-50 flex items-center justify-center shrink-0">
            <UsersIcon className="w-4 h-4 text-gray-500" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] text-gray-400 mb-0.5">المنظّم</p>
            <p className="text-sm text-gray-800 font-medium truncate">{event.organizer_name || event.organizer_email}</p>
          </div>
        </div>
      )}

      {/* الحضور - بطاقة مستقلة */}
      {attendees.length > 0 && (
        <div className="bg-white rounded-xl px-4 py-3.5 border border-gray-200 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 mb-2.5">الحضور ({attendees.length})</p>
          <div className="flex flex-wrap gap-1.5">
            {attendees.map((a, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 text-xs bg-gray-50 rounded-full px-2.5 py-1 border border-gray-100">
                <span className="text-gray-700">{a.name || a.email}</span>
                {a.status && a.status !== "none" && (
                  <span className={`text-[10px] px-1 rounded ${a.status === "accepted" ? "text-green-600 bg-green-50" : a.status === "declined" ? "text-red-600 bg-red-50" : "text-gray-500 bg-gray-100"}`}>
                    {a.status === "accepted" ? "مقبول" : a.status === "declined" ? "مرفوض" : "مؤجل"}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* تفاصيل/الوصف - بطاقة مستقلة بنمط Teams */}
      {event.body_preview && (
        <div className="bg-white rounded-xl px-4 py-3.5 border border-gray-200 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Video className="w-4 h-4 text-indigo-500" />
            <p className="text-sm font-semibold text-gray-700">تفاصيل الاجتماع</p>
          </div>
          <div className="space-y-2">
            {teams.link && <JoinLinkRow link={teams.link} />}
            {teams.meetingId && <CopyField label="معرف الاجتماع" value={teams.meetingId} mono />}
            {teams.passcode && <CopyField label="رمز المرور" value={teams.passcode} mono />}
            {cleanDesc && (
              <div className="bg-gray-50 rounded-lg px-3 py-2.5 border border-gray-100">
                <p className="text-[11px] text-gray-400 mb-1">الوصف</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{cleanDesc}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}