import { base44 } from "@/api/base44Client";

const now = () => new Date().toISOString();

function bumpVersion(v) {
  const parts = (v || "1.0").split(".");
  return `${parts[0]}.${(parseInt(parts[1] || "0") + 1)}`;
}

/**
 * تعديل جماعي لحقل أو أكثر مع احترام دورة الاعتماد.
 * - النموذج المعتمد: تُخزَّن التغييرات في حقول pending_* (مسودة صامتة) ويبقى المعتمد سارياً.
 * - غير المعتمد (مسودة/مرفوض/قيد الاعتماد): تحديث مباشر.
 *
 * @param {Array} templates - سجلات النماذج المحددة (full records)
 * @param {Object} changes - { company_id?, company_name?, department_id?, department_name?, category_id?, category_name?, view_user_ids?, download_user_ids?, manage_user_ids? }
 * @param {Object} user - المستخدم الحالي
 * @param {Object} queryClient
 * @returns {Promise<{directCount, pendingCount}>}
 */
export async function applyBulkFieldEdit(templates, changes, user, queryClient) {
  const directUpdates = [];
  const pendingUpdates = [];

  templates.forEach((t) => {
    const isApproved = t.status === "approved";
    const hasExistingDraft = isApproved && t.has_pending_version && t.pending_title;

    if (isApproved) {
      const patch = { has_pending_version: true, rejection_reason: "" };

      // إن لم تكن هناك مسودة صامتة سابقة، نأخذ لقطة من البيانات الحية إلى pending
      if (!hasExistingDraft) {
        patch.pending_title = t.title;
        patch.pending_description = t.description;
        patch.pending_keywords = t.keywords || [];
        patch.pending_company_id = t.company_id;
        patch.pending_company_name = t.company_name;
        patch.pending_department_id = t.department_id;
        patch.pending_department_name = t.department_name;
        patch.pending_category_id = t.category_id;
        patch.pending_category_name = t.category_name;
        patch.pending_view_user_ids = t.view_user_ids || [];
        patch.pending_download_user_ids = t.download_user_ids || [];
        patch.pending_manage_user_ids = t.manage_user_ids || [];
        patch.pending_file_url = t.current_file_url;
        patch.pending_file_name = t.current_file_name;
        patch.pending_file_type = t.file_type;
        patch.pending_version_number = bumpVersion(t.current_version);
        patch.pending_uploaded_date = now();
      }

      // تطبيق التغيير الجديد فوق اللقطة/المسودة
      if (changes.department_id !== undefined) {
        patch.pending_department_id = changes.department_id;
        patch.pending_department_name = changes.department_name || "";
        if (changes.company_id) {
          patch.pending_company_id = changes.company_id;
          patch.pending_company_name = changes.company_name || "";
        }
      }
      if (changes.category_id !== undefined) {
        patch.pending_category_id = changes.category_id;
        patch.pending_category_name = changes.category_name || "";
      }
      if (changes.view_user_ids !== undefined) patch.pending_view_user_ids = changes.view_user_ids;
      if (changes.download_user_ids !== undefined) patch.pending_download_user_ids = changes.download_user_ids;
      if (changes.manage_user_ids !== undefined) patch.pending_manage_user_ids = changes.manage_user_ids;

      pendingUpdates.push({ id: t.id, ...patch });
    } else {
      const patch = {};
      if (changes.department_id !== undefined) {
        patch.department_id = changes.department_id;
        patch.department_name = changes.department_name || "";
        if (changes.company_id) {
          patch.company_id = changes.company_id;
          patch.company_name = changes.company_name || "";
        }
      }
      if (changes.category_id !== undefined) {
        patch.category_id = changes.category_id;
        patch.category_name = changes.category_name || "";
      }
      if (changes.view_user_ids !== undefined) patch.view_user_ids = changes.view_user_ids;
      if (changes.download_user_ids !== undefined) patch.download_user_ids = changes.download_user_ids;
      if (changes.manage_user_ids !== undefined) patch.manage_user_ids = changes.manage_user_ids;
      directUpdates.push({ id: t.id, ...patch });
    }
  });

  let directCount = 0, pendingCount = 0;
  if (directUpdates.length) {
    await base44.entities.Template.bulkUpdate(directUpdates);
    directCount = directUpdates.length;
  }
  if (pendingUpdates.length) {
    await base44.entities.Template.bulkUpdate(pendingUpdates);
    pendingCount = pendingUpdates.length;
  }
  queryClient.invalidateQueries(["templates-list"]);
  return { directCount, pendingCount };
}

/**
 * إرسال جماعي للاعتماد.
 * - مسودة → pending_approval مباشرة.
 * - معتمد بمسودة معلّقة → إنشاء/تحديث إصدار معلّق + pending_approval.
 */
export async function bulkSubmitForApproval(templates, user, queryClient) {
  const drafts = [];
  const approvedWithPending = [];
  templates.forEach((t) => {
    if (t.status === "draft") drafts.push(t);
    else if (t.status === "approved" && t.has_pending_version) approvedWithPending.push(t);
  });

  if (drafts.length) {
    const updates = drafts.map((t) => ({
      id: t.id,
      status: "pending_approval",
      submitted_for_approval_date: now(),
      rejection_reason: "",
    }));
    await base44.entities.Template.bulkUpdate(updates);
  }

  for (const t of approvedWithPending) {
    const nextNum = bumpVersion(t.current_version || "1.0");
    const vers = await base44.entities.TemplateVersion.filter({ template_id: t.id }, "-uploaded_date");
    const pendingVersion = vers.find((v) => v.approval_status === "pending");
    const vData = {
      version_number: nextNum,
      file_url: t.pending_file_url || t.current_file_url,
      file_name: t.pending_file_name || t.current_file_name,
      file_type: t.pending_file_type || t.file_type,
      change_reason: "إرسال التعديلات للاعتماد (جماعي)",
      uploaded_by: user.id,
      uploaded_by_name: user.full_name || user.email,
      uploaded_date: now(),
    };
    if (pendingVersion) {
      await base44.entities.TemplateVersion.update(pendingVersion.id, vData);
    } else {
      await base44.entities.TemplateVersion.create({
        template_id: t.id,
        template_number: t.template_number,
        ...vData,
        is_current: false,
        approval_status: "pending",
      });
    }
    await base44.entities.Template.update(t.id, {
      has_pending_version: true,
      pending_version_number: nextNum,
      status: "pending_approval",
      submitted_for_approval_date: now(),
      rejection_reason: "",
    });
  }

  queryClient.invalidateQueries(["templates-list"]);
  return { draftsCount: drafts.length, approvedPendingCount: approvedWithPending.length };
}

/**
 * أرشفة جماعية (للمعتمد فقط).
 */
export async function bulkArchive(templates, queryClient) {
  const archivable = templates.filter((t) => t.status === "approved");
  if (!archivable.length) return { count: 0, skipped: templates.length };
  const updates = archivable.map((t) => ({ id: t.id, status: "archived" }));
  await base44.entities.Template.bulkUpdate(updates);
  queryClient.invalidateQueries(["templates-list"]);
  return { count: archivable.length, skipped: templates.length - archivable.length };
}

/**
 * حذف جماعي.
 */
export async function bulkDelete(templates, queryClient) {
  for (const t of templates) {
    await base44.entities.Template.delete(t.id);
  }
  queryClient.invalidateQueries(["templates-list"]);
  return { count: templates.length };
}

/**
 * حساب ملخص المعاينة: كم مباشر وكم مسودة صامتة.
 */
export function previewBulkFieldEdit(templates) {
  let pendingCount = 0;
  let directCount = 0;
  templates.forEach((t) => {
    if (t.status === "approved") pendingCount++;
    else directCount++;
  });
  return { directCount, pendingCount };
}