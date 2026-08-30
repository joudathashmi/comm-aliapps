import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Calendar, X, Edit2, CalendarOff, CalendarCheck, AlertCircle, ExternalLink, User, Clock as ClockIcon, Clock } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export default function UpcomingGenerationDates({
  recurrencePattern,
  startDate,
  endDate,
  skippedDates = [],
  overriddenDates = [],
  onSkippedDatesChange,
  onOverriddenDatesChange,
  automatedRequestId,
  onGenerateNow,
  manuallyGeneratedDates = []
}) {
  const { toast } = useToast();
  const [editingDate, setEditingDate] = useState(null);
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [newDateTime, setNewDateTime] = useState("");

  const [skipDialogOpen, setSkipDialogOpen] = useState(false);
  const [skipDateTarget, setSkipDateTarget] = useState(null);
  const [skipReason, setSkipReason] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [activeFilter, setActiveFilter] = useState("all"); // all, generated, upcoming, skipped, missed, rescheduled
  const [wasSkipped, setWasSkipped] = useState(false);
  const [generateConfirmOpen, setGenerateConfirmOpen] = useState(false);
  const [generateTargetDate, setGenerateTargetDate] = useState(null);

  // جلب المستخدم الحالي
  React.useEffect(() => {
    const fetchUser = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
      } catch (error) {
        console.error('Error fetching user:', error);
      }
    };
    fetchUser();
  }, []);

  // جلب الطلبات المرتبطة بهذا القالب
  const { data: generatedRequests = [] } = useQuery({
    queryKey: ['generated-requests', automatedRequestId],
    queryFn: async () => {
      if (!automatedRequestId) return [];
      const requests = await base44.entities.Request.list();
      return requests.filter(r => r.automated_request_id === automatedRequestId);
    },
    enabled: !!automatedRequestId
  });



  // حساب التواريخ القادمة - جميع التواريخ + المولدة يدوياً
  const upcomingDates = useMemo(() => {
    if (!recurrencePattern?.type || !startDate) return [];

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
    let current = new Date(startDate).toISOString();
    const endLimit = endDate ? new Date(endDate).getTime() : null;
    const now = new Date();
    const maxCount = 1000; // حد أقصى للأمان

    for (let i = 0; i < maxCount; i++) {
      if (endLimit && new Date(current).getTime() > endLimit) break;

      // التحقق من وجود تعديل على هذا التاريخ
      const override = overriddenDates.find(o => o.original_date === current);
      const displayDate = override ? override.new_date : current;

      // البحث عن طلب تم توليده في هذا التاريخ المحدد
      const generatedRequest = generatedRequests.find(req => {
        // نطابق بناءً على التاريخ الأصلي (current) أو المعدل (displayDate)

        // المطابقة مع original_scheduled_date (للطلبات الجديدة)
        if (req.original_scheduled_date) {
          const originalStr = new Date(req.original_scheduled_date).toISOString();
          const currentOriginalStr = new Date(current).toISOString();
          if (originalStr.substring(0, 16) === currentOriginalStr.substring(0, 16)) {
            return true;
          }
        }

        // المطابقة مع scheduled_generation_date (للطلبات القديمة وكـ fallback)
        if (req.scheduled_generation_date) {
          const scheduledStr = new Date(req.scheduled_generation_date).toISOString();

          // نطابق مع التاريخ المعدل (displayDate) إذا كان معدلاً
          const displayStr = new Date(displayDate).toISOString();
          if (scheduledStr.substring(0, 16) === displayStr.substring(0, 16)) {
            return true;
          }

          // نطابق أيضاً مع التاريخ الأصلي (current) كـ fallback
          const currentStr = new Date(current).toISOString();
          if (scheduledStr.substring(0, 16) === currentStr.substring(0, 16)) {
            return true;
          }
        }

        return false;
      });

      // البحث عن معلومات التخطي
      const skipInfo = skippedDates.find(skip => {
        const skipDate = typeof skip === 'string' ? skip : skip.date;
        return new Date(skipDate).toISOString().substring(0, 19) === new Date(current).toISOString().substring(0, 19);
      });

      // تحديد إذا كان التاريخ في الماضي أو سيتم توليده قريباً
      const displayDateObj = new Date(displayDate);
      const isPast = displayDateObj < now;
      const timeDiffMinutes = (displayDateObj - now) / (1000 * 60);
      const isGeneratingSoon = !isPast && timeDiffMinutes <= 1 && timeDiffMinutes >= 0;

      dates.push({
        original: current,
        display: displayDate,
        isSkipped: !!skipInfo,
        skipInfo: skipInfo,
        isOverridden: !!override,
        generatedRequest: generatedRequest,
        isPast: isPast,
        isGeneratingSoon: isGeneratingSoon,
        isManuallyGenerated: false
      });

      current = calculateNextDate(recurrencePattern, current);
    }

    // إعادة ترتيب التواريخ حسب displayDate (التاريخ الفعلي بعد التعديل)
    return dates.sort((a, b) => new Date(a.display) - new Date(b.display));
    }, [recurrencePattern, startDate, endDate, skippedDates, overriddenDates, generatedRequests]);

  const handleOpenSkipDialog = (dateStr) => {
    setSkipDateTarget(dateStr);
    setSkipReason("");
    setSkipDialogOpen(true);
  };

  const handleConfirmSkip = async () => {
    if (!skipDateTarget || !skipReason.trim()) return;

    const skipObject = {
      date: skipDateTarget,
      reason: skipReason.trim(),
      skipped_by: currentUser?.email || '',
      skipped_by_name: currentUser?.display_name || currentUser?.full_name || currentUser?.email || '',
      skipped_at: new Date().toISOString()
    };

    const updatedSkipped = [...skippedDates, skipObject];
    
    // تحديث state المحلي أولاً
    onSkippedDatesChange(updatedSkipped);
    
    // حفظ فوري في قاعدة البيانات إذا كان في وضع التعديل
    if (automatedRequestId) {
      try {
        await base44.entities.AutomatedRequest.update(automatedRequestId, {
          skipped_dates: updatedSkipped
        });
        
        toast({ 
          title: "تم الحفظ ✓", 
          description: "تم تخطي التاريخ بنجاح" 
        });
      } catch (error) {
        console.error('Error saving skip:', error);
        toast({ 
          title: "خطأ", 
          description: "حدث خطأ في حفظ التخطي", 
          variant: "destructive" 
        });
      }
    } else {
      toast({ 
        title: "تم التخطي ✓", 
        description: "سيتم حفظ التخطي عند الضغط على زر الإنشاء" 
      });
    }
    
    setSkipDialogOpen(false);
    setSkipDateTarget(null);
    setSkipReason("");
  };

  const handleCancelSkip = async (dateStr) => {
    // إزالة التخطي
    const filtered = skippedDates.filter(skip => {
      const skipDate = typeof skip === 'string' ? skip : skip.date;
      return new Date(skipDate).toISOString().substring(0, 19) !== new Date(dateStr).toISOString().substring(0, 19);
    });
    
    // تحديث state المحلي أولاً
    onSkippedDatesChange(filtered);
    
    // حفظ فوري في قاعدة البيانات إذا كان في وضع التعديل
    if (automatedRequestId) {
      try {
        await base44.entities.AutomatedRequest.update(automatedRequestId, {
          skipped_dates: filtered
        });
        
        toast({ 
          title: "تم الحفظ ✓", 
          description: "تم إلغاء التخطي بنجاح" 
        });
      } catch (error) {
        console.error('Error canceling skip:', error);
        toast({ 
          title: "خطأ", 
          description: "حدث خطأ في إلغاء التخطي", 
          variant: "destructive" 
        });
      }
    } else {
      toast({ 
        title: "تم الإلغاء ✓", 
        description: "سيتم حفظ الإلغاء عند الضغط على زر الإنشاء" 
      });
    }
  };





  // دمج التواريخ المولدة يدوياً مع التواريخ المخطط لها
  const allDates = React.useMemo(() => {
    const combined = [...upcomingDates];
    
    // إضافة التواريخ المولدة يدوياً
    manuallyGeneratedDates.forEach(manual => {
      combined.push({
        original: manual.date,
        display: manual.date,
        isSkipped: false,
        skipInfo: null,
        isOverridden: false,
        generatedRequest: generatedRequests.find(r => r.id === manual.request_id),
        isPast: new Date(manual.date) < new Date(),
        isManuallyGenerated: true,
        manualGenerationInfo: manual
      });
    });
    
    // ترتيب حسب التاريخ
    return combined.sort((a, b) => new Date(a.display) - new Date(b.display));
  }, [upcomingDates, manuallyGeneratedDates, generatedRequests]);

  // حساب الإحصائيات
  const stats = React.useMemo(() => {
    const total = allDates.length;
    const generated = allDates.filter(d => !!d.generatedRequest && !d.isSkipped).length;
    const upcoming = allDates.filter(d => !d.isPast && !d.isSkipped && !d.generatedRequest).length;
    const skipped = allDates.filter(d => d.isSkipped).length;
    const missed = allDates.filter(d => d.isPast && !d.isSkipped && !d.generatedRequest && !d.isManuallyGenerated).length;
    const rescheduled = allDates.filter(d => d.isOverridden && !d.isSkipped).length;
    const manuallyGenerated = allDates.filter(d => d.isManuallyGenerated && !d.isSkipped).length;
    const completionRate = total > 0 ? Math.round((generated / total) * 100) : 0;

    return { total, generated, upcoming, skipped, missed, rescheduled, manuallyGenerated, completionRate };
  }, [allDates]);

  // فلترة التواريخ بناءً على الفلتر النشط
  const filteredDates = React.useMemo(() => {
    switch (activeFilter) {
      case 'generated':
        return allDates.filter(d => !!d.generatedRequest && !d.isSkipped);
      case 'upcoming':
        return allDates.filter(d => !d.isPast && !d.isSkipped && !d.generatedRequest);
      case 'skipped':
        return allDates.filter(d => d.isSkipped);
      case 'missed':
        return allDates.filter(d => d.isPast && !d.isSkipped && !d.generatedRequest && !d.isManuallyGenerated);
      case 'rescheduled':
        return allDates.filter(d => d.isOverridden && !d.isSkipped);
      case 'manual':
        return allDates.filter(d => d.isManuallyGenerated && !d.isSkipped);
      default:
        return allDates;
    }
  }, [allDates, activeFilter]);

  const handleEditDate = (dateStr, isReschedule = false, fromSkipped = false) => {
    const date = new Date(dateStr);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    setNewDateTime(`${year}-${month}-${day}T${hours}:${minutes}`);
    setEditingDate(dateStr);
    setIsRescheduling(isReschedule);
    setWasSkipped(fromSkipped);
  };

  const handleSaveEdit = async () => {
    if (!newDateTime) return;

    // تحويل من datetime-local (بتوقيت السعودية) إلى UTC
    const newDateISO = new Date(newDateTime + '+03:00').toISOString();
    const now = new Date();
    
    // إذا كانت إعادة جدولة، تحقق أن التاريخ الجديد في المستقبل
    if (isRescheduling && new Date(newDateISO) <= now) {
      toast({ 
        title: "خطأ في التاريخ", 
        description: "يجب اختيار تاريخ مستقبلي عند إعادة الجدولة", 
        variant: "destructive" 
      });
      return;
    }
    
    // إزالة أي تعديل سابق لنفس التاريخ
    const filtered = overriddenDates.filter(o => o.original_date !== editingDate);
    
    // إضافة التعديل الجديد
    const updatedOverrides = [
      ...filtered,
      { 
        original_date: editingDate, 
        new_date: newDateISO,
        was_skipped: wasSkipped
      }
    ];
    
    // تحديث state المحلي أولاً
    onOverriddenDatesChange(updatedOverrides);
    
    // حفظ فوري في قاعدة البيانات فقط إذا كان القالب موجود (في وضع التعديل)
    // في وضع الإنشاء (automatedRequestId = null)، التعديلات تُحفظ عند الضغط على زر الإنشاء
    if (automatedRequestId) {
      try {
        // جلب القالب الحالي
        const currentTemplate = await base44.entities.AutomatedRequest.filter({ id: automatedRequestId }).then(r => r[0]);
        
        if (currentTemplate) {
          // إذا كان التعديل على next_generation_date الحالي، نحدثه مباشرة
          const isNextGenDate = new Date(currentTemplate.next_generation_date).toISOString().substring(0, 19) 
            === new Date(editingDate).toISOString().substring(0, 19);
          
          const updateData = {
            overridden_dates: updatedOverrides
          };
          
          if (isNextGenDate) {
            updateData.next_generation_date = newDateISO;
          }
          
          await base44.entities.AutomatedRequest.update(automatedRequestId, updateData);
          
          toast({ 
            title: "تم الحفظ ✓", 
            description: "تم حفظ التعديل وسيتم التوليد في الموعد الجديد" 
          });
        }
      } catch (error) {
        console.error('Error saving override:', error);
        toast({ 
          title: "تحذير", 
          description: "حدث خطأ في الحفظ - يرجى المحاولة مرة أخرى", 
          variant: "destructive" 
        });
        return; // لا نغلق الـ dialog إذا فشل الحفظ
      }
    } else {
      // في وضع الإنشاء، نعطي تنبيه للمستخدم
      toast({ 
        title: "تم التعديل ✓", 
        description: "سيتم حفظ التعديل عند الضغط على زر الإنشاء" 
      });
    }
    
    setEditingDate(null);
    setNewDateTime("");
    setIsRescheduling(false);
    setWasSkipped(false);
  };

  const handleCancelOverride = async (dateStr) => {
    const updatedOverrides = overriddenDates.filter(o => o.original_date !== dateStr);
    
    // تحديث state المحلي أولاً
    onOverriddenDatesChange(updatedOverrides);
    
    // حفظ فوري في قاعدة البيانات
    if (automatedRequestId) {
      try {
        const currentTemplate = await base44.entities.AutomatedRequest.filter({ id: automatedRequestId }).then(r => r[0]);
        
        if (currentTemplate) {
          // إذا كان الإلغاء على next_generation_date الحالي، نعيده للأصلي
          const currentOverride = overriddenDates.find(o => o.original_date === dateStr);
          const isNextGenDate = currentOverride && 
            new Date(currentTemplate.next_generation_date).toISOString().substring(0, 19) 
            === new Date(currentOverride.new_date).toISOString().substring(0, 19);
          
          const updateData = {
            overridden_dates: updatedOverrides
          };
          
          if (isNextGenDate) {
            updateData.next_generation_date = dateStr;
          }
          
          await base44.entities.AutomatedRequest.update(automatedRequestId, updateData);
          
          toast({ 
            title: "تم الحفظ ✓", 
            description: "تم إلغاء التعديل وإعادة التاريخ للأصلي" 
          });
        }
      } catch (error) {
        console.error('Error canceling override:', error);
        toast({ 
          title: "خطأ", 
          description: "حدث خطأ في إلغاء التعديل", 
          variant: "destructive" 
        });
      }
    } else {
      toast({ 
        title: "تم الإلغاء ✓", 
        description: "سيتم حفظ الإلغاء عند الضغط على زر الإنشاء" 
      });
    }
  };

  const formatDateTime = (dateStr) => {
    try {
      const date = new Date(dateStr);
      
      // استخدام toLocaleString مع timezone السعودية
      const options = {
        timeZone: 'Asia/Riyadh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      };
      
      const parts = new Intl.DateTimeFormat('en-US', options).formatToParts(date);
      
      const year = parts.find(p => p.type === 'year').value;
      const month = parts.find(p => p.type === 'month').value;
      const day = parts.find(p => p.type === 'day').value;
      const hour = parts.find(p => p.type === 'hour').value;
      const minute = parts.find(p => p.type === 'minute').value;
      const second = parts.find(p => p.type === 'second').value;
      const dayPeriod = parts.find(p => p.type === 'dayPeriod')?.value || '';
      
      // تحويل AM/PM إلى ص/م
      const arabicPeriod = dayPeriod === 'AM' ? 'ص' : 'م';
      
      return `${year}/${month}/${day} - ${hour}:${minute}:${second} ${arabicPeriod}`;
    } catch {
      return dateStr;
    }
  };

  if (upcomingDates.length === 0) {
    return (
      <Alert className="border-amber-300 bg-amber-50">
        <AlertCircle className="h-4 w-4 text-amber-600" />
        <AlertDescription className="text-amber-800">
          قم بتحديد إعدادات التكرار وتاريخ البدء أولاً لرؤية التواريخ القادمة
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <>
      <Card className="shadow-lg border-none">
        <CardHeader className="border-b bg-gradient-to-r from-green-50 to-white">
          <CardTitle className="flex items-center gap-2 mb-3">
            <CalendarCheck className="w-5 h-5" />
            التواريخ القادمة للتوليد التلقائي
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className={`text-sm px-3 py-1 font-semibold border rounded-md ${
                    stats.completionRate >= 75 ? 'bg-gradient-to-r from-green-100 to-green-50 text-green-800 border-green-300' :
                    stats.completionRate >= 50 ? 'bg-gradient-to-r from-yellow-100 to-yellow-50 text-yellow-800 border-yellow-300' :
                    stats.completionRate >= 25 ? 'bg-gradient-to-r from-orange-100 to-orange-50 text-orange-800 border-orange-300' :
                    'bg-gradient-to-r from-red-100 to-red-50 text-red-800 border-red-300'
                  }`}>
                    📈 {stats.completionRate}%
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>نسبة الإنجاز: {stats.generated} من {stats.total} تاريخ</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </CardTitle>

          {/* التبويبات للتصفية */}
          <div className="flex flex-wrap items-center gap-1 pt-3 border-t bg-gray-50 -mx-6 px-6 -mt-3 pb-3">
            <button
              onClick={() => setActiveFilter('all')}
              className={`text-sm px-4 py-2 font-medium transition-all border-b-2 ${
                activeFilter === 'all'
                  ? 'border-teal-600 text-teal-700 bg-white'
                  : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              الكل ({stats.total})
            </button>

            <button
              onClick={() => setActiveFilter('generated')}
              className={`text-sm px-4 py-2 font-medium transition-all border-b-2 ${
                activeFilter === 'generated'
                  ? 'border-teal-600 text-teal-700 bg-white'
                  : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              مولدة ({stats.generated})
            </button>

            <button
              onClick={() => setActiveFilter('upcoming')}
              className={`text-sm px-4 py-2 font-medium transition-all border-b-2 ${
                activeFilter === 'upcoming'
                  ? 'border-teal-600 text-teal-700 bg-white'
                  : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              قادمة ({stats.upcoming})
            </button>

            <button
              onClick={() => setActiveFilter('skipped')}
              className={`text-sm px-4 py-2 font-medium transition-all border-b-2 ${
                activeFilter === 'skipped'
                  ? 'border-teal-600 text-teal-700 bg-white'
                  : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              متخطاة ({stats.skipped})
            </button>

            {stats.missed > 0 && (
              <button
                onClick={() => setActiveFilter('missed')}
                className={`text-sm px-4 py-2 font-medium transition-all border-b-2 ${
                  activeFilter === 'missed'
                    ? 'border-teal-600 text-teal-700 bg-white'
                    : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                فاتت ({stats.missed})
              </button>
            )}

            {stats.rescheduled > 0 && (
              <button
                onClick={() => setActiveFilter('rescheduled')}
                className={`text-sm px-4 py-2 font-medium transition-all border-b-2 ${
                  activeFilter === 'rescheduled'
                    ? 'border-teal-600 text-teal-700 bg-white'
                    : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                معدلة ({stats.rescheduled})
              </button>
            )}
            {stats.manuallyGenerated > 0 && (
              <button
                onClick={() => setActiveFilter('manual')}
                className={`text-sm px-4 py-2 font-medium transition-all border-b-2 ${
                  activeFilter === 'manual'
                    ? 'border-teal-600 text-teal-700 bg-white'
                    : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                مولدة يدوياً ({stats.manuallyGenerated})
              </button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {activeFilter !== 'all' && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800">
                <span className="font-semibold">الفلتر النشط:</span> عرض {filteredDates.length} من {stats.total} تاريخ
                <button
                  onClick={() => setActiveFilter('all')}
                  className="mr-2 text-blue-600 hover:text-blue-800 underline"
                >
                  إلغاء الفلتر
                </button>
              </p>
            </div>
          )}
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {filteredDates.map((dateObj, index) => {
              const isGenerated = !!dateObj.generatedRequest;

              return (
              <div
                key={index}
                className={`flex items-center justify-between p-3 rounded-lg border-2 transition-all ${
                  dateObj.isSkipped
                    ? 'bg-red-50 border-red-300 opacity-60'
                    : dateObj.isManuallyGenerated
                    ? 'bg-purple-50 border-purple-300'
                    : dateObj.isPast && !isGenerated
                    ? 'bg-gray-100 border-gray-300 opacity-70'
                    : dateObj.isOverridden
                    ? 'bg-blue-50 border-blue-300'
                    : isGenerated
                    ? 'bg-green-50 border-green-300'
                    : 'bg-white border-gray-200 hover:border-teal-300'
                }`}
              >
                <div className="flex items-center gap-3 flex-1">
                  <div className={`w-10 h-10 bg-gradient-to-br rounded-lg flex items-center justify-center text-white font-bold ${
                    dateObj.isManuallyGenerated ? 'from-purple-500 to-purple-600' : isGenerated ? 'from-green-500 to-green-600' : 'from-teal-500 to-teal-600'
                  }`}>
                    {index + 1}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className={`font-semibold ${dateObj.isSkipped ? 'line-through text-red-600' : 'text-gray-900'}`}>
                        {formatDateTime(dateObj.display)}
                      </div>
                      {dateObj.isManuallyGenerated && (
                        <>
                          <Badge className="bg-purple-600 text-white text-xs flex items-center gap-1">
                            <User className="w-3 h-3" />
                            توليد يدوي
                          </Badge>
                          {dateObj.generatedRequest && (
                            <>
                              <Link 
                                to={createPageUrl("RequestDetails") + "?id=" + dateObj.generatedRequest.id}
                                className="flex items-center gap-1 text-xs text-purple-700 hover:text-purple-800 font-semibold bg-purple-100 px-2 py-1 rounded hover:bg-purple-200 transition-colors"
                              >
                                <span>#{dateObj.generatedRequest.request_number}</span>
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                              <Badge className={`text-xs ${
                                dateObj.generatedRequest.status === 'draft' ? 'bg-gray-100 text-gray-800' :
                                dateObj.generatedRequest.status === 'automated_generated' ? 'bg-purple-100 text-purple-800' :
                                dateObj.generatedRequest.status === 'returned_for_edit' ? 'bg-orange-100 text-orange-800' :
                                dateObj.generatedRequest.status === 'pending' ? 'bg-amber-100 text-amber-800' :
                                dateObj.generatedRequest.status === 'rejected' ? 'bg-red-100 text-red-800' :
                                dateObj.generatedRequest.status === 'cancelled' ? 'bg-gray-100 text-gray-800' :
                                dateObj.generatedRequest.status === 'financially_executed' ? 'bg-blue-100 text-blue-800' :
                                dateObj.generatedRequest.status === 'accounting_recorded' ? 'bg-purple-100 text-purple-800' :
                                dateObj.generatedRequest.status === 'completed' ? 'bg-teal-100 text-teal-800' :
                                'bg-purple-100 text-purple-800'
                              }`}>
                                {dateObj.generatedRequest.status === 'draft' ? 'مسودة' :
                                 dateObj.generatedRequest.status === 'automated_generated' ? 'تم التوليد' :
                                 dateObj.generatedRequest.status === 'returned_for_edit' ? 'معاد للتعديل' :
                                 dateObj.generatedRequest.status === 'pending' ? 'قيد الاعتماد' :
                                 dateObj.generatedRequest.status === 'rejected' ? 'مرفوض' :
                                 dateObj.generatedRequest.status === 'cancelled' ? 'ملغي' :
                                 dateObj.generatedRequest.status === 'financially_executed' ? 'تم التنفيذ المالي' :
                                 dateObj.generatedRequest.status === 'accounting_recorded' ? 'تم التقييد المحاسبي' :
                                 dateObj.generatedRequest.status === 'completed' ? 'مكتمل' :
                                 'تم التوليد'}
                              </Badge>
                            </>
                          )}
                        </>
                      )}
                      {!dateObj.isManuallyGenerated && isGenerated && !dateObj.isSkipped && (
                        <>
                          <Link 
                            to={createPageUrl("RequestDetails") + "?id=" + dateObj.generatedRequest.id}
                            className="flex items-center gap-1 text-xs text-green-700 hover:text-green-800 font-semibold bg-green-100 px-2 py-1 rounded hover:bg-green-200 transition-colors"
                          >
                            <span>#{dateObj.generatedRequest.request_number}</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                          <Badge className={`text-xs ${
                            dateObj.generatedRequest.status === 'draft' ? 'bg-gray-100 text-gray-800' :
                            dateObj.generatedRequest.status === 'automated_generated' ? 'bg-purple-100 text-purple-800' :
                            dateObj.generatedRequest.status === 'returned_for_edit' ? 'bg-orange-100 text-orange-800' :
                            dateObj.generatedRequest.status === 'pending' ? 'bg-amber-100 text-amber-800' :
                            dateObj.generatedRequest.status === 'rejected' ? 'bg-red-100 text-red-800' :
                            dateObj.generatedRequest.status === 'cancelled' ? 'bg-gray-100 text-gray-800' :
                            dateObj.generatedRequest.status === 'financially_executed' ? 'bg-blue-100 text-blue-800' :
                            dateObj.generatedRequest.status === 'accounting_recorded' ? 'bg-purple-100 text-purple-800' :
                            dateObj.generatedRequest.status === 'completed' ? 'bg-teal-100 text-teal-800' :
                            'bg-green-100 text-green-800'
                          }`}>
                            {dateObj.generatedRequest.status === 'draft' ? 'مسودة' :
                             dateObj.generatedRequest.status === 'automated_generated' ? 'تم التوليد' :
                             dateObj.generatedRequest.status === 'returned_for_edit' ? 'معاد للتعديل' :
                             dateObj.generatedRequest.status === 'pending' ? 'قيد الاعتماد' :
                             dateObj.generatedRequest.status === 'rejected' ? 'مرفوض' :
                             dateObj.generatedRequest.status === 'cancelled' ? 'ملغي' :
                             dateObj.generatedRequest.status === 'financially_executed' ? 'تم التنفيذ المالي' :
                             dateObj.generatedRequest.status === 'accounting_recorded' ? 'تم التقييد المحاسبي' :
                             dateObj.generatedRequest.status === 'completed' ? 'مكتمل' :
                             'تم التوليد'}
                          </Badge>
                        </>
                      )}
                      {!isGenerated && !dateObj.isSkipped && dateObj.isGeneratingSoon && !dateObj.isManuallyGenerated && (
                        <Badge className="bg-orange-500 text-white text-xs flex items-center gap-1 animate-pulse">
                          <ClockIcon className="w-3 h-3" />
                          سيتم التوليد الآن
                        </Badge>
                      )}
                      {!isGenerated && !dateObj.isSkipped && dateObj.isPast && !dateObj.isGeneratingSoon && !dateObj.isManuallyGenerated && (
                        <Badge className="bg-gray-500 text-white text-xs flex items-center gap-1">
                          <ClockIcon className="w-3 h-3" />
                          فات موعده
                        </Badge>
                      )}
                      {!isGenerated && !dateObj.isSkipped && !dateObj.isPast && !dateObj.isGeneratingSoon && !dateObj.isManuallyGenerated && (
                        <Badge className="bg-blue-500 text-white text-xs">
                          قادم
                        </Badge>
                      )}
                      {dateObj.isSkipped && (
                        <Badge className="bg-red-600 text-white text-xs">
                          تم تخطيه
                        </Badge>
                      )}
                    </div>
                    {dateObj.isManuallyGenerated && dateObj.manualGenerationInfo && (
                      <div className="mt-2 bg-purple-50 border border-purple-200 rounded p-2 space-y-1">
                        <Badge className="bg-purple-600 text-white text-xs">
                          توليد يدوي - خارج الجدول
                        </Badge>
                        <p className="text-xs text-purple-700 flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {dateObj.manualGenerationInfo.generated_by_name}
                        </p>
                        <p className="text-xs text-purple-600">
                          تم التوليد من خارج الجدول الزمني المخطط له
                        </p>
                      </div>
                    )}
                    {dateObj.isOverridden && (
                      <div className="text-xs text-blue-600 mt-1 flex items-center gap-2 flex-wrap">
                        <span>تم التعديل من: {formatDateTime(dateObj.original)}</span>
                        {overriddenDates.find(o => o.original_date === dateObj.original)?.was_skipped && (
                          <Badge className="bg-amber-100 text-amber-800 border border-amber-300 text-xs">
                            كان متخطى
                          </Badge>
                        )}
                      </div>
                    )}
                    {dateObj.isSkipped && dateObj.skipInfo && (
                      <div className="mt-2 bg-red-50 border border-red-200 rounded p-2 space-y-1">
                        <Badge className="bg-red-600 text-white text-xs">
                          تم تخطيه
                        </Badge>
                        <p className="text-xs text-red-800">
                          <span className="font-semibold">السبب:</span> {typeof dateObj.skipInfo === 'string' ? 'غير محدد' : dateObj.skipInfo.reason}
                        </p>
                        {typeof dateObj.skipInfo === 'object' && (
                          <>
                            <p className="text-xs text-red-700 flex items-center gap-1">
                              <User className="w-3 h-3" />
                              {dateObj.skipInfo.skipped_by_name}
                            </p>
                            <p className="text-xs text-red-600 flex items-center gap-1">
                              <ClockIcon className="w-3 h-3" />
                              {formatDateTime(dateObj.skipInfo.skipped_at)}
                            </p>
                          </>
                        )}
                      </div>
                    )}
                    {!dateObj.isSkipped && dateObj.isGeneratingSoon && !isGenerated && (
                      <div className="mt-2 bg-orange-50 border border-orange-200 rounded p-2">
                        <p className="text-xs text-orange-800 flex items-center gap-1">
                          <Clock className="w-3 h-3 animate-pulse" />
                          <span className="font-semibold">سيتم التوليد تلقائياً خلال دقيقة واحدة</span>
                        </p>
                      </div>
                    )}
                    {!dateObj.isSkipped && dateObj.isPast && !isGenerated && !dateObj.isGeneratingSoon && (
                      <div className="mt-2 bg-amber-50 border border-amber-200 rounded p-2">
                        <p className="text-xs text-amber-800 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          <span className="font-semibold">فات موعده -</span> أعد جدولته لموعد مستقبلي (سيولد تلقائياً) أو ولّده يدوياً الآن (يُنشأ فوراً)
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!isGenerated && !dateObj.isSkipped && !dateObj.isManuallyGenerated && !dateObj.isGeneratingSoon && onGenerateNow && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setGenerateTargetDate(dateObj.display);
                        setGenerateConfirmOpen(true);
                      }}
                      className="bg-green-600 hover:bg-green-700 text-white"
                    >
                      <Calendar className="w-4 h-4 ml-1" />
                      توليد
                    </Button>
                  )}

                  {dateObj.isOverridden && !dateObj.isSkipped && !isGenerated && !dateObj.isPast && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCancelOverride(dateObj.original)}
                      className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                    >
                      <X className="w-4 h-4 ml-1" />
                      إلغاء التعديل
                    </Button>
                  )}
                  
                  {!dateObj.isSkipped && !isGenerated && !dateObj.isGeneratingSoon && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEditDate(dateObj.original, dateObj.isPast || dateObj.isSkipped)}
                      className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                    >
                      <Edit2 className="w-4 h-4 ml-1" />
                      {(dateObj.isPast || dateObj.isSkipped) ? 'إعادة جدولة' : 'تعديل'}
                    </Button>
                  )}

                  {!isGenerated && !dateObj.isPast && !dateObj.isGeneratingSoon && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => dateObj.isSkipped ? handleCancelSkip(dateObj.original) : handleOpenSkipDialog(dateObj.original)}
                            className={dateObj.isSkipped ? 'text-green-600 hover:text-green-700 hover:bg-green-50' : 'text-red-600 hover:text-red-700 hover:bg-red-50'}
                          >
                            {dateObj.isSkipped ? (
                              <>
                                <CalendarCheck className="w-4 h-4 ml-1" />
                                إلغاء التخطي
                              </>
                            ) : (
                              <>
                                <CalendarOff className="w-4 h-4 ml-1" />
                                تخطي
                              </>
                            )}
                          </Button>
                        </TooltipTrigger>
                        {dateObj.isSkipped && dateObj.skipInfo && typeof dateObj.skipInfo === 'object' && (
                          <TooltipContent className="max-w-xs" dir="rtl">
                            <p className="text-xs font-semibold mb-1">تم التخطي بواسطة:</p>
                            <p className="text-xs">{dateObj.skipInfo.skipped_by_name}</p>
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </TooltipProvider>
                  )}
                  {!isGenerated && dateObj.isPast && dateObj.isSkipped && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        // إلغاء التخطي وفتح حوار إعادة الجدولة
                        handleCancelSkip(dateObj.original);
                        // تمرير معلومة أن التاريخ كان متخطى
                        handleEditDate(dateObj.original, true, true);
                      }}
                      className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                    >
                      <Edit2 className="w-4 h-4 ml-1" />
                      إعادة جدولة
                    </Button>
                  )}
                </div>
              </div>
            );
            })}
            </div>
            
            {/* زر توليد فوري - يظهر دائماً */}
            {onGenerateNow && (
              <div className="mt-4 pt-4 border-t">
                <Button
                  onClick={() => {
                    setGenerateTargetDate(new Date().toISOString());
                    setGenerateConfirmOpen(true);
                  }}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white"
                >
                  <Calendar className="w-4 h-4 ml-2" />
                  توليد فوري الآن (خارج الجدول المخطط)
                </Button>
                <p className="text-xs text-gray-500 mt-2 text-center">
                  يتم إنشاء طلب فوراً بتاريخ الوقت الحالي ويُسجل كتوليد يدوي
                </p>
              </div>
            )}
        </CardContent>
      </Card>

      {/* Dialog لتعديل التاريخ */}
      <Dialog open={!!editingDate} onOpenChange={() => { setEditingDate(null); setIsRescheduling(false); }}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit2 className="w-5 h-5" />
              {isRescheduling ? 'إعادة جدولة الموعد' : 'تعديل تاريخ التوليد'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div>
              <p className="text-sm text-gray-600 mb-2">التاريخ الأصلي:</p>
              <div className="bg-gray-100 p-3 rounded-lg font-semibold text-gray-900">
                {editingDate && formatDateTime(editingDate)}
              </div>
            </div>

            <div>
              <p className="text-sm text-gray-600 mb-2">التاريخ الجديد:</p>
              <Input
                type="datetime-local"
                value={newDateTime}
                onChange={(e) => setNewDateTime(e.target.value)}
                min={isRescheduling ? new Date().toISOString().slice(0, 16) : undefined}
                className="font-mono"
              />
              {isRescheduling && (
                <p className="text-xs text-amber-700 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  يجب اختيار تاريخ مستقبلي
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setEditingDate(null); setIsRescheduling(false); }}>
              إلغاء
            </Button>
            <Button onClick={async () => {
              if (!newDateTime) return;

              // تحويل من datetime-local (بتوقيت السعودية) إلى UTC
              const newDateISO = new Date(newDateTime + '+03:00').toISOString();
              const now = new Date();
              
              // إذا كانت إعادة جدولة، تحقق أن التاريخ الجديد في المستقبل
              if (isRescheduling && new Date(newDateISO) <= now) {
                toast({ 
                  title: "خطأ في التاريخ", 
                  description: "يجب اختيار تاريخ مستقبلي عند إعادة الجدولة", 
                  variant: "destructive" 
                });
                return;
              }

              // التحقق من عدم التكرار مع موعد آخر قادم
              const newDateStr = new Date(newDateISO).toISOString().substring(0, 16);
              const isDuplicate = allDates.some(d => {
                // تجاهل التاريخ الحالي قيد التعديل
                if (d.original === editingDate) return false;
                
                const displayDateStr = new Date(d.display).toISOString().substring(0, 16);
                return displayDateStr === newDateStr;
              });

              if (isDuplicate) {
                toast({ 
                  title: "خطأ في التاريخ", 
                  description: "هذا التاريخ موجود بالفعل في التواريخ القادمة - اختر تاريخاً مختلفاً", 
                  variant: "destructive" 
                });
                return;
              }
              
              // إزالة أي تعديل سابق لنفس التاريخ
              const filtered = overriddenDates.filter(o => o.original_date !== editingDate);
              
              // إضافة التعديل الجديد
              const updatedOverrides = [
                ...filtered,
                { 
                  original_date: editingDate, 
                  new_date: newDateISO,
                  was_skipped: wasSkipped
                }
              ];
              
              // تحديث state المحلي أولاً (في كل الحالات)
              onOverriddenDatesChange(updatedOverrides);
              
              // حفظ فوري في قاعدة البيانات فقط إذا كان القالب موجود (في وضع التعديل)
              if (automatedRequestId) {
                try {
                  const currentTemplate = await base44.entities.AutomatedRequest.filter({ id: automatedRequestId }).then(r => r[0]);
                  
                  if (currentTemplate) {
                    const isNextGenDate = new Date(currentTemplate.next_generation_date).toISOString().substring(0, 19) 
                      === new Date(editingDate).toISOString().substring(0, 19);
                    
                    const updateData = {
                      overridden_dates: updatedOverrides
                    };
                    
                    if (isNextGenDate) {
                      updateData.next_generation_date = newDateISO;
                    }
                    
                    await base44.entities.AutomatedRequest.update(automatedRequestId, updateData);
                    
                    toast({ 
                      title: "تم الحفظ ✓", 
                      description: "تم حفظ التعديل وسيتم التوليد في الموعد الجديد" 
                    });
                  }
                } catch (error) {
                  console.error('Error saving override:', error);
                  toast({ 
                    title: "تحذير", 
                    description: "حدث خطأ في الحفظ - يرجى المحاولة مرة أخرى", 
                    variant: "destructive" 
                  });
                  return;
                }
              } else {
                toast({ 
                  title: "تم التعديل ✓", 
                  description: "سيتم حفظ التعديل عند الضغط على زر الإنشاء" 
                });
              }
              
              setEditingDate(null);
              setNewDateTime("");
              setIsRescheduling(false);
              setWasSkipped(false);
            }} disabled={!newDateTime} className="bg-blue-600 hover:bg-blue-700">
              {isRescheduling ? 'حفظ الجدولة' : 'حفظ التعديل'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog لتخطي التاريخ مع السبب */}
      <Dialog open={skipDialogOpen} onOpenChange={setSkipDialogOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarOff className="w-5 h-5 text-red-600" />
              تخطي تاريخ التوليد
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div>
              <p className="text-sm text-gray-600 mb-2">التاريخ المراد تخطيه:</p>
              <div className="bg-red-50 border border-red-200 p-3 rounded-lg font-semibold text-red-900">
                {skipDateTarget && formatDateTime(skipDateTarget)}
              </div>
            </div>

            <div>
              <p className="text-sm text-gray-700 mb-2 font-semibold">
                سبب التخطي: <span className="text-red-600">*</span>
              </p>
              <Textarea
                placeholder="مثال: إجازة رسمية، عطلة، إيقاف مؤقت..."
                value={skipReason}
                onChange={(e) => setSkipReason(e.target.value)}
                className="min-h-24"
                dir="rtl"
              />
            </div>

            <Alert className="border-amber-300 bg-amber-50">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <AlertDescription className="text-amber-800 text-sm">
                لن يتم توليد طلب في هذا التاريخ نهائياً. يمكنك إلغاء التخطي لاحقاً إذا أردت.
              </AlertDescription>
            </Alert>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setSkipDialogOpen(false)}>
              إلغاء
            </Button>
            <Button 
              onClick={handleConfirmSkip} 
              disabled={!skipReason.trim()} 
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              <CalendarOff className="w-4 h-4 ml-2" />
              تأكيد التخطي
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog لتأكيد التوليد */}
      <Dialog open={generateConfirmOpen} onOpenChange={setGenerateConfirmOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-green-600" />
              تأكيد توليد الطلب
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <Alert className="border-blue-300 bg-blue-50">
              <AlertCircle className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800 text-sm">
                سيتم إنشاء طلب جديد فوراً بناءً على هذا القالب. الموعد المخطط له:
              </AlertDescription>
            </Alert>

            <div className="bg-gray-100 p-3 rounded-lg font-semibold text-gray-900 text-center">
              {generateTargetDate && formatDateTime(generateTargetDate)}
            </div>

            <Alert className="border-green-300 bg-green-50 mt-3">
              <Clock className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800 text-sm">
                التوليد سيكون في الوقت الحالي، ولن يتم التوليد في الوقت الماضي المخطط له
              </AlertDescription>
            </Alert>

            <p className="text-sm text-gray-600">
              هل أنت متأكد من رغبتك في توليد هذا الطلب الآن؟
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setGenerateConfirmOpen(false)}>
              إلغاء
            </Button>
            <Button 
              onClick={() => {
                onGenerateNow(generateTargetDate);
                setGenerateConfirmOpen(false);
                setGenerateTargetDate(null);
              }} 
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <Calendar className="w-4 h-4 ml-2" />
              توليد الآن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </>
      );
      }