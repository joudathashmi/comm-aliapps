import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { taskId, taskTitle, taskNumber, smsAssignments } = await req.json();

    // smsAssignments: [{ assignee_id, company_id }]
    if (!smsAssignments || smsAssignments.length === 0) {
      return Response.json({ error: 'لا توجد إعدادات SMS' }, { status: 400 });
    }

    // جلب جميع البيانات مرة واحدة
    const [allUsers, allProviders, taskSettingsList] = await Promise.all([
      base44.asServiceRole.entities.User.list(),
      base44.asServiceRole.entities.SMSProvider.filter({ is_active: true }),
      base44.asServiceRole.entities.TaskSettings.list(),
    ]);

    const smsTemplate = taskSettingsList[0]?.task_sms_template ||
      "مرحباً {{assignee_name}}، تم إسناد مهمة جديدة إليك.\nرقم المهمة: {{task_number}}\nالعنوان: {{task_title}}";

    const results = [];
    let successCount = 0;
    let failCount = 0;

    for (const assignment of smsAssignments) {
      const { assignee_id, company_id } = assignment;

      const assignee = allUsers.find(u => u.id === assignee_id);
      if (!assignee) {
        results.push({ id: assignee_id, status: 'error', message: 'المستخدم غير موجود' });
        failCount++;
        continue;
      }

      const phone = assignee.phone_number || assignee.phone;
      if (!phone) {
        results.push({ id: assignee_id, name: assignee.display_name || assignee.email, status: 'error', message: 'لا يوجد رقم جوال' });
        failCount++;
        continue;
      }

      // جلب مزود SMS المرتبط بالشركة المختارة تلقائياً (أول مزود نشط للشركة)
      const provider = allProviders.find(p => p.company_id === company_id);
      if (!provider) {
        results.push({ id: assignee_id, name: assignee.display_name || assignee.email, status: 'error', message: 'لا يوجد مزود SMS نشط للشركة المختارة' });
        failCount++;
        continue;
      }

      const message = smsTemplate
        .replace(/\{\{assignee_name\}\}/g, assignee.display_name || assignee.full_name || '')
        .replace(/\{\{task_number\}\}/g, taskNumber || '')
        .replace(/\{\{task_title\}\}/g, taskTitle || '');

      try {
        if (provider.test_mode) {
          results.push({ id: assignee_id, name: assignee.display_name || assignee.email, phone, status: 'test_mode', message: 'وضع التجربة - لم يُرسل' });
          successCount++;
          continue;
        }

        const smsPayload = {
          src: provider.sender_name,
          dests: [phone],
          body: message,
        };

        const smsResponse = await fetch('https://api.oursms.com/msgs/sms', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${provider.api_token}`,
          },
          body: JSON.stringify(smsPayload),
        });

        const smsResult = await smsResponse.json();

        if (smsResponse.ok) {
          results.push({ id: assignee_id, name: assignee.display_name || assignee.email, phone, status: 'success', message });
          successCount++;

          // تسجيل في سجل المهمة
          try {
            await base44.asServiceRole.entities.TaskHistory.create({
              task_id: taskId,
              action_type: "sms_sent",
              new_value: message,
              details: {
                recipient_name: assignee.display_name || assignee.full_name || assignee.email,
                recipient_phone: phone,
                sent_at: new Date().toISOString(),
                sender_name: user.full_name || user.display_name || user.email,
              },
            });
          } catch (_) {}
        } else {
          results.push({ id: assignee_id, name: assignee.display_name || assignee.email, phone, status: 'error', message: smsResult?.message || 'فشل الإرسال' });
          failCount++;
        }
      } catch (smsError) {
        results.push({ id: assignee_id, name: assignee.display_name || assignee.email, phone, status: 'error', message: smsError.message });
        failCount++;
      }
    }

    return Response.json({ success: true, successCount, failCount, results });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});