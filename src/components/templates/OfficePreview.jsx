import React from "react";
import { FileText, FileSpreadsheet, Loader2, AlertCircle } from "lucide-react";
import { detectFileType } from "@/components/templates/AttachmentBox";

/**
 * عارض مدمج لملفات الوورد والإكسل داخل التطبيق (بدون تنزيل على جهاز المستخدم).
 * - ملفات Word (.docx): تُعرض عبر mammoth (تحويل إلى HTML).
 * - ملفات Excel (.xlsx/.xls/.csv): تُعرض عبر SheetJS (xlsx) كجداول HTML.
 * ملاحظة: صيغة .doc القديمة غير مدعومة من mammoth.
 */
export default function OfficePreview({ url, fileName }) {
  const type = detectFileType(fileName);
  const [status, setStatus] = React.useState("loading"); // loading | done | error
  const [html, setHtml] = React.useState("");
  const [errorMsg, setErrorMsg] = React.useState("");
  const [sheetTabs, setSheetTabs] = React.useState([]);
  const [activeSheet, setActiveSheet] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setHtml("");
    setSheetTabs([]);
    setErrorMsg("");

    (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error("تعذر تحميل الملف (" + res.status + ")");
        const arrayBuffer = await res.arrayBuffer();

        if (type === "word") {
          const ext = (fileName || "").split(".").pop()?.toLowerCase();
          if (ext === "doc") {
            throw new Error("صيغة .doc القديمة غير مدعومة للعرض المباشر. يُرجى استخدام صيغة .docx");
          }
          const { renderAsync } = await import("docx-preview");
          // نعرض الملف الحقيقي بكامل تنسيقه (صفحات، هوامش، رؤوس، جداول، صور) دون إمكانية التعديل
          const blob = new Blob([arrayBuffer], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
          const tempDiv = document.createElement("div");
          await renderAsync(blob, tempDiv, null, {
            inWrapper: true,
            ignoreWidth: false,
            ignoreHeight: false,
            breakPages: true,
            experimental: true,
            useBase64URL: true,
            renderHeaders: true,
            renderFooters: true,
            renderFootnotes: true,
            renderEndnotes: true,
          });
          if (cancelled) return;
          setHtml(tempDiv.innerHTML || "<p style='color:#9ca3af'>الملف لا يحتوي على محتوى</p>");
          setStatus("done");
        } else if (type === "excel") {
          const XLSX = await import("xlsx");
          const wb = XLSX.read(arrayBuffer, { type: "array" });
          if (cancelled) return;
          const tabs = wb.SheetNames.map((name) => {
            const ws = wb.Sheets[name];
            return { name, html: XLSX.utils.sheet_to_html(ws, { id: "sheet-" + name, editable: false }) };
          });
          setSheetTabs(tabs);
          setActiveSheet(0);
          setStatus(tabs.length > 0 ? "done" : "error");
          if (tabs.length === 0) setErrorMsg("الملف لا يحتوي على أوراق بيانات");
        } else {
          throw new Error("نوع ملف غير مدعوم للعرض المباشر");
        }
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(err.message || "حدث خطأ أثناء تحميل الملف");
        setStatus("error");
      }
    })();

    return () => { cancelled = true; };
  }, [url, fileName, type]);

  if (status === "loading") {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-gray-500">
        <Loader2 className="w-10 h-10 animate-spin mb-3" style={{ color: 'var(--primary-color)' }} />
        <p className="text-sm">جاري تحميل الملف للعرض...</p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center px-4">
        <AlertCircle className="w-12 h-12 text-amber-400 mb-3" />
        <p className="text-gray-600 font-medium mb-1">تعذر عرض الملف مباشرة</p>
        <p className="text-sm text-gray-400">{errorMsg}</p>
      </div>
    );
  }

  if (type === "word") {
    return (
      <div className="w-full h-full overflow-auto bg-gray-200 py-6 px-4 flex justify-center">
        <style>{`
          .docx-wrapper {
            background: transparent !important;
            padding: 0 !important;
          }
          .docx-wrapper > section.docx {
            background: #fff !important;
            box-shadow: 0 4px 16px rgba(0,0,0,0.15) !important;
            margin: 0 auto 20px !important;
          }
          .docx-wrapper * {
            user-select: none;
            -webkit-user-select: none;
          }
        `}</style>
        <div
          className="docx-container"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    );
  }

  if (type === "excel") {
    const active = sheetTabs[activeSheet];
    return (
      <div className="w-full h-full flex flex-col bg-[#f3f4f6]" dir="rtl">
        <style>{`
          .excel-sheet table {
            border-collapse: collapse !important;
            width: 100% !important;
            font-family: 'Segoe UI', Arial, sans-serif !important;
            font-size: 13px !important;
            direction: rtl;
          }
          .excel-sheet td, .excel-sheet th {
            border: 1px solid #d1d5db !important;
            padding: 4px 8px !important;
            text-align: center !important;
            vertical-align: middle !important;
            white-space: nowrap !important;
            background: #fff !important;
            color: #111 !important;
            height: 22px !important;
          }
          .excel-sheet tr:first-child td {
            background: #1f6f43 !important;
            color: #fff !important;
            font-weight: 600 !important;
            border-color: #155732 !important;
          }
          .excel-sheet table tr:nth-child(even) td {
            background: #f9fafb !important;
          }
          .excel-sheet table tr:first-child + tr td {
            background: #e6f4ea !important;
            font-weight: 500 !important;
          }
        `}</style>
        {sheetTabs.length > 1 && (
          <div className="flex gap-1 px-3 py-2 border-b border-gray-300 bg-white overflow-x-auto">
            {sheetTabs.map((t, i) => (
              <button
                key={t.name}
                onClick={() => setActiveSheet(i)}
                className={`px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors border-b-2 ${
                  i === activeSheet
                    ? "text-white border-transparent"
                    : "text-gray-600 hover:bg-gray-100 border-transparent"
                }`}
                style={i === activeSheet ? { backgroundColor: '#1f6f43' } : {}}
              >
                {t.name}
              </button>
            ))}
          </div>
        )}
        <div className="flex-1 overflow-auto p-4">
          {active && (
            <div
              className="excel-sheet w-full shadow-md"
              dangerouslySetInnerHTML={{ __html: active.html }}
            />
          )}
        </div>
      </div>
    );
  }

  return null;
}