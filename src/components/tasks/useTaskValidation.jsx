/**
 * Hook للتحقق من صحة بيانات المهمة قبل الحفظ
 * يشمل التحقق من حقول التكرار الإجبارية عند تفعيله
 */
export function validateTaskForm(formData, taskSettings) {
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

  // العنوان إجباري دائماً
  if (!formData.title || !formData.title.trim()) {
    if (!errors.includes("العنوان")) errors.unshift("العنوان");
  }

  // تاريخ البداية إجباري دائماً
  if (!formData.start_date) {
    if (!errors.includes("تاريخ البداية")) errors.push("تاريخ البداية");
  }

  // تاريخ الاستحقاق إجباري دائماً
  if (!formData.due_date) {
    if (!errors.includes("تاريخ الاستحقاق")) errors.push("تاريخ الاستحقاق");
  }

  // التحقق من أن تاريخ الاستحقاق ليس قبل تاريخ البداية
  if (formData.start_date && formData.due_date && new Date(formData.due_date) < new Date(formData.start_date)) {
    errors.push("تاريخ الاستحقاق لا يمكن أن يكون قبل تاريخ البداية");
  }

  // التحقق من حقول التكرار عند تفعيله
  if (formData.recurrence?.enabled) {
    if (!formData.recurrence.pattern) {
      errors.push("نوع التكرار (يومي/أسبوعي/...) مطلوب عند تفعيل التكرار");
    }
    if (!formData.recurrence.start_date && !formData.start_date) {
      errors.push("تاريخ بدء التكرار مطلوب عند تفعيل التكرار");
    }
    if (!formData.recurrence.interval || Number(formData.recurrence.interval) < 1) {
      errors.push("فترة التكرار (كل كم يوم/أسبوع/...) مطلوبة عند تفعيل التكرار");
    }
  }

  // التحقق من SMS: إذا كان مفعلاً، يجب اختيار شركة لكل موظف يملك أكثر من شركة
  if (formData.sms_enabled && formData.assignee_ids?.length > 0) {
    const smsAssignments = formData.sms_assignments || [];
    const users = formData._sms_users || [];
    const companies = formData._sms_companies || [];

    formData.assignee_ids.forEach((assigneeId) => {
      const assigneeUser = users.find(u => u.id === assigneeId);
      if (!assigneeUser) return;
      const assigneeCompanies = (assigneeUser.company_ids || [])
        .map(cId => companies.find(c => c.id === cId))
        .filter(Boolean);
      if (assigneeCompanies.length > 1) {
        const hasSelected = smsAssignments.find(a => a.assignee_id === assigneeId)?.company_id;
        if (!hasSelected) {
          const name = assigneeUser.display_name || assigneeUser.email || assigneeId;
          errors.push(`يجب اختيار الشركة لإرسال SMS للموظف: ${name}`);
        }
      }
    });
  }

  return errors;
}