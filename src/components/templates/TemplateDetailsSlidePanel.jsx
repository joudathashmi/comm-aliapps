import React from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import TemplateDetails from "@/pages/TemplateDetails";

/**
 * لوحة منزلقة تعرض صفحة تفاصيل النموذج الكاملة مباشرة.
 */
export default function TemplateDetailsSlidePanel({ open, onOpenChange, templateId }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        hideClose
        className="w-full sm:max-w-5xl p-0 overflow-y-auto"
        style={{ maxWidth: "90vw" }}
      >
        <div dir="rtl" className="min-h-full">
          {open && templateId ? (
            <TemplateDetails key={templateId} templateId={templateId} />
          ) : (
            <div className="p-6 text-center text-gray-400">جاري التحميل...</div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}