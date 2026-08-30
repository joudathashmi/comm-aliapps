import React, { useMemo } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import TaskLayout from "./TaskLayout";

export default function TaskSlidePanel({ taskId, open, onOpenChange, currentUser }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // جلب المستخدمين ومجموعات الصلاحيات لحساب canEdit
  const { data: allUsersData = [] } = useQuery({
    queryKey: ["all-users-for-slide-perms"],
    queryFn: async () => {
      const response = await base44.functions.invoke("getAllUsers");
      return response.data?.users || [];
    },
    enabled: open,
  });

  const { data: task, isLoading: isLoadingTask } = useQuery({
    queryKey: ["task-slide", taskId],
    queryFn: async () => {
      if (!taskId) return null;
      const tasks = await base44.entities.Task.filter({ id: taskId });
      return tasks[0] || null;
    },
    enabled: !!taskId && open,
  });

  const { data: taskStatuses = [] } = useQuery({
    queryKey: ["task-statuses"],
    queryFn: () => base44.entities.TaskStatus.list("order"),
    enabled: open,
  });

  const { data: taskPriorities = [] } = useQuery({
    queryKey: ["task-priorities"],
    queryFn: () => base44.entities.TaskPriority.filter({ is_active: true }),
    enabled: open,
  });

  const { data: users = [] } = useQuery({
    queryKey: ["all-users-tasks"],
    queryFn: async () => {
      const response = await base44.functions.invoke("getAllUsers");
      return response.data?.users || [];
    },
    enabled: open,
  });

  const { data: companies = [] } = useQuery({
    queryKey: ["companies-slide"],
    queryFn: () => base44.entities.Company.list(),
    enabled: open,
  });

  const { data: comments = [] } = useQuery({
    queryKey: ["task-comments", taskId],
    queryFn: () => base44.entities.TaskComment.filter({ task_id: taskId }),
    enabled: !!taskId && open,
  });

  const { data: history = [] } = useQuery({
    queryKey: ["task-history", taskId],
    queryFn: () => base44.entities.TaskHistory.filter({ task_id: taskId }),
    enabled: !!taskId && open,
  });

  const { data: subTasks = [] } = useQuery({
    queryKey: ["sub-tasks", taskId],
    queryFn: () => base44.entities.Task.filter({ parent_task_id: taskId }),
    enabled: !!taskId && open,
  });

  const { data: taskSettings } = useQuery({
    queryKey: ["task-settings"],
    queryFn: async () => {
      const s = await base44.entities.TaskSettings.list();
      return s[0] || null;
    },
    enabled: open,
  });

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ["permission-groups-slide"],
    queryFn: () => base44.entities.PermissionGroup.list(),
    enabled: open,
  });

  const updateMutation = useMutation({
    mutationFn: async (updatedFormData) => {
      await base44.entities.Task.update(taskId, {
        ...updatedFormData,
        last_updated_by: currentUser?.id,
      });
      await base44.entities.TaskHistory.create({
        task_id: taskId,
        action_type: "edited",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task-slide", taskId] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["tasks-workload"] });
      toast({ title: "✓ تم تحديث المهمة بنجاح" });
    },
    onError: (error) => {
      toast({ title: "خطأ في تحديث المهمة", description: error.message, variant: "destructive" });
    },
  });

  // دالة منفصلة لتحديث النقاط فقط (بدون تحديث باقي بيانات المهمة)
  const updateChecklistMutation = useMutation({
    mutationFn: async (subTasksChecklist) => {
      await base44.entities.Task.update(taskId, {
        sub_tasks_checklist: subTasksChecklist,
        last_updated_by: currentUser?.id,
      });
      await base44.entities.TaskHistory.create({
        task_id: taskId,
        action_type: "edited",
        details: { edited_field: "sub_tasks_checklist" },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task-slide", taskId] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      toast({ title: "✓ تم تحديث نقاط المهمة" });
    },
    onError: (error) => {
      toast({ title: "خطأ في تحديث النقاط", description: error.message, variant: "destructive" });
    },
  });

  const handleReviewApprove = async (qualityRatingValue, qualityRatingReason) => {
    if (!task) return;
    const freshStatuses = await base44.entities.TaskStatus.list("order");
    const currentStatusObj = freshStatuses.find(s => s.id === task.status_id);
    const approvalTargetStatusId = currentStatusObj?.approval_target_status_id;
    const executors = task.executor_ids || [];
    const restoredAssignees = executors.length > 0 ? executors : task.assignee_ids || [];
    const approvalTargetStatus = freshStatuses.find(s => s.id === approvalTargetStatusId);
    const updateData = {
      assignee_ids: restoredAssignees,
      executor_ids: [],
      assignment_type: "execution",
      last_updated_by: currentUser?.id,
    };
    if (approvalTargetStatusId) {
      updateData.status_id = approvalTargetStatusId;
      if (approvalTargetStatus?.is_final) {
        updateData.completed_date = new Date().toISOString();
      }
    }
    if (qualityRatingValue !== undefined && qualityRatingValue !== null) {
      updateData.quality_rating_value = qualityRatingValue;
      updateData.quality_rating_reason = qualityRatingReason || "";
    }
    await base44.entities.Task.update(taskId, updateData);
    await base44.entities.TaskHistory.create({
      task_id: taskId,
      action_type: "review_approved",
      old_value: task.status_id,
      new_value: approvalTargetStatusId || task.status_id,
      details: { reviewer_name: currentUser?.display_name || currentUser?.email },
    });
    queryClient.invalidateQueries({ queryKey: ["task-slide", taskId] });
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    toast({ title: "✅ تم قبول المهمة وإعادة الإسناد للمنفذ" });
  };

  const handleReviewReject = async (reason, targetStatusId) => {
    if (!task) return;
    const executors = task.executor_ids || [];
    const restoredAssignees = executors.length > 0 ? executors : task.assignee_ids || [];
    const updateData = {
      assignee_ids: restoredAssignees,
      executor_ids: [],
      assignment_type: "execution",
      status_id: targetStatusId,
      last_updated_by: currentUser?.id,
      executor_completed_date: null,
      actual_hours: null,
    };
    await base44.entities.Task.update(taskId, updateData);
    await base44.entities.TaskHistory.create({
      task_id: taskId,
      action_type: "review_rejected",
      old_value: task.status_id,
      new_value: targetStatusId,
      details: { reason, reviewer_name: currentUser?.display_name || currentUser?.email },
    });
    await base44.entities.TaskHistory.create({
      task_id: taskId,
      action_type: "reassigned_after_rejection",
      details: { reason },
    });
    queryClient.invalidateQueries({ queryKey: ["task-slide", taskId] });
    queryClient.invalidateQueries({ queryKey: ["task-history", taskId] });
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    toast({ title: "🔄 تم رفض المهمة وإعادة الإسناد للمنفذ" });
  };

  const commentMutation = useMutation({
    mutationFn: async ({ commentText, mentionedUserIds }) => {
      await base44.entities.TaskComment.create({ task_id: taskId, comment_text: commentText });
      await base44.entities.TaskHistory.create({ task_id: taskId, action_type: "comment_added", new_value: commentText });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task-comments", taskId] });
      queryClient.invalidateQueries({ queryKey: ["task-history", taskId] });
      toast({ title: "✓ تم إضافة التعليق" });
    },
  });

  // حساب صلاحية التعديل الكاملة للمهمة
  const canEditTask = React.useMemo(() => {
    if (!currentUser || !task) return false;
    if (currentUser.role === 'admin') return true;

    const isCreator = task.assigner_id === currentUser.id || task.created_by === currentUser.email;
    if (isCreator) return true;

    // التحقق من صلاحية edit_others_tasks
    const currentUserData = allUsersData.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (group?.permissions?.edit_others_tasks === true) return true;
    }

    return false;
  }, [currentUser, task, allUsersData, permissionGroups]);

  // حساب صلاحية تحديث النقاط منفصلة (أخف من canEditTask)
  const canEditChecklist = React.useMemo(() => {
    if (!currentUser || !task) return false;
    if (currentUser.role === 'admin') return true;

    // المسند إليه دائماً يمكنه تحديث نقاطه
    const isAssignee = (task.assignee_ids || []).includes(currentUser.id);
    if (isAssignee) return true;

    // التحقق من صلاحية edit_task_checklist
    const currentUserData = allUsersData.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (group?.permissions?.edit_task_checklist === true) return true;
    }

    return false;
  }, [currentUser, task, allUsersData, permissionGroups]);

  // listener لإعادة جلب بيانات المهمة عند تحديث قيود المرفقات
  React.useEffect(() => {
    const handler = (e) => {
      if (e.detail?.taskId === taskId) {
        queryClient.invalidateQueries({ queryKey: ["task-slide", taskId] });
      }
    };
    window.addEventListener('refreshTaskData', handler);
    return () => window.removeEventListener('refreshTaskData', handler);
  }, [taskId, queryClient]);

  if (!taskId) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-full sm:max-w-4xl p-0 overflow-y-auto"
        style={{ maxWidth: "90vw" }}
      >
        <TaskLayout
          mode="edit"
          task={task || {}}
          taskStatuses={taskStatuses}
          taskPriorities={taskPriorities}
          users={users}
          companies={companies}
          comments={comments}
          history={history}
          subTasks={subTasks}
          onSave={canEditTask ? (formData) => updateMutation.mutate(formData) : null}
          onSaveChecklist={canEditChecklist ? (checklist) => updateChecklistMutation.mutate(checklist) : null}
          onAddComment={(text, mentionedUserIds) => commentMutation.mutate({ commentText: text, mentionedUserIds })}
          onReviewApprove={canEditTask ? handleReviewApprove : null}
          onReviewReject={canEditTask ? handleReviewReject : null}
          isLoading={isLoadingTask}
          isSaving={updateMutation.isPending}
          currentUser={currentUser}
          canEdit={canEditTask}
          canEditChecklist={canEditChecklist}
          taskSettings={taskSettings}
          permissionGroups={permissionGroups}
          allUsersWithPermissions={users}
        />
      </SheetContent>
    </Sheet>
  );
}