import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const accounts = await base44.asServiceRole.entities.OutlookAccount.filter({ user_id: user.id, status: 'active' });
    const list = (accounts || [])
      .filter((a) => a.status === 'active')
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((a) => ({
        id: a.id,
        account_email: a.account_email,
        display_name: a.display_name,
        is_default_send: a.is_default_send,
        is_active: a.is_active,
        last_sync_at: a.last_sync_at,
        last_sync_error: a.last_sync_error,
        sort_order: a.sort_order ?? 0,
      }));

    return Response.json({ accounts: list });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});