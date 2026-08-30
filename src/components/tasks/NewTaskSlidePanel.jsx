import React, { useState, useEffect, useMemo } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";
import TaskLayout from "./TaskLayout";

export default function NewTaskSlidePanel({ open, onOpenChange, currentUser, onCreated, parentTaskId = null, initialData = null }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: taskStatuses = [] } = useQuery({
    queryKey: ["task-statuses"],
    queryFn: () => base44.entities.TaskStatus.list("order"),
    enabled: open,
  });

  const { data: taskPriorities = [] } = useQuery({
    queryKey: ["task-priorities"],
    queryFn: async () => {
      const data = await base44.entities.TaskPriority.filter({ is_active: true });
      return data.sort((a, b) => (a.order || 0) - (b.order || 0));
    },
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

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ["permission-groups"],
    queryFn: () => base44.entities.PermissionGroup.list(),
    enabled: open,
  });

  const { data: allCompanies = [] } = useQuery({
    queryKey: ["companies-newtask"],
    queryFn: () => base44.entities.Company.list(),
    enabled: open,
  });

  const allowedAssigneeUsers = React.useMemo(() => {
    if (!currentUser || users.length === 0 || permissionGroups.length === 0) return users;
    if (currentUser.role === "admin") return users;
    const currentUserData = users.find(u => u.id === currentUser.id);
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
  }, [currentUser, users, permissionGroups]);

  const initialStatus = useMemo(() => taskStatuses.find(s => s.is_initial), [taskStatuses]);
  const defaultPriority = useMemo(() => taskPriorities.find(p => p.is_default), [taskPriorities]);

  const createMutation = useMutation({
    mutationFn: async ({ formData, isDraft = false }) => {
      const chosenStatusIdEarly = formData.status_id || initialStatus?.id;

      // حفظ كمسودة: لا رقم، لا إشعارات، لا SMS، لا حالة
      // يُحفظ المسند إليه المختار في assignee_ids لكن لا يُبلَّغ حتى نقل المهمة للحالة الابتدائية
      if (isDraft) {
        const draftData = {
          ...formData,
          is_draft: true,
          assigner_id: currentUser?.id,
          status_id: null,
          assignee_ids: formData.assignee_ids || [],
          parent_task_id: parentTaskId || undefined,
          draft_created_date: new Date().toISOString(),
        };
        const draftTask = await base44.entities.Task.create(draftData);
        return { task: draftTask, isDraft: true };
      }

      const settingsList = await base44.entities.TaskSettings.list();
      const settings = settingsList.length > 0 ? settingsList[0] : null;

      const isMeeting = formData.task_classification === "meeting";
      const prefix = isMeeting ? (settings?.meeting_number_prefix || "M") : (settings?.task_number_prefix || "T");
      const digits = isMeeting ? (settings?.meeting_number_digits || 5) : (settings?.task_number_digits || 5);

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
      const taskNumber = `${prefix}-${String(maxNumber + 1).padStart(digits, "0")}`;

      const chosenStatusId = formData.status_id || initialStatus?.id;
      const chosenStatus = taskStatuses.find(s => s.id === chosenStatusId);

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

      const taskData = {
        ...formData,
        ...completedDateField,
        task_number: taskNumber,
        assigner_id: currentUser?.id,
        status_id: chosenStatusId,
        parent_task_id: parentTaskId || undefined,
        inbox_item_id: initialData?.inbox_item_id || undefined,
        assignee_ids: formData.assignee_ids?.length > 0 ? formData.assignee_ids : [currentUser?.id],
      };

      const newTask = await base44.entities.Task.create(taskData);

      await base44.entities.TaskHistory.create({
        task_id: newTask.id,
        action_type: "created",
        new_value: taskData.title,
      });

      if (taskData.sms_enabled && taskData.sms_assignments?.length > 0) {
        try {
          await base44.functions.invoke("sendTaskSMS", {
            taskId: newTask.id,
            taskTitle: taskData.title,
            taskNumber: newTask.task_number,
            smsAssignments: taskData.sms_assignments,
          });
        } catch {}
      }

      return { task: newTask, isDraft: false };
    },
    onSuccess: ({ task, isDraft }) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      toast({ title: isDraft ? "✓ تم حفظ المسودة" : "✓ تم إنشاء المهمة بنجاح" });
      onOpenChange(false);
      if (onCreated) onCreated(task);
    },
    onError: (error) => {
      toast({ title: "خطأ في إنشاء المهمة", description: error.message, variant: "destructive" });
    },
  });

  const defaultTask = useMemo(() => ({
    title: initialData?.title || "",
    description: initialData?.description || "",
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
    link: initialData?.link || "",
    inbox_item_id: initialData?.inbox_item_id || "",
    tags: [],
    attachments: initialData?.attachments || [],
    reminder: { enabled: false, value: 1, unit: "days" },
    recurrence: { enabled: false, pattern: "daily", interval: 1 },
  }), [initialStatus?.id, defaultPriority?.id, initialData]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-full sm:max-w-4xl p-0 overflow-y-auto"
        style={{ maxWidth: "90vw" }}
      >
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
          onSave={(formData) => createMutation.mutate({ formData, isDraft: false })}
          onSaveDraft={(formData) => createMutation.mutate({ formData, isDraft: true })}
          isSaving={createMutation.isPending}
          currentUser={currentUser}
          allUsersWithPermissions={users}
        />
      </SheetContent>
    </Sheet>
  );
}