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

async function graphRequestBinary(accessToken, path) {
  const res = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
    headers: { 'Authorization': `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Graph API error ${res.status}: ${errText}`);
  }
  return await res.arrayBuffer();
}

function extractBodyContent(body) {
  if (!body) return '';
  return body.content || '';
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const maxMessages = body?.max || 20;
    const folder = body?.folder || 'inbox';
    const folderName = body?.folder_name || folder;
    const accountId = body?.account_id;

    let accessToken;
    let accountEmail;
    let userIdForAttribution;
    let user = null;

    if (accountId) {
      // مسار الحساب المُدارة ذاتياً (متعدد الحسابات)
      let tok;
      try {
        const tokRes = await base44.asServiceRole.functions.invoke('getOutlookAccessToken', { account_id: accountId });
        tok = tokRes?.data || tokRes;
      } catch (e) {
        tok = e?.response?.data || { error: e?.message || 'token failed' };
      }
      if (!tok?.access_token) {
        return Response.json({ error: tok?.error || 'فشل جلب توكن الحساب', needs_reauth: tok?.needs_reauth }, { status: 400 });
      }
      accessToken = tok.access_token;
      accountEmail = tok.account_email;
      userIdForAttribution = tok.user_id;
    } else {
      // محاولة استخدام الحساب الافتراضي من نظام الحسابات المتعددة أولاً
      try {
        user = await base44.auth.me();
      } catch {}
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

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
          return Response.json({ error: tok?.error || 'فشل جلب توكن الحساب', needs_reauth: tok?.needs_reauth }, { status: 400 });
        }
        accessToken = tok.access_token;
        accountEmail = tok.account_email;
        userIdForAttribution = tok.user_id;
      } else {
        // المسار القديم: موصل المنصة للحساب الواحد
        let connection;
        try {
          connection = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
        } catch {
          // 200 بدلاً من 400 لتفادي overlay الأخطاء العام
          return Response.json({ error: 'لم يتم ربط حساب Outlook بعد', not_connected: true, synced: 0 }, { status: 200 });
        }
        accessToken = connection.accessToken;
        accountEmail = connection.connectionConfig?.email || user.email;
        userIdForAttribution = user.id;
      }
    }

    const messagesData = await graphRequest(
      accessToken,
      `/me/mailFolders/${folder}/messages?$top=${maxMessages}&$orderby=receivedDateTime desc&$select=id,subject,from,toRecipients,receivedDateTime,body,hasAttachments,importance,isRead,flag`,
      { headers: { Prefer: 'outlook.body-content-type="html"' } }
    );

    const messages = messagesData?.value || [];
    if (messages.length === 0) {
      if (accountId) {
        await base44.asServiceRole.entities.OutlookAccount.update(accountId, { last_sync_at: new Date().toISOString() }).catch(() => {});
      }
      return Response.json({ synced: 0, message: 'لا توجد رسائل جديدة' });
    }

    const existingItems = await base44.asServiceRole.entities.Inbox.filter({
      external_account_email: accountEmail,
      folder_id: folder,
    });
    const existingByExtId = new Map(
      (existingItems || [])
        .filter((it) => it.external_message_id)
        .map((it) => [it.external_message_id, it])
    );

    let syncedCount = 0;
    let updatedCount = 0;

    for (const msg of messages) {
      if (msg.id && existingByExtId.has(msg.id)) {
        const existing = existingByExtId.get(msg.id);
        const outlookRead = !!msg.isRead;
        const ourRead = existing.status === 'read' || existing.status === 'converted';
        const outlookFlagged = msg.flag?.flagStatus === 'flagged';
        const ourFlagged = !!existing.is_starred;
        const updates = {};
        if (outlookRead !== ourRead && existing.status !== 'converted' && existing.status !== 'archived' && existing.status !== 'deleted') {
          updates.status = outlookRead ? 'read' : 'new';
        }
        if (outlookFlagged !== ourFlagged) {
          updates.is_starred = outlookFlagged;
        }
        const newContent = extractBodyContent(msg.body);
        if (newContent && newContent !== existing.content) {
          updates.content = newContent;
        }
        if (Object.keys(updates).length > 0) {
          try {
            await base44.asServiceRole.entities.Inbox.update(existing.id, updates);
            updatedCount++;
          } catch {}
        }
        continue;
      }

      const senderObj = msg.from?.emailAddress || {};
      const senderName = senderObj.name || '';
      const senderEmail = senderObj.address || '';

      let attachments = [];
      if (msg.hasAttachments) {
        try {
          const attData = await graphRequest(accessToken, `/me/messages/${msg.id}/attachments`);
          for (const a of (attData?.value || [])) {
            if (a.isInline) continue;
            try {
              const buf = await graphRequestBinary(accessToken, `/me/messages/${msg.id}/attachments/${a.id}/$value`);
              const file = new File([buf], a.name || 'مرفق', { type: a.contentType || 'application/octet-stream' });
              const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({ file });
              attachments.push({
                name: a.name || 'مرفق',
                url: uploadRes?.file_url || '',
                type: a.contentType || a.mimeType || '',
                size: a.size || 0,
              });
            } catch {}
          }
        } catch {}
      }

      const inboxRecord = {
        source: 'email',
        external_message_id: msg.id,
        external_account_email: accountEmail,
        folder_id: folder,
        folder_name: folderName,
        sender_name: senderName,
        sender_email: senderEmail,
        subject: msg.subject || '(بدون عنوان)',
        content: extractBodyContent(msg.body),
        received_date: msg.receivedDateTime || new Date().toISOString(),
        status: msg.isRead ? 'read' : 'new',
        is_starred: msg.flag?.flagStatus === 'flagged',
        attachments,
      };
      // إسناد الرسالة لصاحب الحساب دائماً (عزل البيانات) — في كل المسارات
      if (userIdForAttribution) {
        inboxRecord.user_id = userIdForAttribution;
        inboxRecord.created_by_id = userIdForAttribution;
      }

      try {
        await base44.asServiceRole.entities.Inbox.create(inboxRecord);
        syncedCount++;
      } catch {}
    }

    if (accountId) {
      await base44.asServiceRole.entities.OutlookAccount.update(accountId, { last_sync_at: new Date().toISOString() }).catch(() => {});
    }

    return Response.json({
      synced: syncedCount,
      updated: updatedCount,
      total_fetched: messages.length,
      message: syncedCount > 0
        ? `تمت مزامنة ${syncedCount} رسالة جديدة${updatedCount > 0 ? ` وتحديث حالة ${updatedCount} رسالة` : ''}`
        : (updatedCount > 0 ? `تم تحديث حالة ${updatedCount} رسالة` : 'لا توجد رسائل جديدة'),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});