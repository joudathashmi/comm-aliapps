import React from "react";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * يعرض تقييم مدة الإنجاز + تقييم جودة الإنجاز
 * Props:
 *   task, formData, taskSettings, isViewMode, onQualityChange, onQualityReasonChange
 */
export default function TaskRatingsPanel({ task, formData, taskSettings, isViewMode, onQualityChange, onQualityReasonChange }) {
  // ===== تقييم مدة الإنجاز =====
  // نستخدم executor_completed_date (تاريخ إنهاء المنفذ) لتقييم أداء المنفذ بعدالة
  // وليس completed_date الذي يُسجَّل عند قبول المراجعة من المنشئ
  const executorCompletedD = task.executor_completed_date || formData.executor_completed_date;
  const completedD = executorCompletedD || task.completed_date || formData.completed_date;
  const startD = task.start_date || formData.start_date;
  const savedActual = task.actual_hours;
  const computedActual = (savedActual === undefined || savedActual === null) && completedD && startD
    ? Math.max(parseFloat(((new Date(completedD) - new Date(startD)) / 3600000).toFixed(2)), 0)
    : (savedActual ?? null);
  const completedBeforeStart = completedD && startD && new Date(completedD) < new Date(startD);
  const estimated = task.estimated_hours || formData.estimated_hours;
  // نعرض التقييم حتى لو actual_hours = 0 (أُنجزت قبل البداية)، شرط وجود estimated
  const showDurationRating = computedActual !== null && computedActual >= 0 && estimated > 0;

  // إذا actual_hours = 0 (أُنجزت قبل البداية) → نعتبرها 100% كفاءة (ممتاز)
  const durationRatio = showDurationRating
    ? (computedActual === 0 ? 100 : Math.round((estimated / computedActual) * 100))
    : 0;
  const durationLevels = (taskSettings?.completion_rating_levels || [
    { label: "ممتاز", min_percentage: 100, color: "#16a34a", icon: "⚡" },
    { label: "جيد",   min_percentage: 80,  color: "#2563eb", icon: "✅" },
    { label: "مقبول", min_percentage: 50,  color: "#ea580c", icon: "⚠️" },
    { label: "ضعيف",  min_percentage: 0,   color: "#dc2626", icon: "🔴" },
  ]).slice().sort((a, b) => b.min_percentage - a.min_percentage);
  const durationLevel = durationLevels.find(l => durationRatio >= l.min_percentage) || durationLevels[durationLevels.length - 1];

  // ===== تقييم جودة الإنجاز =====
  const qualityEnabled = taskSettings?.quality_rating_enabled;
  const qualityRequired = taskSettings?.quality_rating_required;
  const showQuality = qualityEnabled && completedD;
  const qualityLevels = (taskSettings?.quality_rating_levels || [
    { label: "ممتاز",    value: 5, color: "#16a34a", icon: "⭐⭐⭐⭐⭐" },
    { label: "جيد جداً", value: 4, color: "#2563eb", icon: "⭐⭐⭐⭐" },
    { label: "جيد",      value: 3, color: "#0891b2", icon: "⭐⭐⭐" },
    { label: "مقبول",    value: 2, color: "#ea580c", icon: "⭐⭐" },
    { label: "ضعيف",     value: 1, color: "#dc2626", icon: "⭐" },
  ]).slice().sort((a, b) => b.value - a.value);
  const selectedQuality = formData.quality_rating_value;
  const selectedLevel = qualityLevels.find(l => l.value === selectedQuality);
  const reasonRequired = selectedLevel?.require_reason || false;
  const currentReason = formData.quality_rating_reason || "";

  if (!showDurationRating && !showQuality) return null;

  return (
    <>
      {/* تقييم مدة الإنجاز */}
      {showDurationRating && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="rounded-lg p-3 border cursor-help" style={{ backgroundColor: durationLevel.color + "15", borderColor: durationLevel.color }}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-bold" style={{ color: durationLevel.color }}>
                    {durationLevel.icon} {durationLevel.label}
                  </span>
                  <span className="text-sm font-bold" style={{ color: durationLevel.color }}>{durationRatio}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-1.5">
                  <div
                    className="h-1.5 rounded-full transition-all"
                    style={{ width: `${Math.min(durationRatio, 100)}%`, backgroundColor: durationLevel.color }}
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1.5">كفاءة الإنجاز (مدة)</p>
              </div>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs bg-gray-900 text-white text-xs p-2 rounded" dir="rtl">
              <div className="space-y-1 text-right">
                {completedBeforeStart ? (
                  <>
                    <p className="font-semibold text-green-400">⚡ أُنجزت قبل تاريخ البداية</p>
                    <p className="text-gray-300">أنهى المنفذ المهمة قبل موعد بدئها الرسمي، لذا تُحتسب مدة الإنجاز الفعلية = 0 ساعة وتُعطى أعلى تقييم تلقائياً.</p>
                  </>
                ) : computedActual === 0 ? (
                  <>
                    <p className="font-semibold text-green-400">⚡ أُنجزت فورياً</p>
                    <p className="text-gray-300">أُنجزت المهمة في نفس لحظة البداية، تُحتسب مدة الإنجاز الفعلية = 0 ساعة وتُعطى أعلى تقييم.</p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold">طريقة الحساب:</p>
                    <p>الساعات المقدرة ÷ الساعات الفعلية × 100</p>
                    <p className="text-gray-300 mt-1">
                      {estimated} ÷ {computedActual} × 100 = <span className="text-white font-bold">{durationRatio}%</span>
                    </p>
                  </>
                )}
              </div>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}

      {/* تقييم جودة الإنجاز */}
      {showQuality && (
        <div className="rounded-lg border border-gray-200 overflow-hidden">
          <div className="px-3 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-700">⭐ تقييم جودة الإنجاز</span>
            <div className="flex items-center gap-2">
              {qualityRequired && !selectedQuality && (
                <span className="text-xs text-red-500 font-medium">* إجباري</span>
              )}
              {selectedLevel && (
                <span className="text-xs font-bold" style={{ color: selectedLevel.color }}>
                  {selectedLevel.label}
                </span>
              )}
            </div>
          </div>
          <div className="p-2 space-y-2">
            {isViewMode && !selectedQuality ? (
              <p className="text-xs text-gray-400 text-center py-1">لم يتم التقييم بعد</p>
            ) : (
              <>
                <div className="flex gap-1.5 justify-center items-center flex-nowrap overflow-x-auto">
                  {qualityLevels.map(level => (
                    <button
                      key={level.value}
                      type="button"
                      disabled={isViewMode}
                      onClick={() => onQualityChange && onQualityChange(level.value)}
                      className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded border transition-all text-center shrink-0 ${
                        selectedQuality === level.value
                          ? 'shadow-md'
                          : isViewMode
                            ? 'opacity-40 cursor-default'
                            : 'opacity-70 hover:opacity-100 cursor-pointer'
                      }`}
                      style={{
                        borderColor: selectedQuality === level.value ? level.color : '#e5e7eb',
                        borderWidth: selectedQuality === level.value ? '2px' : '1px',
                        backgroundColor: selectedQuality === level.value ? level.color + '15' : 'white',
                      }}
                      title={level.label}
                    >
                      <span className="text-sm leading-none">{level.icon}</span>
                      <span className="text-xs font-medium mt-0.5 whitespace-nowrap" style={{ color: level.color }}>{level.label}</span>
                    </button>
                  ))}
                </div>

                {/* حقل السبب - يظهر عند اختيار تقييم يتطلب سبباً */}
                {selectedQuality && reasonRequired && (
                  <div className="pt-1">
                    <label className="text-xs font-medium text-orange-700 block mb-1">
                      سبب التقييم <span className="text-red-500">*</span>
                    </label>
                    {isViewMode ? (
                      <p className="text-xs text-gray-700 bg-orange-50 border border-orange-200 rounded p-2">
                        {currentReason || <span className="text-gray-400 italic">لم يُذكر سبب</span>}
                      </p>
                    ) : (
                      <Textarea
                        value={currentReason}
                        onChange={(e) => onQualityReasonChange && onQualityReasonChange(e.target.value)}
                        placeholder="أدخل سبب التقييم..."
                        className="text-xs min-h-[60px] border-orange-300 focus:border-orange-500"
                        rows={2}
                      />
                    )}
                  </div>
                )}

                {/* عرض السبب المحفوظ في وضع العرض حتى لو لم يكن إجبارياً */}
                {isViewMode && selectedQuality && !reasonRequired && currentReason && (
                  <div className="pt-1">
                    <label className="text-xs font-medium text-gray-500 block mb-1">سبب التقييم</label>
                    <p className="text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded p-2">{currentReason}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}