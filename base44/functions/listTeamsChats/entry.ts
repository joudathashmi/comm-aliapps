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

// إعادة المحاولة مع تأخير متزايد لتجنّب تقييد المعدل (429)
async function graphRequestWithRetry(accessToken, path, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await graphRequest(accessToken, path);
    } catch (err) {
      if (attempt === retries) throw err;
      const delay = (attempt + 1) * 800;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
}

// تشغيل المهام مع تقييد التزامن (تجنّب 429)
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

// جلب قائمة محادثات Teams مباشرة من Microsoft Graph — بدون تخزين أي رسائل
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const fetchAll = body?.fetch_all === true;
    // عند طلب "كل المحادثات" نرفع الحد إلى 50 (صفحة واحدة) لتجنّب المهلة الزمنية
    // كل محادثة تحتاج استدعاءين (رسائل + أعضاء) فالحد العملي الآمن هو 50
    const maxChats = fetchAll ? (body?.max_chats || 50) : (body?.max_chats || 30);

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

    // جلب البريد الحقيقي ومعرف مستخدم Teams
    let accountEmail = connection.connectionConfig?.email || user.email;
    let myTeamsId = null;
    try {
      const meData = await graphRequest(accessToken, '/me?$select=id,mail,userPrincipalName');
      myTeamsId = meData?.id;
      const realEmail = meData?.mail || meData?.userPrincipalName;
      if (realEmail && realEmail.includes('@')) accountEmail = realEmail;
    } catch {}

    // جلب قائمة المحادثات — مع الترحيل عبر @odata.nextLink لجلب "كل" المحادثات
    const pageSize = Math.min(maxChats, 50); // حد الصفحة في Graph هو 50
    let chatsUrl = `/me/chats?$top=${pageSize}&$select=id,topic,chatType,createdDateTime,lastUpdatedDateTime`;
    const allChats = [];
    let pages = 0;
    const maxPages = Math.ceil(maxChats / pageSize) + 1; // حد أمان

    while (chatsUrl && allChats.length < maxChats && pages < maxPages) {
      pages++;
      const pageData = await graphRequest(accessToken, chatsUrl);
      const pageChats = pageData?.value || [];
      allChats.push(...pageChats);
      // التحقق من وجود صفحة تالية
      if (pageData?.['@odata.nextLink']) {
        // استخراج المسار النسبي من الرابط الكامل
        const nextLink = pageData['@odata.nextLink'];
        const graphIdx = nextLink.indexOf('/v1.0');
        chatsUrl = graphIdx >= 0 ? nextLink.substring(graphIdx + 5) : null;
      } else {
        chatsUrl = null;
      }
    }

    // تطبيق الحد الأقصى بعد الترحيل
    const chats = allChats.slice(0, maxChats);
    const hasMore = allChats.length >= maxChats && chatsUrl !== null;

    if (chats.length === 0) {
      return Response.json({ chats: [], account_email: accountEmail, total: 0 });
    }

    // معالجة كل محادثة مع تقييد التزامن (4 في كل دفعة) لتجنّب 429
    const tasks = chats.map((chat) => async () => {
      const chatId = chat.id;
      const chatType = chat.chatType || 'group'; // oneOnOne | group | meeting

      // جلب آخر رسالة لمعاينة سريعة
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
            id: msg.id,
            preview: stripHtml(msg.body?.content || '').substring(0, 200),
            date: msg.createdDateTime,
            senderName: fromUser.displayName || '',
            senderEmail: isOutgoing ? accountEmail : (fromUser.email || fromUser.displayName || ''),
            senderExternalId: fromUser.id || '',
          };
        }
      } catch {}

      // جلب اسم المحادثة ومعرّف الطرف الآخر — يطابق ما يظهر في Teams
      // 1) الموضوع (للمحادثات الجماعية التي لها عنوان)
      // 2) الأعضاء بدون المستخدم الحالي
      // 3) احتياطي حسب نوع المحادثة
      let chatName = chat.topic || '';
      let memberCount = 0;
      let partnerExternalId = '';
      // دائماً جلب الأعضاء للمحادثات الفردية والجماعية (لا للقنوات) لاستخراج معرّف الطرف الآخر للصورة
      if (chatType !== 'channel') {
        try {
          const membersData = await graphRequestWithRetry(
            accessToken,
            `/chats/${chatId}/members`
          );
          const allMembers = (membersData?.value || []).filter((m) => m.displayName);
          memberCount = allMembers.length;
          const otherMembers = allMembers.filter((m) => {
            if (myTeamsId && m.userId === myTeamsId) return false;
            if ((m.email || '').toLowerCase() === accountEmail.toLowerCase()) return false;
            return true;
          });

          // معرّف الطرف الآخر (للصورة الثابتة) — أول عضو غير المستخدم الحالي
          if (otherMembers.length > 0) {
            partnerExternalId = otherMembers[0].userId || '';
          }

          if (!chatName) {
            const otherNames = otherMembers.map((m) => m.displayName);
            if (otherNames.length === 1) {
              // محادثة فردية: اسم الطرف الآخر فقط
              chatName = otherNames[0];
            } else if (otherNames.length > 1) {
              // محادثة جماعية: الاسم الأول + عدد الباقين
              chatName = `${otherNames[0]}، +${otherNames.length - 1}`;
            } else {
              chatName = chatType === 'oneOnOne' ? 'محادثة' : 'محادثة جماعية';
            }
          }
        } catch {
          // احتياطي عند فشل جلب الأعضاء
          if (!chatName) {
            if (chatType === 'oneOnOne' && lastMessage?.senderName) {
              chatName = lastMessage.senderName;
            } else {
              chatName = chatType === 'oneOnOne' ? 'محادثة' : 'محادثة جماعية';
            }
          }
        }
      }

      return {
        chatId,
        chatName,
        chatType,
        memberCount,
        partnerExternalId,
        lastMessage,
        lastUpdatedDateTime: chat.lastUpdatedDateTime || chat.createdDateTime,
      };
    });

    const results = await runWithConcurrency(tasks, 4);

    // جلب القنوات من الفرق المُنضم إليها (حد محافظ لتجنّب 429)
    let channels = [];
    try {
      const teamsData = await graphRequestWithRetry(accessToken, '/me/joinedTeams?$select=id,displayName&$top=5');
      const teams = teamsData?.value || [];
      const channelTasks = [];
      for (const team of teams.slice(0, 5)) {
        channelTasks.push(async () => {
          try {
            const chData = await graphRequestWithRetry(accessToken, `/teams/${team.id}/channels?$select=id,displayName,membershipType&$top=5`);
            const teamChannels = (chData?.value || []).filter((c) => c.displayName);
            return teamChannels.slice(0, 5).map((c) => ({
              chatId: `ch_${team.id}_${c.id}`,
              channelId: c.id,
              teamId: team.id,
              chatName: `${team.displayName} / ${c.displayName}`,
              chatType: 'channel',
              memberCount: 0,
              lastMessage: null,
              lastUpdatedDateTime: null,
            }));
          } catch { return []; }
        });
      }
      const channelResults = await runWithConcurrency(channelTasks, 3);
      channels = channelResults.flat();
    } catch {}

    const allResults = [...results, ...channels];

    return Response.json({ chats: allResults, account_email: accountEmail, total: allResults.length, has_more: hasMore });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});