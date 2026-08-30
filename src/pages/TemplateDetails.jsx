import React from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight, Download, Eye, Upload, CheckCircle2, XCircle, Clock,
  History, FileText, ShieldCheck, Lock, Star, ArrowUpCircle, Ban, Pencil, PanelRightOpen, FileEdit
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { formatDateTime, formatDate } from "@/components/utils/dateHelpers";
import AttachmentBox, { detectFileType, getTypeMeta } from "@/components/templates/AttachmentBox";
import PermissionsPicker from "@/components/templates/PermissionsPicker";
import { downloadFile } from "@/components/utils/downloadFile";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogFooter, AlertDialogTitle, AlertDialogDescription, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";
import useHasPermission from "@/hooks/useHasPermission";
import NewTemplateSlidePanel from "@/components/templates/NewTemplateSlidePanel";

const STATUS_META = {
  draft: { label: "مسودة", color: "#64748b", bg: "#f1f5f9", icon: FileText },
  pending_approval: { label: "بانتظار الاعتماد", color: "#d97706", bg: "#fffbeb", icon: Clock },
  approved: { label: "معتمد", color: "#16a34a", bg: "#f0fdf4", icon: CheckCircle2 },
  archived: { label: "مؤرشف", color: "#7c3aed", bg: "#f5f3ff", icon: Lock },
  rejected: { label: "مرفوض", color: "#dc2626", bg: "#fef2f2", icon: XCircle },
};

const FILE_TYPE_LABELS = {
  word: { label: "Word", color: "#2563eb", bg: "#eff6ff" },
  excel: { label: "Excel", color: "#16a34a", bg: "#f0fdf4" },
  pdf: { label: "PDF", color: "#dc2626", bg: "#fef2f2" },
  image: { label: "صورة", color: "#7c3aed", bg: "#f5f3ff" },
  video: { label: "فيديو", color: "#ea580c", bg: "#fff7ed" },
  other: { label: "أخرى", color: "#64748b", bg: "#f1f5f9" },
};

const ACTION_LABELS = {
  created: "إنشاء", viewed: "مشاهدة", downloaded: "تنزيل", edited: "تعديل",
  version_uploaded: "رفع إصدار", approved: "اعتماد", rejected: "رفض",
  deleted: "حذف", archived: "أرشفة", permission_changed: "تغيير صلاحية",
};

export default function TemplateDetails({ templateId }) {
  const [searchParams] = useSearchParams();
  const id = templateId || searchParams.get("id");
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [user, setUser] = React.useState(null);
  const [activeTab, setActiveTab] = React.useState("info");
  const [versionTab, setVersionTab] = React.useState("pending");
  const [approvalComment, setApprovalComment] = React.useState("");
  const [newVersionFile, setNewVersionFile] = React.useState(null);
  const [newVersionReason, setNewVersionReason] = React.useState("");
  const [uploadingVersion, setUploadingVersion] = React.useState(false);
  const [previewVersion, setPreviewVersion] = React.useState(null);
  const [confirmSendApproval, setConfirmSendApproval] = React.useState(false);
  const [showEditPanel, setShowEditPanel] = React.useState(false);

  React.useEffect(() => { base44.auth.me().then(setUser).catch(() => {}); }, []);

  const { hasPermission } = useHasPermission();

  const { data: template, isLoading } = useQuery({
    queryKey: ["template", id],
    queryFn: () => base44.entities.Template.get(id),
    enabled: !!id,
  });

  const { data: versions = [] } = useQuery({
    queryKey: ["template-versions", id],
    queryFn: () => base44.entities.TemplateVersion.filter({ template_id: id }, "-uploaded_date"),
    enabled: !!id,
  });

  const { data: logs = [] } = useQuery({
    queryKey: ["template-logs", id],
    queryFn: () => base44.entities.TemplateLog.filter({ template_id: id }, "-timestamp"),
    enabled: !!id,
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ["all-users-templates"],
    queryFn: async () => {
      try { const res = await base44.functions.invoke("getAllUsers"); return res.data?.users || []; }
      catch { return []; }
    },
  });

  const usersById = React.useMemo(() => {
    const m = {};
    allUsers.forEach((u) => { m[u.id] = u; });
    return m;
  }, [allUsers]);

  const { data: approvals = [] } = useQuery({
    queryKey: ["template-approvals", id],
    queryFn: () => base44.entities.TemplateApproval.filter({ template_id: id }, "level"),
    enabled: !!id,
  });

  const isAdmin = user?.role === "admin";
  const canApproveTemplates = isAdmin || hasPermission('templates_approve');
  const canManage = isAdmin || (template && (template.manage_user_ids || []).includes(user?.id));
  const canDownload = isAdmin || (template && (template.download_user_ids || []).includes(user?.id));
  const canDownloadArchived = isAdmin || hasPermission('templates_download_archived');
  const canDelete = isAdmin || hasPermission('templates_delete');

  // تحديد ما إذا كان يُسمح بتنزيل إصدار معين:
  // - الإصدار يُعتبر "مؤرشف" إذا كان is_archived=true أو إذا كانت حالة النموذج نفسه "archived"
  // - الإصدار المؤرشف يتطلب صلاحية templates_download_archived
  // - الإصدار المعتمد غير المؤرشف يتطلب أن يكون المستخدم ضمن download_user_ids
  const canDownloadVersion = (v) => {
    if (!v || !v.file_url) return false;
    const isArchived = v.is_archived === true || template?.status === "archived";
    if (isArchived) return canDownloadArchived;
    return v.approval_status === "approved" && canDownload;
  };

  const logAction = async (action_type, details = "") => {
    if (!template || !user) return;
    try {
      await base44.entities.TemplateLog.create({
        template_id: template.id,
        template_number: template.template_number,
        template_title: template.title,
        action_type,
        user_id: user.id,
        user_name: user.full_name || user.email,
        user_email: user.email,
        details,
        timestamp: new Date().toISOString(),
      });
    } catch {}
  };

  // تسجيل مشاهدة عند فتح الصفحة
  React.useEffect(() => {
    if (template && user) {
      logAction("viewed", "فتح صفحة التفاصيل");
      base44.entities.Template.update(template.id, { view_count: (template.view_count || 0) + 1 }).catch(() => {});
      queryClient.invalidateQueries(["templates-list"]);
    }
  }, [template?.id, user?.id]);

  const handleDownload = async () => {
    const allowed = (template.status === "approved" && canDownload) || (template.status === "archived" && canDownloadArchived);
    if (!allowed) { toast({ title: "ليست لديك صلاحية التنزيل", variant: "destructive" }); return; }
    logAction("downloaded", template.current_file_name);
    base44.entities.Template.update(template.id, { download_count: (template.download_count || 0) + 1 }).catch(() => {});
    if (template.current_file_url) {
      downloadFile(template.current_file_url, template.current_file_name);
    }
  };

  const handleApprove = async (approved) => {
    if (!template) return;
    try {
      // الإصدار قيد الاعتماد: نعتمد أولاً على علم has_pending_version وحقول النموذج للموثوقية
      let pendingVersion = null;
      if (template.has_pending_version) {
        pendingVersion =
          versions.find((v) => v.version_number === template.pending_version_number && v.file_url === template.pending_file_url) ||
          versions.find((v) => v.file_url === template.pending_file_url) ||
          versions.find((v) => v.approval_status === "pending");
      } else {
        pendingVersion = versions.find((v) => v.approval_status === "pending");
      }
      if (!pendingVersion) {
        // قد تكون قائمة الإصدارات قديمة — أعد الجلب ثم أعد المحاولة
        await queryClient.refetchQueries({ queryKey: ["template-versions", id] });
        const refreshed = queryClient.getQueryData(["template-versions", id]) || [];
        pendingVersion = template.has_pending_version
          ? (refreshed.find((v) => v.version_number === template.pending_version_number && v.file_url === template.pending_file_url) ||
             refreshed.find((v) => v.file_url === template.pending_file_url) ||
             refreshed.find((v) => v.approval_status === "pending"))
          : refreshed.find((v) => v.approval_status === "pending");
      }
      if (!pendingVersion) {
        // حالة معطوبة: النموذج قيد الاعتماد بلا إصدار قيد الانتظار — استعادة آخر إصدار معتمد
        const refreshedVersions = queryClient.getQueryData(["template-versions", id]) || versions;
        const lastApproved = [...refreshedVersions]
          .filter((v) => v.approval_status === "approved")
          .sort((a, b) => new Date(b.uploaded_date) - new Date(a.uploaded_date))[0];
        if (lastApproved) {
          for (const v of refreshedVersions) {
            if (v.id !== lastApproved.id && v.is_current) {
              await base44.entities.TemplateVersion.update(v.id, { is_current: false });
            }
          }
          await base44.entities.TemplateVersion.update(lastApproved.id, { is_current: true, is_archived: false });
          await base44.entities.Template.update(template.id, {
            status: "approved",
            current_version: lastApproved.version_number,
            current_file_url: lastApproved.file_url,
            current_file_name: lastApproved.file_name,
            file_type: lastApproved.file_type,
            has_pending_version: false,
            pending_version_number: "",
            pending_file_url: "",
            pending_file_name: "",
            pending_file_type: "",
            pending_uploaded_date: null,
            pending_title: "",
            pending_description: "",
            pending_keywords: [],
            pending_company_id: "",
            pending_company_name: "",
            pending_department_id: "",
            pending_department_name: "",
            pending_category_id: "",
            pending_category_name: "",
            pending_view_user_ids: [],
            pending_download_user_ids: [],
            pending_manage_user_ids: [],
            rejection_reason: "",
            approved_date: template.approved_date || new Date().toISOString(),
          });
          await logAction("approved", "استعادة آخر إصدار معتمد بعد حالة معطوبة");
          await base44.entities.TemplateApproval.create({
            template_id: template.id,
            template_number: template.template_number,
            template_title: template.title,
            approver_email: user.email,
            approver_name: user.display_name || user.full_name || user.email,
            level: 1,
            status: "approved",
            comment: approved ? approvalComment : "استعادة تلقائية بعد حالة معطوبة",
            action_date: new Date().toISOString(),
            submitted_date: template.submitted_for_approval_date,
          });
          queryClient.invalidateQueries(["template", id]);
          queryClient.invalidateQueries(["template-versions", id]);
          queryClient.invalidateQueries(["template-approvals", id]);
          queryClient.invalidateQueries(["templates-list"]);
          toast({ title: "تمت استعادة آخر إصدار معتمد واعتماد النموذج" });
          setApprovalComment("");
          return;
        }
        toast({ title: "لا يوجد إصدار قيد الاعتماد", variant: "destructive" });
        return;
      }
      // الإصدار المعتمد الحالي (إن وُجد) — يبقى متاحاً عند رفض الإصدار الجديد
      const currentApproved = versions.find((v) => v.is_current && v.id !== pendingVersion.id && v.approval_status === "approved");

      await base44.entities.TemplateVersion.update(pendingVersion.id, {
        approval_status: approved ? "approved" : "rejected",
      });

      let templateUpdate = {
        rejection_reason: approved ? "" : approvalComment,
        has_pending_version: false,
        pending_version_number: "",
        pending_file_url: "",
        pending_file_name: "",
        pending_file_type: "",
        pending_uploaded_date: null,
        // مسح البيانات الوصفية المعلّقة بعد البتّ
        pending_title: "",
        pending_description: "",
        pending_keywords: [],
        pending_company_id: "",
        pending_company_name: "",
        pending_department_id: "",
        pending_department_name: "",
        pending_category_id: "",
        pending_category_name: "",
        pending_view_user_ids: [],
        pending_download_user_ids: [],
        pending_manage_user_ids: [],
      };

      if (approved) {
        // أرشفة الإصدار المعتمد السابق وترقية الإصدار الجديد إلى الحالي
        if (currentApproved) {
          await base44.entities.TemplateVersion.update(currentApproved.id, { is_current: false, is_archived: true });
        }
        await base44.entities.TemplateVersion.update(pendingVersion.id, { is_current: true, is_archived: false });
        templateUpdate.status = "approved";
        templateUpdate.approved_date = new Date().toISOString();
        templateUpdate.current_version = pendingVersion.version_number;
        templateUpdate.current_file_url = pendingVersion.file_url;
        templateUpdate.current_file_name = pendingVersion.file_name;
        templateUpdate.file_type = pendingVersion.file_type;
        // تطبيق البيانات الوصفية المعدّلة (إن وُجدت) على النموذج
        if (template.pending_title) templateUpdate.title = template.pending_title;
        if (template.pending_description != null) templateUpdate.description = template.pending_description;
        if (Array.isArray(template.pending_keywords) && template.pending_keywords.length) templateUpdate.keywords = template.pending_keywords;
        if (template.pending_company_id) templateUpdate.company_id = template.pending_company_id;
        if (template.pending_company_name) templateUpdate.company_name = template.pending_company_name;
        if (template.pending_department_id) templateUpdate.department_id = template.pending_department_id;
        if (template.pending_department_name) templateUpdate.department_name = template.pending_department_name;
        if (template.pending_category_id != null) templateUpdate.category_id = template.pending_category_id;
        if (template.pending_category_name) templateUpdate.category_name = template.pending_category_name;
        if (Array.isArray(template.pending_view_user_ids)) templateUpdate.view_user_ids = template.pending_view_user_ids;
        if (Array.isArray(template.pending_download_user_ids)) templateUpdate.download_user_ids = template.pending_download_user_ids;
        if (Array.isArray(template.pending_manage_user_ids)) templateUpdate.manage_user_ids = template.pending_manage_user_ids;
      } else {
        if (currentApproved) {
          // نموذج معتمد: الإصدار الجديد مرفوض، يبقى المعتمد كما هو
          templateUpdate.status = "approved";
          templateUpdate.approved_date = template.approved_date;
        } else {
          // لا يوجد إصدار معتمد سابق: يُرفض الإصدار فقط ويعود النموذج إلى مسودة مع الإبقاء على الملف
          templateUpdate.status = "draft";
          templateUpdate.submitted_for_approval_date = null;
        }
      }

      await base44.entities.Template.update(template.id, templateUpdate);
      await base44.entities.TemplateApproval.create({
        template_id: template.id,
        template_number: template.template_number,
        template_title: template.title,
        approver_email: user.email,
        approver_name: user.display_name || user.full_name || user.email,
        level: 1,
        status: approved ? "approved" : "rejected",
        comment: approvalComment,
        action_date: new Date().toISOString(),
        submitted_date: template.submitted_for_approval_date,
      });
      await logAction(approved ? "approved" : "rejected", approvalComment);
      queryClient.invalidateQueries(["template", id]);
      queryClient.invalidateQueries(["template-approvals", id]);
      queryClient.invalidateQueries(["template-versions", id]);
      queryClient.invalidateQueries(["templates-list"]);
      toast({ title: approved ? "تم اعتماد الإصدار الجديد" : (currentApproved ? "تم رفض الإصدار الجديد — الإصدار المعتمد السابق لا يزال سارياً" : "تم رفض الإصدار — عاد النموذج إلى مسودة") });
      setApprovalComment("");
    } catch (e) {
      toast({ title: "خطأ", variant: "destructive" });
    }
  };

  const handleUploadVersion = async () => {
    if (!newVersionFile) { toast({ title: "يرجى اختيار ملف", variant: "destructive" }); return; }
    setUploadingVersion(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file: newVersionFile });
      const fileType = detectFileType(newVersionFile.name);
      // الإصدار الجديد
      const newVersionNum = template.current_version || "1.0";
      const parts = newVersionNum.split(".");
      const nextNum = `${parts[0]}.${(parseInt(parts[1] || "0") + 1)}`;

      // إذا كان النموذج معتمداً مسبقاً، نبقي الإصدار المعتمد كما هو ونرفع الإصدار الجديد بانتظار الاعتماد
      const wasApproved = template.status === "approved";
      if (wasApproved) {
        // الإصدار الجديد ليس "حالياً" — ينتظر الاعتماد دون المساس بالإصدار المعتمد
        await base44.entities.TemplateVersion.create({
          template_id: template.id,
          template_number: template.template_number,
          version_number: nextNum,
          file_url,
          file_name: newVersionFile.name,
          file_type: fileType,
          change_reason: newVersionReason || "تحديث",
          is_current: false,
          approval_status: "pending",
          uploaded_by: user.id,
          uploaded_by_name: user.full_name || user.email,
          uploaded_date: new Date().toISOString(),
        });
        await base44.entities.Template.update(template.id, {
          has_pending_version: true,
          pending_version_number: nextNum,
          pending_file_url: file_url,
          pending_file_name: newVersionFile.name,
          pending_file_type: fileType,
          pending_uploaded_date: new Date().toISOString(),
          // الحالة تبقى approved والإصدار الحالي لا يتغير
        });
      } else {
        // قالب جديد/مسودة: أرشفة الإصدارات السابقة واجعل الجديد هو الحالي
        const currentVersions = versions.filter((v) => v.is_current);
        for (const v of currentVersions) {
          await base44.entities.TemplateVersion.update(v.id, { is_current: false, is_archived: true });
        }
        await base44.entities.TemplateVersion.create({
          template_id: template.id,
          template_number: template.template_number,
          version_number: nextNum,
          file_url,
          file_name: newVersionFile.name,
          file_type: fileType,
          change_reason: newVersionReason || "تحديث",
          is_current: true,
          approval_status: "pending",
          uploaded_by: user.id,
          uploaded_by_name: user.full_name || user.email,
          uploaded_date: new Date().toISOString(),
        });
        await base44.entities.Template.update(template.id, {
          current_version: nextNum,
          current_file_url: file_url,
          current_file_name: newVersionFile.name,
          file_type: fileType,
          status: "pending_approval",
          has_pending_version: false,
          submitted_for_approval_date: new Date().toISOString(),
        });
      }
      await logAction("version_uploaded", `الإصدار ${nextNum}: ${newVersionReason}`);
      queryClient.invalidateQueries(["template", id]);
      queryClient.invalidateQueries(["template-versions", id]);
      queryClient.invalidateQueries(["templates-list"]);
      toast({ title: wasApproved ? "تم رفع الإصدار الجديد بانتظار الاعتماد — الإصدار المعتمد لا يزال متاحاً" : "تم رفع الإصدار الجديد وإرساله للاعتماد" });
      setNewVersionFile(null);
      setNewVersionReason("");
    } catch (e) {
      toast({ title: "خطأ في رفع الإصدار", variant: "destructive" });
    } finally {
      setUploadingVersion(false);
    }
  };

  const handleArchive = async () => {
    if (!confirm("هل تريد أرشفة هذا النموذج؟ سيتم منع استخدامه.")) return;
    try {
      await base44.entities.Template.update(template.id, { status: "archived" });
      await logAction("archived", "أرشفة النموذج");
      queryClient.invalidateQueries(["template", id]);
      toast({ title: "تمت الأرشفة" });
    } catch {}
  };

  const handleSendForApproval = async () => {
    if (!template) return;
    if (!template.current_file_url && !template.pending_file_url) { toast({ title: "لا يمكن إرسال نموذج بدون ملف للاعتماد", variant: "destructive" }); return; }
    try {
      // حالة نموذج معتمد عليه تعديلات معلّقة محفوظة كمسودة: نُنشئ الإصدار المعلّق من البيانات المخزّنة
      if (template.has_pending_version && template.status === "approved") {
        let existingPending = versions.find((v) => v.approval_status === "pending");
        if (!existingPending) {
          await base44.entities.TemplateVersion.create({
            template_id: template.id,
            template_number: template.template_number,
            version_number: template.pending_version_number,
            file_url: template.pending_file_url,
            file_name: template.pending_file_name,
            file_type: template.pending_file_type,
            change_reason: "إرسال التعديلات المعلّقة للاعتماد",
            is_current: false,
            approval_status: "pending",
            uploaded_by: user.id,
            uploaded_by_name: user.full_name || user.email,
            uploaded_date: template.pending_uploaded_date || new Date().toISOString(),
          });
        }
        await base44.entities.Template.update(template.id, {
          status: "pending_approval",
          submitted_for_approval_date: new Date().toISOString(),
          rejection_reason: "",
        });
        await logAction("version_uploaded", `إرسال الإصدار ${template.pending_version_number} للاعتماد`);
      } else {
        await base44.entities.Template.update(template.id, {
          status: "pending_approval",
          submitted_for_approval_date: new Date().toISOString(),
          rejection_reason: "",
        });
        await logAction("edited", "إرسال النموذج للاعتماد");
      }
      queryClient.invalidateQueries(["template", id]);
      queryClient.invalidateQueries(["template-versions", id]);
      queryClient.invalidateQueries(["templates-list"]);
      toast({ title: "تم إرسال النموذج للاعتماد" });
    } catch (e) {
      toast({ title: "خطأ", variant: "destructive" });
    }
  };

  if (isLoading || !template) {
    return (
      <div className="p-6 text-center text-gray-400" dir="rtl">جاري التحميل...</div>
    );
  }

  const status = STATUS_META[template.status] || STATUS_META.draft;
  const StatusIcon = status.icon;
  const type = template.file_type || detectFileType(template.current_file_name);
  const meta = getTypeMeta(type);

  const getUserNames = (ids) => {
    return (ids || []).map((uid) => allUsers.find((u) => u.id === uid)).filter(Boolean).map((u) => u.full_name || u.email);
  };

  const getLogDisplayName = (log) => {
    const u = allUsers.find((x) => x.id === log.user_id);
    return (u && (u.display_name || u.email)) || log.user_name || "-";
  };

  const tabs = [
    { key: "info", label: "المعلومات", icon: FileText },
    { key: "versions", label: "الإصدارات", icon: History },
    { key: "logs", label: "سجل العمليات", icon: Eye },
    { key: "approvals", label: "سجل الاعتمادات", icon: CheckCircle2 },
    { key: "permissions", label: "الصلاحيات", icon: ShieldCheck },
  ];

  return (
    <div className="p-4 md:p-6" dir="rtl">
      {/* الرأس */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => navigate(createPageUrl("TemplatesList"))} className="h-10">
            <ArrowRight className="w-5 h-5 ml-2" /> عودة
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-gray-800">{template.title}</h1>
              <span className="text-xs font-mono text-gray-400">#{template.template_number}</span>
            </div>
            <p className="text-sm text-gray-500">
              {template.company_name && <span className="text-gray-600 font-medium">{template.company_name} • </span>}
              {template.department_name} {template.category_name ? `• ${template.category_name}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm" style={{ backgroundColor: status.bg, color: status.color }}>
            <StatusIcon className="w-4 h-4" /> {status.label}
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm" style={{ backgroundColor: meta.color + "15", color: meta.color }}>
            {meta.label} • الإصدار {template.current_version}
          </span>
          {canManage && (template.status === "draft" || (template.has_pending_version && template.status === "approved")) && (
            <Button onClick={() => setConfirmSendApproval(true)} className="h-10 bg-amber-600 hover:bg-amber-700 text-white">
              <ArrowUpCircle className="w-4 h-4 ml-2" />
              إرسال للاعتماد
            </Button>
          )}
          {canManage && (
            <Button
              variant="outline"
              onClick={() => setShowEditPanel(true)}
              className="h-10"
            >
              <Pencil className="w-4 h-4 ml-2" />
              تعديل
            </Button>
          )}
        </div>
      </div>

      {/* وضع التبويبتين: عند وجود إصدار معلّق على نموذج معتمد */}
      {template.has_pending_version === true ? (() => {
        const isSubmitted = template.status === "pending_approval";
        const pendingTabActive = isSubmitted
          ? "border-amber-500 text-amber-700 bg-amber-50/50"
          : "border-slate-500 text-slate-700 bg-slate-50/50";
        const PendingTabIcon = isSubmitted ? Clock : FileEdit;
        return (
        <div className="mb-4">
          {/* تبويبتان */}
          <div className="flex gap-1 border-b border-gray-200 mb-3">
            <button
              onClick={() => setVersionTab("pending")}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                versionTab === "pending"
                  ? pendingTabActive
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <PendingTabIcon className="w-4 h-4" /> {isSubmitted ? "الإصدار المعلّق بانتظار الاعتماد" : "التعديلات المحفوظة (مسودة)"} ({template.pending_version_number})
            </button>
            <button
              onClick={() => setVersionTab("current")}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                versionTab === "current"
                  ? "border-green-600 text-green-700 bg-green-50/50"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <CheckCircle2 className="w-4 h-4" /> النموذج المعتمد الحالي ({template.current_version})
            </button>
          </div>

          {/* تبويب الإصدار المعلّق - ملف وإجراءات الاعتماد في مربع واحد */}
          {versionTab === "pending" && (
            <div className={`bg-white rounded-lg border p-5 ${isSubmitted ? "border-amber-200" : "border-slate-200"}`}>
              <h4 className={`font-semibold text-sm mb-3 flex items-center gap-2 ${isSubmitted ? "text-amber-800" : "text-slate-700"}`}>
                {isSubmitted ? <ShieldCheck className="w-4 h-4" /> : <FileEdit className="w-4 h-4" />} {isSubmitted ? "الإصدار المعلّق" : "التعديلات المحفوظة كمسودة"} ({template.pending_version_number})
              </h4>
              <div className="mb-4">
                <Label className="mb-2 block text-gray-600">{isSubmitted ? "ملف الإصدار المعلّق" : "ملف التعديلات المحفوظة"}</Label>
                <AttachmentBox
                  fileUrl={template.pending_file_url}
                  fileName={template.pending_file_name}
                  fileType={template.pending_file_type}
                  canDownload={false}
                />
              </div>
              {template.status === "pending_approval" ? (
                canApproveTemplates ? (
                  <>
                    <div className="border-t border-amber-200 pt-4">
                      <Label className="mb-2 block text-gray-600">التعليق</Label>
                      <Textarea
                        value={approvalComment}
                        onChange={(e) => setApprovalComment(e.target.value)}
                        placeholder="تعليق (اختياري للقبول، مطلوب للرفض)"
                        rows={2}
                        className="mb-3"
                      />
                      <div className="flex gap-2 justify-end">
                        <Button onClick={() => handleApprove(false)} variant="outline" className="h-10 border-red-300 text-red-600 hover:bg-red-50">
                          <XCircle className="w-4 h-4 ml-2" /> رفض
                        </Button>
                        <Button onClick={() => handleApprove(true)} className="bg-green-600 hover:bg-green-700 text-white h-10">
                          <CheckCircle2 className="w-4 h-4 ml-2" /> اعتماد ونشر
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-amber-700 mt-3">عند الرفض سيبقى الإصدار المعتمد الحالي ({template.current_version}) سارياً دون تغيير.</p>
                  </>
                ) : (
                  <p className="text-xs text-amber-700 border-t border-amber-200 pt-3">عند الرفض سيبقى الإصدار المعتمد الحالي ({template.current_version}) سارياً دون تغيير.</p>
                )
              ) : (
                <div className="border-t border-slate-200 pt-3">
                  <p className="text-xs text-gray-600">
                    هذه التعديلات محفوظة كمسودة ولم تُرسل للاعتماد بعد. الإصدار المعتمد الحالي ({template.current_version}) لا يزال سارياً.
                    {canManage && " اضبط التعديلات ثم أرسلها للاعتماد من زر «إرسال للاعتماد»."}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* تبويب النموذج المعتمد الحالي */}
          {versionTab === "current" && (
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <Label className="mb-2 block">ملف الإصدار الحالي المعتمد ({template.current_version})</Label>
              <AttachmentBox
                fileUrl={template.current_file_url}
                fileName={template.current_file_name}
                fileType={template.file_type}
                onDownload={handleDownload}
                canDownload={(template.status === "approved" && canDownload) || (template.status === "archived" && canDownloadArchived)}
              />
            </div>
          )}
        </div>
        );
      })() : (
        <>
          {/* صندوق الملف الحالي */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4">
            <Label className="mb-2 block">ملف الإصدار الحالي</Label>
            <AttachmentBox
              fileUrl={template.current_file_url}
              fileName={template.current_file_name}
              fileType={template.file_type}
              onDownload={handleDownload}
              canDownload={(template.status === "approved" && canDownload) || (template.status === "archived" && canDownloadArchived)}
            />
          </div>

          {/* أزرار الاعتماد (للأدمن فقط) */}
          {canApproveTemplates && template.status === "pending_approval" && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
              <h3 className="font-semibold text-amber-800 mb-2 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5" /> إجراءات الاعتماد
              </h3>
              <Textarea
                value={approvalComment}
                onChange={(e) => setApprovalComment(e.target.value)}
                placeholder="تعليق (اختياري للقبول، مطلوب للرفض)"
                rows={2}
                className="mb-3"
              />
              <div className="flex gap-2">
                <Button onClick={() => handleApprove(true)} className="bg-green-600 hover:bg-green-700 text-white h-10">
                  <CheckCircle2 className="w-4 h-4 ml-2" /> اعتماد ونشر
                </Button>
                <Button onClick={() => handleApprove(false)} variant="outline" className="h-10 border-red-300 text-red-600 hover:bg-red-50">
                  <XCircle className="w-4 h-4 ml-2" /> رفض
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* التبويبات */}
      <div className="flex gap-1 mb-4 border-b border-gray-200">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.key
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            <tab.icon className="w-4 h-4" /> {tab.label}
          </button>
        ))}
      </div>

      {/* محتوى التبويب */}
      {activeTab === "info" && (
        <div className="bg-white rounded-lg border border-gray-200 p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              ["رقم النموذج", template.template_number],
              ["الإصدار الحالي", template.current_version],
              ["الشركة", template.company_name],
              ["القسم", template.department_name],
              ["التصنيف", template.category_name || "-"],
              ["نوع الملف", meta.label],
              ["تاريخ الإضافة", formatDateTime(template.created_date)],
              ["آخر تحديث", formatDateTime(template.updated_date)],
              ["عدد المشاهدات", template.view_count || 0],
              ["عدد التنزيلات", template.download_count || 0],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center gap-2 py-2 border-b border-gray-100">
                <span className="text-sm text-gray-500 shrink-0">{label}:</span>
                <span className="text-sm font-medium text-gray-800">{value ?? "-"}</span>
              </div>
            ))}
          </div>
          {template.description && (
            <div>
              <Label className="mb-1 block">الوصف</Label>
              <p className="text-sm text-gray-700 bg-gray-50 rounded-lg p-3">{template.description}</p>
            </div>
          )}
          {template.keywords && template.keywords.length > 0 && (
            <div>
              <Label className="mb-1 block">الكلمات المفتاحية</Label>
              <div className="flex flex-wrap gap-2">
                {template.keywords.map((k, i) => (
                  <span key={i} className="px-2 py-1 bg-blue-50 text-blue-700 rounded-md text-xs">{k}</span>
                ))}
              </div>
            </div>
          )}
          {template.rejection_reason && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <Label className="mb-1 block text-red-700">سبب الرفض</Label>
              <p className="text-sm text-red-800">{template.rejection_reason}</p>
            </div>
          )}
          {canManage && template.status === "approved" && (
            <Button onClick={handleArchive} variant="outline" className="h-10 border-purple-300 text-purple-600 hover:bg-purple-50">
              <Ban className="w-4 h-4 ml-2" /> أرشفة النموذج
            </Button>
          )}
        </div>
      )}

      {activeTab === "versions" && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {/* رفع إصدار جديد */}
          {canManage && (
            <div className="p-4 border-b border-gray-200 bg-gray-50">
              {template.has_pending_version ? (
                <div className="flex items-center gap-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <Clock className="w-4 h-4" />
                  يوجد إصدار جديد ({template.pending_version_number}) بانتظار الاعتماد. لا يمكن رفع إصدار آخر حتى يُبتّ في هذا الإصدار.
                </div>
              ) : (
                <>
                  <h3 className="font-semibold text-sm text-gray-700 mb-3 flex items-center gap-2">
                    <ArrowUpCircle className="w-4 h-4" /> رفع إصدار جديد
                  </h3>
                  <div className="space-y-2">
                    <input
                      type="file"
                      onChange={(e) => setNewVersionFile(e.target.files[0])}
                      className="block w-full text-sm text-gray-500 file:ml-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    />
                    <Input
                      value={newVersionReason}
                      onChange={(e) => setNewVersionReason(e.target.value)}
                      placeholder="سبب التحديث..."
                      className="h-10"
                    />
                    <Button onClick={handleUploadVersion} disabled={uploadingVersion || !newVersionFile} className="h-10 bg-blue-600 hover:bg-blue-700 text-white">
                      <Upload className="w-4 h-4 ml-2" /> {uploadingVersion ? "جاري الرفع..." : "رفع الإصدار"}
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
          {/* جدول الإصدارات */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm table-fixed">
              <colgroup>
                <col className="w-[70px]" />
                <col className="w-[180px]" />
                <col className="w-[80px]" />
                <col className="w-[110px]" />
                <col className="w-[150px]" />
                <col className="w-[150px]" />
                <col className="w-[130px]" />
                <col className="w-[90px]" />
                <col className="w-[100px]" />
              </colgroup>
              <thead>
                <tr className="bg-gray-50 border-b-2 border-gray-200">
                  {["الإصدار", "اسم الملف", "الصيغة", "سبب التحديث", "رافع الإصدار", "التاريخ", "حالة الاعتماد", "حالة النموذج", "إجراءات"].map((h, i) => (
                    <th key={i} className={`px-3 py-3 font-semibold text-gray-600 text-center border-l border-gray-200 last:border-l-0 ${i === 8 ? "sticky left-0 bg-gray-50 z-10" : ""}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {versions.length === 0 && (
                  <tr><td colSpan={9} className="text-center py-8 text-gray-400">لا توجد إصدارات</td></tr>
                )}
                {versions.map((v) => {
                  return (
                    <tr key={v.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-3 py-3 text-center border-l border-gray-200 font-mono text-gray-700">{v.version_number}</td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-600 overflow-hidden">
                        <span className="block truncate" title={v.file_name}>{v.file_name}</span>
                      </td>
                      <td className="px-3 py-3 text-center border-l border-gray-200">
                        {(() => {
                          const ft = FILE_TYPE_LABELS[v.file_type] || FILE_TYPE_LABELS.other;
                          return (
                            <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium" style={{ backgroundColor: ft.bg, color: ft.color }}>
                              {ft.label}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-500 truncate whitespace-nowrap" title={v.change_reason}>{v.change_reason || "-"}</td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-600 whitespace-nowrap">{(v.uploaded_by && usersById[v.uploaded_by]) ? getUserDisplayName(usersById[v.uploaded_by]) : (v.uploaded_by_name || "-")}</td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-500 whitespace-nowrap text-xs">{formatDateTime(v.uploaded_date)}</td>
                      <td className="px-3 py-3 text-center border-l border-gray-200">
                        {v.approval_status === "approved" && (
                          <span className="px-2 py-1 rounded-md text-xs bg-green-50 text-green-700 whitespace-nowrap">معتمد</span>
                        )}
                        {v.approval_status === "pending" && (
                          <span className="px-2 py-1 rounded-md text-xs bg-amber-50 text-amber-700 whitespace-nowrap">بانتظار الاعتماد</span>
                        )}
                        {v.approval_status === "rejected" && (
                          <span className="px-2 py-1 rounded-md text-xs bg-red-50 text-red-700">مرفوض</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center border-l border-gray-200">
                        {v.is_current ? (
                          <span className="px-2 py-1 rounded-md text-xs bg-blue-50 text-blue-600 font-medium">حالي</span>
                        ) : v.is_archived ? (
                          <span className="px-2 py-1 rounded-md text-xs bg-gray-100 text-gray-500">مؤرشف</span>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 sticky left-0 bg-white z-10">
                        <div className="flex items-center justify-center gap-1">
                          {v.file_url && (
                            <button
                              onClick={() => setPreviewVersion(v)}
                              className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-purple-50"
                              title="عرض"
                            >
                              <PanelRightOpen className="w-4 h-4" style={{ color: '#000000', transform: 'scaleX(-1)' }} />
                            </button>
                          )}
                          {canDownloadVersion(v) && (
                            <button
                              onClick={() => downloadFile(v.file_url, v.file_name)}
                              className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-green-50 text-green-600"
                              title="تنزيل"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "logs" && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b-2 border-gray-200">
                  {["المستخدم", "العملية", "التفاصيل", "التاريخ والوقت"].map((h, i) => (
                    <th key={i} className="px-3 py-3 font-semibold text-gray-600 text-center border-l border-gray-200 last:border-l-0">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 && (
                  <tr><td colSpan={4} className="text-center py-8 text-gray-400">لا توجد عمليات مسجلة</td></tr>
                )}
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-700">{getLogDisplayName(log)}</td>
                    <td className="px-3 py-3 text-center border-l border-gray-200">
                      <span className="px-2 py-1 rounded-md text-xs bg-blue-50 text-blue-700">{ACTION_LABELS[log.action_type] || log.action_type}</span>
                    </td>
                    <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-500">{log.details || "-"}</td>
                    <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-500 whitespace-nowrap text-xs">{formatDateTime(log.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "permissions" && (
        <div className="bg-white rounded-lg border border-gray-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm text-gray-700">صلاحيات المستخدمين</h4>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/NewTemplate?edit=${template.id}`)}
              className="h-8"
            >
              <Pencil className="w-3.5 h-3.5 ml-1.5" />
              تعديل الصلاحيات
            </Button>
          </div>
          <PermissionsPicker
            users={allUsers}
            value={{
              view: template.view_user_ids || [],
              download: template.download_user_ids || [],
              manage: template.manage_user_ids || [],
            }}
            readOnly
          />
        </div>
      )}

      {activeTab === "approvals" && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b-2 border-gray-200">
                  {["المعتمد", "المستوى", "الحالة", "التعليق", "تاريخ الإجراء"].map((h, i) => (
                    <th key={i} className="px-3 py-3 font-semibold text-gray-600 text-center border-l border-gray-200 last:border-l-0">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {approvals.length === 0 && (
                  <tr><td colSpan={5} className="text-center py-8 text-gray-400">لا توجد عمليات اعتماد</td></tr>
                )}
                {approvals.map((a) => {
                  const approverUser = allUsers.find((u) => u.email === a.approver_email);
                  const approverDisplay = approverUser?.display_name || approverUser?.full_name || a.approver_name || "-";
                  return (
                  <tr key={a.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-700">{approverDisplay}</td>
                    <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-600">{a.level || "-"}</td>
                    <td className="px-3 py-3 text-center border-l border-gray-200">
                      <span className={`px-2 py-1 rounded-md text-xs ${a.status === "approved" ? "bg-green-50 text-green-700" : a.status === "rejected" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                        {a.status === "approved" ? "معتمد" : a.status === "rejected" ? "مرفوض" : "بانتظار"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-500">{a.comment || "-"}</td>
                    <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-500 whitespace-nowrap text-xs">{formatDateTime(a.action_date)}</td>
                    </tr>
                    );
                    })}
                    </tbody>
            </table>
          </div>
        </div>
      )}

      {/* لوحة معاينة الإصدار - تنزلق من اليسار */}
      <Sheet open={!!previewVersion} onOpenChange={(open) => !open && setPreviewVersion(null)}>
        <SheetContent side="left" className="w-full sm:max-w-3xl p-0 overflow-hidden" dir="rtl">
          <SheetHeader className="px-4 py-3 border-b border-gray-200">
            <SheetTitle className="text-right text-base font-semibold text-gray-800 truncate">
              {previewVersion?.file_name || "معاينة المستند"}
            </SheetTitle>
          </SheetHeader>
          <div className="flex justify-center items-center bg-gray-100 h-[calc(100vh-60px)] overflow-auto p-4">
            {previewVersion && (() => {
              const vType = previewVersion.file_type || detectFileType(previewVersion.file_name);
              const url = previewVersion.file_url;
              if (vType === "image") {
                return <img src={url} alt={previewVersion.file_name} className="max-w-full max-h-full object-contain" />;
              }
              if (vType === "video") {
                return <video src={url} controls className="max-w-full max-h-full" />;
              }
              if (vType === "pdf") {
                return <iframe src={url} title={previewVersion.file_name} className="w-full h-full min-h-[70vh]" />;
              }
              return (
                <div className="text-center p-8">
                  <FileText className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-600 mb-3">لا يمكن عرض هذا الملف في المتصفح</p>
                  {canDownloadVersion(previewVersion) ? (
                    <button
                      onClick={() => downloadFile(url, previewVersion.file_name)}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
                    >
                      <Download className="w-4 h-4" /> تنزيل الملف
                    </button>
                  ) : (
                    <p className="text-sm text-gray-400">ليست لديك صلاحية تنزيل هذا الإصدار</p>
                  )}
                </div>
              );
            })()}
          </div>
        </SheetContent>
      </Sheet>

      {/* لوحة التعديل المنزلقة */}
      <NewTemplateSlidePanel
        open={showEditPanel}
        onOpenChange={(open) => setShowEditPanel(open)}
        editId={template.id}
        onSaved={() => {
          queryClient.invalidateQueries(["template", id]);
          queryClient.invalidateQueries(["template-versions", id]);
        }}
      />

      {/* تأكيد الإرسال للاعتماد */}
      <AlertDialog open={confirmSendApproval} onOpenChange={setConfirmSendApproval}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد الإرسال للاعتماد</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من إرسال هذا النموذج للاعتماد؟ سيتم تغيير حالته إلى "بانتظار الاعتماد" ولن تتمكن من تعديله حتى يتم البت فيه.
              {template.has_pending_version && template.status === "approved" && " سيتم إنشاء إصدار جديد من تعديلاتك المعلّقة، ويبقى الإصدار المعتمد الحالي سارياً حتى يُعتمد الجديد."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => { setConfirmSendApproval(false); await handleSendForApproval(); }}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              نعم، إرسال للاعتماد
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}