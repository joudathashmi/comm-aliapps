import React from "react";
import { base44 } from "@/api/base44Client";

// مسارات مرسومة بخط اليد (sketch style) — تصاميم بسيطة قائمة على الخطوط (stroke)
// بدلاً من الأيقونات ثلاثية الأبعاد. تُرسم بنفس المسار على canvas والـ SVG لضمان التطابق.

const CHECK_PATH =
  "M 12,56 C 20,62 28,70 35,77 C 39,81 43,80 45,76 C 51,65 63,47 76,31 C 82,24 88,18 92,13";
// خط ثانٍ خفيف مازاد لإعطاء إحساس "مرور القلم مرتين"
const CHECK_PATH_2 =
  "M 14,58 C 21,63 29,71 36,78 C 40,82 44,81 46,77 C 52,66 64,48 77,33 C 83,26 89,20 93,15";

const CROSS_PATH_1 =
  "M 18,21 C 28,31 45,47 61,63 C 69,71 77,79 83,83";
const CROSS_PATH_1_2 =
  "M 20,23 C 30,33 47,49 63,65 C 71,73 79,81 85,85";
const CROSS_PATH_2 =
  "M 83,21 C 74,30 59,45 43,60 C 32,70 22,78 17,82";
const CROSS_PATH_2_2 =
  "M 85,23 C 76,32 61,47 45,62 C 34,72 24,80 19,84";

const COLORS = {
  check: "#15803d", // أخضر داكن (لون قلم/حبر)
  cross: "#b91c1c", // أحمر داكن (لون قلم/حبر)
};

// ─── مكوّنات React (SVG) للعرض الحي داخل النافذة ──────────────────────────────
export function HandDrawnCheck({ color = COLORS.check, className = "", style }) {
  return (
    <svg viewBox="0 0 100 100" className={className} style={style} fill="none">
      <path d={CHECK_PATH} stroke={color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d={CHECK_PATH_2} stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
    </svg>
  );
}

export function HandDrawnCross({ color = COLORS.cross, className = "", style }) {
  return (
    <svg viewBox="0 0 100 100" className={className} style={style} fill="none">
      <path d={CROSS_PATH_1} stroke={color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d={CROSS_PATH_1_2} stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
      <path d={CROSS_PATH_2} stroke={color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d={CROSS_PATH_2_2} stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
    </svg>
  );
}

export function HandDrawnSymbol({ symbol, className, style }) {
  return symbol === "cross"
    ? <HandDrawnCross className={className} style={style} />
    : <HandDrawnCheck className={className} style={style} />;
}

// ─── رسم الرمز على canvas (للحرق على المستند) ─────────────────────────────────
// يطابق تماماً مسارات الـ SVG لضمان تطابق المعاينة مع النتيجة النهائية.
export const renderHandDrawnToDataUrl = (symbol, size, color) => {
  const scale = 3;
  const s = Math.max(size || 70, 10);
  const w = s, h = s;
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  // نرسم في فضاء 100×100 ثم نحدّد الحجم بالـ scale على canvas
  const drawScale = w / 100;
  ctx.save();
  ctx.scale(drawScale, drawScale);
  const strokeColor = color || (symbol === "cross" ? COLORS.cross : COLORS.check);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = strokeColor;

  const stroke = (d, width, alpha) => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    const path = new Path2D(d);
    ctx.stroke(path);
  };

  if (symbol === "cross") {
    stroke(CROSS_PATH_1, 7, 1);
    stroke(CROSS_PATH_1_2, 3, 0.5);
    stroke(CROSS_PATH_2, 7, 1);
    stroke(CROSS_PATH_2_2, 3, 0.5);
  } else {
    stroke(CHECK_PATH, 7, 1);
    stroke(CHECK_PATH_2, 3, 0.5);
  }
  ctx.restore();
  return canvas.toDataURL("image/png");
};

// ─── رفع صورة الرمز المرسوم إلى التخزين ────────────────────────────────────────
export const uploadHandDrawnSymbol = async (symbol, size, color) => {
  const dataUrl = renderHandDrawnToDataUrl(symbol, size, color);
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], `symbol-${symbol}-${Date.now()}.png`, { type: "image/png" });
  const res = await base44.integrations.Core.UploadFile({ file });
  return res.file_url;
};