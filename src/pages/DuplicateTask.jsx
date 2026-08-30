import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useToast } from "@/components/ui/use-toast";
import TaskLayout from "../components/tasks/TaskLayout";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MessageSquare, Copy, Paperclip, CheckSquare, Square } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

export default function DuplicateTask() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const taskId = urlParams.get("id");

  const [currentUser, setCurrentUser] = useState(null);
  const [showCopyDialog, setShowCopyDialog] = useState(false);
  const [pendingFormData, setPendingFormData] = useState(null);
  const [copyOptions, setCopyOptions] = useState({
    copyAttachments: true,
    copyComments: true,
    copyCommentAttachments: true,
  });

  useEffect(() => {
    const loadUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    loadUser();
  }, []);

  // جلب المهمة الأصلية
  const { data: originalTask, isLoading: isLoadingTask } = useQuery({
    queryKey: ["task", taskId],
    queryFn: async () => {
      const tasks = await base44.entities.Task.filter({ id: taskId });
      return tasks[0];
    },
    enabled: !!taskId,
  });

  const { data: taskStatuses = [] } = useQuery({
    queryKey: ["task-statuses"],
    queryFn: () => base44.entities.TaskStatus.list("order"),
  });

  const { data: taskPriorities = [] } = useQuery({
    queryKey: ["task-priorities"],
    queryFn: async () => {
      const data = await base44.entities.TaskPriority.filter({ is_active: true });
      return data.sort((a, b) => (a.order || 0) - (b.order || 0));
    },
  });

  const { data: users = [] } = useQuery({
    queryKey: ["all-users-tasks"],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke("getAllUsers");
        return response.data?.users || [];
      } catch (error) {
        console.error("Error fetching users:", error);
        return [];
      }
    },
  });

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ['permission-groups'],
    queryFn: () => base44.entities.PermissionGroup.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-duplicate'],
    queryFn: () => base44.entities.Company.list(),
  });

  const { data: taskSettings = [] } = useQuery({
    queryKey: ["task-settings"],
    queryFn: () => base44.entities.TaskSettings.list(),
  });

  // إنشاء نسخة جديدة
  const duplicateMutation = useMutation({
    mutationFn: async ({ taskData: newTaskData, copyComments, copyAttachments, copyCommentAttachments }) => {
      // جلب إعدادات المهام لتوليد رقم فريد
      const settingsList = await base44.entities.TaskSettings.list();
      const settings = settingsList.length > 0 ? settingsList[0] : null;
      const prefix = settings?.task_number_prefix || "T";
      const digits = settings?.task_number_digits || 5;

      // حساب أكبر رقم موجود
      const allTasks = await base44.entities.Task.list();
      let maxNumber = 0;
      allTasks.forEach(task => {
        if (task.task_number) {
          const match = task.task_number.match(/\d+/);
          if (match) {
            const num = parseInt(match[0]);
            if (num > maxNumber) maxNumber = num;
          }
        }
      });
      const nextNumber = maxNumber + 1;
      const taskNumber = `${prefix}-${String(nextNumber).padStart(digits, "0")}`;

      // نسخ المرفقات فعلياً عبر تحميل الملف وإعادة رفعه (فقط إذا طلب المستخدم ذلك)
      let copiedAttachments = [];
      const originalAttachments = copyAttachments ? (originalTask?.attachments || []) : [];
      
      for (const att of originalAttachments) {
        try {
          // تحديد رابط التحميل
          let downloadUrl = att.url;
          
          // إذا كان الملف خاصاً (private) نحتاج signed URL
          if (att.file_uri && att.file_uri.includes('private')) {
            try {
              const signedRes = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: att.file_uri, expires_in: 300 });
              downloadUrl = signedRes.signed_url;
            } catch {
              // إذا فشل نستخدم url العادي
              downloadUrl = att.url;
            }
          }

          // تحميل الملف
          const response = await fetch(downloadUrl);
          const blob = await response.blob();
          const file = new File([blob], att.name, { type: att.type || blob.type });

          // رفع الملف من جديد كنسخة مستقلة
          const { file_url } = await base44.integrations.Core.UploadFile({ file });

          copiedAttachments.push({
            name: att.name,
            url: file_url,
            type: att.type,
            size: att.size,
            is_restricted: false, // النسخة الجديدة بدون قيود
            allowed_permission_group_ids: [],
            allowed_viewer_emails: [],
            uploaded_by: currentUser?.email || '',
            uploaded_date: new Date().toISOString(),
          });
        } catch (err) {
          console.error(`فشل نسخ المرفق: ${att.name}`, err);
          // تخطي المرفق الذي فشل نسخه
        }
      }

      // إزالة الحقول التي لا يجب نسخها
      const dataForCopy = {
        title: newTaskData.title,
        description: newTaskData.description,
        status_id: newTaskData.status_id,
        priority_id: newTaskData.priority_id,
        assigner_id: currentUser?.id || newTaskData.assigner_id,
        assignee_ids: newTaskData.assignee_ids || [],
        start_date: newTaskData.start_date,
        due_date: newTaskData.due_date,
        estimated_hours: newTaskData.estimated_hours,
        location: newTaskData.location,
        link: newTaskData.link,
        tags: newTaskData.tags || [],
        company_ids: newTaskData.company_ids || [],
        task_category: newTaskData.task_category,
        task_number: taskNumber,
        progress_percentage: newTaskData.progress_percentage || 0,
        attachments: copiedAttachments,
      };

      const newTask = await base44.entities.Task.create(dataForCopy);
      
      // تسجيل في السجل
      await base44.entities.TaskHistory.create({
        task_id: newTask.id,
        action_type: "created",
        new_value: `تم نسخها من المهمة رقم ${originalTask.task_number}`,
      });

      // نسخ التعليقات إذا طلب المستخدم ذلك
      let copiedCommentsCount = 0;
      if (copyComments) {
        const originalComments = await base44.entities.TaskComment.filter({ task_id: taskId });
        for (const comment of originalComments) {
          // نسخ مرفقات التعليق فعلياً
          let copiedCommentAttachments = [];
          for (const att of (comment.attachments || [])) {
            try {
              let downloadUrl = att.url;
              if (att.file_uri && att.file_uri.includes('private')) {
                try {
                  const signedRes = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: att.file_uri, expires_in: 300 });
                  downloadUrl = signedRes.signed_url;
                } catch { downloadUrl = att.url; }
              }
              const resp = await fetch(downloadUrl);
              const blob = await resp.blob();
              const file = new File([blob], att.name, { type: att.type || blob.type });
              const { file_url } = await base44.integrations.Core.UploadFile({ file });
              copiedCommentAttachments.push({ name: att.name, url: file_url, type: att.type });
            } catch (err) {
              console.error(`فشل نسخ مرفق التعليق: ${att.name}`, err);
            }
          }
          // نسخ مرفقات التعليق فقط إذا طلب المستخدم ذلك
          const finalCommentAttachments = copyCommentAttachments ? copiedCommentAttachments : [];
          await base44.entities.TaskComment.create({
            task_id: newTask.id,
            comment_text: comment.comment_text,
            attachments: finalCommentAttachments,
          });
          copiedCommentsCount++;
        }
      }

      return { newTask, copiedCount: copiedAttachments.length, totalCount: originalTask?.attachments?.length || 0, copiedCommentsCount };
    },
    onSuccess: ({ newTask, copiedCount, totalCount, copiedCommentsCount }) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      const parts = [];
      if (totalCount > 0) parts.push(`تم نسخ ${copiedCount} من ${totalCount} مرفق`);
      if (copiedCommentsCount > 0) parts.push(`${copiedCommentsCount} تعليق`);
      toast({ 
        title: "✓ تم نسخ المهمة بنجاح",
        description: parts.length > 0 ? parts.join(" • ") : undefined
      });
      
      // الانتقال لقائمة المهام
      navigate(createPageUrl("TasksList"));
    },
    onError: (error) => {
      toast({
        title: "خطأ في نسخ المهمة",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  if (!taskId || isLoadingTask) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center">
        <p className="text-gray-500">جاري التحميل...</p>
      </div>
    );
  }

  if (!originalTask) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center">
        <p className="text-gray-500">المهمة الأصلية غير موجودة</p>
      </div>
    );
  }

  // تحضير بيانات النسخة الجديدة
  const now = new Date();
  const newTaskData = {
    title: `${originalTask.title} (نسخة)`,
    description: originalTask.description,
    status_id: taskStatuses.find(s => s.is_initial)?.id || taskStatuses[0]?.id,
    priority_id: originalTask.priority_id,
    assignee_ids: originalTask.assignee_ids || [],
    start_date: originalTask.start_date && new Date(originalTask.start_date) > now ? originalTask.start_date : "",
    due_date: originalTask.due_date && new Date(originalTask.due_date) > now ? originalTask.due_date : "",
    estimated_hours: originalTask.estimated_hours,
    location: originalTask.location,
    link: originalTask.link,
    tags: originalTask.tags || [],
    company_ids: originalTask.company_ids || [],
    task_category: originalTask.task_category || "assigned",
    assigner_id: currentUser?.id,
    progress_percentage: 0,
  };

  return (
    <div className="p-3 md:p-4 lg:p-6 min-h-screen bg-gray-50 dark:bg-gray-900" dir="rtl">
      <div className="mb-6">
        <button
          onClick={() => navigate(createPageUrl("EditTask") + `?id=${taskId}`)}
          className="text-teal-600 hover:text-teal-700 font-medium text-sm flex items-center gap-2"
        >
          ← عودة
        </button>
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">نسخ المهمة: {originalTask.title}</h1>
        <p className="text-gray-500 text-sm mt-2">عدّل البيانات أدناه قبل إنشاء النسخة</p>
      </div>

      {/* Dialog خيارات النسخ */}
      <Dialog open={showCopyDialog} onOpenChange={setShowCopyDialog}>
        <DialogContent className="max-w-sm" dir="rtl">
          <div className="py-2">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-teal-100 rounded-full flex items-center justify-center shrink-0">
                <Copy className="w-5 h-5 text-teal-600" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900">خيارات النسخ</h2>
                <p className="text-xs text-gray-500">اختر ما تريد تضمينه في المهمة الجديدة</p>
              </div>
            </div>

            <div className="border rounded-lg overflow-hidden mb-5">
              {/* تحديد الكل */}
              <div
                className="flex items-center gap-3 px-4 py-3 bg-gray-50 cursor-pointer hover:bg-gray-100 border-b"
                onClick={() => {
                  const allSelected = copyOptions.copyAttachments && copyOptions.copyComments && copyOptions.copyCommentAttachments;
                  setCopyOptions({ copyAttachments: !allSelected, copyComments: !allSelected, copyCommentAttachments: !allSelected });
                }}
              >
                <Checkbox
                  checked={copyOptions.copyAttachments && copyOptions.copyComments && copyOptions.copyCommentAttachments}
                  className="pointer-events-none"
                />
                <span className="font-semibold text-sm text-gray-800">تحديد الكل</span>
              </div>

              {/* نسخ مرفقات المهمة */}
              <div
                className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 border-b"
                onClick={() => setCopyOptions(prev => ({ ...prev, copyAttachments: !prev.copyAttachments }))}
              >
                <Checkbox checked={copyOptions.copyAttachments} className="pointer-events-none" />
                <div className="flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-700">نسخ مرفقات المهمة</span>
                </div>
              </div>

              {/* نسخ تعليقات المهمة */}
              <div
                className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 border-b"
                onClick={() => setCopyOptions(prev => ({
                  ...prev,
                  copyComments: !prev.copyComments,
                  copyCommentAttachments: !prev.copyComments ? prev.copyCommentAttachments : false,
                }))}
              >
                <Checkbox checked={copyOptions.copyComments} className="pointer-events-none" />
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-700">نسخ تعليقات المهمة</span>
                </div>
              </div>

              {/* نسخ مرفقات التعليقات */}
              <div
                className={`flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 ${!copyOptions.copyComments ? 'opacity-40 pointer-events-none' : ''}`}
                onClick={() => copyOptions.copyComments && setCopyOptions(prev => ({ ...prev, copyCommentAttachments: !prev.copyCommentAttachments }))}
              >
                <Checkbox checked={copyOptions.copyCommentAttachments && copyOptions.copyComments} className="pointer-events-none" />
                <div className="flex items-center gap-2 pr-4">
                  <Paperclip className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-700">نسخ مرفقات التعليقات</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                className="flex-1 bg-teal-600 hover:bg-teal-700 text-white"
                disabled={duplicateMutation.isPending}
                onClick={() => {
                  setShowCopyDialog(false);
                  duplicateMutation.mutate({
                    taskData: pendingFormData,
                    copyComments: copyOptions.copyComments,
                    copyAttachments: copyOptions.copyAttachments,
                    copyCommentAttachments: copyOptions.copyCommentAttachments,
                  });
                }}
              >
                {duplicateMutation.isPending ? "جاري النسخ..." : "تأكيد النسخ"}
              </Button>
              <Button variant="outline" onClick={() => setShowCopyDialog(false)}>
                إلغاء
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <TaskLayout
        mode="create"
        task={newTaskData}
        taskStatuses={taskStatuses}
        taskPriorities={taskPriorities}
        users={users}
        companies={companies}
        permissionGroups={permissionGroups}
        comments={[]}
        history={[]}
        subTasks={[]}
        parentTask={null}
        currentUser={currentUser}
        allUsersWithPermissions={users}
        onSave={(formData) => {
          setPendingFormData(formData);
          setShowCopyDialog(true);
        }}
        onAddComment={() => {}}
        onStatusChange={() => {}}
        isLoading={false}
        isSaving={duplicateMutation.isPending}
      />
    </div>
  );
}