import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    let body = {};
    try { body = await req.json(); } catch {}
    const inboxId = body?.inbox_id;
    if (!inboxId) return Response.json({ error: 'inbox_id required' }, { status: 400 });

    // جلب عنصر الوارد بصلاحية الخدمة (لتجاوز RLS الخاص بالمالك)
    let item = null;
    try {
      item = await base44.asServiceRole.entities.Inbox.get(inboxId);
    } catch (e) {
      return Response.json({ error: 'not found' }, { status: e?.status || 404 });
    }
    if (!item) return Response.json({ error: 'not found' }, { status: 404 });

    // المالك يرى كل شيء
    const isOwner = !!(item.user_id && item.user_id === user.id);
    // الأدمن يرى كل شيء
    const isAdmin = user.role === 'admin';

    if (!isOwner && !isAdmin) {
      // السماح بالعرض إذا كان المستخدم الحالي منشئ المهمة أو منفّذها المرتبطة بهذا البريد
      const tasks = await base44.asServiceRole.entities.Task.filter({ inbox_item_id: inboxId });
      const linked = (tasks || []).find((t) =>
        t.assigner_id === user.id ||
        (Array.isArray(t.assignee_ids) && t.assignee_ids.includes(user.id))
      );
      if (!linked) {
        return Response.json({ error: 'not found' }, { status: 404 });
      }
    }

    return Response.json({ item, is_owner: isOwner });
  } catch (error) {
    return Response.json({ error: error?.message || 'server error' }, { status: error?.status || 500 });
  }
}