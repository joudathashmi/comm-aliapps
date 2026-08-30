import React from "react";
import {
  FileText, FileSpreadsheet, FileImage, FileVideo, File as FileIcon,
  Upload, PanelRightOpen, Download, Eye, X
} from "lucide-react";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle
} from "@/components/ui/sheet";
import { downloadFile } from "@/components/utils/downloadFile";
import OfficePreview from "@/components/templates/OfficePreview";

const TYPE_META = {
  word: { label: "Word", icon: FileText, color: "#2b579a", accept: ".doc,.docx" },
  excel: { label: "Excel", icon: FileSpreadsheet, color: "#217346", accept: ".xls,.xlsx" },
  pdf: { label: "PDF", icon: FileText, color: "#d32f2f", accept: ".pdf" },
  image: { label: "صورة", icon: FileImage, color: "#7c3aed", accept: "image/*" },
  video: { label: "فيديو", icon: FileVideo, color: "#ea580c", accept: "video/*" },
  other: { label: "ملف", icon: FileIcon, color: "#475569", accept: "" },
};

export function detectFileType(fileName = "") {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (["doc", "docx"].includes(ext)) return "word";
  if (["xls", "xlsx", "csv"].includes(ext)) return "excel";
  if (ext === "pdf") return "pdf";
  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"].includes(ext)) return "image";
  if (["mp4", "avi", "mov", "mkv", "webm"].includes(ext)) return "video";
  return "other";
}

export function getTypeMeta(type) {
  return TYPE_META[type] || TYPE_META.other;
}

/**
 * المربع الموحد للمرفقات: زر رفع + زر تكبير (نافذة عائمة) + زر تنزيل
 * مع فواصل خطية بين العناصر.
 */
export default function AttachmentBox({
  fileUrl,
  fileName,
  fileType,
  onUpload,
  onDownload,
  showPreview = true,
  compact = false,
  canDownload = true,
}) {
  const [showModal, setShowModal] = React.useState(false);
  const type = fileType || detectFileType(fileName);
  const meta = getTypeMeta(type);
  const Icon = meta.icon;

  const handleDownload = (e) => {
    e?.stopPropagation();
    if (onDownload) onDownload();
    else if (fileUrl) downloadFile(fileUrl, fileName);
  };

  const isImage = type === "image";
  const isVideo = type === "video";
  const isPdf = type === "pdf";
  const isOffice = type === "word" || type === "excel";

  return (
    <>
      <div
        className="flex items-stretch rounded-lg border border-gray-200 overflow-hidden bg-white"
        dir="rtl"
      >
        {/* معاينة/أيقونة الملف */}
        <div className="flex items-center gap-2 px-3 py-2 flex-1 min-w-0">
          <div
            className="w-9 h-9 rounded-md flex items-center justify-center shrink-0"
            style={{ backgroundColor: meta.color + "15" }}
          >
            <Icon className="w-5 h-5" style={{ color: meta.color }} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-gray-800 truncate">
              {fileName || "لم يتم رفع ملف"}
            </p>
            {fileName && (
              <p className="text-xs text-gray-400">{meta.label}</p>
            )}
          </div>
        </div>

        {/* فواصل + أزرار */}
        <div className="flex items-stretch">
          {onUpload && (
            <button
              type="button"
              onClick={onUpload}
              className="flex items-center justify-center px-3 hover:bg-blue-50 transition-colors border-r border-gray-200"
              title="رفع ملف"
            >
              <Upload className="w-4 h-4 text-blue-600" />
            </button>
          )}

          {showPreview && fileUrl && (
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="flex items-center justify-center px-3 hover:bg-purple-50 transition-colors border-r border-gray-200"
              title="تكبير / عرض"
            >
              <PanelRightOpen className="w-4 h-4" style={{ color: '#000000', transform: 'scaleX(-1)' }} />
            </button>
          )}

          {canDownload && fileUrl && (
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center justify-center px-3 hover:bg-green-50 transition-colors border-r border-gray-200"
              title="تنزيل"
            >
              <Download className="w-4 h-4 text-green-600" />
            </button>
          )}
        </div>
      </div>

      {/* لوحة العرض المنزلقة */}
      <Sheet open={showModal} onOpenChange={setShowModal}>
        <SheetContent side="left" className="w-full sm:max-w-3xl p-0 flex flex-col" dir="rtl">
          <SheetHeader className="px-4 py-3 border-b border-gray-200">
            <SheetTitle className="truncate text-gray-800">{fileName}</SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-auto flex items-center justify-center bg-gray-50 p-4">
            {isImage ? (
              <img src={fileUrl} alt={fileName} className="max-w-full max-h-full object-contain" />
            ) : isVideo ? (
              <video src={fileUrl} controls className="max-w-full max-h-full" />
            ) : isPdf ? (
              <iframe src={fileUrl} title={fileName} className="w-full h-[80vh] border-0" />
            ) : isOffice ? (
              <div className="w-full h-[80vh]">
                <OfficePreview url={fileUrl} fileName={fileName} />
              </div>
            ) : (
              <div className="text-center py-12">
                <FileIcon className="w-16 h-16 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 mb-4">لا يمكن عرض هذا النوع من الملفات مباشرة</p>
                {canDownload && (
                  <button
                    onClick={handleDownload}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    <Download className="w-4 h-4" /> تنزيل الملف
                  </button>
                )}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}