import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const SCOPE = 'offline_access Mail.ReadWrite Mail.Send User.Read Calendars.ReadWrite';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const redirectUri = body?.redirect_uri;
    if (!redirectUri) return Response.json({ error: 'redirect_uri required' }, { status: 400 });

    const clientId = Deno.env.get('MS_OUTLOOK_CLIENT_ID');
    if (!clientId) return Response.json({ error: 'MS_OUTLOOK_CLIENT_ID not set' }, { status: 500 });

    // تنظيف الصفوف المعلّقة القديمة لهذا المستخدم
    try {
      const pending = await base44.asServiceRole.entities.OutlookAccount.filter({ user_id: user.id, status: 'pending' });
      const tenMinAgo = Date.now() - 10 * 60 * 1000;
      for (const p of (pending || [])) {
        const created = p.created_date ? new Date(p.created_date).getTime() : 0;
        if (created < tenMinAgo || !p.access_token) {
          await base44.asServiceRole.entities.OutlookAccount.delete(p.id).catch(() => {});
        }
      }
    } catch {}

    const nonce = crypto.randomUUID();
    await base44.asServiceRole.entities.OutlookAccount.create({
      user_id: user.id,
      user_email: user.email,
      status: 'pending',
      nonce,
      is_active: false,
      is_default_send: false,
      account_email: '',
      access_token: '',
      refresh_token: '',
    });

    const authUrl = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?' + new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: SCOPE,
      state: nonce,
      prompt: 'select_account',
      response_mode: 'query',
    }).toString();

    return Response.json({ auth_url: authUrl, redirect_uri: redirectUri });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});