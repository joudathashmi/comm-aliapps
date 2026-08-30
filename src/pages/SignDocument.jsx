import React, { useState } from 'react';
import { PenTool, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import SignDocumentSlidePanel from '@/components/signatures/SignDocumentSlidePanel';

export default function SignDocument() {
  const [open, setOpen] = useState(false);

  return (
    <div className="p-6 max-w-2xl mx-auto flex flex-col items-center justify-center min-h-[60vh]" dir="rtl">
      <div className="bg-white rounded-2xl border shadow-sm p-10 text-center w-full space-y-6">
        <div className="w-16 h-16 bg-teal-100 rounded-2xl flex items-center justify-center mx-auto">
          <PenTool className="w-8 h-8 text-teal-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">توقيع المستندات وتختيمها</h1>
          <p className="text-gray-500 text-sm">
            يمكنك إضافة توقيعات وأختام متعددة في نفس الوقت على صفحات مختلفة من المستند
          </p>
        </div>
        <Button
          onClick={() => setOpen(true)}
          className="btn-primary text-white h-12 px-8 text-base gap-2"
        >
          <Plus className="w-5 h-5" />
          بدء التوقيع أو التختيم
        </Button>
      </div>

      <SignDocumentSlidePanel open={open} onOpenChange={setOpen} />
    </div>
  );
}