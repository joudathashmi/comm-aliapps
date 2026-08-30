import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import React from "react";
import { Button } from "@/components/ui/button";
import { AlertCircle, Check, ChevronDown } from "lucide-react";
import TasksCustomizeDialog, { 
  CORE_FIELDS, 
  ADDITIONAL_FIELDS, 
  DEFAULT_SETTINGS,
  SUBTASK_CORE_FIELDS,
  SUBTASK_ADDITIONAL_FIELDS,
  DEFAULT_SUBTASK_SETTINGS
} from "@/components/tasks/TasksCustomizeDialog";
import DefaultSortSettingsTab from "./DefaultSortSettingsTab";

export default function DefaultCardSettingsTab() {
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [currentSettings, setCurrentSettings] = useState(DEFAULT_SETTINGS);
  const [currentSubtaskSettings, setCurrentSubtaskSettings] = useState(DEFAULT_SUBTASK_SETTINGS);
  const [cardSectionOpen, setCardSectionOpen] = useState(false);


  // جلب الإعدادات الافتراضية الحالية
  const { data: defaultSettings = [] } = useQuery({
    queryKey: ["default-card-settings"],
    queryFn: () => base44.entities.DefaultCardSettings.list(),
  });

  const { data: taskStatuses = [] } = useQuery({
    queryKey: ["task-statuses-for-card-settings"],
    queryFn: () => base44.entities.TaskStatus.list("order"),
  });

  const currentDefault = defaultSettings[0];

  useEffect(() => {
    if (currentDefault?.card_settings) {
      setCurrentSettings(currentDefault.card_settings);
    }
    if (currentDefault?.subtask_card_settings) {
      setCurrentSubtaskSettings(currentDefault.subtask_card_settings);
    }
  }, [currentDefault]);

  // mutation للحفظ
  const saveMutation = useMutation({
    mutationFn: async (settingsData) => {
      if (currentDefault?.id) {
        await base44.entities.DefaultCardSettings.update(currentDefault.id, settingsData);
      } else {
        await base44.entities.DefaultCardSettings.create(settingsData);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["default-card-settings"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (error) => {
      console.error("Error saving default card settings:", error);
    },
  });

  const handleSaveDefaults = async (mainSettings, subtaskSettings, inboxSettings) => {
    try {
      await saveMutation.mutateAsync({
        card_settings: mainSettings,
        subtask_card_settings: subtaskSettings,
        inbox_card_settings: inboxSettings || null,
        is_active: true,
      });
      setShowDialog(false);
    } catch (error) {
      // يظهر الخطأ عبر onError في saveMutation
    }
  };

  return (
    <div className="space-y-4" dir="rtl">

      {/* ===== قسم 1: إعدادات البطاقات الافتراضية ===== */}
      <div className="border border-gray-200 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setCardSectionOpen(prev => !prev)}
          className="w-full flex items-center justify-between px-5 py-4 bg-white hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-1 h-6 bg-teal-500 rounded-full" />
            <div className="text-right">
              <h3 className="text-base font-bold text-gray-900">إعدادات البطاقات الافتراضية</h3>
              <p className="text-sm text-gray-500">تحكم في الحقول التي تظهر في بطاقات المهام</p>
            </div>
          </div>
          <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform duration-200 ${cardSectionOpen ? "rotate-180" : ""}`} />
        </button>

        {cardSectionOpen && (
          <div className="border-t border-gray-100 p-5 space-y-4 bg-gray-50">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex gap-3">
              <AlertCircle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <div className="text-sm text-blue-800">
                <p className="font-semibold mb-1">الإعدادات الافتراضية للبطاقات</p>
                <p>عند تعيين إعدادات هنا، سيرثها جميع الموظفين الجدد تلقائياً. يمكن لكل موظف تخصيص إعداداته الخاصة لاحقاً.</p>
              </div>
            </div>

            {currentDefault && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex gap-3">
                <Check className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                <div className="text-sm text-green-800">
                  <p className="font-semibold">الإعدادات الافتراضية مفعلة</p>
                  <p className="text-xs text-green-700 mt-1">
                    آخر تحديث: {new Date(currentDefault.updated_date).toLocaleDateString('ar-SA')}
                  </p>
                </div>
              </div>
            )}

            <div className="bg-white rounded-lg p-4 space-y-3 border border-gray-200">
              <h4 className="font-semibold text-gray-900">ملخص الإعدادات الحالية</h4>
              <div className="space-y-2 text-sm">
                <p className="text-gray-700">
                  <span className="font-medium">الحقول الأساسية المفعلة:</span>
                  <span className="text-gray-600 mr-2">
                    {Object.entries(currentSettings.coreFields || {}).filter(([_, v]) => v).length}/{Object.keys(currentSettings.coreFields || {}).length}
                  </span>
                </p>
                <p className="text-gray-700">
                  <span className="font-medium">الحقول الإضافية:</span>
                  <span className="text-gray-600 mr-2">{(currentSettings.additionalFields || []).length} حقول</span>
                </p>
                <p className="text-gray-700">
                  <span className="font-medium">الحقول المرئية فوراً:</span>
                  <span className="text-gray-600 mr-2">{(currentSettings.visibleFields || []).length} حقول</span>
                </p>
                <p className="text-gray-700">
                  <span className="font-medium">طي الأعمدة النهائية:</span>
                  <span className={`mr-2 font-medium ${currentSettings.collapseFinalColumns !== false ? 'text-orange-600' : 'text-gray-500'}`}>
                    {currentSettings.collapseFinalColumns !== false ? 'مفعّل' : 'معطّل'}
                  </span>
                </p>
                {(currentSettings.collapseAlwaysStatusIds || []).length > 0 && (
                  <p className="text-gray-700">
                    <span className="font-medium">تُطوى دائماً:</span>
                    <span className="text-red-600 mr-2 font-medium">{currentSettings.collapseAlwaysStatusIds.length} حالة</span>
                  </p>
                )}
                {(currentSettings.collapseIfEmptyStatusIds || []).length > 0 && (
                  <p className="text-gray-700">
                    <span className="font-medium">تُطوى إذا فارغة:</span>
                    <span className="text-gray-600 mr-2 font-medium">{currentSettings.collapseIfEmptyStatusIds.length} حالة</span>
                  </p>
                )}
              </div>
            </div>

            <Button onClick={() => setShowDialog(true)} className="bg-teal-600 hover:bg-teal-700 text-white">
              تخصيص الإعدادات الافتراضية
            </Button>
          </div>
        )}
      </div>

      {/* ===== قسم 2: الإعدادات الافتراضية لترتيب المهام ===== */}
      <DefaultSortSettingsTab />

      {/* Dialog للتخصيص */}
      <TasksCustomizeDialog
        isOpen={showDialog}
        onClose={() => setShowDialog(false)}
        initialSettings={currentSettings}
        initialSubtaskSettings={currentSubtaskSettings}
        taskStatuses={taskStatuses}
        onSave={handleSaveDefaults}
      />
    </div>
  );
}