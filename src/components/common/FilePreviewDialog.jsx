import React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FileText } from "lucide-react";

export default function FilePreviewDialog({ previewFile, onClose }) {
  return (
    <Dialog open={!!previewFile} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] p-0 overflow-hidden" dir="rtl">
        {previewFile && (
          <div className="p-4">
            <h3 className="font-semibold mb-4 text-right">{previewFile.name}</h3>
            <div className="flex justify-center items-center bg-gray-100 rounded-lg min-h-[400px]">
              {previewFile.type?.startsWith("image/") ? (
                <img src={previewFile.url} alt={previewFile.name} className="max-w-full max-h-[70vh] object-contain" />
              ) : previewFile.type?.startsWith("video/") ? (
                <video src={previewFile.url} controls className="max-w-full max-h-[70vh]" />
              ) : previewFile.type === "application/pdf" ? (
                <iframe src={previewFile.url} className="w-full h-[70vh]" title={previewFile.name} />
              ) : (
                <div className="text-center p-8">
                  <FileText className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-600">لا يمكن عرض هذا الملف</p>
                  <a href={previewFile.url} download={previewFile.name} className="mt-4 inline-block text-teal-600 hover:underline">
                    تحميل الملف
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}