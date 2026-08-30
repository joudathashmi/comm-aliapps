import React, { useState, useEffect } from "react";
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
import { X, GripVertical, Eye, EyeOff } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

const CORE_FIELDS = [
  { key: "request_number", label: "رقم الطلب" },
  { key: "request_type", label: "نوع الطلب" },
  { key: "amount", label: "المبلغ" },
  { key: "creator", label: "منشئ الطلب" },
  { key: "created_date", label: "تاريخ الإنشاء" },
  { key: "request_source", label: "مصدر الطلب" },
];

const ADDITIONAL_FIELDS = [
  { key: "current_level", label: "المستوى الحالي" },
  { key: "updated_date", label: "تاريخ آخر تعديل" },
  { key: "attachments_count", label: "عدد المرفقات" },
  { key: "comments_count", label: "عدد التعليقات" },
];

const DEFAULT_SETTINGS = {
  coreFields: {
    request_number: true,
    request_type: true,
    amount: true,
    creator: true,
    created_date: true,
    request_source: true,
  },
  additionalFields: ["current_level", "attachments_count", "comments_count"],
  visibleFields: ["current_level", "attachments_count", "comments_count"],
};

export default function RequestsCustomizeDialog({ isOpen, onClose, onSave, initialSettings }) {
  const [settings, setSettings] = useState(initialSettings || DEFAULT_SETTINGS);

  useEffect(() => {
    if (isOpen && initialSettings) {
      setSettings(initialSettings);
    }
  }, [isOpen, initialSettings]);

  const toggleCoreField = (key) => {
    setSettings((prev) => ({
      ...prev,
      coreFields: {
        ...prev.coreFields,
        [key]: !prev.coreFields[key],
      },
    }));
  };

  const addAdditionalField = (key) => {
    if (!key || key === "none") return;
    
    if (key === "select_all") {
      const allFields = ADDITIONAL_FIELDS.map(f => f.key);
      setSettings((prev) => ({
        ...prev,
        additionalFields: allFields,
      }));
      return;
    }
    
    if (settings.additionalFields.includes(key)) return;
    if (settings.additionalFields.length >= 20) return;
    
    setSettings((prev) => ({
      ...prev,
      additionalFields: [...prev.additionalFields, key],
    }));
  };

  const removeAdditionalField = (key) => {
    setSettings((prev) => ({
      ...prev,
      additionalFields: prev.additionalFields.filter((f) => f !== key),
      visibleFields: (prev.visibleFields || []).filter((f) => f !== key),
    }));
  };

  const toggleFieldVisibility = (key) => {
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
  };

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    
    const items = Array.from(settings.additionalFields);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    
    setSettings((prev) => ({
      ...prev,
      additionalFields: items,
    }));
  };

  const handleSave = () => {
    onSave(settings);
    onClose();
  };

  const handleReset = () => {
    setSettings(DEFAULT_SETTINGS);
  };

  const availableAdditionalFields = ADDITIONAL_FIELDS.filter(
    (f) => !settings.additionalFields.includes(f.key)
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle>تخصيص عرض الطلبات</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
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
              {CORE_FIELDS.map((field) => (
                <div key={field.key} className="flex items-center gap-3">
                  <Checkbox
                    id={field.key}
                    checked={settings.coreFields[field.key] || false}
                    onCheckedChange={() => toggleCoreField(field.key)}
                  />
                  <Label htmlFor={field.key} className="cursor-pointer">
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
                أضف حتى 20 حقل إضافي لعرضها على البطاقة
              </p>
            </div>

            {/* Selected Additional Fields */}
            <DragDropContext onDragEnd={handleDragEnd}>
              <Droppable droppableId="additional-fields">
                {(provided) => (
                  <div
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    className="space-y-2"
                  >
                    {settings.additionalFields.map((fieldKey, index) => {
                      const field = ADDITIONAL_FIELDS.find((f) => f.key === fieldKey);
                      if (!field) return null;
                      return (
                        <Draggable key={fieldKey} draggableId={fieldKey} index={index}>
                          {(provided, snapshot) => {
                            const isVisible = (settings.visibleFields || []).includes(fieldKey);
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
                                    onClick={() => toggleFieldVisibility(fieldKey)}
                                    title={isVisible ? "إخفاء الحقل (سيظهر عند التوسيع فقط)" : "إظهار الحقل دائماً"}
                                  >
                                    {isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-gray-400 hover:text-red-500"
                                    onClick={() => removeAdditionalField(fieldKey)}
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
            {settings.additionalFields.length < 20 && (
              <Select onValueChange={addAdditionalField}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="إضافة حقل..." />
                </SelectTrigger>
                <SelectContent align="end">
                  {availableAdditionalFields.length > 0 && (
                    <SelectItem value="select_all" className="font-semibold text-teal-600">
                      تحديد الكل
                    </SelectItem>
                  )}
                  {availableAdditionalFields.map((field) => (
                    <SelectItem key={field.key} value={field.key}>
                      {field.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {settings.additionalFields.length >= 20 && (
              <p className="text-sm text-amber-600">
                تم الوصول للحد الأقصى (20 حقل)
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="flex gap-2 justify-between sm:justify-between">
          <Button variant="outline" onClick={handleReset}>
            إعادة التعيين
          </Button>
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

export { CORE_FIELDS, ADDITIONAL_FIELDS, DEFAULT_SETTINGS };