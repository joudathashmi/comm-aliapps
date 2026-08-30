import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { X, Plus, GripVertical, Eye, EyeOff, ChevronDown, ChevronUp } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

const CORE_FIELDS = [
  { key: "assignees", label: "المسند إليه" },
  { key: "task_number", label: "رقم المهمة" },
  { key: "tags", label: "الوسوم" },
  { key: "priority", label: "الأولوية" },
  { key: "status", label: "حالة المهمة" },
];

// حقول المهام الفرعية الأساسية
const SUBTASK_CORE_FIELDS = [
  { key: "assignees", label: "المسند إليه" },
  { key: "task_number", label: "رقم المهمة" },
  { key: "priority", label: "الأولوية" },
  { key: "status", label: "حالة المهمة" },
];

const ADDITIONAL_FIELDS = [
  { key: "due_date", label: "تاريخ الاستحقاق" },
  { key: "due_date_countdown", label: "عداد الاستحقاق" },
  { key: "start_date", label: "تاريخ البداية" },
  { key: "created_date", label: "تاريخ الإنشاء" },
  { key: "updated_date", label: "تاريخ آخر تعديل" },
  { key: "completed_date", label: "تاريخ الإكمال" },
  { key: "estimated_hours", label: "الساعات المقدرة" },
  { key: "actual_hours", label: "الساعات الفعلية" },
  { key: "progress_percentage", label: "نسبة الإنجاز" },
  { key: "task_type", label: "نوع المهمة" },
  { key: "location", label: "الموقع" },
  { key: "link", label: "الرابط" },
  { key: "linked_inbox", label: "البريد المرتبط" },
  { key: "assigner", label: "منشئ المهمة" },
  { key: "last_updated_by", label: "آخر مُعدل على المهمة" },
  { key: "description", label: "الوصف" },
  { key: "attachments_count", label: "عدد المرفقات" },
  { key: "comments_count", label: "عدد التعليقات" },
  { key: "subtasks_count", label: "المهام الفرعية" },
  { key: "checklist_count", label: "عدد النقاط (Checklist)" },
  { key: "recurrence", label: "التكرار" },
  { key: "reminder", label: "التذكير" },
  { key: "duration_rating", label: "تقييم مدة الإنجاز" },
  { key: "quality_rating", label: "تقييم جودة الإنجاز" },
  { key: "draft_created_date", label: "تاريخ إنشاء المسودة" },
  { key: "converted_from_draft_date", label: "تاريخ نقل المسودة للحالة الابتدائية" },
];

// حقول إضافية للمهام الفرعية (بدون subtasks_count)
const SUBTASK_ADDITIONAL_FIELDS = ADDITIONAL_FIELDS.filter(f => f.key !== "subtasks_count");

const DEFAULT_SETTINGS = {
  coreFields: {
    assignees: true,
    task_number: true,
    tags: false,
    priority: true,
    status: false,
  },
  additionalFields: ["due_date"],
  // الحقول المرئية افتراضياً (بدون الحاجة لتوسيع البطاقة)
  visibleFields: ["due_date"],
  // قوائم الطي المتقدمة
  collapseAlwaysStatusIds: [],    // حالات تُطوى دائماً بغض النظر عن وجود مهام
  collapseIfEmptyStatusIds: [],   // حالات تُطوى فقط إذا كانت فارغة
  // طي عمود المسودة
  draftCollapseAlways: false,
  draftCollapseIfEmpty: false,
};

const DEFAULT_SUBTASK_SETTINGS = {
  coreFields: {
    assignees: true,
    task_number: true,
    priority: true,
    status: true,
  },
  additionalFields: [],
  visibleFields: [],
};

// حقول بطاقة صندوق الوارد — كل حقل قابل للإظهار/الإخفاء
const INBOX_FIELDS = [
  { key: "source_icon", label: "أيقونة المصدر" },
  { key: "subject", label: "العنوان" },
  { key: "sender", label: "المرسل" },
  { key: "recipient", label: "المستلم" },
  { key: "received_date", label: "تاريخ ووقت الاستلام" },
  { key: "content_preview", label: "معاينة المحتوى (الموضوع)" },
  { key: "attachments_count", label: "عدد المرفقات" },
  { key: "starred", label: "علامة التمييز (نجمة)" },
  { key: "linked_task", label: "شارة «تحوّل لمهمة»" },
];

const DEFAULT_INBOX_SETTINGS = {
  fields: {
    source_icon: true,
    subject: true,
    sender: true,
    recipient: false,
    received_date: true,
    content_preview: true,
    attachments_count: false,
    starred: true,
    linked_task: true,
  },
};

function CollapseStatusSelector({ label, description, color, selectedIds, taskStatuses, onChange }) {
  const [isOpen, setIsOpen] = React.useState(false);
  const colorMap = {
    red: { bg: "bg-red-50", border: "border-red-200", text: "text-red-900", sub: "text-red-700", badge: "bg-red-100 text-red-700", check: "bg-red-500" },
    gray: { bg: "bg-gray-50", border: "border-gray-200", text: "text-gray-900", sub: "text-gray-600", badge: "bg-gray-200 text-gray-700", check: "bg-gray-500" },
  };
  const c = colorMap[color] || colorMap.gray;

  const toggle = (id) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter(x => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div className={`border ${c.border} rounded-lg overflow-hidden`}>
      <button
        type="button"
        onClick={() => setIsOpen(p => !p)}
        className={`w-full flex items-center justify-between p-3 ${c.bg} hover:opacity-90 transition-opacity`}
      >
        <div className="text-right">
          <p className={`font-medium text-sm ${c.text}`}>{label}</p>
          <p className={`text-xs mt-0.5 ${c.sub}`}>{description}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {selectedIds.length > 0 && (
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${c.badge}`}>{selectedIds.length}</span>
          )}
          {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </div>
      </button>
      {isOpen && (
        <div className="p-3 border-t border-gray-100 bg-white space-y-2 max-h-48 overflow-y-auto">
          {taskStatuses.filter(s => s.is_active).map(status => (
            <label key={status.id} className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 rounded px-1 py-0.5">
              <input
                type="checkbox"
                checked={selectedIds.includes(status.id)}
                onChange={() => toggle(status.id)}
                className="w-4 h-4 rounded"
              />
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: status.color }} />
              <span className="text-sm">{status.name}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TasksCustomizeDialog({ isOpen, onClose, onSave, initialSettings, initialSubtaskSettings, initialInboxSettings, taskStatuses = [] }) {
  const [activeTab, setActiveTab] = useState("main");
  const [settings, setSettings] = useState(initialSettings || DEFAULT_SETTINGS);
  const [subtaskSettings, setSubtaskSettings] = useState(initialSubtaskSettings || DEFAULT_SUBTASK_SETTINGS);
  const [inboxSettings, setInboxSettings] = useState(initialInboxSettings || DEFAULT_INBOX_SETTINGS);

  useEffect(() => {
    if (isOpen) {
      if (initialSettings) {
        setSettings(initialSettings);
      }
      if (initialSubtaskSettings) {
        setSubtaskSettings(initialSubtaskSettings);
      }
      if (initialInboxSettings) {
        setInboxSettings(initialInboxSettings);
      }
    }
  }, [isOpen, initialSettings, initialSubtaskSettings, initialInboxSettings]);

  const toggleCoreField = (key, isSubtask = false) => {
    if (isSubtask) {
      setSubtaskSettings((prev) => ({
        ...prev,
        coreFields: {
          ...prev.coreFields,
          [key]: !prev.coreFields[key],
        },
      }));
    } else {
      setSettings((prev) => ({
        ...prev,
        coreFields: {
          ...prev.coreFields,
          [key]: !prev.coreFields[key],
        },
      }));
    }
  };

  const addAdditionalField = (key, isSubtask = false) => {
    if (!key || key === "none") return;
    
    // تحديد الكل
    if (key === "select_all") {
      if (isSubtask) {
        const allFields = SUBTASK_ADDITIONAL_FIELDS.map(f => f.key);
        setSubtaskSettings((prev) => ({
          ...prev,
          additionalFields: allFields,
        }));
      } else {
        const allFields = ADDITIONAL_FIELDS.map(f => f.key);
        setSettings((prev) => ({
          ...prev,
          additionalFields: allFields,
        }));
      }
      return;
    }
    
    if (isSubtask) {
      if (subtaskSettings.additionalFields.includes(key)) return;
      if (subtaskSettings.additionalFields.length >= 25) return;
      setSubtaskSettings((prev) => ({
        ...prev,
        additionalFields: [...prev.additionalFields, key],
      }));
    } else {
      if (settings.additionalFields.includes(key)) return;
      if (settings.additionalFields.length >= 25) return;
      setSettings((prev) => ({
        ...prev,
        additionalFields: [...prev.additionalFields, key],
      }));
    }
  };

  const removeAdditionalField = (key, isSubtask = false) => {
    if (isSubtask) {
      setSubtaskSettings((prev) => ({
        ...prev,
        additionalFields: prev.additionalFields.filter((f) => f !== key),
        visibleFields: (prev.visibleFields || []).filter((f) => f !== key),
      }));
    } else {
      setSettings((prev) => ({
        ...prev,
        additionalFields: prev.additionalFields.filter((f) => f !== key),
        visibleFields: (prev.visibleFields || []).filter((f) => f !== key),
      }));
    }
  };

  const toggleFieldVisibility = (key, isSubtask = false) => {
    if (isSubtask) {
      setSubtaskSettings((prev) => {
        const visibleFields = prev.visibleFields || [];
        const isVisible = visibleFields.includes(key);
        return {
          ...prev,
          visibleFields: isVisible 
            ? visibleFields.filter((f) => f !== key)
            : [...visibleFields, key],
        };
      });
    } else {
      setSettings((prev) => {
        const visibleFields = prev.visibleFields || [];
        const isVisible = visibleFields.includes(key);
        return {
          ...prev,
          visibleFields: isVisible 
            ? visibleFields.filter((f) => f !== key)
            : [...visibleFields, key],
        };
      });
    }
  };

  const handleDragEnd = (result, isSubtask = false) => {
    if (!result.destination) return;
    
    if (isSubtask) {
      const items = Array.from(subtaskSettings.additionalFields);
      const [reorderedItem] = items.splice(result.source.index, 1);
      items.splice(result.destination.index, 0, reorderedItem);
      setSubtaskSettings((prev) => ({
        ...prev,
        additionalFields: items,
      }));
    } else {
      const items = Array.from(settings.additionalFields);
      const [reorderedItem] = items.splice(result.source.index, 1);
      items.splice(result.destination.index, 0, reorderedItem);
      setSettings((prev) => ({
        ...prev,
        additionalFields: items,
      }));
    }
  };

  const handleSave = async () => {
    try {
      await onSave(settings, subtaskSettings, inboxSettings);
    } catch (error) {
      console.error("Save failed:", error);
    }
  };

  const [isLoadingDefaults, setIsLoadingDefaults] = useState(false);

  const handleReset = () => {
    if (activeTab === "main") {
      setSettings(DEFAULT_SETTINGS);
    } else if (activeTab === "subtasks") {
      setSubtaskSettings(DEFAULT_SUBTASK_SETTINGS);
    } else if (activeTab === "inbox") {
      setInboxSettings(DEFAULT_INBOX_SETTINGS);
    }
  };

  const handleLoadGlobalDefaults = async () => {
    setIsLoadingDefaults(true);
    try {
      const defaults = await base44.entities.DefaultCardSettings.list();
      if (defaults?.[0]) {
        if (activeTab === "main") {
          if (defaults[0].card_settings) {
            setSettings(defaults[0].card_settings);
            alert("✓ تم تحميل الإعدادات الافتراضية");
          } else {
            alert("لا توجد إعدادات افتراضية محفوظة للمهام الرئيسية");
          }
        } else if (activeTab === "subtasks") {
          if (defaults[0].subtask_card_settings) {
            setSubtaskSettings(defaults[0].subtask_card_settings);
            alert("✓ تم تحميل الإعدادات الافتراضية");
          } else {
            alert("لا توجد إعدادات افتراضية محفوظة للمهام الفرعية");
          }
        } else if (activeTab === "inbox") {
          if (defaults[0].inbox_card_settings) {
            setInboxSettings(defaults[0].inbox_card_settings);
            alert("✓ تم تحميل الإعدادات الافتراضية");
          } else {
            alert("لا توجد إعدادات افتراضية محفوظة لصندوق الوارد");
          }
        }
      } else {
        alert("لا توجد إعدادات افتراضية معيّنة من المسؤول بعد.");
      }
    } catch (error) {
      alert("فشل في جلب الإعدادات الافتراضية: " + error.message);
    }
    setIsLoadingDefaults(false);
  };

  const availableAdditionalFields = ADDITIONAL_FIELDS.filter(
    (f) => !settings.additionalFields.includes(f.key)
  );

  const availableSubtaskAdditionalFields = SUBTASK_ADDITIONAL_FIELDS.filter(
    (f) => !subtaskSettings.additionalFields.includes(f.key)
  );

  // مكون لعرض إعدادات الحقول (يستخدم لكلا التبويبين)
  const renderFieldsSettings = (isSubtask = false) => {
    const currentSettings = isSubtask ? subtaskSettings : settings;
    const coreFieldsList = isSubtask ? SUBTASK_CORE_FIELDS : CORE_FIELDS;
    const additionalFieldsList = isSubtask ? SUBTASK_ADDITIONAL_FIELDS : ADDITIONAL_FIELDS;
    const availableFields = isSubtask ? availableSubtaskAdditionalFields : availableAdditionalFields;

    return (
      <div className="space-y-6 py-4">
      {/* Kanban Columns Settings - only for main tasks */}
      {!isSubtask && (
        <div className="space-y-3">
          {/* إعدادات الطي المتقدمة */}
          {taskStatuses.length > 0 && (
            <CollapseStatusSelector
              label="حالات تُطوى دائماً"
              description="تُطوى هذه الأعمدة تلقائياً بغض النظر عن وجود مهام فيها"
              color="red"
              selectedIds={settings.collapseAlwaysStatusIds || []}
              taskStatuses={taskStatuses}
              onChange={(ids) => setSettings(prev => ({ ...prev, collapseAlwaysStatusIds: ids }))}
            />
          )}

          {taskStatuses.length > 0 && (
            <CollapseStatusSelector
              label="حالات تُطوى إذا كانت فارغة"
              description="تُطوى هذه الأعمدة فقط عندما لا تحتوي على أي مهام"
              color="gray"
              selectedIds={settings.collapseIfEmptyStatusIds || []}
              taskStatuses={taskStatuses}
              onChange={(ids) => setSettings(prev => ({ ...prev, collapseIfEmptyStatusIds: ids }))}
            />
          )}

          {/* إعدادات طي عمود المسودة */}
          <div className="border border-amber-200 rounded-lg overflow-hidden">
            <div className="p-3 bg-amber-50">
              <p className="font-medium text-sm text-amber-900">عمود المسودة</p>
              <p className="text-xs text-amber-700 mt-0.5">التحكم في طيّ عمود المسودة في لوحة الكانبان</p>
            </div>
            <div className="p-3 bg-white space-y-2">
              <label className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 rounded px-1 py-0.5">
                <input
                  type="radio"
                  name="draftCollapse"
                  checked={!settings.draftCollapseAlways && !settings.draftCollapseIfEmpty}
                  onChange={() => setSettings(prev => ({ ...prev, draftCollapseAlways: false, draftCollapseIfEmpty: false }))}
                  className="w-4 h-4"
                />
                <span className="text-sm">مفتوح دائماً</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 rounded px-1 py-0.5">
                <input
                  type="radio"
                  name="draftCollapse"
                  checked={!!settings.draftCollapseIfEmpty && !settings.draftCollapseAlways}
                  onChange={() => setSettings(prev => ({ ...prev, draftCollapseAlways: false, draftCollapseIfEmpty: true }))}
                  className="w-4 h-4"
                />
                <span className="text-sm">يُطوى إذا كان فارغاً</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 rounded px-1 py-0.5">
                <input
                  type="radio"
                  name="draftCollapse"
                  checked={!!settings.draftCollapseAlways}
                  onChange={() => setSettings(prev => ({ ...prev, draftCollapseAlways: true, draftCollapseIfEmpty: false }))}
                  className="w-4 h-4"
                />
                <span className="text-sm">يُطوى دائماً</span>
              </label>
            </div>
          </div>
        </div>
      )}
      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-gray-500 bg-gray-50 p-3 rounded-lg">
        <div className="flex items-center gap-1">
          <Eye className="w-4 h-4 text-teal-600" />
          <span>مرئي دائماً</span>
        </div>
        <div className="flex items-center gap-1">
          <EyeOff className="w-4 h-4 text-gray-400" />
          <span>مخفي (يظهر عند التوسيع)</span>
        </div>
      </div>

      {/* Core Fields */}
      <div className="space-y-4">
        <div>
          <h3 className="font-semibold text-base mb-1">الحقول الأساسية</h3>
          <p className="text-sm text-gray-500">
            اختر الحقول التي تريد عرضها على البطاقة
          </p>
        </div>
          <div className="space-y-3 bg-gray-50 p-4 rounded-lg">
            {coreFieldsList.map((field) => (
              <div key={field.key} className="flex items-center gap-3">
                <Checkbox
                  id={`${isSubtask ? 'subtask-' : ''}${field.key}`}
                  checked={currentSettings.coreFields[field.key] || false}
                  onCheckedChange={() => toggleCoreField(field.key, isSubtask)}
                />
                <Label htmlFor={`${isSubtask ? 'subtask-' : ''}${field.key}`} className="cursor-pointer">
                  {field.label}
                </Label>
              </div>
            ))}
          </div>
        </div>

        {/* Additional Fields */}
        <div className="space-y-4">
          <div>
            <h3 className="font-semibold text-base mb-1">حقول إضافية</h3>
            <p className="text-sm text-gray-500">
              أضف حتى 25 حقل إضافي لعرضها على البطاقة
            </p>
          </div>

          {/* Selected Additional Fields */}
          <DragDropContext onDragEnd={(result) => handleDragEnd(result, isSubtask)}>
            <Droppable droppableId={`${isSubtask ? 'subtask-' : ''}additional-fields`}>
              {(provided) => (
                <div
                  {...provided.droppableProps}
                  ref={provided.innerRef}
                  className="space-y-2"
                >
                  {currentSettings.additionalFields.map((fieldKey, index) => {
                    const field = additionalFieldsList.find((f) => f.key === fieldKey);
                    if (!field) return null;
                    return (
                      <Draggable key={fieldKey} draggableId={`${isSubtask ? 'subtask-' : ''}${fieldKey}`} index={index}>
                        {(provided, snapshot) => {
                          const isVisible = (currentSettings.visibleFields || []).includes(fieldKey);
                          return (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className={`flex items-center justify-between bg-white border rounded-lg px-3 py-2 ${
                                snapshot.isDragging ? "shadow-lg" : ""
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <div {...provided.dragHandleProps} className="cursor-grab">
                                  <GripVertical className="w-4 h-4 text-gray-400" />
                                </div>
                                <span>{field.label}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className={`h-8 w-8 ${isVisible ? "text-teal-600 hover:text-teal-700" : "text-gray-400 hover:text-gray-600"}`}
                                  onClick={() => toggleFieldVisibility(fieldKey, isSubtask)}
                                  title={isVisible ? "إخفاء الحقل (سيظهر عند التوسيع فقط)" : "إظهار الحقل دائماً"}
                                >
                                  {isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-gray-400 hover:text-red-500"
                                  onClick={() => removeAdditionalField(fieldKey, isSubtask)}
                                >
                                  <X className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          );
                        }}
                      </Draggable>
                    );
                  })}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>

          {/* Add Field Dropdown */}
          {currentSettings.additionalFields.length < 25 && (
            <Select onValueChange={(key) => addAdditionalField(key, isSubtask)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="إضافة حقل..." />
              </SelectTrigger>
              <SelectContent align="end">
                {availableFields.length > 0 && (
                  <SelectItem value="select_all" className="font-semibold text-teal-600">
                    تحديد الكل
                  </SelectItem>
                )}
                {availableFields.map((field) => (
                  <SelectItem key={field.key} value={field.key}>
                    {field.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {currentSettings.additionalFields.length >= 25 && (
            <p className="text-sm text-amber-600">
              تم الوصول للحد الأقصى (25 حقل)
            </p>
          )}
        </div>
      </div>
    );
  };

  // إعدادات صندوق الوارد — قائمة خانات بسيطة لإظهار/إخفاء كل حقل
  const renderInboxSettings = () => {
    const fields = inboxSettings.fields || {};
    const toggleInboxField = (key) => {
      setInboxSettings((prev) => ({
        ...prev,
        fields: { ...(prev.fields || {}), [key]: !prev.fields?.[key] },
      }));
    };
    return (
      <div className="space-y-6 py-4">
        <div className="space-y-4">
          <div>
            <h3 className="font-semibold text-base mb-1">حقول بطاقة الوارد</h3>
            <p className="text-sm text-gray-500">
              اختر الحقول التي تريد عرضها على بطاقة الرسالة في عمود الوارد
            </p>
          </div>
          <div className="space-y-3 bg-gray-50 p-4 rounded-lg">
            {INBOX_FIELDS.map((field) => (
              <div key={field.key} className="flex items-center gap-3">
                <Checkbox
                  id={`inbox-${field.key}`}
                  checked={fields[field.key] !== false}
                  onCheckedChange={() => toggleInboxField(field.key)}
                />
                <Label htmlFor={`inbox-${field.key}`} className="cursor-pointer">
                  {field.label}
                </Label>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle>تخصيص عرض البطاقات</DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full" dir="rtl">
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="main">المهام الرئيسية</TabsTrigger>
            <TabsTrigger value="subtasks">المهام الفرعية</TabsTrigger>
            <TabsTrigger value="inbox">صندوق الوارد</TabsTrigger>
          </TabsList>
          
          <TabsContent value="main" className="mt-4">
            {renderFieldsSettings(false)}
          </TabsContent>
          
          <TabsContent value="subtasks" className="mt-4">
            {renderFieldsSettings(true)}
          </TabsContent>

          <TabsContent value="inbox" className="mt-4">
            {renderInboxSettings()}
          </TabsContent>
        </Tabs>

        <DialogFooter className="flex gap-2 justify-between sm:justify-between flex-wrap">
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={handleReset}>
              إعادة التعيين
            </Button>
            <Button 
              variant="outline" 
              onClick={handleLoadGlobalDefaults}
              disabled={isLoadingDefaults}
              className="border-purple-300 text-purple-700 hover:bg-purple-50"
            >
              {isLoadingDefaults ? "جاري الجلب..." : "استخدام الافتراضية"}
            </Button>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              إلغاء
            </Button>
            <Button onClick={handleSave} className="bg-teal-600 hover:bg-teal-700">
              حفظ
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { CORE_FIELDS, ADDITIONAL_FIELDS, DEFAULT_SETTINGS, SUBTASK_CORE_FIELDS, SUBTASK_ADDITIONAL_FIELDS, DEFAULT_SUBTASK_SETTINGS, DEFAULT_INBOX_SETTINGS, INBOX_FIELDS };