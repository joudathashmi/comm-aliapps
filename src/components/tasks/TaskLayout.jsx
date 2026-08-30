import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Calendar } from "@/components/ui/calendar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import {
  ArrowRight,
  X,
  Save,
  Calendar as CalendarIcon,
  Clock,
  Users,
  User,
  Flag,
  Bell,
  Link as LinkIcon,
  MapPin,
  Paperclip,
  MessageSquare,
  History,
  Plus,
  Send,
  Trash2,
  Edit,
  Eye,
  Download,
  FileText,
  ListTodo,
  Tag,
  Settings,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Maximize2,
  RefreshCw,
  AtSign,
  GitBranch,
  ExternalLink,
  Building2,
  ChevronDown,
} from "lucide-react";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import { formatDateTime } from "@/components/utils/dateHelpers";
import { base44 } from "@/api/base44Client";
import TaskCommentsSection from "./TaskCommentsSection";
import SubTasksTree from "./SubTasksTree";
import SubTasksChecklist from "./SubTasksChecklist";
import RecurrenceSettings from "./RecurrenceSettings";
import SecureAttachmentBox from "../attachments/SecureAttachmentBox";
import WorkloadBox from "./WorkloadBox";
import QuickTimeButtons from "./QuickTimeButtons";
import ActivityTimeline from "../common/ActivityTimeline";
import AssigneesList from "./AssigneesList";
import AssigneesViewBox from "./AssigneesViewBox";
import TaskSMSSection from "./TaskSMSSection";
import TaskRatingsPanel from "./TaskRatingsPanel";
import TaskHoursSection from "./TaskHoursSection";
import QualityRatingDialog from "./QualityRatingDialog";
import StartDateInput from "./StartDateInput";
import TaskDescriptionView from "./TaskDescriptionView";
import { getTaskRelevantPermissionGroups } from "./taskPermissionGroupsHelper";
import { validateTaskSubmit } from "./validateTaskSubmit";
import LinkedInboxButton from "./LinkedInboxButton";
import { htmlToPlainText } from "@/components/utils/htmlToText";

const taskTypeLabels = {
  individual: "فردية",
  multi_parallel: "متعددة متوازية",
  multi_sequential: "متعددة متسلسلة",
};

export default function TaskLayout({
  mode = "view", // "create", "edit", "view"
  task = {},
  taskStatuses = [],
  taskPriorities = [],
  users = [],
  companies = [],
  comments = [],
  history = [],
  subTasks = [],
  parentTask = null,
  permissionGroups = [],
  allUsersWithPermissions = [],
  onSave,
  onSaveDraft, // حفظ كمسودة (وضع الإنشاء فقط)
  onSaveChecklist, // دالة منفصلة لحفظ النقاط فقط
  onDelete,
  onStatusChange,
  onAddComment,
  onMentionAssign,
  onReviewApprove,
  onReviewReject,
  isLoading = false,
  isSaving = false,
  isRecurringMode = false,
  currentUser = null,
  canBypassAssignerReview = false,
  canEdit = true,
  canEditChecklist = false,
}) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("task");
  const [formData, setFormData] = useState({
    title: task.title || "",
    description: htmlToPlainText(task.description || ""),
    company_ids: task.company_ids || [],
    task_category: task.assignment_type === "review" ? "assigned" : (task.task_category || "assigned"),
    task_type: task.task_type || "individual",
    task_classification: task.task_classification || "task",
    priority_id: task.priority_id || "",
    status_id: task.status_id || "",
    assignee_ids: task.assignee_ids || [],
    assigner_id: task.assigner_id || "",
    start_date: task.start_date || "",
    due_date: task.due_date || "",
    estimated_hours: task.estimated_hours || 0,
    daily_hours: task.daily_hours ?? null,
    progress_percentage: task.progress_percentage || 0,
    location: task.location || "",
    link: task.link || "",
    tags: task.tags || [],
    attachments: task.attachments || [],
    reminder: task.reminder || { enabled: false, value: 1, unit: "days" },
    recurrence: task.recurrence ? {
      ...task.recurrence,
      start_date: task.recurrence.start_date || ""
    } : { enabled: false, pattern: "", start_date: "" },
    mentioned_assignee_ids: task.mentioned_assignee_ids || [],
    sub_tasks_checklist: task.sub_tasks_checklist || [],
    sms_enabled: task.sms_enabled || false,
    sms_assignments: task.sms_assignments || [],
    completed_date: task.completed_date || "",
    quality_rating_value: task.quality_rating_value || null,
    quality_rating_reason: task.quality_rating_reason || "",
  });

  // تحديث formData عند تغيير task (يشمل تحديث الحالة الابتدائية في وضع الإنشاء)
  React.useEffect(() => {
    if (mode === "create" && task.status_id && !formData.status_id) {
      setFormData(prev => ({ ...prev, status_id: task.status_id, priority_id: task.priority_id || prev.priority_id }));
    }
  }, [task.status_id, task.priority_id, mode]);

  // عند تحميل المهمة لأول مرة (task.id يتغير) - ضبط كامل formData
  React.useEffect(() => {
    if (task && task.id) {
      const effectiveCategory = task.assignment_type === "review" ? "assigned" : (task.task_category || "assigned");
      setFormData(prev => ({
        title: task.title || "",
        description: htmlToPlainText(task.description || ""),
        company_ids: task.company_ids || [],
        task_category: effectiveCategory,
        task_type: task.task_type || "individual",
        task_classification: prev.task_classification || "task",
        priority_id: task.priority_id || "",
        status_id: task.status_id || "",
        assignee_ids: task.assignee_ids || [],
        assigner_id: task.assigner_id || "",
        start_date: task.start_date || "",
        due_date: task.due_date || "",
        estimated_hours: task.estimated_hours || 0,
        daily_hours: task.daily_hours ?? null,
        progress_percentage: task.progress_percentage || 0,
        location: task.location || "",
        link: task.link || "",
        tags: task.tags || [],
        attachments: task.attachments || [],
        reminder: task.reminder || { enabled: false, value: 1, unit: "days" },
        recurrence: task.recurrence ? {
          ...task.recurrence,
          start_date: task.recurrence.start_date || ""
        } : { enabled: false, pattern: "", start_date: "" },
        mentioned_assignee_ids: task.mentioned_assignee_ids || [],
        sub_tasks_checklist: task.sub_tasks_checklist || [],
        sms_enabled: task.sms_enabled || false,
        sms_assignments: task.sms_assignments || [],
        completed_date: task.completed_date || "",
        quality_rating_value: task.quality_rating_value || null,
        quality_rating_reason: task.quality_rating_reason || "",
      }));
    }
  }, [task?.id]);


  const [newComment, setNewComment] = useState("");
  const [newTag, setNewTag] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectTargetStatusId, setRejectTargetStatusId] = useState("");
  const [sendingSMS, setSendingSMS] = useState(false);
  const [currentUserForCategory, setCurrentUserForCategory] = React.useState(null);
  const [defaultStartTimeOption, setDefaultStartTimeOption] = React.useState(null);
  const [defaultDueTimeOption, setDefaultDueTimeOption] = React.useState(null);
  const [showQualityDialog, setShowQualityDialog] = useState(false);
  const [pendingStatusId, setPendingStatusId] = useState(null);

  React.useEffect(() => {
    base44.auth.me().then(u => {
      setCurrentUserForCategory(u);
      // تحميل الخيارات الافتراضية من بيانات المستخدم
      if (u.quick_time_defaults) {
        setDefaultStartTimeOption(u.quick_time_defaults.start_time);
        setDefaultDueTimeOption(u.quick_time_defaults.due_time);
      }
      // إذا كانت مهمة جديدة وتصنيفها "شخصية"، أسند تلقائياً للمستخدم الحالي
      if (!task.id && (formData.task_category || "personal") === "personal" && formData.assignee_ids.length === 0) {
        setFormData(prev => ({ ...prev, assignee_ids: [u.id] }));
      }
    }).catch(() => {});
  }, []);

  const isViewMode = mode === "view" || !canEdit;
  const currentStatus = taskStatuses.find((s) => s.id === formData.status_id);

  // مجموعات الصلاحيات المرتبطة بالمهمة (تشمل المجموعات التي لها صلاحية رؤية هذه المهمة)
  const taskRelevantPermissionGroups = React.useMemo(() => {
    return getTaskRelevantPermissionGroups({
      permissionGroups,
      task,
      assigneeIds: formData.assignee_ids,
      allUsersWithPermissions,
    });
  }, [permissionGroups, formData.assignee_ids, task, allUsersWithPermissions]);

  const currentPriority = taskPriorities.find((p) => p.id === formData.priority_id);

  // إظهار/إخفاء SMS بناءً على إعداد الأولوية المختارة
  const selectedPrioritySmsShow = currentPriority?.sms_show || false;
  const selectedPrioritySmsDefault = currentPriority?.sms_default_enabled || false;

  // عند تغيير الأولوية، تحديث sms_enabled تلقائياً
  React.useEffect(() => {
    if (mode === "create" || mode === "edit") {
      if (!selectedPrioritySmsShow) {
        // إخفاء SMS وإيقافه
        setFormData(prev => ({ ...prev, sms_enabled: false, sms_company_id: "" }));
      } else {
        // تطبيق القيمة الافتراضية
        setFormData(prev => ({ ...prev, sms_enabled: selectedPrioritySmsDefault }));
      }
    }
  }, [formData.priority_id]);



  // هل يجب إظهار شريط المراجعة؟
  // يظهر إذا: الحالة الحالية تتطلب مراجعة + المستخدم الحالي هو المنشئ
  // شرط assignment_type === "review" تم تخفيفه: يكفي وجود منفذين (executor_ids)
  // أو assignment_type === "review" — لتجنب اختفاء الأزرار بسبب توقيت تحديث البيانات
  const isReviewBarVisible = useMemo(() => {
    const reviewStatus = taskStatuses.find(s => s.id === (task.status_id || formData.status_id));
    if (!reviewStatus?.requires_assigner_review) return false;
    const isReviewOrHandedOff = task.assignment_type === "review" || (task.executor_ids && task.executor_ids.length > 0);
    if (!isReviewOrHandedOff) return false;
    const isAdmin = currentUser?.role === 'admin';
    // تحقق بالـ id والـ email معاً لأن assigner_id قد يكون أياً منهما
    const isAssigner = 
      task.assigner_id === currentUser?.id || 
      task.assigner_id === currentUser?.email ||
      task.created_by === currentUser?.email;
    return isAssigner || isAdmin;
  }, [taskStatuses, task, formData.status_id, currentUser]);

  // جميع الحالات النشطة تظهر للجميع
  const availableStatuses = React.useMemo(() => {
    return taskStatuses.filter(s => s.is_active);
  }, [taskStatuses]);

  // إعدادات المهام
  const [taskSettings, setTaskSettings] = React.useState(null);
  const [isLoadingTaskSettings, setIsLoadingTaskSettings] = React.useState(true);
  React.useEffect(() => {
    base44.entities.TaskSettings.list().then(settings => {
      if (settings && settings.length > 0) setTaskSettings(settings[0]);
    }).catch(() => {}).finally(() => setIsLoadingTaskSettings(false));
  }, []);

  // رسالة خطأ فورية عند اختيار حالة غير مسموح بها
  const [statusError, setStatusError] = React.useState("");

  const validateStatusChange = (newStatusId) => {
    // إذا كانت الحالة الحالية تتطلب مراجعة المنشئ، لا يحق للمنفذ تغييرها
    const currentStatusObj = taskStatuses.find(s => s.id === formData.status_id);
    if (currentStatusObj?.requires_assigner_review === true) {
      const isAdmin = currentUser?.role === 'admin';
      const isAssigner = task.assigner_id === currentUser?.id || task.created_by === currentUser?.email;
      if (!isAdmin && !isAssigner && !canBypassAssignerReview) {
        return `فقط منشئ المهمة يمكنه تغيير الحالة من "${currentStatusObj.name}"`;
      }
    }

    const sortedStatuses = [...taskStatuses].sort((a, b) => (a.order || 0) - (b.order || 0));
    const currentIdx = sortedStatuses.findIndex(s => s.id === formData.status_id);
    const newIdx = sortedStatuses.findIndex(s => s.id === newStatusId);

    if (newIdx > currentIdx) {
      // تحقق من تجاوز حالة وسيطة تتطلب مراجعة (تنطبق على الجميع بما فيهم المنشئ والأدمن)
      const skipped = sortedStatuses.slice(currentIdx + 1, newIdx);
      const skippedReview = skipped.find(ss => ss.requires_assigner_review === true && ss.is_active);
      if (skippedReview) return `لا يمكن تجاوز حالة "${skippedReview.name}" — يجب المرور بها أولاً`;
    }
    return "";
  };

  // التحقق من الحاجة للتقييم الإجباري
  const checkQualityRatingRequired = React.useCallback((newStatusId) => {
    const newStatus = taskStatuses.find(s => s.id === newStatusId);
    return newStatus?.is_final && taskSettings?.quality_rating_required && !formData.quality_rating_value;
  }, [taskStatuses, taskSettings, formData.quality_rating_value]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Force re-render for WorkloadBox when assignee_ids changes
    if (field === "assignee_ids") {
      setFormData((prev) => ({ ...prev }));
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingFile(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const newAttachment = {
                    name: file.name,
                    url: file_url,
                    type: file.type,
                    size: file.size,
                  };
      handleChange("attachments", [...formData.attachments, newAttachment]);
    } catch (error) {
      console.error("Error uploading file:", error);
    }
    setUploadingFile(false);
  };

  const removeAttachment = (index) => {
    const newAttachments = formData.attachments.filter((_, i) => i !== index);
    handleChange("attachments", newAttachments);
  };

  const toggleAssignee = (userId) => {
    const current = formData.assignee_ids || [];
    const user = users.find(u => u.id === userId);
    
    if (current.includes(userId)) {
      // إزالة الموظف
      const newAssignees = current.filter((id) => id !== userId);
      handleChange("assignee_ids", newAssignees);
      
      // إزالة الشركات المرتبطة به فقط إذا لم يكن هناك موظف آخر من نفس الشركة
      if (user?.company_ids && user.company_ids.length > 0) {
        const remainingCompanies = formData.company_ids?.filter(companyId => {
          const isUsedByOtherAssignee = newAssignees.some(assigneeId => {
            const otherUser = users.find(u => u.id === assigneeId);
            return otherUser?.company_ids?.includes(companyId);
          });
          return isUsedByOtherAssignee;
        }) || [];
        handleChange("company_ids", remainingCompanies);
      }
    } else {
      // إضافة الموظف والشركات المرتبطة به تلقائياً
      handleChange("assignee_ids", [...current, userId]);
      
      if (user?.company_ids && user.company_ids.length > 0) {
        const currentCompanies = formData.company_ids || [];
        const newCompanies = [...new Set([...currentCompanies, ...user.company_ids])];
        handleChange("company_ids", newCompanies);
      }
    }
  };

  const toggleCompany = (companyId) => {
    const current = formData.company_ids || [];
    if (current.includes(companyId)) {
      handleChange(
        "company_ids",
        current.filter((id) => id !== companyId)
      );
    } else {
      handleChange("company_ids", [...current, companyId]);
    }
  };

  const addTag = () => {
    if (newTag && !formData.tags.includes(newTag)) {
      handleChange("tags", [...formData.tags, newTag]);
      setNewTag("");
    }
  };

  const removeTag = (tag) => {
    handleChange(
      "tags",
      formData.tags.filter((t) => t !== tag)
    );
  };

  const saveDefaultTimeOption = async (type, value) => {
    try {
      const user = await base44.auth.me();
      const currentDefaults = user.quick_time_defaults || { start_time: null, due_time: null };
      const newDefaults = {
        ...currentDefaults,
        [type === 'start' ? 'start_time' : 'due_time']: value
      };
      await base44.auth.updateMe({ quick_time_defaults: newDefaults });
    } catch (error) {
      console.error("Error saving default time option:", error);
    }
  };

  // تحقق من الحقول الإجبارية
  const [validationErrors, setValidationErrors] = React.useState([]);

  const validateRequiredFields = () => {
    const requiredFields = taskSettings?.required_fields || [];
    const errors = [];

    const fieldLabels = {
      title: "العنوان",
      description: "الوصف",
      task_type: "نوع المهمة",
      status_id: "الحالة",
      priority_id: "الأولوية",
      assignee_ids: "المسند إليهم",
      start_date: "تاريخ البداية",
      due_date: "تاريخ الاستحقاق",
      estimated_hours: "الساعات المقدرة",
      progress_percentage: "نسبة الإنجاز",
      location: "الموقع",
      link: "الرابط",
      tags: "الوسوم",
      attachments: "المرفقات",
    };

    requiredFields.forEach((field) => {
      const value = formData[field];
      
      // تحقق من القيمة حسب نوع الحقل
      if (field === "assignee_ids" || field === "tags" || field === "attachments") {
        if (!value || value.length === 0) {
          errors.push(fieldLabels[field]);
        }
      } else if (field === "estimated_hours" || field === "progress_percentage") {
        if (value === null || value === undefined || value === "") {
          errors.push(fieldLabels[field]);
        }
      } else {
        if (!value || value === "") {
          errors.push(fieldLabels[field]);
        }
      }
    });

    return errors;
  };

  const handleSubmit = () => {
    // منع الحفظ إذا كان هناك خطأ في تغيير الحالة
    if (statusError) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // التحقق الشامل (يشمل SMS وأوقات عمل المنفذين)
    const errors = validateTaskSubmit({
      formData,
      taskSettings,
      users,
      allUsersWithPermissions,
      companies,
      currentUser,
      permissionGroups,
    });

    if (errors.length > 0) {
      setValidationErrors(errors);
      // Scroll to top to show errors
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setValidationErrors([]);
    if (onSave) {
      onSave(formData);
    }
  };

  // حفظ كمسودة — يتطلب العنوان فقط (المسودة قد تكون ناقصة)
  const handleSaveDraft = () => {
    if (!formData.title?.trim()) {
      setValidationErrors(["العنوان"]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setValidationErrors([]);
    if (onSaveDraft) onSaveDraft(formData);
  };

  const handleCommentSubmit = (commentText, mentionedUserIds) => {
    if (commentText && onAddComment) {
      onAddComment(commentText, mentionedUserIds);
    }
  };

  const getAssigneeById = (id) => users.find((u) => u.id === id);

  if (isLoading) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900" dir="rtl" style={{ fontSize: '14px', fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif" }}>
      {/* Quality Rating Dialog */}
      <QualityRatingDialog
        open={showQualityDialog}
        onOpenChange={(open) => { if (!open) { setShowQualityDialog(false); setPendingStatusId(null); } }}
        qualityLevels={taskSettings?.quality_rating_levels || []}
        currentValue={formData.quality_rating_value}
        currentReason={formData.quality_rating_reason}
        onConfirm={(value, reason) => {
          setShowQualityDialog(false);
          if (pendingStatusId === "__review_approve__") { setPendingStatusId(null); if (onReviewApprove) onReviewApprove(value, reason); return; }
          handleChange("quality_rating_value", value); handleChange("quality_rating_reason", reason);
          if (pendingStatusId) handleChange("status_id", pendingStatusId);
          setPendingStatusId(null);
        }}
        isLoading={isSaving}
      />

      {/* File Preview Dialog */}
      <Dialog open={!!previewFile} onOpenChange={() => setPreviewFile(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-0 overflow-hidden">
          {previewFile && (
            <div className="p-4">
              <h3 className="font-semibold mb-4 text-right">{previewFile.name}</h3>
              <div className="flex justify-center items-center bg-gray-100 rounded-lg min-h-[400px]">
                {previewFile.type?.startsWith("image/") ? (
                  <img
                    src={previewFile.url}
                    alt={previewFile.name}
                    className="max-w-full max-h-[70vh] object-contain"
                  />
                ) : previewFile.type?.startsWith("video/") ? (
                  <video
                    src={previewFile.url}
                    controls
                    className="max-w-full max-h-[70vh]"
                  />
                ) : previewFile.type === "application/pdf" ? (
                  <iframe
                    src={previewFile.url}
                    className="w-full h-[70vh]"
                    title={previewFile.name}
                  />
                ) : (
                  <div className="text-center p-8">
                    <FileText className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                    <p className="text-gray-600">لا يمكن عرض هذا الملف</p>
                    <a
                      href={previewFile.url}
                      download={previewFile.name}
                      className="mt-4 inline-block text-teal-600 hover:underline"
                    >
                      تحميل الملف
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      {/* Rejection Reason Bar - يظهر للمنفذ عندما تُرفض المهمة */}
      {(() => {
        // البحث عن آخر رفض في السجل (الترتيب الزمني الأصلي)
        const sortedHistory = [...history].sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
        const lastRejectionIdx = sortedHistory.map(h => h.action_type).lastIndexOf("review_rejected");
        if (lastRejectionIdx === -1) return null;
        // يظهر الشريط لجميع من يملكون صلاحية مشاهدة المهمة
        const lastRejection = sortedHistory[lastRejectionIdx];
        // إذا كان هناك قبول (review_approved) أو إحالة للمراجعة (assigned_for_review) بعد آخر رفض زمنياً، لا نعرض الشريط
        const hasActivityAfterRejection = sortedHistory.slice(lastRejectionIdx + 1).some(
          h => h.action_type === "review_approved" || h.action_type === "assigned_for_review"
        );
        if (hasActivityAfterRejection) return null;
        const rejectedStatus = taskStatuses.find(s => s.id === lastRejection.new_value);
        return (
          <div className="px-4 md:px-6 pt-4">
            <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <div className="text-2xl">❌</div>
                <div className="flex-1">
                  <h3 className="font-bold text-red-900 text-base mb-1">تم رفض المهمة وإعادتها إليك</h3>
                  <p className="text-sm text-red-700 mb-1">
                    <span className="font-semibold">سبب الرفض: </span>
                    {lastRejection.details?.reason || "لم يُحدد سبب"}
                  </p>
                  {rejectedStatus && (
                    <p className="text-xs text-red-600">
                      الحالة الحالية: <span className="font-semibold">{rejectedStatus.name}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Review Bar - شريط المراجعة */}
      {isReviewBarVisible && (
        <div className="px-4 md:px-6 pt-4">
          <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4">
            <div className="flex items-start gap-3 mb-3">
              <CheckCircle2 className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <h3 className="font-bold text-amber-900 text-base">هذه المهمة بانتظار مراجعتك</h3>
                <p className="text-sm text-amber-700 mt-0.5">
                  المنفذ: <span className="font-medium">
                    {(task.executor_ids || []).map(id => users.find(u => u.id === id)?.display_name || users.find(u => u.id === id)?.email || id).join("، ")}
                  </span>
                </p>
              </div>
            </div>
            {!showRejectDialog ? (
              <div className="flex gap-3">
                <Button
                 className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                 disabled={isLoadingTaskSettings}
                 onClick={() => {
                   if (taskSettings?.quality_rating_enabled) {
                     setPendingStatusId("__review_approve__");
                     setShowQualityDialog(true);
                   } else {
                     if (onReviewApprove) onReviewApprove();
                   }
                 }}
                >
                  <CheckCircle2 className="w-4 h-4 ml-2" />
                  قبول واعتماد
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 border-red-300 text-red-700 hover:bg-red-50"
                  onClick={() => {
                    setShowRejectDialog(true);
                     const reviewStatus = taskStatuses.find(s => s.id === (task.status_id || formData.status_id));
                     const rejStatus = reviewStatus?.rejection_target_status_id || "";
                     setRejectTargetStatusId(rejStatus);
                  }}
                >
                  <X className="w-4 h-4 ml-2" />
                  رفض وإعادة للمنفذ
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">سبب الرفض *</label>
                  <Textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="اكتب سبب الرفض..."
                    className="min-h-20"
                  />
                </div>
                {!taskStatuses.find(s => s.id === (task.status_id || formData.status_id))?.rejection_target_status_id && (
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-1">الحالة التي ترجع إليها المهمة *</label>
                    <Select value={rejectTargetStatusId} onValueChange={setRejectTargetStatusId}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="اختر الحالة..." />
                      </SelectTrigger>
                      <SelectContent align="end">
                        {taskStatuses.filter(s => s.is_active && s.id !== formData.status_id).map(s => (
                          <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="flex gap-3">
                  <Button
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                    disabled={!rejectReason.trim() || !rejectTargetStatusId}
                    onClick={() => {
                      if (onReviewReject) onReviewReject(rejectReason, rejectTargetStatusId);
                      setShowRejectDialog(false);
                      setRejectReason("");
                    }}
                  >
                    تأكيد الرفض وإعادة للمنفذ
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => { setShowRejectDialog(false); setRejectReason(""); }}
                  >
                    إلغاء
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <div className="px-6 pt-6">
          <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                {(() => {
                  const workHoursErrors = validationErrors.filter(e => e.includes("دوام"));
                  const otherErrors = validationErrors.filter(e => !e.includes("دوام"));
                  const heading = workHoursErrors.length > 0 && otherErrors.length === 0
                    ? "لا يمكن حفظ المهمة — وقت المهمة يقع خارج أوقات دوام المنفذ:"
                    : workHoursErrors.length > 0 && otherErrors.length > 0
                    ? "يرجى مراجعة الملاحظات التالية قبل الحفظ:"
                    : "يرجى ملء الحقول الإجبارية:";
                  return (
                    <>
                      <h3 className="font-semibold text-red-900 mb-2">{heading}</h3>
                      <ul className="list-disc list-inside space-y-1">
                        {validationErrors.map((error, index) => (
                          <li key={index} className="text-sm text-red-700">{error}</li>
                        ))}
                      </ul>
                    </>
                  );
                })()}
              </div>
              <button
                onClick={() => setValidationErrors([])}
                className="text-red-600 hover:text-red-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b dark:border-gray-700 sticky top-0 z-10 safe-area-top shadow-sm">
        <div className="px-4 md:px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate(createPageUrl("TasksList"))}
                className="select-none touch-manipulation min-h-[44px] min-w-[44px] hover:bg-gray-100 rounded-xl"
              >
                <ArrowRight className="w-5 h-5" />
              </Button>
              <div>
                <div className="flex items-center gap-2">
                  {task.task_number && (
                    <span className="text-xs font-mono bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full border border-teal-200">{task.task_number}</span>
                  )}
                  <h1 className="text-lg font-bold text-gray-900">
                    {mode === "create"
                      ? "مهمة جديدة"
                      : mode === "edit"
                      ? "تعديل المهمة"
                      : formData.title || "تفاصيل المهمة"}
                  </h1>
                </div>
                {currentStatus && (
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: currentStatus.color }}></span>
                    <span className="text-xs text-gray-500">{currentStatus.name}</span>
                    {currentPriority && (
                      <>
                        <span className="text-gray-300">•</span>
                        <span className="text-xs" style={{ color: currentPriority.color }}>{currentPriority.name}</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {(task.inbox_item_id || (mode === "create" && task.inbox_item_id)) && (
                <LinkedInboxButton inboxItemId={task.inbox_item_id} currentUser={currentUser} />
              )}
              {mode === "create" && onSaveDraft && (
                <Button
                  onClick={handleSaveDraft}
                  disabled={isSaving}
                  variant="outline"
                  className="border-amber-300 text-amber-700 hover:bg-amber-50 select-none touch-manipulation min-h-[44px] rounded-xl"
                  style={{ fontSize: '14px' }}
                >
                  <FileText className="w-4 h-4 ml-2" />
                  حفظ كمسودة
                </Button>
              )}
              {!isViewMode && canEdit && (
                <Button
                  onClick={handleSubmit}
                  disabled={isSaving}
                  className="bg-teal-600 hover:bg-teal-700 select-none touch-manipulation min-h-[44px] rounded-xl shadow-md"
                  style={{ fontSize: '14px' }}
                >
                  <Save className="w-4 h-4 ml-2" />
                  {isSaving ? "جاري الحفظ..." : "حفظ المهمة"}
                </Button>
              )}
              {isViewMode && canEdit && (
                <Link to={createPageUrl("EditTask") + `?id=${task.id}`}>
                  <Button variant="outline" className="select-none touch-manipulation min-h-[44px] rounded-xl border-teal-200 text-teal-700 hover:bg-teal-50" style={{ fontSize: '14px' }}>
                    <Edit className="w-4 h-4 ml-2" />
                    تعديل
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 md:p-6">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Main Content - Left Side */}
          <div className="flex-1 space-y-6 min-w-0">
            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab} dir="rtl">
              <div className="flex items-center gap-2 flex-wrap">
              <TabsList className="bg-white border shadow-sm rounded-xl p-1 flex-wrap h-auto gap-1">
                <TabsTrigger value="task" className="rounded-lg data-[state=active]:bg-teal-600 data-[state=active]:text-white data-[state=active]:shadow-sm">
                  <FileText className="w-4 h-4 ml-1.5" />
                  المهمة
                </TabsTrigger>
                <TabsTrigger value="comments" className="rounded-lg data-[state=active]:bg-teal-600 data-[state=active]:text-white data-[state=active]:shadow-sm">
                  <MessageSquare className="w-4 h-4 ml-1.5" />
                  التعليقات
                  {comments.length > 0 && <span className="mr-1.5 bg-teal-100 text-teal-700 text-xs px-1.5 py-0.5 rounded-full data-[state=active]:bg-white data-[state=active]:text-teal-700">{comments.length}</span>}
                </TabsTrigger>
                <TabsTrigger value="subtasks" className="rounded-lg data-[state=active]:bg-teal-600 data-[state=active]:text-white data-[state=active]:shadow-sm">
                  <ListTodo className="w-4 h-4 ml-1.5" />
                  المهام الفرعية
                  {subTasks.length > 0 && <span className="mr-1.5 bg-teal-100 text-teal-700 text-xs px-1.5 py-0.5 rounded-full">{subTasks.length}</span>}
                </TabsTrigger>

                {task.parent_task_id && parentTask && (
                  <TabsTrigger value="parent" className="rounded-lg data-[state=active]:bg-purple-600 data-[state=active]:text-white data-[state=active]:shadow-sm">
                    <GitBranch className="w-4 h-4 ml-1.5" />
                    المهمة الرئيسية
                  </TabsTrigger>
                )}
                <TabsTrigger value="history" className="rounded-lg data-[state=active]:bg-teal-600 data-[state=active]:text-white data-[state=active]:shadow-sm">
                  <History className="w-4 h-4 ml-1.5" />
                  السجل
                </TabsTrigger>
              </TabsList>

              {/* Tags Popover */}
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    title="الوسوم"
                    className={`relative flex items-center justify-center w-9 h-9 rounded-xl border bg-white shadow-sm hover:bg-gray-50 transition-colors shrink-0 ${formData.tags?.length > 0 ? 'border-teal-400 text-teal-600' : 'border-gray-200 text-gray-500'}`}
                  >
                    <Tag className="w-4 h-4" />
                    {formData.tags?.length > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-teal-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold leading-none">{formData.tags.length}</span>
                    )}
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-72 p-4" dir="rtl">
                  <h3 className="font-semibold text-gray-700 mb-3 flex items-center gap-2 text-sm">
                    <Tag className="w-4 h-4" />
                    الوسوم
                  </h3>
                  <div className="flex flex-wrap gap-2 mb-3 min-h-[24px]">
                    {(!formData.tags || formData.tags.length === 0) && <p className="text-xs text-gray-400">لا توجد وسوم</p>}
                    {(formData.tags || []).map((tag) => (
                      <Badge key={tag} variant="secondary" className="flex items-center gap-1">
                        {tag}
                        {!isViewMode && (
                          <button onClick={() => removeTag(tag)} className="mr-1">
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </Badge>
                    ))}
                  </div>
                  {!isViewMode && (
                    <div className="flex gap-2">
                      <Input
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        placeholder="أضف وسم..."
                        className="flex-1 h-8 text-sm"
                        onKeyPress={(e) => e.key === "Enter" && addTag()}
                      />
                      <Button size="sm" variant="outline" onClick={addTag} className="h-8 px-2">
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </PopoverContent>
              </Popover>

              {/* Recurrence & Reminder Icons */}
              <button
                title="التكرار"
                onClick={() => setActiveTab("recurrence")}
                className={`relative flex items-center justify-center w-9 h-9 rounded-xl border bg-white shadow-sm hover:bg-gray-50 transition-colors shrink-0 ${formData.recurrence?.enabled ? 'border-indigo-400 text-indigo-600' : 'border-gray-200 text-gray-500'}`}
              >
                <RefreshCw className="w-4 h-4" />
                {formData.recurrence?.enabled && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-indigo-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold leading-none">✓</span>
                )}
              </button>

              <button
                title="التذكير"
                onClick={() => setActiveTab("reminder")}
                className={`relative flex items-center justify-center w-9 h-9 rounded-xl border bg-white shadow-sm hover:bg-gray-50 transition-colors shrink-0 ${formData.reminder?.enabled ? 'border-amber-400 text-amber-600' : 'border-gray-200 text-gray-500'}`}
              >
                <Bell className="w-4 h-4" />
                {formData.reminder?.enabled && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-amber-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold leading-none">✓</span>
                )}
              </button>

              {/* Link Popover */}
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    title="الموقع والرابط"
                    className={`relative flex items-center justify-center w-9 h-9 rounded-xl border bg-white shadow-sm hover:bg-gray-50 transition-colors shrink-0 ${(formData.location || formData.link) ? 'border-blue-400 text-blue-600' : 'border-gray-200 text-gray-500'}`}
                  >
                    <LinkIcon className="w-4 h-4" />
                    {(formData.location || formData.link) && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-blue-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold leading-none">
                        {[formData.location, formData.link].filter(Boolean).length}
                      </span>
                    )}
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-80 p-4" dir="rtl">
                  <h3 className="font-semibold text-gray-700 mb-3 text-sm flex items-center gap-2">
                    <LinkIcon className="w-4 h-4" />
                    روابط إضافية
                  </h3>
                  <div className="space-y-3">
                    <div>
                      <Label className="text-xs text-gray-500 flex items-center gap-1 mb-1">
                        <MapPin className="w-3 h-3" />
                        الموقع
                      </Label>
                      {isViewMode ? (
                        <p className="text-sm">{formData.location || "----"}</p>
                      ) : (
                        <Input value={formData.location} onChange={(e) => handleChange("location", e.target.value)} placeholder="أدخل الموقع..." className="h-8 text-sm" />
                      )}
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500 flex items-center gap-1 mb-1">
                        <LinkIcon className="w-3 h-3" />
                        رابط
                      </Label>
                      {isViewMode ? (
                        formData.link ? (
                          <a href={formData.link} target="_blank" rel="noopener noreferrer" className="text-sm text-teal-600 hover:underline truncate block">{formData.link}</a>
                        ) : (
                          <p className="text-sm">----</p>
                        )
                      ) : (
                        <Input value={formData.link} onChange={(e) => handleChange("link", e.target.value)} placeholder="https://..." className="h-8 text-sm" />
                      )}
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              {/* Status Icon */}
              {!isViewMode && (
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      title="الحالة"
                      className={`relative flex items-center justify-center w-9 h-9 rounded-xl border bg-white shadow-sm hover:bg-gray-50 transition-colors shrink-0`}
                      style={{ borderColor: currentStatus?.color || '#d1d5db', color: currentStatus?.color || '#9ca3af' }}
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-64 p-3" dir="rtl">
                    <div className="space-y-2">
                      {availableStatuses.map((status) => (
                      <button
                      key={status.id}
                      onClick={() => {
                      const err = validateStatusChange(status.id);
                      if (err) return;

                      // التحقق من الحاجة للتقييم الإجباري
                      if (checkQualityRatingRequired(status.id)) {
                      setPendingStatusId(status.id);
                      setShowQualityDialog(true);
                      return;
                      }

                      handleChange("status_id", status.id);
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                      formData.status_id === status.id 
                      ? 'bg-gray-100 font-medium' 
                      : 'hover:bg-gray-50'
                      }`}
                      >
                      <div 
                      className="w-3 h-3 rounded-full shrink-0" 
                      style={{ backgroundColor: status.color }}
                      ></div>
                      {status.name}
                      </button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
              {isViewMode && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        title="الحالة"
                        className={`relative flex items-center justify-center w-9 h-9 rounded-xl border bg-white shadow-sm`}
                        style={{ borderColor: currentStatus?.color || '#d1d5db', color: currentStatus?.color || '#9ca3af' }}
                        disabled
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="text-sm">{currentStatus?.name || "بدون حالة"}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              </div>

              {/* Task Tab */}
              <TabsContent value="task" className="mt-4">
                <Card className="p-6 shadow-lg border-none rounded-2xl">


                  {/* Title */}
                  <div className="mb-6">
                    <h3 className="text-sm font-semibold text-gray-500 mb-2">عنوان المهمة</h3>
                    {isViewMode ? (
                      <div className="text-xl font-bold text-gray-900 bg-gray-50 p-3 rounded-lg border">
                        {formData.title}
                      </div>
                    ) : (
                     <Input
                       value={formData.title}
                       onChange={(e) => handleChange("title", e.target.value)}
                       placeholder="أدخل عنوان المهمة..."
                       className="text-lg font-semibold min-h-[44px]"
                       style={{ fontSize: '16px' }}
                     />
                    )}
                  </div>

                  {/* Description */}
                  <div className="mb-6">
                    <h3 className="text-sm font-semibold text-gray-500 mb-2 flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      الوصف
                    </h3>
                    {isViewMode ? (
                      <TaskDescriptionView description={formData.description} />
                    ) : (
                     <Textarea
                       value={formData.description}
                       onChange={(e) => handleChange("description", e.target.value)}
                       placeholder="أضف وصفاً للمهمة..."
                       className="min-h-32"
                       style={{ fontSize: '14px' }}
                     />
                    )}
                  </div>

                  {/* Attachments */}
                  <div className="mb-6">
                    <h3 className="text-sm font-semibold text-gray-500 mb-2 flex items-center gap-2">
                      <Paperclip className="w-4 h-4" />
                      المرفقات
                    </h3>

                    <SecureAttachmentBox
                    attachments={formData.attachments}
                    onChange={(newAttachments) => handleChange("attachments", newAttachments)}
                    parentEntityType="task"
                    parentEntityId={task.id || ""}
                    permissionGroups={taskRelevantPermissionGroups}
                    readOnly={isViewMode}
                    showHistory={true}
                    currentUser={currentUser}
                    requestCreatorEmail={task.created_by || ""}
                    allowRestrictionsManagement={!isViewMode}
                    userPermissionGroupIds={(() => {
                      const ud = allUsersWithPermissions.find(u => u.id === currentUser?.id);
                      return ud?.permission_group_ids || [];
                    })()}
                    taskAssigneeIds={formData.assignee_ids}
                    taskCreatedBy={task.created_by || ""}
                    allTaskUsers={allUsersWithPermissions.length > 0 ? allUsersWithPermissions : users}
                    enableSignature={true}
                    noAssigneesYet={(formData.task_category !== "personal") && (!formData.assignee_ids || formData.assignee_ids.length === 0)}
                    signatureEligibleUsers={(() => {
                      const allU = allUsersWithPermissions.length > 0 ? allUsersWithPermissions : users;
                      const assigneeIds = formData.assignee_ids || [];
                      return allU
                        .filter(u => assigneeIds.includes(u.id))
                        .map(u => ({ id: u.id, name: u.display_name || u.full_name || u.email, email: u.email }));
                    })()}
                    taskCompanyIds={formData.company_ids || []}
                    allCompanies={companies}
                    taskNumber={task.task_number || null}
                    taskId={task.id || null}
                    requestedById={task.assigner_id || currentUser?.id || null}
                    requestedByName={(() => { const u = users.find(x => x.id === (task.assigner_id || currentUser?.id)); return u?.display_name || u?.full_name || u?.email || currentUser?.full_name || null; })()}
                    requestedByEmail={(() => { const u = users.find(x => x.id === (task.assigner_id || currentUser?.id)); return u?.email || currentUser?.email || null; })()}
                    />
                  </div>

                  {/* Sub-tasks Checklist */}
                  <div className="mb-6">
                    <SubTasksChecklist
                      subTasks={formData.sub_tasks_checklist}
                      onChange={(updated) => {
                        handleChange("sub_tasks_checklist", updated);
                        // إذا كان المستخدم لا يملك صلاحية تعديل المهمة الكاملة
                        // لكنه يملك صلاحية تعديل النقاط، احفظ مباشرة
                        if (!canEdit && canEditChecklist && onSaveChecklist) {
                          onSaveChecklist(updated);
                        }
                      }}
                      isViewMode={isViewMode || (!canEdit && canEditChecklist)}
                      canEditChecklist={canEditChecklist && !(!canEdit && canEditChecklist)}
                      currentUser={currentUser}
                      taskAssigneeIds={task.assignee_ids || formData.assignee_ids || []}
                      permissionGroups={permissionGroups}
                      allUsersWithPermissions={allUsersWithPermissions}
                    />
                  </div>
                  </Card>
              </TabsContent>

              {/* Comments Tab */}
               <TabsContent value="comments" className="mt-4">
                 {mode !== "create" && task.id && (
                   <TaskCommentsSection
                     taskId={task.id}
                     taskNumber={task.task_number}
                     comments={comments}
                     isLoading={isLoading}
                     currentUser={currentUser}
                     taskAssigneeIds={formData.assignee_ids}
                     taskCreatedBy={task.created_by || ""}
                     allTaskUsers={allUsersWithPermissions.length > 0 ? allUsersWithPermissions : users}
                   />
                 )}
                 {mode === "create" && (
                   <Card className="p-6 shadow-lg border-none">
                     <p className="text-gray-500 text-center">يمكنك إضافة التعليقات بعد إنشاء المهمة</p>
                   </Card>
                 )}
               </TabsContent>

              {/* Sub Tasks Tab */}
              <TabsContent value="subtasks" className="mt-4">
                <Card className="p-6 shadow-lg border-none">
                  <SubTasksTree
                    parentTask={task}
                    subTasks={subTasks}
                    allTasks={subTasks}
                    taskStatuses={taskStatuses}
                    mode={mode}
                  />
                </Card>
              </TabsContent>

              {/* Parent Task Tab */}
              {task.parent_task_id && parentTask && (
                <TabsContent value="parent" className="mt-4">
                  <Card className="p-6 shadow-lg border-none">
                    <div className="bg-gradient-to-l from-purple-50 to-white p-4 rounded-lg border-2 border-purple-200">
                      <div className="flex items-center gap-2 mb-4">
                        <GitBranch className="w-5 h-5 text-purple-600" />
                        <span className="text-lg font-semibold text-purple-700">المهمة الرئيسية</span>
                      </div>
                      
                      <div className="space-y-3">
                        {/* Task Number */}
                        {parentTask.task_number && (
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-500">رقم المهمة:</span>
                            <span className="font-mono text-gray-700">{parentTask.task_number}</span>
                          </div>
                        )}
                        
                        {/* Title */}
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-500">العنوان:</span>
                          <span className="font-semibold text-gray-900">{parentTask.title}</span>
                        </div>
                        
                        {/* Status */}
                        {(() => {
                          const parentStatus = taskStatuses.find(s => s.id === parentTask.status_id);
                          return parentStatus ? (
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-gray-500">الحالة:</span>
                              <Badge
                                style={{
                                  backgroundColor: parentStatus.color + "20",
                                  color: parentStatus.color,
                                  borderColor: parentStatus.color,
                                }}
                              >
                                {parentStatus.name}
                              </Badge>
                            </div>
                          ) : null;
                        })()}
                        
                        {/* Priority */}
                        {(() => {
                          const parentPriority = taskPriorities.find(p => p.id === parentTask.priority_id);
                          return parentPriority ? (
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-gray-500">الأولوية:</span>
                              <Badge
                                style={{
                                  backgroundColor: parentPriority.color + "20",
                                  color: parentPriority.color,
                                  borderColor: parentPriority.color,
                                }}
                              >
                                {parentPriority.name}
                              </Badge>
                            </div>
                          ) : null;
                        })()}
                        
                        {/* Description */}
                        {parentTask.description && (
                          <div>
                            <span className="text-sm text-gray-500 block mb-1">الوصف:</span>
                            <p className="text-gray-700 bg-white p-3 rounded border text-sm">
                              {parentTask.description}
                            </p>
                          </div>
                        )}
                      </div>
                      
                      {/* Link to Parent Task */}
                      <div className="mt-4 pt-4 border-t border-purple-200">
                        <Link to={createPageUrl("TaskDetails") + `?id=${parentTask.id}`}>
                          <Button className="bg-purple-600 hover:bg-purple-700 w-full">
                            <ExternalLink className="w-4 h-4 ml-2" />
                            الانتقال للمهمة الرئيسية
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </Card>
                </TabsContent>
              )}

              {/* Recurrence Tab */}
              {activeTab === "recurrence" && (
                <div className="mt-4">
                  <Card className="p-6 shadow-lg border-none rounded-2xl">
                    <div className="flex items-center gap-3 mb-5 pb-4 border-b">
                      <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
                        <RefreshCw className="w-5 h-5 text-indigo-600" />
                      </div>
                      <div>
                        <h2 className="font-bold text-gray-800 text-base">تكرار المهمة</h2>
                        <p className="text-xs text-gray-500">ضبط جدولة المهمة للتكرار التلقائي</p>
                      </div>
                      {formData.recurrence?.enabled && (
                        <Badge className="mr-auto bg-indigo-100 text-indigo-700 border border-indigo-200">مفعّل</Badge>
                      )}
                    </div>
                    <RecurrenceSettings
                      recurrence={formData.recurrence}
                      onChange={(newRecurrence) => handleChange("recurrence", newRecurrence)}
                      isViewMode={isViewMode}
                      taskId={task.id}
                      startDate={formData.start_date}
                      isRecurringMode={isRecurringMode}
                    />
                  </Card>
                </div>
              )}

              {/* Reminder Tab */}
              {activeTab === "reminder" && (
                <div className="mt-4">
                  <Card className="p-6 shadow-lg border-none rounded-2xl">
                    <div className="flex items-center gap-3 mb-5 pb-4 border-b">
                      <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                        <Bell className="w-5 h-5 text-amber-600" />
                      </div>
                      <div>
                        <h2 className="font-bold text-gray-800 text-base">تذكير المهمة</h2>
                        <p className="text-xs text-gray-500">استلام تنبيه قبل موعد استحقاق المهمة</p>
                      </div>
                      <div className="mr-auto flex items-center gap-2">
                        {formData.reminder?.enabled && (
                          <Badge className="bg-amber-100 text-amber-700 border border-amber-200">مفعّل</Badge>
                        )}
                        {!isViewMode && (
                          <Switch
                            checked={formData.reminder?.enabled}
                            onCheckedChange={(checked) =>
                              handleChange("reminder", { ...formData.reminder, enabled: checked })
                            }
                          />
                        )}
                      </div>
                    </div>
                    {!formData.reminder?.enabled ? (
                      <div className="text-center py-10 text-gray-400">
                        <Bell className="w-12 h-12 mx-auto mb-3 text-gray-200" />
                        <p className="font-medium text-gray-500">التذكير غير مفعّل</p>
                        {!isViewMode && <p className="text-xs mt-1">فعّل التذكير من المفتاح أعلاه لضبط وقت التنبيه</p>}
                      </div>
                    ) : (
                      <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
                        <p className="text-sm font-medium text-amber-800 mb-3">سأُذكَّر قبل الاستحقاق بـ:</p>
                        {isViewMode ? (
                          <div className="flex items-center gap-2">
                            <span className="text-2xl font-bold text-amber-700">{formData.reminder.value}</span>
                            <span className="text-gray-600">
                              {formData.reminder.unit === "hours" ? "ساعة" : formData.reminder.unit === "days" ? "يوم" : "أسبوع"}
                            </span>
                          </div>
                        ) : (
                          <div className="flex gap-3">
                            <Input
                              type="number"
                              value={formData.reminder.value}
                              onChange={(e) =>
                                handleChange("reminder", { ...formData.reminder, value: parseInt(e.target.value) })
                              }
                              className="w-24 h-10 text-center text-lg font-bold"
                            />
                            <Select
                              value={formData.reminder.unit}
                              onValueChange={(val) =>
                                handleChange("reminder", { ...formData.reminder, unit: val })
                              }
                            >
                              <SelectTrigger className="flex-1 h-10">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent align="end">
                                <SelectItem value="hours">ساعات</SelectItem>
                                <SelectItem value="days">أيام</SelectItem>
                                <SelectItem value="weeks">أسابيع</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                        {formData.due_date && (
                          <p className="text-xs text-amber-600 mt-3 flex items-center gap-1.5">
                            <Bell className="w-3 h-3" />
                            سيصلك التنبيه قبل {formData.reminder.value} {formData.reminder.unit === "hours" ? "ساعة" : formData.reminder.unit === "days" ? "يوم" : "أسبوع"} من موعد الاستحقاق
                          </p>
                        )}
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {/* History Tab */}
              {activeTab === "history" && (
              <div className="mt-4">
                <Card className="p-6 shadow-lg border-none">
                  {(() => {
                    const getStatusName = (statusId) => {
                      const status = taskStatuses.find(s => s.id === statusId);
                      return status?.name || statusId || "غير محدد";
                    };

                    const actionTypeMap = {
                      created: { type: 'created', title: 'إنشاء المهمة' },
                      status_changed: { type: 'edited', title: 'تغيير الحالة' },
                      comment_added: { type: 'commented', title: 'تعليق جديد' },
                      edited: { type: 'edited', title: 'تعديل المهمة' },
                      review_approved: { type: 'approved', title: 'قبول المراجعة' },
                      review_rejected: { type: 'rejected', title: 'رفض المراجعة' },
                      assigned_for_review: { type: 'pending', title: 'إحالة للمراجعة' },
                      reassigned_after_rejection: { type: 'warning', title: 'إعادة إسناد بعد الرفض' },
                      sms_sent: { type: 'sms', title: 'إرسال رسالة SMS' },
                    };

                    const transformedHistory = history.map(entry => {
                      const actor = users.find(u => u.email === entry.created_by);
                      const mapped = actionTypeMap[entry.action_type] || { type: 'warning', title: entry.action_type };
                      
                      let description = '';
                      if (entry.action_type === 'status_changed') {
                        description = `من "${getStatusName(entry.old_value)}" إلى "${getStatusName(entry.new_value)}"`;
                      } else if (entry.action_type === 'comment_added') {
                        description = entry.new_value || '';
                      } else if (entry.action_type === 'assigned_for_review') {
                        description = `المنفذ: ${entry.details?.executor_names || ''} → المراجع: ${entry.details?.reviewer_name || ''}`;
                      } else if (entry.action_type === 'review_approved') {
                        description = `أُعيد الإسناد للمنفذ: ${entry.details?.executor_names || ''}`;
                      } else if (entry.action_type === 'review_rejected') {
                        description = `السبب: ${entry.details?.reason || ''} — الحالة الجديدة: ${getStatusName(entry.new_value)}`;
                      } else if (entry.action_type === 'reassigned_after_rejection') {
                        description = `المنفذ: ${entry.details?.executor_names || ''}`;
                      } else if (entry.action_type === 'sms_sent') {
                        const recipientName = entry.details?.recipient_name || '';
                        const smsText = entry.new_value || '';
                        description = `إلى: ${recipientName}${smsText ? `\n"${smsText}"` : ''}`;
                      }

                      const resolvedUserName = entry.action_type === 'sms_sent' && entry.details?.sender_name
                        ? entry.details.sender_name
                        : (actor?.display_name || entry.created_by);

                      return {
                        id: entry.id,
                        created_date: entry.created_date,
                        type: mapped.type,
                        title: mapped.title,
                        description,
                        user_name: resolvedUserName,
                      };
                    });

                    return <ActivityTimeline activities={transformedHistory} direction="ascending" />;
                    })()}
                    </Card>
                    </div>
                    )}
                    </Tabs>

            </div>

            {/* Sidebar - Right Side */}
          <div className="w-full lg:w-[420px] shrink-0 space-y-4">
          {/* Assigned Users */}
            <Card className="p-4 shadow-lg border-none rounded-2xl">
              <h3 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <Users className="w-4 h-4" />
                المسند إليهم
                {task.assignment_type === "review" && (
                  <span className="mr-auto text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium border border-amber-200">
                    🔍 للمراجعة
                  </span>
                )}
                {task.assignment_type === "execution" && task.id && (
                  <span className="mr-auto text-xs bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full font-medium border border-teal-200">
                    ⚙ للتنفيذ
                  </span>
                )}
              </h3>
              
              {/* Task Category - شخصية / مسندة */}
              {!isViewMode && (
                <div className="mb-4 pb-4 border-b">
                  <Label className="text-xs text-gray-500 mb-2 block">تصنيف المهمة</Label>
                  <div className="flex border rounded-lg overflow-hidden">
                    <button
                     type="button"
                     onClick={() => {
                       handleChange("task_category", "personal");
                       // عند اختيار شخصية: صفّر القائمة وأسند للمستخدم الحالي فقط
                       setFormData(prev => ({
                         ...prev,
                         task_category: "personal",
                         assignee_ids: currentUserForCategory ? [currentUserForCategory.id] : [],
                         company_ids: [],
                       }));
                     }}
                     className={`flex-1 py-2 px-3 text-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
                       (formData.task_category || "assigned") === "personal"
                         ? "bg-purple-600 text-white"
                         : "bg-white text-gray-700 hover:bg-gray-50"
                     }`}
                    >
                     <User className="w-4 h-4" />
                     شخصية
                    </button>
                    <button
                     type="button"
                     onClick={() => {
                       // عند اختيار مسندة: صفّر القائمة تماماً
                       setFormData(prev => ({
                         ...prev,
                         task_category: "assigned",
                         assignee_ids: [],
                         company_ids: [],
                       }));
                     }}
                     className={`flex-1 py-2 px-3 text-sm font-medium transition-colors flex items-center justify-center gap-1.5 border-r ${
                       (formData.task_category || "assigned") === "assigned"
                         ? "bg-teal-600 text-white"
                         : "bg-white text-gray-700 hover:bg-gray-50"
                     }`}
                    >
                     <Users className="w-4 h-4" />
                     مسندة
                    </button>
                  </div>
                
                </div>
              )}

              {isViewMode && (
                <div className="mb-4 pb-4 border-b">
                  <Label className="text-xs text-gray-500 mb-1 block">تصنيف المهمة</Label>
                  <Badge className={formData.task_category === "personal" ? "bg-purple-100 text-purple-700" : "bg-teal-100 text-teal-700"}>
                    {formData.task_category === "personal" ? "شخصية" : "مسندة"}
                  </Badge>
                </div>
              )}

              {/* Task Type */}
              <div className="mb-4 pb-4 border-b">
                <Label className="text-xs text-gray-500 mb-2 block">نوع المهمة</Label>
                {isViewMode ? (
                  <Badge variant="outline">{taskTypeLabels[formData.task_type]}</Badge>
                ) : (
                  <Select
                    value={formData.task_type}
                    onValueChange={(val) => {
                      handleChange("task_type", val);
                      // إذا تم تغيير النوع لفردية، أبقِ موظفاً واحداً فقط
                      if (val === "individual" && formData.assignee_ids.length > 1) {
                        handleChange("assignee_ids", [formData.assignee_ids[0]]);
                      }
                    }}
                    disabled={(formData.task_category || "assigned") === "personal"}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="individual">فردية</SelectItem>
                      <SelectItem value="multi_parallel" disabled className="opacity-40 cursor-not-allowed">
                        متعددة متوازية (قريباً)
                      </SelectItem>
                      <SelectItem value="multi_sequential" disabled className="opacity-40 cursor-not-allowed">
                        متعددة متسلسلة (قريباً)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* المنشئ - يظهر دائماً في وضع التعديل والعرض */}
              {!isViewMode && (() => {
                const creator = users.find(u => u.id === (task.assigner_id || formData.assigner_id) || u.email === task.created_by);
                if (!creator) return null;
                return (
                  <div className="flex items-center gap-2 p-2 bg-blue-50 rounded border border-blue-200 flex-wrap mb-3">
                    <div className="flex items-center gap-2">
                      {creator.profile_image ? (
                        <img src={creator.profile_image} alt={creator.display_name || creator.email} className="w-8 h-8 rounded-full object-cover border border-blue-200 shrink-0" style={{ minWidth: 32, minHeight: 32 }} />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-sm font-medium shrink-0" style={{ minWidth: 32, minHeight: 32 }}>
                          {(creator.display_name || creator.email || "؟").charAt(0)}
                        </div>
                      )}
                      <span className="text-sm text-gray-800">{creator.display_name || creator.email}</span>
                    </div>
                    <Badge variant="outline" className="mr-auto text-xs bg-blue-100 text-blue-700 border-blue-300">
                      <User className="w-3 h-3 ml-1" />
                      المنشئ
                    </Badge>
                  </div>
                );
              })()}

              {isViewMode ? (
                <AssigneesViewBox
                  assigneeIds={formData.assignee_ids}
                  users={users}
                  companies={companies}
                  task={task}
                />
              ) : (
                <AssigneesList
                  assigneeIds={formData.assignee_ids}
                  users={users}
                  companies={companies}
                  isViewMode={isViewMode}
                  taskCategory={formData.task_category}
                  taskType={formData.task_type}
                  onToggleAssignee={toggleAssignee}
                />
              )}
              </Card>



              {/* Mentioned Assignees */}
            {(formData.mentioned_assignee_ids?.length > 0 || task.mentioned_assignee_ids?.length > 0) && (
              <Card className="p-4 shadow-lg border-none">
                <h3 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <AtSign className="w-4 h-4" />
                  المسند لهم من خلال @
                </h3>
                <div className="space-y-2">
                  {(formData.mentioned_assignee_ids || task.mentioned_assignee_ids || []).map((id) => {
                    const user = getAssigneeById(id);
                    return (
                      <div key={id} className="flex items-center gap-2 p-2 bg-purple-50 rounded border border-purple-200">
                        {user?.profile_image ? (
                          <img
                            src={user.profile_image}
                            alt={user?.display_name || user?.email}
                            className="w-8 h-8 rounded-full object-cover border border-gray-200 shrink-0"
                            style={{ minWidth: '32px', minHeight: '32px' }}
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-sm font-medium shrink-0" style={{ minWidth: '32px', minHeight: '32px' }}>
                            {(user?.display_name || user?.email || "؟").charAt(0)}
                          </div>
                        )}
                        <span className="text-sm">{user?.display_name || user?.email}</span>
                        <Badge variant="outline" className="mr-auto text-xs bg-purple-100 text-purple-700 border-purple-300">
                          <AtSign className="w-3 h-3 ml-1" />
                          تم الإشارة إليه
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* Settings */}
            <Card className="p-4 shadow-lg border-none rounded-2xl">
              <h3 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <Settings className="w-4 h-4" />
                الإعدادات
              </h3>
              <div className="space-y-3">
                {/* Task Classification & Priority Row */}
                <div className="grid grid-cols-2 gap-3">
                  {/* Task Classification */}
                  <div className="p-2 bg-gray-50 rounded">
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="w-4 h-4 text-gray-500" />
                      <span className="text-sm">التصنيف</span>
                    </div>
                    {isViewMode ? (
                      <Badge variant="outline">
                        {formData.task_classification === "task" ? "مهمة" : "اجتماع"}
                      </Badge>
                    ) : (
                      <Select
                        value={formData.task_classification}
                        onValueChange={(val) => handleChange("task_classification", val)}
                      >
                        <SelectTrigger className="w-full h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent align="end">
                          <SelectItem value="task">مهمة</SelectItem>
                          <SelectItem value="meeting">اجتماع</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  {/* Priority */}
                  <div className="p-2 bg-gray-50 rounded">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangle className="w-4 h-4 text-gray-500" />
                      <span className="text-sm">الأولوية</span>
                    </div>
                    {isViewMode ? (
                      currentPriority ? (
                        <Badge
                          style={{
                            backgroundColor: currentPriority.color + "20",
                            color: currentPriority.color,
                            borderColor: currentPriority.color,
                          }}
                        >
                          {currentPriority.name}
                        </Badge>
                      ) : (
                        <span className="text-sm text-gray-500">----</span>
                      )
                    ) : (
                      <Select
                        value={formData.priority_id}
                        onValueChange={(val) => handleChange("priority_id", val)}
                      >
                        <SelectTrigger className="w-full h-8">
                          <SelectValue placeholder="اختر الأولوية" />
                        </SelectTrigger>
                        <SelectContent align="end">
                          {taskPriorities
                            .filter((p) => p.is_active)
                            .map((priority) => (
                              <SelectItem key={priority.id} value={priority.id}>
                                {priority.name}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>

                {/* Divider */}
                <div className="border-t my-3"></div>

                {/* Start Date & Time */}
                <div className="p-2 bg-gray-50 rounded">
                  <div className="flex items-center gap-2 mb-2">
                    <CalendarIcon className="w-4 h-4 text-gray-500" />
                    <span className="text-sm whitespace-nowrap">تاريخ ووقت البداية</span>
                  </div>
                  {isViewMode ? (
                    <span className="text-sm text-gray-700">
                      {formData.start_date ? formatDateTime(formData.start_date) : "----"}
                    </span>
                  ) : (
                   <StartDateInput
                     startDate={formData.start_date}
                     mode={mode}
                     taskSettings={taskSettings}
                     onStartDateChange={(val) => handleChange("start_date", val)}
                     defaultStartTimeOption={defaultStartTimeOption}
                     setDefaultStartTimeOption={setDefaultStartTimeOption}
                     saveDefaultTimeOption={saveDefaultTimeOption}
                   />
                       )}
                        </div>

                {/* Due Date & Time */}
                <div className="p-2 bg-gray-50 rounded">
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="w-4 h-4 text-gray-500" />
                    <span className="text-sm whitespace-nowrap">تاريخ ووقت الاستحقاق</span>
                  </div>
                  {isViewMode ? (
                    <span className="text-sm text-gray-700">
                      {formData.due_date ? formatDateTime(formData.due_date) : "----"}
                    </span>
                  ) : (
                    <div className="flex flex-col gap-1">
                    <div className="flex gap-2">
                      <input
                        type="datetime-local"
                        value={formData.due_date ? format(new Date(formData.due_date), "yyyy-MM-dd'T'HH:mm") : ""}
                        min={formData.start_date ? format(new Date(formData.start_date), "yyyy-MM-dd'T'HH:mm") : undefined}
                        onChange={(e) => {
                          if (!e.target.value) {
                            handleChange("due_date", "");
                            return;
                          }
                          const selectedDate = new Date(e.target.value);
                          if (formData.start_date && selectedDate < new Date(formData.start_date)) {
                            return; // منع الإدخال
                          }
                          handleChange("due_date", selectedDate.toISOString());
                        }}
                        className="w-0 min-w-0 flex-1 h-8 px-1 text-xs border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent cursor-pointer"
                        style={{ maxWidth: '160px' }}
                        />
                        <QuickTimeButtons
                        onSelect={(val) => {
                          const base = formData.start_date ? new Date(formData.start_date) : new Date();
                          let newDate;
                          switch(val) {
                            case 'now':
                              newDate = new Date(Math.max(base.getTime(), new Date().getTime()));
                              break;
                            case '1min':
                              newDate = new Date(base.getTime() + 60000);
                              break;
                            case '15min':
                              newDate = new Date(base.getTime() + 900000);
                              break;
                            case '30min':
                              newDate = new Date(base.getTime() + 1800000);
                              break;
                            case '1hour':
                               newDate = new Date(base.getTime() + 3600000);
                               break;
                             case 'next-hour-start':
                               const nextHour = new Date(base);
                               nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);
                               newDate = nextHour;
                               break;
                             case '2hours':
                              newDate = new Date(base.getTime() + 7200000);
                              break;
                            case 'tomorrow':
                              newDate = new Date(base.getTime() + 86400000);
                              break;
                            case 'after-tomorrow':
                              newDate = new Date(base.getTime() + 172800000);
                              break;
                            case 'week':
                              newDate = new Date(base.getTime() + 604800000);
                              break;
                            case 'month': {
                              const m = new Date(base);
                              m.setMonth(m.getMonth() + 1);
                              newDate = m;
                              break;
                            }
                            default:
                              newDate = base;
                          }
                          handleChange("due_date", newDate.toISOString());
                        }}
                        defaultOption={defaultDueTimeOption}
                        onSetDefault={(val) => {
                          setDefaultDueTimeOption(val);
                          saveDefaultTimeOption('due', val);
                        }}
                        placeholder="سريع"
                        />
                        </div>
                        {formData.start_date && formData.due_date && new Date(formData.due_date) < new Date(formData.start_date) && (
                          <p className="text-xs text-red-500 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            تاريخ الاستحقاق لا يمكن أن يكون قبل تاريخ البداية
                          </p>
                        )}
                        </div>
                        )}
                        </div>



                {/* Hours Row + Completed Date */}
                 {(() => {
                   const startD = formData.start_date;
                   const dueD = formData.due_date;
                   if (startD && dueD) {
                     const diffMs = new Date(dueD) - new Date(startD);
                     if (diffMs > 0) {
                       const autoHours = parseFloat((Math.floor(diffMs / 60000) / 60).toFixed(2));
                       if (formData.estimated_hours !== autoHours) {
                         setTimeout(() => handleChange("estimated_hours", autoHours), 0);
                       }
                     }
                   }
                   return null;
                 })()}
                 <TaskHoursSection
                   task={task}
                   formData={formData}
                   formatDateTime={formatDateTime}
                 />

                {/* Daily Hours - يظهر فقط للمهام متعددة الأيام */}
                {(() => {
                  const isMultiDay = formData.start_date && formData.due_date &&
                    new Date(formData.start_date).toDateString() !== new Date(formData.due_date).toDateString();
                  if (!isMultiDay) return null;
                  return (
                    <div className="p-2 bg-blue-50 rounded border border-blue-200">
                      <Label className="text-xs text-blue-700 mb-1 block flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        ساعات العمل اليومية على هذه المهمة
                      </Label>
                      {isViewMode ? (
                        <p className="text-sm text-gray-700">
                          {formData.daily_hours ? `${formData.daily_hours} ساعة/يوم` : "غير محدد (يُحسب من الدوام)"}
                        </p>
                      ) : (
                        <div className="space-y-1">
                          <Input
                            type="number"
                            min="0.5"
                            max="24"
                            step="0.5"
                            value={formData.daily_hours ?? ""}
                            onChange={(e) => handleChange("daily_hours", e.target.value === "" ? null : parseFloat(e.target.value) || null)}
                            placeholder="مثال: 4 (اتركه فارغاً لاحتساب كامل الدوام)"
                            className="h-8 text-sm"
                          />
                          <p className="text-xs text-blue-500">إذا تركته فارغاً، سيُحتسب تقاطع المهمة مع ساعات الدوام الكاملة</p>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* تقييم مدة الإنجاز + جودة الإنجاز */}
                <TaskRatingsPanel
                  task={task}
                  formData={formData}
                  taskSettings={taskSettings}
                  isViewMode={isViewMode}
                  onQualityChange={(val) => handleChange("quality_rating_value", val)}
                  onQualityReasonChange={(val) => handleChange("quality_rating_reason", val)}
                />

                {/* Progress Percentage */}
                <div className="p-2 bg-gray-50 rounded">
                  <Label className="text-xs text-gray-500 mb-2">نسبة الإنجاز</Label>
                  {isViewMode ? (
                    <Progress value={formData.progress_percentage} className="h-2" />
                  ) : (
                    <div className="flex gap-2 items-center" dir="rtl">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={formData.progress_percentage}
                        onChange={(e) => handleChange("progress_percentage", parseInt(e.target.value))}
                        className="flex-1"
                        style={{
                          direction: 'rtl',
                          WebkitAppearance: 'slider-horizontal',
                          accentColor: 'var(--button-color, #14b8a6)',
                        }}
                      />
                      <span className="text-xs text-gray-500 w-8 text-center">{formData.progress_percentage}%</span>
                    </div>
                  )}
                </div>
              </div>
            </Card>
            {/* SMS Notification */}
            {!isViewMode && selectedPrioritySmsShow && (
              <TaskSMSSection
                smsEnabled={formData.sms_enabled || false}
                smsAssignments={formData.sms_assignments || []}
                assigneeIds={formData.assignee_ids}
                users={allUsersWithPermissions.length > 0 ? allUsersWithPermissions : users}
                companies={companies}
                mode={mode}
                task={task}
                taskTitle={formData.title}
                taskNumber={task.task_number}
                onSmsEnabledChange={(val) => handleChange("sms_enabled", val)}
                onSmsAssignmentsChange={(val) => handleChange("sms_assignments", val)}
              />
            )}

            {/* Actions */}
            {isViewMode && onDelete && (
              <Card className="p-4 shadow-lg border-none rounded-2xl">
                <h3 className="font-semibold text-gray-700 mb-3">الإجراءات</h3>
                <div className="space-y-2">
                  <Button
                    variant="outline"
                    className="w-full justify-start text-red-600 hover:bg-red-50"
                    onClick={onDelete}
                  >
                    <Trash2 className="w-4 h-4 ml-2" />
                    حذف المهمة
                  </Button>
                </div>
              </Card>
            )}
          </div>
        </div>

        {/* Workload Box - Full Width at Bottom */}
        {formData.assignee_ids.length > 0 && (
          <div className="mt-6 w-full">
            <WorkloadBox
              assigneeIds={formData.assignee_ids}
              startDate={formData.start_date}
              dueDate={formData.due_date}
              users={users}
              currentTaskId={task.id || null}
              dailyHours={formData.daily_hours || null}
              currentTaskNumber={task.task_number || null}
              currentTaskTitle={formData.title || null}
              currentUser={currentUser}
              permissionGroups={permissionGroups}
              allUsers={allUsersWithPermissions.length > 0 ? allUsersWithPermissions : users}
              taskSettings={taskSettings}
            />
          </div>
        )}
      </div>
    </div>
  );
}