import React from "react";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export default function TaskHoursSection({ task, formData, formatDateTime }) {
  // ===== الساعات المقدرة (محسوبة من التواريخ) =====
  const startD = formData.start_date;
  const dueD = formData.due_date;
  const estimatedHours = (() => {
    if (startD && dueD) {
      const diffMs = new Date(dueD) - new Date(startD);
      if (diffMs > 0) {
        const totalMins = Math.floor(diffMs / 60000);
        const hrs = Math.floor(totalMins / 60);
        const mins = totalMins % 60;
        return { hours: hrs, minutes: mins, total: parseFloat((totalMins / 60).toFixed(2)) };
      }
    }
    return null;
  })();

  // ===== الساعات الفعلية (محسوبة من تاريخ إنهاء المنفذ - وليس تاريخ قبول المراجعة) =====
  // executor_completed_date = تاريخ إنهاء المنفذ (يُسجَّل عند وصول المهمة للمراجعة أو عند الإكمال المباشر)
  // completed_date = تاريخ الإغلاق النهائي (بعد قبول المراجعة)
  const executorCompletedD = task.executor_completed_date || formData.executor_completed_date;
  const completedD = task.completed_date || formData.completed_date;
  const dateForActualCalc = executorCompletedD || completedD; // الأولوية لتاريخ المنفذ
  const savedActual = task.actual_hours;
  // إذا أُنجزت قبل تاريخ البداية → actual_hours = 0 (أُنجزت فوراً)، نحسب بدون Math.abs
  const completedBeforeStart = dateForActualCalc && startD && new Date(dateForActualCalc) < new Date(startD);
  const computedActual = (savedActual === null || savedActual === undefined) && dateForActualCalc && startD
    ? Math.max(parseFloat(((new Date(dateForActualCalc) - new Date(startD)) / 3600000).toFixed(2)), 0)
    : (savedActual ?? null);

  const actualHoursDisplay = (() => {
    if (computedActual === null || computedActual === undefined) return null;
    // حالة 0 ساعة (أُنجزت قبل البداية أو فورياً)
    if (computedActual === 0) return { hours: 0, minutes: 0, total: 0, label: "0 د", isInstant: true };
    const totalMins = Math.round(computedActual * 60);
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return { hours: hrs, minutes: mins, total: computedActual, label: hrs > 0 ? `${hrs}س${mins > 0 ? ' ' + mins + 'د' : ''}` : `${mins}د`, isInstant: false };
  })();

  const showDates = executorCompletedD || completedD;

  return (
    <div className={`grid gap-2 ${showDates ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {/* الساعات المقدرة */}
      <div className="p-2 bg-gray-50 rounded">
        <Label className="text-xs text-gray-500 mb-1 block">الساعات المقدرة</Label>
        {estimatedHours ? (
          <p className="text-sm font-medium text-gray-800">
            {estimatedHours.hours > 0 ? `${estimatedHours.hours}س ${estimatedHours.minutes > 0 ? ' ' + estimatedHours.minutes + 'د' : ''}` : `${estimatedHours.minutes}د`}
          </p>
        ) : (
          <p className="text-sm text-gray-400">----</p>
        )}
      </div>

      {/* تواريخ الإنجاز */}
      {showDates && (
        <div className="p-2 rounded border space-y-1.5" style={{ backgroundColor: executorCompletedD ? '#f0fdf4' : '#f0fdf4', borderColor: '#bbf7d0' }}>
          {/* تاريخ إنهاء المنفذ */}
          {executorCompletedD && (
            <div>
              <div className="flex items-center gap-1 mb-0.5">
                <span className="text-blue-600 text-xs">⚙</span>
                <Label className="text-xs text-blue-700 font-medium">إنهاء المنفذ</Label>
              </div>
              <span className="text-xs font-medium text-blue-800 block">
                {formatDateTime(executorCompletedD)}
              </span>
            </div>
          )}
          {/* تاريخ الإغلاق النهائي */}
          {completedD && (
            <div className={executorCompletedD ? "border-t border-green-200 pt-1" : ""}>
              <div className="flex items-center gap-1 mb-0.5">
                <span className="text-green-600 text-xs">✓</span>
                <Label className="text-xs text-green-700 font-medium">الإغلاق النهائي</Label>
              </div>
              <span className="text-xs font-medium text-green-800 block">
                {formatDateTime(completedD)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* الساعات الفعلية */}
      <div className="p-2 bg-gray-50 rounded">
        <Label className="text-xs text-gray-500 mb-1 block">
          الساعات الفعلية
          {executorCompletedD && <span className="text-blue-500 text-[10px] block">للمنفذ</span>}
        </Label>
        {actualHoursDisplay === null ? (
          <p className="text-sm text-gray-400">---- ساعة</p>
        ) : (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <p className={`text-sm font-medium cursor-help border-b border-dotted inline-block ${actualHoursDisplay.isInstant ? 'text-green-700 border-green-400' : 'text-gray-800 border-gray-400'}`}>
                  {actualHoursDisplay.isInstant ? '⚡ أقل من دقيقة' : actualHoursDisplay.label}
                </p>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs bg-gray-900 text-white text-xs p-2 rounded" dir="rtl">
                <div className="space-y-1 text-right">
                  {actualHoursDisplay.isInstant ? (
                    <>
                      <p className="font-semibold text-green-400">⚡ أُنجزت قبل تاريخ البداية</p>
                      <p className="text-gray-300">أنهى المنفذ المهمة قبل موعد بدئها الرسمي، لذا تُحتسب مدة الإنجاز الفعلية = 0 ساعة.</p>
                      {startD && dateForActualCalc && (
                        <div className="border-t border-gray-700 pt-1 mt-1 text-[10px] text-gray-400 space-y-0.5">
                          <p>تاريخ البداية: {formatDateTime(startD)}</p>
                          <p>إنهاء المنفذ: {formatDateTime(dateForActualCalc)}</p>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">طريقة الحساب (أداء المنفذ):</p>
                      <p>تاريخ إنهاء المنفذ - تاريخ البداية</p>
                      {startD && dateForActualCalc && (
                        <p className="text-gray-300 mt-1">
                          {formatDateTime(dateForActualCalc)} <span className="text-gray-400">-</span> {formatDateTime(startD)}
                        </p>
                      )}
                      {executorCompletedD && completedD && executorCompletedD !== completedD && (
                        <p className="text-yellow-300 text-[10px] mt-1 border-t border-gray-700 pt-1">
                          * لا يشمل وقت انتظار المراجعة من المنشئ
                        </p>
                      )}
                    </>
                  )}
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
    </div>
  );
}