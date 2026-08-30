import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import {
  Focus,
  X,
  ArrowLeft,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";

export default function FocusModeExitDialog({
  isOpen,
  focusTasks,
  taskStatuses,
  onConfirm,
  onCancel,
}) {
  const [selectedOption, setSelectedOption] = useState("revert");
  const [selectedStatusId, setSelectedStatusId] = useState("");

  if (!isOpen) return null;

  // Get non-focus statuses for selection
  const availableStatuses = taskStatuses.filter(
    (s) => s.is_active && !s.is_focus_mode_eligible
  );

  // Check if all tasks have previous status
  const tasksWithPreviousStatus = focusTasks.filter(t => t.previous_status_id);
  const canRevert = tasksWithPreviousStatus.length > 0;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
      <Card className="w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b bg-gradient-to-l from-amber-500 to-amber-600 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-6 h-6" />
              <div>
                <h2 className="text-lg font-bold">إنهاء وضع التركيز</h2>
                <p className="text-sm text-amber-100">
                  يجب نقل المهام قبل الإنهاء
                </p>
              </div>
            </div>
            <button
              onClick={onCancel}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <p className="text-sm text-amber-800">
              يوجد <span className="font-bold">{focusTasks.length}</span> مهمة في وضع التركيز.
            </p>
          </div>

          {/* Tasks Preview */}
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {focusTasks.map((task) => (
              <div
                key={task.id}
                className="p-2 bg-gray-50 rounded-lg border text-sm flex items-center gap-2"
              >
                <Focus className="w-4 h-4 text-indigo-500" />
                <span className="font-medium truncate">{task.title}</span>
                {task.task_number && (
                  <span className="text-xs text-gray-400 font-mono shrink-0">
                    {task.task_number}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Options */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-700">
              اختر طريقة إنهاء وضع التركيز:
            </label>
            
            <RadioGroup value={selectedOption} onValueChange={setSelectedOption} className="space-y-3">
              {/* Revert to previous status */}
              <div className={`border rounded-lg ${!canRevert ? 'opacity-50' : ''}`}>
                <label
                  htmlFor="option-revert"
                  className={`flex items-start gap-3 p-3 ${canRevert ? 'cursor-pointer hover:bg-gray-50' : 'cursor-not-allowed'}`}
                >
                  <RadioGroupItem 
                    value="revert" 
                    id="option-revert" 
                    disabled={!canRevert}
                    className="mt-0.5"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <RotateCcw className="w-4 h-4" />
                      <span className="font-medium">العودة للحالة السابقة</span>
                    </div>
                    <p className="text-xs text-gray-500">
                      {canRevert 
                        ? `سيتم إرجاع ${tasksWithPreviousStatus.length} مهمة للحالة التي كانت عليها قبل وضع التركيز`
                        : 'لا توجد مهام بحالة سابقة محفوظة'
                      }
                    </p>
                  </div>
                </label>
              </div>

              {/* Select new status */}
              <div className="border rounded-lg">
                <label
                  htmlFor="option-select"
                  className="flex items-start gap-3 p-3 cursor-pointer hover:bg-gray-50"
                >
                  <RadioGroupItem 
                    value="select_status" 
                    id="option-select"
                    className="mt-0.5"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <ArrowLeft className="w-4 h-4" />
                      <span className="font-medium">نقل لحالة محددة</span>
                    </div>
                    <p className="text-xs text-gray-500 mb-2">
                      اختر الحالة التي تريد نقل جميع المهام إليها
                    </p>
                    
                    {selectedOption === "select_status" && (
                      <Select value={selectedStatusId} onValueChange={setSelectedStatusId}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="اختر الحالة..." />
                        </SelectTrigger>
                        <SelectContent align="end">
                          {availableStatuses.map((status) => (
                            <SelectItem key={status.id} value={status.id}>
                              <div className="flex items-center gap-2">
                                <div
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: status.color }}
                                />
                                {status.name}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </label>
              </div>
            </RadioGroup>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50 flex items-center justify-between">
          <Button variant="outline" onClick={onCancel}>
            إلغاء
          </Button>
          <Button
            onClick={() => onConfirm(selectedStatusId, selectedOption === "revert")}
            disabled={selectedOption === "select_status" && !selectedStatusId}
            className="bg-amber-600 hover:bg-amber-700"
          >
            {selectedOption === "revert" ? (
              <>
                <RotateCcw className="w-4 h-4 ml-2" />
                إرجاع وإنهاء التركيز
              </>
            ) : (
              <>
                <ArrowLeft className="w-4 h-4 ml-2" />
                نقل وإنهاء التركيز
              </>
            )}
          </Button>
        </div>
      </Card>
    </div>
  );
}