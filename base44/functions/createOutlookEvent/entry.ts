import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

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

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { subject, start, end, is_all_day = false, location = '', body_text = '', attendees = [] } = body;
    if (!subject || !start || !end) {
      return Response.json({ error: 'subject و start و end مطلوبة' }, { status: 400 });
    }

    const accountId = body?.account_id;

    let accessToken;
    let accountEmail = user.email;
    let userIdForAttribution = user.id;

    if (accountId) {
      let tok;
      try {
        const tokRes = await base44.asServiceRole.functions.invoke('getOutlookAccessToken', { account_id: accountId });
        tok = tokRes?.data || tokRes;
      } catch (e) {
        tok = e?.response?.data || { error: e?.message || 'token failed' };
      }
      if (!tok?.access_token) {
        return Response.json({ error: tok?.error || 'فشل جلب التوكن', needs_reauth: tok?.needs_reauth }, { status: 400 });
      }
      accessToken = tok.access_token;
      accountEmail = tok.account_email;
      userIdForAttribution = tok.user_id;
    } else {
      let resolvedAccount = null;
      try {
        const accs = await base44.asServiceRole.entities.OutlookAccount.filter({ user_id: user.id, status: 'active', is_active: true });
        resolvedAccount = (accs || []).find((a) => a.is_default_send) || (accs || [])[0] || null;
      } catch {}

      if (resolvedAccount) {
        let tok;
        try {
          const tokRes = await base44.asServiceRole.functions.invoke('getOutlookAccessToken', { account_id: resolvedAccount.id });
          tok = tokRes?.data || tokRes;
        } catch (e) {
          tok = e?.response?.data || { error: e?.message || 'token failed' };
        }
        if (!tok?.access_token) {
          return Response.json({ error: tok?.error || 'فشل جلب التوكن', needs_reauth: tok?.needs_reauth }, { status: 400 });
        }
        accessToken = tok.access_token;
        accountEmail = tok.account_email;
        userIdForAttribution = tok.user_id;
      } else {
        let connection;
        try {
          connection = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
        } catch {
          return Response.json({ error: 'لم يتم ربط حساب Outlook بعد', not_connected: true }, { status: 400 });
        }
        accessToken = connection.accessToken;
        accountEmail = connection.connectionConfig?.email || user.email;
      }
    }

    const eventBody = {
      subject,
      body: body_text ? { contentType: 'Text', content: body_text } : undefined,
      start: { dateTime: start, timeZone: 'Arabian Standard Time' },
      end: { dateTime: end, timeZone: 'Arabian Standard Time' },
      isAllDay: !!is_all_day,
      location: location ? { displayName: location } : undefined,
      attendees: (attendees || []).filter((a) => a.email).map((a) => ({
        emailAddress: { address: a.email, name: a.name || a.email },
      })),
    };

    const created = await graphRequest(accessToken, '/me/events', {
      method: 'POST',
      body: JSON.stringify(eventBody),
      headers: { Prefer: 'outlook.timezone="Arabian Standard Time"' },
    });

    const startIso = created.start?.dateTime ? new Date(created.start.dateTime).toISOString() : start;
    const endIso = created.end?.dateTime ? new Date(created.end.dateTime).toISOString() : end;
    const storedAttendees = (created.attendees || []).map((a) => ({
      name: a.emailAddress?.name || '',
      email: a.emailAddress?.address || '',
      status: a.status?.response || 'none',
    }));

    let localId = null;
    try {
      const local = await base44.asServiceRole.entities.OutlookEvent.create({
        user_id: userIdForAttribution,
        account_email: accountEmail,
        outlook_event_id: created.id,
        subject: created.subject || subject,
        body_preview: created.bodyPreview || body_text || '',
        start: startIso,
        end: endIso,
        is_all_day: !!created.isAllDay,
        location: created.location?.displayName || location,
        organizer_name: created.organizer?.emailAddress?.name || user.full_name || '',
        organizer_email: created.organizer?.emailAddress?.address || accountEmail,
        attendees: storedAttendees,
        web_link: created.webLink || '',
        categories: created.categories || [],
        source: 'system',
        last_synced_at: new Date().toISOString(),
        created_by_id: userIdForAttribution,
      });
      localId = local.id;
    } catch {}

    return Response.json({ success: true, event_id: created.id, local_id: localId, web_link: created.webLink });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});