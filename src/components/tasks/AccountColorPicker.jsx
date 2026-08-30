import React, { useState } from "react";
import { Palette, Pipette } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { HexColorPicker } from "react-colorful";

export const COLOR_PALETTE = [
  "#6366f1", "#dc2626", "#16a34a", "#ea580c",
  "#0891b2", "#9333ea", "#ca8a04", "#db2777",
  "#0d9488", "#4f46e5", "#e11d48", "#059669",
];

export function hashEmail(email) {
  let h = 0;
  for (let i = 0; i < (email || "").length; i++) {
    h = ((h << 5) - h + (email || "").charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function getAccountColor(email, colors) {
  if (colors?.[email]) return colors[email];
  return COLOR_PALETTE[hashEmail(email) % COLOR_PALETTE.length];
}

export default function AccountColorPicker({ accounts, accountColors, onSaveColor }) {
  const [customAccount, setCustomAccount] = useState(null); // email being customized
  const [customColor, setCustomColor] = useState("#6366f1");

  const startCustom = (email) => {
    const current = getAccountColor(email, accountColors);
    setCustomAccount(email);
    setCustomColor(current);
  };

  const applyCustom = () => {
    if (customAccount) {
      onSaveColor(customAccount, customColor);
      setCustomAccount(null);
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className="p-1.5 rounded text-indigo-500 hover:bg-indigo-100 transition-colors shrink-0"
          title="إدارة ألوان الحسابات"
        >
          <Palette className="w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[300px]" dir="rtl">
        <p className="text-sm font-semibold text-gray-700 mb-2">ألوان الحسابات</p>
        <div className="space-y-3 max-h-[340px] overflow-y-auto">
          {accounts.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-4">لا توجد حسابات مربوطة</p>
          )}
          {accounts.map((acc) => {
            const current = getAccountColor(acc.account_email, accountColors);
            const isCustomizing = customAccount === acc.account_email;
            return (
              <div key={acc.id} className="border border-gray-100 rounded-lg p-2">
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-3.5 h-3.5 rounded-full shrink-0 border border-gray-200" style={{ backgroundColor: current }} />
                  <span className="text-xs text-gray-700 truncate flex-1">{acc.account_email}</span>
                  <button
                    onClick={() => isCustomizing ? setCustomAccount(null) : startCustom(acc.account_email)}
                    className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border border-gray-200 text-gray-500 hover:bg-gray-50 transition-colors shrink-0"
                    title="لون مخصص"
                  >
                    <Pipette className="w-3 h-3" />
                    مخصص
                  </button>
                </div>

                {!isCustomizing && (
                  <div className="flex flex-wrap gap-1.5 pr-5">
                    {COLOR_PALETTE.map((c) => (
                      <button
                        key={c}
                        onClick={() => onSaveColor(acc.account_email, c)}
                        className="w-5 h-5 rounded-full border-2 transition-all hover:scale-110"
                        style={{
                          backgroundColor: c,
                          borderColor: current === c ? "#1e293b" : "transparent",
                          boxShadow: current === c ? "0 0 0 1px #1e293b" : "none",
                        }}
                        title={c}
                      />
                    ))}
                  </div>
                )}

                {isCustomizing && (
                  <div className="space-y-2" dir="ltr">
                    <HexColorPicker color={customColor} onChange={setCustomColor} style={{ width: "100%", height: "120px" }} />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={customColor}
                        onChange={(e) => {
                          let v = e.target.value;
                          if (!v.startsWith("#")) v = "#" + v;
                          setCustomColor(v);
                        }}
                        className="flex-1 text-xs font-mono px-2 py-1 border border-gray-200 rounded text-center uppercase"
                      />
                      <span className="w-6 h-6 rounded-full border border-gray-200 shrink-0" style={{ backgroundColor: customColor }} />
                    </div>
                    <button
                      onClick={applyCustom}
                      className="w-full text-xs font-medium text-white py-1.5 rounded transition-colors"
                      style={{ backgroundColor: customColor }}
                    >
                      تطبيق اللون
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}