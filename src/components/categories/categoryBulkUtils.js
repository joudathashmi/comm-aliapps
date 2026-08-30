import * as XLSX from "xlsx";

/**
 * تصدير قائمة التصنيفات إلى ملف Excel.
 * @param {Array} categories - قائمة التصنيفات (type=category) المرئية
 * @param {string} fileName - اسم الملف
 */
export function exportCategoriesToExcel(categories, fileName = "categories.xlsx") {
  const rows = categories.map((c, i) => {
    const parent = c.parent_id ? categories.find((p) => p.id === c.parent_id) : null;
    return {
      "م": i + 1,
      "اسم التصنيف": c.name || "",
      "الشركة": c.company_name || "",
      "القسم المرتبط": c.department_name || "",
      "التصنيف الأب": parent ? parent.name : "",
      "ترتيب العرض": c.order || 0,
      "نشط": c.is_active !== false ? "نعم" : "لا",
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [
    { wch: 6 }, { wch: 30 }, { wch: 22 }, { wch: 22 }, { wch: 22 }, { wch: 12 }, { wch: 8 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "التصنيفات");
  XLSX.writeFile(wb, fileName);
}

/**
 * تحويل نص ملصق إلى صفوف أسماء (سطر = اسم)
 */
export function parsePastedNames(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

let _rowCounter = 0;
export function makeRowId() {
  _rowCounter += 1;
  return `r_${Date.now()}_${_rowCounter}`;
}