import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { action, account_id, display_name, ordered_ids } = body;
    if (!action) return Response.json({ error: 'action مطلوبة' }, { status: 400 });
    if (action !== 'reorder' && !account_id) return Response.json({ error: 'account_id مطلوبة' }, { status: 400 });

    if (action === 'reorder') {
      if (!Array.isArray(ordered_ids)) return Response.json({ error: 'ordered_ids must be an array' }, { status: 400 });
      const all = await base44.asServiceRole.entities.OutlookAccount.filter({ user_id: user.id, status: 'active' });
      const ownedIds = new Set((all || []).map((a) => a.id));
      let idx = 0;
      for (const id of ordered_ids) {
        if (!ownedIds.has(id)) continue;
        await base44.asServiceRole.entities.OutlookAccount.update(id, { sort_order: idx });
        idx++;
      }
      return Response.json({ success: true });
    }

    const account = await base44.asServiceRole.entities.OutlookAccount.get(account_id);
    if (!account || account.user_id !== user.id) return Response.json({ error: 'not found' }, { status: 404 });

    if (action === 'set_default') {
      const all = await base44.asServiceRole.entities.OutlookAccount.filter({ user_id: user.id, status: 'active' });
      for (const a of (all || [])) {
        if (a.id === account_id) {
          await base44.asServiceRole.entities.OutlookAccount.update(a.id, { is_default_send: true });
        } else if (a.is_default_send) {
          await base44.asServiceRole.entities.OutlookAccount.update(a.id, { is_default_send: false });
        }
      }
      return Response.json({ success: true });
    }

    if (action === 'rename') {
      await base44.asServiceRole.entities.OutlookAccount.update(account_id, { display_name: display_name || '' });
      return Response.json({ success: true });
    }

    if (action === 'disconnect') {
      const wasDefault = account.is_default_send;
      await base44.asServiceRole.entities.OutlookAccount.delete(account_id);
      if (wasDefault) {
        const others = await base44.asServiceRole.entities.OutlookAccount.filter({ user_id: user.id, status: 'active', is_active: true });
        if (others && others.length > 0) {
          await base44.asServiceRole.entities.OutlookAccount.update(others[0].id, { is_default_send: true });
        }
      }
      return Response.json({ success: true });
    }

    return Response.json({ error: 'إجراء غير معروف' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});