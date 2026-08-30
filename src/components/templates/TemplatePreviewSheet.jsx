import React from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { File as FileIcon, Download } from "lucide-react";
import { downloadFile } from "@/components/utils/downloadFile";
import { detectFileType } from "@/components/templates/AttachmentBox";
import OfficePreview from "@/components/templates/OfficePreview";

/**
 * لوحة منزلقة لعرض مستند النموذج (صورة / فيديو / PDF) مع زر تنزيل.
 */
export default function TemplatePreviewSheet({ file, canDownload = true, onClose }) {
  const type = file?.type || detectFileType(file?.name);
  const isImage = type === "image";
  const isVideo = type === "video";
  const isPdf = type === "pdf";
  const isOffice = type === "word" || type === "excel";

  return (
    <Sheet open={!!file} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="left" className="w-full sm:max-w-4xl p-0 flex flex-col" dir="rtl">
        <SheetHeader className="px-4 py-3 border-b border-gray-200 flex flex-row items-center justify-between space-y-0" dir="rtl">
          <SheetTitle className="truncate text-gray-800 text-base">{file?.name}</SheetTitle>
          {file?.url && canDownload && (
            <button
              onClick={() => downloadFile(file.url, file.name)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md hover:bg-green-50 text-green-600 text-sm shrink-0"
              title="تنزيل"
            >
              <Download className="w-4 h-4" /> تنزيل
            </button>
          )}
        </SheetHeader>
        <div className="flex-1 overflow-auto flex items-center justify-center bg-gray-50 p-4">
          {file?.url ? (
            isImage ? (
              <img src={file.url} alt={file.name} className="max-w-full max-h-full object-contain" />
            ) : isVideo ? (
              <video src={file.url} controls className="max-w-full max-h-full" />
            ) : isPdf ? (
              <iframe src={file.url} title={file.name} className="w-full h-[85vh] border-0" />
            ) : isOffice ? (
              <div className="w-full h-[85vh]">
                <OfficePreview url={file.url} fileName={file.name} />
              </div>
            ) : (
              <div className="text-center py-12">
                <FileIcon className="w-16 h-16 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 mb-4">لا يمكن عرض هذا النوع من الملفات مباشرة</p>
                {canDownload && (
                  <button
                    onClick={() => downloadFile(file.url, file.name)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    <Download className="w-4 h-4" /> تنزيل الملف
                  </button>
                )}
              </div>
            )
          ) : (
            <p className="text-gray-400">لا يوجد ملف للعرض</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}