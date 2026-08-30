import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { Type as TypeIcon, Plus, Trash2, Move, ChevronLeft, ChevronRight, File, CheckCircle2, X, Maximize2 } from "lucide-react";
import { loadPdfJsLib, uploadTextImage } from "./textCanvas";
import TextFormatFloatingBar from "./TextFormatFloatingBar";

// ─── SlidePanel ────────────────────────────────────────────────────────────────
function SlidePanel({ open, onClose, busy, title, subtitle, icon: Icon, children, footer }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !busy) onClose(); };
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy]);
  if (!open) return null;
  return (
    <>
      <style>{`@keyframes sldLeft{from{transform:translateX(-100%)}to{transform:translateX(0)}}`}</style>
      <div className="fixed inset-0 bg-black/40 z-40" onClick={() => { if (!busy) onClose(); }} />
      <div dir="rtl" className="fixed top-0 left-0 h-full bg-white z-50 shadow-2xl flex flex-col" style={{ width: "70%", animation: "sldLeft 0.3s ease-out" }}>
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <div className="flex items-center gap-2">
            <Icon className="w-5 h-5 text-amber-600" />
            <div>
              <h2 className="font-semibold text-gray-800 text-sm">{title}</h2>
              {subtitle && <p className="text-xs text-gray-500 truncate max-w-sm">{subtitle}</p>}
            </div>
          </div>
          <button onClick={() => { if (!busy) onClose(); }} disabled={busy} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-40"><X className="w-5 h-5 text-gray-500" /></button>
        </div>
        <div className="flex-1 flex flex-col overflow-hidden min-h-0">{children}</div>
        {footer && <div className="flex gap-2 px-4 py-3 shrink-0 border-t">{footer}</div>}
      </div>
    </>
  );
}

export default function TextOnlyDialog({
  open, onClose, attachment, currentUser, getSignedUrl,
  allowMultiple = true, allowedZones = [],
  onDone,
}) {
  const { toast } = useToast();
  const [docPreviewUrl, setDocPreviewUrl] = useState(null);
  const [docLoading, setDocLoading] = useState(false);
  const [isPdf, setIsPdf] = useState(false);
  const [isImage, setIsImage] = useState(false);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pdfCurrentPage, setPdfCurrentPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(1);
  const pdfCanvasRef = useRef(null);
  const renderTaskRef = useRef(null);
  const previewRef = useRef(null);
  const [placements, setPlacements] = useState([]);
  const [draggingId, setDraggingId] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [working, setWorking] = useState(false);

  // إعدادات النص (من المرفق) — المنفذ يكتبه إذا لم يكن محدداً مسبقاً
  const isPreset = attachment.text_preset_by_creator === true;
  const canFormat = attachment.text_formatting_by_executor === true;
  const [textContent, setTextContent] = useState(attachment.text_content || "");
  const [textFontFamily, setTextFontFamily] = useState(attachment.text_font_family || "Arial");
  const [textFontSize, setTextFontSize] = useState(attachment.text_font_size || 16);
  const [textBold, setTextBold] = useState(attachment.text_bold === true);
  const [textItalic, setTextItalic] = useState(attachment.text_italic === true);
  const [textUnderline, setTextUnderline] = useState(attachment.text_underline === true);
  const [textColor, setTextColor] = useState(attachment.text_color || "#111111");
  const defaultSize = { w: 280, h: 90 };

  useEffect(() => {
    if (!open) return;
    setPlacements([]); setDocLoading(true);
    setPdfDoc(null); setPdfCurrentPage(1); setPdfTotalPages(1);
    setTextContent(attachment.text_content || "");
    setTextFontFamily(attachment.text_font_family || "Arial");
    setTextFontSize(attachment.text_font_size || 16);
    setTextBold(attachment.text_bold === true);
    setTextItalic(attachment.text_italic === true);
    setTextUnderline(attachment.text_underline === true);
    setTextColor(attachment.text_color || "#111111");
    (async () => {
      try {
        const url = await getSignedUrl(attachment);
        setDocPreviewUrl(url);
        const name = attachment.name?.toLowerCase() || "", type = attachment.type || "";
        const pdf = type.includes("pdf") || name.endsWith(".pdf");
        const img = type.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp|svg)$/.test(name);
        setIsPdf(pdf); setIsImage(img);
        if (pdf) {
          const pdfjs = await loadPdfJsLib();
          const res = await fetch(url); const buf = await res.arrayBuffer();
          const doc = await pdfjs.getDocument({ data: buf }).promise;
          setPdfTotalPages(doc.numPages); setPdfDoc(doc);
        }
      } catch { setDocPreviewUrl(null); }
      finally { setDocLoading(false); }
    })();
  }, [open]);

  const renderPdfPage = async (doc, pageNum) => {
    if (renderTaskRef.current) { renderTaskRef.current.cancel(); renderTaskRef.current = null; }
    const page = await doc.getPage(pageNum);
    const vpBase = page.getViewport({ scale: 1 });
    const containerW = previewRef.current?.parentElement?.clientWidth || vpBase.width;
    const scale = containerW / vpBase.width;
    const vp = page.getViewport({ scale });
    const canvas = pdfCanvasRef.current; if (!canvas) return;
    canvas.width = vp.width; canvas.height = vp.height;
    canvas.style.width = "100%"; canvas.style.height = "auto";
    const renderTask = page.render({ canvasContext: canvas.getContext("2d"), viewport: vp });
    renderTaskRef.current = renderTask;
    try { await renderTask.promise; } catch (err) { if (err?.name !== "RenderingCancelledException") throw err; }
    renderTaskRef.current = null;
  };
  useEffect(() => { if (pdfDoc && pdfCanvasRef.current) renderPdfPage(pdfDoc, pdfCurrentPage); }, [pdfDoc, pdfCurrentPage]);

  const getZoneUsageCount = (zoneId, currentPlacements) =>
    currentPlacements.filter(p => p.zone?.id === zoneId).length;

  const addPlacement = (zoneOverride) => {
    const r = previewRef.current?.getBoundingClientRect();
    const dW = r?.width || 800, dH = r?.height || 600;
    const pageZones = allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1 && z.type === "text");
    const hasAnyZonesGlobal = allowedZones.some(z => z.type === "text");
    if (hasAnyZonesGlobal && pageZones.length === 0) return;
    if (pageZones.length === 0) {
      if (!allowMultiple && placements.length > 0) return;
      const existingOnPage = placements.filter(p => p.pageIndex === pdfCurrentPage - 1).length;
      setPlacements(prev => [...prev, {
        id: `p-${Date.now()}-${Math.random()}`, pageIndex: pdfCurrentPage - 1,
        pos: { x: 50 + existingOnPage * 20, y: 50 }, size: { ...defaultSize }, displayW: dW, displayH: dH, zone: null,
      }]);
      return;
    }
    const availableZones = pageZones.filter(z => getZoneUsageCount(z.id, placements) < (z.maxUses || 1));
    if (availableZones.length === 0) return;
    const zone = zoneOverride || availableZones[0];
    const zX = zone.xPct * dW, zY = zone.yPct * dH, zW = zone.wPct * dW, zH = zone.hPct * dH;
    const sz = { w: zW, h: zH };
    setPlacements(prev => [...prev, {
      id: `p-${Date.now()}-${Math.random()}`, pageIndex: pdfCurrentPage - 1,
      pos: { x: zX, y: zY }, size: sz, zone, displayW: dW, displayH: dH,
    }]);
  };

  const onMouseDown = (e, id) => {
    e.preventDefault(); e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top }); setDraggingId(id);
  };
  const onTouchStart = (e, id) => {
    e.stopPropagation();
    const t = e.touches[0]; const rect = e.currentTarget.getBoundingClientRect();
    setDragOffset({ x: t.clientX - rect.left, y: t.clientY - rect.top }); setDraggingId(id);
  };
  useEffect(() => {
    if (!draggingId) return;
    const placement = placements.find(p => p.id === draggingId); if (!placement) return;
    const onMove = (e) => {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const r = previewRef.current?.getBoundingClientRect(); if (!r) return;
      let minX = 0, maxX = r.width - placement.size.w, minY = 0, maxY = r.height - placement.size.h;
      if (placement.zone) {
        const z = placement.zone;
        minX = z.xPct * r.width; minY = z.yPct * r.height;
        maxX = minX + z.wPct * r.width - placement.size.w;
        maxY = minY + z.hPct * r.height - placement.size.h;
      }
      const newX = Math.max(minX, Math.min(clientX - r.left - dragOffset.x, maxX));
      const newY = Math.max(minY, Math.min(clientY - r.top - dragOffset.y, maxY));
      setPlacements(prev => prev.map(p => p.id === draggingId ? { ...p, pos: { x: newX, y: newY }, displayW: r.width, displayH: r.height } : p));
    };
    const onUp = () => setDraggingId(null);
    window.addEventListener("mousemove", onMove); window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: false }); window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onMove); window.removeEventListener("touchend", onUp);
    };
  }, [draggingId, dragOffset, placements]);

  const removePlacement = (id) => setPlacements(prev => prev.filter(p => p.id !== id));
  const startResize = (e, id) => {
    e.stopPropagation(); e.preventDefault();
    const startX = e.clientX ?? e.touches?.[0]?.clientX;
    const startY = e.clientY ?? e.touches?.[0]?.clientY;
    const placement = placements.find(p => p.id === id);
    if (!placement || startX == null || startY == null) return;
    const startW = placement.size.w, startH = placement.size.h;
    const onMove = (ev) => {
      const cx = ev.clientX ?? ev.touches?.[0]?.clientX;
      const cy = ev.clientY ?? ev.touches?.[0]?.clientY;
      if (cx == null || cy == null) return;
      const newW = Math.max(80, Math.min(startW + (cx - startX), 800));
      const newH = Math.max(40, Math.min(startH + (cy - startY), 600));
      setPlacements(prev => prev.map(pl => pl.id === id ? { ...pl, size: { w: newW, h: newH } } : pl));
    };
    const onUp = () => {
      document.removeEventListener("mousemove", onMove); document.removeEventListener("mouseup", onUp);
      document.removeEventListener("touchmove", onMove); document.removeEventListener("touchend", onUp);
    };
    document.addEventListener("mousemove", onMove); document.addEventListener("mouseup", onUp);
    document.addEventListener("touchmove", onMove, { passive: false }); document.addEventListener("touchend", onUp);
  };
  const currentPagePlacements = placements.filter(p => p.pageIndex === pdfCurrentPage - 1);

  const buildPos = (p) => {
    const dW = p.displayW || previewRef.current?.getBoundingClientRect()?.width || 800;
    const dH = p.displayH || previewRef.current?.getBoundingClientRect()?.height || 600;
    return { xPct: p.pos.x / dW, yPct: p.pos.y / dH, widthPct: p.size.w / dW, heightPct: p.size.h / dH, pageIndex: p.pageIndex };
  };

  const canAdd = allowedZones.some(z => z.type === "text")
    ? allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1 && z.type === "text").some(z => getZoneUsageCount(z.id, placements) < (z.maxUses || 1))
    : (allowMultiple || placements.length === 0);

  const handleApply = async () => {
    if (!textContent.trim()) { toast({ title: "⚠️ أدخل النص أولاً", variant: "destructive" }); return; }
    if (placements.length === 0) { toast({ title: "⚠️ أضف موضع النص على المستند", variant: "destructive" }); return; }
    setWorking(true);
    try {
      const originalUrl = await getSignedUrl(attachment);
      if (!originalUrl) throw new Error("لا يمكن الوصول للمرفق الأصلي");
      let currentUrl = originalUrl;
      for (const p of placements) {
        const textImageUrl = await uploadTextImage({
          text: textContent, fontFamily: textFontFamily, fontSize: textFontSize,
          bold: textBold, italic: textItalic, underline: textUnderline, color: textColor,
          sigSize: p.size,
          topOffset: canFormat ? 28 : 0,
          centerVertically: !canFormat,
        });
        const response = await base44.functions.invoke("signDocument", {
          originalFileUrl: currentUrl, originalFileName: attachment.name,
          signatureImageUrl: textImageUrl, signaturePosition: buildPos(p),
          notes: `إضافة نص على: ${attachment.name}`,
          sourceType: "internal",
          documentType: "text",
        });
        if (response?.data?.error) throw new Error(response.data.error);
        const newUrl = response?.data?.signedFileUrl || response?.data?.signed_file_url;
        if (!newUrl || newUrl === currentUrl) throw new Error("فشل تطبيق النص على المستند");
        currentUrl = newUrl;
      }
      onDone(currentUrl, textContent);
      toast({ title: `✓ تم إضافة النص (${placements.length} موضع) بنجاح` });
      onClose();
    } catch (error) {
      toast({ title: "❌ خطأ", description: error.message, variant: "destructive" });
    } finally { setWorking(false); }
  };

  return (
    <SlidePanel open={open} onClose={onClose} busy={working}
      title="إضافة نص على المستند" subtitle={attachment?.name}
      icon={TypeIcon}
      footer={
        <>
          <Button className="flex-1 bg-amber-600 hover:bg-amber-700 text-white" onClick={handleApply} disabled={docLoading || working || placements.length === 0}>
            <CheckCircle2 className="w-4 h-4 ml-2" />
            {working ? "جاري التطبيق..." : `تطبيق النص (${placements.length} موضع)`}
          </Button>
          <Button variant="outline" onClick={onClose} disabled={working}>إلغاء</Button>
        </>
      }
    >
      <div className="flex gap-4 flex-1 overflow-hidden min-h-0 px-4 py-3">
        {/* الشريط الجانبي */}
        <div className="w-60 shrink-0 space-y-3 overflow-y-auto">
          <div className="bg-amber-50 rounded-lg p-3 border border-amber-200">
            <p className="text-xs font-medium text-amber-700 mb-2">محتوى النص</p>
            {isPreset ? (
              <div className="bg-white rounded border p-2 text-sm text-gray-800 whitespace-pre-wrap" dir="rtl"
                style={{ fontFamily: textFontFamily, fontSize: textFontSize, fontWeight: textBold ? "bold" : "normal", fontStyle: textItalic ? "italic" : "normal", textDecoration: textUnderline ? "underline" : "none", color: textColor }}>
                {textContent || "(نص محدد مسبقاً فارغ)"}
              </div>
            ) : canFormat ? (
              <div className="bg-white rounded border border-dashed border-amber-300 p-3 text-xs text-amber-600 text-center leading-relaxed" dir="rtl">
                ✏️ اكتب النص مباشرة داخل المربع على المستند، واستخدم شريط التنسيق العائم لتغيير الخط واللون.
              </div>
            ) : (
              <Textarea value={textContent} onChange={e => setTextContent(e.target.value)} dir="rtl" rows={4}
                placeholder="اكتب النص هنا..." className="text-sm" />
            )}
            <p className="text-[10px] text-amber-600 mt-1">
              الخط: {textFontFamily} • الحجم: {textFontSize}
              {textBold ? " • عريض" : ""}{textItalic ? " • مائل" : ""}{textUnderline ? " • تحته خط" : ""}
            </p>
          </div>

          <Button className="w-full bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={() => addPlacement(null)} disabled={docLoading || !canAdd}>
            <Plus className="w-4 h-4 ml-2" />
            {!canAdd ? "🔒 المناطق ممتلئة" : `إضافة موضع نص${isPdf ? ` (ص${pdfCurrentPage})` : ""}`}
          </Button>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-xs text-blue-700 flex items-start gap-1"><Move className="w-3 h-3 mt-0.5 shrink-0" />اضغط "إضافة" ثم اسحب مربع النص للمكان المناسب، يمكنك تغيير حجمه.</p>
          </div>

          {placements.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 space-y-1">
              <p className="text-xs font-semibold text-amber-700 mb-1">المواضع المضافة ({placements.length})</p>
              {placements.map((p, i) => (
                <div key={p.id} className="flex items-center justify-between text-xs bg-white rounded border px-2 py-1">
                  <span className="text-gray-600">نص {i + 1} — ص{p.pageIndex + 1}</span>
                  <button onClick={() => removePlacement(p.id)} className="text-red-400 hover:text-red-600 p-0.5"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* منطقة المعاينة */}
        <div className="flex-1 flex flex-col overflow-hidden bg-gray-100 rounded-lg">
          {isPdf && pdfTotalPages > 1 && (
            <div className="flex items-center justify-between bg-white border-b px-3 py-1.5 shrink-0" dir="rtl">
              <button onClick={() => setPdfCurrentPage(p => Math.max(1, p - 1))} disabled={pdfCurrentPage <= 1} className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 flex items-center gap-1 text-sm"><ChevronRight className="w-4 h-4" /> السابق</button>
              <span className="text-xs font-medium text-gray-700">صفحة {pdfCurrentPage} من {pdfTotalPages}</span>
              <button onClick={() => setPdfCurrentPage(p => Math.min(pdfTotalPages, p + 1))} disabled={pdfCurrentPage >= pdfTotalPages} className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 flex items-center gap-1 text-sm">التالي <ChevronLeft className="w-4 h-4" /></button>
            </div>
          )}
          <div className="flex-1 overflow-auto" style={{ direction: "ltr" }}>
            {docLoading ? (
              <div className="flex items-center justify-center h-64 text-gray-400">جاري تحميل المستند...</div>
            ) : docPreviewUrl ? (
              <div ref={previewRef} className="relative inline-block" style={{ minWidth: "100%", direction: "ltr" }}>
                {isPdf && <canvas ref={pdfCanvasRef} style={{ display: "block", maxWidth: "100%", direction: "ltr" }} />}
                {isImage && <img src={docPreviewUrl} alt={attachment?.name} style={{ display: "block", width: "100%" }} />}
                {!isPdf && !isImage && <div className="flex items-center justify-center h-64 text-gray-500"><div><File className="w-16 h-16 mx-auto mb-3 text-gray-300" /><p>لا يمكن معاينة هذا النوع</p></div></div>}
                {allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1 && z.type === "text").map((z) => {
                  const r = previewRef.current?.getBoundingClientRect();
                  const dW = r?.width || 800, dH = r?.height || 600;
                  const used = getZoneUsageCount(z.id, placements);
                  const max = z.maxUses || 1;
                  const isFull = used >= max;
                  const zoneIdx = allowedZones.filter(az => az.type === "text").indexOf(z) + 1;
                  return (
                    <div key={z.id} style={{
                      position: "absolute", left: z.xPct * dW, top: z.yPct * dH, width: z.wPct * dW, height: z.hPct * dH,
                      border: `2px dashed ${isFull ? "rgba(239,68,68,0.7)" : "rgba(217,119,6,0.7)"}`,
                      background: isFull ? "rgba(239,68,68,0.05)" : "rgba(217,119,6,0.07)", borderRadius: 4, pointerEvents: "none", zIndex: 5,
                    }}>
                      <span style={{ position: "absolute", top: -18, right: 0, fontSize: 10, color: isFull ? "#dc2626" : "#b45309", background: "white", padding: "0 4px", borderRadius: 3, whiteSpace: "nowrap" }}>
                        {isFull ? `🔒 نص ${zoneIdx} ممتلئة (${used}/${max})` : `نص ${zoneIdx} — ${used}/${max}`}
                      </span>
                    </div>
                  );
                })}
                {currentPagePlacements.map((p, i) => (
                  <div key={p.id} onMouseDown={canFormat ? undefined : (e) => onMouseDown(e, p.id)} onTouchStart={canFormat ? undefined : (e) => onTouchStart(e, p.id)}
                    style={{ position: "absolute", left: p.pos.x, top: p.pos.y, width: p.size.w, height: p.size.h, cursor: canFormat ? "default" : (draggingId === p.id ? "grabbing" : "grab"), userSelect: canFormat ? "text" : "none", touchAction: "none", zIndex: 50 }}
                    className={`border-2 border-dashed ${canFormat ? "border-blue-400 hover:border-blue-600" : "border-amber-400 hover:border-amber-600"} rounded ${canFormat ? "" : "bg-white/70 flex items-center justify-center"} shadow-lg group`}>
                    {canFormat ? (
                      <div className="w-full h-full flex flex-col" style={{ background: "rgba(255,255,255,0.6)" }} dir="rtl">
                        <div onMouseDown={(e) => onMouseDown(e, p.id)} onTouchStart={(e) => onTouchStart(e, p.id)}
                          className="h-7 shrink-0 flex items-center justify-center gap-1 cursor-grab bg-blue-100/60 border-b border-blue-200">
                          <Move className="w-4 h-4 text-blue-500" />
                          <span className="text-[10px] text-blue-500 font-medium">اسحب</span>
                        </div>
                        <textarea
                          value={textContent}
                          onChange={e => setTextContent(e.target.value)}
                          onMouseDown={e => e.stopPropagation()}
                          onTouchStart={e => e.stopPropagation()}
                          dir="rtl"
                          readOnly={isPreset}
                          placeholder={isPreset ? "" : "اكتب النص هنا..."}
                          className="flex-1 w-full resize-none bg-transparent outline-none text-center p-1 leading-snug"
                          style={{ fontFamily: textFontFamily, fontSize: textFontSize, fontWeight: textBold ? "bold" : "normal", fontStyle: textItalic ? "italic" : "normal", textDecoration: textUnderline ? "underline" : "none", color: textColor, lineHeight: 1.2 }}
                        />
                        <div onMouseDown={(e) => startResize(e, p.id)} onTouchStart={(e) => startResize(e, p.id)}
                          className="absolute -bottom-1.5 -right-1.5 w-5 h-5 bg-blue-600 text-white rounded-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow"
                          style={{ zIndex: 52, cursor: "nwse-resize" }}
                          title="تغيير الحجم">
                          <Maximize2 className="w-3 h-3" />
                        </div>
                      </div>
                    ) : (
                      <div className="text-center px-1" dir="rtl"
                        style={{ fontFamily: textFontFamily, fontSize: textFontSize, fontWeight: textBold ? "bold" : "normal", fontStyle: textItalic ? "italic" : "normal", textDecoration: textUnderline ? "underline" : "none", color: textColor, lineHeight: 1.2 }}>
                        {(textContent || "النص").slice(0, 60)}
                      </div>
                    )}
                    {canFormat && (
                      <TextFormatFloatingBar
                        fontFamily={textFontFamily} fontSize={textFontSize} bold={textBold} italic={textItalic} underline={textUnderline} color={textColor}
                        onFontFamily={setTextFontFamily} onFontSize={setTextFontSize} onBold={setTextBold} onItalic={setTextItalic} onUnderline={setTextUnderline} onColor={setTextColor}
                        accent="blue"
                      />
                    )}
                    <span className={`absolute -bottom-3 left-0 text-[9px] font-bold px-1 rounded bg-white ${canFormat ? "text-blue-600" : "text-amber-600"}`}>نص {i + 1}</span>
                    <button onClick={e => { e.stopPropagation(); removePlacement(p.id); }} onMouseDown={e => e.stopPropagation()}
                      style={{ zIndex: 51, pointerEvents: "all" }}
                      className="absolute -top-2 -left-2 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-3 h-3" /></button>
                    <div className="absolute bottom-0.5 left-0 right-0 flex justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}>
                      <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, size: { w: Math.min(pl.size.w + 20, 500), h: Math.min(pl.size.h + 15, 250) } } : pl)); }}
                        className={`w-6 h-6 rounded text-white text-sm font-bold flex items-center justify-center shadow ${canFormat ? "bg-blue-500" : "bg-amber-500"}`} style={{ pointerEvents: "all", zIndex: 52 }}>+</button>
                      <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, size: { w: Math.max(pl.size.w - 20, 80), h: Math.max(pl.size.h - 15, 40) } } : pl)); }}
                        className={`w-6 h-6 rounded text-white text-sm font-bold flex items-center justify-center shadow ${canFormat ? "bg-blue-500" : "bg-amber-500"}`} style={{ pointerEvents: "all", zIndex: 52 }}>−</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : <div className="flex items-center justify-center h-64 text-gray-400">تعذّر تحميل المستند</div>}
          </div>
        </div>
      </div>
    </SlidePanel>
  );
}