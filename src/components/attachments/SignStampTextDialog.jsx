import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { PenSquare, Stamp, Type as TypeIcon, Plus, Trash2, Move, ChevronLeft, ChevronRight, File, CheckCircle2, X, Shield, KeyRound, Send, RefreshCw, Maximize2 } from "lucide-react";
import { loadPdfJsLib, uploadTextImage } from "./textCanvas";
import TextFormatFloatingBar from "./TextFormatFloatingBar";
import { HandDrawnCheck, HandDrawnCross, uploadHandDrawnSymbol } from "@/components/signatures/HandDrawnSymbols";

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
            <Icon className="w-5 h-5 text-rose-600" />
            <div><h2 className="font-semibold text-gray-800 text-sm">{title}</h2>{subtitle && <p className="text-xs text-gray-500 truncate max-w-sm">{subtitle}</p>}</div>
          </div>
          <button onClick={() => { if (!busy) onClose(); }} disabled={busy} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-40"><X className="w-5 h-5 text-gray-500" /></button>
        </div>
        <div className="flex-1 flex flex-col overflow-hidden min-h-0">{children}</div>
        {footer && <div className="flex gap-2 px-4 py-3 shrink-0 border-t">{footer}</div>}
      </div>
    </>
  );
}

export default function SignStampTextDialog({
  open, onClose, attachment,
  signatureImageUrl, stampImageUrl,
  allSignatures = [], allStamps = [],
  currentUser, getSignedUrl,
  taskCompanyIds, allCompanies: allCompaniesProp,
  onDone,
  allowMultipleSig = true, allowMultipleStmp = true, allowMultipleTxt = true,
  allowCheckmarks = false,
  allowedZones = [],
  textPreset = false, textContent: textContentProp = "",
  requireStamp = true,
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
  const [otpDigits, setOtpDigits] = useState(["", "", "", ""]);
  const [otpCode, setOtpCode] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [working, setWorking] = useState(false);
  const [otpSentAt, setOtpSentAt] = useState(null);
  const [otpSentTo, setOtpSentTo] = useState("");
  const [selectedSigUrl, setSelectedSigUrl] = useState(signatureImageUrl);
  const [selectedStmpUrl, setSelectedStmpUrl] = useState(stampImageUrl);
  const [textContent, setTextContent] = useState(textContentProp);

  const canFormat = attachment.text_formatting_by_executor === true;
  const [textFontFamily, setTextFontFamily] = useState(attachment.text_font_family || "Arial");
  const [textFontSize, setTextFontSize] = useState(attachment.text_font_size || 16);
  const [textBold, setTextBold] = useState(attachment.text_bold === true);
  const [textItalic, setTextItalic] = useState(attachment.text_italic === true);
  const [textUnderline, setTextUnderline] = useState(attachment.text_underline === true);
  const [textColor, setTextColor] = useState(attachment.text_color || "#111111");
  const [symbolColor, setSymbolColor] = useState("#1d4ed8");

  const busy = verifyingOtp || working || sendingOtp;
  const hasSign = placements.some(p => p.type === "sign");
  const hasStamp = placements.some(p => p.type === "stamp");
  const hasText = placements.some(p => p.type === "text");

  useEffect(() => {
    if (!open) return;
    setStep("position"); setOtpSent(false); setOtpCode(""); setOtpDigits(["", "", "", ""]);
    setPlacements([]); setDocLoading(true);
    setPdfDoc(null); setPdfCurrentPage(1); setPdfTotalPages(1); setSelectedCompanyId("");
    setSelectedSigUrl(signatureImageUrl); setSelectedStmpUrl(stampImageUrl);
    setTextContent(textContentProp);
    setTextFontFamily(attachment.text_font_family || "Arial");
    setTextFontSize(attachment.text_font_size || 16);
    setTextBold(attachment.text_bold === true);
    setTextItalic(attachment.text_italic === true);
    setTextUnderline(attachment.text_underline === true);
    setTextColor(attachment.text_color || "#111111");
    (async () => {
      try {
        let companiesList = allCompaniesProp?.length ? allCompaniesProp : await base44.entities.Company.list();
        let userCompanyIds = [];
        try {
          const allUsersRes = await base44.functions.invoke("getAllUsers");
          const userData = (allUsersRes.data?.users || []).find(u => u.id === currentUser?.id);
          userCompanyIds = userData?.company_ids || [];
        } catch {}
        let filtered;
        if (taskCompanyIds.length > 0 && userCompanyIds.length > 0) {
          const intersection = taskCompanyIds.filter(id => userCompanyIds.includes(id));
          filtered = companiesList.filter(c => intersection.includes(c.id));
          if (filtered.length === 0) filtered = companiesList.filter(c => taskCompanyIds.includes(c.id));
        } else if (taskCompanyIds.length > 0) filtered = companiesList.filter(c => taskCompanyIds.includes(c.id));
        else if (userCompanyIds.length > 0) filtered = companiesList.filter(c => userCompanyIds.includes(c.id));
        else filtered = [];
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

  const getZoneUsage = (zoneId, type, cur) => cur.filter(p => p.zone?.id === zoneId && p.type === type).length;

  const addPlacement = (type, zoneOverride) => {
    const r = previewRef.current?.getBoundingClientRect();
    const dW = r?.width || 800, dH = r?.height || 600;
    // رموز صح ✅ وخطأ ❌ — تُوضع في أي مكان دون قيود المناطق
    if (type === "check" || type === "cross") {
      const existingOnPage = placements.filter(p => p.type === type && p.pageIndex === pdfCurrentPage - 1).length;
      setPlacements(prev => [...prev, {
        id: `p-${Date.now()}-${Math.random()}`, pageIndex: pdfCurrentPage - 1, type,
        imageUrl: null, color: symbolColor,
        pos: { x: 80 + existingOnPage * 20, y: 80 }, size: { w: 80, h: 80 }, iconSize: 14, zone: null, displayW: dW, displayH: dH,
      }]);
      return;
    }
    const defaultSz = type === "stamp" ? { w: 100, h: 100 } : type === "sign" ? { w: 180, h: 80 } : { w: 280, h: 90 };
    const zoneTypeFilter = type === "sign" ? "signature" : type === "stamp" ? "stamp" : "text";
    const eligibleZones = allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1 && z.type === zoneTypeFilter);
    const hasAnyZonesGlobal = allowedZones.some(z => z.type === zoneTypeFilter);
    if (hasAnyZonesGlobal && eligibleZones.length === 0) return;
    if (type === "stamp" && !requireStamp) return;
    if (type === "text" && !textContent.trim() && !textPreset && !canFormat) { toast({ title: "⚠️ اكتب النص أولاً", variant: "destructive" }); return; }
    const countType = (t) => placements.filter(p => p.type === t).length;
    if (eligibleZones.length === 0) {
      if (type === "sign" && !allowMultipleSig && countType("sign") > 0) return;
      if (type === "stamp" && !allowMultipleStmp && countType("stamp") > 0) return;
      if (type === "text" && !allowMultipleTxt && countType("text") > 0) return;
      const existingOnPage = placements.filter(p => p.type === type && p.pageIndex === pdfCurrentPage - 1).length;
      const textFields = type === "text" ? { textContent: textPreset ? textContentProp : (canFormat ? "" : textContent), textFontFamily, textFontSize, textBold, textItalic, textUnderline, textColor } : {};
      setPlacements(prev => [...prev, {
        id: `p-${Date.now()}-${Math.random()}`, pageIndex: pdfCurrentPage - 1, type,
        imageUrl: type === "stamp" ? selectedStmpUrl : type === "sign" ? selectedSigUrl : null,
        pos: { x: 50 + existingOnPage * 20, y: 50 }, size: { ...defaultSz }, zone: null, displayW: dW, displayH: dH, ...textFields,
      }]);
      return;
    }
    const availableZones = eligibleZones.filter(z => getZoneUsage(z.id, type, placements) < (z.maxUses || 1));
    if (availableZones.length === 0) return;
    const zone = zoneOverride || availableZones[0];
    const zX = zone.xPct * dW, zY = zone.yPct * dH, zW = zone.wPct * dW, zH = zone.hPct * dH;
    const sz = type === "text" ? { w: zW, h: zH } : { w: Math.min(defaultSz.w, zW * 0.9), h: Math.min(defaultSz.h, zH * 0.9) };
    const pos = type === "text" ? { x: zX, y: zY } : { x: zX + (zW - sz.w) / 2, y: zY + (zH - sz.h) / 2 };
    const textFields = type === "text" ? { textContent: textPreset ? textContentProp : (canFormat ? "" : textContent), textFontFamily, textFontSize, textBold, textItalic, textUnderline, textColor } : {};
    setPlacements(prev => [...prev, {
      id: `p-${Date.now()}-${Math.random()}`, pageIndex: pdfCurrentPage - 1, type,
      imageUrl: type === "stamp" ? selectedStmpUrl : type === "sign" ? selectedSigUrl : null,
      pos, size: sz, zone, displayW: dW, displayH: dH, ...textFields,
    }]);
  };

  const onMouseDown = (e, id) => { e.preventDefault(); e.stopPropagation(); const rect = e.currentTarget.getBoundingClientRect(); setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top }); setDraggingId(id); };
  const onTouchStart = (e, id) => { e.stopPropagation(); const t = e.touches[0]; const rect = e.currentTarget.getBoundingClientRect(); setDragOffset({ x: t.clientX - rect.left, y: t.clientY - rect.top }); setDraggingId(id); };
  useEffect(() => {
    if (!draggingId) return;
    const placement = placements.find(p => p.id === draggingId); if (!placement) return;
    const onMove = (e) => {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const r = previewRef.current?.getBoundingClientRect(); if (!r) return;
      let minX = 0, maxX = r.width - placement.size.w, minY = 0, maxY = r.height - placement.size.h;
      if (placement.zone) { const z = placement.zone; minX = z.xPct * r.width; minY = z.yPct * r.height; maxX = minX + z.wPct * r.width - placement.size.w; maxY = minY + z.hPct * r.height - placement.size.h; }
      const newX = Math.max(minX, Math.min(clientX - r.left - dragOffset.x, maxX));
      const newY = Math.max(minY, Math.min(clientY - r.top - dragOffset.y, maxY));
      setPlacements(prev => prev.map(p => p.id === draggingId ? { ...p, pos: { x: newX, y: newY }, displayW: r.width, displayH: r.height } : p));
    };
    const onUp = () => setDraggingId(null);
    window.addEventListener("mousemove", onMove); window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: false }); window.addEventListener("touchend", onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); window.removeEventListener("touchmove", onMove); window.removeEventListener("touchend", onUp); };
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
      const newW = Math.max(60, Math.min(startW + (cx - startX), 800));
      const newH = Math.max(30, Math.min(startH + (cy - startY), 600));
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
    if (p.type === "check" || p.type === "cross") {
      const ic = p.iconSize || 14;
      const cx = p.pos.x + p.size.w / 2 - ic / 2;
      const cy = p.pos.y + p.size.h / 2 - ic / 2;
      return { xPct: cx / dW, yPct: cy / dH, widthPct: ic / dW, heightPct: ic / dH, pageIndex: p.pageIndex };
    }
    return { xPct: p.pos.x / dW, yPct: p.pos.y / dH, widthPct: p.size.w / dW, heightPct: p.size.h / dH, pageIndex: p.pageIndex };
  };

  const handleSendOtp = async () => {
    if (availableCompanies.length > 1 && !selectedCompanyId) { toast({ title: "⚠️ يرجى اختيار الشركة أولاً", variant: "destructive" }); return; }
    setSendingOtp(true);
    try {
      const companyId = selectedCompanyId || (availableCompanies.length === 1 ? availableCompanies[0].id : null);
      const selectedCompany = availableCompanies.find(c => c.id === companyId);
      const res = await base44.functions.invoke("sendSignatureOTP", { userId: currentUser.id, method: otpMethod, companyId, companyName: selectedCompany?.company_name || null });
      if (res?.data?.success) { setOtpSentAt(new Date().toISOString()); setOtpSentTo(res?.data?.sentTo || ""); setOtpSent(true); toast({ title: "✓ تم إرسال رمز التحقق" }); }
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
      const companyId = selectedCompanyId || (availableCompanies.length === 1 ? availableCompanies[0].id : null);
      const selectedCompany = availableCompanies.find(c => c.id === companyId);
      // طبقة النص أولاً ثم التوقيع/الختم فوقها
      const ordered = [...placements.filter(p => p.type === "text"), ...placements.filter(p => p.type !== "text")];
      for (const p of ordered) {
        let imageUrl = p.imageUrl;
        if (p.type === "text") {
          imageUrl = await uploadTextImage({ text: p.textContent, fontFamily: p.textFontFamily, fontSize: p.textFontSize, bold: p.textBold, italic: p.textItalic, underline: p.textUnderline, color: p.textColor, sigSize: p.size, topOffset: 0, centerVertically: true });
        } else if (p.type === "check" || p.type === "cross") {
          imageUrl = await uploadHandDrawnSymbol(p.type, p.iconSize || Math.min(p.size.w, p.size.h), p.color || symbolColor);
        }
        const timeoutP = new Promise((_, reject) => setTimeout(() => reject(new Error("انتهت مدة الانتظار — الملف كبير جداً")), 60000));
        const response = await Promise.race([
          base44.functions.invoke("signDocument", {
            originalFileUrl: currentUrl, originalFileName: attachment.name,
            signatureImageUrl: imageUrl, signaturePosition: buildPos(p),
            notes: `${p.type === "stamp" ? "ختم" : p.type === "sign" ? "توقيع" : p.type === "check" ? "رمز صح" : p.type === "cross" ? "رمز خطأ" : "نص"} على: ${attachment.name}`,
            sourceType: "internal",
            otpMethod, otpSentAt, otpCode: code, otpSentTo: otpSentTo || null,
            companyId: companyId || null, companyName: selectedCompany?.company_name || null,
            taskNumber, taskId, attachmentIndex,
            requestedById, requestedByName, requestedByEmail,
          }), timeoutP,
        ]);
        if (response?.data?.error) throw new Error(response.data.error);
        const newUrl = response?.data?.signedFileUrl || response?.data?.signed_file_url;
        if (!newUrl || newUrl === currentUrl) throw new Error("فشل تطبيق العنصر على المستند");
        currentUrl = newUrl;
      }
      onDone(currentUrl);
      toast({ title: requireStamp ? `✓ تم التوقيع والختم والنص (${placements.length} موضع) بنجاح` : `✓ تم التوقيع والنص (${placements.length} موضع) بنجاح` });
      onClose();
    } catch (error) { toast({ title: "❌ خطأ", description: error.message, variant: "destructive" }); }
    finally { setVerifyingOtp(false); setWorking(false); }
  };

  const canAdd = (type) => {
    if (type === "stamp" && !requireStamp) return false;
    const zoneType = type === "sign" ? "signature" : type === "stamp" ? "stamp" : "text";
    const hasAny = allowedZones.some(z => z.type === zoneType);
    if (hasAny) return allowedZones.filter(z => z.pageIndex === pdfCurrentPage - 1 && z.type === zoneType).some(z => getZoneUsage(z.id, type, placements) < (z.maxUses || 1));
    const count = placements.filter(p => p.type === type).length;
    const allow = type === "sign" ? allowMultipleSig : type === "stamp" ? allowMultipleStmp : allowMultipleTxt;
    return allow || count === 0;
  };

  const placementColor = (type) => type === "stamp" ? "purple" : type === "sign" ? "teal" : (type === "check" ? "green" : type === "cross" ? "red" : "amber");
  const colorClasses = {
    purple: { border: "border-purple-400 hover:border-purple-600", tag: "text-purple-600", btn: "bg-purple-500" },
    teal: { border: "border-teal-400 hover:border-teal-600", tag: "text-teal-600", btn: "bg-teal-500" },
    amber: { border: "border-amber-400 hover:border-amber-600", tag: "text-amber-600", btn: "bg-amber-500" },
    green: { border: "border-green-400 hover:border-green-600", tag: "text-green-600", btn: "bg-green-500" },
    red: { border: "border-red-400 hover:border-red-600", tag: "text-red-600", btn: "bg-red-500" },
  };
  const labelOf = (type) => type === "stamp" ? "ختم" : type === "sign" ? "توقيع" : type === "check" ? "صح" : type === "cross" ? "خطأ" : "نص";

  return (
    <SlidePanel open={open} onClose={onClose} busy={busy}
      title={requireStamp ? "توقيع وختم ونص معاً" : "توقيع ونص معاً"} subtitle={attachment?.name} icon={PenSquare}
      footer={
        <>
          {step === "position" && signatureImageUrl && (requireStamp ? stampImageUrl : true) && placements.length > 0 && hasSign && hasText && (requireStamp ? hasStamp : true) && (
            <Button className="flex-1 bg-rose-600 hover:bg-rose-700 text-white" onClick={() => setStep("otp")} disabled={docLoading}>
              <KeyRound className="w-4 h-4 ml-2" />متابعة للتحقق ({placements.length} موضع)
            </Button>
          )}
          {step === "position" && placements.length > 0 && (!hasSign || !hasText || (requireStamp && !hasStamp)) && (
            <div className="flex-1 bg-amber-50 border border-amber-200 rounded-lg p-2 text-center text-xs text-amber-700">
              ⚠️ يجب إضافة {!hasSign ? "توقيع" : ""}{(!hasSign && (!hasText || (requireStamp && !hasStamp))) ? " و" : ""}{requireStamp && !hasStamp ? "ختم" : ""}{requireStamp && !hasStamp && !hasText ? " و" : ""}{!hasText ? "نص" : ""} على الأقل
            </div>
          )}
          {step === "otp" && <Button variant="outline" onClick={() => { setStep("position"); setOtpSent(false); setOtpCode(""); setOtpDigits(["", "", "", ""]); }} disabled={busy}>السابق</Button>}
          <Button variant="outline" onClick={onClose} disabled={busy}>إلغاء</Button>
        </>
      }
    >
      {(!signatureImageUrl || (requireStamp && !stampImageUrl)) ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-center gap-3 mx-4 mt-4">
          <Shield className="w-5 h-5 text-amber-600 shrink-0" />
          <p className="text-amber-800 text-sm">{!signatureImageUrl && "لا يوجد توقيع محفوظ. "}{requireStamp && !stampImageUrl && "لا يوجد ختم محفوظ. "}يرجى التواصل مع مدير النظام.</p>
        </div>
      ) : step === "position" ? (
        <div className="flex gap-4 flex-1 overflow-hidden min-h-0 px-4 py-3">
          <div className="w-56 shrink-0 space-y-3 overflow-y-auto">
            <div className="bg-teal-50 rounded-lg p-3 border border-teal-200">
              <p className="text-xs font-medium text-teal-700 mb-2">توقيعي</p>
              {allSignatures.length > 1 ? (
                <div className="space-y-1 mb-2">{allSignatures.map((sig, i) => (
                  <button key={sig.id || i} onClick={() => setSelectedSigUrl(sig.signature_image_url)} className={`w-full rounded border-2 p-1.5 flex flex-col items-center gap-1 transition-all ${selectedSigUrl === sig.signature_image_url ? "border-teal-500 bg-white" : "border-gray-200 bg-white hover:border-teal-300"}`} style={{ minHeight: 44 }}>
                    <img src={sig.signature_image_url} alt="توقيع" className="max-h-10 object-contain" />
                    {sig.label && <span className="text-[10px] font-medium text-teal-700 truncate w-full text-center">{sig.label}</span>}
                  </button>))}</div>
              ) : <div className="bg-white rounded border p-2 flex items-center justify-center mb-2" style={{ minHeight: 50 }}><img src={selectedSigUrl} alt="توقيع" className="max-h-12 object-contain" /></div>}
              <Button className="w-full bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50" size="sm" onClick={() => addPlacement("sign", null)} disabled={docLoading || !canAdd("sign")}><Plus className="w-3 h-3 ml-1" />{!canAdd("sign") ? "🔒 ممتلئة" : `إضافة توقيع${isPdf ? ` ص${pdfCurrentPage}` : ""}`}</Button>
            </div>
            {requireStamp && (
            <div className="bg-purple-50 rounded-lg p-3 border border-purple-200">
              <p className="text-xs font-medium text-purple-700 mb-2">ختمي</p>
              {allStamps.length > 1 ? (
                <div className="space-y-1 mb-2">{allStamps.map((stmp, i) => (
                  <button key={stmp.id || i} onClick={() => setSelectedStmpUrl(stmp.stamp_image_url)} className={`w-full rounded border-2 p-1.5 flex flex-col items-center gap-1 transition-all ${selectedStmpUrl === stmp.stamp_image_url ? "border-purple-500 bg-white" : "border-gray-200 bg-white hover:border-purple-300"}`} style={{ minHeight: 44 }}>
                    <img src={stmp.stamp_image_url} alt="ختم" className="max-h-10 object-contain" />
                    {stmp.label && <span className="text-[10px] font-medium text-purple-700 truncate w-full text-center">{stmp.label}</span>}
                  </button>))}</div>
              ) : <div className="bg-white rounded border p-2 flex items-center justify-center mb-2" style={{ minHeight: 50 }}><img src={selectedStmpUrl} alt="ختم" className="max-h-12 object-contain" /></div>}
              <Button className="w-full bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50" size="sm" onClick={() => addPlacement("stamp", null)} disabled={docLoading || !canAdd("stamp")}><Plus className="w-3 h-3 ml-1" />{!canAdd("stamp") ? "🔒 ممتلئة" : `إضافة ختم${isPdf ? ` ص${pdfCurrentPage}` : ""}`}</Button>
            </div>
            )}
            <div className="bg-amber-50 rounded-lg p-3 border border-amber-200">
              <p className="text-xs font-medium text-amber-700 mb-2">النص</p>
              {textPreset ? (
                <div className="bg-white rounded border p-2 text-xs text-gray-800 whitespace-pre-wrap mb-2" dir="rtl" style={{ fontFamily: textFontFamily, fontSize: Math.min(textFontSize, 13), fontWeight: textBold ? "bold" : "normal", fontStyle: textItalic ? "italic" : "normal", textDecoration: textUnderline ? "underline" : "none", color: textColor }}>{textContent || "(نص محدد مسبقاً)"}</div>
              ) : canFormat ? (
                <div className="bg-white rounded border border-dashed border-amber-300 p-2 text-[11px] text-amber-600 text-center leading-relaxed mb-2" dir="rtl">✏️ اكتب النص مباشرة داخل المربع على المستند.</div>
              ) : (
                <Textarea value={textContent} onChange={e => setTextContent(e.target.value)} dir="rtl" rows={3} placeholder="اكتب النص..." className="text-sm mb-2" />
              )}
              <Button className="w-full bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50" size="sm" onClick={() => addPlacement("text", null)} disabled={docLoading || !canAdd("text") || (!textPreset && !canFormat && !textContent.trim())}><TypeIcon className="w-3 h-3 ml-1" />{!canAdd("text") ? "🔒 ممتلئة" : `إضافة نص${isPdf ? ` ص${pdfCurrentPage}` : ""}`}</Button>
            </div>
            {allowCheckmarks && (
              <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                <p className="text-xs font-medium text-gray-700 mb-2">رموز صح وخطأ</p>
                <p className="text-[11px] text-gray-500 mb-2 leading-relaxed">اسحب الرمز فوق مربعات الاختيار في المستند لتحديد قبول أو رفض.</p>
                <div className="grid grid-cols-2 gap-2">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button className="w-full bg-green-600 hover:bg-green-700 text-white" size="sm" disabled={docLoading}><HandDrawnCheck color={symbolColor} className="w-2.5 h-2.5 ml-1 inline" />صح{isPdf ? ` ص${pdfCurrentPage}` : ""}</Button>
                    </PopoverTrigger>
                    <PopoverContent side="bottom" align="start" className="w-auto p-2">
                      <div className="flex items-center gap-1.5">
                        {['#1d4ed8', '#000000', '#15803d', '#b91c1c'].map(c => (
                          <button key={c} onClick={() => { setSymbolColor(c); addPlacement("check", null); }} type="button" disabled={docLoading}
                            className={`w-6 h-6 rounded-full border-2 transition-all ${symbolColor === c ? 'border-gray-800 scale-110' : 'border-gray-300 hover:border-gray-500'}`}
                            style={{ backgroundColor: c }} title={c} />
                        ))}
                        <input type="color" value={symbolColor} onChange={e => setSymbolColor(e.target.value)}
                          className="w-7 h-7 cursor-pointer border-0 p-0 rounded bg-transparent" title="لون مخصص" />
                      </div>
                    </PopoverContent>
                  </Popover>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button className="w-full bg-red-600 hover:bg-red-700 text-white" size="sm" disabled={docLoading}><HandDrawnCross color={symbolColor} className="w-2.5 h-2.5 ml-1 inline" />خطأ{isPdf ? ` ص${pdfCurrentPage}` : ""}</Button>
                    </PopoverTrigger>
                    <PopoverContent side="bottom" align="start" className="w-auto p-2">
                      <div className="flex items-center gap-1.5">
                        {['#1d4ed8', '#000000', '#15803d', '#b91c1c'].map(c => (
                          <button key={c} onClick={() => { setSymbolColor(c); addPlacement("cross", null); }} type="button" disabled={docLoading}
                            className={`w-6 h-6 rounded-full border-2 transition-all ${symbolColor === c ? 'border-gray-800 scale-110' : 'border-gray-300 hover:border-gray-500'}`}
                            style={{ backgroundColor: c }} title={c} />
                        ))}
                        <input type="color" value={symbolColor} onChange={e => setSymbolColor(e.target.value)}
                          className="w-7 h-7 cursor-pointer border-0 p-0 rounded bg-transparent" title="لون مخصص" />
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            )}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3"><p className="text-xs text-blue-700 flex items-start gap-1"><Move className="w-3 h-3 mt-0.5 shrink-0" />اضغط "إضافة" لكل عنصر ثم اسحبه للمكان المناسب. النص يُحرق أولاً ثم التوقيع والختم فوقه.</p></div>
            {placements.length > 0 && (
              <div className="bg-gray-50 rounded-lg p-2 border space-y-1">
                <p className="text-xs font-semibold text-gray-700 mb-1">المضافة ({placements.length})</p>
                {(() => { let s = 0, st = 0, tx = 0, ck = 0, cr = 0; return placements.map((p) => { const num = p.type === "stamp" ? ++st : p.type === "sign" ? ++s : p.type === "check" ? ++ck : p.type === "cross" ? ++cr : ++tx; const bgClass = p.type === "stamp" ? "bg-purple-50 border-purple-200" : p.type === "sign" ? "bg-teal-50 border-teal-200" : p.type === "check" ? "bg-green-50 border-green-200" : p.type === "cross" ? "bg-red-50 border-red-200" : "bg-amber-50 border-amber-200"; return (
                  <div key={p.id} className={`flex items-center justify-between text-xs rounded border px-2 py-1 ${bgClass}`}>
                    <span className="text-gray-600">{labelOf(p.type)} {num} — ص{p.pageIndex + 1}</span>
                    <button onClick={() => removePlacement(p.id)} className="text-red-400 hover:text-red-600 p-0.5"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>); }); })()}
              </div>
            )}
          </div>
          <div className="flex-1 flex flex-col overflow-hidden bg-gray-100 rounded-lg">
            {isPdf && pdfTotalPages > 1 && (
              <div className="flex items-center justify-between bg-white border-b px-3 py-1.5 shrink-0" dir="rtl">
                <button onClick={() => setPdfCurrentPage(p => Math.max(1, p - 1))} disabled={pdfCurrentPage <= 1} className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 flex items-center gap-1 text-sm"><ChevronRight className="w-4 h-4" /> السابق</button>
                <span className="text-xs font-medium text-gray-700">صفحة {pdfCurrentPage} من {pdfTotalPages}</span>
                <button onClick={() => setPdfCurrentPage(p => Math.min(pdfTotalPages, p + 1))} disabled={pdfCurrentPage >= pdfTotalPages} className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 flex items-center gap-1 text-sm">التالي <ChevronLeft className="w-4 h-4" /></button>
              </div>
            )}
            <div className="flex-1 overflow-auto" style={{ direction: "ltr" }}>
              {docLoading ? <div className="flex items-center justify-center h-64 text-gray-400">جاري تحميل المستند...</div>
              : docPreviewUrl ? (
                <div ref={previewRef} className="relative inline-block" style={{ minWidth: "100%", direction: "ltr" }}>
                  {isPdf && <canvas ref={pdfCanvasRef} style={{ display: "block", maxWidth: "100%", direction: "ltr" }} />}
                  {isImage && <img src={docPreviewUrl} alt={attachment?.name} style={{ display: "block", width: "100%" }} />}
                  {!isPdf && !isImage && <div className="flex items-center justify-center h-64 text-gray-500"><div><File className="w-16 h-16 mx-auto mb-3 text-gray-300" /><p>لا يمكن معاينة هذا النوع</p></div></div>}
                  {currentPagePlacements.map((p, i) => {
                    const cc = colorClasses[placementColor(p.type)];
                    const num = placements.slice(0, placements.indexOf(p)).filter(x => x.type === p.type).length + 1;
                    const isTextEditable = p.type === "text" && canFormat;
                    return (
                      <div key={p.id} onMouseDown={isTextEditable ? undefined : (e) => onMouseDown(e, p.id)} onTouchStart={isTextEditable ? undefined : (e) => onTouchStart(e, p.id)}
                        style={{ position: "absolute", left: p.pos.x, top: p.pos.y, width: p.size.w, height: p.size.h, cursor: isTextEditable ? "default" : (draggingId === p.id ? "grabbing" : "grab"), userSelect: isTextEditable ? "text" : "none", touchAction: "none", zIndex: 50 }}
                        className={`border-2 border-dashed ${isTextEditable ? "border-blue-400 hover:border-blue-600" : cc.border} rounded ${isTextEditable ? "" : "bg-white/70 flex items-center justify-center"} shadow-lg group`}>
                        {isTextEditable ? (
                          <div className="w-full h-full relative" style={{ background: "rgba(255,255,255,0.6)" }} dir="rtl">
                            <div onMouseDown={(e) => onMouseDown(e, p.id)} onTouchStart={(e) => onTouchStart(e, p.id)}
                              className="absolute -top-[3.25rem] -right-1 px-1.5 h-6 flex items-center justify-center gap-1 cursor-grab bg-blue-500 text-white rounded-full shadow z-[53]"
                              title="اسحب البوكس">
                              <Move className="w-3 h-3" />
                              <span className="text-[10px] font-medium">اسحب</span>
                            </div>
                            <textarea
                              value={p.textContent || ""}
                              onChange={e => setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, textContent: e.target.value } : pl))}
                              onMouseDown={e => e.stopPropagation()}
                              onTouchStart={e => e.stopPropagation()}
                              dir="rtl"
                              readOnly={textPreset}
                              placeholder={textPreset ? "" : "اكتب النص هنا..."}
                              className="w-full h-full resize-none bg-transparent outline-none text-center p-1 leading-snug flex items-center justify-center"
                              style={{ fontFamily: p.textFontFamily, fontSize: p.textFontSize, fontWeight: p.textBold ? "bold" : "normal", fontStyle: p.textItalic ? "italic" : "normal", textDecoration: p.textUnderline ? "underline" : "none", color: p.textColor, lineHeight: 1.2 }}
                            />
                            <div onMouseDown={(e) => startResize(e, p.id)} onTouchStart={(e) => startResize(e, p.id)}
                              className="absolute -bottom-1.5 -right-1.5 w-5 h-5 bg-blue-600 text-white rounded-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow"
                              style={{ zIndex: 52, cursor: "nwse-resize" }} title="تغيير الحجم">
                              <Maximize2 className="w-3 h-3" />
                            </div>
                          </div>
                        ) : p.type === "text" ? (
                          <div className="text-center px-1" dir="rtl" style={{ fontFamily: p.textFontFamily, fontSize: p.textFontSize, fontWeight: p.textBold ? "bold" : "normal", fontStyle: p.textItalic ? "italic" : "normal", textDecoration: p.textUnderline ? "underline" : "none", color: p.textColor, lineHeight: 1.2 }}>{(p.textContent || "النص").slice(0, 60)}</div>
                        ) : (p.type === "check" || p.type === "cross") ? (
                          <div className="w-full h-full flex items-center justify-center p-1">
                            <div style={{ width: (p.iconSize || 14) + "px", height: (p.iconSize || 14) + "px" }} className="flex items-center justify-center">
                            {p.type === "check" ? <HandDrawnCheck color={p.color || symbolColor} className="w-full h-full" /> : <HandDrawnCross color={p.color || symbolColor} className="w-full h-full" />}
                            </div>
                          </div>
                        ) : (
                          <img src={p.imageUrl} alt={p.type} style={{ maxWidth: "80%", maxHeight: "80%", objectFit: "contain", pointerEvents: "none" }} draggable={false} />
                        )}
                        {p.type === "text" && canFormat && (
                          <TextFormatFloatingBar
                            fontFamily={p.textFontFamily} fontSize={p.textFontSize} bold={p.textBold} italic={p.textItalic} underline={p.textUnderline} color={p.textColor}
                            onFontFamily={v => setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, textFontFamily: v } : pl))}
                            onFontSize={v => setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, textFontSize: v } : pl))}
                            onBold={() => setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, textBold: !pl.textBold } : pl))}
                            onItalic={() => setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, textItalic: !pl.textItalic } : pl))}
                            onUnderline={() => setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, textUnderline: !pl.textUnderline } : pl))}
                            onColor={v => setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, textColor: v } : pl))}
                            accent="blue"
                          />
                        )}
                        <span className={`absolute -bottom-3 left-0 text-[9px] font-bold px-1 rounded bg-white ${cc.tag}`}>{labelOf(p.type)} {num}</span>
                        <button onClick={e => { e.stopPropagation(); removePlacement(p.id); }} onMouseDown={e => e.stopPropagation()} style={{ zIndex: 51, pointerEvents: "all" }} className="absolute -top-2 -left-2 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-3 h-3" /></button>
                        <div className="absolute -bottom-9 left-0 right-0 flex justify-center gap-1 opacity-100 transition-opacity" onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}>
                          <button onClick={e => { e.stopPropagation(); const isChk = p.type === "check" || p.type === "cross"; setPlacements(prev => prev.map(pl => pl.id === p.id ? (isChk ? { ...pl, iconSize: Math.min((pl.iconSize || 14) + 3, 80) } : { ...pl, size: { w: Math.min(pl.size.w + 20, 500), h: Math.min(pl.size.h + (p.type === "text" ? 15 : 9), 250) } }) : pl)); }} className={`w-8 h-8 rounded text-white text-base font-bold flex items-center justify-center shadow ${isTextEditable ? "bg-blue-500" : cc.btn}`} style={{ pointerEvents: "all", zIndex: 52 }}>+</button>
                          <button onClick={e => { e.stopPropagation(); const isChk = p.type === "check" || p.type === "cross"; setPlacements(prev => prev.map(pl => pl.id === p.id ? (isChk ? { ...pl, iconSize: Math.max((pl.iconSize || 14) - 3, 8) } : { ...pl, size: { w: Math.max(pl.size.w - 20, 60), h: Math.max(pl.size.h - (p.type === "text" ? 15 : 9), 30) } }) : pl)); }} className={`w-8 h-8 rounded text-white text-base font-bold flex items-center justify-center shadow ${isTextEditable ? "bg-blue-500" : cc.btn}`} style={{ pointerEvents: "all", zIndex: 52 }}>−</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : <div className="flex items-center justify-center h-64 text-gray-400">تعذّر تحميل المستند</div>}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5 py-6 px-4">
          <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center"><KeyRound className="w-8 h-8 text-rose-600" /></div>
          <div className="text-center"><h3 className="font-semibold text-gray-800 text-lg mb-1">التحقق من الهوية</h3><p className="text-sm text-gray-500">سيتم تطبيق {placements.length} موضع ({placements.filter(p => p.type === "sign").length} توقيع{requireStamp ? ` + ${placements.filter(p => p.type === "stamp").length} ختم` : ""} + {placements.filter(p => p.type === "text").length} نص{placements.filter(p => p.type === "check" || p.type === "cross").length > 0 ? ` + ${placements.filter(p => p.type === "check" || p.type === "cross").length} رمز` : ""})</p></div>
          {!otpSent ? (
            <div className="w-full max-w-sm space-y-3">
              {availableCompanies.length === 0 ? <div className="bg-red-50 border border-red-300 rounded-lg p-4 text-center"><p className="text-red-700 text-sm">⛔ المستخدم غير مرتبط بأي شركة</p></div> : (
                <>
                  {availableCompanies.length > 1 && <select value={selectedCompanyId} onChange={e => setSelectedCompanyId(e.target.value)} className="w-full border rounded-lg p-2 text-sm bg-white" dir="rtl"><option value="">-- اختر الشركة --</option>{availableCompanies.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}</select>}
                  {availableCompanies.length === 1 && <div className="bg-rose-50 border border-rose-200 rounded-lg p-2 text-center"><p className="text-xs text-rose-700">سيتم الإرسال باسم: <strong>{availableCompanies[0].company_name}</strong></p></div>}
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => setOtpMethod("sms")} className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${otpMethod === "sms" ? "border-rose-500 bg-rose-50 text-rose-700" : "border-gray-200 text-gray-600"}`}>📱 رسالة نصية</button>
                    <button onClick={() => setOtpMethod("email")} className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${otpMethod === "email" ? "border-rose-500 bg-rose-50 text-rose-700" : "border-gray-200 text-gray-600"}`}>✉️ بريد إلكتروني</button>
                  </div>
                  <Button className="w-full bg-rose-600 hover:bg-rose-700 text-white" onClick={handleSendOtp} disabled={sendingOtp || (availableCompanies.length > 1 && !selectedCompanyId)}><Send className="w-4 h-4 ml-2" />{sendingOtp ? "جاري الإرسال..." : "إرسال رمز التحقق"}</Button>
                </>
              )}
            </div>
          ) : (
            <div className="w-full max-w-sm space-y-4">
              <div className="flex items-center gap-3 bg-rose-50 border border-rose-200 rounded-xl p-3"><div className="w-8 h-8 bg-rose-100 rounded-full flex items-center justify-center shrink-0">{otpMethod === "sms" ? "📱" : "✉️"}</div><p className="text-sm text-rose-800 font-medium">تم إرسال الرمز</p></div>
              <div className="text-center space-y-3">
                <p className="text-sm font-medium text-gray-600">أدخل رمز التحقق المكون من 4 أرقام</p>
                <div className="flex gap-3 justify-center" dir="ltr">
                  {[0, 1, 2, 3].map(i => (
                    <input key={i} id={`sst-${i}`} type="text" inputMode="numeric" maxLength={1} value={otpDigits[i]} autoFocus={i === 0}
                      onChange={e => { const val = e.target.value.replace(/\D/g, ""); if (!val) { const nd = [...otpDigits]; nd[i] = ""; setOtpDigits(nd); setOtpCode(nd.join("")); return; } const nd = [...otpDigits]; nd[i] = val[val.length - 1]; setOtpDigits(nd); const newCode = nd.join(""); setOtpCode(newCode); if (i < 3) document.getElementById(`sst-${i + 1}`)?.focus(); else if (nd.every(d => d !== "")) setTimeout(() => handleVerifyAndApply(newCode), 150); }}
                      onKeyDown={e => { if (e.key === "Backspace" && !otpDigits[i] && i > 0) document.getElementById(`sst-${i - 1}`)?.focus(); }}
                      onPaste={e => { e.preventDefault(); const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4); const nd = ["", "", "", ""]; for (let j = 0; j < pasted.length; j++) nd[j] = pasted[j]; setOtpDigits(nd); const pastedCode = nd.join(""); setOtpCode(pastedCode); document.getElementById(`sst-${Math.min(pasted.length, 3)}`)?.focus(); if (pasted.length === 4) setTimeout(() => handleVerifyAndApply(pastedCode), 150); }}
                      className="w-14 h-14 text-center text-2xl font-bold border-2 rounded-xl outline-none border-gray-200 bg-gray-50 focus:border-rose-500 focus:bg-white" />
                  ))}
                </div>
              </div>
              <Button className="w-full h-11 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-medium" onClick={handleVerifyAndApply} disabled={verifyingOtp || working || !/^\d{4}$/.test(otpCode)}><CheckCircle2 className="w-4 h-4 ml-2" />{verifyingOtp || working ? "جاري التطبيق..." : `تأكيد (${placements.length} موضع)`}</Button>
              <button onClick={() => { setOtpSent(false); setOtpCode(""); setOtpDigits(["", "", "", ""]); }} className="w-full text-xs text-gray-400 flex items-center justify-center gap-1.5 hover:text-rose-600 py-1"><RefreshCw className="w-3 h-3" /> إعادة الإرسال أو تغيير الطريقة</button>
            </div>
          )}
        </div>
      )}
    </SlidePanel>
  );
}