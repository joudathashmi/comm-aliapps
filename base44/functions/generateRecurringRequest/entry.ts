import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

function getUserDisplayName(user) {
  return user?.display_name || user?.full_name || user?.email || 'مستخدم';
}

function getUserSMSName(user) {
  return user?.sms_name || user?.display_name || user?.full_name || user?.email || 'مستخدم';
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

Deno.serve(async (req) => {
  console.log('🚀 === generateRecurringRequest STARTED ===');
  console.log('📅 Current time:', new Date().toISOString());
  
  const base44 = createClientFromRequest(req);
  
  let body;
  try {
    body = await req.json();
    console.log('📦 Request body:', JSON.stringify(body));
  } catch (error) {
    console.log('❌ Failed to parse JSON body:', error.message);
    return Response.json({ error: 'Invalid JSON in request body' }, { status: 400 });
  }
  
  const { recurringId, scheduledDate, isManualGeneration } = body;

  if (!recurringId) {
    console.log('❌ Missing recurringId');
    return Response.json({ error: 'recurringId is required' }, { status: 400 });
  }

  console.log('🔍 Fetching recurring template:', recurringId);
  const recurring = await base44.asServiceRole.entities.AutomatedRequest.filter({ id: recurringId }).then(r => r[0]);
  if (!recurring) {
    console.log('❌ Recurring request not found');
    return Response.json({ error: 'Recurring request not found' }, { status: 404 });
  }
  
  console.log('✅ Found template:', recurring.template_name);

  // إذا كان التوليد يدوياً، نستخدم الوقت الحالي كتاريخ مستهدف
  const targetDate = isManualGeneration 
    ? new Date().toISOString()
    : (scheduledDate || recurring.next_generation_date || recurring.start_date);
  
  const skippedDates = recurring.skipped_dates || [];
  const overriddenDates = recurring.overridden_dates || [];
  
  console.log('📅 Target date:', targetDate);
  console.log('🔧 Is manual generation:', isManualGeneration);
  
  // إيجاد التاريخ الأصلي قبل أي تعديل (فقط للتوليد التلقائي)
  let originalDate = targetDate;
  
  if (!isManualGeneration) {
    // نبحث في overriddenDates عن التاريخ المعدل الذي يطابق targetDate
    const override = overriddenDates.find(o => {
      const newDateStr = new Date(o.new_date).toISOString().substring(0, 16);
      const targetDateStr = new Date(targetDate).toISOString().substring(0, 16);
      return newDateStr === targetDateStr;
    });
    
    if (override) {
      originalDate = override.original_date;
      console.log('🔄 Found override - original date:', originalDate, '-> new date:', targetDate);
    } else {
      console.log('ℹ️ No override found - using targetDate as original');
    }
    
    // التحقق من التخطي (فقط للتوليد التلقائي)
    const isSkipped = skippedDates.some(skip => {
      const skipDate = typeof skip === 'string' ? skip : skip.date;
      return new Date(skipDate).toISOString().substring(0, 19) === new Date(targetDate).toISOString().substring(0, 19);
    });
    
    if (isSkipped) {
      console.log('⚠️ Date is skipped');
      return Response.json({ 
        error: 'هذا التاريخ تم تخطيه ولا يمكن توليد طلب له',
        skipped: true 
      }, { status: 400 });
    }
  }

  console.log('🔍 Fetching request type:', recurring.request_type_id);
  const requestType = await base44.asServiceRole.entities.RequestType.filter({ id: recurring.request_type_id }).then(r => r[0]);
  if (!requestType) {
    console.log('❌ Request type not found');
    return Response.json({ error: 'Request type not found' }, { status: 404 });
  }
  
  console.log('✅ Found request type:', requestType.type_name_ar);

  // توليد رقم الطلب
  console.log('🔢 Generating request number...');
  const allRequests = await base44.asServiceRole.entities.Request.list();
  const requestsOfType = allRequests.filter(r => r.request_type_id === recurring.request_type_id);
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
  
  console.log('✅ Generated request number:', requestNumber);

  // حالة الطلب
  const requestStatus = 'automated_generated';

  // جلب جميع المستخدمين
  console.log('👥 Fetching all users...');
  const { data: usersData } = await base44.asServiceRole.functions.invoke('getAllUsers');
  const users = usersData?.users || [];
  
  console.log('✅ Found users:', users.length);

  // تحضير قائمة المشاهدين المسموح لهم
  const allowedViewers = [];
  
  console.log('🔐 Preparing allowed viewers...');

  // إضافة المستخدمين المسؤولين عن التأكيد
  if (recurring.assigned_user_ids?.length > 0) {
    console.log('👥 Adding assigned users to viewers:', recurring.assigned_user_ids.length);
    for (const userId of recurring.assigned_user_ids) {
      const assignedUser = users.find(u => u.id === userId);
      if (assignedUser && assignedUser.email && !allowedViewers.includes(assignedUser.email)) {
        allowedViewers.push(assignedUser.email);
      }
    }
  }

  // إضافة المعتمدين من إعدادات الموافقة
  console.log('🔍 Fetching approval settings...');
  const approvalSettings = await base44.asServiceRole.entities.ApprovalSettings.list();
  const relevantApprovalSettings = approvalSettings.filter(s => 
    s.request_type_id === recurring.request_type_id &&
    (!s.amount_threshold || (recurring.amount && recurring.amount >= s.amount_threshold))
  );
  
  console.log('✅ Found approval settings:', relevantApprovalSettings.length);
  
  for (const setting of relevantApprovalSettings) {
    for (const approverId of setting.approver_user_ids || []) {
      const approver = users.find(u => u.id === approverId);
      if (approver && approver.email && !allowedViewers.includes(approver.email)) {
        allowedViewers.push(approver.email);
      }
    }
  }
  
  console.log('✅ Total allowed viewers:', allowedViewers.length);

  // إنشاء الطلب - مع حفظ التاريخ المخطط له (استخدام التاريخ المحدد أو التالي)
  // نسخ المرفقات إلى details.attachments أيضاً للتوافق مع منطق التحقق
  const requestDetails = recurring.details || {};
  if (recurring.attachments && recurring.attachments.length > 0) {
    requestDetails.attachments = recurring.attachments;
  }

  console.log('📝 Creating request...');
  
  // تحديد scheduled_generation_date بناءً على نوع التوليد
  // إذا كان توليد يدوي - نستخدم الوقت الحالي حتى لا يرتبط بأي تاريخ مجدول
  // إذا كان توليد تلقائي - نستخدم التاريخ المخطط له
  const scheduledGenerationDate = isManualGeneration 
    ? new Date().toISOString()
    : (scheduledDate || recurring.next_generation_date || recurring.start_date);
  
  console.log('📅 Scheduled generation date:', scheduledGenerationDate, '(Manual:', isManualGeneration, ')');
  
  const newRequest = await base44.asServiceRole.entities.Request.create({
    request_number: requestNumber,
    request_type_id: recurring.request_type_id,
    request_type: requestType.type_name_ar,
    request_source: 'automated',
    amount: recurring.amount,
    currency: recurring.currency,
    status: requestStatus,
    current_level: 0,
    creator_phone: '',
    creator_name: '',
    supplier_name: recurring.supplier_name,
    employee_name: recurring.employee_name,
    purpose: recurring.purpose,
    project: recurring.project,
    branch: recurring.branch,
    details: requestDetails,
    attachments: recurring.attachments || [],
    allowed_viewers: allowedViewers,
    automated_request_id: recurring.id,
    scheduled_generation_date: scheduledGenerationDate,
    original_scheduled_date: originalDate
  });
  
  console.log('✅ Request created:', newRequest.id);

  // تحضير بيانات التحديث
  let updateData = {};

  // إذا كان التوليد يدوياً - لا نحدث next_generation_date ولا total_generated_count
  if (isManualGeneration) {
    console.log('📝 This is a MANUAL generation - will NOT affect scheduled dates');
    const currentUser = await base44.auth.me();
    const manuallyGeneratedDates = recurring.manually_generated_dates || [];
    manuallyGeneratedDates.push({
      date: new Date().toISOString(),
      generated_by: currentUser?.email || 'unknown',
      generated_by_name: currentUser?.display_name || currentUser?.full_name || currentUser?.email || 'غير معروف',
      request_id: newRequest.id,
      request_number: requestNumber
    });
    
    updateData = {
      last_generated_request_id: newRequest.id,
      manually_generated_dates: manuallyGeneratedDates
    };
    
    console.log('✅ Manual generation recorded - scheduled dates unchanged');
  } else {
    // توليد تلقائي - نحدث next_generation_date والعداد
    console.log('📅 Calculating next generation date for automatic generation...');
    const nextDate = calculateNextDate(recurring.recurrence_pattern, recurring.next_generation_date || recurring.start_date);
    console.log('✅ Next generation date:', nextDate);
    
    // الاحتفاظ بجميع التعديلات في overridden_dates كسجل تاريخي
    // لا نحذف التعديلات بعد التوليد
    
    updateData = {
      last_generated_request_id: newRequest.id,
      next_generation_date: nextDate,
      total_generated_count: (recurring.total_generated_count || 0) + 1,
      status: recurring.end_date && new Date(nextDate) > new Date(recurring.end_date) ? 'completed' : recurring.status
    };
    
    console.log('✅ Automatic generation - scheduled dates updated');
  }

  // تحديث الطلب الآلي
  console.log('🔄 Updating automated request...');
  await base44.asServiceRole.entities.AutomatedRequest.update(recurring.id, updateData);
  
  console.log('✅ Automated request updated');

  // إرسال إشعار SMS لجميع المسؤولين المختارين
  console.log('🔔 === STARTING SMS NOTIFICATION PROCESS ===');
  
  console.log('🔍 Fetching company...');
  const company = await base44.asServiceRole.entities.Company.filter({ id: requestType.company_id }).then(r => r[0]);
  console.log('✅ Company:', company?.company_name);
  console.log('🔔 Company SMS enabled:', company?.is_sms_enabled);
  
  if (!company?.is_sms_enabled) {
    console.log('❌ SMS is disabled at company level - exiting');
    return Response.json({ 
      success: true, 
      request_id: newRequest.id,
      request_number: requestNumber,
      message: 'Request generated successfully, but SMS is disabled at company level' 
    });
  }
  
  console.log('🔍 Checking request type SMS settings...');
  const smsSettings = requestType.sms_notification_settings?.on_automated_request_generated;
  console.log('📋 SMS Settings:', JSON.stringify(smsSettings));
  console.log('🔔 SMS Enabled:', smsSettings?.enabled);
  console.log('👥 Assigned user IDs:', recurring.assigned_user_ids);
  console.log('📡 Provider ID:', requestType.sms_provider_id);
  
  if (smsSettings?.enabled && recurring.assigned_user_ids?.length > 0 && requestType.sms_provider_id) {
    console.log('✅ All conditions met - proceeding with SMS');
    console.log('🔍 Fetching SMS provider...');
    const smsProvider = await base44.asServiceRole.entities.SMSProvider.filter({ id: requestType.sms_provider_id }).then(r => r[0]);
    
    console.log('📡 Provider found:', smsProvider?.connection_name);
    console.log('🔔 Provider active:', smsProvider?.is_active);
    console.log('🧪 Provider test mode:', smsProvider?.test_mode);
    
    if (smsProvider?.is_active && !smsProvider?.test_mode) {
      console.log('✅ Provider is ready - sending SMS to all assigned users');
      let sentCount = 0;
      let failedCount = 0;
      
      // إرسال لجميع المسؤولين المختارين
      for (const assignedUserId of recurring.assigned_user_ids) {
        console.log('👤 Processing user ID:', assignedUserId);
        const assignedUser = users.find(u => u.id === assignedUserId);
        
        console.log('👤 User found:', assignedUser?.email);
        console.log('📱 Phone number:', assignedUser?.phone_number);
        
        if (assignedUser?.phone_number) {
          // اختيار القالب المناسب حسب نوع الطلب (ثابت أو متغير)
          const templateType = recurring.template_type === 'fixed' ? 'template_fixed_ar' : 'template_variable_ar';
          const defaultTemplate = recurring.template_type === 'fixed' 
            ? "مرحباً {{user_name}}، تم توليد طلب آلي ثابت رقم {{request_number}} من نوع {{request_type}} بمبلغ {{amount}} ريال. الطلب جاهز للإرسال للاعتماد مباشرة."
            : "مرحباً {{user_name}}، تم توليد طلب آلي متغير رقم {{request_number}} من نوع {{request_type}}. يرجى مراجعة البيانات وتعبئة المبلغ والمرفقات قبل إرساله للاعتماد.";

          let messageText = smsSettings[templateType] || defaultTemplate;

          console.log('📝 Template type:', templateType);
          console.log('📝 Template before replacement:', messageText);
          
          messageText = messageText
            .replace(/\{\{user_name\}\}/g, getUserSMSName(assignedUser))
            .replace(/\{\{request_number\}\}/g, requestNumber)
            .replace(/\{\{request_type\}\}/g, requestType.type_name_ar)
            .replace(/\{\{amount\}\}/g, recurring.amount?.toLocaleString('ar-SA') || '0')
            .replace(/\{\{template_name\}\}/g, recurring.template_name);
          
          console.log('📝 Message after replacement:', messageText);
          console.log('📤 Sending SMS to:', assignedUser.email, '-', assignedUser.phone_number);
          
          try {
            console.log('📡 Making API call to OurSMS...');
            console.log('📡 API Details:', {
              username: smsProvider.username,
              sender: smsProvider.sender_name,
              destination: assignedUser.phone_number,
              messageLength: messageText.length
            });
            
            const smsResponse = await fetch('https://api.oursms.com/api-a/msgs', {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body: new URLSearchParams({
                username: smsProvider.username,
                token: smsProvider.api_token,
                src: smsProvider.sender_name,
                dests: assignedUser.phone_number,
                body: messageText,
                priority: '0',
                delay: '0',
                validity: '0',
                maxParts: '0',
                dlr: '0',
                prevDups: '0'
              }).toString()
            });
            
            console.log('📡 Response status:', smsResponse.status, smsResponse.ok ? '✅' : '❌');
            
            if (smsResponse.ok) {
              console.log('✅ SMS sent successfully to', assignedUser.email);
              sentCount++;
            } else {
              console.error('❌ SMS failed for', assignedUser.email, '- Status:', smsResponse.status);
              failedCount++;
            }
          } catch (error) {
            console.error('❌ Exception while sending SMS to', assignedUser.email, ':', error.message);
            failedCount++;
          }
        } else {
          console.log('⚠️ User', assignedUser?.email || assignedUserId, 'has no phone number');
        }
      }
      
      console.log(`📊 SMS Summary: ${sentCount} sent, ${failedCount} failed out of ${recurring.assigned_user_ids.length} users`);
    } else if (smsProvider?.test_mode) {
      console.log('⚠️ SMS Provider is in test mode - SMS not sent');
    } else {
      console.log('❌ SMS Provider inactive or not found');
    }
  } else {
    console.log('❌ SMS not enabled or missing data:');
    console.log('  - SMS enabled:', smsSettings?.enabled);
    console.log('  - Has assigned users:', recurring.assigned_user_ids?.length > 0);
    console.log('  - Has provider:', !!requestType.sms_provider_id);
  }

  console.log('🎉 === FUNCTION COMPLETED SUCCESSFULLY ===');
  console.log('📦 Returning response:', {
    success: true,
    request_id: newRequest.id,
    request_number: requestNumber
  });
  
  return Response.json({ 
    success: true, 
    request_id: newRequest.id,
    request_number: requestNumber
  });
});