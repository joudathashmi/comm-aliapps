// يحوّل محتوى HTML (مثل نص بريد إلكتروني) إلى نص عربي مقروء بدون وسوم برمجية.

const decodeEntities = (str) => {
  if (!str) return "";
  const named = {
    "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"',
    "&apos;": "'", "&copy;": "©", "&reg;": "®", "&hellip;": "…",
    "&laquo;": "«", "&raquo;": "»", "&mdash;": "—", "&ndash;": "–",
    "&bull;": "•", "&rsquo;": "’", "&lsquo;": "‘", "&rdquo;": "”", "&ldquo;": "“",
  };
  return str
    .replace(/&#(\d+);/g, (m, code) => String.fromCharCode(parseInt(code, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (m, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&[a-zA-Z]+;/g, (m) => (m in named ? named[m] : m));
};

export function htmlToPlainText(html) {
  if (!html || typeof html !== "string") return "";
  let s = html;
  // إزالة_blocks غير المرئية بالكامل
  s = s.replace(/<style[\s\S]*?<\/style>/gi, " ");
  s = s.replace(/<script[\s\S]*?<\/script>/gi, " ");
  s = s.replace(/<head[\s\S]*?<\/head>/gi, " ");
  s = s.replace(/<title[\s\S]*?<\/title>/gi, " ");
  // تحويل وسوم الأسطر الجديد
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<\/(p|div|tr|li|h[1-6]|section|article|header|footer|table|ul|ol)>/gi, "\n");
  s = s.replace(/<li[^>]*>/gi, "• ");
  // إزالة باقي الوسوم
  s = s.replace(/<[^>]+>/g, "");
  // فك ترميز الكيانات
  s = decodeEntities(s);
  // توحيد المسافات والأسطر
  s = s.replace(/[ \t]+/g, " ");
  s = s.replace(/\n[ \t]+/g, "\n");
  s = s.replace(/[ \t]+\n/g, "\n");
  s = s.replace(/\n{3,}/g, "\n\n");
  return s.trim();
}

export const isHTML = (str) => /<[a-z][\s\S]*>/i.test(str || "");