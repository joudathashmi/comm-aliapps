import React, { useState } from "react";
import {
  FileText,
  Image as ImageIcon,
  Download,
  Maximize2,
  Video,
  File,
  FileSpreadsheet,
  X,
  Music,
} from "lucide-react";
import { Sheet, SheetContent, SheetClose, SheetTitle } from "@/components/ui/sheet";

const isImage = (att) =>
  (att.type || "").startsWith("image/") ||
  /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(att.name || att.url || "");
const isVideo = (att) =>
  (att.type || "").startsWith("video/") ||
  /\.(mp4|mov|avi|webm|mkv)$/i.test(att.name || att.url || "");
const isAudio = (att) =>
  (att.type || "").startsWith("audio/") ||
  /\.(mp3|wav|ogg|m4a|aac|weba|opus)$/i.test(att.name || att.url || "");
const isPdf = (att) =>
  (att.type || "") === "application/pdf" || /\.pdf$/i.test(att.name || "");
const isEmbeddable = (att) => {
  const url = att.url || "";
  // الملفات المخزنة في النظام (base44) قابلة للتضمين؛ الروابط الخارجية (SharePoint) محجوبة
  return /base44/i.test(url) || url.startsWith("data:") || url.startsWith("blob:");
};

function iconFor(att) {
  if (isImage(att)) return ImageIcon;
  if (isVideo(att)) return Video;
  if (isAudio(att)) return Music;
  if (isPdf(att)) return FileText;
  if (/\.(xlsx|xls|csv)$/i.test(att.name || "")) return FileSpreadsheet;
  return File;
}

function formatSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} ب`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} ك.ب`;
  return `${(bytes / 1024 / 1024).toFixed(1)} م.ب`;
}

export default function TeamsAttachmentCard({ attachment }) {
  const att = attachment || {};
  const Icon = iconFor(att);
  const name = att.name || "مرفق";
  const url = att.url || "#";
  const image = isImage(att);
  const video = isVideo(att);
  const [previewOpen, setPreviewOpen] = useState(false);

  const handleOpen = (e) => {
    e?.stopPropagation?.();
    if (!url || url === "#") return;
    setPreviewOpen(true);
  };

  const handleDownload = async (e) => {
    e.stopPropagation();
    if (!url || url === "#") return;
    // جلب الملف كـ blob لإجبار التنزيل المباشر بدلاً من الفتح في تبويب
    try {
      const res = await fetch(url, { mode: "cors" });
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
    } catch {
      // fallback للروابط غير القابلة للجلب (CORS) - فتح مباشر
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.target = "_blank";
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  return (
    <div
      className="rounded-lg border border-gray-200 bg-white overflow-hidden max-w-full shadow-sm"
      dir="rtl"
    >
      {/* رأس البطاقة: أيقونة الملف + الاسم + أزرار الإجراءات */}
      <div className="flex items-center gap-2 px-2.5 py-2 border-b border-gray-100">
        <div
          className={`w-8 h-8 rounded shrink-0 flex items-center justify-center ${
            isPdf(att)
              ? "bg-red-50 text-red-600"
              : image
              ? "bg-blue-50 text-blue-600"
              : video
              ? "bg-purple-50 text-purple-600"
              : "bg-gray-100 text-gray-600"
          }`}
        >
          <Icon className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-gray-800 truncate" title={name}>
            {name}
          </p>
          {att.size ? (
            <p className="text-[10px] text-gray-400">{formatSize(att.size)}</p>
          ) : null}
        </div>
        <div className="flex items-center shrink-0">
          <button
            onClick={handleOpen}
            className="p-1.5 text-gray-500 hover:text-sky-600 hover:bg-sky-50 rounded transition-colors"
            title="عرض في نافذة منبثقة"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-gray-200" />
          <button
            onClick={handleDownload}
            className="p-1.5 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded transition-colors"
            title="تنزيل"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* منطقة المعاينة */}
      {image && isEmbeddable(att) ? (
        <div
          className="bg-gray-50 flex items-center justify-center max-h-52 overflow-hidden cursor-zoom-in"
          onClick={handleOpen}
        >
          <img
            src={url}
            alt={name}
            className="max-h-52 w-auto object-contain"
            loading="lazy"
          />
        </div>
      ) : video && isEmbeddable(att) ? (
        <div className="bg-black flex items-center justify-center max-h-52">
          <video src={url} controls className="max-h-52 w-full object-contain" />
        </div>
      ) : isAudio(att) && isEmbeddable(att) ? (
        <div className="px-2.5 py-3 bg-gray-50">
          <audio src={url} controls className="w-full" />
        </div>
      ) : (
        <div
          className="px-2.5 py-3 bg-gray-50 flex items-center gap-2 cursor-pointer hover:bg-gray-100 transition-colors"
          onClick={() => { if (url && url !== "#") window.open(url, "_blank", "noopener,noreferrer"); }}
        >
          <Icon className="w-6 h-6 text-gray-400" />
          <span className="text-xs text-gray-500">اضغط لفتح الملف في نافذة جديدة</span>
        </div>
      )}

      {/* لوحة منزلقة لعرض المرفق */}
      <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
        <SheetContent
          side="left"
          className="w-full sm:max-w-3xl p-0 overflow-y-auto"
          style={{ maxWidth: "85vw" }}
          dir="rtl"
          hideClose
        >
          <SheetTitle className="sr-only">{name}</SheetTitle>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-4 py-3 border-b bg-white">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-900 truncate" title={name}>
                {name}
              </p>
              {att.size ? (
                <p className="text-[11px] text-gray-400">{formatSize(att.size)}</p>
              ) : null}
            </div>
            <div className="flex items-center shrink-0">
              <button
                onClick={handleDownload}
                className="p-2 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded-full transition-colors"
                title="تنزيل"
              >
                <Download className="w-4 h-4" />
              </button>
              <div className="w-px h-5 bg-gray-200 mx-1" />
              <SheetClose asChild>
                <button
                  className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                  title="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </SheetClose>
            </div>
          </div>
          <div className="p-4 flex justify-center items-center bg-gray-50 min-h-[60vh]">
            {!isEmbeddable(att) ? (
              <div className="text-center p-8 max-w-md">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-amber-50 flex items-center justify-center">
                  <Icon className="w-8 h-8 text-amber-500" />
                </div>
                <p className="text-gray-700 font-medium mb-1">هذا المرفق مخزّن في SharePoint</p>
                <p className="text-gray-500 text-sm mb-5 leading-relaxed">
                  لا يمكن تضمينه داخل اللوحة لأسباب أمان من مايكروسوفت. يمكنك فتحه أو تنزيله مباشرةً.
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
                    className="inline-flex items-center gap-1.5 text-sm bg-sky-600 text-white px-4 py-2 rounded-lg hover:bg-sky-700 transition-colors"
                  >
                    <Maximize2 className="w-4 h-4" />
                    فتح في نافذة جديدة
                  </button>
                  <button
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1.5 text-sm bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    تنزيل
                  </button>
                </div>
              </div>
            ) : image ? (
              <img
                src={url}
                alt={name}
                className="max-w-full max-h-[75vh] object-contain rounded"
              />
            ) : video ? (
              <video src={url} controls className="max-w-full max-h-[75vh] rounded" />
            ) : isAudio(att) ? (
              <audio src={url} controls className="w-full max-w-md" />
            ) : isPdf(att) ? (
              <iframe
                src={url}
                title={name}
                className="w-full h-[75vh] rounded border border-gray-200"
              />
            ) : (
              <div className="text-center p-8">
                <Icon className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                <p className="text-gray-600 mb-4">لا يمكن عرض هذا الملف مباشرةً</p>
                <button
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 text-sm text-green-600 hover:underline"
                >
                  <Download className="w-4 h-4" />
                  تنزيل الملف
                </button>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}