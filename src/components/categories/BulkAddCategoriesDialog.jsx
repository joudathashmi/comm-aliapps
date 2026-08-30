import React, { useState, useMemo } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Layers, Trash2, ArrowLeftRight } from "lucide-react";
import { parsePastedNames, makeRowId } from "./categoryBulkUtils";

/**
 * نافذة إضافة دفعة واحدة من التصنيفات (type=category).
 * props:
 *  - entityName: "TemplateCategory" | "KnowledgeCategory"
 *  - queryKey: مصفوفة مفتاح الاستعلام للإبطال
 *  - companies, departments, categories: قوائم من الصفحة الأم
 */
export default function BulkAddCategoriesDialog({
  open, onOpenChange, entityName, queryKey, companies, departments, categories,
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [companyId, setCompanyId] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [rows, setRows] = useState([]);
  const [applyAllDeptId, setApplyAllDeptId] = useState("");
  const [saving, setSaving] = useState(false);

  const companyDeps = useMemo(
    () => departments.filter((d) => d.company_id === companyId),
    [departments, companyId]
  );

  const parentOptions = useMemo(
    () => categories.filter((c) => c.type === "category" && c.company_id === companyId),
    [categories, companyId]
  );

  const reset = () => {
    setCompanyId("");
    setPastedText("");
    setRows([]);
    setApplyAllDeptId("");
  };

  const handleParse = () => {
    const names = parsePastedNames(pastedText);
    setRows(names.map((name, i) => ({
      rowId: makeRowId(),
      name,
      department_id: "",
      parent_id: "",
      order: i,
    })));
  };

  const handleCompanyChange = (id) => {
    setCompanyId(id);
    setRows((rs) => rs.map((r) => ({ ...r, department_id: "", parent_id: "" })));
    setApplyAllDeptId("");
  };

  const updateRow = (rowId, patch) => {
    setRows((rs) => rs.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  };

  const removeRow = (rowId) => {
    setRows((rs) => rs.filter((r) => r.rowId !== rowId));
  };

  const applyDeptToAll = () => {
    if (!applyAllDeptId) return;
    setRows((rs) => rs.map((r) => ({ ...r, department_id: applyAllDeptId })));
  };

  const handleSave = async () => {
    if (!companyId) {
      toast({ title: "تنبيه", description: "اختر الشركة أولاً", variant: "destructive" });
      return;
    }
    const validRows = rows.filter((r) => r.name.trim() && r.department_id);
    if (validRows.length === 0) {
      toast({ title: "تنبيه", description: "أضف أسماء واختر قسم لكل صف", variant: "destructive" });
      return;
    }
    const company = companies.find((c) => c.id === companyId);
    const companyName = company?.name || company?.company_name || "";
    // احسب أعلى ترتيب موجود للتصنيفات في نفس الشركة لنضع الجديدة بعدها (في الأسفل)
    const sameCompanyOrders = categories
      .filter((c) => c.company_id === companyId)
      .map((c) => Number(c.order) || 0);
    const baseOrder = sameCompanyOrders.length > 0 ? Math.max(...sameCompanyOrders) + 1 : 0;
    const payload = validRows.map((r, i) => {
      const dept = departments.find((d) => d.id === r.department_id);
      return {
        name: r.name.trim(),
        type: "category",
        company_id: companyId,
        company_name: companyName,
        department_id: r.department_id,
        department_name: dept?.department_name_ar || "",
        parent_id: r.parent_id || null,
        order: baseOrder + i,
        icon: "",
        is_active: true,
      };
    });
    setSaving(true);
    try {
      await base44.entities[entityName].bulkCreate(payload);
      queryClient.invalidateQueries({ queryKey });
      toast({ title: "✓ تم الحفظ", description: `تمت إضافة ${payload.length} تصنيف` });
      reset();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "خطأ", description: e.message || "فشل الحفظ", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-3xl" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600" /> إضافة دفعة تصنيفات
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 py-2">
          {/* الشركة */}
          <div>
            <Label className="mb-1.5 block">الشركة *</Label>
            <select
              value={companyId}
              onChange={(e) => handleCompanyChange(e.target.value)}
              className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white focus:outline-none focus:border-blue-400 text-right"
            >
              <option value="">اختر الشركة</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name || c.company_name}</option>
              ))}
            </select>
          </div>

          {/* لصق الأسماء */}
          <div>
            <Label className="mb-1.5 block">الصق أسماء التصنيفات (سطر لكل اسم)</Label>
            <Textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={"مثال:\nنماذج الموارد البشرية\nنماذج المالية\nنماذج الإدارة"}
              rows={4}
              className="resize-y"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={handleParse}
              className="mt-2 h-8"
              disabled={!pastedText.trim()}
            >
              <ArrowLeftRight className="w-4 h-4 ml-1.5" /> تحويل إلى جدول
            </Button>
          </div>

          {/* جدول الصفوف */}
          {rows.length > 0 && (
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              {/* شريط "تعيين الكل لنفس القسم" */}
              {companyId && (
                <div className="flex items-center gap-2 p-2 bg-gray-50 border-b border-gray-200 flex-wrap">
                  <Label className="text-xs text-gray-600 shrink-0">تعيين الكل لنفس القسم:</Label>
                  <select
                    value={applyAllDeptId}
                    onChange={(e) => setApplyAllDeptId(e.target.value)}
                    className="h-8 px-2 border border-gray-200 rounded-md bg-white text-sm focus:outline-none focus:border-blue-400 text-right flex-1 min-w-[140px]"
                  >
                    <option value="">اختر القسم</option>
                    {companyDeps.map((d) => (
                      <option key={d.id} value={d.id}>{d.department_name_ar}</option>
                    ))}
                  </select>
                  <Button variant="outline" size="sm" onClick={applyDeptToAll} disabled={!applyAllDeptId} className="h-8">
                    تطبيق
                  </Button>
                </div>
              )}
              <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0">
                    <tr className="bg-gray-50 border-b-2 border-gray-200">
                      {["م", "اسم التصنيف", "القسم المرتبط", "التصنيف الأب", "إجراءات"].map((h, i) => (
                        <th key={i} className={`px-2 py-2 font-semibold text-gray-600 text-center border-l border-gray-200 last:border-l-0 ${i === 4 ? "sticky left-0 bg-gray-50 z-10" : ""}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={r.rowId} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="px-2 py-1.5 text-center text-gray-500 border-l border-gray-200">{i + 1}</td>
                        <td className="px-2 py-1.5 border-l border-gray-200">
                          <input
                            value={r.name}
                            onChange={(e) => updateRow(r.rowId, { name: e.target.value })}
                            className="w-full h-8 px-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:border-blue-400 text-right"
                          />
                        </td>
                        <td className="px-2 py-1.5 border-l border-gray-200">
                          <select
                            value={r.department_id}
                            onChange={(e) => updateRow(r.rowId, { department_id: e.target.value })}
                            className="w-full h-8 px-1 border border-gray-200 rounded-md bg-white text-sm focus:outline-none focus:border-blue-400 text-right"
                          >
                            <option value="">اختر</option>
                            {companyDeps.map((d) => (
                              <option key={d.id} value={d.id}>{d.department_name_ar}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-1.5 border-l border-gray-200">
                          <select
                            value={r.parent_id}
                            onChange={(e) => updateRow(r.rowId, { parent_id: e.target.value })}
                            className="w-full h-8 px-1 border border-gray-200 rounded-md bg-white text-sm focus:outline-none focus:border-blue-400 text-right"
                          >
                            <option value="">بدون (رئيسي)</option>
                            {parentOptions.map((c) => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-1.5 text-center sticky left-0 bg-white z-10">
                          <button onClick={() => removeRow(r.rowId)} className="p-1 rounded hover:bg-red-50 text-red-600" title="حذف الصف">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" className="h-10">إلغاء</Button>
          </DialogClose>
          <Button
            onClick={handleSave}
            disabled={saving || rows.length === 0}
            className="bg-blue-600 hover:bg-blue-700 text-white h-10"
          >
            <Layers className="w-4 h-4 ml-2" /> {saving ? "جاري الحفظ..." : `حفظ الدفعة (${rows.length})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}