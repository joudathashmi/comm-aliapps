import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const CONNECTOR_ID = "6a4b57a376b6421b03e07e57";

async function graphRequest(accessToken, path, options = {}) {
  const res = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Graph API error ${res.status}: ${errText}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function resolveToken(base44, user, accountId, accountEmail) {
  // 1. مسار الحساب المُحدد بمعرّفه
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

  // 2. حلّ الحساب من بريده الإلكتروني (احتياط عند عدم تمرير account_id)
  if (accountEmail) {
    try {
      const accs = await base44.asServiceRole.entities.OutlookAccount.filter({ user_id: user.id, status: 'active', is_active: true });
      const match = (accs || []).find((a) => (a.account_email || '').toLowerCase() === accountEmail.toLowerCase());
      if (match) {
        let tok;
        try {
          const tokRes = await base44.asServiceRole.functions.invoke('getOutlookAccessToken', { account_id: match.id });
          tok = tokRes?.data || tokRes;
        } catch (e) {
          tok = e?.response?.data || { error: e?.message || 'token failed' };
        }
        if (tok?.access_token) return { accessToken: tok.access_token, account_id: match.id };
      }
    } catch {}
  }

  // 3. الحساب الافتراضي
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

  // 4. موصل المنصة
  let connection;
  try {
    connection = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
    return { accessToken: connection.accessToken };
  } catch {
    return { error: 'لم يتم ربط حساب Outlook بعد', not_connected: true };
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { action, message_id, folder_id, account_id, account_email } = body;

    if (!action || !message_id) {
      return Response.json({ error: 'action و message_id مطلوبة' }, { status: 400 });
    }

    const tok = await resolveToken(base44, user, account_id, account_email);
    if (tok.error) return Response.json({ error: tok.error, not_connected: tok.not_connected, needs_reauth: tok.needs_reauth }, { status: 400 });
    const accessToken = tok.accessToken;

    if (action === 'flag' || action === 'unflag') {
      await graphRequest(accessToken, `/me/messages/${message_id}`, {
        method: 'PATCH',
        body: JSON.stringify({ flag: { flagStatus: action === 'flag' ? 'flagged' : 'notFlagged' } }),
      });
      return Response.json({ success: true, action });
    }

    if (action === 'markRead' || action === 'markUnread') {
      await graphRequest(accessToken, `/me/messages/${message_id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isRead: action === 'markRead' }),
      });
      return Response.json({ success: true, action });
    }

    if (action === 'move' || action === 'archive' || action === 'delete') {
      let targetFolder = folder_id;
      if (action === 'archive') targetFolder = 'archive';
      if (action === 'delete') targetFolder = 'deleteditems';
      if (!targetFolder) return Response.json({ error: 'folder_id مطلوبة' }, { status: 400 });
      await graphRequest(accessToken, `/me/messages/${message_id}/move`, {
        method: 'POST',
        body: JSON.stringify({ destinationId: targetFolder }),
      });
      return Response.json({ success: true, action, folder: targetFolder });
    }

    if (action === 'permanentDelete') {
      const res = await fetch(`https://graph.microsoft.com/v1.0/me/messages/${message_id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${accessToken}` },
      });
      if (!res.ok && res.status !== 204) {
        const errText = await res.text();
        return Response.json({ error: `Graph API error ${res.status}: ${errText}` }, { status: res.status });
      }
      return Response.json({ success: true, action });
    }

    return Response.json({ error: 'إجراء غير معروف' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});