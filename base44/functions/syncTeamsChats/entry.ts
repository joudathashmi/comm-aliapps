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

async function graphRequestWithRetry(accessToken, path, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await graphRequest(accessToken, path);
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, (attempt + 1) * 800));
    }
  }
}

async function runWithConcurrency(tasks, limit) {
  const results = [];
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, async () => {
    while (index < tasks.length) {
      const i = index++;
      results[i] = await tasks[i]();
    }
  });
  await Promise.all(workers);
  return results;
}

// مزامنة قائمة محادثات Teams وتخزينها في كيان TeamsChat
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // التحقق من الصلاحيات — الأدمن أو المستخدم العادي
    const isAdmin = user.role === 'admin';
    if (!isAdmin) {
      const isAuth = await base44.auth.isAuthenticated();
      if (!isAuth) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const maxChats = body?.max_chats || 50;

    // التحقق من ربط المستخدم الشخصي — تماماً مثل Outlook (OutlookAccount)
    // يمنع استخدام اتصال المشرف المشترك (BYO_SHARED) للمستخدمين غير المرتبطين شخصياً
    if (body?.skip_account_check !== true) {
      const teamsAccs = await base44.asServiceRole.entities.TeamsAccount.filter({ user_id: user.id, is_active: true });
      if (!teamsAccs || teamsAccs.length === 0) {
        return Response.json({ error: 'لم يتم ربط حساب Teams بعد', not_connected: true, synced: 0, updated: 0 }, { status: 200 });
      }
    }

    // جلب توكن Teams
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
      // نرجع 200 بدلاً من 400 لتفادي عرض overlay الأخطاء العام — الـ frontend يعالج not_connected بهدوء
      return Response.json({ error: 'لم يتم ربط حساب Teams بعد', not_connected: true, synced: 0, updated: 0 }, { status: 200 });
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

    // تحديد مالك صندوق البريد هذا من OutlookAccount (المستخدم الذي ربط الحساب)
    // بدلاً من المستخدم الذي يستدعي المزامنة، لأن الموصل مشترك (BYO_SHARED)
    let ownerId = user.id;
    try {
      const ownerAccounts = await base44.asServiceRole.entities.OutlookAccount.filter({ account_email: accountEmail });
      if (ownerAccounts && ownerAccounts.length > 0 && ownerAccounts[0].user_id) {
        ownerId = ownerAccounts[0].user_id;
      }
    } catch {}

    // جلب قائمة المحادثات مع الترحيل
    const pageSize = Math.min(maxChats, 50);
    let chatsUrl = `/me/chats?$top=${pageSize}&$select=id,topic,chatType,createdDateTime,lastUpdatedDateTime`;
    const allChats = [];
    let pages = 0;
    const maxPages = Math.ceil(maxChats / pageSize) + 1;

    while (chatsUrl && allChats.length < maxChats && pages < maxPages) {
      pages++;
      const pageData = await graphRequest(accessToken, chatsUrl);
      const pageChats = pageData?.value || [];
      allChats.push(...pageChats);
      if (pageData?.['@odata.nextLink']) {
        const nextLink = pageData['@odata.nextLink'];
        const graphIdx = nextLink.indexOf('/v1.0');
        chatsUrl = graphIdx >= 0 ? nextLink.substring(graphIdx + 5) : null;
      } else {
        chatsUrl = null;
      }
    }

    const chats = allChats.slice(0, maxChats);

    // جلب المحادثات المخزنة حالياً للمستخدم
    const existingChatsRaw = await base44.asServiceRole.entities.TeamsChat.filter({
      account_email: accountEmail,
    });
    const existingByChatId = new Map(
      (existingChatsRaw || []).map((c) => [c.chat_id, c])
    );

    // معالجة كل محادثة
    const now = new Date().toISOString();
    let syncedCount = 0;
    let updatedCount = 0;
    const seenChatIds = new Set();

    const tasks = chats.map((chat) => async () => {
      const chatId = chat.id;
      seenChatIds.add(chatId);
      const chatType = chat.chatType || 'group';

      // جلب آخر رسالة
      let lastMessage = null;
      try {
        const msgData = await graphRequestWithRetry(
          accessToken,
          `/chats/${chatId}/messages?$top=1&$select=id,body,from,createdDateTime,messageType`
        );
        const msg = msgData?.value?.[0];
        if (msg && (!msg.messageType || msg.messageType === 'message')) {
          const fromUser = msg.from?.user || {};
          const isOutgoing = myTeamsId && fromUser.id === myTeamsId;
          lastMessage = {
            preview: stripHtml(msg.body?.content || '').substring(0, 200),
            date: msg.createdDateTime,
            senderName: fromUser.displayName || '',
            senderEmail: isOutgoing ? accountEmail : (fromUser.email || fromUser.displayName || ''),
            senderExternalId: fromUser.id || '',
          };
        }
      } catch {}

      // جلب اسم المحادثة ومعرّف الطرف الآخر
      let chatName = chat.topic || '';
      let memberCount = 0;
      let partnerExternalId = '';
      if (chatType !== 'channel') {
        try {
          const membersData = await graphRequestWithRetry(accessToken, `/chats/${chatId}/members`);
          const allMembers = (membersData?.value || []).filter((m) => m.displayName);
          memberCount = allMembers.length;
          const otherMembers = allMembers.filter((m) => {
            if (myTeamsId && m.userId === myTeamsId) return false;
            if ((m.email || '').toLowerCase() === accountEmail.toLowerCase()) return false;
            return true;
          });
          if (otherMembers.length > 0) {
            partnerExternalId = otherMembers[0].userId || '';
          }
          if (!chatName) {
            const otherNames = otherMembers.map((m) => m.displayName);
            if (otherNames.length === 1) chatName = otherNames[0];
            else if (otherNames.length > 1) chatName = `${otherNames[0]}، +${otherNames.length - 1}`;
            else chatName = chatType === 'oneOnOne' ? 'محادثة' : 'محادثة جماعية';
          }
        } catch {
          if (!chatName) chatName = chatType === 'oneOnOne' ? 'محادثة' : 'محادثة جماعية';
        }
      }

      const chatData = {
        user_id: ownerId,
        chat_id: chatId,
        chat_type: chatType,
        chat_name: chatName,
        member_count: memberCount,
        partner_external_id: partnerExternalId,
        last_message_preview: lastMessage?.preview || '',
        last_message_date: lastMessage?.date || chat.lastUpdatedDateTime || chat.createdDateTime,
        last_message_sender_name: lastMessage?.senderName || '',
        last_message_sender_email: lastMessage?.senderEmail || '',
        account_email: accountEmail,
        last_updated_time: chat.lastUpdatedDateTime || chat.createdDateTime,
        last_synced_at: now,
      };

      const existing = existingByChatId.get(chatId);
      if (existing) {
        // تحديث فقط إذا تغيّر شيء (آخر رسالة أو الاسم)
        const changed =
          existing.last_message_preview !== chatData.last_message_preview ||
          existing.last_message_date !== chatData.last_message_date ||
          existing.chat_name !== chatData.chat_name ||
          existing.member_count !== chatData.member_count;
        if (changed) {
          await base44.asServiceRole.entities.TeamsChat.update(existing.id, {
            chat_name: chatData.chat_name,
            chat_type: chatData.chat_type,
            member_count: chatData.member_count,
            partner_external_id: chatData.partner_external_id,
            last_message_preview: chatData.last_message_preview,
            last_message_date: chatData.last_message_date,
            last_message_sender_name: chatData.last_message_sender_name,
            last_message_sender_email: chatData.last_message_sender_email,
            last_updated_time: chatData.last_updated_time,
            last_synced_at: now,
          });
          updatedCount++;
        }
      } else {
        await base44.asServiceRole.entities.TeamsChat.create({
          ...chatData,
          status: 'new',
          is_starred: false,
        });
        syncedCount++;
      }
    });

    await runWithConcurrency(tasks, 4);

    // جلب القنوات
    let channels = [];
    try {
      const teamsData = await graphRequestWithRetry(accessToken, '/me/joinedTeams?$select=id,displayName&$top=5');
      const teams = teamsData?.value || [];
      const channelTasks = [];
      for (const team of teams.slice(0, 5)) {
        channelTasks.push(async () => {
          try {
            const chData = await graphRequestWithRetry(accessToken, `/teams/${team.id}/channels?$select=id,displayName,membershipType&$top=5`);
            return (chData?.value || []).filter((c) => c.displayName).slice(0, 5).map((c) => ({
              chatId: `ch_${team.id}_${c.id}`,
              channelId: c.id,
              teamId: team.id,
              chatName: `${team.displayName} / ${c.displayName}`,
              chatType: 'channel',
            }));
          } catch { return []; }
        });
      }
      const channelResults = await runWithConcurrency(channelTasks, 3);
      channels = channelResults.flat();
    } catch {}

    // مزامنة القنوات
    for (const ch of channels) {
      seenChatIds.add(ch.chatId);
      const existing = existingByChatId.get(ch.chatId);
      const channelData = {
        user_id: ownerId,
        chat_id: ch.chatId,
        chat_type: 'channel',
        chat_name: ch.chatName,
        member_count: 0,
        partner_external_id: '',
        team_id: ch.teamId,
        channel_id: ch.channelId,
        account_email: accountEmail,
        last_synced_at: now,
      };
      if (existing) {
        if (existing.chat_name !== ch.chatName) {
          await base44.asServiceRole.entities.TeamsChat.update(existing.id, { chat_name: ch.chatName, last_synced_at: now });
          updatedCount++;
        }
      } else {
        await base44.asServiceRole.entities.TeamsChat.create({ ...channelData, status: 'new', is_starred: false });
        syncedCount++;
      }
    }

    return Response.json({
      synced: syncedCount,
      updated: updatedCount,
      total_chats: seenChatIds.size,
      account_email: accountEmail,
      message: syncedCount > 0
        ? `تمت مزامنة ${syncedCount} محادثة جديدة`
        : updatedCount > 0
          ? `تم تحديث ${updatedCount} محادثة`
          : 'المحادثات محدّثة',
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});