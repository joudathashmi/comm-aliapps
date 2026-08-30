import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const CONNECTOR_ID = "6a4b57a376b6421b03e07e57";

async function resolveToken(base44, user, accountId) {
  // إن حُدد account_id استخدم الحساب المُدار ذاتياً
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
  // وإلا ابحث عن الحساب الافتراضي للمستخدم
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
      if (tok?.access_token) return { accessToken: tok.access_token, account_id: def.id, account_email: def.account_email };
    }
  } catch {}
  // المسار القديم: موصل المنصة
  let connection;
  try {
    connection = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
    return { accessToken: connection.accessToken };
  } catch (e) {
    const msg = (e?.message || e?.toString() || '').toLowerCase();
    const isNotConnected = msg.includes('not connected') || msg.includes('no connection') || msg.includes('not_found') || msg.includes('notfound');
    return { error: isNotConnected ? 'لم يتم ربط حساب Outlook بعد' : `فشل جلب اتصال Outlook: ${e?.message || e}`, not_connected: isNotConnected };
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { to, cc, bcc, subject, content, contentType, attachments, account_id } = body;

    if (!to || !subject) {
      return Response.json({ error: 'البيانات ناقصة (to و subject مطلوبة)' }, { status: 400 });
    }

    const tok = await resolveToken(base44, user, account_id);
    if (tok.error) {
      return Response.json({ error: tok.error, not_connected: tok.not_connected, needs_reauth: tok.needs_reauth }, { status: 400 });
    }
    const accessToken = tok.accessToken;

    const toArray = (v) => Array.isArray(v) ? v.filter(Boolean) : (v ? [v] : []);
    const recipients = (arr) => arr.map((a) => ({ emailAddress: { address: a.trim() } }));

    const message = {
      subject: subject,
      body: { contentType: contentType || 'HTML', content: content || '' },
      toRecipients: recipients(toArray(to)),
      ccRecipients: recipients(toArray(cc)),
      bccRecipients: recipients(toArray(bcc)),
    };

    if (Array.isArray(attachments) && attachments.length > 0) {
      message.attachments = attachments.map((a) => ({
        '@odata.type': '#microsoft.graph.fileAttachment',
        name: a.name,
        contentType: a.contentType || 'application/octet-stream',
        contentBytes: a.contentBytes,
      }));
    }

    const sendRes = await fetch('https://graph.microsoft.com/v1.0/me/sendMail', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, saveToSentItems: true }),
    });

    if (!sendRes.ok) {
      const errText = await sendRes.text();
      let parsed;
      try { parsed = JSON.parse(errText); } catch {}
      const graphMsg = parsed?.error?.message || errText || `Graph API error ${sendRes.status}`;
      const isPermission = sendRes.status === 401 || sendRes.status === 403;
      return Response.json({
        error: isPermission
          ? `صلاحية الإرسال غير ممنوحة. أعد ربط الحساب مع منح صلاحية Mail.Send. (${graphMsg})`
          : `فشل الإرسال: ${graphMsg}`,
        permission_issue: isPermission,
      }, { status: sendRes.status });
    }

    return Response.json({ success: true, message: 'تم إرسال البريد بنجاح' });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});