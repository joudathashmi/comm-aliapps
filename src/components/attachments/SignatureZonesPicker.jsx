/**
 * SignatureZonesPicker
 * يفتح واجهة للمنشئ ليرسم مناطق التوقيع/الختم المسموح بها على المستند
 * zones: [{ id, pageIndex, x, y, w, h, type: 'signature'|'stamp'|'both' }]
 */
import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { X, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';

let pdfjsLibZones = null;
const loadPdfJsForZones = () => new Promise((resolve) => {
  if (pdfjsLibZones) return resolve(pdfjsLibZones);
  if (window.pdfjsLib) { pdfjsLibZones = window.pdfjsLib; return resolve(pdfjsLibZones); }
  const script = document.createElement('script');
  script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  script.onload = () => {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    pdfjsLibZones = window.pdfjsLib;
    resolve(pdfjsLibZones);
  };
  document.head.appendChild(script);
});

export default function SignatureZonesPicker({ open, onClose, attachment, getSignedUrl, initialZones = [], onSave, maxZones, fixedZoneType, maxSignatureZones, maxStampZones, maxTextZones }) {
  const [zones, setZones] = useState([]);
  const [docUrl, setDocUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isPdf, setIsPdf] = useState(false);
  const [isImage, setIsImage] = useState(false);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pdfCurrentPage, setPdfCurrentPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(1);
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);
  const containerRef = useRef(null);

  const [drawingType, setDrawingType] = useState(fixedZoneType || 'signature');
  const sigZonesCount = zones.filter(z => z.type === 'signature').length;
  const stmpZonesCount = zones.filter(z => z.type === 'stamp').length;
  const txtZonesCount = zones.filter(z => z.type === 'text').length;

  const canAddCurrentType = () => {
    if (maxZones && zones.length >= maxZones) return false;
    if (drawingType === 'signature' && maxSignatureZones !== undefined && sigZonesCount >= maxSignatureZones) return false;
    if (drawingType === 'stamp' && maxStampZones !== undefined && stmpZonesCount >= maxStampZones) return false;
    if (drawingType === 'text' && maxTextZones !== undefined && txtZonesCount >= maxTextZones) return false;
    return true;
  };
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawStart, setDrawStart] = useState(null);
  const [drawCurrent, setDrawCurrent] = useState(null);

  useEffect(() => {
    if (!open) return;
    setZones(initialZones.map(z => ({ ...z })));
    setLoading(true);
    (async () => {
      try {
        const url = await getSignedUrl(attachment);
        if (!url) { setDocUrl(null); return; }
        setDocUrl(url);
        const name = attachment.name?.toLowerCase() || '', type = attachment.type || '';
        const pdf = type.includes('pdf') || name.endsWith('.pdf');
        const img = type.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp)$/.test(name);
        setIsPdf(pdf); setIsImage(img);
        if (pdf) {
          const pdfjs = await loadPdfJsForZones();
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const buf = await res.arrayBuffer();
          const doc = await pdfjs.getDocument({ data: buf }).promise;
          setPdfTotalPages(doc.numPages);
          setPdfCurrentPage(1);
          setPdfDoc(doc);
        }
      } catch (err) {
        console.error('SignatureZonesPicker: failed to load document', err);
        setDocUrl(null);
      }
      finally { setLoading(false); }
    })();
  }, [open]);

  const renderPage = async (doc, pageNum) => {
    if (renderTaskRef.current) { renderTaskRef.current.cancel(); renderTaskRef.current = null; }
    const page = await doc.getPage(pageNum);
    const vpBase = page.getViewport({ scale: 1 });
    const containerW = containerRef.current?.parentElement?.clientWidth || vpBase.width;
    const scale = containerW / vpBase.width;
    const vp = page.getViewport({ scale });
    const canvas = canvasRef.current; if (!canvas) return;
    canvas.width = vp.width; canvas.height = vp.height;
    canvas.style.width = "100%"; canvas.style.height = "auto";
    const renderTask = page.render({ canvasContext: canvas.getContext('2d'), viewport: vp });
    renderTaskRef.current = renderTask;
    try { await renderTask.promise; } catch (err) { if (err?.name !== 'RenderingCancelledException') throw err; }
    renderTaskRef.current = null;
  };

  useEffect(() => { if (pdfDoc && canvasRef.current) renderPage(pdfDoc, pdfCurrentPage); }, [pdfDoc, pdfCurrentPage]);

  const getRelativePos = (e) => {
    const r = containerRef.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - r.left, y: clientY - r.top };
  };

  const onPointerDown = (e) => {
    if (e.target !== containerRef.current && e.target !== canvasRef.current && e.target?.tagName !== 'IMG') return;
    if (!canAddCurrentType()) return;
    e.preventDefault();
    setIsDrawing(true);
    const pos = getRelativePos(e);
    setDrawStart(pos);
    setDrawCurrent(pos);
  };

  useEffect(() => {
    if (!isDrawing) return;
    const onMove = (e) => { setDrawCurrent(getRelativePos(e)); };
    const onUp = () => {
      setIsDrawing(false);
      if (drawStart && drawCurrent) {
        const x = Math.min(drawStart.x, drawCurrent.x);
        const y = Math.min(drawStart.y, drawCurrent.y);
        const w = Math.abs(drawCurrent.x - drawStart.x);
        const h = Math.abs(drawCurrent.y - drawStart.y);
        if (w > 20 && h > 20) {
          const r = containerRef.current?.getBoundingClientRect();
          const cW = r?.width || 600;
          const cH = r?.height || 800;
          setZones(prev => {
            if (maxZones && prev.length >= maxZones) return prev;
            const prevSig = prev.filter(z => z.type === 'signature').length;
            const prevStmp = prev.filter(z => z.type === 'stamp').length;
            const prevTxt = prev.filter(z => z.type === 'text').length;
            if (drawingType === 'signature' && maxSignatureZones !== undefined && prevSig >= maxSignatureZones) return prev;
            if (drawingType === 'stamp' && maxStampZones !== undefined && prevStmp >= maxStampZones) return prev;
            if (drawingType === 'text' && maxTextZones !== undefined && prevTxt >= maxTextZones) return prev;
            return [...prev, {
              id: `z-${Date.now()}`,
              pageIndex: pdfCurrentPage - 1,
              xPct: x / cW, yPct: y / cH, wPct: w / cW, hPct: h / cH,
              type: drawingType, maxUses: 1,
            }];
          });
        }
      }
      setDrawStart(null); setDrawCurrent(null);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
  }, [isDrawing, drawStart, drawCurrent, pdfCurrentPage, drawingType]);

  const removeZone = (id) => setZones(prev => prev.filter(z => z.id !== id));
  const updateZoneMaxUses = (id, val) => setZones(prev => prev.map(z => z.id === id ? { ...z, maxUses: val } : z));
  const currentPageZones = zones.filter(z => z.pageIndex === pdfCurrentPage - 1);

  const typeColors = {
    signature: { border: 'border-teal-500', bg: 'bg-teal-100/50', text: 'text-teal-700', label: 'توقيع' },
    stamp: { border: 'border-purple-500', bg: 'bg-purple-100/50', text: 'text-purple-700', label: 'ختم' },
    text: { border: 'border-amber-500', bg: 'bg-amber-100/50', text: 'text-amber-700', label: 'نص' },
  };
  const colorFor = (type) => typeColors[type] || typeColors.signature;

  if (!open) return null;

  return (
    <>
      <style>{`@keyframes sldLeftZP{from{transform:translateX(-100%)}to{transform:translateX(0)}}`}</style>
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      <div dir="rtl" className="fixed top-0 left-0 h-full bg-white z-50 shadow-2xl flex flex-col" style={{ width: "70%", animation: "sldLeftZP 0.3s ease-out" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-teal-600" />
            <div>
              <h2 className="font-semibold text-gray-800 text-sm">تحديد مناطق التوقيع والختم</h2>
              <p className="text-xs text-gray-500 truncate max-w-sm">{attachment?.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <div className="flex gap-4 flex-1 overflow-hidden min-h-0 px-4 py-3">
          {/* Sidebar */}
          <div className="w-52 shrink-0 flex flex-col gap-3 overflow-y-auto">
            <div className="bg-gray-50 rounded-lg p-3 border space-y-2">
              <p className="text-xs font-semibold text-gray-600">نوع المنطقة التي ترسمها</p>
              {['signature', 'stamp', 'text'].filter(t => !fixedZoneType || fixedZoneType === t).map(t => {
                const isDisabled = t === 'signature'
                  ? (maxSignatureZones !== undefined && sigZonesCount >= maxSignatureZones)
                  : t === 'stamp'
                  ? (maxStampZones !== undefined && stmpZonesCount >= maxStampZones)
                  : (maxTextZones !== undefined && txtZonesCount >= maxTextZones);
                const count = t === 'signature' ? sigZonesCount : t === 'stamp' ? stmpZonesCount : txtZonesCount;
                const maxCount = t === 'signature' ? maxSignatureZones : t === 'stamp' ? maxStampZones : maxTextZones;
                return (
                  <button key={t}
                    onClick={() => !isDisabled && setDrawingType(t)}
                    disabled={isDisabled}
                    className={`w-full py-1.5 px-2 rounded text-xs font-medium border-2 transition-all text-right flex items-center justify-between ${
                      isDisabled ? 'opacity-40 cursor-not-allowed border-gray-200 text-gray-400' :
                      drawingType === t ? `${typeColors[t].border} ${typeColors[t].bg} ${typeColors[t].text}` :
                      'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}>
                    <span>{typeColors[t].label}</span>
                    {maxCount !== undefined && (
                      <span className={`text-[10px] ${isDisabled ? 'text-red-400' : 'text-gray-400'}`}>{count}/{maxCount}</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-xs text-blue-700">✏️ ارسم مستطيلاً على المستند لتحديد منطقة التوقيع/الختم</p>
            </div>

            {maxZones === 1 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-xs text-amber-700">🔒 مسموح بمنطقة واحدة فقط</p>
              </div>
            )}

            {zones.length > 0 && (
              <div className="bg-gray-50 rounded-lg p-3 border">
                <p className="text-xs font-semibold text-gray-600 mb-2">المناطق المحددة ({zones.length})</p>
                <div className="space-y-2">
                  {zones.map((z) => {
                    const typeIndex = zones.filter(zz => zz.type === z.type).indexOf(z) + 1;
                    return (
                      <div key={z.id} className={`rounded border ${typeColors[z.type]?.border || 'border-gray-300'} ${typeColors[z.type]?.bg || 'bg-gray-50'} p-1.5`}>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <span className={`text-[10px] font-bold flex-1 ${typeColors[z.type]?.text}`}>
                            ص{z.pageIndex + 1} — {typeColors[z.type]?.label} {typeIndex}
                          </span>
                          <button onClick={() => removeZone(z.id)} className="text-red-400 hover:text-red-600">
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[9px] text-gray-500 whitespace-nowrap">عدد المرات:</span>
                          <div className="flex items-center border rounded overflow-hidden bg-white flex-1">
                            <button onClick={() => updateZoneMaxUses(z.id, Math.max(1, (z.maxUses || 1) - 1))}
                              className="px-1.5 py-0.5 text-gray-600 hover:bg-gray-100 text-xs font-bold border-l">−</button>
                            <span className="flex-1 text-center text-[10px] font-semibold py-0.5">{z.maxUses || 1}</span>
                            <button onClick={() => updateZoneMaxUses(z.id, (z.maxUses || 1) + 1)}
                              className="px-1.5 py-0.5 text-gray-600 hover:bg-gray-100 text-xs font-bold border-r">+</button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Document */}
          <div className="flex-1 flex flex-col overflow-hidden bg-gray-100 rounded-lg">
            {isPdf && pdfTotalPages > 1 && (
              <div className="flex items-center justify-between bg-white border-b px-4 py-2 shrink-0" dir="rtl">
                <button onClick={() => setPdfCurrentPage(p => Math.max(1, p - 1))} disabled={pdfCurrentPage <= 1}
                  className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 flex items-center gap-1 text-sm">
                  <ChevronRight className="w-4 h-4" /> السابق
                </button>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700">صفحة {pdfCurrentPage} من {pdfTotalPages}</span>
                  {currentPageZones.length > 0 && (
                    <span className="bg-teal-100 text-teal-700 text-xs rounded-full px-2 py-0.5">{currentPageZones.length} منطقة</span>
                  )}
                </div>
                <button onClick={() => setPdfCurrentPage(p => Math.min(pdfTotalPages, p + 1))} disabled={pdfCurrentPage >= pdfTotalPages}
                  className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 flex items-center gap-1 text-sm">
                  التالي <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="flex-1 overflow-auto" style={{ direction: 'ltr' }}>
              {loading ? (
                <div className="flex items-center justify-center h-64 text-gray-400">جاري تحميل المستند...</div>
              ) : docUrl ? (
                <div ref={containerRef} className="relative inline-block select-none"
                  style={{ minWidth: '100%', direction: 'ltr', cursor: !canAddCurrentType() ? 'not-allowed' : 'crosshair' }}
                  onMouseDown={onPointerDown} onTouchStart={onPointerDown}>
                  {isPdf && <canvas ref={canvasRef} style={{ display: 'block', maxWidth: '100%', direction: 'ltr' }} />}
                  {isImage && <img src={docUrl} alt={attachment?.name} style={{ display: 'block', width: '100%' }} draggable={false} />}

                  {currentPageZones.map((z) => {
                    const r = containerRef.current?.getBoundingClientRect();
                    const cW = r?.width || 600; const cH = r?.height || 800;
                    const colors = colorFor(z.type);
                    const typeIndex = zones.filter(zz => zz.type === z.type).indexOf(z) + 1;
                    return (
                      <div key={z.id}
                        style={{ position: 'absolute', left: z.xPct * cW, top: z.yPct * cH, width: z.wPct * cW, height: z.hPct * cH, zIndex: 20 }}
                        className={`border-2 ${colors.border} ${colors.bg} rounded flex flex-col p-1`}
                        onMouseDown={e => e.stopPropagation()}>
                        <div className="flex items-start justify-between">
                          <span className={`text-[9px] font-bold ${colors.text} leading-tight`}>{colors.label} {typeIndex}</span>
                          <button onClick={() => removeZone(z.id)} className="text-red-400 hover:text-red-600 shrink-0">
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        <span className={`text-[8px] ${colors.text} opacity-80 mt-auto`}>×{z.maxUses || 1}</span>
                      </div>
                    );
                  })}

                  {isDrawing && drawStart && drawCurrent && (() => {
                    const x = Math.min(drawStart.x, drawCurrent.x);
                    const y = Math.min(drawStart.y, drawCurrent.y);
                    const w = Math.abs(drawCurrent.x - drawStart.x);
                    const h = Math.abs(drawCurrent.y - drawStart.y);
                    const colors = colorFor(drawingType);
                    return (
                      <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, zIndex: 30, pointerEvents: 'none' }}
                        className={`border-2 border-dashed ${colors.border} ${colors.bg} rounded`} />
                    );
                  })()}
                </div>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-400">تعذّر تحميل المستند</div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-4 py-3 shrink-0 border-t">
          <Button className="flex-1 bg-teal-600 hover:bg-teal-700 text-white" onClick={() => { onSave(zones); onClose(); }} disabled={zones.length === 0}>
            <MapPin className="w-4 h-4 ml-2" />
            حفظ {zones.length > 0 ? `${zones.length} منطقة` : 'المناطق'}
          </Button>
          <Button variant="outline" onClick={() => { onSave([]); onClose(); }}>إزالة جميع المناطق</Button>
          <Button variant="outline" onClick={onClose}>إلغاء</Button>
        </div>
      </div>
    </>
  );
}