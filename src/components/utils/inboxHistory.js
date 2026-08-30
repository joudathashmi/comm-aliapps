import { base44 } from "@/api/base44Client";

/**
 * يضيف إدخالاً إلى سجل الإجراءات لعنصر وارد.
 * @param {string} inboxId - معرّف عنصر الوارد
 * @param {{ action: string, label: string, details?: string }} entry - تفاصيل الإجراء
 * @param {{ full_name?: string, email?: string }} [currentUser] - المستخدم الحالي
 */
export async function addInboxHistory(inboxId, entry, currentUser) {
  if (!inboxId || !entry?.action) return;
  try {
    const item = await base44.entities.Inbox.get(inboxId);
    const history = Array.isArray(item.history) ? item.history : [];
    history.push({
      action: entry.action,
      label: entry.label || "",
      details: entry.details || "",
      user_name: entry.user_name || currentUser?.full_name || "",
      user_email: entry.user_email || currentUser?.email || "",
      date: new Date().toISOString(),
    });
    await base44.entities.Inbox.update(inboxId, { history });
    return history;
  } catch (e) {
    // تجاهل الأخطاء حتى لا يفشل الإجراء الأصلي
  }
}