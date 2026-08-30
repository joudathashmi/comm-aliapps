import React, { useState, useMemo } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import {
  Building2, FolderTree, Tags, ShieldCheck, Send, Archive, Trash2, AlertTriangle,
} from "lucide-react";
import {
  applyBulkFieldEdit, bulkSubmitForApproval, bulkArchive, bulkDelete, previewBulkFieldEdit,
} from "./bulkEditTemplates";
import PermissionsPicker from "./PermissionsPicker";

const OPERATIONS = [
  { key: "department", label: "تغيير القسم", icon: Building2, color: "#2563eb" },
  { key: "category", label: "تغيير التصنيف", icon: FolderTree, color: "#0891b2" },
  { key: "permissions", label: "تغيير الصلاحيات", icon: ShieldCheck, color: "#7c3aed" },
  { key: "submit", label: "إرسال للاعتماد", icon: Send, color: "#d97706" },
  { key: "archive", label: "أرشفة", icon: Archive, color: "#6b7280" },
  { key: "delete", label: "حذف", icon: Trash2, color: "#dc2626" },
];

export default function BulkEditTemplatesDialog({
  open, onOpenChange, selectedTemplates = [], companies = [], allDepartments = [], categories = [], allUsers = [], user, queryClient, onDone,
}) {
  const { toast } = useToast();
  const [operation, setOperation] = useState("department");
  const [targetCompanyId, setTargetCompanyId] = useState("");
  const [targetDepartmentId, setTargetDepartmentId] = useState("");
  const [targetCategoryId, setTargetCategoryId] = useState("");
  const [perms, setPerms] = useState({ view: [], download: [], manage: [] });
  const [applying, setApplying] = useState(false);

  const targetDepartments = useMemo(
    () => allDepartments.filter((d) => d.company_id === targetCompanyId && d.is_active !== false),
    [allDepartments, targetCompanyId]
  );

  const targetCats = useMemo(
    () => categories.filter(
      (c) => c.type === "category" && c.company_id === targetCompanyId && c.is_active !== false
    ),
    [categories, targetCompanyId]
  );

  const preview = useMemo(() => previewBulkFieldEdit(selectedTemplates), [selectedTemplates]);

  const reset = () => {
    setOperation("department");
    setTargetCompanyId("");
    setTargetDepartmentId("");
    setTargetCategoryId("");
    setPerms({ view: [], download: [], manage: [] });
  };

  const canApply = () => {
    if (selectedTemplates.length === 0) return false;
    if (operation === "department" || operation === "category") return !!targetCompanyId && !!targetDepartmentId;
    if (operation === "category") return !!targetCategoryId;
    return true;
  };

  const handleApply = async () => {
    if (!canApply()) return;
    setApplying(true);
    try {
      if (operation === "delete") {
        if (!confirm(`تأكيد حذف ${selectedTemplates.length} نموذج؟ لا يمكن التراجع.`)) {
          setApplying(false);
          return;
        }
        const r = await bulkDelete(selectedTemplates, queryClient);
        toast({ title: "✓ تم الحذف", description: `تم حذف ${r.count} نموذج` });
      } else if (operation === "archive") {
        const r = await bulkArchive(selectedTemplates, queryClient);
        toast({
          title: r.count > 0 ? "✓ تمت الأرشفة" : "تنبيه",
          description: r.count > 0
            ? `تمت أرشفة ${r.count} نموذج${r.skipped > 0 ? ` (${r.skipped} غير معتمد — تُجُنّب)` : ""}`
            : "لا توجد نماذج معتمدة للا أرشفة",
        });
      } else if (operation === "submit") {
        const r = await bulkSubmitForApproval(selectedTemplates, user, queryClient);
        const total = r.draftsCount + r.approvedPendingCount;
        toast({
          title: total > 0 ? "✓ تم الإرسال" : "تنبيه",
          description: total > 0
            ? `تم إرسال ${total} نموذج للاعتماد${r.draftsCount ? ` (${r.draftsCount} مسودة)` : ""}${r.approvedPendingCount ? ` (${r.approvedPendingCount} بتعديلات معلّقة)` : ""}`
            : "لا توجد نماذج قابلة للإرسال (مسودات أو معتمدة بتعديلات معلّقة)",
        });
      } else {
        const company = companies.find((c) => c.id === targetCompanyId);
        const companyName = company?.name || company?.company_name || "";
        const dept = allDepartments.find((d) => d.id === targetDepartmentId);
        const deptName = dept?.department_name_ar || "";
        const cat = categories.find((c) => c.id === targetCategoryId);
        const catName = cat?.name || "";

        const changes = {};
        if (operation === "department") {
          changes.company_id = targetCompanyId;
          changes.company_name = companyName;
          changes.department_id = targetDepartmentId;
          changes.department_name = deptName;
        } else if (operation === "category") {
          changes.company_id = targetCompanyId;
          changes.company_name = companyName;
          changes.department_id = targetDepartmentId;
          changes.department_name = deptName;
          changes.category_id = targetCategoryId;
          changes.category_name = catName;
        } else if (operation === "permissions") {
          changes.view_user_ids = perms.view;
          changes.download_user_ids = perms.download;
          changes.manage_user_ids = perms.manage;
        }

        const r = await applyBulkFieldEdit(selectedTemplates, changes, user, queryClient);
        toast({
          title: "✓ تم التعديل",
          description: `${r.directCount} تحديث مباشر${r.pendingCount > 0 ? ` + ${r.pendingCount} حُفظ كمسودة صامتة (بانتظار الاعتماد)` : ""}`,
        });
      }
      reset();
      onOpenChange(false);
      onDone?.();
    } catch (e) {
      toast({ title: "خطأ", description: e.message || "فشل التعديل الجماعي", variant: "destructive" });
    } finally {
      setApplying(false);
    }
  };

  const renderInputs = () => {
    if (operation === "department" || operation === "category") {
      return (
        <div className="space-y-3">
          <div>
            <Label className="mb-1.5 block">الشركة *</Label>
            <select
              value={targetCompanyId}
              onChange={(e) => { setTargetCompanyId(e.target.value); setTargetDepartmentId(""); setTargetCategoryId(""); }}
              className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white focus:outline-none focus:border-blue-400 text-right"
            >
              <option value="">اختر الشركة</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name || c.company_name}</option>
              ))}
            </select>
          </div>
          <div>
            <Label className="mb-1.5 block">القسم *</Label>
            <select
              value={targetDepartmentId}
              onChange={(e) => { setTargetDepartmentId(e.target.value); setTargetCategoryId(""); }}
              disabled={!targetCompanyId}
              className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white focus:outline-none focus:border-blue-400 text-right disabled:bg-gray-50"
            >
              <option value="">اختر القسم</option>
              {targetDepartments.map((d) => (
                <option key={d.id} value={d.id}>{d.department_name_ar}</option>
              ))}
            </select>
          </div>
          {operation === "category" && (
            <div>
              <Label className="mb-1.5 block">التصنيف *</Label>
              <select
                value={targetCategoryId}
                onChange={(e) => setTargetCategoryId(e.target.value)}
                disabled={!targetDepartmentId}
                className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white focus:outline-none focus:border-blue-400 text-right disabled:bg-gray-50"
              >
                <option value="">اختر التصنيف</option>
                {targetCats.filter((c) => c.department_id === targetDepartmentId).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      );
    }
    if (operation === "permissions") {
      return (
        <div>
          <Label className="mb-1.5 block">الصلاحيات (استبدال كامل)</Label>
          <PermissionsPicker users={allUsers} value={perms} onChange={setPerms} />
        </div>
      );
    }
    if (operation === "submit") {
      const drafts = selectedTemplates.filter((t) => t.status === "draft").length;
      const approvedPending = selectedTemplates.filter((t) => t.status === "approved" && t.has_pending_version).length;
      const ineligible = selectedTemplates.length - drafts - approvedPending;
      return (
        <div className="space-y-2 text-sm">
          <p className="text-gray-600">سيتم إرسال النماذج التالية للاعتماد:</p>
          <ul className="list-disc pr-5 space-y-1 text-gray-600">
            {drafts > 0 && <li>{drafts} مسودة → تُرسل مباشرة للاعتماد.</li>}
            {approvedPending > 0 && <li>{approvedPending} معتمد بتعديلات معلّقة → يُنشأ إصدار معلّق ويُرسل.</li>}
            {ineligible > 0 && <li className="text-amber-600">{ineligible} غير قابلة للإرسال (تُتجاهل).</li>}
          </ul>
        </div>
      );
    }
    if (operation === "archive") {
      const approved = selectedTemplates.filter((t) => t.status === "approved").length;
      const skipped = selectedTemplates.length - approved;
      return (
        <div className="space-y-2 text-sm">
          <p className="text-gray-600">سيتم أرشفة النماذج المعتمدة فقط:</p>
          <p className="text-green-700 font-medium">{approved} معتمد → سيتمت أرشفته.</p>
          {skipped > 0 && <p className="text-amber-600">{skipped} غير معتمد → سيتم تجاوزه.</p>}
        </div>
      );
    }
    if (operation === "delete") {
      return (
        <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">
            سيتم حذف <strong>{selectedTemplates.length}</strong> نموذج نهائياً. لا يمكن التراجع عن هذا الإجراء.
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-2xl" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tags className="w-5 h-5 text-blue-600" /> تعديل جماعي ({selectedTemplates.length} نموذج)
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* اختيار العملية */}
          <div>
            <Label className="mb-1.5 block">نوع العملية</Label>
            <div className="grid grid-cols-3 gap-2">
              {OPERATIONS.map((op) => {
                const active = operation === op.key;
                const OpIcon = op.icon;
                return (
                  <button
                    key={op.key}
                    onClick={() => setOperation(op.key)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                      active ? "text-white border-transparent" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                    }`}
                    style={active ? { backgroundColor: op.color, borderColor: op.color } : {}}
                  >
                    <OpIcon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{op.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* المدخلات حسب العملية */}
          {renderInputs()}

          {/* ملخص المعاينة لتعديلات الحقول */}
          {(operation === "department" || operation === "category" || operation === "permissions") && (
            <div className="flex items-center gap-3 flex-wrap text-xs bg-gray-50 rounded-lg p-2.5 border border-gray-200">
              <span className="text-gray-600 font-medium">ملخص التطبيق:</span>
              <span className="px-2 py-1 rounded-md bg-blue-50 text-blue-700">{preview.directCount} تحديث مباشر</span>
              <span className="px-2 py-1 rounded-md bg-amber-50 text-amber-700" title="النماذج المعتمدة تُحفظ تعديلاتها كمسودة صامتة دون لمس النسخة المنشورة">
                {preview.pendingCount} مسودة صامتة (بانتظار الاعتماد)
              </span>
            </div>
          )}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" className="h-10">إلغاء</Button>
          </DialogClose>
          <Button
            onClick={handleApply}
            disabled={applying || !canApply()}
            className="h-10 text-white"
            style={{ backgroundColor: OPERATIONS.find((o) => o.key === operation)?.color || "#2563eb" }}
          >
            {applying ? "جاري التنفيذ..." : "تطبيق"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}