import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import { Timer, Check } from "lucide-react";

const DURATION_OPTIONS = [
  { mins: 5, label: "5 دقائق" },
  { mins: 10, label: "10 دقائق" },
  { mins: 15, label: "15 دقيقة" },
  { mins: 30, label: "30 دقيقة" },
  { mins: 60, label: "ساعة" },
  { mins: 120, label: "ساعتان" },
  { mins: 240, label: "4 ساعات" },
];

function DurationPicker({ disabled, startValue, onPick, selectedLabel }) {
  const [open, setOpen] = useState(false);
  const apply = (mins) => {
    onPick(mins);
    setOpen(false);
  };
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

function computeQuickDate(val) {
  const now = new Date();
  let newDate;
  switch (val) {
    case "now":
      newDate = now;
      break;
    case "1min":
      newDate = new Date(now.getTime() + 60000);
      break;
    case "15min":
      newDate = new Date(now.getTime() + 900000);
      break;
    case "30min":
      newDate = new Date(now.getTime() + 1800000);
      break;
    case "1hour":
      newDate = new Date(now.getTime() + 3600000);
      break;
    case "next-hour-start": {
      const nh = new Date(now);
      nh.setHours(nh.getHours() + 1, 0, 0, 0);
      newDate = nh;
      break;
    }
    case "2hours":
      newDate = new Date(now.getTime() + 7200000);
      break;
    case "tomorrow":
      newDate = new Date(now.getTime() + 86400000);
      break;
    case "after-tomorrow":
      newDate = new Date(now.getTime() + 172800000);
      break;
    case "week":
      newDate = new Date(now.getTime() + 604800000);
      break;
    case "month": {
      const m = new Date(now);
      m.setMonth(m.getMonth() + 1);
      newDate = m;
      break;
    }
    default:
      newDate = now;
  }
  return newDate;
}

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

export default function CreateOutlookEventDialog({ open, onOpenChange, currentUser, defaultDate, onCreated, accountId }) {
  const { toast } = useToast();
  const [subject, setSubject] = useState("");
  const [location, setLocation] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [isAllDay, setIsAllDay] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [attendees, setAttendees] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { accounts, loading: loadingAccounts } = useOutlookAccounts();
  const [selectedAccount, setSelectedAccount] = useState("");
  const [defaultStartTimeOption, setDefaultStartTimeOption] = useState(null);
  const [defaultEndTimeOption, setDefaultEndTimeOption] = useState(null);
  const [durationLabel, setDurationLabel] = useState("");

  useEffect(() => {
    base44.auth.me().then((u) => {
      if (u?.quick_time_defaults) {
        setDefaultStartTimeOption(u.quick_time_defaults.start_time || null);
        setDefaultEndTimeOption(u.quick_time_defaults.due_time || null);
      }
    }).catch(() => {});
  }, [open]);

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
    if (open) {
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
      setAttendees("");
      setIsAllDay(false);
      // تحديد الحساب: الممرر من العمود، أو الافتراضي، أو الأول
      if (accountId) {
        setSelectedAccount(accountId);
      } else {
        const def = accounts.find((a) => a.is_default_send) || accounts[0];
        setSelectedAccount(def?.id || "");
      }
    }
  }, [open, defaultDate, accountId, accounts]);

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
      const attendeeList = attendees
        .split(/[,؛\n]/)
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle>اجتماع جديد في Outlook</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <Label className="mb-1 block">حساب البريد *</Label>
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
          <div>
            <Label className="mb-1 block">عنوان الاجتماع *</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="مثال: اجتماع المتابعة الأسبوعي" />
          </div>
          <div>
            <Label className="mb-1 block">الموقع</Label>
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="مثال: قاعة الاجتماعات / Teams" />
          </div>
          <div className="flex items-center justify-between gap-3 bg-gray-50 rounded-lg p-2">
            <Label className="text-sm">طوال اليوم</Label>
            <Switch checked={isAllDay} onCheckedChange={setIsAllDay} />
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <Label>من *</Label>
                {!isAllDay && (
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
              <Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} disabled={isAllDay} className="w-full" />
            </div>

            <div className="pb-0.5 shrink-0">
              <DurationPicker
                disabled={isAllDay || !start}
                startValue={start}
                selectedLabel={durationLabel}
                onPick={(mins) => {
                  if (!start) return;
                  const base = new Date(start);
                  const newEnd = new Date(base.getTime() + mins * 60000);
                  setEnd(toLocalInput(newEnd));
                  setDurationLabel(DURATION_OPTIONS.find((o) => o.mins === mins)?.label || "");
                }}
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <Label>إلى *</Label>
                {!isAllDay && (
                  <QuickTimeButtons
                    onSelect={(val) => {
                      const newDate = computeQuickDate(val);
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
              <Input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} disabled={isAllDay} className="w-full" />
            </div>
          </div>
          <div>
            <Label className="mb-1 block">المدعوون (بريد إلكتروني، مفصول بفاصلة)</Label>
            <Input value={attendees} onChange={(e) => setAttendees(e.target.value)} placeholder="ali@company.com, sara@company.com" />
          </div>
          <div>
            <Label className="mb-1 block">الوصف</Label>
            <Textarea value={bodyText} onChange={(e) => setBodyText(e.target.value)} rows={3} placeholder="تفاصيل الاجتماع..." />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              إلغاء
            </Button>
            <Button type="submit" disabled={submitting} className="bg-indigo-600 hover:bg-indigo-700 text-white">
              {submitting ? "جاري الإنشاء..." : "إنشاء الاجتماع"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}