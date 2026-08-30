import React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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

// شريط تنسيق نص قابل لإعادة الاستخدام — يُستخدم في نافذتي "نص فقط" و"توقيع وختم ونص"
export default function TextFormatToolbar({
  fontFamily, fontSize, bold, italic, underline, color,
  onFontFamily, onFontSize, onBold, onItalic, onUnderline, onColor,
  accent = "teal",
}) {
  const accentBg = accent === "amber" ? "bg-amber-500" : accent === "rose" ? "bg-rose-500" : "bg-teal-500";
  const accentActive = accent === "amber" ? "bg-amber-600 border-amber-600" : accent === "rose" ? "bg-rose-600 border-rose-600" : "bg-teal-600 border-teal-600";

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* نوع الخط */}
      <Select value={fontFamily} onValueChange={onFontFamily}>
        <SelectTrigger className="w-32 h-8 text-xs">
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
        <button type="button" onClick={() => onFontSize(Math.max(8, fontSize - 1))}
          className={`w-7 h-7 rounded ${accentBg} text-white text-xs font-bold flex items-center justify-center`}>−</button>
        <span className="w-8 text-center text-xs font-medium">{fontSize}</span>
        <button type="button" onClick={() => onFontSize(Math.min(72, fontSize + 1))}
          className={`w-7 h-7 rounded ${accentBg} text-white text-xs font-bold flex items-center justify-center`}>+</button>
      </div>

      {/* B / I / U */}
      <button type="button" onClick={onBold} title="عريض"
        className={`w-7 h-7 rounded text-xs font-bold flex items-center justify-center border ${bold ? accentActive : "bg-white text-gray-700 border-gray-300"}`}>B</button>
      <button type="button" onClick={onItalic} title="مائل" style={{ fontFamily: "serif" }}
        className={`w-7 h-7 rounded text-xs italic flex items-center justify-center border ${italic ? accentActive : "bg-white text-gray-700 border-gray-300"}`}>I</button>
      <button type="button" onClick={onUnderline} title="تحته خط"
        className={`w-7 h-7 rounded text-xs underline flex items-center justify-center border ${underline ? accentActive : "bg-white text-gray-700 border-gray-300"}`}>U</button>

      {/* اللون */}
      <input type="color" value={color} onChange={e => onColor(e.target.value)} title="لون النص"
        className="w-7 h-7 cursor-pointer border border-gray-300 rounded p-0" />
    </div>
  );
}