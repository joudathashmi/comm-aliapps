import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { base44 } from "@/api/base44Client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { RefreshCw, Calendar as CalendarIcon, Clock, AlertTriangle, CheckCircle2, X, Edit2, PlayCircle, Ban } from "lucide-react";

// شريط معلومات دورة السيرفر
function TaskServerCheckBanner() {
  const [info, setInfo] = React.useState(null);
  React.useEffect(() => {
    const update = () => {
      const now = new Date();
      const cycleMs = 5 * 60 * 1000;
      const msInCycle = now.getTime() % cycleMs;
      const msUntilNext = cycleMs - msInCycle;
      setInfo({
        lastCheck: new Date(now.getTime() - msInCycle),
        nextCheck: new Date(now.getTime() + msUntilNext),
        msUntilNext,
      });
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!info) return null;

  const fmt = (d) =>
    d.toLocaleTimeString('ar-SA', {
      timeZone: 'Asia/Riyadh',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

  const mm = String(Math.floor(info.msUntilNext / 60000)).padStart(2, '0');
  const ss = String(Math.floor((info.msUntilNext % 60000) / 1000)).padStart(2, '0');

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 flex items-center gap-3 flex-wrap text-xs mt-3" dir="rtl">
      <div className="flex items-center gap-1.5">
        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
        <span className="text-gray-500">آخر تحقق:</span>
        <span className="font-bold text-gray-800">{fmt(info.lastCheck)}</span>
      </div>
      <div className="w-px h-4 bg-blue-200"></div>
      <div className="flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5 text-blue-500" />
        <span className="text-gray-500">التحقق القادم:</span>
        <span className="font-bold text-blue-700">{fmt(info.nextCheck)}</span>
      </div>
      <div className="w-px h-4 bg-blue-200"></div>
      <div className="flex items-center gap-1.5">
        <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
        <span className="text-gray-500">خلال:</span>
        <span className="font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-0.5 tabular-nums">{mm}:{ss}</span>
      </div>
      <div className="w-px h-4 bg-blue-200"></div>
      <span className="text-gray-400 italic">⚡ السيرفر يتحقق كل 5 دقائق تلقائياً</span>
    </div>
  );
}
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/components/utils/dateHelpers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { useQuery } from "@tanstack/react-query";
import GeneratedTasksTable from "./GeneratedTasksTable";

const DAYS_OF_WEEK = [
  { key: 0, label: "ح", fullLabel: "الأحد" },
  { key: 1, label: "ن", fullLabel: "الإثنين" },
  { key: 2, label: "ث", fullLabel: "الثلاثاء" },
  { key: 3, label: "ر", fullLabel: "الأربعاء" },
  { key: 4, label: "خ", fullLabel: "الخميس" },
  { key: 5, label: "ج", fullLabel: "الجمعة" },
  { key: 6, label: "س", fullLabel: "السبت" },
];

const MONTHS = [
  { key: 1, label: "يناير" },
  { key: 2, label: "فبراير" },
  { key: 3, label: "مارس" },
  { key: 4, label: "أبريل" },
  { key: 5, label: "مايو" },
  { key: 6, label: "يونيو" },
  { key: 7, label: "يوليو" },
  { key: 8, label: "أغسطس" },
  { key: 9, label: "سبتمبر" },
  { key: 10, label: "أكتوبر" },
  { key: 11, label: "نوفمبر" },
  { key: 12, label: "ديسمبر" },
];

const WEEK_POSITIONS = [
  { key: 1, label: "الأول" },
  { key: 2, label: "الثاني" },
  { key: 3, label: "الثالث" },
  { key: 4, label: "الرابع" },
  { key: -1, label: "الأخير" },
];

export default function RecurrenceSettings({ recurrence, onChange, isViewMode, taskId, startDate, isRecurringMode = false }) {
  const [localRecurrence, setLocalRecurrence] = useState(() => ({
    enabled: false,
    interval: 1,
    days_of_week: [],
    day_of_month: 1,
    end_date: "",
    start_date: "",
    skipped_dates: [],
    overridden_dates: [],
    ...(recurrence || {}),
    pattern: recurrence?.pattern ?? "",
  }));

  const [editingDateIndex, setEditingDateIndex] = useState(null);
  const [newDateTime, setNewDateTime] = useState("");
  const [skipReason, setSkipReason] = useState("");
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showSkipDialog, setShowSkipDialog] = useState(false);
  const [selectedDateIndex, setSelectedDateIndex] = useState(null);

  const { toast } = useToast();

  // استعلام المهام المولّدة من هذا القالب (وضع التعديل فقط)
  const { data: generatedTasks = [] } = useQuery({
    queryKey: ["generated-tasks-recurrence", taskId],
    queryFn: () => base44.entities.Task.filter({ template_task_id: taskId }),
    enabled: !!taskId,
  });

  // قاموس يربط تاريخ التوليد (ISO первых 19 символов) بالمهمة المولّدة
  const generatedDatesMap = React.useMemo(() => {
    const map = {};
    for (const gt of generatedTasks) {
      const d = gt.start_date || gt.created_date;
      if (!d) continue;
      const key = new Date(d).toISOString().substring(0, 19);
      map[key] = gt;
    }
    return map;
  }, [generatedTasks]);

  useEffect(() => {
    if (recurrence) {
      setLocalRecurrence(prev => ({
        ...prev,
        ...recurrence,
        // إذا كان التكرار غير مفعّل سابقاً وأصبح مفعّلاً الآن (تفعيل جديد)، امسح الـ pattern
        pattern: (!prev.enabled && recurrence.enabled) ? "" : (recurrence.pattern ?? prev.pattern ?? ""),
      }));
    }
  }, [recurrence]);

  const handleChange = (field, value) => {
    setLocalRecurrence(prev => {
      const updated = { ...prev, [field]: value };
      onChange(updated);
      return updated;
    });
  };

  const toggleDayOfWeek = (dayKey) => {
    const currentDays = localRecurrence.days_of_week || [];
    let newDays;
    if (currentDays.includes(dayKey)) {
      newDays = currentDays.filter(d => d !== dayKey);
    } else {
      newDays = [...currentDays, dayKey].sort((a, b) => a - b);
    }
    handleChange("days_of_week", newDays);
  };

  const handleEditDate = (index) => {
    setSelectedDateIndex(index);
    const date = upcomingDates[index];
    const dateObj = new Date(date.display);
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    setNewDateTime(`${year}-${month}-${day}T${hours}:${minutes}`);
    setShowEditDialog(true);
  };

  const confirmEditDate = () => {
    if (!newDateTime) {
      toast({ title: "خطأ", description: "يرجى إدخال التاريخ والوقت الجديد", variant: "destructive" });
      return;
    }
    
    setLocalRecurrence(prev => {
      const overridden = [...(prev.overridden_dates || [])];
      const original = upcomingDates[selectedDateIndex].originalDate || upcomingDates[selectedDateIndex].display;
      
      // إزالة التعديل السابق إن وجد
      const filteredOverridden = overridden.filter(o => o.original_date !== original);
      
      // إضافة التعديل الجديد
      const localDate = new Date(newDateTime);
      filteredOverridden.push({ original_date: original, new_date: localDate.toISOString() });
      
      const updated = { ...prev, overridden_dates: filteredOverridden };
      onChange(updated);
      return updated;
    });
    
    toast({ title: "تم التعديل", description: "تم تعديل موعد التوليد بنجاح" });
    setShowEditDialog(false);
    setSelectedDateIndex(null);
    setNewDateTime("");
  };

  const handleSkipDate = (index) => {
    setSelectedDateIndex(index);
    setSkipReason("");
    setShowSkipDialog(true);
  };

  const confirmSkipDate = async () => {
    if (!skipReason.trim()) {
      toast({ title: "خطأ", description: "يرجى إدخال سبب التخطي", variant: "destructive" });
      return;
    }
    
    const currentUser = await base44.auth.me();
    
    setLocalRecurrence(prev => {
      const skipped = [...(prev.skipped_dates || [])];
      const dateToSkip = upcomingDates[selectedDateIndex].originalDate || upcomingDates[selectedDateIndex].display;
      
      // التأكد من عدم وجود التاريخ مسبقاً
      if (!skipped.some(s => s.date === dateToSkip)) {
        skipped.push({ 
          date: dateToSkip, 
          reason: skipReason.trim(),
          skipped_by: currentUser?.email || '',
          skipped_by_name: currentUser?.full_name || currentUser?.email || '',
          skipped_at: new Date().toISOString()
        });
      }
      
      const updated = { ...prev, skipped_dates: skipped };
      onChange(updated);
      return updated;
    });
    
    toast({ title: "تم التخطي", description: "تم تخطي التاريخ بنجاح" });
    setShowSkipDialog(false);
    setSelectedDateIndex(null);
    setSkipReason("");
  };

  const handleCancelSkip = (dateStr) => {
    setLocalRecurrence(prev => {
      const skipped = (prev.skipped_dates || []).filter(s => s.date !== dateStr);
      const updated = { ...prev, skipped_dates: skipped };
      onChange(updated);
      return updated;
    });
    toast({ title: "تم الإلغاء", description: "تم إلغاء التخطي بنجاح" });
  };

  const handleGenerateNow = async () => {
    if (!taskId) {
      toast({ title: "خطأ", description: "يجب حفظ المهمة أولاً قبل التوليد", variant: "destructive" });
      return;
    }
    
    try {
      const response = await base44.functions.invoke('generateTaskNow', {
        taskId: taskId,
        generationDate: new Date().toISOString()
      });
      
      if (response.data.success) {
        toast({ title: "نجح التوليد", description: response.data.message });
        window.location.reload();
      }
    } catch (error) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    }
  };

  // حساب التواريخ القادمة
  const upcomingDates = React.useMemo(() => {
    if (!localRecurrence.enabled || !localRecurrence.start_date || !localRecurrence.pattern) return [];

    const calculateNextDate = (pattern, currentDate) => {
      const date = new Date(currentDate);
      
      switch (pattern.type) {
        case 'minutely':
          date.setMinutes(date.getMinutes() + (pattern.interval || 1));
          break;
        case 'hourly':
          date.setHours(date.getHours() + (pattern.interval || 1));
          break;
        case 'daily':
          date.setDate(date.getDate() + (pattern.interval || 1));
          break;
        case 'weekly':
          date.setDate(date.getDate() + (7 * (pattern.interval || 1)));
          break;
        case 'monthly':
          date.setMonth(date.getMonth() + (pattern.interval || 1));
          if (pattern.day_of_month === 0) {
            date.setMonth(date.getMonth() + 1);
            date.setDate(0);
          } else {
            const maxDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
            date.setDate(Math.min(pattern.day_of_month, maxDay));
          }
          break;
        case 'yearly':
          date.setFullYear(date.getFullYear() + (pattern.interval || 1));
          break;
      }
      
      return date.toISOString();
    };

    const dates = [];
    let current = new Date(localRecurrence.start_date).toISOString();
    const endLimit = localRecurrence.end_date ? new Date(localRecurrence.end_date).getTime() : null;
    const now = new Date();
    const maxCount = 100;
    
    const skippedDates = (localRecurrence.skipped_dates || []).map(s => s.date);
    const overriddenMap = (localRecurrence.overridden_dates || []).reduce((acc, o) => {
      acc[o.original_date] = o.new_date;
      return acc;
    }, {});

    for (let i = 0; i < maxCount; i++) {
      if (endLimit && new Date(current).getTime() > endLimit) break;

      const isSkipped = skippedDates.includes(current);
      const isOverridden = !!overriddenMap[current];
      const displayDate = isOverridden ? overriddenMap[current] : current;
      const displayDateObj = new Date(displayDate);
      const isPast = displayDateObj < now;
      // تحقق إن كان قد تم توليد مهمة لهذا التاريخ (وضع التعديل)
      const generatedTask = generatedDatesMap[current.substring(0, 19)] || generatedDatesMap[displayDate.substring(0, 19)];

      dates.push({
        display: displayDate,
        originalDate: current,
        isPast: isPast,
        isGenerated: !!generatedTask,
        generatedTask: generatedTask || null,
        isSkipped: isSkipped,
        isOverridden: isOverridden,
        skipInfo: isSkipped ? (localRecurrence.skipped_dates || []).find(s => s.date === current) : null,
      });

      current = calculateNextDate({ type: localRecurrence.pattern, interval: localRecurrence.interval, day_of_month: localRecurrence.day_of_month }, current);
    }

    return dates;
  }, [localRecurrence.enabled, localRecurrence.pattern, localRecurrence.interval, localRecurrence.days_of_week, localRecurrence.day_of_month, localRecurrence.end_date, localRecurrence.start_date, localRecurrence.skipped_dates, localRecurrence.overridden_dates, generatedDatesMap]);

  const getRecurrenceSummary = () => {
    if (!localRecurrence.enabled) return "";
    
    const { pattern, interval, days_of_week, day_of_month } = localRecurrence;
    
    const intervalText = interval > 1 ? `كل ${interval} ` : "";
    
    if (pattern === "minutely") {
      return `${intervalText}دقيقة`;
    }
    
    if (pattern === "hourly") {
      return `${intervalText}ساعة`;
    }
    
    if (pattern === "daily") {
      return `${intervalText}يوم`;
    }
    
    if (pattern === "weekly") {
      const selectedDays = (days_of_week || []).map(d => DAYS_OF_WEEK.find(day => day.key === d)?.fullLabel).filter(Boolean).join("، ");
      return `${intervalText}أسبوع${selectedDays ? ` في ${selectedDays}` : ""}`;
    }
    
    if (pattern === "monthly") {
      return `${intervalText}شهر في اليوم ${day_of_month === 0 ? 'آخر يوم' : day_of_month}`;
    }
    
    if (pattern === "yearly") {
      return `${intervalText}سنة`;
    }
    
    return "";
  };

  // Days of week selector component
  const DaysOfWeekSelector = () => (
    <div>
      <Label className="text-xs text-gray-500 mb-2 block">أيام التكرار</Label>
      <div className="flex gap-1 justify-center">
        {DAYS_OF_WEEK.map((day) => (
          <button
            key={day.key}
            type="button"
            onClick={() => !isViewMode && toggleDayOfWeek(day.key)}
            disabled={isViewMode}
            className={`w-8 h-8 rounded-full text-sm font-medium transition-colors ${
              (localRecurrence.days_of_week || []).includes(day.key)
                ? "bg-teal-500 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            } ${isViewMode ? "cursor-default" : "cursor-pointer"}`}
            title={day.fullLabel}
          >
            {day.label}
          </button>
        ))}
      </div>
    </div>
  );

  // Monthly options component
  const MonthlyOptions = ({ type, setType }) => (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <input
          type="radio"
          id="monthly-day"
          checked={type === "day"}
          onChange={() => !isViewMode && setType("day")}
          disabled={isViewMode}
          className="w-4 h-4"
        />
        <label htmlFor="monthly-day" className="text-sm">في يوم</label>
        <Input
          type="number"
          min="1"
          max="31"
          value={localRecurrence.day_of_month}
          onChange={(e) => handleChange("day_of_month", parseInt(e.target.value) || 1)}
          className="w-16 h-8"
          disabled={isViewMode || type !== "day"}
        />
      </div>
      
      <div className="flex items-center gap-3 flex-wrap">
        <input
          type="radio"
          id="monthly-week"
          checked={type === "week"}
          onChange={() => !isViewMode && setType("week")}
          disabled={isViewMode}
          className="w-4 h-4"
        />
        <label htmlFor="monthly-week" className="text-sm">في</label>
        <Select
          value={String(localRecurrence.week_position)}
          onValueChange={(val) => handleChange("week_position", parseInt(val))}
          disabled={isViewMode || type !== "week"}
        >
          <SelectTrigger className="w-24 h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {WEEK_POSITIONS.map((pos) => (
              <SelectItem key={pos.key} value={String(pos.key)}>{pos.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={String(localRecurrence.day_of_week)}
          onValueChange={(val) => handleChange("day_of_week", parseInt(val))}
          disabled={isViewMode || type !== "week"}
        >
          <SelectTrigger className="w-28 h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DAYS_OF_WEEK.map((day) => (
              <SelectItem key={day.key} value={String(day.key)}>{day.fullLabel}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  // Yearly options component
  const YearlyOptions = ({ type, setType }) => (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <input
          type="radio"
          id="yearly-day"
          checked={type === "day"}
          onChange={() => !isViewMode && setType("day")}
          disabled={isViewMode}
          className="w-4 h-4"
        />
        <label htmlFor="yearly-day" className="text-sm">في</label>
        <Select
          value={String(localRecurrence.month_of_year)}
          onValueChange={(val) => handleChange("month_of_year", parseInt(val))}
          disabled={isViewMode || type !== "day"}
        >
          <SelectTrigger className="w-28 h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((month) => (
              <SelectItem key={month.key} value={String(month.key)}>{month.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="number"
          min="1"
          max="31"
          value={localRecurrence.day_of_month}
          onChange={(e) => handleChange("day_of_month", parseInt(e.target.value) || 1)}
          className="w-16 h-8"
          disabled={isViewMode || type !== "day"}
        />
      </div>
      
      <div className="flex items-center gap-3 flex-wrap">
        <input
          type="radio"
          id="yearly-week"
          checked={type === "week"}
          onChange={() => !isViewMode && setType("week")}
          disabled={isViewMode}
          className="w-4 h-4"
        />
        <label htmlFor="yearly-week" className="text-sm">في</label>
        <Select
          value={String(localRecurrence.week_position)}
          onValueChange={(val) => handleChange("week_position", parseInt(val))}
          disabled={isViewMode || type !== "week"}
        >
          <SelectTrigger className="w-24 h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {WEEK_POSITIONS.map((pos) => (
              <SelectItem key={pos.key} value={String(pos.key)}>{pos.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={String(localRecurrence.day_of_week)}
          onValueChange={(val) => handleChange("day_of_week", parseInt(val))}
          disabled={isViewMode || type !== "week"}
        >
          <SelectTrigger className="w-28 h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DAYS_OF_WEEK.map((day) => (
              <SelectItem key={day.key} value={String(day.key)}>{day.fullLabel}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-sm">من</span>
        <Select
          value={String(localRecurrence.month_of_year)}
          onValueChange={(val) => handleChange("month_of_year", parseInt(val))}
          disabled={isViewMode || type !== "week"}
        >
          <SelectTrigger className="w-28 h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((month) => (
              <SelectItem key={month.key} value={String(month.key)}>{month.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  return (
    <Card className="p-4 shadow-lg border-none">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-700 flex items-center gap-2">
          <RefreshCw className="w-4 h-4" />
          تكرار المهمة
          {isRecurringMode && <Badge className="bg-green-100 text-green-700 text-xs">إجباري</Badge>}
        </h3>
        {!isViewMode && !isRecurringMode && (
          <Switch
            checked={localRecurrence.enabled}
            onCheckedChange={(checked) => {
              if (checked && !localRecurrence.enabled) {
                // عند التفعيل، امسح pattern دائماً لإجبار المستخدم على الاختيار
                setLocalRecurrence(prev => {
                  const updated = { ...prev, enabled: true, pattern: "" };
                  onChange(updated);
                  return updated;
                });
              } else {
                handleChange("enabled", checked);
              }
            }}
          />
        )}
      </div>

      {localRecurrence.enabled && (
         <div className="mt-4 space-y-4">
           {/* Server Check Banner */}
           <div>
             <TaskServerCheckBanner />
           </div>

           {/* Pattern Selection */}
           <div>
             <Label className="text-xs text-gray-500 mb-2 block">نوع التكرار *</Label>
            <Select
              value={localRecurrence.pattern}
              onValueChange={(val) => {
                handleChange("pattern", val);
                if (val === 'minutely' && (localRecurrence.interval || 1) < 5) {
                  handleChange("interval", 5);
                }
              }}
              disabled={isViewMode}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="اختر نوع التكرار" />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="minutely">دقيقة</SelectItem>
                <SelectItem value="hourly">ساعة</SelectItem>
                <SelectItem value="daily">يومي</SelectItem>
                <SelectItem value="weekly">أسبوعي</SelectItem>
                <SelectItem value="monthly">شهري</SelectItem>
                <SelectItem value="yearly">سنوي</SelectItem>
              </SelectContent>
            </Select>
            </div>

            {/* Start Date and Time */}
            <div>
              <Label className="text-xs text-gray-500 mb-2 block">تاريخ ووقت البدء *</Label>
              <div className="flex gap-2 items-center flex-wrap">
                <Input
                  type="datetime-local"
                  value={localRecurrence.start_date ? (() => {
                    const date = new Date(localRecurrence.start_date);
                    const year = date.getFullYear();
                    const month = String(date.getMonth() + 1).padStart(2, '0');
                    const day = String(date.getDate()).padStart(2, '0');
                    const hours = String(date.getHours()).padStart(2, '0');
                    const minutes = String(date.getMinutes()).padStart(2, '0');
                    return `${year}-${month}-${day}T${hours}:${minutes}`;
                  })() : ""}
                  onChange={(e) => {
                    if (e.target.value) {
                      const localDate = new Date(e.target.value);
                      handleChange("start_date", localDate.toISOString());
                    } else {
                      handleChange("start_date", "");
                    }
                  }}
                  className="flex-1 min-w-[180px]"
                  disabled={isViewMode}
                />
                {!isViewMode && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleChange("start_date", new Date().toISOString())}
                      className="whitespace-nowrap h-9"
                    >
                      الآن
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        const date = new Date();
                        date.setMinutes(date.getMinutes() + 1);
                        handleChange("start_date", date.toISOString());
                      }}
                      className="whitespace-nowrap h-9"
                    >
                      بعد دقيقة
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        const date = new Date();
                        date.setMinutes(date.getMinutes() + 2);
                        handleChange("start_date", date.toISOString());
                      }}
                      className="whitespace-nowrap h-9"
                    >
                      بعد دقيقتين
                    </Button>
                    {startDate && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleChange("start_date", new Date(startDate).toISOString())}
                        className="whitespace-nowrap h-9"
                        title="نسخ من تاريخ بدء المهمة"
                      >
                        نسخ من المهمة
                      </Button>
                    )}
                  </>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                سيتم توليد الطلب الأول في هذا التاريخ والوقت
              </p>
            </div>

          {/* Interval */}
          <div>
            <Label className="text-xs text-gray-500 mb-2 block">التكرار كل *</Label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={localRecurrence.pattern === 'minutely' ? 5 : 1}
                value={localRecurrence.interval}
                onChange={(e) => {
                  const val = parseInt(e.target.value) || 1;
                  handleChange("interval", val);
                }}
                onBlur={(e) => {
                  let val = parseInt(e.target.value) || 1;
                  if (localRecurrence.pattern === 'minutely' && val < 5) val = 5;
                  if (val < 1) val = 1;
                  handleChange("interval", val);
                }}
                className="w-24"
                disabled={isViewMode}
              />
              <span className="text-gray-600">
                {localRecurrence.pattern === 'minutely' && 'دقيقة'}
                {localRecurrence.pattern === 'hourly' && 'ساعة'}
                {localRecurrence.pattern === 'daily' && 'يوم'}
                {localRecurrence.pattern === 'weekly' && 'أسبوع'}
                {localRecurrence.pattern === 'monthly' && 'شهر'}
                {localRecurrence.pattern === 'yearly' && 'سنة'}
              </span>
            </div>
            {localRecurrence.pattern === 'minutely' && (
              <p className="text-xs text-amber-600 mt-1">⚠️ الحد الأدنى للتكرار بالدقائق هو 5 دقائق</p>
            )}
          </div>

          {/* Weekly - Days Selection */}
          {localRecurrence.pattern === "weekly" && (
            <div>
              <Label className="text-xs text-gray-500 mb-2 block">أيام الأسبوع *</Label>
              <div className="grid grid-cols-4 gap-2">
                {DAYS_OF_WEEK.map((day) => (
                  <Button
                    key={day.key}
                    type="button"
                    variant={(localRecurrence.days_of_week || []).includes(day.key) ? "default" : "outline"}
                    onClick={() => !isViewMode && toggleDayOfWeek(day.key)}
                    disabled={isViewMode}
                    className="btn-primary-hover"
                  >
                    {day.fullLabel}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Monthly - Day of Month */}
          {localRecurrence.pattern === "monthly" && (
            <div>
              <Label className="text-xs text-gray-500 mb-2 block">يوم الشهر *</Label>
              <Select
                value={String(localRecurrence.day_of_month)}
                onValueChange={(val) => handleChange("day_of_month", parseInt(val))}
                disabled={isViewMode}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end" className="max-h-64">
                  <SelectItem value="0">آخر يوم في الشهر</SelectItem>
                  {Array.from({length: 31}, (_, i) => i + 1).map(day => (
                    <SelectItem key={day} value={String(day)}>
                      {day}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {localRecurrence.day_of_month > 28 && localRecurrence.day_of_month !== 0 && (
                <p className="text-xs text-amber-600 mt-2">
                  ⚠️ في الأشهر التي لا تحتوي على {localRecurrence.day_of_month} يوم، سيتم التكرار في آخر يوم من الشهر
                </p>
              )}
              {localRecurrence.day_of_month === 0 && (
                <p className="text-xs text-green-600 mt-2">
                  ✓ سيتم التكرار في آخر يوم من كل شهر (28، 29، 30، أو 31 حسب الشهر)
                </p>
              )}
            </div>
          )}

          {/* End Date and Time */}
          <div>
            <Label className="text-xs text-gray-500 mb-2 block">تاريخ ووقت الانتهاء (اختياري)</Label>
            <div>
              <Input
                type="datetime-local"
                value={localRecurrence.end_date ? (() => {
                  const date = new Date(localRecurrence.end_date);
                  const year = date.getFullYear();
                  const month = String(date.getMonth() + 1).padStart(2, '0');
                  const day = String(date.getDate()).padStart(2, '0');
                  const hours = String(date.getHours()).padStart(2, '0');
                  const minutes = String(date.getMinutes()).padStart(2, '0');
                  return `${year}-${month}-${day}T${hours}:${minutes}`;
                })() : ""}
                onChange={(e) => {
                  if (e.target.value) {
                    const localDate = new Date(e.target.value);
                    handleChange("end_date", localDate.toISOString());
                  } else {
                    handleChange("end_date", "");
                  }
                }}
                className="w-full"
                disabled={isViewMode}
              />
              <p className="text-xs text-gray-500 mt-1">
                سيتوقف توليد المهام بعد هذا التاريخ
              </p>
            </div>
          </div>

          {/* Summary */}
          {localRecurrence.enabled && (
            <div className="p-3 bg-teal-50 rounded-lg border border-teal-200">
              <p className="text-sm text-teal-700">{getRecurrenceSummary()}</p>
            </div>
          )}
        </div>
      )}

      {/* التواريخ القادمة للتوليد */}
      {localRecurrence.enabled && localRecurrence.start_date && upcomingDates.length > 0 && (
        <div className="mt-6 border-t pt-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-semibold text-gray-700 flex items-center gap-2">
              <CalendarIcon className="w-4 h-4" />
              التواريخ القادمة للتوليد التلقائي
            </h4>
            {!isViewMode && (
              <Button
                type="button"
                onClick={handleGenerateNow}
                className="bg-black hover:bg-gray-800 text-white text-xs h-7 px-3"
              >
                <PlayCircle className="w-3.5 h-3.5 ml-1.5" />
                توليد فوري الآن
              </Button>
            )}
          </div>
          
          <Tabs defaultValue="all" dir="rtl">
            <TabsList className="bg-gray-100 mb-3 grid grid-cols-5">
              <TabsTrigger value="all" className="data-[state=active]:bg-teal-600 data-[state=active]:text-white">
                الكل ({upcomingDates.length})
              </TabsTrigger>
              <TabsTrigger value="generated" className="data-[state=active]:bg-teal-600 data-[state=active]:text-white">
                مولدة ({upcomingDates.filter(d => d.isGenerated).length})
              </TabsTrigger>
              <TabsTrigger value="upcoming" className="data-[state=active]:bg-teal-600 data-[state=active]:text-white">
                قادمة ({upcomingDates.filter(d => !d.isPast && !d.isGenerated && !d.isSkipped).length})
              </TabsTrigger>
              <TabsTrigger value="skipped" className="data-[state=active]:bg-teal-600 data-[state=active]:text-white">
                متخطاة ({upcomingDates.filter(d => d.isSkipped).length})
              </TabsTrigger>
              <TabsTrigger value="past" className="data-[state=active]:bg-teal-600 data-[state=active]:text-white">
                فاتت ({upcomingDates.filter(d => d.isPast && !d.isGenerated && !d.isSkipped).length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="mt-0">
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {upcomingDates.map((dateObj, index) => (
                  <div
                    key={index}
                    className={`flex items-center justify-between p-3 rounded-lg border-2 ${
                      dateObj.isGenerated ? 'bg-green-50 border-green-300' : 
                      dateObj.isSkipped ? 'bg-red-50 border-red-300' :
                      dateObj.isOverridden ? 'bg-amber-50 border-amber-300' :
                      dateObj.isPast ? 'bg-gray-100 border-gray-300' : 'bg-white border-gray-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 bg-gradient-to-br rounded-lg flex items-center justify-center text-white font-bold ${
                        dateObj.isGenerated ? 'from-green-500 to-green-600' : 
                        dateObj.isSkipped ? 'from-red-500 to-red-600' :
                        dateObj.isOverridden ? 'from-amber-500 to-amber-600' :
                        'from-teal-500 to-teal-600'
                      }`}>
                        {index + 1}
                      </div>
                      <div>
                        <div className="font-semibold text-gray-900 whitespace-nowrap">
                          {formatDateTime(dateObj.display)}
                        </div>
                        <div className="flex gap-1 mt-1 flex-wrap">
                          {dateObj.isGenerated && (
                            <Badge className="bg-green-600 text-white text-xs">
                              <CheckCircle2 className="w-3 h-3 ml-1" />
                              تم التوليد
                            </Badge>
                          )}
                          {dateObj.isSkipped && (
                            <Badge className="bg-red-600 text-white text-xs">
                              <Ban className="w-3 h-3 ml-1" />
                              متخطى
                            </Badge>
                          )}
                          {dateObj.isSkipped && dateObj.skipInfo && (
                            <div className="text-xs text-gray-600 mt-1 space-y-0.5">
                              <p>السبب: {dateObj.skipInfo.reason}</p>
                              {dateObj.skipInfo.skipped_by_name && (
                                <p>⚬ مدير النظام: {dateObj.skipInfo.skipped_by_name}</p>
                              )}
                              {dateObj.skipInfo.skipped_at && (
                                <p className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {formatDateTime(dateObj.skipInfo.skipped_at)}
                                </p>
                              )}
                            </div>
                          )}
                          {dateObj.isOverridden && (
                            <Badge className="bg-amber-600 text-white text-xs">
                              <Edit2 className="w-3 h-3 ml-1" />
                              معدل
                            </Badge>
                          )}
                          {dateObj.isOverridden && dateObj.originalDate && (
                            <div className="text-xs text-gray-600 mt-1">
                              <p className="text-teal-600">تم التعديل من: {formatDateTime(dateObj.originalDate)}</p>
                            </div>
                          )}
                          {!dateObj.isGenerated && !dateObj.isSkipped && dateObj.isPast && (
                            <Badge className="bg-gray-500 text-white text-xs">
                              <Clock className="w-3 h-3 ml-1" />
                              فات موعده
                            </Badge>
                          )}
                          {!dateObj.isGenerated && !dateObj.isSkipped && !dateObj.isPast && !dateObj.isOverridden && (
                            <Badge className="bg-blue-500 text-white text-xs">قادم</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    {!isViewMode && !dateObj.isGenerated && (
                      <div className="flex gap-1.5">
                        {dateObj.isSkipped ? (
                          <Button type="button" className="bg-green-600 hover:bg-green-700 text-white h-7 px-3 text-xs" onClick={() => handleCancelSkip(dateObj.originalDate)} title="إلغاء التخطي">
                            <CheckCircle2 className="w-3.5 h-3.5 ml-1" />
                            إلغاء التخطي
                          </Button>
                        ) : (
                          <>
                            <Button type="button" className="bg-black hover:bg-gray-800 text-white h-7 w-7 p-0" onClick={handleGenerateNow} title="توليد">
                              <PlayCircle className="w-3.5 h-3.5" />
                            </Button>
                            <Button type="button" className="bg-teal-600 hover:bg-teal-700 text-white h-7 w-7 p-0" onClick={() => handleEditDate(index)} title="تعديل">
                              <Edit2 className="w-3.5 h-3.5" />
                            </Button>
                            <Button type="button" className="bg-red-600 hover:bg-red-700 text-white h-7 w-7 p-0" onClick={() => handleSkipDate(index)} title="تخطي">
                              <Ban className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="generated" className="mt-0">
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {upcomingDates.filter(d => d.isGenerated).map((dateObj) => {
                  const originalIndex = upcomingDates.indexOf(dateObj);
                  return (
                    <div
                      key={originalIndex}
                      className="flex items-center justify-between p-3 rounded-lg border-2 bg-green-50 border-green-300"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-green-600 rounded-lg flex items-center justify-center text-white font-bold">
                          {originalIndex + 1}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900 whitespace-nowrap">
                            {formatDateTime(dateObj.display)}
                          </div>
                          <Badge className="bg-green-600 text-white text-xs mt-1">
                            <CheckCircle2 className="w-3 h-3 ml-1" />
                            تم التوليد
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {upcomingDates.filter(d => d.isGenerated).length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <CalendarIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>لا توجد مهام مولدة بعد</p>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="upcoming" className="mt-0">
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {upcomingDates.filter(d => !d.isPast && !d.isGenerated && !d.isSkipped).map((dateObj) => {
                  const originalIndex = upcomingDates.indexOf(dateObj);
                  return (
                    <div
                      key={originalIndex}
                      className={`flex items-center justify-between p-3 rounded-lg border-2 ${
                        dateObj.isOverridden ? 'bg-amber-50 border-amber-300' : 'bg-white border-gray-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 bg-gradient-to-br rounded-lg flex items-center justify-center text-white font-bold ${
                          dateObj.isOverridden ? 'from-amber-500 to-amber-600' : 'from-teal-500 to-teal-600'
                        }`}>
                          {originalIndex + 1}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900 whitespace-nowrap">
                            {formatDateTime(dateObj.display)}
                          </div>
                          <div className="flex gap-1 mt-1">
                            {dateObj.isOverridden && (
                              <Badge className="bg-amber-600 text-white text-xs">
                                <Edit2 className="w-3 h-3 ml-1" />
                                معدل
                              </Badge>
                            )}
                            {dateObj.isOverridden && dateObj.originalDate && (
                              <div className="text-xs text-gray-600 mt-1">
                                <p className="text-teal-600">تم التعديل من: {formatDateTime(dateObj.originalDate)}</p>
                              </div>
                            )}
                            {!dateObj.isOverridden && (
                              <Badge className="bg-blue-500 text-white text-xs">قادم</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      {!isViewMode && (
                        <div className="flex gap-1.5">
                          <Button type="button" className="bg-black hover:bg-gray-800 text-white h-7 w-7 p-0" onClick={handleGenerateNow} title="توليد">
                            <PlayCircle className="w-3.5 h-3.5" />
                          </Button>
                          <Button type="button" className="bg-teal-600 hover:bg-teal-700 text-white h-7 w-7 p-0" onClick={() => handleEditDate(originalIndex)} title="تعديل">
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button type="button" className="bg-red-600 hover:bg-red-700 text-white h-7 w-7 p-0" onClick={() => handleSkipDate(originalIndex)} title="تخطي">
                            <Ban className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
                {upcomingDates.filter(d => !d.isPast && !d.isGenerated && !d.isSkipped).length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <CalendarIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>لا توجد تواريخ قادمة</p>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="skipped" className="mt-0">
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {upcomingDates.filter(d => d.isSkipped).map((dateObj) => {
                  const originalIndex = upcomingDates.indexOf(dateObj);
                  return (
                    <div key={originalIndex} className="flex items-center justify-between p-3 rounded-lg border-2 bg-red-50 border-red-300">
                      <div className="flex items-center gap-3 flex-1">
                        <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-red-600 rounded-lg flex items-center justify-center text-white font-bold">
                          {originalIndex + 1}
                        </div>
                        <div className="flex-1">
                          <div className="font-semibold text-gray-900 whitespace-nowrap">{formatDateTime(dateObj.originalDate)}</div>
                          <Badge className="bg-red-600 text-white text-xs mt-1">
                            <Ban className="w-3 h-3 ml-1" />
                            متخطى
                          </Badge>
                          {dateObj.skipInfo && (
                            <div className="text-xs text-gray-600 mt-2 space-y-0.5">
                              <p>السبب: {dateObj.skipInfo.reason}</p>
                              {dateObj.skipInfo.skipped_by_name && (
                                <p>⚬ مدير النظام: {dateObj.skipInfo.skipped_by_name}</p>
                              )}
                              {dateObj.skipInfo.skipped_at && (
                                <p className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {formatDateTime(dateObj.skipInfo.skipped_at)}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      {!isViewMode && (
                        <Button type="button" className="bg-green-600 hover:bg-green-700 text-white h-7 px-3 text-xs" onClick={() => handleCancelSkip(dateObj.originalDate)} title="إلغاء التخطي">
                          <CheckCircle2 className="w-3.5 h-3.5 ml-1" />
                          إلغاء التخطي
                        </Button>
                      )}
                    </div>
                  );
                })}
                {upcomingDates.filter(d => d.isSkipped).length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <Ban className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>لا توجد تواريخ متخطاة</p>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="past" className="mt-0">
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {upcomingDates.filter(d => d.isPast && !d.isGenerated && !d.isSkipped).map((dateObj) => {
                  const originalIndex = upcomingDates.indexOf(dateObj);
                  return (
                    <div key={originalIndex} className="flex items-center justify-between p-3 rounded-lg border-2 bg-gray-100 border-gray-300">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-gray-400 to-gray-500 rounded-lg flex items-center justify-center text-white font-bold">
                          {originalIndex + 1}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900 whitespace-nowrap">{formatDateTime(dateObj.display)}</div>
                          <Badge className="bg-gray-500 text-white text-xs mt-1">
                            <Clock className="w-3 h-3 ml-1" />
                            فات موعده
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {upcomingDates.filter(d => d.isPast && !d.isGenerated && !d.isSkipped).length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <CalendarIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>لا توجد تواريخ فاتت</p>
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      )}

      {/* جدول المهام المولّدة فعلاً - يظهر في وضع التعديل فقط */}
      {taskId && localRecurrence.enabled && (
        <div className="mt-6 border-t pt-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-semibold text-gray-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              المهام المولّدة من هذا القالب
              <Badge className="bg-green-100 text-green-700 text-xs">{generatedTasks.length}</Badge>
            </h4>
          </div>
          <GeneratedTasksTable templateTaskId={taskId} upcomingDates={upcomingDates} />
        </div>
      )}

      {/* View Mode Summary */}
      {isViewMode && localRecurrence.enabled && (
        <div className="mt-3 p-3 bg-gray-50 rounded-lg">
          <p className="text-sm text-gray-700">{getRecurrenceSummary()}</p>
          {localRecurrence.end_date && (
            <p className="text-xs text-gray-500 mt-1">ينتهي في: {localRecurrence.end_date}</p>
          )}
        </div>
      )}

      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>تعديل موعد التوليد</DialogTitle>
            <DialogDescription>قم بتحديد التاريخ والوقت الجديد لتوليد المهمة</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="text-sm mb-2 block">التاريخ والوقت الجديد</Label>
              <Input type="datetime-local" value={newDateTime} onChange={(e) => setNewDateTime(e.target.value)} className="w-full" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowEditDialog(false)}>إلغاء</Button>
            <Button type="button" onClick={confirmEditDate} className="bg-teal-600 hover:bg-teal-700">حفظ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showSkipDialog} onOpenChange={setShowSkipDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>تخطي التاريخ</DialogTitle>
            <DialogDescription>يرجى إدخال سبب تخطي هذا التاريخ</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="text-sm mb-2 block">سبب التخطي *</Label>
              <Textarea value={skipReason} onChange={(e) => setSkipReason(e.target.value)} placeholder="اكتب سبب تخطي هذا التاريخ..." className="w-full" rows={4} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowSkipDialog(false)}>إلغاء</Button>
            <Button type="button" onClick={confirmSkipDate} className="bg-red-600 hover:bg-red-700 text-white">تخطي</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}