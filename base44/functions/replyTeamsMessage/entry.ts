import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const CONNECTOR_ID = "6a54b8ef265a40fa67708ba7";

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { chat_id, content } = body;

    if (!chat_id || !content) {
      return Response.json({ error: 'البيانات ناقصة (chat_id, content مطلوبة)' }, { status: 400 });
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

    const sendRes = await fetch(`https://graph.microsoft.com/v1.0/chats/${chat_id}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        body: { contentType: 'text', content: content },
      }),
    });

    if (!sendRes.ok) {
      const errText = await sendRes.text();
      let parsed;
      try { parsed = JSON.parse(errText); } catch {}
      const graphMsg = parsed?.error?.message || errText || `Graph API error ${sendRes.status}`;
      const isPermission = sendRes.status === 401 || sendRes.status === 403;
      return Response.json({
        error: isPermission
          ? `صلاحية الإرسال غير ممنوحة. أعد ربط الحساب. (${graphMsg})`
          : `فشل الإرسال: ${graphMsg}`,
        permission_issue: isPermission,
      }, { status: sendRes.status });
    }

    return Response.json({ success: true, message: 'تم إرسال الرد عبر Teams' });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});