/**
 * دالة التحقق الشاملة عند حفظ المهمة
 * تشمل: الحقول الإجبارية، التواريخ، SMS، أوقات عمل المنفذين
 */

/**
 * تحقق هل يقع تاريخ-وقت معين ضمن أي فترة عمل يومية
 * @param {string} dateTimeStr تاريخ ووقت بصيغة ISO أو datetime-local
 * @param {Array} workPeriods قائمة فترات العمل [{start_time, end_time, days}]
 * @returns {boolean}
 */
function isDateTimeWithinWorkPeriods(dateTimeStr, workPeriods) {
  if (!dateTimeStr || !workPeriods || workPeriods.length === 0) return true; // لا توجد بيانات دوام => لا نمنع
  const dt = new Date(dateTimeStr);
  if (isNaN(dt.getTime())) return true;
  const dayOfWeek = dt.getDay(); // 0=الأحد .. 6=السبت (يطابق الترقيم في الكيان)
  const hh = String(dt.getHours()).padStart(2, "0");
  const mm = String(dt.getMinutes()).padStart(2, "0");
  const timeStr = `${hh}:${mm}`;
  for (const wp of workPeriods) {
    if (!wp || !wp.days || !Array.isArray(wp.days)) continue;
    if (!wp.days.includes(dayOfWeek)) continue;
    if (!wp.start_time || !wp.end_time) continue;
    if (timeStr >= wp.start_time && timeStr <= wp.end_time) return true;
  }
  return false;
}

/**
 * تنسيق فترات الدوام لعرضها في رسالة الخطأ
 */
function formatWorkHoursLabel(workPeriods) {
  if (!workPeriods || workPeriods.length === 0) return "";
  return workPeriods
    .filter(wp => wp?.start_time && wp?.end_time)
    .map(wp => `${wp.start_time}-${wp.end_time}`)
    .join("، ");
}

/**
 * تحقق هل يملك المستخدم الحالي صلاحية إسناد مهام خارج أوقات العمل
 */
function canAssignOutsideWorkHours(currentUser, permissionGroups, allUsersWithPermissions, users) {
  if (!currentUser) return true; // غير معروف => لا نمنع (تجنب الإعاقة الخاطئة)
  if (currentUser.role === "admin") return true;
  const usersList = allUsersWithPermissions?.length > 0 ? allUsersWithPermissions : (users || []);
  const currentUserData = usersList.find(u => u.id === currentUser.id);
  if (!currentUserData) return true; // لا نعرف مجموعاته => لا نمنع
  const groupIds = currentUserData.permission_group_ids || [];
  if (groupIds.length === 0) return false; // لا مجموعات => لا صلاحية => منع
  const groups = permissionGroups || [];
  for (const gid of groupIds) {
    const g = groups.find(x => x.id === gid && x.is_active);
    if (g?.permissions?.assign_tasks_outside_work_hours === true) return true;
  }
  return false;
}

export function validateTaskSubmit({ formData, taskSettings, users, allUsersWithPermissions, companies, currentUser, permissionGroups }) {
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
    if (field === "assignee_ids" || field === "tags" || field === "attachments") {
      if (!value || value.length === 0) errors.push(fieldLabels[field]);
    } else if (field === "estimated_hours" || field === "progress_percentage") {
      if (value === null || value === undefined || value === "") errors.push(fieldLabels[field]);
    } else {
      if (!value || value === "") errors.push(fieldLabels[field]);
    }
  });

  // العنوان إجباري دائماً
  if (!formData.title || !formData.title.trim()) {
    if (!errors.includes("العنوان")) errors.unshift("العنوان");
  }

  // التحقق من أن تاريخ الاستحقاق ليس قبل تاريخ البداية
  if (formData.start_date && formData.due_date && new Date(formData.due_date) < new Date(formData.start_date)) {
    errors.push("تاريخ الاستحقاق لا يمكن أن يكون قبل تاريخ البداية");
  }

  // التحقق من SMS: إذا كان مفعلاً يجب اختيار شركة لكل موظف يملك أكثر من شركة
  if (formData.sms_enabled && formData.assignee_ids?.length > 0) {
    const smsUsers = (allUsersWithPermissions?.length > 0 ? allUsersWithPermissions : users) || [];
    (formData.assignee_ids || []).forEach((assigneeId) => {
      const assigneeUser = smsUsers.find(u => u.id === assigneeId);
      if (!assigneeUser) return;
      const assigneeCompanies = (assigneeUser.company_ids || [])
        .map(cId => (companies || []).find(c => c.id === cId))
        .filter(Boolean);
      if (assigneeCompanies.length > 1) {
        const hasSelected = (formData.sms_assignments || []).find(a => a.assignee_id === assigneeId)?.company_id;
        if (!hasSelected) {
          const name = assigneeUser.display_name || assigneeUser.email || assigneeId;
          errors.push(`يجب اختيار الشركة لإرسال SMS للموظف: ${name}`);
        }
      }
    });
  }

  // التحقق من أوقات عمل المنفذين: منع إسناد مهام خارج دوام المنفذ إلا لمن يملك الصلاحية
  const allowOutside = canAssignOutsideWorkHours(currentUser, permissionGroups, allUsersWithPermissions, users);
  if (!allowOutside && formData.assignee_ids?.length > 0 && (formData.start_date || formData.due_date)) {
    const usersList = (allUsersWithPermissions?.length > 0 ? allUsersWithPermissions : users) || [];
    (formData.assignee_ids || []).forEach((assigneeId) => {
      const assigneeUser = usersList.find(u => u.id === assigneeId);
      if (!assigneeUser) return;
      const workPeriods = assigneeUser.work_periods;
      if (!workPeriods || workPeriods.length === 0) return; // لا دوام محدد => لا نمنع
      const name = assigneeUser.display_name || assigneeUser.email || assigneeId;
      const hoursLabel = formatWorkHoursLabel(workPeriods);
      const hoursPart = hoursLabel ? ` (دوام: ${hoursLabel})` : "";
      if (formData.start_date && !isDateTimeWithinWorkPeriods(formData.start_date, workPeriods)) {
        errors.push(`وقت بداية المهمة خارج دوام المنفذ "${name}"${hoursPart}`);
      }
      if (formData.due_date && !isDateTimeWithinWorkPeriods(formData.due_date, workPeriods)) {
        errors.push(`وقت نهاية المهمة خارج دوام المنفذ "${name}"${hoursPart}`);
      }
    });
  }

  return errors;
}