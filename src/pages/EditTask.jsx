import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useToast } from "@/components/ui/use-toast";
import TaskLayout from "../components/tasks/TaskLayout";

export default function EditTask() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const taskId = urlParams.get("id");

  const [currentUser, setCurrentUser] = useState(null);
  const [allUsersForEdit, setAllUsersForEdit] = useState([]);
  const [extraErrors, setExtraErrors] = useState([]);

  useEffect(() => {
    const loadUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
      try {
        const resp = await base44.functions.invoke('getAllUsers');
        setAllUsersForEdit(resp.data?.users || []);
      } catch {}
    };
    loadUser();
  }, []);

  const { data: task, isLoading: isLoadingTask } = useQuery({
    queryKey: ["task", taskId],
    queryFn: async () => {
      const tasks = await base44.entities.Task.filter({ id: taskId });
      return tasks[0] || null;
    },
    enabled: !!taskId,
    staleTime: 0,
  });

  // real-time subscription: تحديث فوري عند تغيير المهمة من أي مكان (كالكارد)
  useEffect(() => {
    if (!taskId) return;
    const unsubscribe = base44.entities.Task.subscribe((event) => {
      if (event.id === taskId && event.type === 'update') {
        queryClient.invalidateQueries({ queryKey: ["task", taskId] });
        queryClient.invalidateQueries({ queryKey: ["task-history", taskId] });
      }
    });
    return unsubscribe;
  }, [taskId, queryClient]);

  // listener لإعادة جلب بيانات المهمة عند تحديث قيود المرفقات
  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.taskId === taskId) {
        queryClient.invalidateQueries({ queryKey: ["task", taskId] });
      }
    };
    window.addEventListener('refreshTaskData', handler);
    return () => window.removeEventListener('refreshTaskData', handler);
  }, [taskId, queryClient]);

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
    queryKey: ['companies-edittask'],
    queryFn: () => base44.entities.Company.list(),
  });

  // تصفية الشركات حسب صلاحيات المستخدم الحالي
  const companies = React.useMemo(() => {
    if (!currentUser || allCompanies.length === 0 || permissionGroups.length === 0) return allCompanies;
    if (currentUser.role === 'admin') return allCompanies;

    const currentUserData = allUsersForEdit.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    if (userGroupIds.length === 0) return [];

    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (group?.allow_all_companies) return allCompanies;
    }

    const allowedIds = new Set();
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      (group?.allowed_company_ids || []).forEach(id => allowedIds.add(id));
    }

    return allCompanies.filter(c => allowedIds.has(c.id));
  }, [currentUser, allCompanies, allUsersForEdit, permissionGroups]);

  // تصفية الموظفين المسموح بإسنادهم حسب الصلاحيات الجديدة
  const allowedAssigneeUsers = React.useMemo(() => {
    if (!currentUser || users.length === 0 || permissionGroups.length === 0) return users;
    if (currentUser.role === 'admin') return users;

    const currentUserData = allUsersForEdit.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    if (userGroupIds.length === 0) return [];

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
    if (!hasAnyGroup) return [];
    return users.filter(u => allowedIds.has(u.id));
  }, [currentUser, users, allUsersForEdit, permissionGroups]);

  // التحقق من صلاحية تجاوز مراجعة المنشئ - بعد تعريف permissionGroups
  const canBypassInEdit = React.useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    const currentUserData = allUsersForEdit.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (group?.permissions?.bypass_requires_assigner_review === true) return true;
    }
    return false;
  }, [currentUser, allUsersForEdit, permissionGroups]);

  // التحقق من صلاحية تعديل مهام الآخرين
  const canEditOthersTasks = React.useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    const currentUserData = allUsersForEdit.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (group?.permissions?.edit_others_tasks === true) return true;
    }
    return false;
  }, [currentUser, allUsersForEdit, permissionGroups]);

  // التحقق إذا كان يسمح بتعديل المهمة (المنشئ أو بصلاحية edit_others_tasks)
  const canEditTask = React.useMemo(() => {
    if (!currentUser || !task) return false;
    if (currentUser.role === 'admin') return true;
    
    const isCreator = task.assigner_id === currentUser.id || task.created_by === currentUser.email;
    if (isCreator) return true;
    
    return canEditOthersTasks;
  }, [currentUser, task, canEditOthersTasks]);

  const { data: comments = [] } = useQuery({
    queryKey: ["task-comments", taskId],
    queryFn: () => base44.entities.TaskComment.filter({ task_id: taskId }),
    enabled: !!taskId,
  });

  const { data: history = [] } = useQuery({
    queryKey: ["task-history", taskId],
    queryFn: () => base44.entities.TaskHistory.filter({ task_id: taskId }),
    enabled: !!taskId,
  });

  const { data: subTasks = [] } = useQuery({
    queryKey: ["sub-tasks", taskId],
    queryFn: () => base44.entities.Task.filter({ parent_task_id: taskId }),
    enabled: !!taskId,
  });

  const { data: parentTask = null } = useQuery({
    queryKey: ["parent-task", task?.parent_task_id],
    queryFn: async () => {
      const parentId = task?.parent_task_id;
      if (!parentId) return null;
      const tasks = await base44.entities.Task.filter({ id: parentId });
      return tasks[0] || null;
    },
    enabled: !!task && !!task?.parent_task_id,
    staleTime: 0,
  });

  const updateMutation = useMutation({
    mutationFn: async (updatedFormData) => {
      // جلب البيانات الحديثة للمهمة والحالات والمستخدمين مباشرة من API
      const [freshTaskArr, freshStatuses, freshUsersResp] = await Promise.all([
        base44.entities.Task.filter({ id: taskId }),
        base44.entities.TaskStatus.list("order"),
        base44.functions.invoke('getAllUsers').catch((err) => {
          console.warn('Failed to fetch users:', err?.message || err);
          return { data: { users: [] } };
        }),
      ]);
      const freshTaskData = freshTaskArr && freshTaskArr[0];
      const allStatuses = freshStatuses || [];
      const allUsers = (freshUsersResp?.data?.users || users) || [];

      // احفظ task_classification من updatedFormData (قيمة المستخدم)
      const userProvidedClassification = updatedFormData.task_classification;

      // التحقق من صلاحية تعديل المهمة
      const isAdmin = currentUser?.role === 'admin';
      const isCreator = freshTaskData?.assigner_id === currentUser?.id || freshTaskData?.created_by === currentUser?.email;
      
      if (!isAdmin && !isCreator && !canEditOthersTasks) {
        throw new Error('ليس لديك صلاحية تعديل مهام المستخدمين الآخرين');
      }

      const oldStatusId = freshTaskData?.status_id;
      const newStatusId = updatedFormData.status_id;
      const statusChanged = oldStatusId && newStatusId && oldStatusId !== newStatusId;

      // التحقق من قيود تغيير الحالة قبل الحفظ
      if (statusChanged && oldStatusId) {
        const isAdmin = currentUser?.role === 'admin';
        const isAssigner = freshTaskData?.assigner_id === currentUser?.id || freshTaskData?.created_by === currentUser?.email;

        if (!isAdmin && !isAssigner && !canBypassInEdit) {
          const oldStatus = allStatuses.find(s => s.id === oldStatusId);
          const sortedStatuses = [...allStatuses].sort((a, b) => (a.order || 0) - (b.order || 0));
          const oldIndex = sortedStatuses.findIndex(s => s.id === oldStatusId);
          const newIndex = sortedStatuses.findIndex(s => s.id === newStatusId);

          if (oldStatus?.requires_assigner_review === true) {
            throw new Error(`فقط منشئ المهمة يمكنه تغيير الحالة من "${oldStatus.name}"`);
          }

          if (newIndex > oldIndex) {
            const skippedReviewStatus = sortedStatuses.slice(oldIndex + 1, newIndex).find(s => s.requires_assigner_review === true && s.is_active);
            if (skippedReviewStatus) {
              throw new Error(`لا يمكن تجاوز حالة "${skippedReviewStatus.name}" لأنها تتطلب مراجعة المنشئ`);
            }
          }
        }
      }

      // ====== منطق نقل الإسناد عند الوصول لحالة تتطلب مراجعة ======
      let extraFields = {};
      const newStatus = allStatuses.find(s => s.id === newStatusId);
      const oldStatus = allStatuses.find(s => s.id === oldStatusId);

      if (statusChanged) {
        // إذا انتقلنا إلى حالة تتطلب مراجعة وكان الإسناد للتنفيذ
        if (newStatus?.requires_assigner_review && freshTaskData?.assignment_type !== "review") {
          const assignerId = freshTaskData?.assigner_id;
          if (assignerId) {
            // حساب executor_completed_date و actual_hours لتقييم أداء المنفذ
            const executorCompletedNow = new Date().toISOString();
            const startDate = updatedFormData.start_date || freshTaskData?.start_date;
            let actualHours = null;
            if (startDate) {
              const diffMs = new Date(executorCompletedNow) - new Date(startDate);
              // إذا أُنجزت قبل تاريخ البداية أو في نفس اللحظة → نعتبرها 0 ساعة (أنجزها فوراً)
              actualHours = diffMs > 0 ? parseFloat((diffMs / 3600000).toFixed(2)) : 0;
            }
            extraFields = {
              executor_ids: freshTaskData?.assignee_ids || [],
              assignee_ids: [assignerId],
              assignment_type: "review",
              task_category: "assigned",
              executor_completed_date: executorCompletedNow,
              ...(actualHours !== null ? { actual_hours: actualHours } : {}),
            };
          }
        }
        // إذا انتقلنا من حالة مراجعة إلى حالة أخرى - استعادة المنفذين
        else if (oldStatus?.requires_assigner_review && freshTaskData?.assignment_type === "review") {
          const executors = freshTaskData?.executor_ids || [];
          extraFields = {
            assignee_ids: executors.length > 0 ? executors : updatedFormData.assignee_ids,
            executor_ids: [],
            assignment_type: "execution",
          };
        }
      }
      
      // تعيين/مسح completed_date (تاريخ الإغلاق النهائي) تلقائياً
      let completedDateField = {};
      if (statusChanged) {
        if (newStatus?.is_final) {
          const completedNow = new Date().toISOString();
          // إذا لم يكن هناك executor_completed_date بعد (مهمة بدون مراجعة)، احسب actual_hours الآن
          const alreadyHasExecutorDate = freshTaskData?.executor_completed_date || extraFields.executor_completed_date;
          let actualHoursForFinal = null;
          if (!alreadyHasExecutorDate) {
            const startDate = updatedFormData.start_date || freshTaskData?.start_date;
            if (startDate) {
              const diffMs = new Date(completedNow) - new Date(startDate);
              // إذا أُنجزت قبل تاريخ البداية → 0 ساعة (أنجزها فوراً)
              actualHoursForFinal = diffMs > 0 ? parseFloat((diffMs / 3600000).toFixed(2)) : 0;
            }
          }
          completedDateField = { 
            completed_date: completedNow,
            // سجّل executor_completed_date إذا لم يكن مسجلاً بعد
            ...(!alreadyHasExecutorDate ? { executor_completed_date: completedNow } : {}),
            ...(actualHoursForFinal !== null ? { actual_hours: actualHoursForFinal } : {}),
          };
        } else if (oldStatus?.is_final && !newStatus?.is_final) {
          completedDateField = { completed_date: null, executor_completed_date: null, actual_hours: null };
        }
      }

      const updatedData = {
        ...updatedFormData,
        ...extraFields,
        ...completedDateField,
        last_updated_by: currentUser?.id,
        task_classification: userProvidedClassification,
      };
      await base44.entities.Task.update(taskId, updatedData);

      // سجل تغيير الحالة
      if (statusChanged && oldStatusId) {
        const newStatus = allStatuses.find(s => s.id === newStatusId);
        const isReviewTransition = newStatus?.requires_assigner_review && extraFields.assignment_type === "review";
        
        const executorNames = (extraFields.executor_ids || [])
          .map(id => allUsers.find(u => u.id === id)?.display_name || allUsers.find(u => u.id === id)?.email || id)
          .join("، ");
        const assignerUser = allUsers.find(u => u.id === freshTaskData?.assigner_id);
        const assignerName = assignerUser?.display_name || assignerUser?.email || "";

        if (isReviewTransition) {
          // سجل تغيير الحالة
          await base44.entities.TaskHistory.create({
            task_id: taskId,
            action_type: "status_changed",
            old_value: oldStatusId,
            new_value: newStatusId,
          });
          // سجل نقل للمراجعة
          await base44.entities.TaskHistory.create({
            task_id: taskId,
            action_type: "assigned_for_review",
            details: {
              executor_names: executorNames,
              reviewer_name: assignerName,
              status_name: newStatus?.name,
            },
          });
        } else {
          await base44.entities.TaskHistory.create({
            task_id: taskId,
            action_type: "status_changed",
            old_value: oldStatusId,
            new_value: newStatusId,
          });
        }
      }
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["task", taskId] });
      toast({ title: "✓ تم تحديث المهمة بنجاح" });
      
      // Get redirect setting
      const settingsList = await base44.entities.TaskSettings.list();
      const settings = settingsList.length > 0 ? settingsList[0] : null;
      const redirectTo = settings?.redirect_after_edit || "task_details";
      
      if (redirectTo === "task_list") {
        navigate(createPageUrl("TasksList"));
      } else {
        navigate(createPageUrl("TaskDetails") + `?id=${taskId}`);
      }
    },
    onError: (error) => {
      toast({
        title: "خطأ في تحديث المهمة",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // ====== معالج القبول ======
  const handleReviewApprove = async (qualityRatingValue, qualityRatingReason) => {
    if (!task) return;
    const [freshTaskArr, freshStatuses] = await Promise.all([
      base44.entities.Task.filter({ id: taskId }),
      base44.entities.TaskStatus.list("order"),
    ]);
    const freshTaskData = freshTaskArr && freshTaskArr[0];
    const executors = freshTaskData?.executor_ids || [];
    const oldStatusId = freshTaskData?.status_id;

    // البحث عن الحالة الحالية وحالة القبول
    const currentStatusObj = freshStatuses.find(s => s.id === oldStatusId);
    const approvalTargetStatusId = currentStatusObj?.approval_target_status_id;

    // استعادة المنفذين الأصليين
    const restoredAssignees = executors.length > 0 ? executors : freshTaskData?.assignee_ids || [];

    const approvalTargetStatus = freshStatuses.find(s => s.id === approvalTargetStatusId);
    const updateData = {
      assignee_ids: restoredAssignees,
      executor_ids: [],
      assignment_type: "execution",
      last_updated_by: currentUser?.id,
      ...(qualityRatingValue !== undefined ? { quality_rating_value: qualityRatingValue, quality_rating_reason: qualityRatingReason || "" } : {}),
    };

    // إذا كانت هناك حالة قبول محددة، انتقل إليها
    if (approvalTargetStatusId) {
      updateData.status_id = approvalTargetStatusId;
      if (approvalTargetStatus?.is_final) {
        // سجّل تاريخ الإغلاق النهائي (بعد قبول المراجعة)
        updateData.completed_date = new Date().toISOString();
        // executor_completed_date يبقى كما هو (محفوظ عند إرسال المنفذ للمراجعة)
      }
    }

    await base44.entities.Task.update(taskId, updateData);

    let allUsers = users;
    if (allUsers.length === 0) {
      try {
        const resp = await base44.functions.invoke('getAllUsers');
        allUsers = resp.data?.users || [];
      } catch {}
    }
    const assignerUser = allUsers.find(u => u.id === freshTaskData?.assigner_id);
    const assignerName = assignerUser?.display_name || assignerUser?.email || "";
    const executorNames = executors.map(id => allUsers.find(u => u.id === id)?.display_name || allUsers.find(u => u.id === id)?.email || id).join("، ");

    await base44.entities.TaskHistory.create({
      task_id: taskId,
      action_type: "review_approved",
      old_value: oldStatusId,
      new_value: approvalTargetStatusId || oldStatusId,
      details: { reviewer_name: assignerName, executor_names: executorNames },
    });

    const msg = qualityRatingValue !== undefined 
      ? "✅ تم قبول المهمة وتقييم جودة الإنجاز" 
      : "✅ تم قبول المهمة وإعادة الإسناد للمنفذ";
    toast({ title: msg });
    queryClient.invalidateQueries({ queryKey: ["task", taskId] });
    queryClient.invalidateQueries({ queryKey: ["task-history", taskId] });
  };

  // ====== معالج الرفض ======
  const handleReviewReject = async (reason, targetStatusId) => {
    if (!task) return;
    const freshTask = await base44.entities.Task.filter({ id: taskId });
    const freshTaskData = freshTask && freshTask[0];
    const executors = freshTaskData?.executor_ids || [];
    const oldStatusId = freshTaskData?.status_id;

    const restoredAssignees = executors.length > 0 ? executors : freshTaskData?.assignee_ids || [];

    await base44.entities.Task.update(taskId, {
      assignee_ids: restoredAssignees,
      executor_ids: [],
      assignment_type: "execution",
      status_id: targetStatusId,
      last_updated_by: currentUser?.id,
      // مسح تاريخ إنهاء المنفذ حتى يُسجَّل من جديد عند إعادة الإرسال
      executor_completed_date: null,
      actual_hours: null,
      // مسح التقييم عند الرفض لتقييم المهمة من جديد
      quality_rating_value: null,
      quality_rating_reason: null,
    });

    let allUsers = users;
    if (allUsers.length === 0) {
      try {
        const resp = await base44.functions.invoke('getAllUsers');
        allUsers = resp.data?.users || [];
      } catch {}
    }
    const assignerUser = allUsers.find(u => u.id === freshTaskData?.assigner_id);
    const assignerName = assignerUser?.display_name || assignerUser?.email || "";
    const executorNames = executors.map(id => allUsers.find(u => u.id === id)?.display_name || allUsers.find(u => u.id === id)?.email || id).join("، ");

    await base44.entities.TaskHistory.create({
      task_id: taskId,
      action_type: "review_rejected",
      old_value: oldStatusId,
      new_value: targetStatusId,
      details: { reason, reviewer_name: assignerName, executor_names: executorNames },
    });
    await base44.entities.TaskHistory.create({
      task_id: taskId,
      action_type: "reassigned_after_rejection",
      details: { executor_names: executorNames, reason },
    });

    toast({ title: "🔄 تم رفض المهمة وإعادة الإسناد للمنفذ" });
    queryClient.invalidateQueries({ queryKey: ["task", taskId] });
    queryClient.invalidateQueries({ queryKey: ["task-history", taskId] });
  };

  const commentMutation = useMutation({
    mutationFn: async ({ commentText, mentionedUserIds }) => {
      await base44.entities.TaskComment.create({
        task_id: taskId,
        comment_text: commentText,
      });
      await base44.entities.TaskHistory.create({
        task_id: taskId,
        action_type: "comment_added",
        new_value: commentText,
      });
      // لا نحدّث mentioned_assignee_ids على المهمة - الإشعارات تُرسل مباشرة من TaskCommentsSection
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task-comments", taskId] });
      queryClient.invalidateQueries({ queryKey: ["task-history", taskId] });
      queryClient.invalidateQueries({ queryKey: ["task", taskId] });
      toast({ title: "✓ تم إضافة التعليق" });
    },
  });

  if (!taskId) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center">
        <p className="text-gray-500">معرف المهمة غير موجود</p>
      </div>
    );
  }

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
      {/* Parent Task Banner */}
      {parentTask && (
        <div className="mb-4 bg-purple-50 border border-purple-200 rounded-xl px-4 py-2.5 flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-purple-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 100 20A10 10 0 0012 2z"/></svg>
          <span className="text-sm text-purple-700">هذه مهمة فرعية تابعة لـ:</span>
          <a
            href={`/EditTask?id=${parentTask.id}`}
            className="text-sm font-bold text-purple-800 hover:underline flex items-center gap-1"
          >
            {parentTask.task_number && <span className="font-mono bg-purple-100 px-1.5 py-0.5 rounded text-xs">{parentTask.task_number}</span>}
            <span>{parentTask.title}</span>
          </a>
        </div>
      )}
      <TaskLayout
        mode="edit"
        task={task || {}}
       taskStatuses={taskStatuses}
       taskPriorities={taskPriorities}
       users={allowedAssigneeUsers}
       companies={companies}
       permissionGroups={permissionGroups}
       comments={comments}
       history={history}
       subTasks={subTasks}
       parentTask={parentTask}
       onSave={canEditTask ? (formData) => {
         const errs = [];
         if (!formData.start_date) errs.push("تاريخ البداية مطلوب");
         if (!formData.due_date) errs.push("تاريخ الاستحقاق مطلوب");
         if (formData.recurrence?.enabled) {
           const pattern = formData.recurrence.pattern || "";
           const interval = formData.recurrence.interval;
           const startDate = formData.recurrence.start_date || formData.start_date;
           
           if (!pattern || pattern.trim() === "") errs.push("نوع التكرار مطلوب عند تفعيل التكرار");
             if (!formData.recurrence.start_date) errs.push("تاريخ ووقت بدء التكرار مطلوب");
             if (!interval || Number(interval) < 1) errs.push("فترة التكرار مطلوبة وجب أن تكون أكبر من 0");
           
           if (pattern === "weekly" && (!formData.recurrence.days_of_week || formData.recurrence.days_of_week.length === 0)) {
             errs.push("اختر أيام الأسبوع للتكرار الأسبوعي");
           }
         }
         if (errs.length > 0) { setExtraErrors(errs); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
         setExtraErrors([]);
         updateMutation.mutate(formData);
       } : null}
       onAddComment={(text, mentionedUserIds) => commentMutation.mutate({ commentText: text, mentionedUserIds })}
       onStatusChange={canEditTask ? (newStatusId) => {
         updateMutation.mutate({ ...task, status_id: newStatusId });
       } : null}
       onReviewApprove={canEditTask ? handleReviewApprove : null}
       onReviewReject={canEditTask ? handleReviewReject : null}
       isLoading={isLoadingTask}
       isSaving={updateMutation.isPending}
       currentUser={currentUser}
       canBypassAssignerReview={canBypassInEdit}
       canEdit={canEditTask}
       allUsersWithPermissions={allUsersForEdit}
      />
    </div>
  );
}