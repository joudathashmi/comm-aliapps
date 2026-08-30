import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const companyId = body.companyId || null;
    const companyName = body.companyName || null;

    // توليد رمز عشوائي 6 أرقام
    const otpCode = Math.floor(1000 + Math.random() * 9000).toString(); // 4 أرقام

    // وقت انتهاء الصلاحية: 5 دقائق
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    // حذف الـ OTP القديم لهذا المستخدم إن وجد
    try {
      const oldOtps = await base44.asServiceRole.entities.SignatureOTP.filter({ user_id: user.id, used: false });
      for (const old of oldOtps) {
        await base44.asServiceRole.entities.SignatureOTP.delete(old.id);
      }
    } catch (_) {}

    // جلب بيانات المستخدم الكاملة لمعرفة طريقة التحقق
    const allUsers = await base44.asServiceRole.entities.User.list();
    const userData = allUsers.find(u => u.id === user.id);

    // استخدم الطريقة المُرسَلة من الفرونت-إند أولاً، ثم الإعداد المحفوظ للمستخدم
    const method = body.method || userData?.signature_otp_method || 'sms';

    // حفظ الـ OTP
    await base44.asServiceRole.entities.SignatureOTP.create({
      user_id: user.id,
      otp_code: otpCode,
      method,
      expires_at: expiresAt,
      used: false,
      attempts: 0
    });

    let sentTo = '';

    if (method === 'email') {
      // إرسال عبر البريد الإلكتروني
      const email = user.email;
      await base44.asServiceRole.integrations.Core.SendEmail({
        to: email,
        from_name: companyName || undefined,
        subject: 'رمز التحقق لتوقيع المستند',
        body: `
          <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #0f766e;">رمز التحقق من التوقيع</h2>
            <p>مرحباً ${user.full_name || user.email}،</p>
            <p>رمز التحقق الخاص بك لاعتماد التوقيع هو:</p>
            <div style="text-align: center; margin: 30px 0;">
              <span style="font-size: 36px; font-weight: bold; letter-spacing: 10px; color: #0f766e; background: #f0fdfa; padding: 15px 30px; border-radius: 10px; border: 2px solid #0f766e;">
                ${otpCode}
              </span>
            </div>
            <p style="color: #dc2626;">⚠️ ينتهي هذا الرمز خلال 5 دقائق.</p>
            <p style="color: #6b7280; font-size: 12px;">إذا لم تطلب هذا الرمز، يرجى تجاهل هذه الرسالة.</p>
          </div>
        `
      });
      sentTo = email;
    } else {
      // إرسال عبر SMS
      const phone = userData?.phone_number || userData?.phone;
      if (!phone) {
        return Response.json({ error: 'لا يوجد رقم جوال مسجل للمستخدم' }, { status: 400 });
      }

      // جلب مزود SMS: ابحث عن مزود مرتبط بالشركة المختارة أولاً
      const allProviders = await base44.asServiceRole.entities.SMSProvider.filter({ is_active: true });
      if (allProviders.length === 0) {
        return Response.json({ error: 'لا يوجد مزود SMS نشط' }, { status: 400 });
      }

      // اختيار المزود: يجب أن يكون مرتبطاً بالشركة المختارة
      let provider = null;
      if (companyId) {
        provider = allProviders.find(p => p.company_id === companyId) || null;
        if (!provider) {
          return Response.json({ error: 'لا يوجد مزود رسائل نصية مرتبط بهذه الشركة. يرجى التواصل مع المسؤول لإعداد مزود SMS للشركة.' }, { status: 400 });
        }
      } else {
        provider = allProviders[0];
      }

      // اسم المُرسِل: استخدم sender_name من المزود المختار
      const senderName = provider.sender_name;

      const message = `رمز التحقق لتوقيع المستند${companyName ? ` - ${companyName}` : ''}: ${otpCode}\nصالح لمدة 5 دقائق`;

      if (!provider.test_mode) {
        await fetch('https://api.oursms.com/msgs/sms', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${provider.api_token}`,
          },
          body: JSON.stringify({
            src: senderName,
            dests: [phone],
            body: message,
          }),
        });
      }

      sentTo = phone;
    }

    return Response.json({ success: true, method, sentTo });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});