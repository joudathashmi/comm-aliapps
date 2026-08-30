import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const SCOPE = 'offline_access Mail.ReadWrite Mail.Send User.Read Calendars.ReadWrite';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { code, state, redirect_uri } = body;

    if (!code || !state) {
      return Response.json({ error: 'بيانات غير مكتملة (code و state مطلوبة)' }, { status: 400 });
    }
    if (!redirect_uri) {
      return Response.json({ error: 'redirect_uri مطلوبة' }, { status: 400 });
    }

    let account;
    try {
      const pending = await base44.asServiceRole.entities.OutlookAccount.filter({ nonce: state, status: 'pending' });
      account = pending && pending[0];
    } catch {}
    if (!account) return Response.json({ error: 'جلسة غير صالحة أو منتهية الصلاحية' }, { status: 400 });

    const clientId = Deno.env.get('MS_OUTLOOK_CLIENT_ID');
    const clientSecret = Deno.env.get('MS_OUTLOOK_CLIENT_SECRET');

    const tokenRes = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirect_uri,
        grant_type: 'authorization_code',
        scope: SCOPE,
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      await base44.asServiceRole.entities.OutlookAccount.update(account.id, {
        last_sync_error: tokenData?.error_description || tokenData?.error || 'exchange failed',
      }).catch(() => {});
      return Response.json({
        error: 'فشل الحصول على التوكن',
        details: tokenData?.error_description || tokenData?.error,
      }, { status: 400 });
    }

    // جلب بريد الحساب واسم العرض
    let accountEmail = account.user_email;
    let displayName = '';
    try {
      const meRes = await fetch('https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName,displayName', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (meRes.ok) {
        const me = await meRes.json();
        accountEmail = me.mail || me.userPrincipalName || accountEmail;
        displayName = me.displayName || '';
      }
    } catch {}

    const expiresAt = new Date(Date.now() + (tokenData.expires_in || 3600) * 1000).toISOString();

    // تعيينه افتراضياً إن لم يكن للمستخدم حساب نشط آخر
    let makeDefault = false;
    let nextOrder = 0;
    try {
      const existing = await base44.asServiceRole.entities.OutlookAccount.filter({ user_id: account.user_id, status: 'active', is_active: true });
      makeDefault = !existing || existing.length === 0;
      nextOrder = (existing || []).length;
    } catch {}

    await base44.asServiceRole.entities.OutlookAccount.update(account.id, {
      status: 'active',
      is_active: true,
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token || '',
      token_expires_at: expiresAt,
      account_email: accountEmail,
      display_name: displayName || accountEmail,
      is_default_send: makeDefault,
      sort_order: nextOrder,
      nonce: '',
      scope: SCOPE,
      last_sync_error: '',
    });

    return Response.json({ success: true, account_email: accountEmail, display_name: displayName });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});