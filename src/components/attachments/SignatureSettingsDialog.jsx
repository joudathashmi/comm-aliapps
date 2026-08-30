import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PenLine, Stamp, PenSquare, MapPin, CheckCircle2, X, Type as TypeIcon, FileSignature } from "lucide-react";
import SignatureZonesPicker from "@/components/attachments/SignatureZonesPicker";

const TYPES = [
  { key: "signature", label: "توقيع", icon: PenLine, color: "teal" },
  { key: "stamp", label: "ختم", icon: Stamp, color: "purple" },
  { key: "text", label: "نص", icon: TypeIcon, color: "amber" },
  { key: "both", label: "توقيع وختم معاً", icon: PenSquare, color: "blue" },
  { key: "sig_text", label: "توقيع ونص معاً", icon: FileSignature, color: "indigo" },
  { key: "all_three", label: "توقيع وختم ونص", icon: FileSignature, color: "rose" },
];

const FONT_OPTIONS = [
  { value: "Arial", label: "Arial" },
  { value: "Tahoma", label: "Tahoma" },
  { value: "Segoe UI", label: "Segoe UI" },
  { value: "Times New Roman", label: "Times New Roman" },
  { value: "Georgia", label: "Georgia" },
  { value: "Courier New", label: "Courier New" },
  { value: "Amiri", label: "Amiri (عربي)" },
  { value: "Cairo", label: "Cairo (عربي)" },
];

const hasText = (t) => t === "text" || t === "sig_text" || t === "all_three";

export default function SignatureSettingsDialog({
  open, onClose,
  attachment, index,
  eligibleSigners = [],
  noAssigneesYet = false,
  onSave,
  getSignedUrl,
}) {
  const isPdf = attachment.type?.includes("pdf") || attachment.name?.toLowerCase().endsWith(".pdf");

  const getInitialType = () => {
    if (attachment.requires_signature_stamp_and_text) return "all_three";
    if (attachment.requires_signature_and_text) return "sig_text";
    if (attachment.requires_signature_and_stamp) return "both";
    if (attachment.requires_stamp) return "stamp";
    if (attachment.requires_text) return "text";
    if (attachment.requires_signature) return "signature";
    return "signature";
  };

  const getInitialAllowMultiple = (type) => {
    if (type === "signature") {
      const saved = attachment.allow_multiple_signature_placements;
      return saved === undefined || saved === null ? true : saved === true;
    }
    if (type === "stamp") {
      const saved = attachment.allow_multiple_stamp_placements;
      return saved === undefined || saved === null ? true : saved === true;
    }
    if (type === "text") {
      const saved = attachment.allow_multiple_text_placements;
      return saved === undefined || saved === null ? true : saved === true;
    }
    return true;
  };

  const [sigType, setSigType] = useState(getInitialType());
  const [allowMultiple, setAllowMultiple] = useState(() => getInitialAllowMultiple(getInitialType()));
  const [allowMultipleSig, setAllowMultipleSig] = useState(() => {
    const saved = attachment.allow_multiple_signature_placements;
    return saved === undefined || saved === null ? true : saved === true;
  });
  const [allowMultipleStmp, setAllowMultipleStmp] = useState(() => {
    const saved = attachment.allow_multiple_stamp_placements;
    return saved === undefined || saved === null ? true : saved === true;
  });
  const [allowMultipleTxt, setAllowMultipleTxt] = useState(() => {
    const saved = attachment.allow_multiple_text_placements;
    return saved === undefined || saved === null ? true : saved === true;
  });

  const handleSigTypeChange = (newType) => {
    setSigType(newType);
    setAllowMultiple(getInitialAllowMultiple(newType));
  };

  const [locationMode, setLocationMode] = useState(
    (attachment.signature_zones?.length > 0) ? "specific" : "anywhere"
  );
  const [selectedSignerId, setSelectedSignerId] = useState(
    attachment.required_signer_id || attachment.required_stamper_id || attachment.required_signer_and_stamper_id || attachment.required_text_signer_id || attachment.required_sig_text_user_id || attachment.required_sig_stamp_text_user_id || ""
  );
  const [showZonesPicker, setShowZonesPicker] = useState(false);
  const [zones, setZones] = useState(attachment.signature_zones || []);

  // إعدادات النص
  const [textContent, setTextContent] = useState(attachment.text_content || "");
  const [textPresetByCreator, setTextPresetByCreator] = useState(attachment.text_preset_by_creator ?? false);
  const [textFormattingByExecutor, setTextFormattingByExecutor] = useState(attachment.text_formatting_by_executor ?? false);
  const [textFontFamily, setTextFontFamily] = useState(attachment.text_font_family || "Arial");
  const [textFontSize, setTextFontSize] = useState(attachment.text_font_size || 16);
  const [textBold, setTextBold] = useState(attachment.text_bold ?? false);
  const [textItalic, setTextItalic] = useState(attachment.text_italic ?? false);
  const [textUnderline, setTextUnderline] = useState(attachment.text_underline ?? false);
  const [textColor, setTextColor] = useState(attachment.text_color || "#111111");

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const handleSave = () => {
    if (!selectedSignerId && !noAssigneesYet) return;
    const signer = eligibleSigners.find(s => s.id === selectedSignerId);
    const signerName = signer?.name || signer?.email || "";

    let settings = {
      requires_signature: false,
      requires_stamp: false,
      requires_text: false,
      requires_signature_and_stamp: false,
      requires_signature_and_text: false,
      requires_signature_stamp_and_text: false,
      required_signer_id: null, required_signer_name: null,
      required_stamper_id: null, required_stamper_name: null,
      required_signer_and_stamper_id: null, required_signer_and_stamper_name: null,
      required_text_signer_id: null, required_text_signer_name: null,
      required_sig_text_user_id: null, required_sig_text_user_name: null,
      required_sig_stamp_text_user_id: null, required_sig_stamp_text_user_name: null,
      allow_multiple_signature_placements: sigType === "both" || sigType === "all_three" || sigType === "sig_text" ? Boolean(allowMultipleSig) : sigType === "signature" ? Boolean(allowMultiple) : true,
      allow_multiple_stamp_placements: sigType === "both" || sigType === "all_three" ? Boolean(allowMultipleStmp) : sigType === "stamp" ? Boolean(allowMultiple) : true,
      allow_multiple_text_placements: sigType === "all_three" || sigType === "sig_text" ? Boolean(allowMultipleTxt) : sigType === "text" ? Boolean(allowMultiple) : true,
      signature_zones: locationMode === "specific" ? zones : [],
    };

    if (hasText(sigType)) {
      settings.text_content = textPresetByCreator ? textContent : "";
      settings.text_preset_by_creator = textPresetByCreator;
      settings.text_formatting_by_executor = textFormattingByExecutor;
      settings.text_font_family = textFontFamily;
      settings.text_font_size = textFontSize;
      settings.text_bold = textBold;
      settings.text_italic = textItalic;
      settings.text_underline = textUnderline;
      settings.text_color = textColor;
    } else {
      settings.text_content = "";
      settings.text_preset_by_creator = false;
      settings.text_formatting_by_executor = false;
      settings.text_font_family = "Arial";
      settings.text_font_size = 16;
      settings.text_bold = false;
      settings.text_italic = false;
      settings.text_underline = false;
      settings.text_color = "#111111";
    }

    if (sigType === "signature") {
      settings.requires_signature = true;
      settings.required_signer_id = selectedSignerId;
      settings.required_signer_name = signerName;
    } else if (sigType === "stamp") {
      settings.requires_stamp = true;
      settings.required_stamper_id = selectedSignerId;
      settings.required_stamper_name = signerName;
    } else if (sigType === "text") {
      settings.requires_text = true;
      settings.required_text_signer_id = selectedSignerId;
      settings.required_text_signer_name = signerName;
    } else if (sigType === "both") {
      settings.requires_signature_and_stamp = true;
      settings.required_signer_and_stamper_id = selectedSignerId;
      settings.required_signer_and_stamper_name = signerName;
    } else if (sigType === "sig_text") {
      settings.requires_signature_and_text = true;
      settings.required_sig_text_user_id = selectedSignerId;
      settings.required_sig_text_user_name = signerName;
    } else if (sigType === "all_three") {
      settings.requires_signature_stamp_and_text = true;
      settings.required_sig_stamp_text_user_id = selectedSignerId;
      settings.required_sig_stamp_text_user_name = signerName;
    }

    onSave(settings);
    onClose();
  };

  const colorMap = {
    teal: { btn: "bg-teal-600 hover:bg-teal-700", active: "border-teal-500 bg-teal-50 text-teal-700", inactive: "border-gray-200 text-gray-500 hover:border-teal-300" },
    purple: { btn: "bg-purple-600 hover:bg-purple-700", active: "border-purple-500 bg-purple-50 text-purple-700", inactive: "border-gray-200 text-gray-500 hover:border-purple-300" },
    amber: { btn: "bg-amber-600 hover:bg-amber-700", active: "border-amber-500 bg-amber-50 text-amber-700", inactive: "border-gray-200 text-gray-500 hover:border-amber-300" },
    blue: { btn: "bg-blue-600 hover:bg-blue-700", active: "border-blue-500 bg-blue-50 text-blue-700", inactive: "border-gray-200 text-gray-500 hover:border-blue-300" },
    indigo: { btn: "bg-indigo-600 hover:bg-indigo-700", active: "border-indigo-500 bg-indigo-50 text-indigo-700", inactive: "border-gray-200 text-gray-500 hover:border-indigo-300" },
    rose: { btn: "bg-rose-600 hover:bg-rose-700", active: "border-rose-500 bg-rose-50 text-rose-700", inactive: "border-gray-200 text-gray-500 hover:border-rose-300" },
  };

  const currentColor = colorMap[TYPES.find(t => t.key === sigType)?.color || "teal"];
  const canSave = selectedSignerId && !noAssigneesYet;
  const signerLabel = sigType === "signature" ? "المُوقِّع" : sigType === "stamp" ? "المُختِّم" : sigType === "text" ? "مسؤول النص" : sigType === "both" ? "المسؤول عن التوقيع والختم" : sigType === "sig_text" ? "المسؤول عن التوقيع والنص" : "المسؤول عن التوقيع والختم والنص";

  if (!open) return null;

  // عدد المرات لكل نوع في حالتي both/all_three
  const showSigCount = sigType === "both" || sigType === "all_three";
  const showStmpCount = sigType === "both" || sigType === "all_three";
  const showTxtCount = sigType === "all_three";
  // عدد المرات للأنواع المنفردة
  const showSingleCount = sigType === "signature" || sigType === "stamp" || sigType === "text";

  return (
    <>
      <style>{`@keyframes slideInLeft { from { transform: translateX(-100%); } to { transform: translateX(0); } }`}</style>

      {/* Overlay */}
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />

      {/* Slide Panel من اليسار */}
      <div
        dir="rtl"
        className="fixed top-0 left-0 h-full w-full max-w-md bg-white z-50 shadow-2xl flex flex-col"
        style={{ animation: "slideInLeft 0.3s ease-out" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b shrink-0">
          <div className="flex items-center gap-2">
            <PenLine className="w-5 h-5 text-teal-600" />
            <div>
              <h2 className="font-semibold text-gray-800 text-sm">إعدادات التوقيع والختم والنص</h2>
              <p className="text-xs text-gray-500 truncate max-w-[260px]">{attachment.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* المحتوى */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">

          {/* 1. نوع العملية */}
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">نوع العملية المطلوبة</p>
            <div className="grid grid-cols-2 gap-2">
              {TYPES.map(({ key, label, icon: Icon, color }) => (
                <button
                  key={key}
                  onClick={() => handleSigTypeChange(key)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border-2 text-xs font-medium transition-all ${
                    sigType === key ? colorMap[color].active : "border-gray-200 text-gray-500 hover:border-gray-300"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* 2a. التكرار — نوع منفرد */}
          {showSingleCount && (
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">عدد المرات المسموح بها</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setAllowMultiple(false)}
                  className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${
                    !allowMultiple ? "border-red-500 bg-red-50 text-red-700" : "border-gray-200 text-gray-500 hover:border-red-300"
                  }`}
                >
                  🔒 مرة واحدة فقط
                </button>
                <button
                  onClick={() => setAllowMultiple(true)}
                  className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${
                    allowMultiple ? "border-green-500 bg-green-50 text-green-700" : "border-gray-200 text-gray-500 hover:border-green-300"
                  }`}
                >
                  📋 متعدد المواضع
                </button>
              </div>
            </div>
          )}

          {/* 2b. التكرار — توقيع وختم ونص معاً */}
          {sigType === "all_three" && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-gray-700">عدد المرات المسموح بها</p>
              <div>
                <p className="text-xs font-medium text-teal-700 mb-1.5 flex items-center gap-1"><PenLine className="w-3.5 h-3.5" /> التوقيع</p>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setAllowMultipleSig(false)}
                    className={`p-2.5 rounded-lg border-2 text-sm font-medium transition-all ${!allowMultipleSig ? "border-red-500 bg-red-50 text-red-700" : "border-gray-200 text-gray-500 hover:border-red-300"}`}>
                    🔒 مرة واحدة فقط
                  </button>
                  <button onClick={() => setAllowMultipleSig(true)}
                    className={`p-2.5 rounded-lg border-2 text-sm font-medium transition-all ${allowMultipleSig ? "border-green-500 bg-green-50 text-green-700" : "border-gray-200 text-gray-500 hover:border-green-300"}`}>
                    📋 متعدد المواضع
                  </button>
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-purple-700 mb-1.5 flex items-center gap-1"><Stamp className="w-3.5 h-3.5" /> الختم</p>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setAllowMultipleStmp(false)}
                    className={`p-2.5 rounded-lg border-2 text-sm font-medium transition-all ${!allowMultipleStmp ? "border-red-500 bg-red-50 text-red-700" : "border-gray-200 text-gray-500 hover:border-red-300"}`}>
                    🔒 مرة واحدة فقط
                  </button>
                  <button onClick={() => setAllowMultipleStmp(true)}
                    className={`p-2.5 rounded-lg border-2 text-sm font-medium transition-all ${allowMultipleStmp ? "border-green-500 bg-green-50 text-green-700" : "border-gray-200 text-gray-500 hover:border-green-300"}`}>
                    📋 متعدد المواضع
                  </button>
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-amber-700 mb-1.5 flex items-center gap-1"><TypeIcon className="w-3.5 h-3.5" /> النص</p>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setAllowMultipleTxt(false)}
                    className={`p-2.5 rounded-lg border-2 text-sm font-medium transition-all ${!allowMultipleTxt ? "border-red-500 bg-red-50 text-red-700" : "border-gray-200 text-gray-500 hover:border-red-300"}`}>
                    🔒 مرة واحدة فقط
                  </button>
                  <button onClick={() => setAllowMultipleTxt(true)}
                    className={`p-2.5 rounded-lg border-2 text-sm font-medium transition-all ${allowMultipleTxt ? "border-green-500 bg-green-50 text-green-700" : "border-gray-200 text-gray-500 hover:border-green-300"}`}>
                    📋 متعدد المواضع
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2c. التكرار — توقيع وختم معاً (بقي كما هو بدون نص) */}
          {sigType === "both" && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-gray-700">عدد المرات المسموح بها</p>
              <div>
                <p className="text-xs font-medium text-teal-700 mb-1.5 flex items-center gap-1"><PenLine className="w-3.5 h-3.5" /> التوقيع</p>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setAllowMultipleSig(false)}
                    className={`p-2.5 rounded-lg border-2 text-sm font-medium transition-all ${!allowMultipleSig ? "border-red-500 bg-red-50 text-red-700" : "border-gray-200 text-gray-500 hover:border-red-300"}`}>
                    🔒 مرة واحدة فقط
                  </button>
                  <button onClick={() => setAllowMultipleSig(true)}
                    className={`p-2.5 rounded-lg border-2 text-sm font-medium transition-all ${allowMultipleSig ? "border-green-500 bg-green-50 text-green-700" : "border-gray-200 text-gray-500 hover:border-green-300"}`}>
                    📋 متعدد المواضع
                  </button>
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-purple-700 mb-1.5 flex items-center gap-1"><Stamp className="w-3.5 h-3.5" /> الختم</p>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setAllowMultipleStmp(false)}
                    className={`p-2.5 rounded-lg border-2 text-sm font-medium transition-all ${!allowMultipleStmp ? "border-red-500 bg-red-50 text-red-700" : "border-gray-200 text-gray-500 hover:border-red-300"}`}>
                    🔒 مرة واحدة فقط
                  </button>
                  <button onClick={() => setAllowMultipleStmp(true)}
                    className={`p-2.5 rounded-lg border-2 text-sm font-medium transition-all ${allowMultipleStmp ? "border-green-500 bg-green-50 text-green-700" : "border-gray-200 text-gray-500 hover:border-green-300"}`}>
                    📋 متعدد المواضع
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. إعدادات النص — تظهر عند اختيار نوع يحتوي نص */}
          {hasText(sigType) && (
            <div className="space-y-3 border border-amber-200 rounded-lg p-3 bg-amber-50/40">
              <p className="text-sm font-semibold text-amber-800 flex items-center gap-1.5">
                <TypeIcon className="w-4 h-4" />
                إعدادات النص
              </p>

              {/* من يكتب النص */}
              <div>
                <p className="text-xs font-medium text-gray-700 mb-1.5">من يكتب النص؟</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setTextPresetByCreator(true)}
                    className={`p-2.5 rounded-lg border-2 text-xs font-medium transition-all ${
                      textPresetByCreator ? "border-teal-500 bg-teal-50 text-teal-700" : "border-gray-200 text-gray-500 hover:border-teal-300"
                    }`}
                  >
                    ✍️ نص محدد مسبقاً (المنشئ)
                  </button>
                  <button
                    onClick={() => setTextPresetByCreator(false)}
                    className={`p-2.5 rounded-lg border-2 text-xs font-medium transition-all ${
                      !textPresetByCreator ? "border-teal-500 bg-teal-50 text-teal-700" : "border-gray-200 text-gray-500 hover:border-teal-300"
                    }`}
                  >
                    📝 المنفذ يكتبه وقت التوقيع
                  </button>
                </div>
              </div>

              {/* محتوى النص — يظهر فقط عند "نص محدد مسبقاً" */}
              {textPresetByCreator && (
                <div>
                  <p className="text-xs font-medium text-gray-700 mb-1.5">محتوى النص</p>
                  <textarea
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    placeholder="اكتب النص المطلوب إضافته على المستند..."
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-teal-400"
                    rows={3}
                    dir="rtl"
                  />
                </div>
              )}

              {/* من يتحكم بالتنسيق؟ */}
              <div>
                <p className="text-xs font-medium text-gray-700 mb-1.5">من يتحكم بتنسيق النص؟</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setTextFormattingByExecutor(false)}
                    className={`p-2.5 rounded-lg border-2 text-xs font-medium transition-all ${
                      !textFormattingByExecutor ? "border-teal-500 bg-teal-50 text-teal-700" : "border-gray-200 text-gray-500 hover:border-teal-300"
                    }`}
                  >
                    🎨 تنسيق محدد مسبقاً (المنشئ)
                  </button>
                  <button
                    onClick={() => setTextFormattingByExecutor(true)}
                    className={`p-2.5 rounded-lg border-2 text-xs font-medium transition-all ${
                      textFormattingByExecutor ? "border-teal-500 bg-teal-50 text-teal-700" : "border-gray-200 text-gray-500 hover:border-teal-300"
                    }`}
                  >
                    ✏️ المنفذ ينسّق
                  </button>
                </div>
              </div>

              {/* تنسيق النص */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-gray-700">
                  {textFormattingByExecutor ? "تنسيق افتراضي (يمكن للمنفذ تعديله)" : "تنسيق النص (مقفل على المنفذ)"}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  {/* نوع الخط */}
                  <Select value={textFontFamily} onValueChange={setTextFontFamily}>
                    <SelectTrigger className="w-36 h-8 text-xs">
                      <SelectValue placeholder="نوع الخط" />
                    </SelectTrigger>
                    <SelectContent align="end">
                      {FONT_OPTIONS.map(f => (
                        <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* الحجم */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setTextFontSize(Math.max(8, textFontSize - 1))}
                      className="w-7 h-7 rounded bg-teal-500 text-white text-xs font-bold flex items-center justify-center"
                      type="button"
                    >−</button>
                    <span className="w-8 text-center text-xs font-medium">{textFontSize}</span>
                    <button
                      onClick={() => setTextFontSize(Math.min(72, textFontSize + 1))}
                      className="w-7 h-7 rounded bg-teal-500 text-white text-xs font-bold flex items-center justify-center"
                      type="button"
                    >+</button>
                  </div>

                  {/* B / I / U */}
                  <button
                    onClick={() => setTextBold(!textBold)}
                    className={`w-7 h-7 rounded text-xs font-bold flex items-center justify-center border ${
                      textBold ? "bg-teal-600 text-white border-teal-600" : "bg-white text-gray-700 border-gray-300"
                    }`}
                    type="button"
                    title="عريض"
                  >B</button>
                  <button
                    onClick={() => setTextItalic(!textItalic)}
                    className={`w-7 h-7 rounded text-xs italic flex items-center justify-center border ${
                      textItalic ? "bg-teal-600 text-white border-teal-600" : "bg-white text-gray-700 border-gray-300"
                    }`}
                    type="button"
                    style={{ fontFamily: "serif" }}
                    title="مائل"
                  >I</button>
                  <button
                    onClick={() => setTextUnderline(!textUnderline)}
                    className={`w-7 h-7 rounded text-xs underline flex items-center justify-center border ${
                      textUnderline ? "bg-teal-600 text-white border-teal-600" : "bg-white text-gray-700 border-gray-300"
                    }`}
                    type="button"
                    title="تحته خط"
                  >U</button>

                  {/* اللون */}
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="w-7 h-7 cursor-pointer border border-gray-300 rounded p-0"
                    title="لون النص"
                  />
                </div>

                {/* معاينة النص */}
                {textPresetByCreator && textContent && (
                  <div className="mt-2 p-2 bg-white border border-gray-200 rounded text-right" dir="rtl"
                    style={{
                      fontFamily: textFontFamily + ", sans-serif",
                      fontSize: Math.min(textFontSize, 20) + "px",
                      fontWeight: textBold ? "bold" : "normal",
                      fontStyle: textItalic ? "italic" : "normal",
                      textDecoration: textUnderline ? "underline" : "none",
                      color: textColor,
                    }}
                  >
                    {textContent}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. موقع التوقيع/الختم/النص */}
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">موقع {hasText(sigType) && sigType !== "text" ? "التوقيع/الختم/النص" : sigType === "text" ? "النص" : "التوقيع/الختم"} في المستند</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => { setLocationMode("anywhere"); setZones([]); }}
                className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${
                  locationMode === "anywhere" ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-500 hover:border-blue-300"
                }`}
              >
                🌐 في أي مكان
              </button>
              <button
                onClick={() => setLocationMode("specific")}
                disabled={!isPdf}
                className={`p-3 rounded-lg border-2 text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                  locationMode === "specific" ? "border-amber-500 bg-amber-50 text-amber-700" : "border-gray-200 text-gray-500 hover:border-amber-300"
                }`}
              >
                📌 في موقع محدد
              </button>
            </div>
            {locationMode === "specific" && (
              <div className="mt-2">
                <button
                  onClick={() => setShowZonesPicker(true)}
                  className="w-full flex items-center justify-center gap-2 p-2.5 rounded-lg border border-dashed border-amber-400 bg-amber-50 text-amber-700 text-sm hover:bg-amber-100 transition-colors"
                >
                  <MapPin className="w-4 h-4" />
                  {zones.length > 0 ? `${zones.length} منطقة محددة — انقر للتعديل` : "انقر لتحديد المناطق على المستند"}
                </button>
                {zones.length === 0 && (
                  <p className="text-xs text-amber-600 mt-1 text-center">يجب تحديد منطقة واحدة على الأقل</p>
                )}
              </div>
            )}
          </div>

          {/* 5. اختيار الشخص */}
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">{signerLabel}</p>
            {noAssigneesYet ? (
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-xs text-orange-700">
                ⚠️ يرجى إسناد المهمة أولاً ليظهر المسندون هنا
              </div>
            ) : eligibleSigners.length === 0 ? (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-500">
                لا يوجد مستخدمون مؤهلون
              </div>
            ) : (
              <Select value={selectedSignerId} onValueChange={setSelectedSignerId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={`اختر ${signerLabel}...`} />
                </SelectTrigger>
                <SelectContent align="end">
                  {eligibleSigners.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.name || s.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-5 py-4 border-t shrink-0">
          <Button
            className={`flex-1 text-white ${currentColor.btn}`}
            onClick={handleSave}
            disabled={!canSave || (locationMode === "specific" && zones.length === 0)}
          >
            <CheckCircle2 className="w-4 h-4 ml-2" />
            حفظ الإعدادات
          </Button>
          <Button variant="outline" onClick={onClose}>إلغاء</Button>
        </div>
      </div>

      {/* محدد المناطق */}
      {showZonesPicker && (
        <SignatureZonesPicker
          open={showZonesPicker}
          onClose={() => setShowZonesPicker(false)}
          attachment={attachment}
          getSignedUrl={getSignedUrl}
          initialZones={zones}
          maxZones={sigType !== "both" && sigType !== "all_three" && sigType !== "sig_text" ? (!allowMultiple ? 1 : undefined) : undefined}
          fixedZoneType={sigType !== "both" && sigType !== "all_three" && sigType !== "sig_text" ? (sigType === "text" ? "text" : sigType) : undefined}
          maxSignatureZones={(sigType === "both" || sigType === "all_three" || sigType === "sig_text") ? (!allowMultipleSig ? 1 : undefined) : undefined}
          maxStampZones={(sigType === "both" || sigType === "all_three") ? (!allowMultipleStmp ? 1 : undefined) : undefined}
          maxTextZones={(sigType === "all_three" || sigType === "sig_text") ? (!allowMultipleTxt ? 1 : undefined) : undefined}
          onSave={(savedZones) => { setZones(savedZones); setShowZonesPicker(false); }}
        />
      )}
    </>
  );
}