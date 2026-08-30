import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const CONNECTOR_ID = "6a54b8ef265a40fa67708ba7";

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

function stripHtml(html) {
  if (!html) return '';
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

// هل الرابط مخزّن في النظام (base44) أم رابط خارجي (SharePoint)؟
function isBase44Url(url) {
  return /base44/i.test(url || '');
}

function hasExternalAttachments(attachments) {
  if (!Array.isArray(attachments) || attachments.length === 0) return false;
  return attachments.some((a) => a.url && !isBase44Url(a.url));
}

// معالجة مرفقات رسالة Teams: تنزيل المحتوى ورفعه لمخزن النظام ليصبح قابلاً للعرض
async function processMessageAttachments(base44, accessToken, chatId, msgId, msg) {
  const attachments = [];

  // المحتويات المضمنة (صور inline)
  // قائمة الرسائل لا تعيد hostedContents، لذا نطلبها صراحةً عند وجود صور مضمنة
  let hostedContents = msg.hostedContents;
  if (!hostedContents && /hostedContents/i.test(msg.body?.content || '')) {
    try {
      const hcData = await graphRequest(accessToken, `/chats/${chatId}/messages/${msgId}/hostedContents?$select=id,contentType`);
      hostedContents = hcData?.value || [];
    } catch {}
  }
  if (hostedContents && hostedContents.length > 0) {
    for (const hc of hostedContents) {
      try {
        const buf = await graphRequestBinary(
          accessToken,
          `/chats/${chatId}/messages/${msgId}/hostedContents/${hc.id}/$value`
        );
        const ct = hc.contentType || 'image/png';
        const ext = (ct.split('/')[1] || 'png').replace('jpeg', 'jpg');
        const fileName = `teams_image_${hc.id}.${ext}`;
        const file = new File([buf], fileName, { type: ct });
        const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({ file });
        attachments.push({
          name: fileName,
          url: uploadRes?.file_url || '',
          type: ct,
          size: buf.byteLength || 0,
        });
      } catch {}
    }
  }

  // مرفقات الملفات — تنزيل المحتوى ورفعه لمخزن النظام
  // ملاحظة: مرفقات Teams المرجعية (reference) تربط لملفات في SharePoint لا يمكن تنزيلها
  // عبر صلاحيات موصل Teams، لذا تُحفظ برابطها الأصلي وتُفتح في نافذة خارجية.
  if (msg.attachments && msg.attachments.length > 0) {
    for (const a of msg.attachments) {
      if (a.contentType === 'messageReference' || a.contentType === 'systemEventMessage') continue;
      const isReference = a.contentType === 'reference' || a.attachmentType === 'reference';
      let stored = false;
      if (a.id && !isReference) {
        try {
          const buf = await graphRequestBinary(
            accessToken,
            `/chats/${chatId}/messages/${msgId}/attachments/${a.id}/$value`
          );
          const ct = a.contentType || 'application/octet-stream';
          const ext = ((a.name || '').split('.').pop() || 'bin').toLowerCase();
          const fileName = a.name || `teams_file_${a.id}.${ext}`;
          const file = new File([buf], fileName, { type: ct });
          const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({ file });
          if (uploadRes?.file_url) {
            attachments.push({
              name: fileName,
              url: uploadRes.file_url,
              type: ct,
              size: buf.byteLength || a.size || 0,
            });
            stored = true;
          }
        } catch {}
      }
      if (!stored && a.contentUrl) {
        attachments.push({
          name: a.name || 'مرفق',
          url: a.contentUrl,
          type: a.contentType || (isReference ? 'reference' : ''),
          size: a.size || 0,
        });
      }
    }
  }

  return attachments;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const maxChats = body?.max_chats || 30;
    const maxMessagesPerChat = body?.max_messages ?? 10;

    // التحقق من ربط المستخدم الشخصي — تماماً مثل Outlook (OutlookAccount)
    const teamsAccs = await base44.asServiceRole.entities.TeamsAccount.filter({ user_id: user.id, is_active: true });
    if (!teamsAccs || teamsAccs.length === 0) {
      return Response.json({ error: 'لم يتم ربط حساب Teams بعد', not_connected: true }, { status: 400 });
    }

    // جلب توكن Teams — مع إعادة محاولة للحالات العابرة
    let connection;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        connection = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
        if (connection?.accessToken) break;
      } catch {
        if (attempt < 2) await sleep(1000 * (attempt + 1));
      }
    }
    if (!connection?.accessToken) {
      return Response.json({ error: 'لم يتم ربط حساب Teams بعد', not_connected: true }, { status: 400 });
    }
    const accessToken = connection.accessToken;

    // جلب البريد الحقيقي ومعرف المستخدم لحساب Teams المرتبط من Microsoft Graph
    // (بدل الاعتماد على بريد المستخدم المسجّل في النظام والذي قد يختلف عن حساب Teams)
    let accountEmail = connection.connectionConfig?.email || user.email;
    let myTeamsId = null;
    try {
      const meData = await graphRequest(accessToken, '/me?$select=id,mail,userPrincipalName');
      myTeamsId = meData?.id;
      const realEmail = meData?.mail || meData?.userPrincipalName;
      if (realEmail && realEmail.includes('@')) {
        accountEmail = realEmail;
      }
    } catch {}

    // جلب قائمة المحادثات — أو محادثة واحدة عند طلب تحميل عميق (chat_id)
    const chatNameMap = {};
    let chats = [];
    if (body?.chat_id) {
      const singleChatId = body.chat_id;
      try {
        const chatObj = await graphRequest(accessToken, `/me/chats/${singleChatId}?$select=id,topic,chatType`);
        let chatName = chatObj?.topic || '';
        if (!chatName) {
          const membersData = await graphRequest(accessToken, `/chats/${singleChatId}/members?$select=displayName,email`);
          const memberNames = (membersData?.value || [])
            .filter((m) => m.displayName && (m.email || '').toLowerCase() !== accountEmail.toLowerCase())
            .map((m) => m.displayName);
          chatName = memberNames.join(', ') || 'محادثة';
        }
        chatNameMap[singleChatId] = chatName;
      } catch {}
      chats = [{ id: singleChatId }];
    } else {
      const chatsData = await graphRequest(
        accessToken,
        `/me/chats?$top=${maxChats}&$select=id,topic,chatType,createdDateTime,lastUpdatedDateTime`
      );
      chats = chatsData?.value || [];
    }

    if (chats.length === 0) {
      return Response.json({ synced: 0, updated: 0, total_fetched: 0, message: 'لا توجد محادثات Teams' });
    }

    // إجمالي عدد رسائل المحادثة المطلوبة من Teams (للعرض "X من أصل Y")
    let totalInChat = null;
    let totalIsComplete = false;

    let syncedCount = 0;
    let updatedCount = 0;
    let totalFetched = 0;

    // جلب عناصر الوارد الحالية من Teams — نبحث بالبريد الحقيقي وببريد المستخدم المسجّل
    // (لحالة وجود عناصر قديمة وُسّمت بالبريد الخاطئ قبل الإصلاح)
    const existingEmails = [accountEmail, user.email]
      .filter((e, i, arr) => e && arr.indexOf(e) === i);
    const existingItemsRaw = [];
    for (const em of existingEmails) {
      try {
        const batch = await base44.asServiceRole.entities.Inbox.filter({
          source: 'teams',
          external_account_email: em,
        });
        if (batch) existingItemsRaw.push(...batch);
      } catch {}
    }
    // إزالة التكرار بالمعرف
    const existingItems = [];
    const seenIds = new Set();
    for (const it of existingItemsRaw) {
      if (it.id && !seenIds.has(it.id)) { seenIds.add(it.id); existingItems.push(it); }
    }
    const existingByExtId = new Map(
      existingItems
        .filter((it) => it.external_message_id)
        .map((it) => [it.external_message_id, it])
    );

    // عدد الرسائل المتزامنة بالفعل لهذه المحادثة (إن طُلبت محادثة واحدة)
    const alreadySynced = body?.chat_id
      ? existingItems.filter((it) => it.folder_id === body.chat_id).length
      : null;

    // وضع العدّ فقط: الحصول على إجمالي رسائل المحادثة
    if (body?.count_only && body?.chat_id) {
      // محاولة سريعة عبر $count من Graph API (OData) — أسرع بكثير من التصفح الصفحي
      let cnt = null;
      try {
        const countData = await graphRequest(
          accessToken,
          `/chats/${body.chat_id}/messages?$count=true&$top=1&$select=id`
        );
        cnt = countData?.['@odata.count'] ?? null;
      } catch {}
      // كاحتياط: عدّ عبر التصفّح الصفحي إن فشل $count
      if (cnt == null) {
        const seenIds = new Set();
        let nextPath = `/chats/${body.chat_id}/messages?$top=50&$select=id,messageType`;
        let guard = 0;
        while (nextPath && guard < 500) {
          guard++;
          let data;
          try { data = await graphRequest(accessToken, nextPath); } catch { break; }
          for (const m of (data?.value || [])) {
            if (m.messageType && m.messageType !== 'message') continue;
            if (m.id && !seenIds.has(m.id)) { seenIds.add(m.id); cnt = (cnt || 0) + 1; }
          }
          const nextLink = data?.['@odata.nextLink'];
          const idx = nextLink ? nextLink.indexOf('/v1.0') : -1;
          nextPath = idx >= 0 ? nextLink.substring(idx + 5) : null;
        }
      }
      totalInChat = cnt;
      const remaining = Math.max(0, totalInChat - (alreadySynced || 0));
      return Response.json({
        synced: 0,
        updated: 0,
        total_fetched: 0,
        account_email: accountEmail,
        total_in_chat: totalInChat,
        already_synced: alreadySynced,
        remaining,
        total_is_complete: true,
        message: `إجمالي ${totalInChat} رسالة في المحادثة`,
      });
    }

    for (const chat of chats) {
      const chatId = chat.id;

      // بناء اسم المحادثة للعرض
      let chatName = chat.topic || chatNameMap[chatId] || '';
      if (!chatName) {
        try {
          const membersData = await graphRequest(
            accessToken,
            `/chats/${chatId}/members?$select=displayName,email`
          );
          const memberNames = (membersData?.value || [])
            .filter((m) => m.displayName && (m.email || '').toLowerCase() !== accountEmail.toLowerCase())
            .map((m) => m.displayName);
          chatName = memberNames.join(', ') || 'محادثة';
        } catch {
          chatName = 'محادثة Teams';
        }
      }

      if (maxMessagesPerChat > 0) {
      // جلب رسائل هذه المحادثة — مع دعم التحميل العميق/الكامل (ترقيم صفحاتي)
      // في الوضع المحدّد (غير الكامل) نتصفّح الصفحات حتى نجمع maxMessagesPerChat رسالة "جديدة" غير متزامنة
      const perPage = Math.min(maxMessagesPerChat, 50);
      let messages = [];
      let nextPath = `/chats/${chatId}/messages?$top=${perPage}`;
      let guard = 0;
      let fetchFailed = false;
      let newCollected = 0;
      while (nextPath && guard < 200) {
        guard++;
        let data;
        try {
          data = await graphRequest(accessToken, nextPath);
        } catch {
          fetchFailed = true;
          break;
        }
        const page = data?.value || [];
        messages.push(...page);
        for (const msg of page) {
          if (msg.messageType && msg.messageType !== 'message') continue;
          if (msg.id && !existingByExtId.has(msg.id)) newCollected++;
        }
        const nextLink = data?.['@odata.nextLink'];
        const idx = nextLink ? nextLink.indexOf('/v1.0') : -1;
        nextPath = idx >= 0 ? nextLink.substring(idx + 5) : null;
        // في الوضع الكامل نتصفّح كل الصفحات؛ في الوضع المحدّد نتوقف عند بلوغ العدد المطلوب من الجديد
        if (!body?.load_all && newCollected >= maxMessagesPerChat) break;
      }
      if (fetchFailed && messages.length === 0) continue; // تخطي المحادثات التي لا يمكن قراءتها
      totalFetched += messages.length;
      if (body?.chat_id && body?.load_all) {
        const seenIds = new Set();
        for (const m of messages) {
          if (m.messageType && m.messageType !== 'message') continue;
          if (m.id && !seenIds.has(m.id)) seenIds.add(m.id);
        }
        totalInChat = seenIds.size;
        totalIsComplete = true;
      }

      for (const msg of messages) {
        // تخطي رسائل النظام
        if (msg.messageType && msg.messageType !== 'message') continue;
        // في الوضع المحدّد: توقف عند بلوغ العدد المطلوب من الرسائل الجديدة
        if (!body?.load_all && syncedCount >= maxMessagesPerChat) break;

        const msgId = msg.id;
        if (!msgId) continue;

        const fromUser = msg.from?.user || {};
        const fromUserId = fromUser.id;
        const isOutgoing = myTeamsId && fromUserId === myTeamsId;
        const senderName = fromUser.displayName || '';
        const senderEmail = isOutgoing ? accountEmail : (fromUser.email || fromUser.displayName || 'مستخدم');

        // تحديث الرسائل الموجودة: إصلاح البريد/المُعرّف/حساب المستلم وإعادة تنزيل المرفقات الخارجية
        const existingItem = existingByExtId.get(msgId);
        if (existingItem) {
          const needsEmailFix = !existingItem.sender_email || existingItem.sender_email.indexOf('@') === -1;
          const needsId = !existingItem.sender_external_id && fromUserId;
          const needsAccountFix = existingItem.external_account_email &&
            existingItem.external_account_email.toLowerCase() !== accountEmail.toLowerCase();
          const hasInlineImages = (atts) =>
            Array.isArray(atts) && atts.some((a) => (a.type || '').startsWith('image/'));
          const bodyHasInlineImages = /hostedContents/i.test(msg.body?.content || '');
          const needsAttachmentsFix = hasExternalAttachments(existingItem.attachments) ||
            (bodyHasInlineImages && !hasInlineImages(existingItem.attachments));
          if (needsEmailFix || needsId || needsAccountFix || needsAttachmentsFix) {
            try {
              const updatePayload = {
                ...(needsEmailFix ? { sender_email: senderEmail } : {}),
                sender_name: senderName || existingItem.sender_name,
                ...(needsId ? { sender_external_id: fromUserId } : {}),
                ...(needsAccountFix ? { external_account_email: accountEmail } : {}),
              };
              if (needsAttachmentsFix) {
                const refreshed = await processMessageAttachments(base44, accessToken, chatId, msgId, msg);
                if (refreshed.length > 0) updatePayload.attachments = refreshed;
              }
              await base44.asServiceRole.entities.Inbox.update(existingItem.id, updatePayload);
              updatedCount++;
            } catch {}
          }
          continue;
        }

        const bodyContent = msg.body?.content || '';
        const contentType = msg.body?.contentType || 'text';

        // معالجة المرفقات والمحتويات المضمنة (تنزيل ورفع لمخزن النظام)
        const attachments = await processMessageAttachments(base44, accessToken, chatId, msgId, msg);

        // بناء العنوان من اسم المحادثة + بداية المحتوى
        const plainContent = stripHtml(bodyContent);
        const preview = plainContent.substring(0, 50) || 'رسالة';
        const subject = `${chatName}: ${preview}`;

        // حد أقصى لحجم المحتوى المخزّن لتجنّب رفض الإدراج بسبب حقول ضخمة (مثل صور base64 مضمّنة)
        const MAX_CONTENT_LEN = 100000;
        const rawContentStored = contentType === 'html' ? bodyContent : plainContent;
        const inboxRecord = {
          source: 'teams',
          external_message_id: msgId,
          external_account_email: accountEmail,
          folder_id: chatId,
          folder_name: chatName,
          sender_name: senderName,
          sender_email: senderEmail,
          sender_external_id: fromUserId,
          subject: subject,
          content: rawContentStored.length > MAX_CONTENT_LEN
            ? rawContentStored.substring(0, MAX_CONTENT_LEN)
            : rawContentStored,
          received_date: msg.createdDateTime || new Date().toISOString(),
          status: 'new',
          is_starred: false,
          attachments,
        };

        try {
          await base44.asServiceRole.entities.Inbox.create(inboxRecord);
          syncedCount++;
          existingByExtId.set(msgId, true);
        } catch (createErr) {
          // إعادة محاولة بمحتوى مُقتطع في حال كان السبب حجم الحقل
          try {
            await base44.asServiceRole.entities.Inbox.create({ ...inboxRecord, content: (inboxRecord.content || '').substring(0, 20000), attachments: [] });
            syncedCount++;
            existingByExtId.set(msgId, true);
          } catch (retryErr) {
            console.log('Inbox.create failed for msg', msgId, ':', retryErr?.message || retryErr);
          }
        }
      }
      } // نهاية maxMessagesPerChat > 0
    }

    const remaining = (totalInChat != null && alreadySynced != null)
      ? Math.max(0, totalInChat - alreadySynced - syncedCount)
      : null;

    return Response.json({
      synced: syncedCount,
      updated: updatedCount,
      total_fetched: totalFetched,
      account_email: accountEmail,
      total_in_chat: totalInChat,
      already_synced: alreadySynced,
      remaining,
      total_is_complete: totalIsComplete,
      message: syncedCount > 0
        ? `تمت مزامنة ${syncedCount} رسالة Teams جديدة`
        : 'لا توجد رسائل Teams جديدة',
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});