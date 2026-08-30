/**
 * يحدد ما إذا كان المستخدم الحالي يملك صلاحية رؤية مهمة معينة.
 * يُستخدم داخل filteredTasks في TasksList.
 */
export function canUserViewTask({ task, userId, userEmail, taskPermissions, allowedUserIdsCreatedAssigned, allowedUserIdsPersonal, allowedUserIdsAssigned, allUsers, permissionGroups, users }) {

  // هل المستخدم أنشأ المهمة وأسندها لغيره (ليست مسندة له ولا شخصية)؟
  const isCreatedByMeAssignedToOthers =
    (task.assigner_id === userId || task.created_by === userEmail) &&
    task.task_category !== "personal" &&
    !task.assignee_ids?.includes(userId);

  // هل يملك صلاحية مشاهدة مهامه التي أنشأها وأسندها لغيره؟
  const canViewOwnCreatedAssigned = (() => {
    const ud = allUsers.find(u => u.id === userId);
    for (const gid of (ud?.permission_group_ids || [])) {
      const g = permissionGroups.find(x => x.id === gid && x.is_active);
      if (g?.permissions?.view_own_created_tasks_assigned === true) return true;
    }
    return false;
  })();

  // المهام التي تعود للمستخدم مباشرة
  const isMyOwnTask =
    task.assignee_ids?.includes(userId) ||
    (task.task_category === "personal" && (task.assigner_id === userId || task.created_by === userEmail)) ||
    (isCreatedByMeAssignedToOthers && canViewOwnCreatedAssigned);

  const hasAnyPermission =
    taskPermissions.view_tasks_created_by_user_assigned ||
    taskPermissions.view_tasks_created_by_user_personal ||
    taskPermissions.view_tasks_assigned_to_user;

  if (!hasAnyPermission) {
    return isMyOwnTask;
  }

  let canView = isMyOwnTask;

  if (!canView && taskPermissions.view_tasks_created_by_user_assigned) {
    canView = allowedUserIdsCreatedAssigned.some(uid => {
      const u = users.find(x => x.id === uid);
      return (task.assigner_id === uid || task.created_by === u?.email) &&
        task.task_category !== "personal" &&
        task.assignee_ids?.length > 0 &&
        !task.assignee_ids?.includes(task.assigner_id);
    });
  }

  if (!canView && taskPermissions.view_tasks_created_by_user_personal) {
    canView = allowedUserIdsPersonal.some(uid => {
      const u = users.find(x => x.id === uid);
      return (task.assigner_id === uid || task.created_by === u?.email) &&
        task.task_category === "personal";
    });
  }

  if (!canView && taskPermissions.view_tasks_assigned_to_user) {
    if (task.task_category !== "personal") {
      canView = task.assignee_ids?.some(id => allowedUserIdsAssigned.includes(id)) === true;
    }
  }

  return canView;
}