import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, Download, Maximize2, X } from "lucide-react";
import { formatDate } from "@/components/utils/dateHelpers";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const typeLabels = {
  supplier_payment: "دفع لمورد",
  cash_advance: "صرف نقدي",
  employee_advance: "سلفة موظف",
  settlement: "تسوية",
  bank_transfer: "تحويل بنكي",
  invoice_approval: "اعتماد فاتورة",
  credit_limit: "حد ائتماني",
  customer_discount: "خصم عميل"
};

const paymentMethodLabels = {
  bank_transfer: "حوالة بنكية",
  check: "شيك",
  cash: "نقداً",
  payment_gateway: "منصة دفع"
};

export default function RequestInfo({ request }) {
  const [previewFile, setPreviewFile] = useState(null);

  const handleDownload = async (file) => {
    try {
      const res = await fetch(file.url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch {
      const link = document.createElement('a');
      link.href = file.url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const getFileType = (file) => {
    if (file.type?.startsWith('image/')) return 'image';
    if (file.type?.startsWith('video/')) return 'video';
    if (file.type?.includes('pdf') || file.name?.toLowerCase().endsWith('.pdf')) return 'pdf';
    if (file.type?.startsWith('audio/')) return 'audio';
    return 'other';
  };

  return (
    <Card className="shadow-lg border-none">
      <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
        <CardTitle className="text-xl">تفاصيل الطلب</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="space-y-6">
          {/* Amount Section */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-6">
            <p className="text-sm text-gray-600 mb-2">المبلغ الإجمالي</p>
            <h2 className="text-4xl font-bold text-blue-900">
              {request.amount?.toLocaleString('ar-SA')}
              <span className="text-xl mr-2">{request.currency || 'ريال'}</span>
            </h2>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500 mb-1">نوع الطلب</p>
              <p className="font-semibold">{typeLabels[request.request_type] || request.request_type}</p>
            </div>

            {request.supplier_name && (
              <div>
                <p className="text-sm text-gray-500 mb-1">المورد</p>
                <p className="font-semibold">{request.supplier_name}</p>
              </div>
            )}

            {request.employee_name && (
              <div>
                <p className="text-sm text-gray-500 mb-1">الموظف</p>
                <p className="font-semibold">{request.employee_name}</p>
              </div>
            )}

            {request.invoice_number && (
              <div>
                <p className="text-sm text-gray-500 mb-1">رقم الفاتورة</p>
                <p className="font-semibold">{request.invoice_number}</p>
              </div>
            )}

            {request.payment_method && (
              <div>
                <p className="text-sm text-gray-500 mb-1">طريقة الدفع</p>
                <p className="font-semibold">{paymentMethodLabels[request.payment_method]}</p>
              </div>
            )}

            {request.due_date && (
              <div>
                <p className="text-sm text-gray-500 mb-1">تاريخ الاستحقاق</p>
                <p className="font-semibold">
                  {formatDate(request.due_date)}
                </p>
              </div>
            )}

            {request.project && (
              <div>
                <p className="text-sm text-gray-500 mb-1">المشروع</p>
                <p className="font-semibold">{request.project}</p>
              </div>
            )}

            {request.branch && (
              <div>
                <p className="text-sm text-gray-500 mb-1">الفرع</p>
                <p className="font-semibold">{request.branch}</p>
              </div>
            )}
          </div>

          {/* Purpose */}
          {request.purpose && (
            <div>
              <p className="text-sm text-gray-500 mb-2">الغرض</p>
              <p className="text-gray-800 bg-gray-50 p-4 rounded-lg">{request.purpose}</p>
            </div>
          )}

          {/* Attachments */}
          {request.attachments && request.attachments.length > 0 && (
            <div>
              <p className="text-sm text-gray-500 mb-3">المرفقات</p>
              <div className="border-2 border-dashed border-teal-400 rounded-lg bg-white overflow-hidden">
                {request.attachments.map((file, index) => (
                  <div key={index} className={`flex items-stretch ${index > 0 ? 'border-t border-gray-300' : ''}`}>
                    {/* اسم الملف */}
                    <div className="flex items-center gap-2 flex-1 p-3">
                      <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                      <span className="text-sm font-medium truncate">{file.name}</span>
                    </div>
                    {/* زر التكبير */}
                    <button
                      onClick={() => setPreviewFile(file)}
                      className="flex items-center justify-center px-4 border-r border-gray-300 hover:bg-gray-50 transition-colors"
                      title="عرض"
                    >
                      <Maximize2 className="w-5 h-5 text-gray-600" />
                    </button>
                    {/* زر التنزيل */}
                    <button
                      onClick={() => handleDownload(file)}
                      className="flex items-center justify-center px-4 border-r border-gray-300 hover:bg-blue-50 transition-colors"
                      title="تنزيل"
                    >
                      <Download className="w-5 h-5 text-blue-600" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* نافذة المعاينة */}
          <Dialog open={!!previewFile} onOpenChange={() => setPreviewFile(null)}>
            <DialogContent className="max-w-4xl max-h-[90vh]">
              <DialogHeader>
                <DialogTitle className="text-right">{previewFile?.name}</DialogTitle>
              </DialogHeader>
              <div className="flex items-center justify-center min-h-[400px] bg-gray-100 rounded-lg overflow-auto">
                {previewFile && (() => {
                  const ft = getFileType(previewFile);
                  if (ft === 'image') return <img src={previewFile.url} alt={previewFile.name} className="max-w-full max-h-[70vh] object-contain" />;
                  if (ft === 'video') return <video src={previewFile.url} controls className="max-w-full max-h-[70vh]" />;
                  if (ft === 'pdf') return <iframe src={previewFile.url} className="w-full h-[70vh]" title={previewFile.name} />;
                  if (ft === 'audio') return <audio src={previewFile.url} controls className="w-full" />;
                  return (
                    <div className="text-center p-8">
                      <FileText className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                      <p className="text-gray-600">لا يمكن معاينة هذا الملف</p>
                    </div>
                  );
                })()}
              </div>
            </DialogContent>
          </Dialog>

          {/* Request Source */}
          {request.request_source && (
            <div className="border-t pt-4">
              <p className="text-sm text-gray-500 mb-2">مصدر الطلب</p>
              <Badge className={`${request.request_source === 'automated' ? 'bg-blue-100 text-blue-800 border border-blue-300' : 'bg-gray-100 text-gray-800 border border-gray-300'}`}>
                {(() => {
                  if (request.request_source === 'automated') {
                    const templateType = request.automated_request?.template_type;
                    if (templateType === 'fixed') return '🔄 آلي - ثابت';
                    if (templateType === 'variable') return '🔄 آلي - متغير';
                    return '🔄 آلي';
                  }
                  return '✍️ يدوي';
                })()}
              </Badge>
            </div>
          )}

          {/* Created By */}
          <div className="border-t pt-4">
            <p className="text-sm text-gray-500 mb-1">منشئ الطلب</p>
            {request.creator_name ? (
              <p className="font-semibold">{request.creator_name}</p>
            ) : (
              <p className="text-sm text-gray-500 italic">يظهر بعد إرسال الطلب للاعتماد</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}