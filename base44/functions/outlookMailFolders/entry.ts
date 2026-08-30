import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const CONNECTOR_ID = "6a4b57a376b6421b03e07e57";

async function resolveToken(base44, user, accountId) {
  if (accountId) {
    let tok;
    try {
      const tokRes = await base44.asServiceRole.functions.invoke('getOutlookAccessToken', { account_id: accountId });
      tok = tokRes?.data || tokRes;
    } catch (e) {
      tok = e?.response?.data || { error: e?.message || 'token failed' };
    }
    if (!tok?.access_token) {
      return { error: tok?.error || 'فشل جلب توكن الحساب', not_connected: tok?.needs_reauth === true ? false : true, needs_reauth: tok?.needs_reauth };
    }
    return { accessToken: tok.access_token };
  }
  try {
    const accs = await base44.asServiceRole.entities.OutlookAccount.filter({ user_id: user.id, status: 'active', is_active: true });
    const def = (accs || []).find((a) => a.is_default_send) || (accs || [])[0];
    if (def) {
      let tok;
      try {
        const tokRes = await base44.asServiceRole.functions.invoke('getOutlookAccessToken', { account_id: def.id });
        tok = tokRes?.data || tokRes;
      } catch (e) {
        tok = e?.response?.data || { error: e?.message || 'token failed' };
      }
      if (tok?.access_token) return { accessToken: tok.access_token, account_id: def.id };
    }
  } catch {}
  // لا مسار احتياطي للموصل: تظهر المجلدات/الأعداد فقط للحسابات المرتبطة عبر OutlookAccount
  return { error: 'لم يتم ربط حساب Outlook بعد', not_connected: true };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const tok = await resolveToken(base44, user, body?.account_id);
    // 200 بدلاً من 400 لتفادي overlay الأخطاء العام عند عدم وجود حساب مرتبط
    if (tok.error) return Response.json({ error: tok.error, not_connected: tok.not_connected, needs_reauth: tok.needs_reauth, folders: [] }, { status: 200 });
    const accessToken = tok.accessToken;

    const res = await fetch(
      'https://graph.microsoft.com/v1.0/me/mailFolders?$top=100&$select=id,displayName,totalItemCount,unreadItemCount',
      { headers: { 'Authorization': `Bearer ${accessToken}` } }
    );
    if (!res.ok) {
      const errText = await res.text();
      return Response.json({ error: `Graph API error ${res.status}: ${errText}` }, { status: res.status });
    }
    const data = await res.json();
    return Response.json({ folders: data.value || [] });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});