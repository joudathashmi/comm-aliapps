import React, { useState, useEffect, useRef } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PenLine, CheckCircle2, Clock, FileText, File, Move, Shield, Send, KeyRound, RefreshCw, Stamp, PenSquare, ChevronLeft, ChevronRight, Trash2, Plus, X, Type as TypeIcon, FileSignature } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import SignatureSettingsDialog from "@/components/attachments/SignatureSettingsDialog";
import SignatureZonesPicker from "@/components/attachments/SignatureZonesPicker";
import TextOnlyDialog from "@/components/attachments/TextOnlyDialog";
import SignStampTextDialog from "@/components/attachments/SignStampTextDialog";

// ─── تحميل PDF.js ────────────────────────────────────────────────────────────
let pdfjsLibShared = null;
const loadPdfJsLib = async () => {
  if (pdfjsLibShared) return pdfjsLibShared;
  if (window.pdfjsLib) { pdfjsLibShared = window.pdfjsLib; return pdfjsLibShared; }
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    script.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      pdfjsLibShared = window.pdfjsLib;
      resolve(pdfjsLibShared);
    };
    document.head.appendChild(script);
  });
};

// ─── SlidePanel مشترك ────────────────────────────────────────────────────────
function SlidePanel({ open, onClose, busy, title, subtitle, icon: Icon, iconColor, children, footer }) {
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
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <div className="flex items-center gap-2">
            {Icon && <Icon className={`w-5 h-5 ${iconColor || "text-teal-600"}`} />}
            <div>
              <h2 className="font-semibold text-gray-800 text-sm">{title}</h2>
              {subtitle && <p className="text-xs text-gray-500 truncate max-w-sm">{subtitle}</p>}
            </div>
          </div>
          <button onClick={() => { if (!busy) onClose(); }} disabled={busy} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-40">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        {/* Body */}
        <div className="flex-1 flex flex-col overflow-hidden min-h-0">
          {children}
        </div>
        {/* Footer */}
        {footer && <div className="flex gap-2 px-4 py-3 shrink-0 border-t">{footer}</div>}
      </div>
    </>
  );
}

// ─── مكون التوقيع / الختم ────────────────────────────────────────────────────
function SignOrStampDialog({
  open, onClose,
  attachment, mode,
  imageUrl,
  allImages = [],
  currentUser,
  getSignedUrl,
  taskCompanyIds, allCompanies: allCompaniesProp,
  onDone,
  allowedZones = [],
  allowMultiple = true,
  taskNumber = null, taskId = null, attachmentIndex = null,
  requestedById = null, requestedByName = null, requestedByEmail = null,
}) {
  const { toast } = useToast();
  const [selectedImageUrl, setSelectedImageUrl] = useState(imageUrl);
  const [step, setStep] = useState("position");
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
  const [defaultSize] = useState({ w: 180, h: 80 });
  const [availableCompanies, setAvailableCompanies] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [otpMethod, setOtpMethod] = useState("sms");
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpSentAt, setOtpSentAt] = useState(null);
  const [otpSentTo, setOtpSentTo] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '']);
  const [otpCode, setOtpCode] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [working, setWorking] = useState(false);
  const [showZoneSelector, setShowZoneSelector] = useState(false);
  const [availableZonesForSelection, setAvailableZonesForSelection] = useState([]);

  const label = mode === "stamp" ? "الختم" : "التوقيع";
  const btnColor = mode === "stamp" ? "bg-purple-600 hover:bg-purple-700" : "bg-teal-600 hover:bg-teal-700";
  const prefix = mode === "stamp" ? "stmp" : "otp";
  const busy = verifyingOtp || working || sendingOtp;

  useEffect(() => { setSelectedImageUrl(imageUrl); }, [imageUrl]);

  useEffect(() => {
    if (!open) return;
    setStep("position");
    setOtpSent(false); setOtpCode(""); setOtpDigits(['', '', '', '']);
    setPlacements([]); setDocLoading(true);
    setPdfDoc(null); setPdfCurrentPage(1); setPdfTotalPages(1); setSelectedCompanyId("");
    (async () => {
      try {
        let companiesList = allCompaniesProp?.length ? allCompaniesProp : await base44.entities.Company.list();
        let userCompanyIds = [];
        try {
          const allUsersRes = await base44.functions.invoke('getAllUsers');
          const userData = (allUsersRes.data?.users || []).find(u => u.id === currentUser?.id);
          userCompanyIds = userData?.company_ids || [];
        } catch {}
        let filtered;
        if (taskCompanyIds.length > 0 && userCompanyIds.length > 0) {
          const intersection = taskCompanyIds.filter(id => userCompanyIds.includes(id));
          filtered = companiesList.filter(c => intersection.includes(c.id));
          if (filtered.length === 0) filtered = companiesList.filter(c => taskCompanyIds.includes(c.id));
        } else if (taskCompanyIds.length > 0) {
          filtered = companiesList.filter(c => taskCompanyIds.includes(c.id));
        } else if (userCompanyIds.length > 0) {
          filtered = companiesList.filter(c => userCompanyIds.includes(c.id));
        } else { filtered = []; }
        setAvailableCompanies(filtered);
        if (filtered.length === 1) setSelectedCompanyId(filtered[0].id);
      } catch {}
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
    // اجعل الـ canvas يطابق العرض المرئي للحاوية تماماً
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
    const pageZones = allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1);
    const hasAnyZonesGlobal = allowedZones.length > 0;
    if (hasAnyZonesGlobal && pageZones.length === 0) return;
    if (pageZones.length === 0) {
      if (!allowMultiple && placements.length > 0) return;
      const existingOnPage = placements.filter(p => p.pageIndex === pdfCurrentPage - 1).length;
      setPlacements(prev => [...prev, {
        id: `p-${Date.now()}-${Math.random()}`,
        pageIndex: pdfCurrentPage - 1, imageUrl: selectedImageUrl, type: mode,
        pos: { x: 50 + existingOnPage * 20, y: 50 }, size: { ...defaultSize }, displayW: dW, displayH: dH, zone: null,
      }]);
      return;
    }
    const availableZones = pageZones.filter(z => getZoneUsageCount(z.id, placements) < (z.maxUses || 1));
    if (availableZones.length === 0) return;
    const zone = zoneOverride || (availableZones.length === 1 ? availableZones[0] : null);
    if (!zone) { setAvailableZonesForSelection(availableZones); setShowZoneSelector(true); return; }
    const zX = zone.xPct * dW, zY = zone.yPct * dH;
    const zW = zone.wPct * dW, zH = zone.hPct * dH;
    const sigW = Math.min(defaultSize.w, zW * 0.9), sigH = Math.min(defaultSize.h, zH * 0.9);
    setPlacements(prev => [...prev, {
      id: `p-${Date.now()}-${Math.random()}`,
      pageIndex: pdfCurrentPage - 1, imageUrl: selectedImageUrl, type: mode,
      pos: { x: zX + (zW - sigW) / 2, y: zY + (zH - sigH) / 2 }, size: { w: sigW, h: sigH }, displayW: dW, displayH: dH, zone,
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
  const currentPagePlacements = placements.filter(p => p.pageIndex === pdfCurrentPage - 1);

  const buildPos = (p) => {
    // الآن الـ canvas يُرسم بنفس الحجم المرئي — نقسم مباشرة على displayW/H
    const dW = p.displayW || previewRef.current?.getBoundingClientRect()?.width || 800;
    const dH = p.displayH || previewRef.current?.getBoundingClientRect()?.height || 600;
    return { xPct: p.pos.x / dW, yPct: p.pos.y / dH, widthPct: p.size.w / dW, heightPct: p.size.h / dH, pageIndex: p.pageIndex };
  };

  const handleSendOtp = async () => {
    if (availableCompanies.length > 1 && !selectedCompanyId) { toast({ title: "⚠️ يرجى اختيار الشركة أولاً", variant: "destructive" }); return; }
    setSendingOtp(true);
    try {
      const companyId = selectedCompanyId || (availableCompanies.length === 1 ? availableCompanies[0].id : null);
      const selectedCompany = availableCompanies.find(c => c.id === companyId);
      const res = await base44.functions.invoke("sendSignatureOTP", { userId: currentUser.id, method: otpMethod, companyId, companyName: selectedCompany?.company_name || null });
      if (res?.data?.success) { setOtpSentAt(new Date().toISOString()); setOtpSentTo(res?.data?.sentTo || ''); setOtpSent(true); toast({ title: "✓ تم إرسال رمز التحقق" }); }
      else throw new Error(res?.data?.message || "فشل إرسال رمز التحقق");
    } catch (err) { toast({ title: "❌ خطأ", description: err.message, variant: "destructive" }); }
    setSendingOtp(false);
  };

  const handleVerifyAndApply = async (codeOverride) => {
    const code = codeOverride ?? otpCode;
    if (!code || !/^\d{4}$/.test(code)) { toast({ title: "⚠️ أدخل رمز التحقق", variant: "destructive" }); return; }
    if (placements.length === 0) { toast({ title: "⚠️ لم تضف أي موضع", variant: "destructive" }); return; }
    setVerifyingOtp(true);
    try {
      const verifyRes = await base44.functions.invoke("verifySignatureOTP", { userId: currentUser.id, otpCode: code });
      if (!verifyRes?.data?.success) throw new Error(verifyRes?.data?.message || "رمز التحقق غير صحيح");
      setWorking(true);
      const originalUrl = await getSignedUrl(attachment);
      if (!originalUrl) throw new Error("لا يمكن الوصول للمرفق الأصلي");
      let currentUrl = originalUrl;
      const companyId = selectedCompanyId || (availableCompanies.length === 1 ? availableCompanies[0].id : null);
      const selectedCompany = availableCompanies.find(c => c.id === companyId);
      for (const p of placements) {
      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("انتهت مدة الانتظار — الملف كبير جداً أو الاتصال بطيء، حاول مرة أخرى")), 60000));
      const response = await Promise.race([
        base44.functions.invoke("signDocument", {
          originalFileUrl: currentUrl, originalFileName: attachment.name,
          signatureImageUrl: p.imageUrl, signaturePosition: buildPos(p),
          notes: `${label} على مرفق: ${attachment.name}`,
          sourceType: 'internal',
          otpMethod, otpSentAt,
          otpCode: code,
          otpSentTo: otpSentTo || null,
          companyId: companyId || null,
          companyName: selectedCompany?.company_name || null,
          taskNumber, taskId, attachmentIndex,
          requestedById, requestedByName, requestedByEmail,
        }),
        timeoutPromise,
      ]);
      if (response?.data?.error) throw new Error(response.data.error);
      const newUrl = response?.data?.signedFileUrl || response?.data?.signed_file_url;
      if (!newUrl) throw new Error("لم يتم إرجاع رابط الملف الموقّع");
      if (newUrl === currentUrl) throw new Error("فشل تطبيق التوقيع على المستند — تأكد من صلاحية الملف");
      currentUrl = newUrl;
      }
      onDone(currentUrl);
      toast({ title: `✓ تم ${mode === "stamp" ? "التختيم" : "التوقيع"} (${placements.length} موضع) بنجاح` });
      onClose();
    } catch (error) {
      toast({ title: "❌ خطأ", description: error.message, variant: "destructive" });
    } finally { setVerifyingOtp(false); setWorking(false); }
  };

  const pageZonesForAdd = allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1);
  const hasAnyZones = allowedZones.length > 0;
  const canAdd = hasAnyZones
    ? pageZonesForAdd.some(z => getZoneUsageCount(z.id, placements) < (z.maxUses || 1))
    : (allowMultiple || placements.length === 0);

  const panelIcon = mode === "stamp" ? Stamp : PenLine;
  const panelIconColor = mode === "stamp" ? "text-purple-600" : "text-teal-600";

  return (
    <SlidePanel open={open} onClose={onClose} busy={busy}
      title={`${label} على المستند`} subtitle={attachment?.name}
      icon={panelIcon} iconColor={panelIconColor}
      footer={
        <>
          {step === "position" && selectedImageUrl && placements.length > 0 && (
            <Button className="flex-1 bg-blue-600 hover:bg-blue-700 text-white" onClick={() => setStep("otp")} disabled={docLoading}>
              <KeyRound className="w-4 h-4 ml-2" />متابعة للتحقق ({placements.length} موضع)
            </Button>
          )}
          {step === "otp" && (
            <Button variant="outline" onClick={() => { setStep("position"); setOtpSent(false); setOtpCode(""); setOtpDigits(['', '', '', '']); }} disabled={busy}>السابق</Button>
          )}
          <Button variant="outline" onClick={onClose} disabled={busy}>إلغاء</Button>
        </>
      }
    >
      {!imageUrl ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-center gap-3 mx-4 mt-4">
          <Shield className="w-5 h-5 text-amber-600 shrink-0" />
          <p className="text-amber-800 text-sm">{mode === "stamp" ? "لا يوجد ختم محفوظ" : "لا يوجد توقيع محفوظ"}، يرجى التواصل مع مدير النظام.</p>
        </div>
      ) : step === "position" ? (
        <div className="flex gap-4 flex-1 overflow-hidden min-h-0 px-4 py-3">
          {/* الشريط الجانبي */}
          <div className="w-56 shrink-0 space-y-3 overflow-y-auto">
            <div className="bg-gray-50 rounded-lg p-3 border">
              <p className="text-xs font-medium text-gray-600 mb-2">{mode === "stamp" ? "أختامي المحفوظة" : "توقيعاتي المحفوظة"}</p>
              {allImages.length > 1 ? (
                <div className="space-y-1.5">
                  {allImages.map((img, i) => {
                  const imgUrl = mode === "stamp" ? img.stamp_image_url : img.signature_image_url;
                  return (
                    <button key={img.id || i} onClick={() => setSelectedImageUrl(imgUrl)}
                      className={`w-full rounded border-2 p-1.5 flex flex-col items-center gap-1 transition-all ${selectedImageUrl === imgUrl ? (mode === "stamp" ? "border-purple-500 bg-purple-50" : "border-teal-500 bg-teal-50") : "border-gray-200 bg-white hover:border-gray-300"}`}
                      style={{ minHeight: 48 }}>
                      <img src={imgUrl} alt={label} className="max-h-10 object-contain" />
                      {img.label && <span className="text-[10px] font-medium text-gray-600 truncate w-full text-center">{img.label}</span>}
                    </button>
                  );
                  })}
                </div>
              ) : (
                <div className="bg-white rounded border p-2 flex items-center justify-center" style={{ minHeight: 60 }}>
                  <img src={selectedImageUrl} alt={label} className="max-h-14 object-contain" />
                </div>
              )}
            </div>

            <Button className={`w-full text-white ${btnColor} disabled:opacity-50 disabled:cursor-not-allowed`}
              onClick={() => addPlacement(null)} disabled={docLoading || !canAdd}>
              <Plus className="w-4 h-4 ml-2" />
              {!canAdd ? `🔒 المناطق ممتلئة` : `إضافة ${label}`}
              {isPdf && canAdd && <span className="text-xs opacity-75 mr-1"> على ص{pdfCurrentPage}</span>}
            </Button>

            {showZoneSelector && (
              <div className="bg-white border-2 border-amber-400 rounded-lg p-3 shadow-lg">
                <p className="text-xs font-semibold text-amber-700 mb-2">📌 اختر المنطقة:</p>
                <div className="space-y-1.5">
                  {availableZonesForSelection.map((z) => {
                    const used = getZoneUsageCount(z.id, placements);
                    const max = z.maxUses || 1;
                    const zoneIdx = allowedZones.filter(az => az.type === z.type).indexOf(z) + 1;
                    const zLabel = mode === "stamp" ? "ختم" : "توقيع";
                    return (
                      <button key={z.id} onClick={() => { setShowZoneSelector(false); addPlacement(z); }}
                        className="w-full text-right text-xs px-2 py-1.5 rounded border border-amber-200 bg-amber-50 hover:bg-amber-100 transition-colors flex items-center justify-between">
                        <span>{zLabel} {zoneIdx} — ص{z.pageIndex + 1}</span>
                        <span className="text-amber-600 font-medium">{used}/{max}</span>
                      </button>
                    );
                  })}
                </div>
                <button onClick={() => setShowZoneSelector(false)} className="w-full mt-2 text-xs text-gray-400 hover:text-gray-600">إلغاء</button>
              </div>
            )}

            {!canAdd && pageZonesForAdd.length === 0 && !allowMultiple && placements.length > 0 && (
              <p className="text-xs text-center text-amber-600 bg-amber-50 border border-amber-200 rounded p-1">
                مسموح بموضع واحد فقط — احذف الحالي لإعادة التموضع
              </p>
            )}

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-xs text-blue-700 flex items-start gap-1">
                <Move className="w-3 h-3 mt-0.5 shrink-0" />
                {allowMultiple ? `اضغط "إضافة" لوضع ${label} على المستند، ثم اسحبه للمكان المناسب` : `اضغط "إضافة" مرة واحدة ثم اسحب ${label} للمكان المناسب`}
              </p>
            </div>

            {placements.length > 0 && (
              <div className={`rounded-lg p-2 border space-y-1 ${mode === "stamp" ? "bg-purple-50 border-purple-200" : "bg-teal-50 border-teal-200"}`}>
                <p className={`text-xs font-semibold mb-1 ${mode === "stamp" ? "text-purple-700" : "text-teal-700"}`}>المواضع المضافة ({placements.length})</p>
                {placements.map((p, i) => (
                  <div key={p.id} className="flex items-center justify-between text-xs bg-white rounded border px-2 py-1">
                    <span className="text-gray-600">{label} {i + 1} — ص{p.pageIndex + 1}</span>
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
                <button onClick={() => setPdfCurrentPage(p => Math.max(1, p - 1))} disabled={pdfCurrentPage <= 1} className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 flex items-center gap-1 text-sm">
                  <ChevronRight className="w-4 h-4" /> السابق
                </button>
                <span className="text-xs font-medium text-gray-700">صفحة {pdfCurrentPage} من {pdfTotalPages}</span>
                <button onClick={() => setPdfCurrentPage(p => Math.min(pdfTotalPages, p + 1))} disabled={pdfCurrentPage >= pdfTotalPages} className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 flex items-center gap-1 text-sm">
                  التالي <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="flex-1 overflow-auto" style={{ direction: "ltr" }}>
              {docLoading ? (
                <div className="flex items-center justify-center h-64 text-gray-400">جاري تحميل المستند...</div>
              ) : docPreviewUrl ? (
                <div ref={previewRef} className="relative inline-block" style={{ minWidth: "100%", direction: "ltr" }}>
                  {isPdf && <canvas ref={pdfCanvasRef} style={{ display: "block", maxWidth: "100%", direction: "ltr" }} />}
                  {isImage && <img src={docPreviewUrl} alt={attachment?.name} style={{ display: "block", maxWidth: "100%" }} />}
                  {!isPdf && !isImage && (
                    <div className="flex items-center justify-center h-64 text-gray-500">
                      <div><File className="w-16 h-16 mx-auto mb-3 text-gray-300" /><p>لا يمكن معاينة هذا النوع</p></div>
                    </div>
                  )}
                  {allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1).map((z) => {
                    const r = previewRef.current?.getBoundingClientRect();
                    const dW = r?.width || 800, dH = r?.height || 600;
                    const used = getZoneUsageCount(z.id, placements);
                    const max = z.maxUses || 1;
                    const isFull = used >= max;
                    const zoneIdx = allowedZones.filter(az => az.type === z.type).indexOf(z) + 1;
                    return (
                      <div key={z.id} style={{
                        position: 'absolute', left: z.xPct * dW, top: z.yPct * dH, width: z.wPct * dW, height: z.hPct * dH,
                        border: `2px dashed ${isFull ? 'rgba(239,68,68,0.7)' : 'rgba(20,184,166,0.7)'}`,
                        background: isFull ? 'rgba(239,68,68,0.05)' : 'rgba(20,184,166,0.07)', borderRadius: 4, pointerEvents: 'none', zIndex: 5,
                      }}>
                        <span style={{ position: 'absolute', top: -18, right: 0, fontSize: 10, color: isFull ? '#dc2626' : '#0f766e', background: 'white', padding: '0 4px', borderRadius: 3, whiteSpace: 'nowrap' }}>
                          {isFull ? `🔒 ${label} ${zoneIdx} ممتلئة (${used}/${max})` : `${label} ${zoneIdx} — ${used}/${max}`}
                        </span>
                      </div>
                    );
                  })}
                  {currentPagePlacements.map((p) => {
                    const num = placements.slice(0, placements.indexOf(p)).filter(x => x.type === p.type).length + 1;
                    return (
                      <div key={p.id} onMouseDown={(e) => onMouseDown(e, p.id)} onTouchStart={(e) => onTouchStart(e, p.id)}
                        style={{ position: "absolute", left: p.pos.x, top: p.pos.y, width: p.size.w, height: p.size.h, cursor: draggingId === p.id ? "grabbing" : "grab", userSelect: "none", touchAction: "none", zIndex: 50 }}
                        className={`border-2 border-dashed ${mode === "stamp" ? "border-purple-400 hover:border-purple-600" : "border-teal-400 hover:border-teal-600"} rounded bg-white/70 flex items-center justify-center shadow-lg group`}>
                        <img src={p.imageUrl} alt={label} style={{ maxWidth: "80%", maxHeight: "80%", objectFit: "contain", pointerEvents: "none" }} draggable={false} />
                        <span className={`absolute -top-3 right-0 text-[9px] font-bold px-1 rounded bg-white ${mode === "stamp" ? "text-purple-600" : "text-teal-600"}`}>{label} {num}</span>
                        <button onClick={e => { e.stopPropagation(); removePlacement(p.id); }} onMouseDown={e => e.stopPropagation()}
                          style={{ zIndex: 51, pointerEvents: "all" }}
                          className="absolute -top-2 -left-2 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity">
                          <Trash2 className="w-3 h-3" />
                        </button>
                        <div className="absolute bottom-0.5 left-0 right-0 flex justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}>
                          <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, size: { w: Math.min(pl.size.w + 20, 400), h: Math.min(pl.size.h + 9, 180) } } : pl)); }}
                            className={`w-6 h-6 rounded text-white text-sm font-bold flex items-center justify-center shadow ${mode === "stamp" ? "bg-purple-500" : "bg-teal-500"}`} style={{ pointerEvents: "all", zIndex: 52 }}>+</button>
                          <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, size: { w: Math.max(pl.size.w - 20, 60), h: Math.max(pl.size.h - 9, 30) } } : pl)); }}
                            className={`w-6 h-6 rounded text-white text-sm font-bold flex items-center justify-center shadow ${mode === "stamp" ? "bg-purple-500" : "bg-teal-500"}`} style={{ pointerEvents: "all", zIndex: 52 }}>−</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-400">تعذّر تحميل المستند</div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5 py-6 px-4">
          <div className="w-16 h-16 bg-teal-50 rounded-full flex items-center justify-center"><KeyRound className="w-8 h-8 text-teal-600" /></div>
          <div className="text-center">
            <h3 className="font-semibold text-gray-800 text-lg mb-1">التحقق من الهوية</h3>
            <p className="text-sm text-gray-500">سيتم تطبيق {placements.length} موضع بعد التحقق</p>
          </div>
          {!otpSent ? (
            <div className="w-full max-w-sm space-y-3">
              {availableCompanies.length === 0 ? (
                <div className="bg-red-50 border border-red-300 rounded-lg p-4 text-center"><p className="text-red-700 font-medium text-sm">⛔ المستخدم غير مرتبط بأي شركة</p></div>
              ) : (
                <>
                  {availableCompanies.length > 1 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                      <p className="text-sm font-medium text-amber-800 text-center">⚠️ اختر الشركة</p>
                      <select value={selectedCompanyId} onChange={e => setSelectedCompanyId(e.target.value)} className="w-full border border-amber-300 rounded-lg p-2 text-sm bg-white" dir="rtl">
                        <option value="">-- اختر --</option>
                        {availableCompanies.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
                      </select>
                    </div>
                  )}
                  {availableCompanies.length === 1 && (
                    <div className="bg-teal-50 border border-teal-200 rounded-lg p-2 text-center">
                      <p className="text-xs text-teal-700">سيتم الإرسال باسم: <strong>{availableCompanies[0].company_name}</strong></p>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => setOtpMethod("sms")} className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${otpMethod === "sms" ? "border-teal-500 bg-teal-50 text-teal-700" : "border-gray-200 text-gray-600"}`}>📱 رسالة نصية</button>
                    <button onClick={() => setOtpMethod("email")} className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${otpMethod === "email" ? "border-teal-500 bg-teal-50 text-teal-700" : "border-gray-200 text-gray-600"}`}>✉️ بريد إلكتروني</button>
                  </div>
                  <Button className="w-full bg-teal-600 hover:bg-teal-700 text-white" onClick={handleSendOtp} disabled={sendingOtp || (availableCompanies.length > 1 && !selectedCompanyId)}>
                    <Send className="w-4 h-4 ml-2" />{sendingOtp ? "جاري الإرسال..." : "إرسال رمز التحقق"}
                  </Button>
                </>
              )}
            </div>
          ) : (
            <div className="w-full max-w-sm space-y-4">
              <div className="flex items-center gap-3 bg-teal-50 border border-teal-200 rounded-xl p-3">
                <div className="w-8 h-8 bg-teal-100 rounded-full flex items-center justify-center shrink-0">
                  {otpMethod === "sms" ? <span className="text-sm">📱</span> : <span className="text-sm">✉️</span>}
                </div>
                <p className="text-sm text-teal-800 font-medium">تم إرسال الرمز</p>
              </div>
              <div className="text-center space-y-3">
                <p className="text-sm font-medium text-gray-600">أدخل رمز التحقق المكون من 4 أرقام</p>
                <div className="flex gap-3 justify-center" dir="ltr">
                  {[0, 1, 2, 3].map(i => (
                    <input key={i} id={`${prefix}-${i}`} type="text" inputMode="numeric" maxLength={1}
                      value={otpDigits[i]} autoFocus={i === 0}
                      onChange={e => {
                        const val = e.target.value.replace(/\D/g, '');
                        if (!val) { const nd = [...otpDigits]; nd[i] = ''; setOtpDigits(nd); setOtpCode(nd.join('')); return; }
                        const nd = [...otpDigits]; nd[i] = val[val.length - 1]; setOtpDigits(nd);
                        const newCode = nd.join(''); setOtpCode(newCode);
                        if (i < 3) document.getElementById(`${prefix}-${i + 1}`)?.focus();
                        else if (nd.every(d => d !== '')) setTimeout(() => handleVerifyAndApply(newCode), 150);
                      }}
                      onKeyDown={e => { if (e.key === 'Backspace' && !otpDigits[i] && i > 0) document.getElementById(`${prefix}-${i - 1}`)?.focus(); }}
                      onPaste={e => {
                        e.preventDefault();
                        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
                        const nd = ['', '', '', '']; for (let j = 0; j < pasted.length; j++) nd[j] = pasted[j];
                        setOtpDigits(nd); const pastedCode = nd.join(''); setOtpCode(pastedCode);
                        document.getElementById(`${prefix}-${Math.min(pasted.length, 3)}`)?.focus();
                        if (pasted.length === 4) setTimeout(() => handleVerifyAndApply(pastedCode), 150);
                      }}
                      className="w-14 h-14 text-center text-2xl font-bold border-2 rounded-xl transition-all outline-none border-gray-200 bg-gray-50 text-gray-800 focus:border-teal-500 focus:bg-white"
                    />
                  ))}
                </div>
              </div>
              <Button className="w-full h-11 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-medium"
                onClick={handleVerifyAndApply} disabled={verifyingOtp || working || !/^\d{4}$/.test(otpCode)}>
                <CheckCircle2 className="w-4 h-4 ml-2" />
                {verifyingOtp || working ? `جاري التطبيق...` : `تأكيد ${label} (${placements.length} موضع)`}
              </Button>
              <button onClick={() => { setOtpSent(false); setOtpCode(""); setOtpDigits(['', '', '', '']); }}
                className="w-full text-xs text-gray-400 flex items-center justify-center gap-1.5 hover:text-teal-600 py-1">
                <RefreshCw className="w-3 h-3" /> إعادة الإرسال أو تغيير الطريقة
              </button>
            </div>
          )}
        </div>
      )}
    </SlidePanel>
  );
}

// ─── توقيع وختم معاً ─────────────────────────────────────────────────────────
function SignAndStampDialog({
  open, onClose, attachment,
  signatureImageUrl, stampImageUrl,
  allSignatures = [], allStamps = [],
  currentUser, getSignedUrl,
  taskCompanyIds, allCompanies: allCompaniesProp,
  onDone,
  allowMultipleSig = true,
  allowMultipleStmp = true,
  allowedZones = [],
  taskNumber = null, taskId = null, attachmentIndex = null,
  requestedById = null, requestedByName = null, requestedByEmail = null,
}) {
  const { toast } = useToast();
  const [step, setStep] = useState("position");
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
  const [availableCompanies, setAvailableCompanies] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [otpMethod, setOtpMethod] = useState("sms");
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '']);
  const [otpCode, setOtpCode] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [working, setWorking] = useState(false);
  const [otpSentAtSAS, setOtpSentAtSAS] = useState(null);
  const [otpSentToSAS, setOtpSentToSAS] = useState('');
  const [selectedSigUrl, setSelectedSigUrl] = useState(signatureImageUrl);
  const [selectedStmpUrl, setSelectedStmpUrl] = useState(stampImageUrl);
  const [showZoneSelectorSAS, setShowZoneSelectorSAS] = useState(null);
  const [availableZonesSAS, setAvailableZonesSAS] = useState([]);

  const busy = verifyingOtp || working || sendingOtp;
  const hasSign = placements.some(p => p.type === "sign");
  const hasStamp = placements.some(p => p.type === "stamp");

  useEffect(() => {
    if (!open) return;
    setStep("position"); setOtpSent(false); setOtpCode(""); setOtpDigits(['', '', '', '']);
    setPlacements([]); setDocLoading(true);
    setPdfDoc(null); setPdfCurrentPage(1); setPdfTotalPages(1); setSelectedCompanyId("");
    setSelectedSigUrl(signatureImageUrl); setSelectedStmpUrl(stampImageUrl);
    (async () => {
      try {
        let companiesList = allCompaniesProp?.length ? allCompaniesProp : await base44.entities.Company.list();
        let userCompanyIds = [];
        try {
          const allUsersRes = await base44.functions.invoke('getAllUsers');
          const userData = (allUsersRes.data?.users || []).find(u => u.id === currentUser?.id);
          userCompanyIds = userData?.company_ids || [];
        } catch {}
        let filtered;
        if (taskCompanyIds.length > 0 && userCompanyIds.length > 0) {
          const intersection = taskCompanyIds.filter(id => userCompanyIds.includes(id));
          filtered = companiesList.filter(c => intersection.includes(c.id));
          if (filtered.length === 0) filtered = companiesList.filter(c => taskCompanyIds.includes(c.id));
        } else if (taskCompanyIds.length > 0) {
          filtered = companiesList.filter(c => taskCompanyIds.includes(c.id));
        } else if (userCompanyIds.length > 0) {
          filtered = companiesList.filter(c => userCompanyIds.includes(c.id));
        } else { filtered = []; }
        setAvailableCompanies(filtered);
        if (filtered.length === 1) setSelectedCompanyId(filtered[0].id);
      } catch {}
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

  const getZoneUsageSAS = (zoneId, type, currentPlacements) =>
    currentPlacements.filter(p => p.zone?.id === zoneId && p.type === type).length;

  const addPlacement = (type, zoneOverride) => {
    const imageUrl = type === "stamp" ? selectedStmpUrl : selectedSigUrl;
    const zoneTypeFilter = type === "sign" ? "signature" : "stamp";
    const r = previewRef.current?.getBoundingClientRect();
    const dW = r?.width || 800, dH = r?.height || 600;
    const defaultSz = type === "stamp" ? { w: 100, h: 100 } : { w: 180, h: 80 };
    const eligibleZones = allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1 && z.type === zoneTypeFilter);
    const hasAnyZonesGlobal = allowedZones.filter(z => z.type === zoneTypeFilter).length > 0;
    if (hasAnyZonesGlobal && eligibleZones.length === 0) return;
    if (eligibleZones.length === 0) {
      if (type === "sign" && !allowMultipleSig && placements.filter(p => p.type === "sign").length > 0) return;
      if (type === "stamp" && !allowMultipleStmp && placements.filter(p => p.type === "stamp").length > 0) return;
      const existingOnPage = placements.filter(p => p.type === type && p.pageIndex === pdfCurrentPage - 1).length;
      setPlacements(prev => [...prev, {
        id: `p-${Date.now()}-${Math.random()}`,
        pageIndex: pdfCurrentPage - 1, imageUrl, type,
        pos: { x: 50 + existingOnPage * 20, y: 50 }, size: { ...defaultSz }, zone: null, displayW: dW, displayH: dH,
      }]);
      return;
    }
    const availableZones = eligibleZones.filter(z => getZoneUsageSAS(z.id, type, placements) < (z.maxUses || 1));
    if (availableZones.length === 0) return;
    const zone = zoneOverride || (availableZones.length === 1 ? availableZones[0] : null);
    if (!zone) { setAvailableZonesSAS(availableZones); setShowZoneSelectorSAS(type); return; }
    const zX = zone.xPct * dW, zY = zone.yPct * dH;
    const zW = zone.wPct * dW, zH = zone.hPct * dH;
    const sz = { w: Math.min(defaultSz.w, zW * 0.9), h: Math.min(defaultSz.h, zH * 0.9) };
    setPlacements(prev => [...prev, {
      id: `p-${Date.now()}-${Math.random()}`,
      pageIndex: pdfCurrentPage - 1, imageUrl, type,
      pos: { x: zX + (zW - sz.w) / 2, y: zY + (zH - sz.h) / 2 }, size: sz, zone, displayW: dW, displayH: dH,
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
  const currentPagePlacements = placements.filter(p => p.pageIndex === pdfCurrentPage - 1);

  const buildPos = (p) => {
    const dW = p.displayW || previewRef.current?.getBoundingClientRect()?.width || 800;
    const dH = p.displayH || previewRef.current?.getBoundingClientRect()?.height || 600;
    return { xPct: p.pos.x / dW, yPct: p.pos.y / dH, widthPct: p.size.w / dW, heightPct: p.size.h / dH, pageIndex: p.pageIndex };
  };

  const handleSendOtp = async () => {
    if (availableCompanies.length > 1 && !selectedCompanyId) { toast({ title: "⚠️ يرجى اختيار الشركة أولاً", variant: "destructive" }); return; }
    setSendingOtp(true);
    try {
      const companyId = selectedCompanyId || (availableCompanies.length === 1 ? availableCompanies[0].id : null);
      const selectedCompany = availableCompanies.find(c => c.id === companyId);
      const res = await base44.functions.invoke("sendSignatureOTP", { userId: currentUser.id, method: otpMethod, companyId, companyName: selectedCompany?.company_name || null });
      if (res?.data?.success) { setOtpSentAtSAS(new Date().toISOString()); setOtpSentToSAS(res?.data?.sentTo || ''); setOtpSent(true); toast({ title: "✓ تم إرسال رمز التحقق" }); }
      else throw new Error(res?.data?.message || "فشل");
    } catch (err) { toast({ title: "❌ خطأ", description: err.message, variant: "destructive" }); }
    setSendingOtp(false);
  };

  const handleVerifyAndApply = async (codeOverride) => {
    const code = codeOverride ?? otpCode;
    if (!code || !/^\d{4}$/.test(code)) { toast({ title: "⚠️ أدخل رمز التحقق", variant: "destructive" }); return; }
    if (placements.length === 0) { toast({ title: "⚠️ لم تضف أي موضع", variant: "destructive" }); return; }
    setVerifyingOtp(true);
    try {
      const verifyRes = await base44.functions.invoke("verifySignatureOTP", { userId: currentUser.id, otpCode: code });
      if (!verifyRes?.data?.success) throw new Error(verifyRes?.data?.message || "رمز غير صحيح");
      setWorking(true);
      const originalUrl = await getSignedUrl(attachment);
      if (!originalUrl) throw new Error("لا يمكن الوصول للمرفق الأصلي");
      let currentUrl = originalUrl;
      const companyIdSAS = selectedCompanyId || (availableCompanies.length === 1 ? availableCompanies[0].id : null);
      const selectedCompanySAS = availableCompanies.find(c => c.id === companyIdSAS);
      for (const p of placements) {
      const timeoutPromiseSAS = new Promise((_, reject) => setTimeout(() => reject(new Error("انتهت مدة الانتظار — الملف كبير جداً أو الاتصال بطيء، حاول مرة أخرى")), 60000));
      const response = await Promise.race([
        base44.functions.invoke("signDocument", {
          originalFileUrl: currentUrl, originalFileName: attachment.name,
          signatureImageUrl: p.imageUrl, signaturePosition: buildPos(p),
          notes: `${p.type === "stamp" ? "ختم" : "توقيع"} على: ${attachment.name}`,
          sourceType: 'internal',
          otpMethod, otpSentAt: otpSentAtSAS,
          otpCode: code,
          otpSentTo: otpSentToSAS || null,
          companyId: companyIdSAS || null,
          companyName: selectedCompanySAS?.company_name || null,
          taskNumber, taskId, attachmentIndex,
          requestedById, requestedByName, requestedByEmail,
        }),
        timeoutPromiseSAS,
      ]);
      if (response?.data?.error) throw new Error(response.data.error);
      const newUrl = response?.data?.signedFileUrl || response?.data?.signed_file_url;
      if (!newUrl) throw new Error("لم يتم إرجاع رابط الملف الموقّع");
      if (newUrl === currentUrl) throw new Error("فشل تطبيق التوقيع/الختم على المستند — تأكد من صلاحية الملف");
      currentUrl = newUrl;
      }
      onDone(currentUrl);
      toast({ title: `✓ تم التوقيع والختم (${placements.length} موضع) بنجاح` });
      onClose();
    } catch (error) {
      toast({ title: "❌ خطأ", description: error.message, variant: "destructive" });
    } finally { setVerifyingOtp(false); setWorking(false); }
  };

  const sigZones = allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1 && z.type === "signature");
  const stmpZones = allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1 && z.type === "stamp");
  const hasAnySigZones = allowedZones.some(z => z.type === "signature");
  const hasAnyStmpZones = allowedZones.some(z => z.type === "stamp");
  const canAddSig = hasAnySigZones
    ? sigZones.some(z => getZoneUsageSAS(z.id, "sign", placements) < (z.maxUses || 1))
    : (allowMultipleSig || placements.filter(p => p.type === "sign").length === 0);
  const canAddStmp = hasAnyStmpZones
    ? stmpZones.some(z => getZoneUsageSAS(z.id, "stamp", placements) < (z.maxUses || 1))
    : (allowMultipleStmp || placements.filter(p => p.type === "stamp").length === 0);

  return (
    <SlidePanel open={open} onClose={onClose} busy={busy}
      title="توقيع وختم معاً" subtitle={attachment?.name}
      icon={PenSquare} iconColor="text-teal-600"
      footer={
        <>
          {step === "position" && signatureImageUrl && stampImageUrl && placements.length > 0 && hasSign && hasStamp && (
            <Button className="flex-1 bg-teal-600 hover:bg-teal-700 text-white" onClick={() => setStep("otp")} disabled={docLoading}>
              <KeyRound className="w-4 h-4 ml-2" />متابعة للتحقق ({placements.length} موضع)
            </Button>
          )}
          {step === "position" && placements.length > 0 && (!hasSign || !hasStamp) && (
            <div className="flex-1 bg-amber-50 border border-amber-200 rounded-lg p-2 text-center text-xs text-amber-700">
              ⚠️ يجب إضافة {!hasSign ? "توقيع" : ""}{!hasSign && !hasStamp ? " و" : ""}{!hasStamp ? "ختم" : ""} على الأقل
            </div>
          )}
          {step === "otp" && (
            <Button variant="outline" onClick={() => { setStep("position"); setOtpSent(false); setOtpCode(""); setOtpDigits(['', '', '', '']); }} disabled={busy}>السابق</Button>
          )}
          <Button variant="outline" onClick={onClose} disabled={busy}>إلغاء</Button>
        </>
      }
    >
      {(!signatureImageUrl || !stampImageUrl) ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-center gap-3 mx-4 mt-4">
          <Shield className="w-5 h-5 text-amber-600 shrink-0" />
          <p className="text-amber-800 text-sm">
            {!signatureImageUrl && "لا يوجد توقيع محفوظ. "}
            {!stampImageUrl && "لا يوجد ختم محفوظ. "}
            يرجى التواصل مع مدير النظام.
          </p>
        </div>
      ) : step === "position" ? (
        <div className="flex gap-4 flex-1 overflow-hidden min-h-0 px-4 py-3">
          {/* شريط جانبي */}
          <div className="w-56 shrink-0 space-y-3 overflow-y-auto">
            <div className="bg-teal-50 rounded-lg p-3 border border-teal-200">
              <p className="text-xs font-medium text-teal-700 mb-2">توقيعي</p>
              {allSignatures.length > 1 ? (
                <div className="space-y-1 mb-2">
                  {allSignatures.map((sig, i) => (
                    <button key={sig.id || i} onClick={() => setSelectedSigUrl(sig.signature_image_url)}
                      className={`w-full rounded border-2 p-1.5 flex flex-col items-center gap-1 transition-all ${selectedSigUrl === sig.signature_image_url ? "border-teal-500 bg-white" : "border-gray-200 bg-white hover:border-teal-300"}`}
                      style={{ minHeight: 44 }}>
                      <img src={sig.signature_image_url} alt="توقيع" className="max-h-10 object-contain" />
                      {sig.label && <span className="text-[10px] font-medium text-teal-700 truncate w-full text-center">{sig.label}</span>}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded border p-2 flex items-center justify-center mb-2" style={{ minHeight: 50 }}>
                  <img src={selectedSigUrl} alt="توقيع" className="max-h-12 object-contain" />
                </div>
              )}
              <Button className="w-full bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50 disabled:cursor-not-allowed" size="sm"
                onClick={() => addPlacement("sign", null)} disabled={docLoading || !canAddSig}>
                <Plus className="w-3 h-3 ml-1" />
                {!canAddSig ? "🔒 ممتلئة" : `إضافة توقيع${isPdf ? ` ص${pdfCurrentPage}` : ""}`}
              </Button>
            </div>

            <div className="bg-purple-50 rounded-lg p-3 border border-purple-200">
              <p className="text-xs font-medium text-purple-700 mb-2">ختمي</p>
              {allStamps.length > 1 ? (
                <div className="space-y-1 mb-2">
                  {allStamps.map((stmp, i) => (
                    <button key={stmp.id || i} onClick={() => setSelectedStmpUrl(stmp.stamp_image_url)}
                      className={`w-full rounded border-2 p-1.5 flex flex-col items-center gap-1 transition-all ${selectedStmpUrl === stmp.stamp_image_url ? "border-purple-500 bg-white" : "border-gray-200 bg-white hover:border-purple-300"}`}
                      style={{ minHeight: 44 }}>
                      <img src={stmp.stamp_image_url} alt="ختم" className="max-h-10 object-contain" />
                      {stmp.label && <span className="text-[10px] font-medium text-purple-700 truncate w-full text-center">{stmp.label}</span>}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded border p-2 flex items-center justify-center mb-2" style={{ minHeight: 50 }}>
                  <img src={selectedStmpUrl} alt="ختم" className="max-h-12 object-contain" />
                </div>
              )}
              <Button className="w-full bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50 disabled:cursor-not-allowed" size="sm"
                onClick={() => addPlacement("stamp", null)} disabled={docLoading || !canAddStmp}>
                <Plus className="w-3 h-3 ml-1" />
                {!canAddStmp ? "🔒 ممتلئة" : `إضافة ختم${isPdf ? ` ص${pdfCurrentPage}` : ""}`}
              </Button>
            </div>

            {showZoneSelectorSAS && (
              <div className="bg-white border-2 border-amber-400 rounded-lg p-3 shadow-lg">
                <p className="text-xs font-semibold text-amber-700 mb-2">📌 اختر منطقة {showZoneSelectorSAS === "sign" ? "التوقيع" : "الختم"}:</p>
                <div className="space-y-1.5">
                  {availableZonesSAS.map((z) => {
                    const used = getZoneUsageSAS(z.id, showZoneSelectorSAS, placements);
                    const max = z.maxUses || 1;
                    const zoneType = showZoneSelectorSAS === "sign" ? "signature" : "stamp";
                    const zLabel = showZoneSelectorSAS === "sign" ? "توقيع" : "ختم";
                    const zoneIdx = allowedZones.filter(az => az.type === zoneType).indexOf(z) + 1;
                    return (
                      <button key={z.id}
                        onClick={() => { const t = showZoneSelectorSAS; setShowZoneSelectorSAS(null); addPlacement(t, z); }}
                        className="w-full text-right text-xs px-2 py-1.5 rounded border border-amber-200 bg-amber-50 hover:bg-amber-100 flex items-center justify-between">
                        <span>{zLabel} {zoneIdx} — ص{z.pageIndex + 1}</span>
                        <span className="text-amber-600 font-medium">{used}/{max}</span>
                      </button>
                    );
                  })}
                </div>
                <button onClick={() => setShowZoneSelectorSAS(null)} className="w-full mt-2 text-xs text-gray-400 hover:text-gray-600">إلغاء</button>
              </div>
            )}

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-xs text-blue-700 flex items-start gap-1"><Move className="w-3 h-3 mt-0.5 shrink-0" />اضغط "إضافة" ثم اسحب للمكان المناسب</p>
            </div>

            {placements.length > 0 && (
              <div className="bg-gray-50 rounded-lg p-2 border space-y-1">
                <p className="text-xs font-semibold text-gray-700 mb-1">المضافة ({placements.length})</p>
                {(() => {
                  let sigCount = 0, stmpCount = 0;
                  return placements.map((p) => {
                    const num = p.type === "stamp" ? ++stmpCount : ++sigCount;
                    return (
                      <div key={p.id} className={`flex items-center justify-between text-xs rounded border px-2 py-1 ${p.type === "stamp" ? "bg-purple-50 border-purple-200" : "bg-teal-50 border-teal-200"}`}>
                        <span className="text-gray-600">{p.type === "stamp" ? "ختم" : "توقيع"} {num} — ص{p.pageIndex + 1}</span>
                        <button onClick={() => removePlacement(p.id)} className="text-red-400 hover:text-red-600 p-0.5"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>

          {/* منطقة المعاينة */}
          <div className="flex-1 flex flex-col overflow-hidden bg-gray-100 rounded-lg">
            {isPdf && pdfTotalPages > 1 && (
              <div className="flex items-center justify-between bg-white border-b px-3 py-1.5 shrink-0" dir="rtl">
                <button onClick={() => setPdfCurrentPage(p => Math.max(1, p - 1))} disabled={pdfCurrentPage <= 1} className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 flex items-center gap-1 text-sm">
                  <ChevronRight className="w-4 h-4" /> السابق
                </button>
                <span className="text-xs font-medium text-gray-700">صفحة {pdfCurrentPage} من {pdfTotalPages}</span>
                <button onClick={() => setPdfCurrentPage(p => Math.min(pdfTotalPages, p + 1))} disabled={pdfCurrentPage >= pdfTotalPages} className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 flex items-center gap-1 text-sm">
                  التالي <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="flex-1 overflow-auto" style={{ direction: "ltr" }}>
              {docLoading ? (
                <div className="flex items-center justify-center h-64 text-gray-400">جاري تحميل المستند...</div>
              ) : docPreviewUrl ? (
                <div ref={previewRef} className="relative inline-block" style={{ minWidth: "100%", direction: "ltr" }}>
                  {isPdf && <canvas ref={pdfCanvasRef} style={{ display: "block", maxWidth: "100%", direction: "ltr" }} />}
                  {isImage && <img src={docPreviewUrl} alt={attachment?.name} style={{ display: "block", maxWidth: "100%" }} />}
                  {!isPdf && !isImage && <div className="flex items-center justify-center h-64 text-gray-500"><div><File className="w-16 h-16 mx-auto mb-3 text-gray-300" /><p>لا يمكن معاينة هذا النوع</p></div></div>}

                  {(() => {
                    let sigZoneIdx = 0, stmpZoneIdx = 0;
                    return allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1).map((z) => {
                      const r = previewRef.current?.getBoundingClientRect();
                      const dW = r?.width || 800, dH = r?.height || 600;
                      const pType = z.type === "signature" ? "sign" : "stamp";
                      const used = getZoneUsageSAS(z.id, pType, placements);
                      const max = z.maxUses || 1;
                      const isFull = used >= max;
                      const zLabel = z.type === "signature" ? "توقيع" : "ختم";
                      const zNum = z.type === "signature" ? ++sigZoneIdx : ++stmpZoneIdx;
                      const baseColor = z.type === "signature" ? [20, 184, 166] : [147, 51, 234];
                      const borderColor = isFull ? "rgba(239,68,68,0.8)" : `rgba(${baseColor.join(',')},0.8)`;
                      const bgColor = isFull ? "rgba(239,68,68,0.05)" : `rgba(${baseColor.join(',')},0.07)`;
                      return (
                        <div key={z.id} style={{
                          position: 'absolute', left: z.xPct * dW, top: z.yPct * dH, width: z.wPct * dW, height: z.hPct * dH,
                          border: `2px dashed ${borderColor}`, background: bgColor, borderRadius: 4, pointerEvents: 'none', zIndex: 5,
                        }}>
                          <span style={{ position: 'absolute', top: -18, right: 0, fontSize: 10, color: isFull ? '#dc2626' : borderColor, background: 'white', padding: '0 4px', borderRadius: 3, whiteSpace: 'nowrap' }}>
                            {isFull ? `🔒 ${zLabel} ${zNum} ممتلئة (${used}/${max})` : `${zLabel} ${zNum} — ${used}/${max}`}
                          </span>
                        </div>
                      );
                    });
                  })()}

                  {(() => {
                    return currentPagePlacements.map((p) => {
                      const totalOfType = placements.slice(0, placements.indexOf(p)).filter(x => x.type === p.type).length;
                      const num = totalOfType + 1;
                      return (
                        <div key={p.id} onMouseDown={(e) => onMouseDown(e, p.id)} onTouchStart={(e) => onTouchStart(e, p.id)}
                          style={{ position: "absolute", left: p.pos.x, top: p.pos.y, width: p.size.w, height: p.size.h, cursor: draggingId === p.id ? "grabbing" : "grab", userSelect: "none", touchAction: "none", zIndex: 50 }}
                          className={`border-2 border-dashed ${p.type === "stamp" ? "border-purple-400 hover:border-purple-600" : "border-teal-400 hover:border-teal-600"} rounded bg-white/70 flex items-center justify-center shadow-lg group`}>
                          <img src={p.imageUrl} alt={p.type} style={{ maxWidth: "80%", maxHeight: "80%", objectFit: "contain", pointerEvents: "none" }} draggable={false} />
                          <span className={`absolute -top-3 right-0 text-[9px] font-bold px-1 rounded bg-white ${p.type === "stamp" ? "text-purple-600" : "text-teal-600"}`}>{p.type === "stamp" ? "ختم" : "توقيع"} {num}</span>
                          <button onClick={e => { e.stopPropagation(); removePlacement(p.id); }} onMouseDown={e => e.stopPropagation()}
                            style={{ zIndex: 51, pointerEvents: "all" }}
                            className="absolute -top-2 -left-2 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity">
                            <Trash2 className="w-3 h-3" />
                          </button>
                          <div className="absolute bottom-0.5 left-0 right-0 flex justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                            onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}>
                            <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, size: { w: Math.min(pl.size.w + 20, 400), h: Math.min(pl.size.h + 9, 180) } } : pl)); }}
                              className={`w-6 h-6 rounded text-white text-sm font-bold flex items-center justify-center shadow ${p.type === "stamp" ? "bg-purple-500" : "bg-teal-500"}`} style={{ pointerEvents: "all", zIndex: 52 }}>+</button>
                            <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, size: { w: Math.max(pl.size.w - 20, 60), h: Math.max(pl.size.h - 9, 30) } } : pl)); }}
                              className={`w-6 h-6 rounded text-white text-sm font-bold flex items-center justify-center shadow ${p.type === "stamp" ? "bg-purple-500" : "bg-teal-500"}`} style={{ pointerEvents: "all", zIndex: 52 }}>−</button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              ) : <div className="flex items-center justify-center h-64 text-gray-400">تعذّر تحميل المستند</div>}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5 py-6 px-4">
          <div className="w-16 h-16 bg-teal-50 rounded-full flex items-center justify-center"><KeyRound className="w-8 h-8 text-teal-600" /></div>
          <div className="text-center">
            <h3 className="font-semibold text-gray-800 text-lg mb-1">التحقق من الهوية</h3>
            <p className="text-sm text-gray-500">سيتم تطبيق {placements.length} موضع ({placements.filter(p => p.type === "sign").length} توقيع + {placements.filter(p => p.type === "stamp").length} ختم)</p>
          </div>
          {!otpSent ? (
            <div className="w-full max-w-sm space-y-3">
              {availableCompanies.length === 0 ? (
                <div className="bg-red-50 border border-red-300 rounded-lg p-4 text-center"><p className="text-red-700 text-sm">⛔ المستخدم غير مرتبط بأي شركة</p></div>
              ) : (
                <>
                  {availableCompanies.length > 1 && (
                    <select value={selectedCompanyId} onChange={e => setSelectedCompanyId(e.target.value)} className="w-full border rounded-lg p-2 text-sm bg-white" dir="rtl">
                      <option value="">-- اختر الشركة --</option>
                      {availableCompanies.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
                    </select>
                  )}
                  {availableCompanies.length === 1 && (
                    <div className="bg-teal-50 border border-teal-200 rounded-lg p-2 text-center">
                      <p className="text-xs text-teal-700">سيتم الإرسال باسم: <strong>{availableCompanies[0].company_name}</strong></p>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => setOtpMethod("sms")} className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${otpMethod === "sms" ? "border-teal-500 bg-teal-50 text-teal-700" : "border-gray-200 text-gray-600"}`}>📱 رسالة نصية</button>
                    <button onClick={() => setOtpMethod("email")} className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${otpMethod === "email" ? "border-teal-500 bg-teal-50 text-teal-700" : "border-gray-200 text-gray-600"}`}>✉️ بريد إلكتروني</button>
                  </div>
                  <Button className="w-full bg-teal-600 hover:bg-teal-700 text-white" onClick={handleSendOtp} disabled={sendingOtp || (availableCompanies.length > 1 && !selectedCompanyId)}>
                    <Send className="w-4 h-4 ml-2" />{sendingOtp ? "جاري الإرسال..." : "إرسال رمز التحقق"}
                  </Button>
                </>
              )}
            </div>
          ) : (
            <div className="w-full max-w-sm space-y-4">
              <div className="flex items-center gap-3 bg-teal-50 border border-teal-200 rounded-xl p-3">
                <div className="w-8 h-8 bg-teal-100 rounded-full flex items-center justify-center shrink-0">{otpMethod === "sms" ? "📱" : "✉️"}</div>
                <p className="text-sm text-teal-800 font-medium">تم إرسال الرمز</p>
              </div>
              <div className="text-center space-y-3">
                <p className="text-sm font-medium text-gray-600">أدخل رمز التحقق المكون من 4 أرقام</p>
                <div className="flex gap-3 justify-center" dir="ltr">
                  {[0, 1, 2, 3].map(i => (
                    <input key={i} id={`sas-${i}`} type="text" inputMode="numeric" maxLength={1}
                      value={otpDigits[i]} autoFocus={i === 0}
                      onChange={e => {
                        const val = e.target.value.replace(/\D/g, '');
                        if (!val) { const nd = [...otpDigits]; nd[i] = ''; setOtpDigits(nd); setOtpCode(nd.join('')); return; }
                        const nd = [...otpDigits]; nd[i] = val[val.length - 1]; setOtpDigits(nd);
                        const newCode = nd.join(''); setOtpCode(newCode);
                        if (i < 3) document.getElementById(`sas-${i + 1}`)?.focus();
                        else if (nd.every(d => d !== '')) setTimeout(() => handleVerifyAndApply(newCode), 150);
                      }}
                      onKeyDown={e => { if (e.key === 'Backspace' && !otpDigits[i] && i > 0) document.getElementById(`sas-${i - 1}`)?.focus(); }}
                      onPaste={e => {
                        e.preventDefault();
                        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
                        const nd = ['', '', '', '']; for (let j = 0; j < pasted.length; j++) nd[j] = pasted[j];
                        setOtpDigits(nd); const pastedCode = nd.join(''); setOtpCode(pastedCode);
                        document.getElementById(`sas-${Math.min(pasted.length, 3)}`)?.focus();
                        if (pasted.length === 4) setTimeout(() => handleVerifyAndApply(pastedCode), 150);
                      }}
                      className="w-14 h-14 text-center text-2xl font-bold border-2 rounded-xl outline-none border-gray-200 bg-gray-50 focus:border-teal-500 focus:bg-white"
                    />
                  ))}
                </div>
              </div>
              <Button className="w-full h-11 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-medium"
                onClick={handleVerifyAndApply} disabled={verifyingOtp || working || !/^\d{4}$/.test(otpCode)}>
                <CheckCircle2 className="w-4 h-4 ml-2" />
                {verifyingOtp || working ? "جاري التطبيق..." : `تأكيد (${placements.length} موضع)`}
              </Button>
              <button onClick={() => { setOtpSent(false); setOtpCode(""); setOtpDigits(['', '', '', '']); }}
                className="w-full text-xs text-gray-400 flex items-center justify-center gap-1.5 hover:text-teal-600 py-1">
                <RefreshCw className="w-3 h-3" /> إعادة الإرسال أو تغيير الطريقة
              </button>
            </div>
          )}
        </div>
      )}
    </SlidePanel>
  );
}

// ─── المكون الرئيسي ───────────────────────────────────────────────────────────
export default function AttachmentSignatureManager({
  attachment, index, eligibleSigners = [], currentUser,
  readOnly = false, noAssigneesYet = false, onUpdate, getSignedUrl,
  taskCompanyIds = [], allCompanies = [],
  taskNumber = null, taskId = null, requestedById = null, requestedByName = null, requestedByEmail = null,
  allowCheckmarkSymbols = false,
}) {
  const { toast } = useToast();
  const [showSignDialog, setShowSignDialog] = useState(false);
  const [showStampDialog, setShowStampDialog] = useState(false);
  const [showSignAndStampDialog, setShowSignAndStampDialog] = useState(false);
  const [showTextOnlyDialog, setShowTextOnlyDialog] = useState(false);
  const [showSignStampTextDialog, setShowSignStampTextDialog] = useState(false);
  const [showSignTextDialog, setShowSignTextDialog] = useState(false);
  const [showZonesPicker, setShowZonesPicker] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [userSignature, setUserSignature] = useState(null);
  const [userStamp, setUserStamp] = useState(null);
  const [userSignatures, setUserSignatures] = useState([]);
  const [userStamps, setUserStamps] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewTab, setPreviewTab] = useState("original");

  const requiresSignature = attachment.requires_signature === true;
  const requiresStamp = attachment.requires_stamp === true;
  const requiresSignatureAndStamp = attachment.requires_signature_and_stamp === true;
  const requiresText = attachment.requires_text === true;
  const requiresSigStampText = attachment.requires_signature_stamp_and_text === true;
  const requiresSigText = attachment.requires_signature_and_text === true;
  const isSigned = !!attachment.signed_file_url;
  const isStamped = !!attachment.stamped_file_url;
  const isSignedAndStamped = !!attachment.signed_and_stamped_file_url;
  const isSignedStampedText = !!attachment.signed_stamped_text_file_url;
  const isSignedText = !!attachment.signed_text_file_url;
  const isTextOnlyDone = !!attachment.text_only_file_url;
  const isCurrentUserTheSigner = currentUser?.id === attachment.required_signer_id;
  const isCurrentUserTheStamper = currentUser?.id === attachment.required_stamper_id;
  const isCurrentUserTheSignerAndStamper = currentUser?.id === attachment.required_signer_and_stamper_id;
  const isCurrentUserTheTextSigner = currentUser?.id === attachment.required_text_signer_id;
  const isCurrentUserTheSigStampTextUser = currentUser?.id === attachment.required_sig_stamp_text_user_id;
  const isCurrentUserTheSigTextUser = currentUser?.id === attachment.required_sig_text_user_id;
  const allowMultipleSig = attachment.allow_multiple_signature_placements !== false;
  const allowMultipleStmp = attachment.allow_multiple_stamp_placements !== false;
  const allowMultipleTxt = attachment.allow_multiple_text_placements !== false;

  useEffect(() => {
    if (isCurrentUserTheSigner || isCurrentUserTheSignerAndStamper || isCurrentUserTheSigStampTextUser || isCurrentUserTheSigTextUser) {
      base44.entities.UserSignature.filter({ user_id: currentUser?.id, is_active: true })
        .then(sigsRaw => {
          if (sigsRaw?.length > 0) {
            const sigs = [...sigsRaw].sort((a, b) => {
              if (a.sort_order !== undefined && b.sort_order !== undefined) return a.sort_order - b.sort_order;
              return new Date(a.created_date) - new Date(b.created_date);
            });
            setUserSignatures(sigs); setUserSignature(sigs[0]);
          }
        }).catch(() => {});
    }
  }, [currentUser?.id, isCurrentUserTheSigner, isCurrentUserTheSignerAndStamper, isCurrentUserTheSigStampTextUser, isCurrentUserTheSigTextUser]);

  useEffect(() => {
    if (isCurrentUserTheStamper || isCurrentUserTheSignerAndStamper || isCurrentUserTheSigStampTextUser) {
      base44.entities.UserStamp.filter({ user_id: currentUser?.id, is_active: true })
        .then(stampsRaw => {
          if (stampsRaw?.length > 0) {
            const stamps = [...stampsRaw].sort((a, b) => {
              if (a.sort_order !== undefined && b.sort_order !== undefined) return a.sort_order - b.sort_order;
              return new Date(a.created_date) - new Date(b.created_date);
            });
            setUserStamps(stamps); setUserStamp(stamps[0]);
          }
        }).catch(() => {});
    }
  }, [currentUser?.id, isCurrentUserTheStamper, isCurrentUserTheSignerAndStamper, isCurrentUserTheSigStampTextUser]);

  const openPreview = async (tab = "original") => {
    setPreviewTab(tab); setPreviewUrl(null); setLoadingPreview(true); setShowPreview(true);
    try {
      const getUrl = async (rawUrl) => {
        if (!rawUrl) return null;
        if (rawUrl.startsWith("http")) return rawUrl;
        return await getSignedUrl({ file_uri: rawUrl, url: null, name: attachment.name, allowed_permission_group_ids: [], allowed_viewer_emails: [], is_restricted: false });
      };
      if (tab === "signed") setPreviewUrl(await getUrl(attachment.signed_file_url));
      else if (tab === "stamped") setPreviewUrl(await getUrl(attachment.stamped_file_url));
      else if (tab === "signed_and_stamped") setPreviewUrl(await getUrl(attachment.signed_and_stamped_file_url));
      else if (tab === "text_only") setPreviewUrl(await getUrl(attachment.text_only_file_url));
      else if (tab === "signed_stamped_text") setPreviewUrl(await getUrl(attachment.signed_stamped_text_file_url));
      else if (tab === "signed_text") setPreviewUrl(await getUrl(attachment.signed_text_file_url));
      else setPreviewUrl(await getSignedUrl(attachment));
    } catch { setPreviewUrl(null); }
    finally { setLoadingPreview(false); }
  };

  const renderPreviewContent = () => {
    const name = attachment.name?.toLowerCase() || "", type = attachment.type || "";
    if (!previewUrl) return <div className="text-gray-400">تعذّر تحميل الملف</div>;
    if (type.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp)$/.test(name))
      return <img src={previewUrl} alt={attachment.name} className="max-w-full max-h-[70vh] object-contain" />;
    if (type.includes("pdf") || name.endsWith(".pdf"))
      return <iframe src={previewUrl} className="w-full h-[70vh]" title={attachment.name} />;
    return <div className="text-gray-400 text-center p-8"><File className="w-16 h-16 mx-auto mb-4 text-gray-300" /><p>لا يمكن معاينة هذا الملف</p></div>;
  };

  const hasAnyActive = requiresSignature || requiresStamp || requiresSignatureAndStamp || requiresText || requiresSigStampText || requiresSigText;

  return (
    <>
      {(hasAnyActive || !readOnly) && (
        <div className="px-3 py-2 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center gap-3" dir="rtl">
          {!readOnly && !isSigned && !isStamped && !isSignedAndStamped && (
            <div className="flex items-center gap-2">
              <Switch
                checked={hasAnyActive}
                onCheckedChange={(checked) => {
                  if (checked) { setShowSettingsDialog(true); }
                  else {
                    onUpdate(index, {
                      requires_signature: false, required_signer_id: null, required_signer_name: null,
                      requires_stamp: false, required_stamper_id: null, required_stamper_name: null,
                      requires_signature_and_stamp: false, required_signer_and_stamper_id: null, required_signer_and_stamper_name: null,
                      requires_text: false, required_text_signer_id: null, required_text_signer_name: null,
                      requires_signature_stamp_and_text: false, required_sig_stamp_text_user_id: null, required_sig_stamp_text_user_name: null,
                      text_content: "", text_preset_by_creator: false,
                      text_font_family: "Arial", text_font_size: 16, text_bold: false, text_italic: false, text_underline: false, text_color: "#111111",
                      signature_zones: [],
                    });
                  }
                }}
                className="data-[state=checked]:bg-teal-500"
              />
              <Label className="text-xs text-gray-600 cursor-pointer whitespace-nowrap">يتطلب توقيع / ختم / نص</Label>
              {hasAnyActive && (
                <button onClick={() => setShowSettingsDialog(true)}
                  className="text-[10px] text-teal-600 hover:text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded px-2 py-0.5 transition-colors flex items-center gap-1">
                  <PenLine className="w-3 h-3" /> تعديل الإعدادات
                </button>
              )}
            </div>
          )}

          {requiresSignature && !isSigned && isCurrentUserTheSigner && (
            <Button size="sm" className="h-7 text-xs bg-teal-600 hover:bg-teal-700 text-white" onClick={() => setShowSignDialog(true)}>
              <PenLine className="w-3 h-3 ml-1" />وقّع الآن
            </Button>
          )}
          {requiresSignature && !isSigned && !isCurrentUserTheSigner && (
            <Badge className="bg-blue-100 text-blue-700 border border-blue-300 flex items-center gap-1 text-xs px-2 py-0.5"><Clock className="w-3 h-3" />بانتظار التوقيع</Badge>
          )}

          {requiresStamp && !isStamped && isCurrentUserTheStamper && (
            <Button size="sm" className="h-7 text-xs bg-purple-600 hover:bg-purple-700 text-white" onClick={() => setShowStampDialog(true)}>
              <Stamp className="w-3 h-3 ml-1" />اختم الآن
            </Button>
          )}
          {requiresStamp && !isStamped && !isCurrentUserTheStamper && (
            <Badge className="bg-indigo-100 text-indigo-700 border border-indigo-300 flex items-center gap-1 text-xs px-2 py-0.5"><Clock className="w-3 h-3" />بانتظار الختم</Badge>
          )}

          {requiresSignatureAndStamp && !isSignedAndStamped && isCurrentUserTheSignerAndStamper && (
            <Button size="sm" className="h-7 text-xs bg-blue-600 hover:bg-blue-700 text-white" onClick={() => setShowSignAndStampDialog(true)}>
              <PenSquare className="w-3 h-3 ml-1" />وقّع واختم الآن
            </Button>
          )}
          {requiresSignatureAndStamp && !isSignedAndStamped && !isCurrentUserTheSignerAndStamper && (
            <Badge className="bg-gray-100 text-gray-700 border border-gray-300 flex items-center gap-1 text-xs px-2 py-0.5"><Clock className="w-3 h-3" />بانتظار التوقيع والختم</Badge>
          )}

          {requiresText && !isTextOnlyDone && !isSigned && !isStamped && !isSignedAndStamped && (
            isCurrentUserTheTextSigner ? (
              <Button size="sm" className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white" onClick={() => setShowTextOnlyDialog(true)}>
                <TypeIcon className="w-3 h-3 ml-1" />أضف النص
              </Button>
            ) : (
              <Badge className="bg-amber-100 text-amber-700 border border-amber-300 flex items-center gap-1 text-xs px-2 py-0.5"><Clock className="w-3 h-3" />بانتظار إضافة النص</Badge>
            )
          )}
          {requiresText && isTextOnlyDone && (
            <Badge className="bg-green-100 text-green-700 border border-green-300 flex items-center gap-1 text-xs px-2 py-0.5"><CheckCircle2 className="w-3 h-3" />تمت إضافة النص</Badge>
          )}

          {requiresSigStampText && !isSignedStampedText && (
            isCurrentUserTheSigStampTextUser ? (
              <Button size="sm" className="h-7 text-xs bg-rose-600 hover:bg-rose-700 text-white" onClick={() => setShowSignStampTextDialog(true)}>
                <FileSignature className="w-3 h-3 ml-1" />وقّع واختم وأضف نص
              </Button>
            ) : (
              <Badge className="bg-gray-100 text-gray-700 border border-gray-300 flex items-center gap-1 text-xs px-2 py-0.5"><Clock className="w-3 h-3" />بانتظار التوقيع والختم والنص</Badge>
            )
          )}
          {requiresSigStampText && isSignedStampedText && (
            <Badge className="bg-green-100 text-green-700 border border-green-300 flex items-center gap-1 text-xs px-2 py-0.5"><CheckCircle2 className="w-3 h-3" />تم التوقيع والختم والنص</Badge>
          )}

          {requiresSigText && !isSignedText && (
            isCurrentUserTheSigTextUser ? (
              <Button size="sm" className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white" onClick={() => setShowSignTextDialog(true)}>
                <FileSignature className="w-3 h-3 ml-1" />وقّع وأضف نص
              </Button>
            ) : (
              <Badge className="bg-gray-100 text-gray-700 border border-gray-300 flex items-center gap-1 text-xs px-2 py-0.5"><Clock className="w-3 h-3" />بانتظار التوقيع والنص</Badge>
            )
          )}
          {requiresSigText && isSignedText && (
            <Badge className="bg-green-100 text-green-700 border border-green-300 flex items-center gap-1 text-xs px-2 py-0.5"><CheckCircle2 className="w-3 h-3" />تم التوقيع والنص</Badge>
          )}
        </div>
      )}

      {(isSigned || isStamped || isSignedAndStamped || isTextOnlyDone || isSignedStampedText || isSignedText) && (
        <>
          <button id={`sig-mgr-preview-original-${index}`} className="hidden" onClick={() => openPreview("original")} />
          {isSigned && <button id={`sig-mgr-preview-signed-${index}`} className="hidden" onClick={() => openPreview("signed")} />}
          {isStamped && <button id={`sig-mgr-preview-stamped-${index}`} className="hidden" onClick={() => openPreview("stamped")} />}
          {isSignedAndStamped && <button id={`sig-mgr-preview-signed_and_stamped-${index}`} className="hidden" onClick={() => openPreview("signed_and_stamped")} />}
          {isTextOnlyDone && <button id={`sig-mgr-preview-text_only-${index}`} className="hidden" onClick={() => openPreview("text_only")} />}
          {isSignedStampedText && <button id={`sig-mgr-preview-signed_stamped_text-${index}`} className="hidden" onClick={() => openPreview("signed_stamped_text")} />}
          {isSignedText && <button id={`sig-mgr-preview-signed_text-${index}`} className="hidden" onClick={() => openPreview("signed_text")} />}
        </>
      )}

      {showSettingsDialog && (
        <SignatureSettingsDialog
          key={`sig-settings-${index}-${JSON.stringify({ requires_signature: attachment.requires_signature, requires_stamp: attachment.requires_stamp, allow_multiple_signature_placements: attachment.allow_multiple_signature_placements, allow_multiple_stamp_placements: attachment.allow_multiple_stamp_placements })}`}
          open={showSettingsDialog} onClose={() => setShowSettingsDialog(false)}
          attachment={attachment} index={index}
          eligibleSigners={eligibleSigners} noAssigneesYet={noAssigneesYet}
          getSignedUrl={getSignedUrl}
          onSave={(settings) => onUpdate(index, settings)}
        />
      )}

      {showZonesPicker && (
        <SignatureZonesPicker
          open={showZonesPicker} onClose={() => setShowZonesPicker(false)}
          attachment={attachment} getSignedUrl={getSignedUrl}
          initialZones={attachment.signature_zones || []}
          onSave={(zones) => onUpdate(index, { signature_zones: zones })}
        />
      )}

      {showSignDialog && (
        <SignOrStampDialog open={showSignDialog} onClose={() => setShowSignDialog(false)}
          attachment={attachment} mode="sign"
          imageUrl={userSignature?.signature_image_url} allImages={userSignatures}
          currentUser={currentUser} getSignedUrl={getSignedUrl}
          taskCompanyIds={taskCompanyIds} allCompanies={allCompanies}
          allowedZones={attachment.signature_zones || []}
          allowMultiple={allowMultipleSig}
          taskNumber={taskNumber} taskId={taskId} attachmentIndex={index}
          requestedById={requestedById} requestedByName={requestedByName} requestedByEmail={requestedByEmail}
          onDone={(url) => onUpdate(index, { signed_file_url: url, signed_at: new Date().toISOString(), signed_by: currentUser?.email, signed_by_name: currentUser?.display_name || currentUser?.full_name || currentUser?.email })} />
      )}

      {showStampDialog && (
        <SignOrStampDialog open={showStampDialog} onClose={() => setShowStampDialog(false)}
          attachment={attachment} mode="stamp"
          imageUrl={userStamp?.stamp_image_url} allImages={userStamps}
          currentUser={currentUser} getSignedUrl={getSignedUrl}
          taskCompanyIds={taskCompanyIds} allCompanies={allCompanies}
          allowedZones={attachment.signature_zones || []}
          allowMultiple={allowMultipleStmp}
          taskNumber={taskNumber} taskId={taskId} attachmentIndex={index}
          requestedById={requestedById} requestedByName={requestedByName} requestedByEmail={requestedByEmail}
          onDone={(url) => onUpdate(index, { stamped_file_url: url, stamped_at: new Date().toISOString(), stamped_by: currentUser?.email, stamped_by_name: currentUser?.display_name || currentUser?.full_name || currentUser?.email })} />
      )}

      {showSignAndStampDialog && (
        <SignAndStampDialog open={showSignAndStampDialog} onClose={() => setShowSignAndStampDialog(false)}
          attachment={attachment}
          signatureImageUrl={userSignature?.signature_image_url} stampImageUrl={userStamp?.stamp_image_url}
          allSignatures={userSignatures} allStamps={userStamps}
          currentUser={currentUser} getSignedUrl={getSignedUrl}
          taskCompanyIds={taskCompanyIds} allCompanies={allCompanies}
          allowMultipleSig={allowMultipleSig} allowMultipleStmp={allowMultipleStmp}
          allowedZones={attachment.signature_zones || []}
          taskNumber={taskNumber} taskId={taskId} attachmentIndex={index}
          requestedById={requestedById} requestedByName={requestedByName} requestedByEmail={requestedByEmail}
          onDone={(url) => onUpdate(index, { signed_and_stamped_file_url: url, signed_and_stamped_at: new Date().toISOString(), signed_and_stamped_by: currentUser?.email, signed_and_stamped_by_name: currentUser?.display_name || currentUser?.full_name || currentUser?.email })} />
      )}

      {showTextOnlyDialog && (
        <TextOnlyDialog open={showTextOnlyDialog} onClose={() => setShowTextOnlyDialog(false)}
          attachment={attachment}
          currentUser={currentUser} getSignedUrl={getSignedUrl}
          allowMultiple={allowMultipleTxt}
          allowedZones={attachment.signature_zones || []}
          onDone={(url, finalText) => onUpdate(index, { text_only_file_url: url, text_only_at: new Date().toISOString(), text_only_by: currentUser?.email, text_only_by_name: currentUser?.display_name || currentUser?.full_name || currentUser?.email, text_content: finalText })} />
      )}

      {showSignStampTextDialog && (
        <SignStampTextDialog open={showSignStampTextDialog} onClose={() => setShowSignStampTextDialog(false)}
          attachment={attachment}
          signatureImageUrl={userSignature?.signature_image_url} stampImageUrl={userStamp?.stamp_image_url}
          allSignatures={userSignatures} allStamps={userStamps}
          currentUser={currentUser} getSignedUrl={getSignedUrl}
          taskCompanyIds={taskCompanyIds} allCompanies={allCompanies}
          allowMultipleSig={allowMultipleSig} allowMultipleStmp={allowMultipleStmp} allowMultipleTxt={allowMultipleTxt}
          allowCheckmarks={allowCheckmarkSymbols}
          allowedZones={attachment.signature_zones || []}
          textPreset={attachment.text_preset_by_creator === true} textContent={attachment.text_content || ""}
          taskNumber={taskNumber} taskId={taskId} attachmentIndex={index}
          requestedById={requestedById} requestedByName={requestedByName} requestedByEmail={requestedByEmail}
          onDone={(url) => onUpdate(index, { signed_stamped_text_file_url: url, signed_stamped_text_at: new Date().toISOString(), signed_stamped_text_by: currentUser?.email, signed_stamped_text_by_name: currentUser?.display_name || currentUser?.full_name || currentUser?.email })} />
      )}

      {showSignTextDialog && (
        <SignStampTextDialog open={showSignTextDialog} onClose={() => setShowSignTextDialog(false)}
          attachment={attachment}
          signatureImageUrl={userSignature?.signature_image_url} stampImageUrl={null}
          allSignatures={userSignatures} allStamps={[]}
          currentUser={currentUser} getSignedUrl={getSignedUrl}
          taskCompanyIds={taskCompanyIds} allCompanies={allCompanies}
          allowMultipleSig={allowMultipleSig} allowMultipleStmp={true} allowMultipleTxt={allowMultipleTxt}
          allowCheckmarks={allowCheckmarkSymbols}
          allowedZones={attachment.signature_zones || []}
          requireStamp={false}
          textPreset={attachment.text_preset_by_creator === true} textContent={attachment.text_content || ""}
          taskNumber={taskNumber} taskId={taskId} attachmentIndex={index}
          requestedById={requestedById} requestedByName={requestedByName} requestedByEmail={requestedByEmail}
          onDone={(url) => onUpdate(index, { signed_text_file_url: url, signed_text_at: new Date().toISOString(), signed_text_by: currentUser?.email, signed_text_by_name: currentUser?.display_name || currentUser?.full_name || currentUser?.email })} />
      )}

      <Dialog open={showPreview} onOpenChange={(o) => { if (!o) { setShowPreview(false); setPreviewUrl(null); } }}>
        <DialogContent className="max-w-4xl max-h-[90vh]" dir="rtl">
          <DialogHeader><DialogTitle>{attachment.name}</DialogTitle></DialogHeader>
          <Tabs value={previewTab} onValueChange={async (tab) => {
            setPreviewUrl(null); setPreviewTab(tab); setLoadingPreview(true);
            try { await openPreview(tab); } finally { setLoadingPreview(false); }
          }} dir="rtl">
            <TabsList className="mb-3">
              <TabsTrigger value="original" className="gap-1"><FileText className="w-4 h-4" />الأصلي</TabsTrigger>
              {isSigned && <TabsTrigger value="signed" className="gap-1 data-[state=active]:bg-green-600 data-[state=active]:text-white"><CheckCircle2 className="w-4 h-4" />الموقّع</TabsTrigger>}
              {isStamped && <TabsTrigger value="stamped" className="gap-1 data-[state=active]:bg-purple-600 data-[state=active]:text-white"><Stamp className="w-4 h-4" />المختوم</TabsTrigger>}
              {isSignedAndStamped && <TabsTrigger value="signed_and_stamped" className="gap-1 data-[state=active]:bg-blue-600 data-[state=active]:text-white"><PenSquare className="w-4 h-4" />موقّع ومختوم</TabsTrigger>}
              {isTextOnlyDone && <TabsTrigger value="text_only" className="gap-1 data-[state=active]:bg-amber-600 data-[state=active]:text-white"><TypeIcon className="w-4 h-4" />بالنص</TabsTrigger>}
              {isSignedStampedText && <TabsTrigger value="signed_stamped_text" className="gap-1 data-[state=active]:bg-rose-600 data-[state=active]:text-white"><FileSignature className="w-4 h-4" />موقّع ومختوم ونص</TabsTrigger>}
              {isSignedText && <TabsTrigger value="signed_text" className="gap-1 data-[state=active]:bg-indigo-600 data-[state=active]:text-white"><FileSignature className="w-4 h-4" />موقّع ونص</TabsTrigger>}
            </TabsList>
            <TabsContent value={previewTab}>
              <div className="flex items-center justify-center min-h-[450px] bg-gray-100 rounded-lg overflow-auto">
                {loadingPreview ? (
                  <div className="flex flex-col items-center gap-3 text-gray-500">
                    <div className="w-10 h-10 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
                    <span className="text-sm">جاري التحميل...</span>
                  </div>
                ) : renderPreviewContent()}
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
}