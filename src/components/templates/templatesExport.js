import * as XLSX from "xlsx";
import { formatDate } from "@/components/utils/dateHelpers";

const STATUS_LABELS = {
  draft: "مسودة",
  pending_approval: "بانتظار الاعتماد",
  approved: "معتمد",
  archived: "مؤرشف",
  rejected: "مرفوض",
};

const TYPE_LABELS = {
  word: "Word",
  excel: "Excel",
  pdf: "PDF",
  image: "صورة",
  video: "فيديو",
  other: "أخرى",
};

/**
 * تصدير قائمة النماذج إلى ملف Excel.
 * @param {Array} templates قائمة النماذج المراد تصديرها
 * @param {Object} usersById خريطة المستخدمين لعرض أسماء العرض
 */
export function exportTemplatesToExcel(templates = [], usersById = {}) {
  const headers = [
    { label: "الرقم", key: "template_number" },
    { label: "اسم النموذج", key: "title" },
    { label: "الوصف", key: "description" },
    { label: "الشركة", key: "company_name" },
    { label: "القسم", key: "department_name" },
    { label: "التصنيف", key: "category_name" },
    { label: "الإصدار الحالي", key: "current_version" },
    { label: "نوع الملف", key: "file_type" },
    { label: "الحالة", key: "status" },
    { label: "المسؤول", key: "owner_name" },
    { label: "تاريخ الإضافة", key: "created_date" },
    { label: "آخر تحديث", key: "updated_date" },
  ];

  const rows = templates.map((t) => {
    const owner =
      (t.owner_id && usersById[t.owner_id]?.full_name) ||
      t.owner_name ||
      "-";
    return {
      template_number: t.template_number || "-",
      title: t.title || "-",
      description: t.description || "",
      company_name: t.company_name || "-",
      department_name: t.department_name || "-",
      category_name: t.category_name || "-",
      current_version: t.current_version || "-",
      file_type: TYPE_LABELS[t.file_type] || t.file_type || "-",
      status: STATUS_LABELS[t.status] || t.status || "-",
      owner_name: owner,
      created_date: t.created_date ? formatDate(t.created_date) : "-",
      updated_date: t.updated_date ? formatDate(t.updated_date) : "-",
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows, { header: headers.map((h) => h.label) });
  // عرض الأعمدة
  ws["!cols"] = headers.map((h) => ({ wch: Math.max(h.label.length * 2, 18) }));
  // تفعيل الاتجاه من اليمين لليسار
  if (!ws["!views"]) ws["!views"] = [{ RTL: true }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "النماذج");
  XLSX.writeFile(wb, `templates-${Date.now()}.xlsx`);
}