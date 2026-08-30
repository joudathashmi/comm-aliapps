import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ChevronDown, ChevronUp, FileText } from "lucide-react";

export default function AccountingInfoAccordion({ request }) {
  const [isOpen, setIsOpen] = useState(true);

  if (!request?.accounting_reference_number) return null;

  return (
    <Card className="shadow-lg border-none rounded-xl bg-white">
      <CardHeader 
        className={`bg-white cursor-pointer hover:bg-gray-50 transition-colors ${!isOpen ? 'rounded-xl border-none' : 'rounded-t-xl border-b'}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            معلومات التقييد المحاسبي
          </CardTitle>
          {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </div>
      </CardHeader>
      {isOpen && (
        <CardContent className="p-4">
          <Card className="shadow-md border border-gray-200 rounded-xl">
            <CardContent className="p-5">
              <div className="space-y-2.5">
                <div className="flex items-center py-2.5 border-b border-gray-200">
                  <span className="font-bold text-gray-900">نوع الوثيقة</span>
                  <span className="mx-1 text-gray-400">:</span>
                  <span className="text-gray-700">
                    {request.accounting_document_type || 'سند محاسبي'}
                  </span>
                </div>
                <div className="flex items-center py-2.5">
                  <span className="font-bold text-gray-900">رقم السند</span>
                  <span className="mx-1 text-gray-400">:</span>
                  <span className="text-lg font-bold text-gray-900 font-mono">
                    {request.accounting_reference_number}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </CardContent>
      )}
    </Card>
  );
}