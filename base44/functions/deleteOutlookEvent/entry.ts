import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const CONNECTOR_ID = "6a4b57a376b6421b03e07e57";

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { event_id, account_id } = body;
    if (!event_id) {
      return Response.json({ error: 'event_id مطلوب' }, { status: 400 });
    }

    // جلب سجل الحدث المحلي
    const localEvent = await base44.asServiceRole.entities.OutlookEvent.get(event_id);
    if (!localEvent) {
      return Response.json({ error: 'الحدث غير موجود' }, { status: 404 });
    }

    // التأكد أن المستخدم هو صاحب الحدث
    if (localEvent.user_id !== user.id && localEvent.created_by_id !== user.id && user.role !== 'admin') {
      return Response.json({ error: 'غير مصرح لك بحذف هذا الاجتماع' }, { status: 403 });
    }

    // تحديد الحساب المستخدم للحذف من Graph
    let accessToken = null;
    let resolvedAccountId = account_id;

    if (!resolvedAccountId) {
      // ابحث عن الحساب المطابق لبريد الحدث
      try {
        const accs = await base44.asServiceRole.entities.OutlookAccount.filter({ user_id: user.id, status: 'active', is_active: true });
        const match = (accs || []).find((a) => (a.account_email || '').toLowerCase() === (localEvent.account_email || '').toLowerCase());
        resolvedAccountId = match?.id;
      } catch {}
    }

    if (resolvedAccountId) {
      let tok;
      try {
        const tokRes = await base44.asServiceRole.functions.invoke('getOutlookAccessToken', { account_id: resolvedAccountId });
        tok = tokRes?.data || tokRes;
      } catch (e) {
        tok = e?.response?.data || { error: e?.message || 'token failed' };
      }
      accessToken = tok?.access_token || null;
    } else {
      try {
        const connection = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
        accessToken = connection.accessToken;
      } catch {}
    }

    // حذف الحدث من Outlook (إذا أمكن)
    if (accessToken && localEvent.outlook_event_id) {
      try {
        const res = await fetch(`https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(localEvent.outlook_event_id)}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${accessToken}` },
        });
        if (!res.ok && res.status !== 404) {
          const errText = await res.text();
          // نتجاهل خطأ الحذف من Graph إذا كان الحدث محذوفاً مسبقاً، ونكمل حذف السجل المحلي
          console.error('Graph delete error:', res.status, errText);
        }
      } catch (e) {
        console.error('Graph delete exception:', e.message);
      }
    }

    // حذف السجل المحلي
    await base44.asServiceRole.entities.OutlookEvent.delete(event_id);

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});