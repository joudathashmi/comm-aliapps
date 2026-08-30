/**
 * حساب مجموعات الصلاحيات المرتبطة بمهمة معينة
 * تشمل:
 * 1. المجموعات التي ينتمي إليها المُسند إليهم / منشئ المهمة
 * 2. المجموعات التي لها صلاحية رؤية مهام هؤلاء المستخدمين (منشئ أو مسند إليه)
 */
export function getTaskRelevantPermissionGroups({ permissionGroups, task, assigneeIds, allUsersWithPermissions }) {
  if (!permissionGroups || permissionGroups.length === 0) return [];

  // جمع كل IDs المستخدمين المرتبطين بالمهمة (منشئ + مسند إليهم + منفذين + مذكورين)
  const relevantUserIds = new Set([
    ...(assigneeIds || []),
    ...(task.executor_ids || []),
    ...(task.mentioned_assignee_ids || []),
  ]);
  if (task.assigner_id) relevantUserIds.add(task.assigner_id);

  // إيجاد ID منشئ المهمة عبر email
  const taskCreatorEmail = task.created_by;
  const creatorUser = taskCreatorEmail
    ? allUsersWithPermissions.find(x => x.email === taskCreatorEmail)
    : null;
  const creatorId = creatorUser?.id || task.assigner_id;

  // كل IDs المرتبطين بالمهمة (منشئ + مسند إليهم)
  const allRelatedIds = new Set([
    ...(assigneeIds || []),
    ...(task.executor_ids || []),
    ...(task.mentioned_assignee_ids || []),
  ]);
  if (creatorId) allRelatedIds.add(creatorId);
  if (task.assigner_id) allRelatedIds.add(task.assigner_id);

  const relevantGroupIds = new Set();

  permissionGroups.forEach(group => {
    if (!group.is_active) return;

    // 1. المجموعات التي ينتمي إليها أي مستخدم مرتبط بالمهمة
    const isMember = allUsersWithPermissions.some(u =>
      relevantUserIds.has(u.id) && (u.permission_group_ids || []).includes(group.id)
    );
    if (isMember) { relevantGroupIds.add(group.id); return; }

    const tp = group.allowed_user_ids_for_tasks || {};

    // 2. صلاحية رؤية المهام المُسندة لأحد المرتبطين بالمهمة (منشئ أو مسند إليه)
    if (group.permissions?.view_tasks_assigned_to_user) {
      const allowed = tp.view_tasks_assigned_to_user_users || [];
      if ([...allRelatedIds].some(id => allowed.includes(id))) {
        relevantGroupIds.add(group.id); return;
      }
    }

    // 3. صلاحية رؤية المهام المُنشأة (مسندة لآخرين) لأي مرتبط بالمهمة
    if (group.permissions?.view_tasks_created_by_user_assigned) {
      const allowed = tp.view_tasks_created_by_user_assigned_users || [];
      if ([...allRelatedIds].some(id => allowed.includes(id))) {
        relevantGroupIds.add(group.id); return;
      }
    }

    // 4. صلاحية رؤية المهام الشخصية لأي مرتبط بالمهمة
    if (group.permissions?.view_tasks_created_by_user_personal) {
      const allowed = tp.view_tasks_created_by_user_personal_users || [];
      if ([...allRelatedIds].some(id => allowed.includes(id))) {
        relevantGroupIds.add(group.id); return;
      }
    }
  });

  return permissionGroups.filter(g => g.is_active && relevantGroupIds.has(g.id));
}