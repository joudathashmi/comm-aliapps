import React, { useState, useEffect, useRef } from 'react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useToast } from '@/components/ui/use-toast';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Upload, PenTool, Move, Check, Download, Shield, FileText,
  RefreshCw, KeyRound, Send, CheckCircle2, ChevronLeft, ChevronRight, Plus, X, Type, Maximize2
} from 'lucide-react';
import { HandDrawnCheck, HandDrawnCross, renderHandDrawnToDataUrl } from './HandDrawnSymbols';

// تحرير نص على PDF: نرسم النص على canvas (يدعم العربية والـ RTL) ثم نحوّله إلى PNG
const renderTextToDataUrl = (p) => {
  const scale = 3;
  const w = Math.max(p.sigSize.w, 60);
  const h = Math.max(p.sigSize.h, 30);
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = p.color || '#000000';
  const fontSize = p.fontSize || 16;
  const fontFamily = p.fontFamily || 'Arial';
  const weight = p.bold ? 'bold' : 'normal';
  const italic = p.italic ? 'italic' : 'normal';
  ctx.font = `${italic} ${weight} ${fontSize}px ${fontFamily}, Arial, sans-serif`;
  ctx.textBaseline = 'top';
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  // رموز صح/خطأ مرسومة بخط اليد — نرسم المسارات مباشرة بدل النص
  if (p.isCheckmark) {
    const symbol = (p.text === '❌' || p.text === 'cross') ? 'cross' : 'check';
    return renderHandDrawnToDataUrl(symbol, p.iconSize || Math.min(p.sigSize.w, p.sigSize.h), p.color);
  }
  const text = p.text || '';
  const maxWidth = w - 10;
  const lineHeight = fontSize * 1.35;
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  let y = 4;
  for (const ln of lines) {
    ctx.fillText(ln, w - 5, y);
    if (p.underline) {
      const lw = ctx.measureText(ln).width;
      ctx.fillRect(w - 5 - lw, y + fontSize * 0.92, lw, Math.max(1, fontSize / 14));
    }
    y += lineHeight;
  }
  return canvas.toDataURL('image/png');
};

let pdfjsLib = null;
const loadPdfJs = () => new Promise((resolve) => {
  if (pdfjsLib) return resolve(pdfjsLib);
  const script = document.createElement('script');
  script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  script.onload = () => {
    pdfjsLib = window['pdfjs-dist/build/pdf'];
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    resolve(pdfjsLib);
  };
  document.head.appendChild(script);
});

export default function SignDocumentSlidePanel({ open, onOpenChange }) {
  const { toast } = useToast();
  const [user, setUser] = useState(null);
  const [mySignature, setMySignature] = useState(null);
  const [mySignatures, setMySignatures] = useState([]);
  const [selectedSignatureId, setSelectedSignatureId] = useState('');
  const [myStamps, setMyStamps] = useState([]);
  const [selectedStampId, setSelectedStampId] = useState('');
  const [activeTool, setActiveTool] = useState('sign');
  const [symbolColor, setSymbolColor] = useState('#1d4ed8');

  const [uploadedFile, setUploadedFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);
  const [isImage, setIsImage] = useState(false);
  const [isPdf, setIsPdf] = useState(false);

  const [pdfDoc, setPdfDoc] = useState(null);
  const [pdfPageWidth, setPdfPageWidth] = useState(0);
  const [pdfPageHeight, setPdfPageHeight] = useState(0);
  const [pdfCurrentPage, setPdfCurrentPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(1);
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);
  const previewRef = useRef(null);

  const [placements, setPlacements] = useState([]);
  const [draggingId, setDraggingId] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [toolSize] = useState({ w: 150, h: 70 });
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const dragSizeRef = useRef({ w: 80, h: 80 });

  const [notes, setNotes] = useState('');
  const [relatedRequestNumber, setRelatedRequestNumber] = useState('');
  const [signing, setSigning] = useState(false);
  const [signResult, setSignResult] = useState(null);
  const [showQR, setShowQR] = useState(false);

  const [allCompanies, setAllCompanies] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [companiesLoading, setCompaniesLoading] = useState(true);

  const [showOtpDialog, setShowOtpDialog] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '']);
  const [otpCode, setOtpCode] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpSentInfo, setOtpSentInfo] = useState(null);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [otpMethod, setOtpMethod] = useState('sms');
  const [otpSentAt, setOtpSentAt] = useState(null);
  const [otpSentTo, setOtpSentTo] = useState('');

  useEffect(() => {
    if (!open) return;
    const load = async () => {
      const me = await base44.auth.me();
      setUser(me);
      const sigsRaw = await base44.entities.UserSignature.filter({ user_id: me.id, is_active: true });
      const sigs = [...sigsRaw].sort((a, b) => {
        if (a.sort_order !== undefined && b.sort_order !== undefined) return a.sort_order - b.sort_order;
        return new Date(a.created_date) - new Date(b.created_date);
      });
      if (sigs.length > 0) { setMySignatures(sigs); setMySignature(sigs[0]); setSelectedSignatureId(sigs[0].id); }
      const stampsRaw = await base44.entities.UserStamp.filter({ user_id: me.id, is_active: true });
      const stamps = [...stampsRaw].sort((a, b) => {
        if (a.sort_order !== undefined && b.sort_order !== undefined) return a.sort_order - b.sort_order;
        return new Date(a.created_date) - new Date(b.created_date);
      });
      setMyStamps(stamps);
      if (stamps.length > 0) setSelectedStampId(stamps[0].id);
      if (sigs.length === 0 && stamps.length > 0) setActiveTool('stamp');
      try {
        const [companies, allUsersRes] = await Promise.all([
          base44.entities.Company.filter({ is_active: true }),
          base44.functions.invoke('getAllUsers').then(r => r.data?.users || [])
        ]);
        let filtered = companies;
        if (me.role !== 'admin') {
          const userData = allUsersRes.find(u => u.id === me.id);
          const userCompanyIds = userData?.company_ids || [];
          filtered = userCompanyIds.length === 0 ? [] : companies.filter(c => userCompanyIds.includes(c.id));
        }
        setAllCompanies(filtered);
      } catch (err) { console.error('Error loading companies:', err); }
      finally { setCompaniesLoading(false); }
    };
    load();
  }, [open]);

  const renderPdfPage = async (doc, pageNum) => {
    if (renderTaskRef.current) { renderTaskRef.current.cancel(); renderTaskRef.current = null; }
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = viewport.width * dpr;
    canvas.height = viewport.height * dpr;
    canvas.style.width = viewport.width + 'px';
    canvas.style.height = viewport.height + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const renderTask = page.render({ canvasContext: ctx, viewport });
    renderTaskRef.current = renderTask;
    try { await renderTask.promise; } catch (err) { if (err?.name === 'RenderingCancelledException') return; throw err; }
    renderTaskRef.current = null;
    setPdfPageWidth(viewport.width);
    setPdfPageHeight(viewport.height);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFilePreviewUrl(url);
    setUploadedFile(file);
    const img = file.type.startsWith('image/');
    const pdf = file.type === 'application/pdf';
    setIsImage(img); setIsPdf(pdf);
    setSignResult(null); setPdfDoc(null); setPdfPageWidth(0); setPdfPageHeight(0);
    setPlacements([]);
    if (pdf) {
      const pdfjs = await loadPdfJs();
      const arrayBuffer = await file.arrayBuffer();
      const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
      setPdfTotalPages(doc.numPages);
      setPdfCurrentPage(1);
      setPdfDoc(doc);
      await renderPdfPage(doc, 1);
    }
  };

  useEffect(() => {
    if (pdfDoc && canvasRef.current) renderPdfPage(pdfDoc, pdfCurrentPage);
  }, [pdfDoc, pdfCurrentPage]);

  const canUseSignTool = !!mySignature;
  const canUseStampTool = myStamps.length > 0;

  const addPlacementFor = (type) => {
    const image = type === 'stamp'
      ? (myStamps.find(s => s.id === selectedStampId) || myStamps[0])?.stamp_image_url
      : (mySignatures.find(s => s.id === selectedSignatureId) || mySignatures[0])?.signature_image_url || mySignature?.signature_image_url;
    if (!image) return;
    const id = `p-${Date.now()}-${Math.random()}`;
    const { w: canvasDisplayW, h: canvasDisplayH } = getDisplayDims();
    setPlacements(prev => [...prev, {
      id, pageIndex: pdfCurrentPage - 1, imageUrl: image, type,
      sigPos: { x: 50 + (prev.filter(p => p.pageIndex === pdfCurrentPage - 1).length * 20), y: 50 },
      sigSize: { w: toolSize.w, h: toolSize.h },
      canvasDisplayW, canvasDisplayH,
    }]);
  };

  const onMouseDown = (e, id) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const off = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const placement = placements.find(p => p.id === id);
    dragOffsetRef.current = off;
    dragSizeRef.current = placement?.sigSize || { w: 80, h: 80 };
    setDraggingId(id);
  };
  const onTouchStart = (e, id) => {
    e.preventDefault();
    const t = e.touches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    const off = { x: t.clientX - rect.left, y: t.clientY - rect.top };
    const placement = placements.find(p => p.id === id);
    dragOffsetRef.current = off;
    dragSizeRef.current = placement?.sigSize || { w: 80, h: 80 };
    setDraggingId(id);
  };
  const getContainerRect = () => {
    if (isPdf && canvasRef.current) return canvasRef.current.getBoundingClientRect();
    return previewRef.current?.getBoundingClientRect();
  };

  useEffect(() => {
    if (!draggingId) return;
    const onMove = (e) => {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const r = getContainerRect();
      if (!r) return;
      const cW = r.width;
      const cH = r.height;
      const sz = dragSizeRef.current;
      const off = dragOffsetRef.current;
      const newX = Math.max(0, Math.min(clientX - r.left - off.x, cW - sz.w));
      const newY = Math.max(0, Math.min(clientY - r.top - off.y, cH - sz.h));
      setPlacements(prev => prev.map(p => p.id === draggingId ? { ...p, sigPos: { x: newX, y: newY }, canvasDisplayW: cW, canvasDisplayH: cH } : p));
    };
    const onUp = () => setDraggingId(null);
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
  }, [draggingId]);

  const getDisplayDims = () => {
    const el = isPdf ? canvasRef.current : previewRef.current;
    if (!el) return { w: pdfPageWidth || 800, h: pdfPageHeight || 600 };
    const rect = el.getBoundingClientRect();
    return { w: rect.width || pdfPageWidth || 800, h: rect.height || pdfPageHeight || 600 };
  };
  const addTextPlacement = () => {
    const id = `t-${Date.now()}-${Math.random()}`;
    const { w: canvasDisplayW, h: canvasDisplayH } = getDisplayDims();
    setPlacements(prev => [...prev, {
      id, pageIndex: pdfCurrentPage - 1, type: 'text',
      text: 'نص جديد', fontSize: 18, color: '#111111',
      bold: false, italic: false, underline: false, fontFamily: 'Arial',
      sigPos: { x: 60 + (prev.filter(p => p.pageIndex === pdfCurrentPage - 1).length * 16), y: 80 },
      sigSize: { w: 280, h: 90 },
      canvasDisplayW, canvasDisplayH,
    }]);
  };

  // إضافة رمز صح ✅ أو خطأ ❌ كعنصر نصي قابل للسحب والإفلات على المستند
  const addCheckmarkPlacement = (symbol, color) => {
    const id = `cm-${Date.now()}-${Math.random()}`;
    const { w: canvasDisplayW, h: canvasDisplayH } = getDisplayDims();
    const isCheck = symbol === '✅';
    const defY = Math.max(60, (canvasDisplayH - 80) / 2);
    const useColor = color || symbolColor;
    setPlacements(prev => [...prev, {
      id, pageIndex: pdfCurrentPage - 1, type: 'text',
      text: symbol, fontSize: 40, color: useColor,
      bold: false, italic: false, underline: false, fontFamily: 'Arial',
      isCheckmark: true,
      sigPos: { x: 80 + (prev.filter(p => p.pageIndex === pdfCurrentPage - 1).length * 16), y: defY },
      sigSize: { w: 80, h: 80 }, iconSize: 14,
      canvasDisplayW, canvasDisplayH,
    }]);
  };

  const removePlacement = (id) => setPlacements(prev => prev.filter(p => p.id !== id));

  const startResize = (e, id) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX ?? e.touches?.[0]?.clientX;
    const startY = e.clientY ?? e.touches?.[0]?.clientY;
    const placement = placements.find(p => p.id === id);
    if (!placement || startX == null || startY == null) return;
    const startW = placement.sigSize.w;
    const startH = placement.sigSize.h;
    const onMove = (ev) => {
      const cx = ev.clientX ?? ev.touches?.[0]?.clientX;
      const cy = ev.clientY ?? ev.touches?.[0]?.clientY;
      if (cx == null || cy == null) return;
      const newW = Math.max(80, Math.min(startW + (cx - startX), 800));
      const newH = Math.max(40, Math.min(startH + (cy - startY), 600));
      setPlacements(prev => prev.map(pl => pl.id === id ? { ...pl, sigSize: { w: newW, h: newH } } : pl));
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onUp);
  };
  const currentPagePlacements = placements.filter(p => p.pageIndex === pdfCurrentPage - 1);
  const hasSignPlacements = placements.some(p => p.type === 'sign');
  const hasStampPlacements = placements.some(p => p.type === 'stamp');
  const docType = hasSignPlacements && hasStampPlacements ? 'both' : hasStampPlacements ? 'stamp' : 'signature';

  useEffect(() => {
    if (otpCountdown <= 0) return;
    const timer = setTimeout(() => setOtpCountdown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpCountdown]);

  const sendOtp = async () => {
    if (allCompanies.length > 0 && !selectedCompanyId)
      return toast({ title: 'يرجى اختيار الشركة أولاً', variant: 'destructive' });
    setOtpSending(true);
    const selectedCompany = allCompanies.find(c => c.id === selectedCompanyId) || null;
    try {
      const res = await base44.functions.invoke('sendSignatureOTP', {
        method: otpMethod, companyId: selectedCompanyId || null, companyName: selectedCompany?.company_name || null
      });
      if (res.data.success) {
        const sentAt = new Date().toISOString();
        setOtpSentAt(sentAt);
        setOtpSentTo(res.data.sentTo || '');
        setOtpSentInfo({ method: res.data.method || otpMethod, sentTo: res.data.sentTo });
        setOtpCountdown(300); setOtpCode(''); setOtpDigits(['', '', '', '']);
        toast({ title: `✓ تم إرسال رمز التحقق` });
      } else { toast({ title: 'خطأ: ' + (res.data.error || 'فشل الإرسال'), variant: 'destructive' }); }
    } catch (err) { toast({ title: 'خطأ: ' + err.message, variant: 'destructive' }); }
    setOtpSending(false);
  };

  const handleSign = async () => {
    if (!uploadedFile) return toast({ title: 'يرجى رفع ملف أولاً', variant: 'destructive' });
    if (placements.length === 0) return toast({ title: 'يرجى إضافة توقيع أو ختم على المستند أولاً', variant: 'destructive' });
    setShowOtpDialog(true);
    setOtpCode(''); setOtpDigits(['', '', '', '']); setOtpSentInfo(null); setOtpSending(false); setOtpMethod('sms');
  };

  const buildPositionFromPlacement = (p) => {
    const dW = p.canvasDisplayW || 800;
    const dH = p.canvasDisplayH || 600;
    if (p.isCheckmark) {
      const ic = p.iconSize || 14;
      const headerH = 28; // ارتفاع شريط العنوان "اسحب"
      const cx = p.sigPos.x + p.sigSize.w / 2 - ic / 2;
      const cy = p.sigPos.y + headerH + (p.sigSize.h - headerH - ic) / 2;
      return { xPct: cx / dW, yPct: cy / dH, widthPct: ic / dW, heightPct: ic / dH, pageIndex: p.pageIndex };
    }
    return { xPct: p.sigPos.x / dW, yPct: p.sigPos.y / dH, widthPct: p.sigSize.w / dW, heightPct: p.sigSize.h / dH, pageIndex: p.pageIndex };
  };

  const handleVerifyAndSign = async (codeOverride) => {
    const code = codeOverride ?? otpCode;
    if (!code || !/^\d{4}$/.test(code)) return toast({ title: 'يرجى إدخال الرمز كاملاً', variant: 'destructive' });
    setOtpVerifying(true);
    try {
      const verifyRes = await base44.functions.invoke('verifySignatureOTP', { otpCode: code });
      if (!verifyRes.data.verified) {
        toast({ title: verifyRes.data.error || 'رمز غير صحيح', variant: 'destructive' });
        setOtpVerifying(false); return;
      }
    } catch (err) {
      toast({ title: 'خطأ في التحقق: ' + err.message, variant: 'destructive' });
      setOtpVerifying(false); return;
    }
    setShowOtpDialog(false);
    setSigning(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file: uploadedFile });
      const signaturePositions = placements.map(p => ({
        imageUrl: p.type === 'text' ? renderTextToDataUrl(p) : p.imageUrl,
        position: buildPositionFromPlacement(p),
      }));
      const res = await base44.functions.invoke('signDocument', {
        originalFileUrl: file_url, originalFileName: uploadedFile.name,
        signaturePositions, relatedRequestNumber: relatedRequestNumber || null,
        notes: notes || null, documentType: docType,
        sourceType: 'external',
        otpMethod: otpMethod,
        otpSentAt: otpSentAt || null,
        otpCode: code,
        otpSentTo: otpSentTo || null,
        companyId: selectedCompanyId || null,
        companyName: allCompanies.find(c => c.id === selectedCompanyId)?.company_name || null,
        requestedById: user?.id || null,
        requestedByName: user?.full_name || user?.email || null,
        requestedByEmail: user?.email || null,
      });
      if (res.data?.success) {
        setSignResult({ ...res.data, signedFileUrl: res.data.signedFileUrl || file_url });
        setShowQR(true);
        toast({ title: '✓ تم الاعتماد بنجاح' });
      } else {
        toast({ title: 'حدث خطأ: ' + (res.data?.error || 'غير معروف'), variant: 'destructive' });
      }
    } catch (err) { toast({ title: 'خطأ: ' + err.message, variant: 'destructive' }); }
    setSigning(false); setOtpVerifying(false);
  };

  const downloadQR = () => {
    const canvas = document.querySelector('#sign-qr-canvas canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `qr-${signResult?.verificationHash}.png`;
    link.href = canvas.toDataURL();
    link.click();
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="left" className="w-full p-0 overflow-hidden flex flex-col" style={{ maxWidth: '90vw' }} dir="rtl">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b bg-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-teal-100 rounded-xl flex items-center justify-center">
                <PenTool className="w-5 h-5 text-teal-600" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900">توقيع المستندات وتختيمها</h2>
                <p className="text-xs text-gray-500">يمكنك إضافة توقيعات وأختام متعددة على صفحات مختلفة</p>
              </div>
            </div>
            <button onClick={() => onOpenChange(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors">
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-auto">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 p-4">
              {/* Controls Panel */}
              <div className="space-y-3">

                {/* Upload */}
                <div className="bg-white rounded-xl border p-4 shadow-sm">
                  <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2 text-sm">
                    <FileText className="w-4 h-4 text-teal-600" />رفع المستند
                  </h3>
                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-teal-300 rounded-lg p-4 cursor-pointer hover:bg-teal-50 transition-colors">
                    <Upload className="w-7 h-7 text-teal-400 mb-1.5" />
                    <span className="text-sm text-gray-600">اضغط لرفع ملف</span>
                    <span className="text-xs text-gray-400 mt-0.5">صورة أو PDF</span>
                    <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleFileUpload} />
                  </label>
                  {uploadedFile && <p className="mt-2 text-xs text-gray-700 bg-gray-50 rounded p-2 truncate">{uploadedFile.name}</p>}
                </div>

                {/* No signature or stamp warning */}
                {!canUseSignTool && !canUseStampTool && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
                    <Shield className="w-4 h-4 inline ml-1" />
                    لا يوجد توقيع أو ختم محفوظ.
                  </div>
                )}

                {/* Signature selector if multiple signatures */}
                {canUseSignTool && mySignatures.length > 1 && (
                  <div className="bg-white rounded-xl border p-3 shadow-sm space-y-1">
                    <p className="text-xs font-semibold text-gray-800 mb-2">اختر التوقيع:</p>
                    {mySignatures.map((sig, idx) => (
                      <button key={sig.id} onClick={() => { setSelectedSignatureId(sig.id); setMySignature(sig); }}
                        className={`w-full flex items-center gap-2 p-2 rounded-lg border-2 transition-all text-right ${selectedSignatureId === sig.id ? 'border-teal-500 bg-teal-50' : 'border-gray-200 hover:border-teal-200'}`}>
                        <div className="w-12 h-7 bg-white border border-gray-200 rounded flex items-center justify-center shrink-0">
                          <img src={sig.signature_image_url} alt="توقيع" style={{ maxHeight: 24, maxWidth: 44, objectFit: 'contain' }} />
                        </div>
                        <span className="text-xs font-medium text-gray-700 flex-1">{sig.label || `توقيع ${idx + 1}`}</span>
                        {selectedSignatureId === sig.id && <span className="text-teal-600 text-xs">✓</span>}
                      </button>
                    ))}
                  </div>
                )}

                {/* Stamp selector if multiple stamps */}
                {canUseStampTool && myStamps.length > 1 && (
                  <div className="bg-white rounded-xl border p-3 shadow-sm space-y-1">
                    <p className="text-xs font-semibold text-gray-800 mb-2">اختر الختم:</p>
                    {myStamps.map(stamp => (
                      <button key={stamp.id} onClick={() => setSelectedStampId(stamp.id)}
                        className={`w-full flex items-center gap-2 p-2 rounded-lg border-2 transition-all text-right ${selectedStampId === stamp.id ? 'border-purple-500 bg-purple-50' : 'border-gray-200 hover:border-purple-200'}`}>
                        <div className="w-10 h-7 bg-white border border-gray-200 rounded flex items-center justify-center shrink-0">
                          <img src={stamp.stamp_image_url} alt="ختم" style={{ maxHeight: 24, maxWidth: 36, objectFit: 'contain' }} />
                        </div>
                        <span className="text-xs font-medium text-gray-700 truncate flex-1">{stamp.label || stamp.company_name || 'ختم'}</span>
                        {selectedStampId === stamp.id && <span className="text-purple-600 text-xs">✓</span>}
                      </button>
                    ))}
                  </div>
                )}

                {/* Placements Summary */}
                {placements.length > 0 && (
                  <div className="bg-white rounded-xl border p-3 shadow-sm">
                    <h3 className="font-semibold text-gray-800 mb-2 text-xs flex items-center justify-between">
                      <span>الإضافات ({placements.length})</span>
                      <span className="text-gray-400 font-normal">
                        {hasSignPlacements && `${placements.filter(p => p.type === 'sign').length} توقيع`}
                        {hasSignPlacements && hasStampPlacements && ' + '}
                        {hasStampPlacements && `${placements.filter(p => p.type === 'stamp').length} ختم`}
                      </span>
                    </h3>
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {placements.map((p, i) => (
                        <div key={p.id} className={`flex items-center gap-2 p-1.5 rounded-lg text-xs border ${p.type === 'stamp' ? 'bg-purple-50 border-purple-200' : p.type === 'text' ? 'bg-blue-50 border-blue-200' : 'bg-teal-50 border-teal-200'}`}>
                          <span className="shrink-0">{p.type === 'stamp' ? '🔖' : (p.type === 'text' && p.isCheckmark) ? (p.text === '❌' ? '✗' : '✓') : p.type === 'text' ? '📝' : '✍️'}</span>
                          <span className="flex-1 font-medium truncate">ص{p.pageIndex + 1} — {p.type === 'stamp' ? 'ختم' : (p.type === 'text' && p.isCheckmark) ? (p.text === '❌' ? 'رمز خطأ' : 'رمز صح') : p.type === 'text' ? `نص: ${p.text?.slice(0, 12) || ''}` : 'توقيع'} #{i + 1}</span>
                          <button onClick={() => removePlacement(p.id)} className="text-red-400 hover:text-red-600">
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Extra Info */}
                <div className="bg-white rounded-xl border p-3 shadow-sm space-y-2">
                  <h3 className="font-semibold text-gray-800 text-sm">بيانات إضافية</h3>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">رقم الطلب المرتبط (اختياري)</label>
                    <Input value={relatedRequestNumber} onChange={e => setRelatedRequestNumber(e.target.value)} placeholder="مثال: REQ-00123" className="text-sm h-9" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">ملاحظات (اختياري)</label>
                    <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="أي ملاحظات..." rows={2} className="text-sm" />
                  </div>
                </div>

                {/* Company Selection */}
                <div className="bg-white rounded-xl border p-3 shadow-sm space-y-2">
                  <h3 className="font-semibold text-gray-800 text-sm flex items-center gap-2">
                    <Shield className="w-4 h-4 text-teal-600" />الشركة المرتبطة
                  </h3>
                  {companiesLoading ? (
                    <div className="flex items-center gap-2 py-1">
                      <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-teal-600"></span>
                      <span className="text-sm text-gray-400">جاري التحميل...</span>
                    </div>
                  ) : allCompanies.length === 0 ? (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-2 text-center">
                      <p className="text-xs font-medium text-red-700">⛔ لا توجد شركات مرتبطة بحسابك</p>
                    </div>
                  ) : (
                    <select value={selectedCompanyId} onChange={e => setSelectedCompanyId(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg p-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-400" dir="rtl">
                      <option value="">-- اختر الشركة --</option>
                      {allCompanies.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
                    </select>
                  )}
                </div>

                <Button onClick={handleSign}
                  disabled={!uploadedFile || signing || companiesLoading || !selectedCompanyId || placements.length === 0}
                  className="w-full btn-primary text-white h-11 text-sm">
                  {signing ? (
                    <span className="flex items-center gap-2">
                      <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                      جاري الاعتماد...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Check className="w-4 h-4" />
                      اعتماد المستند
                      {placements.length > 0 && <span className="bg-white/30 rounded-full px-1.5 text-xs">{placements.length}</span>}
                    </span>
                  )}
                </Button>
              </div>

              {/* Document Preview */}
              <div className="lg:col-span-3">
                <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
                  {/* Header */}
                  <div className="p-3 border-b bg-gray-50 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Move className="w-4 h-4 text-teal-600" />
                      <span className="text-xs font-medium text-gray-700">
                        {uploadedFile ? 'اضغط "إضافة" لوضع التوقيع/الختم، ثم اسحبه للمكان المناسب' : 'ارفع مستنداً للبدء'}
                      </span>
                    </div>
                    {uploadedFile && (
                      <div className="flex gap-2">
                        {canUseSignTool && (
                          <Button onClick={() => { setActiveTool('sign'); addPlacementFor('sign'); }} size="sm"
                            className="gap-1 text-xs bg-teal-600 hover:bg-teal-700 text-white h-8">
                            <Plus className="w-3 h-3" />إضافة توقيع
                            {isPdf && <span className="opacity-75">ص{pdfCurrentPage}</span>}
                          </Button>
                        )}
                        {canUseStampTool && (
                          <Button onClick={() => { setActiveTool('stamp'); addPlacementFor('stamp'); }} size="sm"
                            className="gap-1 text-xs bg-purple-600 hover:bg-purple-700 text-white h-8">
                            <Plus className="w-3 h-3" />إضافة ختم
                            {isPdf && <span className="opacity-75">ص{pdfCurrentPage}</span>}
                          </Button>
                        )}
                        <Button onClick={addTextPlacement} size="sm"
                          className="gap-1 text-xs bg-blue-600 hover:bg-blue-700 text-white h-8">
                          <Type className="w-3 h-3" />إضافة نص
                          {isPdf && <span className="opacity-75">ص{pdfCurrentPage}</span>}
                        </Button>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button size="sm"
                              className="gap-1 text-xs bg-green-600 hover:bg-green-700 text-white h-8" title="إضافة رمز صح">
                              <HandDrawnCheck color={symbolColor} className="w-2.5 h-2.5" /> صح
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent side="bottom" align="start" className="w-auto p-2">
                            <div className="flex items-center gap-1.5">
                              {['#1d4ed8', '#000000', '#15803d', '#b91c1c'].map(c => (
                                <button key={c} onClick={() => { setSymbolColor(c); addCheckmarkPlacement('✅', c); }} type="button"
                                  className={`w-6 h-6 rounded-full border-2 transition-all ${symbolColor === c ? 'border-gray-800 scale-110' : 'border-gray-300 hover:border-gray-500'}`}
                                  style={{ backgroundColor: c }} title={c} />
                              ))}
                              <input type="color" value={symbolColor} onChange={e => setSymbolColor(e.target.value)}
                                className="w-7 h-7 cursor-pointer border-0 p-0 rounded bg-transparent" title="لون مخصص" />
                              <button onClick={() => addCheckmarkPlacement('✅', symbolColor)} type="button"
                                className="h-7 px-2 rounded text-xs bg-green-600 hover:bg-green-700 text-white border-0" title="إضافة باللون المخصص">إضافة</button>
                            </div>
                          </PopoverContent>
                        </Popover>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button size="sm"
                              className="gap-1 text-xs bg-red-600 hover:bg-red-700 text-white h-8" title="إضافة رمز خطأ">
                              <HandDrawnCross color={symbolColor} className="w-2.5 h-2.5" /> خطأ
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent side="bottom" align="start" className="w-auto p-2">
                            <div className="flex items-center gap-1.5">
                              {['#1d4ed8', '#000000', '#15803d', '#b91c1c'].map(c => (
                                <button key={c} onClick={() => { setSymbolColor(c); addCheckmarkPlacement('❌', c); }} type="button"
                                  className={`w-6 h-6 rounded-full border-2 transition-all ${symbolColor === c ? 'border-gray-800 scale-110' : 'border-gray-300 hover:border-gray-500'}`}
                                  style={{ backgroundColor: c }} title={c} />
                              ))}
                              <input type="color" value={symbolColor} onChange={e => setSymbolColor(e.target.value)}
                                className="w-7 h-7 cursor-pointer border-0 p-0 rounded bg-transparent" title="لون مخصص" />
                              <button onClick={() => addCheckmarkPlacement('❌', symbolColor)} type="button"
                                className="h-7 px-2 rounded text-xs bg-red-600 hover:bg-red-700 text-white border-0" title="إضافة باللون المخصص">إضافة</button>
                            </div>
                          </PopoverContent>
                        </Popover>
                      </div>
                    )}
                  </div>

                  {/* PDF navigation */}
                  {isPdf && pdfTotalPages > 1 && (
                    <div className="flex items-center justify-between gap-3 bg-white border-b px-4 py-2" dir="rtl">
                      <button onClick={() => setPdfCurrentPage(p => Math.max(1, p - 1))} disabled={pdfCurrentPage <= 1}
                        className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 text-sm flex items-center gap-1">
                        <ChevronRight className="w-4 h-4" /> السابق
                      </button>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-700">صفحة {pdfCurrentPage} من {pdfTotalPages}</span>
                        {currentPagePlacements.length > 0 && (
                          <span className="bg-teal-100 text-teal-700 text-xs rounded-full px-2 py-0.5">{currentPagePlacements.length} إضافة</span>
                        )}
                        <div className="flex gap-1">
                          {Array.from({ length: pdfTotalPages }, (_, i) => i + 1).map(pg => {
                            const count = placements.filter(p => p.pageIndex === pg - 1).length;
                            if (count === 0) return null;
                            return (
                              <button key={pg} onClick={() => setPdfCurrentPage(pg)}
                                className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${pg === pdfCurrentPage ? 'bg-teal-600 text-white' : 'bg-teal-100 text-teal-700'}`}>
                                {pg}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <button onClick={() => setPdfCurrentPage(p => Math.min(pdfTotalPages, p + 1))} disabled={pdfCurrentPage >= pdfTotalPages}
                        className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 text-sm flex items-center gap-1">
                        التالي <ChevronLeft className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Preview */}
                  <div className="overflow-auto bg-gray-100" style={{ maxHeight: 'calc(100vh - 260px)', direction: 'ltr' }}>
                    {filePreviewUrl ? (
                      <div ref={previewRef} className="relative inline-block" style={{ minWidth: '100%', direction: 'ltr' }}>
                        {isPdf && <canvas ref={canvasRef} dir="ltr" style={{ display: 'block', direction: 'ltr' }} />}
                        {isImage && <img src={filePreviewUrl} alt="المستند" style={{ display: 'block', maxWidth: '100%' }} />}

                        {currentPagePlacements.map((p) => (
                          <div key={p.id}
                            onMouseDown={(e) => onMouseDown(e, p.id)}
                            onTouchStart={(e) => onTouchStart(e, p.id)}
                            style={{
                              position: 'absolute', left: p.sigPos.x, top: p.sigPos.y,
                              width: p.sigSize.w, height: p.sigSize.h,
                              cursor: draggingId === p.id ? 'grabbing' : 'grab',
                              userSelect: 'none', touchAction: 'none', zIndex: 50,
                            }}
                            className={`border-2 border-dashed ${p.type === 'stamp' ? 'border-purple-400 hover:border-purple-600' : p.type === 'text' ? 'border-blue-400 hover:border-blue-600' : 'border-teal-400 hover:border-teal-600'} rounded flex items-center justify-center transition-colors group`}
                          >
                            {p.type === 'text' ? (
                              <div className="w-full h-full flex flex-col" style={{ background: 'rgba(255,255,255,0.6)' }} dir="rtl">
                                <div className="h-7 shrink-0 flex items-center justify-center gap-1 cursor-grab bg-blue-100/60 border-b border-blue-200">
                                  <Move className="w-4 h-4 text-blue-500" />
                                  <span className="text-[10px] text-blue-500 font-medium">اسحب</span>
                                </div>
                                {p.isCheckmark ? (
                                  <div className="flex-1 flex items-center justify-center p-1">
                                    <div style={{ width: (p.iconSize || 14) + 'px', height: (p.iconSize || 14) + 'px' }} className="flex items-center justify-center">
                                    {p.text === '❌'
                                      ? <HandDrawnCross color={p.color || '#1d4ed8'} className="w-full h-full" />
                                      : <HandDrawnCheck color={p.color || '#1d4ed8'} className="w-full h-full" />}
                                    </div>
                                  </div>
                                ) : (
                                <textarea
                                  value={p.text}
                                  onChange={(e) => setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, text: e.target.value } : pl))}
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onTouchStart={(e) => e.stopPropagation()}
                                  className="flex-1 w-full resize-none bg-transparent outline-none p-0.5 leading-snug text-right"
                                  style={{
                                    color: p.color || '#111',
                                    fontSize: (p.fontSize || 16) + 'px',
                                    fontFamily: (p.fontFamily || 'Arial') + ', sans-serif',
                                    fontWeight: p.bold ? 'bold' : 'normal',
                                    fontStyle: p.italic ? 'italic' : 'normal',
                                    textDecoration: p.underline ? 'underline' : 'none',
                                  }}
                                  dir="rtl"
                                />
                                )}
                                <div
                                  onMouseDown={(e) => startResize(e, p.id)}
                                  onTouchStart={(e) => startResize(e, p.id)}
                                  className="absolute -bottom-1.5 -right-1.5 w-5 h-5 bg-blue-600 text-white rounded-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow"
                                  style={{ zIndex: 52, cursor: 'nwse-resize' }}
                                  title="تغيير الحجم"
                                >
                                  <Maximize2 className="w-3 h-3" />
                                </div>
                              </div>
                            ) : (
                              <img src={p.imageUrl} alt={p.type === 'stamp' ? 'ختم' : 'توقيع'}
                                style={{ maxWidth: '80%', maxHeight: '80%', objectFit: 'contain', pointerEvents: 'none' }} draggable={false} />
                            )}
                            <button onMouseDown={e => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); removePlacement(p.id); }}
                              className="absolute -top-2 -left-2 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 shadow" style={{ zIndex: 51 }}>
                              <X className="w-3 h-3" />
                            </button>
                            <div className="absolute -bottom-9 left-0 right-0 flex justify-center gap-1 opacity-100 transition-opacity"
                              onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}>
                              <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? (pl.isCheckmark ? { ...pl, iconSize: Math.min((pl.iconSize || 14) + 3, 80) } : { ...pl, sigSize: { w: Math.min(pl.sigSize.w + 20, 500), h: Math.min(pl.sigSize.h + 10, 300) } }) : pl)); }}
                                className={`w-8 h-8 rounded text-white text-base font-bold flex items-center justify-center shadow ${p.type === 'stamp' ? 'bg-purple-500' : p.type === 'text' ? 'bg-blue-500' : 'bg-teal-500'}`} style={{ pointerEvents: 'all', zIndex: 52 }}>+</button>
                              <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? (pl.isCheckmark ? { ...pl, iconSize: Math.max((pl.iconSize || 14) - 3, 8) } : { ...pl, sigSize: { w: Math.max(pl.sigSize.w - 20, 60), h: Math.max(pl.sigSize.h - 10, 30) } }) : pl)); }}
                                className={`w-8 h-8 rounded text-white text-base font-bold flex items-center justify-center shadow ${p.type === 'stamp' ? 'bg-purple-500' : p.type === 'text' ? 'bg-blue-500' : 'bg-teal-500'}`} style={{ pointerEvents: 'all', zIndex: 52 }}>−</button>
                            </div>
                            {p.type === 'text' && !p.isCheckmark && (
                              <div className="absolute -top-7 right-0 flex items-center gap-1 bg-white border rounded px-1 py-0.5 shadow opacity-0 group-hover:opacity-100 transition-opacity"
                                onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()} dir="rtl" style={{ pointerEvents: 'all' }}>
                                <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, bold: !pl.bold } : pl)); }}
                                  className={`w-6 h-6 rounded text-xs font-bold flex items-center justify-center border ${p.bold ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}`} style={{ pointerEvents: 'all' }} title="عريض">B</button>
                                <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, italic: !pl.italic } : pl)); }}
                                  className={`w-6 h-6 rounded text-xs italic flex items-center justify-center border ${p.italic ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}`} style={{ pointerEvents: 'all', fontFamily: 'serif' }} title="مائل">I</button>
                                <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, underline: !pl.underline } : pl)); }}
                                  className={`w-6 h-6 rounded text-xs underline flex items-center justify-center border ${p.underline ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}`} style={{ pointerEvents: 'all' }} title="تحته خط">U</button>
                                <select
                                  value={p.fontFamily || 'Arial'}
                                  onChange={(e) => setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, fontFamily: e.target.value } : pl))}
                                  onMouseDown={e => e.stopPropagation()}
                                  className="h-6 text-xs border border-gray-300 rounded px-0.5 bg-white"
                                  style={{ pointerEvents: 'all' }}
                                  title="نوع الخط"
                                >
                                  <option value="Arial">Arial</option>
                                  <option value="Tahoma">Tahoma</option>
                                  <option value="Segoe UI">Segoe UI</option>
                                  <option value="Times New Roman">Times New Roman</option>
                                  <option value="Georgia">Georgia</option>
                                  <option value="Courier New">Courier New</option>
                                  <option value="Amiri">Amiri (عربي)</option>
                                  <option value="Cairo">Cairo (عربي)</option>
                                </select>
                                <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, fontSize: Math.min((pl.fontSize || 16) + 2, 72) } : pl)); }}
                                  className="w-5 h-5 rounded bg-blue-500 text-white text-xs font-bold flex items-center justify-center" style={{ pointerEvents: 'all' }}>A+</button>
                                <button onClick={e => { e.stopPropagation(); setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, fontSize: Math.max((pl.fontSize || 16) - 2, 8) } : pl)); }}
                                  className="w-5 h-5 rounded bg-blue-400 text-white text-xs font-bold flex items-center justify-center" style={{ pointerEvents: 'all' }}>A−</button>
                                <input type="color" value={p.color || '#111111'} onChange={(e) => setPlacements(prev => prev.map(pl => pl.id === p.id ? { ...pl, color: e.target.value } : pl))}
                                  className="w-5 h-5 cursor-pointer border-0 p-0" style={{ pointerEvents: 'all' }} title="لون النص" />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-gray-300" style={{ height: 480 }}>
                        <FileText className="w-20 h-20 mb-3" />
                        <p className="text-base">ارفع مستنداً للبدء</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* OTP Dialog */}
      <Dialog open={showOtpDialog} onOpenChange={(o) => { if (!otpVerifying && !signing) { setShowOtpDialog(o); if (!o) { setOtpSentInfo(null); setOtpCode(''); } } }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-teal-700"><KeyRound className="w-5 h-5" />التحقق من الهوية</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-5 py-2">
            <div className="w-16 h-16 bg-teal-50 rounded-full flex items-center justify-center"><KeyRound className="w-8 h-8 text-teal-600" /></div>
            <div className="text-center">
              <h3 className="font-semibold text-gray-800 text-lg mb-1">التحقق من الهوية</h3>
              <p className="text-sm text-gray-500">
                سيتم تطبيق <strong>{placements.length}</strong> {placements.length > 1 ? 'إضافة' : 'توقيع/ختم'} على المستند
                {hasSignPlacements && hasStampPlacements && (
                  <span className="block text-xs text-teal-600 mt-1">
                    ({placements.filter(p => p.type === 'sign').length} توقيع + {placements.filter(p => p.type === 'stamp').length} ختم)
                  </span>
                )}
              </p>
            </div>
            {!otpSentInfo && (
              <div className="w-full space-y-3">
                {selectedCompanyId && (
                  <div className="bg-teal-50 border border-teal-200 rounded-lg px-3 py-2 text-sm text-teal-800">
                    🏢 الشركة: <strong>{allCompanies.find(c => c.id === selectedCompanyId)?.company_name}</strong>
                  </div>
                )}
                <p className="text-sm font-medium text-gray-700 text-center">اختر طريقة استلام رمز التحقق:</p>
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => setOtpMethod('sms')} className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${otpMethod === 'sms' ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-gray-200 text-gray-600'}`}>📱 رسالة نصية</button>
                  <button onClick={() => setOtpMethod('email')} className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${otpMethod === 'email' ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-gray-200 text-gray-600'}`}>✉️ بريد إلكتروني</button>
                </div>
                <Button onClick={sendOtp} disabled={otpSending} className="w-full bg-teal-600 hover:bg-teal-700 text-white">
                  <Send className="w-4 h-4 ml-2" />{otpSending ? 'جاري الإرسال...' : 'إرسال رمز التحقق'}
                </Button>
                <Button variant="ghost" className="w-full text-gray-500 text-sm" onClick={() => setShowOtpDialog(false)}>إلغاء</Button>
              </div>
            )}
            {otpSentInfo && (
              <div className="w-full space-y-4">
                <div className="flex items-center gap-3 bg-gradient-to-l from-teal-50 to-emerald-50 border border-teal-200 rounded-xl p-3">
                  <div className="w-8 h-8 bg-teal-100 rounded-full flex items-center justify-center shrink-0">
                    {otpSentInfo.method === 'email' ? <span className="text-sm">✉️</span> : <span className="text-sm">📱</span>}
                  </div>
                  <p className="text-sm text-teal-800 font-medium">تم إرسال الرمز</p>
                </div>
                <div className="text-center space-y-3">
                  <p className="text-sm font-medium text-gray-600">أدخل رمز التحقق المكون من 4 أرقام</p>
                  <div className="flex gap-3 justify-center" dir="ltr">
                    {[0, 1, 2, 3].map(i => (
                      <input key={i} id={`sdotp2-${i}`} type="text" inputMode="numeric" maxLength={1}
                        value={otpDigits[i]} autoFocus={i === 0}
                        onChange={e => {
                          const val = e.target.value.replace(/\D/g, '');
                          if (!val) { const nd = [...otpDigits]; nd[i] = ''; setOtpDigits(nd); setOtpCode(nd.join('')); return; }
                          const digit = val[val.length - 1];
                          const nd = [...otpDigits]; nd[i] = digit; setOtpDigits(nd);
                          const newCode = nd.join(''); setOtpCode(newCode);
                          if (i < 3) document.getElementById(`sdotp2-${i + 1}`)?.focus();
                          else if (nd.every(d => d !== '')) setTimeout(() => handleVerifyAndSign(newCode), 150);
                        }}
                        onKeyDown={e => { if (e.key === 'Backspace' && !otpDigits[i] && i > 0) document.getElementById(`sdotp2-${i - 1}`)?.focus(); }}
                        onPaste={e => {
                          e.preventDefault();
                          const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
                          const nd = ['', '', '', '']; for (let j = 0; j < pasted.length; j++) nd[j] = pasted[j];
                          setOtpDigits(nd); const pastedCode = nd.join(''); setOtpCode(pastedCode);
                          document.getElementById(`sdotp2-${Math.min(pasted.length, 3)}`)?.focus();
                          if (pasted.length === 4) setTimeout(() => handleVerifyAndSign(pastedCode), 150);
                        }}
                        className="w-14 h-14 text-center text-2xl font-bold border-2 rounded-xl transition-all outline-none border-gray-200 bg-gray-50 text-gray-800 focus:border-teal-500 focus:bg-white"
                      />
                    ))}
                  </div>
                </div>
                {otpCountdown > 0 && (
                  <p className="text-center text-xs text-gray-500">ينتهي الرمز خلال: {Math.floor(otpCountdown / 60)}:{String(otpCountdown % 60).padStart(2, '0')}</p>
                )}
                <Button onClick={handleVerifyAndSign} disabled={!/^\d{4}$/.test(otpCode) || otpVerifying}
                  className="w-full h-11 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-medium">
                  <CheckCircle2 className="w-4 h-4 ml-2" />
                  {otpVerifying ? 'جاري التحقق والاعتماد...' : `تأكيد وتطبيق ${placements.length} إضافة`}
                </Button>
                <button onClick={() => { setOtpSentInfo(null); setOtpCode(''); }}
                  className="w-full text-xs text-gray-400 flex items-center justify-center gap-1.5 hover:text-teal-600 transition-colors py-1">
                  <RefreshCw className="w-3 h-3" /> إعادة الإرسال أو تغيير الطريقة
                </button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Result Dialog */}
      <Dialog open={showQR} onOpenChange={setShowQR}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-teal-700">
              <Check className="w-5 h-5 text-green-600" />تم اعتماد المستند بنجاح
            </DialogTitle>
          </DialogHeader>
          {signResult && (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm space-y-1">
                <p><span className="font-medium">الموقّع:</span> {user?.full_name || user?.email}</p>
                <p><span className="font-medium">الملف:</span> {uploadedFile?.name}</p>
                <p><span className="font-medium">عدد الإضافات:</span> {placements.length}
                  {hasSignPlacements && hasStampPlacements && (
                    <span className="text-gray-500 text-xs mr-1">
                      ({placements.filter(p => p.type === 'sign').length} توقيع + {placements.filter(p => p.type === 'stamp').length} ختم)
                    </span>
                  )}
                </p>
                <p><span className="font-medium">الوقت:</span> {new Date(signResult.signTimestamp).toLocaleString('ar-SA')}</p>
                <p><span className="font-medium">الهاش:</span> <span className="font-mono text-xs">{signResult.verificationHash}</span></p>
              </div>
              <div className="flex flex-col items-center" id="sign-qr-canvas">
                <p className="text-sm text-gray-600 mb-3">امسح هذا الرمز للتحقق من التوقيع</p>
                <QRCodeCanvas value={`${window.location.origin}/VerifySignature?hash=${signResult.verificationHash}`} size={200} bgColor="#ffffff" fgColor="#0f766e" level="H" includeMargin={true} />
                <p className="text-xs text-gray-400 mt-2 font-mono">{signResult.verificationHash}</p>
              </div>
              <div className="flex flex-col gap-2">
                {signResult.signedFileUrl && (
                  <a href={signResult.signedFileUrl} download target="_blank" rel="noreferrer" className="w-full">
                    <Button className="w-full btn-primary text-white gap-2"><Download className="w-4 h-4" />تنزيل المستند المعتمد</Button>
                  </a>
                )}
                <div className="flex gap-2">
                  <Button onClick={downloadQR} variant="outline" className="flex-1 gap-2"><Download className="w-4 h-4" />تنزيل رمز QR</Button>
                  <Button onClick={() => { setShowQR(false); onOpenChange(false); }} variant="outline" className="flex-1">إغلاق</Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}