import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    // تعمل دون مستخدم (مجدولة) - تستخدم صلاحية الخدمة
    const accounts = await base44.asServiceRole.entities.OutlookAccount.filter({ status: 'active', is_active: true });
    const results = [];
    for (const acc of (accounts || [])) {
      try {
        const res = await base44.asServiceRole.functions.invoke('syncOutlookEmails', {
          account_id: acc.id,
          max: 20,
          scheduled: true,
        });
        results.push({ account: acc.account_email, ok: true, data: res?.data });
      } catch (e) {
        results.push({ account: acc.account_email, ok: false, error: e?.message || String(e) });
      }
    }
    return Response.json({ synced_accounts: results, total: results.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});