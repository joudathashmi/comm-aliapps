import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const CONNECTOR_ID = "6a54b8ef265a40fa67708ba7";

// إعادة محاولة عند خطأ 429 (كثرة الطلبات) مع تأخير تصاعدي
async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, options, { maxRetries = 3, isBinary = false } = {}) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(url, options);
    if (res.ok) return isBinary ? res.arrayBuffer() : res.text().then((t) => t ? JSON.parse(t) : null);
    // خطأ 429: انتظر وأعد المحاولة
    if (res.status === 429 && attempt < maxRetries) {
      const retryAfter = parseInt(res.headers.get('Retry-After') || '0', 10);
      const delay = retryAfter > 0 ? retryAfter * 1000 : Math.min(1000 * Math.pow(2, attempt), 8000);
      await sleep(delay);
      continue;
    }
    const errText = await res.text();
    throw new Error(`Graph API error ${res.status}: ${errText}`);
  }
}

async function graphRequest(accessToken, path, options = {}) {
  return fetchWithRetry(`https://graph.microsoft.com/v1.0${path}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
}

async function graphRequestBinary(accessToken, path) {
  return fetchWithRetry(`https://graph.microsoft.com/v1.0${path}`, {
    headers: { 'Authorization': `Bearer ${accessToken}` },
  }, { isBinary: true });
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

// معالجة مرفقات رسالة Teams: تنزيل المحتوى ورفعه لمخزن النظام
async function processMessageAttachments(base44, accessToken, chatId, msgId, msg) {
  const attachments = [];

  // المحتويات المضمنة (صور inline)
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
        const buf = await graphRequestBinary(accessToken, `/chats/${chatId}/messages/${msgId}/hostedContents/${hc.id}/$value`);
        const ct = hc.contentType || 'image/png';
        const ext = (ct.split('/')[1] || 'png').replace('jpeg', 'jpg');
        const fileName = `teams_image_${hc.id}.${ext}`;
        const file = new File([buf], fileName, { type: ct });
        const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({ file });
        attachments.push({ name: fileName, url: uploadRes?.file_url || '', type: ct, size: buf.byteLength || 0 });
      } catch {}
    }
  }

  // مرفقات الملفات
  if (msg.attachments && msg.attachments.length > 0) {
    for (const a of msg.attachments) {
      if (a.contentType === 'messageReference' || a.contentType === 'systemEventMessage') continue;
      const isReference = a.contentType === 'reference' || a.attachmentType === 'reference';
      let stored = false;
      if (a.id && !isReference) {
        try {
          const buf = await graphRequestBinary(accessToken, `/chats/${chatId}/messages/${msgId}/attachments/${a.id}/$value`);
          const ct = a.contentType || 'application/octet-stream';
          const ext = ((a.name || '').split('.').pop() || 'bin').toLowerCase();
          const fileName = a.name || `teams_file_${a.id}.${ext}`;
          const file = new File([buf], fileName, { type: ct });
          const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({ file });
          if (uploadRes?.file_url) {
            attachments.push({ name: fileName, url: uploadRes.file_url, type: ct, size: buf.byteLength || a.size || 0 });
            stored = true;
          }
        } catch {}
      }
      if (!stored && a.contentUrl) {
        attachments.push({ name: a.name || 'مرفق', url: a.contentUrl, type: a.contentType || (isReference ? 'reference' : ''), size: a.size || 0 });
      }
    }
  }

  return attachments;
}

// معالجة الصور فقط: الصور المضمنة (hostedContents) + مرفقات الصور — باقي الملفات مرجعية
// حد أقصى للصور المعالجة لكل طلب لتقليل استدعاءات Graph API وتفادي خطأ 429
const MAX_IMAGES_PER_REQUEST = 8;
let imagesProcessedInRequest = 0;

async function processImagesOnly(base44, accessToken, messagesBasePath, msgId, msg) {
  const attachments = [];

  // المحتويات المضمنة (صور/صوت/فيديو) — من الاستجابة أو بجلب إضافي عند الإشارة لها
  let hostedContents = msg.hostedContents;
  if ((!hostedContents || hostedContents.length === 0) && /hostedContents/i.test(msg.body?.content || '')) {
    try {
      const hcData = await graphRequest(accessToken, `${messagesBasePath}/${msgId}/hostedContents?$select=id,contentType`);
      hostedContents = hcData?.value || [];
    } catch {}
  }
  if (hostedContents && hostedContents.length > 0) {
    for (const hc of hostedContents) {
      if (imagesProcessedInRequest >= MAX_IMAGES_PER_REQUEST) {
        attachments.push({ name: `teams_image_${hc.id}.png`, url: '', type: hc.contentType || 'image/png', size: 0, _needsDownload: true, _hostedContentId: hc.id });
        continue;
      }
      try {
        imagesProcessedInRequest++;
        const buf = await graphRequestBinary(accessToken, `${messagesBasePath}/${msgId}/hostedContents/${hc.id}/$value`);
        const ct = hc.contentType || 'image/png';
        const ext = (ct.split('/')[1] || 'png').replace('jpeg', 'jpg');
        const fileName = `teams_image_${hc.id}.${ext}`;
        const file = new File([buf], fileName, { type: ct });
        const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({ file });
        attachments.push({ name: fileName, url: uploadRes?.file_url || '', type: ct, size: buf.byteLength || 0 });
      } catch {}
    }
  }

  // مرفقات الملفات — الصور فقط تُنزَّل وتُرفع، باقي الملفات مرجعية
  if (msg.attachments && msg.attachments.length > 0) {
    for (const a of msg.attachments) {
      if (a.contentType === 'messageReference' || a.contentType === 'systemEventMessage') continue;
      const isReference = a.contentType === 'reference' || a.attachmentType === 'reference';
      const isImageType = (a.contentType || '').startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(a.name || '');
      if (isReference && a.contentUrl) {
        attachments.push({ name: a.name || 'مرفق', url: a.contentUrl, type: a.contentType || 'reference', size: a.size || 0 });
      } else if (a.id && isImageType) {
        // صورة قابلة للتنزيل — نُنزّلها ونرفعها لمخزن النظام (ضمن حد الصور)
        if (imagesProcessedInRequest >= MAX_IMAGES_PER_REQUEST) {
          attachments.push({ name: a.name || 'صورة', url: '', type: a.contentType || 'image/png', size: a.size || 0, _teamsAttachmentId: a.id, _needsDownload: true });
        } else {
          try {
            imagesProcessedInRequest++;
            const buf = await graphRequestBinary(accessToken, `${messagesBasePath}/${msgId}/attachments/${a.id}/$value`);
            const ct = a.contentType || 'image/png';
            const ext = ((a.name || '').split('.').pop() || 'png').toLowerCase();
            const fileName = a.name || `teams_image_${a.id}.${ext}`;
            const file = new File([buf], fileName, { type: ct });
            const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({ file });
            if (uploadRes?.file_url) {
              attachments.push({ name: fileName, url: uploadRes.file_url, type: ct, size: buf.byteLength || a.size || 0 });
            }
          } catch {}
        }
      } else if (a.id) {
        // مرفق غير صورة — مرجعي للتنزيل عند الطلب
        attachments.push({ name: a.name || 'مرفق', url: '', type: a.contentType || '', size: a.size || 0, _teamsAttachmentId: a.id, _needsDownload: true });
      }
    }
  }

  return attachments;
}

// جلب رسائل محادثة Teams عند الطلب — بدون تخزين في قاعدة البيانات
// يقبل: chat_id (مطلوب), page_token (رمز الصفحة التالية من الاستدعاء السابق، أو فارغ للصفحة الأولى)
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const chatId = body?.chat_id;
    if (!chatId) return Response.json({ error: 'chat_id مطلوب' }, { status: 400 });

    const pageToken = body?.page_token || null; // مسار Graph API بعد /v1.0، أو فارغ للصفحة الأولى
    const pageSize = Math.min(body?.page_size || 20, 30);
    const countOnly = body?.count_only === true;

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
    // احتياطي: محاولة بدون asServiceRole (بسياق المستخدم)
    if (!connection?.accessToken) {
      try {
        connection = await base44.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
      } catch {}
    }
    if (!connection?.accessToken) {
      return Response.json({ error: 'لم يتم ربط حساب Teams بعد', not_connected: true }, { status: 400 });
    }
    const accessToken = connection.accessToken;

    // جلب البريد الحقيقي ومعرف مستخدم Teams
    let accountEmail = connection.connectionConfig?.email || user.email;
    let myTeamsId = null;
    try {
      const meData = await graphRequest(accessToken, '/me?$select=id,mail,userPrincipalName');
      myTeamsId = meData?.id;
      const realEmail = meData?.mail || meData?.userPrincipalName;
      if (realEmail && realEmail.includes('@')) accountEmail = realEmail;
    } catch {}

    // كشف القنوات: chatId يبدأ بـ "ch_" ويحتوي على teamId_channelId
    const isChannel = chatId.startsWith('ch_');
    let messagesBasePath;
    if (isChannel) {
      const parts = chatId.substring(3).split('_');
      const teamId = parts[0];
      const channelId = parts.slice(1).join('_');
      messagesBasePath = `/teams/${teamId}/channels/${channelId}/messages`;
    } else {
      messagesBasePath = `/chats/${chatId}/messages`;
    }

    // وضع count_only: إرجاع إجمالي الرسائل فقط (دون جلب المحتوى)
    if (countOnly) {
      try {
        const countData = await graphRequest(accessToken, `${messagesBasePath}?$count=true&$select=id&$top=1`, {
          headers: { 'ConsistencyLevel': 'eventual' }
        });
        const total = countData?.['@odata.count'] ?? countData?.value?.length ?? 0;
        return Response.json({ total, account_email: accountEmail });
      } catch {
        return Response.json({ total: null, account_email: accountEmail });
      }
    }

    // بناء مسار الطلب — الصفحة الأولى أو التالية عبر page_token
    let requestPath = pageToken || `${messagesBasePath}?$top=${pageSize}`;

    // جلب رسائل هذه الصفحة (الأحدث أولاً افتراضياً في Graph API)
    const data = await graphRequest(accessToken, requestPath);
    const rawMessages = (data?.value || []).filter((m) => !m.messageType || m.messageType === 'message');

    // معالجة كل رسالة: استخراج المحتوى، المرسل
    // ملاحظة: المرفقات تُعالَج لاحقاً عند الطلب لتجنّب المهلة الزمنية
    const messages = [];
    for (const msg of rawMessages) {
      const fromUser = msg.from?.user || {};
      const isOutgoing = myTeamsId && fromUser.id === myTeamsId;
      const senderName = fromUser.displayName || '';
      const senderEmail = isOutgoing ? accountEmail : (fromUser.email || fromUser.displayName || 'مستخدم');
      const senderExternalId = fromUser.id || '';

      const bodyContent = msg.body?.content || '';
      const contentType = msg.body?.contentType || 'text';

      // معالجة الصور المضمنة (hostedContents) + مرفقات الصور فقط — باقي الملفات مرجعية
      const attachments = await processImagesOnly(base44, accessToken, messagesBasePath, msg.id, msg);

      messages.push({
        id: msg.id,
        content: bodyContent,
        contentType,
        contentPreview: stripHtml(bodyContent).substring(0, 200),
        createdDateTime: msg.createdDateTime,
        senderName,
        senderEmail,
        senderExternalId,
        isOutgoing,
        attachments,
      });
    }

    // استخراج رمز الصفحة التالية من @odata.nextLink
    const nextLink = data?.['@odata.nextLink'];
    const idx = nextLink ? nextLink.indexOf('/v1.0') : -1;
    const nextPageToken = idx >= 0 ? nextLink.substring(idx + 5) : null;

    return Response.json({
      messages,
      has_more: !!nextPageToken,
      next_page_token: nextPageToken,
      account_email: accountEmail,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});