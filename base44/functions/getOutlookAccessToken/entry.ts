import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const SCOPE = 'offline_access Mail.ReadWrite Mail.Send User.Read Calendars.ReadWrite';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const accountId = body?.account_id;
    if (!accountId) return Response.json({ error: 'account_id required' }, { status: 400 });

    const account = await base44.asServiceRole.entities.OutlookAccount.get(accountId);
    if (!account) return Response.json({ error: 'account not found' }, { status: 404 });
    if (account.status !== 'active' || !account.is_active) {
      return Response.json({ error: 'account inactive', needs_reauth: true }, { status: 400 });
    }

    const clientId = Deno.env.get('MS_OUTLOOK_CLIENT_ID');
    const clientSecret = Deno.env.get('MS_OUTLOOK_CLIENT_SECRET');
    const now = Date.now();
    const expiresAt = account.token_expires_at ? new Date(account.token_expires_at).getTime() : 0;

    if (account.access_token && (expiresAt - now > 120000)) {
      return Response.json({
        access_token: account.access_token,
        account_email: account.account_email,
        account_id: account.id,
        user_id: account.user_id,
      });
    }

    if (!account.refresh_token) {
      await base44.asServiceRole.entities.OutlookAccount.update(accountId, { is_active: false, last_sync_error: 'no refresh token' }).catch(() => {});
      return Response.json({ error: 'no refresh token', needs_reauth: true }, { status: 401 });
    }

    const tokenRes = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
        refresh_token: account.refresh_token,
        scope: SCOPE,
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      await base44.asServiceRole.entities.OutlookAccount.update(accountId, {
        is_active: false,
        last_sync_error: tokenData?.error_description || tokenData?.error || 'refresh failed',
      }).catch(() => {});
      return Response.json({
        error: 'refresh failed',
        details: tokenData?.error_description || tokenData?.error,
        needs_reauth: true,
      }, { status: 401 });
    }

    const newExpiresAt = new Date(now + (tokenData.expires_in || 3600) * 1000).toISOString();
    await base44.asServiceRole.entities.OutlookAccount.update(accountId, {
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token || account.refresh_token,
      token_expires_at: newExpiresAt,
      is_active: true,
      last_sync_error: '',
    });

    return Response.json({
      access_token: tokenData.access_token,
      account_email: account.account_email,
      account_id: account.id,
      user_id: account.user_id,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});