import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle } from "lucide-react";

export default function QualityRatingDialog({
  open,
  onOpenChange,
  qualityLevels = [],
  currentValue = null,
  currentReason = "",
  onConfirm,
  isLoading = false,
}) {
  const [selectedValue, setSelectedValue] = useState(currentValue);
  const [reason, setReason] = useState(currentReason);

  const handleConfirm = () => {
    if (!selectedValue) return;
    onConfirm(selectedValue, reason);
    setSelectedValue(null);
    setReason("");
  };

  const selectedLevel = qualityLevels.find(level => level.value === selectedValue);
  const requiresReason = selectedLevel?.require_reason;

  // ترتيب من الأعلى للأدنى (5 نجوم → 1 نجمة)
  const sortedLevels = [...qualityLevels].sort((a, b) => b.value - a.value);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-lg"
        dir="rtl"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="text-right">
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
            تقييم جودة المهمة مطلوب
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* Warning Message */}
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4">
            <p className="text-sm text-amber-800 font-medium">
              يجب تقييم جودة المهمة قبل وضعها في حالة مكتملة
            </p>
          </div>

          {/* Quality Rating */}
          <div>
            <label className="text-sm font-bold text-gray-700 mb-4 block">
              تقييم الجودة:
            </label>

            <div className="grid gap-3">
              {sortedLevels.map((level) => {
                const isSelected = selectedValue === level.value;
                return (
                  <button
                    key={level.value}
                    onClick={() => setSelectedValue(level.value)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all text-right ${
                      isSelected
                        ? "border-opacity-100 shadow-md"
                        : "border-gray-200 hover:border-gray-300 bg-white"
                    }`}
                    style={
                      isSelected
                        ? {
                            backgroundColor: level.color + "15",
                            borderColor: level.color,
                          }
                        : {}
                    }
                  >
                    <span className="text-2xl shrink-0">{level.icon}</span>
                    <span
                      className="font-semibold text-sm flex-1 text-right"
                      style={{ color: isSelected ? level.color : "#374151" }}
                    >
                      {level.label}
                    </span>
                    {isSelected && (
                      <div
                        className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                        style={{ backgroundColor: level.color }}
                      >
                        <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reason Text Area */}
          {selectedValue && requiresReason && (
            <div>
              <label className="text-sm font-bold text-gray-700 mb-2 block">
                سبب التقييم <span className="text-red-500">*</span>
              </label>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="أضف سبب التقييم..."
                className="min-h-20 text-sm"
              />
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-3 pt-4 border-t">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 h-11"
              disabled={isLoading}
            >
              إلغاء
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={!selectedValue || (requiresReason && !reason.trim()) || isLoading}
              className="flex-1 h-11 bg-green-600 hover:bg-green-700 text-white"
            >
              {isLoading ? "جاري التحديث..." : "متابعة"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}