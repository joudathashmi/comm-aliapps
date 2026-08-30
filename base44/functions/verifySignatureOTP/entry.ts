import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { otpCode } = await req.json();
    if (!otpCode) return Response.json({ error: 'الرمز مطلوب' }, { status: 400 });

    // جلب الـ OTP الأحدث غير المستخدم لهذا المستخدم
    const otps = await base44.asServiceRole.entities.SignatureOTP.filter({ user_id: user.id, used: false });
    if (otps.length === 0) {
      return Response.json({ error: 'لم يتم إرسال رمز تحقق أو انتهت صلاحيته' }, { status: 400 });
    }

    // أحدث OTP
    const otp = otps.sort((a, b) => new Date(b.created_date).getTime() - new Date(a.created_date).getTime())[0];

    // التحقق من عدد المحاولات
    if ((otp.attempts || 0) >= 5) {
      await base44.asServiceRole.entities.SignatureOTP.update(otp.id, { used: true });
      return Response.json({ error: 'تجاوزت الحد الأقصى للمحاولات. يرجى طلب رمز جديد.' }, { status: 400 });
    }

    // التحقق من انتهاء الصلاحية
    if (new Date() > new Date(otp.expires_at)) {
      await base44.asServiceRole.entities.SignatureOTP.update(otp.id, { used: true });
      return Response.json({ error: 'انتهت صلاحية الرمز. يرجى طلب رمز جديد.' }, { status: 400 });
    }

    // التحقق من الرمز
    if (otp.otp_code !== otpCode.trim()) {
      await base44.asServiceRole.entities.SignatureOTP.update(otp.id, { attempts: (otp.attempts || 0) + 1 });
      const remaining = 4 - (otp.attempts || 0);
      return Response.json({ error: `رمز التحقق غير صحيح. المحاولات المتبقية: ${remaining}` }, { status: 400 });
    }

    // الرمز صحيح - تعليمه كمستخدم
    await base44.asServiceRole.entities.SignatureOTP.update(otp.id, { used: true });

    return Response.json({ success: true, verified: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});