/**
 * تطبيق فلتر مهام الفريق بناءً على النوع والمستخدمين المحددين
 *
 * - assigned   : المهام التي أنشأها المستخدم المختار (assigner_id) وكانت مسندة (task_category=assigned)
 * - personal   : المهام التي أنشأها المستخدم المختار (assigner_id) وكانت شخصية (task_category=personal)
 * - assigned_to: المهام التي يظهر فيها المستخدم المختار ضمن (assignee_ids) وكانت مسندة
 */
export function applyTeamFilter(task, assignedToUserIds, teamFilterType, userId, users) {
  if (assignedToUserIds.length > 0 && teamFilterType) {

    if (teamFilterType === "assigned") {
      // المهام التي assigner_id = أحد المستخدمين المختارين + task_category = assigned
      if (!assignedToUserIds.includes(task.assigner_id)) return false;
      if (task.task_category !== "assigned") return false;

    } else if (teamFilterType === "personal") {
      // المهام التي assigner_id = أحد المستخدمين المختارين + task_category = personal
      if (!assignedToUserIds.includes(task.assigner_id)) return false;
      if (task.task_category !== "personal") return false;

    } else if (teamFilterType === "assigned_to") {
      // المهام التي assignee_ids يحتوي على أحد المستخدمين المختارين + task_category = assigned
      if (!task.assignee_ids?.some(id => assignedToUserIds.includes(id))) return false;
      if (task.task_category !== "assigned") return false;

    } else {
      // fallback عام
      if (!task.assignee_ids?.some(id => assignedToUserIds.includes(id))) return false;
    }

  } else if (assignedToUserIds.length > 0) {
    // بدون teamFilterType - فلتر عام بناءً على المسند إليه
    if (!task.assignee_ids?.some(id => assignedToUserIds.includes(id))) return false;

  } else {
    // بدون تحديد موظفين - مهام الفريق العامة (مسندة لغير المستخدم الحالي)
    if (!task.assignee_ids?.some(id => id !== userId)) return false;
    if (task.assignee_ids?.includes(userId)) return false;
  }

  return true;
}