import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

async function fetchPhoto(accessToken, path) {
  try {
    const res = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length === 0) return null;
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ photo: null, error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const email = (body?.email || '').toString().trim().toLowerCase();
    if (!email) return Response.json({ photo: null });

    let connection;
    try {
      connection = await base44.asServiceRole.connectors.getCurrentAppUserConnection('6a4b57a376b6421b03e07e57');
    } catch {
      return Response.json({ photo: null, not_connected: true });
    }
    const accessToken = connection.accessToken;

    // 1) محاولة مباشرة عبر /users/{email}/photo (مستخدمو نفس المؤسسة - يتطلب User.ReadBasic.All)
    let photo = await fetchPhoto(accessToken, `/users/${encodeURIComponent(email)}/photo/$value`);
    if (photo) return Response.json({ photo });

    // 2) البحث في جهات الاتصال الشخصية عن بريد مطابق (يتطلب ConsistencyLevel)
    try {
      const headers = {
        Authorization: `Bearer ${accessToken}`,
        ConsistencyLevel: 'eventual',
      };
      // 2a) فلتر دقيق على عنوان البريد
      const contactsRes = await fetch(
        `https://graph.microsoft.com/v1.0/me/contacts?$filter=emailAddresses/any(a:a/address eq '${email.replace(/'/g, "''")}')&$select=id&$count=true`,
        { headers }
      );
      let contactId = null;
      if (contactsRes.ok) {
        const contactsData = await contactsRes.json();
        contactId = contactsData?.value?.[0]?.id;
      }
      // 2b) إذا فشل الفلتر، استخدم البحث النصي
      if (!contactId) {
        const searchRes = await fetch(
          `https://graph.microsoft.com/v1.0/me/contacts?$search="${encodeURIComponent(email)}"&$select=id,emailAddresses&$count=true`,
          { headers }
        );
        if (searchRes.ok) {
          const searchData = await searchRes.json();
          const match = (searchData?.value || []).find((c) =>
            (c.emailAddresses || []).some((a) => (a.address || '').toLowerCase() === email)
          );
          contactId = match?.id;
        }
      }
      if (contactId) {
        photo = await fetchPhoto(accessToken, `/me/contacts/${contactId}/photo/$value`);
        if (photo) return Response.json({ photo });
      }
    } catch {}

    // 3) حل البريد إلى UPN عبر People API (للأسماء المستعارة/alias)
    try {
      const peopleRes = await fetch(
        `https://graph.microsoft.com/v1.0/me/people?$search="${encodeURIComponent(email)}"&$select=userPrincipalName,emailAddresses`,
        { headers: { Authorization: `Bearer ${accessToken}`, ConsistencyLevel: 'eventual' } }
      );
      if (peopleRes.ok) {
        const peopleData = await peopleRes.json();
        const person = (peopleData?.value || []).find((p) =>
          (p.emailAddresses || []).some((a) => (a.address || '').toLowerCase() === email)
        );
        const upn = person?.userPrincipalName;
        if (upn && upn.toLowerCase() !== email) {
          photo = await fetchPhoto(accessToken, `/users/${encodeURIComponent(upn)}/photo/$value`);
          if (photo) return Response.json({ photo });
        }
      }
    } catch {}

    return Response.json({ photo: null });
  } catch (error) {
    return Response.json({ photo: null, error: error.message });
  }
});