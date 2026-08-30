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

function toOutlookTimeZone(iso) {
  if (!iso) return null;
  return new Date(iso).toISOString();
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const daysAhead = body?.days_ahead || 60;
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

    const now = new Date();
    const startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const endDate = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

    const eventsData = await graphRequest(
      accessToken,
      `/me/calendarView?startDateTime=${encodeURIComponent(startDate)}&endDateTime=${encodeURIComponent(endDate)}&$top=200&$select=id,subject,bodyPreview,start,end,isAllDay,location,organizer,attendees,webLink,categories&$orderby=start/dateTime`
    );

    const events = eventsData?.value || [];

    const existingEvents = await base44.asServiceRole.entities.OutlookEvent.filter({
      user_id: userIdForAttribution,
      account_email: accountEmail,
    });
    const existingById = new Map((existingEvents || []).map((e) => [e.outlook_event_id, e]));
    const remoteIds = new Set(events.map((e) => e.id));

    let createdCount = 0;
    let updatedCount = 0;
    const nowIso = new Date().toISOString();

    for (const ev of events) {
      const startIso = ev.start?.dateTime ? toOutlookTimeZone(ev.start.dateTime) : null;
      const endIso = ev.end?.dateTime ? toOutlookTimeZone(ev.end.dateTime) : null;
      if (!startIso || !endIso) continue;

      const attendees = (ev.attendees || []).map((a) => ({
        name: a.emailAddress?.name || '',
        email: a.emailAddress?.address || '',
        status: a.status?.response || 'none',
      }));

      const payload = {
        user_id: userIdForAttribution,
        account_email: accountEmail,
        outlook_event_id: ev.id,
        subject: ev.subject || '(بدون عنوان)',
        body_preview: ev.bodyPreview || '',
        start: startIso,
        end: endIso,
        is_all_day: !!ev.isAllDay,
        location: ev.location?.displayName || '',
        organizer_name: ev.organizer?.emailAddress?.name || '',
        organizer_email: ev.organizer?.emailAddress?.address || '',
        attendees,
        web_link: ev.webLink || '',
        categories: ev.categories || [],
        source: 'outlook',
        last_synced_at: nowIso,
      };

      if (existingById.has(ev.id)) {
        try {
          await base44.asServiceRole.entities.OutlookEvent.update(existingById.get(ev.id).id, payload);
          updatedCount++;
        } catch {}
      } else {
        try {
          payload.created_by_id = userIdForAttribution;
          await base44.asServiceRole.entities.OutlookEvent.create(payload);
          createdCount++;
        } catch {}
      }
    }

    let deletedCount = 0;
    for (const existing of existingEvents || []) {
      if (!remoteIds.has(existing.outlook_event_id) && existing.source === 'outlook') {
        try {
          await base44.asServiceRole.entities.OutlookEvent.delete(existing.id);
          deletedCount++;
        } catch {}
      }
    }

    if (accountId) {
      await base44.asServiceRole.entities.OutlookAccount.update(accountId, { last_sync_at: nowIso }).catch(() => {});
    }

    return Response.json({
      synced: createdCount + updatedCount,
      created: createdCount,
      updated: updatedCount,
      deleted: deletedCount,
      total_fetched: events.length,
      message: createdCount > 0 || updatedCount > 0
        ? `تمت مزامنة ${createdCount} اجتماع جديد وتحديث ${updatedCount} اجتماع`
        : 'التقويم محدّث',
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});