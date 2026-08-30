import { base44 } from "@/api/base44Client";

// ─── تحميل PDF.js ────────────────────────────────────────────────────────────
let pdfjsLibShared = null;
export const loadPdfJsLib = async () => {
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

// ─── رسم النص إلى صورة (canvas) ──────────────────────────────────────────────
// يدعم RTL، التفاف الأسطر، عريض/مائل/تحته خط، لون، نوع/حجم خط
export const renderTextToDataUrl = (p) => {
  const scale = 3;
  const w = Math.max(p.sigSize.w, 60);
  const h = Math.max(p.sigSize.h, 30);
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  ctx.fillStyle = p.color || "#111111";
  const fontSize = p.fontSize || 16;
  const fontFamily = p.fontFamily || "Arial";
  const weight = p.bold ? "bold" : "normal";
  const italic = p.italic ? "italic" : "normal";
  ctx.font = `${italic} ${weight} ${fontSize}px ${fontFamily}, Arial, sans-serif`;
  ctx.textBaseline = "top";
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  const text = p.text || "";
  const topOffset = p.topOffset || 0;
  const centerVertically = p.centerVertically === true;
  const maxWidth = w - 10;
  const lineHeight = fontSize * 1.35;
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; }
    else { line = test; }
  }
  if (line) lines.push(line);
  let y = centerVertically
    ? Math.max(4, (h - lines.length * lineHeight) / 2)
    : (topOffset + 4);
  for (const ln of lines) {
    ctx.fillText(ln, w / 2, y);
    if (p.underline) {
      const lw = ctx.measureText(ln).width;
      ctx.fillRect(w / 2 - lw / 2, y + fontSize * 0.92, lw, Math.max(1, fontSize / 14));
    }
    y += lineHeight;
    if (y > h) break;
  }
  return canvas.toDataURL("image/png");
};

// ─── رفع صورة النص إلى التخزين ───────────────────────────────────────────────
export const uploadTextImage = async (p) => {
  const dataUrl = renderTextToDataUrl(p);
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], `text-${Date.now()}.png`, { type: "image/png" });
  const res = await base44.integrations.Core.UploadFile({ file });
  return res.file_url;
};