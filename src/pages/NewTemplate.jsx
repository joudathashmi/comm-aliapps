import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight, Save, Send, Upload, FileText, Plus, X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import AttachmentBox, { detectFileType } from "@/components/templates/AttachmentBox";
import PermissionsPicker from "@/components/templates/PermissionsPicker";
import CompanySelect from "@/components/templates/CompanySelect";
import { saveTemplate } from "@/components/templates/templateSave";

export default function NewTemplate() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("edit");
  const isEdit = !!editId;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [user, setUser] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    title: "",
    template_number: "",
    description: "",
    company_id: "",
    company_name: "",
    department_id: "",
    department_name: "",
    category_id: "",
    keywords: "",
    current_file_url: "",
    current_file_name: "",
    file_type: "",
    current_version: "1.0",
  });
  const [permissions, setPermissions] = React.useState({ view: [], download: [], manage: [] });
  const [uploading, setUploading] = React.useState(false);

  React.useEffect(() => {
    base44.auth.me().then((u) => {
      setUser(u);
      if (u) setForm((f) => ({ ...f }));
    }).catch(() => {});
  }, []);

  const { data: categories = [] } = useQuery({
    queryKey: ["template-categories"],
    queryFn: () => base44.entities.TemplateCategory.list("order"),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ["companies-list-newtemplate"],
    queryFn: () => base44.entities.Company.list("created_date"),
  });

  const { data: allDepartments = [] } = useQuery({
    queryKey: ["departments-list-newtemplate"],
    queryFn: () => base44.entities.Department.list("created_date"),
  });

  // أقسام الشركة المختارة فقط
  const companyDepartments = React.useMemo(() => {
    if (!form.company_id) return [];
    return allDepartments.filter((d) => d.company_id === form.company_id && d.is_active !== false);
  }, [allDepartments, form.company_id]);

  // التصنيفات الفرعية التابعة للقسم المختار فقط
  const departmentCategories = React.useMemo(() => {
    if (!form.department_name) return [];
    return categories.filter(
      (c) => c.type === "category" && c.department_name === form.department_name && c.is_active !== false
    );
  }, [categories, form.department_name]);

  const { data: allUsers = [] } = useQuery({
    queryKey: ["all-users-templates"],
    queryFn: async () => {
      try {
        const res = await base44.functions.invoke("getAllUsers");
        return res.data?.users || [];
      } catch { return []; }
    },
  });

  const { data: existing } = useQuery({
    queryKey: ["template-edit", editId],
    queryFn: () => base44.entities.Template.get(editId),
    enabled: !!editId,
  });

  React.useEffect(() => {
    if (existing) {
      // عند وجود تعديلات معلّقة محفوظة كمسودة على نموذج معتمد، نحمّلها لمتابعة التحرير
      const p = existing.has_pending_version ? existing : null;
      setForm({
        title: (p && p.pending_title) ? p.pending_title : (existing.title || ""),
        template_number: existing.template_number || "",
        description: (p && p.pending_description != null) ? p.pending_description : (existing.description || ""),
        company_id: (p && p.pending_company_id) ? p.pending_company_id : (existing.company_id || ""),
        company_name: (p && p.pending_company_name) ? p.pending_company_name : (existing.company_name || ""),
        department_id: (p && p.pending_department_id) ? p.pending_department_id : (existing.department_id || ""),
        department_name: (p && p.pending_department_name) ? p.pending_department_name : (existing.department_name || ""),
        category_id: (p && p.pending_category_id != null) ? p.pending_category_id : (existing.category_id || ""),
        keywords: ((p && p.pending_keywords) ? p.pending_keywords : (existing.keywords || [])).join(", "),
        current_file_url: (p && p.pending_file_url) ? p.pending_file_url : (existing.current_file_url || ""),
        current_file_name: (p && p.pending_file_name) ? p.pending_file_name : (existing.current_file_name || ""),
        file_type: (p && p.pending_file_type) ? p.pending_file_type : (existing.file_type || ""),
        current_version: existing.current_version || "1.0",
      });
      setPermissions({
        view: (p && p.pending_view_user_ids) ? p.pending_view_user_ids : (existing.view_user_ids || []),
        download: (p && p.pending_download_user_ids) ? p.pending_download_user_ids : (existing.download_user_ids || []),
        manage: (p && p.pending_manage_user_ids) ? p.pending_manage_user_ids : (existing.manage_user_ids || []),
      });
    }
  }, [existing]);

  const filteredCategories = categories.filter(
    (c) => c.type === "category" && c.department_name === form.department_name
  );

  const handleUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const type = detectFileType(file.name);
      setForm((f) => ({
        ...f,
        current_file_url: file_url,
        current_file_name: file.name,
        file_type: type,
      }));
      toast({ title: "تم رفع الملف بنجاح" });
    } catch (e) {
      toast({ title: "خطأ في رفع الملف", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (submitForApproval = false) => {
    if (!form.title.trim()) {
      toast({ title: "يرجى إدخال اسم النموذج", variant: "destructive" });
      return;
    }
    if (!form.company_id) {
      toast({ title: "يرجى اختيار الشركة", variant: "destructive" });
      return;
    }
    if (!form.department_name) {
      toast({ title: "يرجى اختيار القسم", variant: "destructive" });
      return;
    }
    if (!form.current_file_url) {
      toast({ title: "يرجى رفع ملف النموذج", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { message } = await saveTemplate({
        form, permissions, categories, user,
        isEdit, editId, existing, submitForApproval, queryClient,
      });
      toast({ title: message });
      navigate(createPageUrl("TemplatesList"));
    } catch (e) {
      toast({ title: "خطأ في الحفظ: " + (e.message || ""), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex items-center gap-3 mb-6">
        <Button variant="outline" onClick={() => navigate(createPageUrl("TemplatesList"))} className="h-10">
          <ArrowRight className="w-5 h-5 ml-2" /> عودة
        </Button>
        <h1 className="text-xl font-bold text-gray-800">
          {isEdit ? "تعديل النموذج" : "نموذج جديد"}
        </h1>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-5 space-y-5">
        {/* البيانات الأساسية */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label className="mb-1.5 block">اسم النموذج *</Label>
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="أدخل اسم النموذج"
              className="h-10"
            />
          </div>
          <div>
            <Label className="mb-1.5 block">رقم النموذج</Label>
            <Input
              value={form.template_number}
              onChange={(e) => setForm({ ...form, template_number: e.target.value })}
              placeholder="أدخل رقم النموذج (إن ترك فارغاً يُولّد تلقائياً)"
              className="h-10"
            />
          </div>
          <div>
            <Label className="mb-1.5 block">الشركة *</Label>
            <CompanySelect
              companies={companies}
              value={form.company_id}
              onChange={(c) =>
                setForm({ ...form, company_id: c.id, company_name: c.company_name || "", department_id: "", department_name: "", category_id: "" })
              }
              placeholder="اختر الشركة"
            />
          </div>
          <div>
            <Label className="mb-1.5 block">القسم *</Label>
            <select
              value={form.department_id}
              onChange={(e) => {
                const d = companyDepartments.find((x) => x.id === e.target.value);
                setForm({ ...form, department_id: e.target.value, department_name: d?.department_name_ar || "", category_id: "" });
              }}
              disabled={!form.company_id}
              className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white focus:outline-none focus:border-blue-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
            >
              <option value="">{form.company_id ? "اختر القسم" : "اختر الشركة أولاً"}</option>
              {companyDepartments.map((d) => (
                <option key={d.id} value={d.id}>{d.department_name_ar}</option>
              ))}
            </select>
          </div>
          <div>
            <Label className="mb-1.5 block">التصنيف الفرعي</Label>
            <select
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              disabled={!form.department_name}
              className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white focus:outline-none focus:border-blue-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
            >
              <option value="">بدون تصنيف</option>
              {departmentCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <Label className="mb-1.5 block">الإصدار (تلقائي)</Label>
            <Input
              value={isEdit ? (form.current_version || "1.0") : "1.0"}
              disabled
              className="h-10 bg-gray-50 text-gray-500 cursor-not-allowed"
            />
          </div>
          <div>
            <Label className="mb-1.5 block">الكلمات المفتاحية (مفصولة بفاصلة)</Label>
            <Input
              value={form.keywords}
              onChange={(e) => setForm({ ...form, keywords: e.target.value })}
              placeholder="عقد, اتفاقية, نموذج"
              className="h-10"
            />
          </div>
          <div className="md:col-span-2">
            <Label className="mb-1.5 block">الوصف</Label>
            <Textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="وصف النموذج"
              rows={3}
            />
          </div>
        </div>

        {/* رفع الملف */}
        <div>
          <Label className="mb-1.5 block">ملف النموذج *</Label>
          <div className="flex items-stretch rounded-lg border border-gray-200 overflow-hidden bg-white">
            {/* معاينة */}
            <div className="flex items-center gap-2 px-3 py-2 flex-1 min-w-0">
              <div className="w-9 h-9 rounded-md bg-blue-50 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-blue-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-800 truncate">
                  {form.current_file_name || "لم يتم رفع ملف"}
                </p>
                {form.current_file_name && <p className="text-xs text-gray-400">{form.file_type}</p>}
              </div>
            </div>
            <div className="flex items-stretch">
              <label className="flex items-center justify-center px-4 hover:bg-blue-50 transition-colors border-r border-gray-200 cursor-pointer">
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => handleUpload(e.target.files[0])}
                  disabled={uploading}
                />
                <Upload className="w-4 h-4 text-blue-600 ml-2" />
                <span className="text-sm text-blue-600 font-medium">
                  {uploading ? "جاري الرفع..." : "رفع ملف"}
                </span>
              </label>
              {form.current_file_url && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, current_file_url: "", current_file_name: "", file_type: "" })}
                  className="flex items-center justify-center px-3 hover:bg-red-50 transition-colors border-r border-gray-200"
                  title="إزالة"
                >
                  <X className="w-4 h-4 text-red-600" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* الصلاحيات */}
        <div>
          <Label className="mb-1.5 block">الصلاحيات (تعيين يدوي لكل مستخدم)</Label>
          <PermissionsPicker users={allUsers} value={permissions} onChange={setPermissions} />
        </div>

        {/* أزرار الحفظ */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
          <Button
            variant="outline"
            onClick={() => navigate(createPageUrl("TemplatesList"))}
            className="h-10"
          >
            إلغاء
          </Button>
          <Button
            onClick={() => handleSave(false)}
            disabled={saving || uploading}
            className="h-10 bg-gray-700 hover:bg-gray-800 text-white"
          >
            <Save className="w-4 h-4 ml-2" /> حفظ كمسودة
          </Button>
          <Button
            onClick={() => handleSave(true)}
            disabled={saving || uploading}
            className="h-10 bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Send className="w-4 h-4 ml-2" /> إرسال للاعتماد
          </Button>
        </div>
      </div>
    </div>
  );
}