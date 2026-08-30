import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

async function sendSMS(provider, phoneNumber, message) {
  try {
    const response = await fetch('https://api.oursms.com/api-a/msgs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        username: provider.username,
        token: provider.api_token,
        src: provider.sender_name,
        dests: phoneNumber,
        body: message,
        priority: '0',
        delay: '0',
        validity: '0',
        maxParts: '0',
        dlr: '0',
        prevDups: '0'
      }).toString()
    });
    return response.ok;
  } catch (error) {
    console.error('SMS Error:', error);
    return false;
  }
}

function replaceVars(template, data) {
  let result = template;
  Object.keys(data).forEach(key => {
    result = result.replace(new RegExp(`{{${key}}}`, 'g'), data[key] || '');
  });
  return result;
}

function getUserDisplayName(user) {
  return user?.display_name || user?.full_name || user?.email || 'مستخدم';
}

function getUserSMSName(user) {
  return user?.sms_name || user?.display_name || user?.full_name || user?.email || 'مستخدم';
}

async function notifyOnArrival(base44, requestType, level, requestData, creator) {
  try {
    const companies = await base44.asServiceRole.entities.Company.list();
    const company = companies.find(c => c.id === requestType.company_id);
    
    if (!company?.is_sms_enabled || !requestType.sms_provider_id) return;

    const providers = await base44.asServiceRole.entities.SMSProvider.list();
    const provider = providers.find(p => p.id === requestType.sms_provider_id);
    
    if (!provider?.is_active || provider.test_mode) return;

    const { data: usersData } = await base44.asServiceRole.functions.invoke('getAllUsers');
    const users = usersData?.users || [];
    
    const smsSettings = requestType.sms_notification_settings?.on_request_created;
    
    if (smsSettings?.notify_creator && creator?.phone_number) {
      const creatorMessage = replaceVars(
        smsSettings.template_creator_ar || 'تم استلام طلبك رقم {{request_number}} بنجاح وهو قيد المراجعة.',
        { creator_name: getUserSMSName(creator), ...requestData }
      );
      await sendSMS(provider, creator.phone_number, creatorMessage);
    }
    
    const shouldNotifyApprover = (smsSettings?.notify_first_approver !== false) || (level.notify_approver_on_arrival !== false);
    
    if (shouldNotifyApprover) {
      for (const userId of level.approver_user_ids || []) {
        const user = users.find(u => u.id === userId);
        if (!user?.phone_number) continue;

        const message = replaceVars(
          level.sms_template_to_approver || 'لديك طلب جديد رقم {{request_number}}',
          { approver_name: getUserSMSName(user), ...requestData }
        );
        await sendSMS(provider, user.phone_number, message);
      }
    }
  } catch (error) {
    console.error('Notify error:', error);
  }
}

function calculateNextDate(pattern, currentDate) {
  const date = new Date(currentDate);

  switch (pattern.type) {
    case 'minutely':
      date.setMinutes(date.getMinutes() + (pattern.interval || 1));
      return date.toISOString();
    case 'hourly':
      date.setHours(date.getHours() + (pattern.interval || 1));
      return date.toISOString();
    case 'daily':
      date.setDate(date.getDate() + (pattern.interval || 1));
      break;
    case 'weekly':
      date.setDate(date.getDate() + (7 * (pattern.interval || 1)));
      break;
    case 'monthly':
      date.setMonth(date.getMonth() + (pattern.interval || 1));
      if (pattern.day_of_month === 0) {
        date.setMonth(date.getMonth() + 1);
        date.setDate(0);
      } else {
        const maxDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
        date.setDate(Math.min(pattern.day_of_month, maxDay));
      }
      break;
    case 'yearly':
      date.setFullYear(date.getFullYear() + (pattern.interval || 1));
      break;
  }
  
  return pattern.type === 'minutely' || pattern.type === 'hourly' 
    ? date.toISOString() 
    : date.toISOString().split('T')[0];
}

// Updated: 2025-12-19 - All requests now generate as automated_generated status
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const now = new Date();
    
    const automatedRequests = await base44.asServiceRole.entities.AutomatedRequest.list();
    const activeRequests = automatedRequests.filter(ar => {
      if (ar.status !== 'active' || !ar.next_generation_date) return false;
      
      // التحقق من التواريخ المعدلة (overridden_dates)
      const overriddenDates = ar.overridden_dates || [];
      let effectiveNextDate = ar.next_generation_date;
      
      // إذا كان التاريخ الحالي معدّل، استخدم التاريخ الجديد
      const override = overriddenDates.find(o => {
        const originalDate = new Date(o.original_date).toISOString().substring(0, 19);
        const nextGenDate = new Date(ar.next_generation_date).toISOString().substring(0, 19);
        return originalDate === nextGenDate;
      });
      
      if (override) {
        effectiveNextDate = override.new_date;
        console.log('📝 Found override for', ar.template_name, '- Using new date:', effectiveNextDate);
      }
      
      // التحقق من أن الوقت حان (استخدام التاريخ الفعلي)
      if (new Date(effectiveNextDate) > now) return false;
      
      // التحقق من أن التاريخ ليس ضمن التواريخ المتخطاة
      const skippedDates = ar.skipped_dates || [];
      const isSkipped = skippedDates.some(skip => {
        const skipDate = typeof skip === 'string' ? skip : skip.date;
        return new Date(skipDate).toISOString().substring(0, 19) === new Date(effectiveNextDate).toISOString().substring(0, 19);
      });
      
      // إذا كان التاريخ متخطى، نحتاج لتحديث next_generation_date للتاريخ التالي
      if (isSkipped) {
        const nextDate = calculateNextDate(ar.recurrence_pattern, effectiveNextDate);
        const shouldComplete = ar.end_date && new Date(nextDate) > new Date(ar.end_date);
        
        base44.asServiceRole.entities.AutomatedRequest.update(ar.id, {
          next_generation_date: nextDate,
          status: shouldComplete ? 'completed' : ar.status
        }).catch(err => console.error('Error updating skipped date:', err));
        
        return false; // لا نولّد هذا التاريخ
      }
      
      return true;
    });

    const results = [];
    
    for (const automated of activeRequests) {
      try {
        const requestTypes = await base44.asServiceRole.entities.RequestType.list();
        const requestType = requestTypes.find(rt => rt.id === automated.request_type_id);
        
        if (!requestType) {
          console.error('❌ Request type not found for:', automated.template_name);
          results.push({
            template: automated.template_name,
            status: 'failed',
            error: 'نوع الطلب غير موجود'
          });
          continue;
        }

        const allRequests = await base44.asServiceRole.entities.Request.list();
        const requestsOfType = allRequests.filter(r => r.request_type_id === automated.request_type_id);
        const lastNumber = requestsOfType.length > 0 
          ? Math.max(...requestsOfType.map(r => {
              const match = r.request_number?.match(/\d+$/);
              return match ? parseInt(match[0]) : 0;
            }))
          : 0;

        const prefix = requestType.request_number_prefix || 'REQ';
        const digits = requestType.request_number_digits || 6;
        const newNumber = (lastNumber + 1).toString().padStart(digits, '0');
        const requestNumber = `${prefix}-${newNumber}`;

        console.log('👥 === FETCHING USERS ===');
        const { data: usersData } = await base44.asServiceRole.functions.invoke('getAllUsers');
        const allUsers = usersData?.users || [];
        console.log('✅ Total users fetched:', allUsers.length);
        
        const approvalSettings = await base44.asServiceRole.entities.ApprovalSettings.list();
        
        // تحديد منشئ الطلب والمشاهدين - نفس الآلية لكلا النوعين
        const requestCreatorEmail = automated.created_by; // دائماً منشئ القالب
        const allowedViewers = [requestCreatorEmail]; // المنشئ دائماً مشاهد

        // إضافة جميع المسؤولين للمشاهدين
        if (automated.assigned_user_ids && Array.isArray(automated.assigned_user_ids)) {
          for (const userId of automated.assigned_user_ids) {
            const assignedUser = allUsers.find(u => u.id === userId);
            if (assignedUser?.email && !allowedViewers.includes(assignedUser.email)) {
              allowedViewers.push(assignedUser.email);
            }
          }
        }

        // إضافة المعتمدين من إعدادات الموافقة للمشاهدين
        const relevantApprovalSettings = approvalSettings.filter(s => 
          s.request_type_id === automated.request_type_id &&
          (!s.amount_threshold || (automated.amount && automated.amount >= s.amount_threshold))
        );
        for (const setting of relevantApprovalSettings) {
          for (const approverId of setting.approver_user_ids || []) {
            const approver = allUsers.find(u => u.id === approverId);
            if (approver && !allowedViewers.includes(approver.email)) {
              allowedViewers.push(approver.email);
            }
          }
        }
        
        const creator = allUsers.find(u => u.email === requestCreatorEmail);
        console.log('👤 Creator:', creator?.email);

        // جميع الطلبات المولدة تُنشأ في حالة automated_generated
        const requestStatus = 'automated_generated';

        // جلب التاريخ الفعلي (المعدل أو الأصلي) والتاريخ الأصلي
        const overriddenDates = automated.overridden_dates || [];
        const override = overriddenDates.find(o => {
          const originalDate = new Date(o.original_date).toISOString().substring(0, 19);
          const nextGenDate = new Date(automated.next_generation_date).toISOString().substring(0, 19);
          return originalDate === nextGenDate;
        });
        
        const effectiveDate = override ? override.new_date : automated.next_generation_date;
        const originalDate = automated.next_generation_date; // التاريخ الأصلي دائماً هو next_generation_date

        const newRequest = await base44.asServiceRole.entities.Request.create({
          request_number: requestNumber,
          request_type_id: automated.request_type_id,
          request_type: requestType.type_name_ar,
          request_source: 'automated',
          amount: automated.amount,
          currency: automated.currency,
          status: requestStatus,
          current_level: 0,
          creator_phone: '',
          creator_name: '',
          supplier_name: automated.supplier_name,
          employee_name: automated.employee_name,
          purpose: automated.purpose,
          project: automated.project,
          branch: automated.branch,
          details: automated.details || {},
          attachments: automated.attachments || [],
          allowed_viewers: allowedViewers,
          automated_request_id: automated.id,
          scheduled_generation_date: effectiveDate,
          original_scheduled_date: originalDate
        });

        // لا نُنشئ موافقات عند التوليد - فقط عند إرسال الطلب للاعتماد

        const nextDate = calculateNextDate(automated.recurrence_pattern, automated.next_generation_date);
        const shouldComplete = automated.end_date && new Date(nextDate) > new Date(automated.end_date);

        // الاحتفاظ بجميع التعديلات في overridden_dates كسجل تاريخي
        // لا نحذف التعديل بعد التوليد
        
        await base44.asServiceRole.entities.AutomatedRequest.update(automated.id, {
          last_generated_request_id: newRequest.id,
          next_generation_date: nextDate,
          total_generated_count: (automated.total_generated_count || 0) + 1,
          status: shouldComplete ? 'completed' : automated.status
        });



        // إرسال إشعار SMS للمسؤولين المختارين
        console.log('🔔 === STARTING SMS NOTIFICATION (AUTOMATED TICK) ===');
        console.log('📅 Request number:', requestNumber);
        console.log('🔍 Template name:', automated.template_name);
        
        const smsSettings = requestType.sms_notification_settings?.on_automated_request_generated;
        console.log('📋 SMS Settings:', JSON.stringify(smsSettings));
        console.log('🔔 SMS Enabled:', smsSettings?.enabled);
        console.log('👥 Assigned user IDs:', automated.assigned_user_ids);
        console.log('📡 Provider ID:', requestType.sms_provider_id);
        
        const companies = await base44.asServiceRole.entities.Company.list();
        const company = companies.find(c => c.id === requestType.company_id);
        
        console.log('🏢 Company:', company?.company_name);
        console.log('🔔 Company SMS enabled:', company?.is_sms_enabled);
        
        if (smsSettings?.enabled && automated.assigned_user_ids?.length > 0 && requestType.sms_provider_id && company?.is_sms_enabled) {
          console.log('✅ All SMS conditions met - proceeding...');
          
          const providers = await base44.asServiceRole.entities.SMSProvider.list();
          const smsProvider = providers.find(p => p.id === requestType.sms_provider_id);
          
          console.log('📡 Provider found:', smsProvider?.connection_name);
          console.log('🔔 Provider active:', smsProvider?.is_active);
          console.log('🧪 Provider test mode:', smsProvider?.test_mode);
          
          if (smsProvider?.is_active && !smsProvider.test_mode) {
            console.log('✅ Provider ready - sending to', automated.assigned_user_ids.length, 'users');
            let sentCount = 0;
            let failedCount = 0;
            
            for (const assignedUserId of automated.assigned_user_ids) {
              console.log('\n👤 Processing user ID:', assignedUserId);
              const assignedUser = allUsers.find(u => u.id === assignedUserId);
              
              console.log('  Email:', assignedUser?.email);
              console.log('  Phone:', assignedUser?.phone_number);
              
              if (assignedUser?.phone_number) {
                // اختيار القالب المناسب حسب نوع الطلب (ثابت أو متغير)
                const templateType = automated.template_type === 'fixed' ? 'template_fixed_ar' : 'template_variable_ar';
                const defaultTemplate = automated.template_type === 'fixed' 
                  ? "مرحباً {{user_name}}، تم توليد طلب آلي ثابت رقم {{request_number}} من نوع {{request_type}} بمبلغ {{amount}} ريال. الطلب جاهز للإرسال للاعتماد مباشرة."
                  : "مرحباً {{user_name}}، تم توليد طلب آلي متغير رقم {{request_number}} من نوع {{request_type}}. يرجى مراجعة البيانات وتعبئة المبلغ والمرفقات قبل إرساله للاعتماد.";
                
                let messageText = smsSettings[templateType] || defaultTemplate;
                
                console.log('  📝 Template type:', templateType);
                console.log('  📝 Template:', messageText.substring(0, 50) + '...');
                
                messageText = messageText
                  .replace(/\{\{user_name\}\}/g, getUserSMSName(assignedUser))
                  .replace(/\{\{request_number\}\}/g, requestNumber)
                  .replace(/\{\{request_type\}\}/g, requestType.type_name_ar)
                  .replace(/\{\{amount\}\}/g, automated.amount?.toLocaleString('ar-SA') || '0')
                  .replace(/\{\{creator_name\}\}/g, getUserSMSName(creator))
                  .replace(/\{\{template_name\}\}/g, automated.template_name);
                
                console.log('  📝 Message:', messageText.substring(0, 50) + '...');
                console.log('  📤 Sending to:', assignedUser.phone_number);
                
                try {
                  const success = await sendSMS(smsProvider, assignedUser.phone_number, messageText);
                  if (success) {
                    console.log('  ✅ SMS sent successfully');
                    sentCount++;
                  } else {
                    console.log('  ❌ SMS API returned failure');
                    failedCount++;
                  }
                } catch (smsError) {
                  console.error('  ❌ SMS exception:', smsError.message);
                  failedCount++;
                }
              } else {
                console.log('  ⚠️ No phone number');
                failedCount++;
              }
            }
            
            console.log('\n📊 SMS Summary: Sent:', sentCount, '| Failed:', failedCount);
          } else if (smsProvider?.test_mode) {
            console.log('⚠️ Provider in test mode - skipping SMS');
          } else {
            console.log('❌ Provider inactive or not found');
          }
        } else {
          console.log('❌ SMS conditions not met:');
          console.log('  - Enabled:', smsSettings?.enabled);
          console.log('  - Has users:', automated.assigned_user_ids?.length > 0);
          console.log('  - Has provider:', !!requestType.sms_provider_id);
          console.log('  - Company enabled:', company?.is_sms_enabled);
        }
        
        console.log('=== END SMS NOTIFICATION ===');

        results.push({
          template: automated.template_name,
          request_number: requestNumber,
          status: 'success'
        });

      } catch (error) {
        console.error('❌ Error generating request for:', automated.template_name, '-', error.message);
        results.push({
          template: automated.template_name,
          status: 'failed',
          error: error.message
        });
      }
    }

    return Response.json({
      success: true,
      timestamp: now.toISOString(),
      processed: activeRequests.length,
      results: results
    }, { status: 200 });

  } catch (error) {
    return Response.json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
});