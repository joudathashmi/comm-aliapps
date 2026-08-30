import React from "react";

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

// شريط تنسيق عائم يظهر فوق بوكس النص — مطابق لشكل "توقيع أو ختم مستند"
export default function TextFormatFloatingBar({
  fontFamily, fontSize, bold, italic, underline, color,
  onFontFamily, onFontSize, onBold, onItalic, onUnderline, onColor,
  accent = "blue",
}) {
  const accentBg = accent === "amber" ? "bg-amber-500" : accent === "rose" ? "bg-rose-500" : "bg-blue-500";
  const accentBgSoft = accent === "amber" ? "bg-amber-400" : accent === "rose" ? "bg-rose-400" : "bg-blue-400";
  const accentActive = accent === "amber" ? "bg-amber-600 border-amber-600" : accent === "rose" ? "bg-rose-600 border-rose-600" : "bg-blue-600 border-blue-600";

  return (
    <div
      className="absolute -top-7 right-0 flex items-center gap-1 bg-white border rounded px-1 py-0.5 shadow opacity-0 group-hover:opacity-100 transition-opacity"
      onMouseDown={e => e.stopPropagation()}
      onTouchStart={e => e.stopPropagation()}
      dir="rtl"
      style={{ pointerEvents: "all" }}
    >
      <button type="button" onClick={onBold} title="عريض"
        className={`w-6 h-6 rounded text-xs font-bold flex items-center justify-center border ${bold ? accentActive : "bg-white text-gray-700 border-gray-300"}`}
        style={{ pointerEvents: "all" }}>B</button>
      <button type="button" onClick={onItalic} title="مائل" style={{ pointerEvents: "all", fontFamily: "serif" }}
        className={`w-6 h-6 rounded text-xs italic flex items-center justify-center border ${italic ? accentActive : "bg-white text-gray-700 border-gray-300"}`}>I</button>
      <button type="button" onClick={onUnderline} title="تحته خط"
        className={`w-6 h-6 rounded text-xs underline flex items-center justify-center border ${underline ? accentActive : "bg-white text-gray-700 border-gray-300"}`}
        style={{ pointerEvents: "all" }}>U</button>
      <select
        value={fontFamily}
        onChange={e => onFontFamily(e.target.value)}
        onMouseDown={e => e.stopPropagation()}
        className="h-6 text-xs border border-gray-300 rounded px-0.5 bg-white"
        style={{ pointerEvents: "all" }}
        title="نوع الخط"
      >
        {FONT_OPTIONS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
      </select>
      <button type="button" onClick={() => onFontSize(Math.min((fontSize || 16) + 2, 72))} title="تكبير الخط"
        className={`w-5 h-5 rounded ${accentBg} text-white text-xs font-bold flex items-center justify-center`} style={{ pointerEvents: "all" }}>A+</button>
      <button type="button" onClick={() => onFontSize(Math.max((fontSize || 16) - 2, 8))} title="تصغير الخط"
        className={`w-5 h-5 rounded ${accentBgSoft} text-white text-xs font-bold flex items-center justify-center`} style={{ pointerEvents: "all" }}>A−</button>
      <input type="color" value={color} onChange={e => onColor(e.target.value)} title="لون النص"
        className="w-5 h-5 cursor-pointer border-0 p-0" style={{ pointerEvents: "all" }} />
    </div>
  );
}