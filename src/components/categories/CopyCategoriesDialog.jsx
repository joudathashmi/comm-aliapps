import React, { useState, useMemo } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Copy as CopyIcon, AlertTriangle, CheckCircle2 } from "lucide-react";

/**
 * نسخ تصنيفات شركة إلى شركة أخرى مع مطابقة الأقسام بالاسم.
 * props:
 *  - entityName: "TemplateCategory" | "KnowledgeCategory"
 *  - queryKey: مفتاح الاستعلام للإبطال
 *  - companies, departments, categories
 */
export default function CopyCategoriesDialog({
  open, onOpenChange, entityName, queryKey, companies, departments, categories,
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [sourceCompanyId, setSourceCompanyId] = useState("");
  const [targetCompanyId, setTargetCompanyId] = useState("");
  const [copying, setCopying] = useState(false);

  const sourceCategories = useMemo(
    () => categories.filter((c) => c.type === "category" && c.company_id === sourceCompanyId),
    [categories, sourceCompanyId]
  );

  const preview = useMemo(() => {
    if (!targetCompanyId) return [];
    const targetDeps = departments.filter((d) => d.company_id === targetCompanyId);
    return sourceCategories.map((c) => {
      const targetDept = targetDeps.find((d) => d.department_name_ar === c.department_name);
      return {
        id: c.id,
        name: c.name,
        sourceDept: c.department_name || "-",
        targetDeptId: targetDept?.id || "",
        targetDeptName: targetDept?.department_name_ar || "",
        hasMatch: !!targetDept,
        parent_id: c.parent_id,
        order: c.order,
        icon: c.icon,
        is_active: c.is_active,
      };
    });
  }, [sourceCategories, targetCompanyId, departments]);

  const matchCount = preview.filter((p) => p.hasMatch).length;
  const noMatchCount = preview.length - matchCount;

  const reset = () => {
    setSourceCompanyId("");
    setTargetCompanyId("");
  };

  const handleCopy = async () => {
    if (sourceCompanyId === targetCompanyId) {
      toast({ title: "تنبيه", description: "الشركتان متطابقتان", variant: "destructive" });
      return;
    }
    const copyable = preview.filter((p) => p.hasMatch);
    if (copyable.length === 0) {
      toast({ title: "تنبيه", description: "لا توجد أقسام مطابقة في الشركة الهدف", variant: "destructive" });
      return;
    }
    setCopying(true);
    try {
      const targetCompany = companies.find((c) => c.id === targetCompanyId);
      const targetCompanyName = targetCompany?.name || targetCompany?.company_name || "";

      // جلب التصنيفات الموجودة فعلاً في الشركة الهدف لتجنّب التكرار
      const existingTarget = await base44.entities[entityName].filter({
        company_id: targetCompanyId,
        type: "category",
      });
      const existingKeys = new Set(
        existingTarget.map((c) => `${c.name}|${c.department_id || ""}|${c.parent_id || ""}`)
      );

      const idMap = {}; // oldId -> newId
      // تعيين التصنيفات الموجودة مسبقاً في الهدف ضمن idMap (لربط الأبناء بشكل صحيح)
      const existingByName = {};
      existingTarget.forEach((c) => {
        const k = `${c.name}|${c.department_id || ""}|${c.parent_id || ""}`;
        existingByName[k] = c.id;
      });

      let remaining = [...copyable];
      let created = 0;
      let skipped = 0;

      while (remaining.length > 0) {
        // الصفوف الجاهزة: بدون أب، أو أبها صُنع بالفعل
        const ready = remaining.filter((r) => !r.parent_id || idMap[r.parent_id]);
        if (ready.length === 0) break; // أيتام (أبوهم ليس ضمن النسخ)

        // فصل المكرر عن الجديد
        const toCreate = [];
        const skippedNow = [];
        for (const r of ready) {
          const parentIdForTarget = r.parent_id ? idMap[r.parent_id] : null;
          const key = `${r.name}|${r.targetDeptId || ""}|${parentIdForTarget || ""}`;
          if (existingKeys.has(key) || existingByName[key]) {
            // موجود فعلاً - سجّل ربط الأب لتسلسل الأبناء
            const existingId = existingByName[key];
            if (existingId) idMap[r.id] = existingId;
            skippedNow.push(r);
          } else {
            toCreate.push(r);
          }
        }

        if (toCreate.length > 0) {
          const payload = toCreate.map((r) => {
            const dept = departments.find((d) => d.id === r.targetDeptId);
            return {
              name: r.name,
              type: "category",
              company_id: targetCompanyId,
              company_name: targetCompanyName,
              department_id: r.targetDeptId,
              department_name: dept?.department_name_ar || r.sourceDept || "",
              parent_id: r.parent_id ? idMap[r.parent_id] : null,
              order: r.order || 0,
              icon: r.icon || "",
              is_active: r.is_active !== false,
            };
          });
          const createdRecords = await base44.entities[entityName].bulkCreate(payload);
          createdRecords.forEach((rec, i) => {
            const r = toCreate[i];
            idMap[r.id] = rec.id;
            const key = `${r.name}|${r.targetDeptId || ""}|${r.parent_id ? idMap[r.parent_id] : ""}`;
            existingKeys.add(key);
            existingByName[key] = rec.id;
          });
          created += toCreate.length;
        }
        skipped += skippedNow.length;
        remaining = remaining.filter((r) => !ready.includes(r));
      }

      queryClient.invalidateQueries({ queryKey });
      toast({
        title: "✓ تم النسخ",
        description: `تم نسخ ${created} تصنيف${skipped > 0 ? `، تخطّي ${skipped} موجودة مسبقاً` : ""}${noMatchCount > 0 ? ` (${noMatchCount} بدون قسم مطابق)` : ""}`,
      });
      reset();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "خطأ", description: e.message || "فشل النسخ", variant: "destructive" });
    } finally {
      setCopying(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-2xl" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CopyIcon className="w-5 h-5 text-blue-600" /> نسخ التصنيفات لشركة أخرى
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1.5 block">الشركة المصدر *</Label>
              <select
                value={sourceCompanyId}
                onChange={(e) => setSourceCompanyId(e.target.value)}
                className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white focus:outline-none focus:border-blue-400 text-right"
              >
                <option value="">اختر الشركة المصدر</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>{c.name || c.company_name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label className="mb-1.5 block">الشركة الهدف *</Label>
              <select
                value={targetCompanyId}
                onChange={(e) => setTargetCompanyId(e.target.value)}
                className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white focus:outline-none focus:border-blue-400 text-right"
              >
                <option value="">اختر الشركة الهدف</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>{c.name || c.company_name}</option>
                ))}
              </select>
            </div>
          </div>

          {sourceCompanyId && targetCompanyId && (
            <>
              {/* ملخص */}
              <div className="flex items-center gap-3 flex-wrap text-sm">
                <span className="px-3 py-1.5 rounded-md bg-blue-50 text-blue-700 inline-flex items-center gap-1.5">
                  <CopyIcon className="w-4 h-4" /> {sourceCategories.length} تصنيف للمصدر
                </span>
                <span className="px-3 py-1.5 rounded-md bg-green-50 text-green-700 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> {matchCount} قسم مطابق
                </span>
                {noMatchCount > 0 && (
                  <span className="px-3 py-1.5 rounded-md bg-amber-50 text-amber-700 inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> {noMatchCount} بدون قسم مطابق (سيُتجاهل)
                  </span>
                )}
              </div>

              {/* جدول المعاينة */}
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0">
                      <tr className="bg-gray-50 border-b-2 border-gray-200">
                        {["م", "اسم التصنيف", "القسم (المصدر)", "القسم (الهدف)", "الحالة"].map((h, i) => (
                          <th key={i} className="px-2 py-2 font-semibold text-gray-600 text-center border-l border-gray-200 last:border-l-0">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.length === 0 && (
                        <tr><td colSpan={5} className="text-center py-6 text-gray-400">لا توجد تصنيفات في المصدر</td></tr>
                      )}
                      {preview.map((p, i) => (
                        <tr key={p.id} className="border-b border-gray-100 hover:bg-gray-50">
                          <td className="px-2 py-2 text-center text-gray-500 border-l border-gray-200">{i + 1}</td>
                          <td className="px-2 py-2 text-center font-medium text-gray-800 border-l border-gray-200">{p.name}</td>
                          <td className="px-2 py-2 text-center text-gray-600 border-l border-gray-200">{p.sourceDept}</td>
                          <td className="px-2 py-2 text-center text-gray-600 border-l border-gray-200">{p.targetDeptName || "-"}</td>
                          <td className="px-2 py-2 text-center border-l border-gray-200">
                            {p.hasMatch ? (
                              <span className="px-2 py-0.5 rounded-md text-xs bg-green-50 text-green-700">مطابق</span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md text-xs bg-amber-50 text-amber-700">لا يوجد قسم</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <p className="text-xs text-gray-500">
                يتم نسخ التصنيفات مع الحفاظ على التسلسل (الأب-الابن)، ويتم ربط كل تصنيف بالقسم المطابق في الشركة الهدف بالاسم.
              </p>
            </>
          )}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" className="h-10">إلغاء</Button>
          </DialogClose>
          <Button
            onClick={handleCopy}
            disabled={copying || !sourceCompanyId || !targetCompanyId || matchCount === 0}
            className="bg-blue-600 hover:bg-blue-700 text-white h-10"
          >
            <CopyIcon className="w-4 h-4 ml-2" /> {copying ? "جاري النسخ..." : `نسخ (${matchCount})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}