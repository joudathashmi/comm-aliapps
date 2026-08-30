import { base44 } from "@/api/base44Client";
import { detectFileType } from "@/components/templates/AttachmentBox";

/**
 * منطق حفظ النموذج الموحّد (إنشاء + تعديل).
 * أي تعديل على نموذج معتمد يُنشئ إصداراً جديداً معلّقاً ويُبقي المعتمد سارياً
 * حتى يُعتمد الجديد (الخيار أ).
 *
 * @returns {Promise<{message:string}>}
 */
export async function saveTemplate({
  form,
  permissions,
  categories,
  user,
  isEdit,
  editId,
  existing,
  submitForApproval,
  queryClient,
}) {
  const payload = {
    title: form.title.trim(),
    template_number: form.template_number.trim() || undefined,
    description: form.description.trim(),
    company_id: form.company_id,
    company_name: form.company_name,
    department_id: form.department_id,
    department_name: form.department_name,
    category_id: form.category_id || null,
    category_name: categories.find((c) => c.id === form.category_id)?.name || "",
    keywords: form.keywords.split(",").map((k) => k.trim()).filter(Boolean),
    current_file_url: form.current_file_url,
    current_file_name: form.current_file_name,
    file_type: form.file_type || detectFileType(form.current_file_name),
    current_version: form.current_version || "1.0",
    view_user_ids: permissions.view || [],
    download_user_ids: permissions.download || [],
    manage_user_ids: permissions.manage || [],
  };

  // ---------- إنشاء نموذج جديد ----------
  if (!isEdit) {
    payload.status = submitForApproval ? "pending_approval" : "draft";
    payload.submitted_for_approval_date = submitForApproval ? new Date().toISOString() : null;

    const created = await base44.entities.Template.create(payload);
    await base44.entities.TemplateVersion.create({
      template_id: created.id,
      template_number: created.template_number,
      version_number: "1.0",
      file_url: form.current_file_url,
      file_name: form.current_file_name,
      file_type: payload.file_type,
      change_reason: "الإصدار الأولي",
      is_current: true,
      approval_status: "pending",
      uploaded_by: user.id,
      uploaded_by_name: user.full_name || user.email,
      uploaded_date: new Date().toISOString(),
    });
    await base44.entities.TemplateLog.create({
      template_id: created.id,
      template_number: created.template_number,
      template_title: created.title,
      action_type: "created",
      user_id: user.id,
      user_name: user.full_name || user.email,
      user_email: user.email,
      details: "إنشاء النموذج",
      timestamp: new Date().toISOString(),
    });
    queryClient.invalidateQueries(["templates-list"]);
    return { message: submitForApproval ? "تم إرسال النموذج للاعتماد" : "تم حفظ النموذج" };
  }

  // ---------- تعديل نموذج معتمد ----------
  const wasApproved = existing.status === "approved";
  if (wasApproved) {
    const fileChanged = !!(form.current_file_url && form.current_file_url !== existing.current_file_url);
    const newFileUrl = fileChanged ? form.current_file_url : existing.current_file_url;
    const newFileName = fileChanged ? form.current_file_name : existing.current_file_name;
    const newFileType = fileChanged
      ? (form.file_type || detectFileType(form.current_file_name))
      : (existing.file_type || detectFileType(existing.current_file_name));
    const changeReason = fileChanged ? "تعديل النموذج (ملف جديد + بيانات)" : "تعديل البيانات الوصفية";

    const parts = (existing.current_version || "1.0").split(".");
    const nextNum = `${parts[0]}.${(parseInt(parts[1] || "0") + 1)}`;

    // البيانات الوصفية المعلّقة المشتركة (تُخزَّن على كلا الزرّين)
    const pendingMeta = {
      // لا نلمس current_version / current_file_url / file_type — الإصدار المعتمد يبقى سارياً
      has_pending_version: true,
      pending_version_number: nextNum,
      pending_file_url: newFileUrl,
      pending_file_name: newFileName,
      pending_file_type: newFileType,
      pending_uploaded_date: new Date().toISOString(),
      pending_title: payload.title,
      pending_description: payload.description,
      pending_keywords: payload.keywords,
      pending_company_id: payload.company_id,
      pending_company_name: payload.company_name,
      pending_department_id: payload.department_id,
      pending_department_name: payload.department_name,
      pending_category_id: payload.category_id,
      pending_category_name: payload.category_name,
      pending_view_user_ids: payload.view_user_ids,
      pending_download_user_ids: payload.download_user_ids,
      pending_manage_user_ids: payload.manage_user_ids,
      rejection_reason: "",
    };

    if (submitForApproval) {
      // إرسال للاعتماد: نُنشئ الإصدار المعلّق ونُدخل قائمة الاعتماد
      let pendingVersion = null;
      if (existing.has_pending_version) {
        const vers = await base44.entities.TemplateVersion.filter({ template_id: editId }, "-uploaded_date");
        pendingVersion = vers.find((v) => v.approval_status === "pending");
      }
      if (pendingVersion) {
        await base44.entities.TemplateVersion.update(pendingVersion.id, {
          version_number: nextNum,
          file_url: newFileUrl,
          file_name: newFileName,
          file_type: newFileType,
          change_reason: changeReason,
          uploaded_by: user.id,
          uploaded_by_name: user.full_name || user.email,
          uploaded_date: new Date().toISOString(),
        });
      } else {
        await base44.entities.TemplateVersion.create({
          template_id: editId,
          template_number: existing.template_number,
          version_number: nextNum,
          file_url: newFileUrl,
          file_name: newFileName,
          file_type: newFileType,
          change_reason: changeReason,
          is_current: false,
          approval_status: "pending",
          uploaded_by: user.id,
          uploaded_by_name: user.full_name || user.email,
          uploaded_date: new Date().toISOString(),
        });
      }
      await base44.entities.Template.update(editId, {
        ...pendingMeta,
        status: "pending_approval",
        submitted_for_approval_date: new Date().toISOString(),
      });
      await base44.entities.TemplateLog.create({
        template_id: editId,
        template_number: existing.template_number,
        template_title: payload.title,
        action_type: "version_uploaded",
        user_id: user.id,
        user_name: user.full_name || user.email,
        user_email: user.email,
        details: `رفع إصدار ${nextNum} وإرساله للاعتماد (${changeReason})`,
        timestamp: new Date().toISOString(),
      });
      queryClient.invalidateQueries(["templates-list"]);
      return { message: "تم إرسال التعديل للاعتماد — الإصدار المعتمد لا يزال سارياً" };
    }

    // حفظ كمسودة صامتة: تخزين التعديلات فقط دون إنشاء إصدار أو دخول قائمة الاعتماد
    await base44.entities.Template.update(editId, pendingMeta);
    await base44.entities.TemplateLog.create({
      template_id: editId,
      template_number: existing.template_number,
      template_title: payload.title,
      action_type: "edited",
      user_id: user.id,
      user_name: user.full_name || user.email,
      user_email: user.email,
      details: "حفظ التعديلات كمسودة (لم تُرسل للاعتماد بعد)",
      timestamp: new Date().toISOString(),
    });
    queryClient.invalidateQueries(["templates-list"]);
    return { message: "تم حفظ التعديلات كمسودة — الإصدار المعتمد لا يزال سارياً. اضغط «إرسال للاعتماد» عند الجاهزية." };
  }

  // ---------- غير معتمد (مسودة/مرفوض/قيد الاعتماد): تحديث مباشر ----------
  payload.status = submitForApproval ? "pending_approval" : "draft";
  payload.submitted_for_approval_date = submitForApproval ? new Date().toISOString() : null;

  await base44.entities.Template.update(editId, payload);
  await base44.entities.TemplateLog.create({
    template_id: editId,
    template_number: existing.template_number,
    template_title: payload.title,
    action_type: "edited",
    user_id: user.id,
    user_name: user.full_name || user.email,
    user_email: user.email,
    details: "تعديل بيانات النموذج",
    timestamp: new Date().toISOString(),
  });
  queryClient.invalidateQueries(["templates-list"]);
  return { message: submitForApproval ? "تم إرسال النموذج للاعتماد" : "تم حفظ النموذج" };
}