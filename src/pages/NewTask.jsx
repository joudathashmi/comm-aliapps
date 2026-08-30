import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useToast } from "@/components/ui/use-toast";
import TaskLayout from "../components/tasks/TaskLayout";

export default function NewTask() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const parentTaskId = urlParams.get("parentId");
  const isRecurringMode = urlParams.get("recurring") === "true";

  const [currentUser, setCurrentUser] = useState(null);
  const [extraErrors, setExtraErrors] = useState([]);

  useEffect(() => {
    const loadUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    loadUser();
  }, []);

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

  const { data: allCompanies = [] } = useQuery({
    queryKey: ['companies-newtask'],
    queryFn: () => base44.entities.Company.list(),
  });



  // تصفية الموظفين المسموح بإسنادهم حسب الصلاحيات الجديدة
  const allowedAssigneeUsers = React.useMemo(() => {
    if (!currentUser || users.length === 0 || permissionGroups.length === 0) return users;
    if (currentUser.role === 'admin') return users;

    const currentUserData = users.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    if (userGroupIds.length === 0) return [];

    // جمع جميع المعرفات المسموح بها من كل مجموعات المستخدم
    const allowedIds = new Set();
    let hasAnyGroup = false;
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (!group) continue;
      const taskAssignees = group.allowed_user_ids_for_tasks?.allowed_task_assignee_ids || [];
      if (taskAssignees.length > 0) {
        hasAnyGroup = true;
        taskAssignees.forEach(id => allowedIds.add(id));
      }
    }

    // إذا لم تكن هناك مجموعة بها صلاحية إسناد → لا أحد
    if (!hasAnyGroup) return [];

    return users.filter(u => allowedIds.has(u.id));
  }, [currentUser, users, permissionGroups]);

  const initialStatus = useMemo(() => taskStatuses.find((s) => s.is_initial), [taskStatuses]);
  const defaultPriority = useMemo(() => taskPriorities.find((p) => p.is_default), [taskPriorities]);

  const createMutation = useMutation({
    mutationFn: async (formData) => {
      // Get task settings for prefix and digits
      const settingsList = await base44.entities.TaskSettings.list();
      const settings = settingsList.length > 0 ? settingsList[0] : null;

      // تحديد البادئة وعدد الأرقام حسب تصنيف المهمة
      const isMeeting = formData.task_classification === "meeting";
      const prefix = isMeeting ? (settings?.meeting_number_prefix || "M") : (settings?.task_number_prefix || "T");
      const digits = isMeeting ? (settings?.meeting_number_digits || 5) : (settings?.task_number_digits || 5);

      // Generate task number - استخرج أكبر رقم من نفس نوع التسلسل فقط
      const allTasks = await base44.entities.Task.list();
      let maxNumber = 0;
      allTasks.forEach(task => {
        if (task.task_number && task.task_number.startsWith(prefix + "-")) {
          const match = task.task_number.match(/\d+/);
          if (match) {
            const num = parseInt(match[0]);
            if (num > maxNumber) maxNumber = num;
          }
        }
      });
      const nextNumber = maxNumber + 1;
      const taskNumber = `${prefix}-${String(nextNumber).padStart(digits, "0")}`;

      const chosenStatusId = formData.status_id || initialStatus?.id;
      const chosenStatus = settingsList.length > 0 
        ? (await base44.entities.TaskStatus.list()).find(s => s.id === chosenStatusId)
        : null;

      let completedDateField = {};
      if (chosenStatus?.is_final && formData.start_date) {
        const completedNow = new Date().toISOString();
        const diffMs = new Date(completedNow) - new Date(formData.start_date);
        if (diffMs > 0) {
          completedDateField = {
            completed_date: completedNow,
            actual_hours: parseFloat((diffMs / 3600000).toFixed(2)),
          };
        }
      }

      // إذا كانت المهمة مكررة، أضف end_date فقط (start_date يجب أن يكون مُدخلاً من المستخدم)
      let recurrenceData = formData.recurrence || {};
      if (recurrenceData.enabled && recurrenceData.start_date) {
        recurrenceData = {
          ...recurrenceData,
          end_date: formData.due_date || recurrenceData.end_date || undefined
        };
      }

      const taskData = {
        ...formData,
        ...completedDateField,
        task_number: taskNumber,
        assigner_id: currentUser?.id,
        status_id: chosenStatusId,
        parent_task_id: parentTaskId || undefined,
        recurrence: recurrenceData,
        // إسناد المهمة للمنشئ تلقائياً إذا لم تُسند لأحد
        assignee_ids: formData.assignee_ids && formData.assignee_ids.length > 0 
          ? formData.assignee_ids 
          : [currentUser?.id],
      };

      const newTask = await base44.entities.Task.create(taskData);

      // Create history record
      await base44.entities.TaskHistory.create({
        task_id: newTask.id,
        action_type: "created",
        new_value: taskData.title,
      });

      // إرسال SMS تلقائي عند الإنشاء إذا كان مفعلاً
      if (taskData.sms_enabled && taskData.sms_assignments?.length > 0) {
        try {
          await base44.functions.invoke('sendTaskSMS', {
            taskId: newTask.id,
            taskTitle: taskData.title,
            taskNumber: newTask.task_number,
            smsAssignments: taskData.sms_assignments,
          });
        } catch (smsError) {
          console.error("SMS sending failed:", smsError);
        }
      }

      return newTask;
    },
    onSuccess: async (newTask) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      toast({ title: "✓ تم إنشاء المهمة بنجاح" });
      
      // Get redirect setting
      const settingsList = await base44.entities.TaskSettings.list();
      const settings = settingsList.length > 0 ? settingsList[0] : null;
      const redirectTo = settings?.redirect_after_create || "task_details";
      
      if (redirectTo === "task_list") {
        navigate(createPageUrl("TasksList"));
      } else {
        navigate(createPageUrl("TaskDetails") + `?id=${newTask.id}`);
      }
    },
    onError: (error) => {
      toast({
        title: "خطأ في إنشاء المهمة",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const defaultTask = useMemo(() => ({
    title: "",
    description: "",
    task_category: "personal",
    task_type: "individual",
    task_classification: "task",
    priority_id: defaultPriority?.id || "",
    status_id: initialStatus?.id || "",
    assignee_ids: [],
    start_date: "",
    due_date: "",
    estimated_hours: 0,
    progress_percentage: 0,
    location: "",
    link: "",
    tags: [],
    attachments: [],
    reminder: { enabled: false, value: 1, unit: "days" },
    recurrence: { enabled: isRecurringMode, pattern: "", interval: 1 },
  }), [initialStatus?.id, defaultPriority?.id, isRecurringMode]);

  return (
    <div className="p-3 md:p-4 lg:p-6 min-h-screen bg-gray-50 dark:bg-gray-900" dir="rtl">
      {extraErrors.length > 0 && (
        <div className="mb-4 bg-red-50 border-2 border-red-200 rounded-lg p-4" dir="rtl">
          <div className="flex items-start gap-3">
            <span className="text-red-600 font-bold text-lg">⚠</span>
            <div className="flex-1">
              <h3 className="font-semibold text-red-900 mb-2">يرجى استكمال الحقول المطلوبة:</h3>
              <ul className="list-disc list-inside space-y-1">
                {extraErrors.map((e, i) => <li key={i} className="text-sm text-red-700">{e}</li>)}
              </ul>
            </div>
            <button onClick={() => setExtraErrors([])} className="text-red-500 hover:text-red-700">✕</button>
          </div>
        </div>
      )}
      <TaskLayout
        mode="create"
        task={defaultTask}
      taskStatuses={taskStatuses}
      taskPriorities={taskPriorities}
      users={allowedAssigneeUsers}
      companies={allCompanies}
      permissionGroups={permissionGroups}
      comments={[]}
      history={[]}
      subTasks={[]}
      onSave={(formData) => {
        const errs = [];
        if (!formData.start_date) errs.push("تاريخ البداية مطلوب");
        if (!formData.due_date) errs.push("تاريخ الاستحقاق مطلوب");
        if (formData.recurrence?.enabled) {
          const pattern = formData.recurrence.pattern || "";
          const interval = formData.recurrence.interval;
          
          if (!pattern || pattern.trim() === "") errs.push("نوع التكرار مطلوب عند تفعيل التكرار");
          if (!formData.recurrence.start_date) errs.push("تاريخ ووقت بدء التكرار مطلوب");
          if (!interval || Number(interval) < 1) errs.push("فترة التكرار مطلوبة وجب أن تكون أكبر من 0");
          
          if (pattern === "weekly" && (!formData.recurrence.days_of_week || formData.recurrence.days_of_week.length === 0)) {
            errs.push("اختر أيام الأسبوع للتكرار الأسبوعي");
          }
        }
        if (errs.length > 0) { setExtraErrors(errs); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
        setExtraErrors([]);
        createMutation.mutate(formData);
      }}
      isSaving={createMutation.isPending}
      isRecurringMode={isRecurringMode}
      currentUser={currentUser}
      allUsersWithPermissions={users}
    />
    </div>
  );
}