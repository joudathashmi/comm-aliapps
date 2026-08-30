import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    // جلب جميع القوالب الآلية
    const templates = await base44.asServiceRole.entities.AutomatedRequest.list();
    
    // جلب جميع الطلبات المولدة
    const allRequests = await base44.asServiceRole.entities.Request.list();
    const generatedRequests = allRequests.filter(r => r.automated_request_id);
    
    let totalUpdated = 0;
    let totalMissedFound = 0;
    
    for (const template of templates) {
      const missedDates = [];
      const existingSkipped = template.skipped_dates || [];
      
      // حساب جميع التواريخ المتوقعة من start_date حتى الآن
      const pattern = template.recurrence_pattern;
      const startDate = new Date(template.start_date);
      const now = new Date();
      const endDate = template.end_date ? new Date(template.end_date) : now;
      
      let currentDate = new Date(startDate);
      const expectedDates = [];
      
      // توليد جميع التواريخ المتوقعة
      while (currentDate <= now && currentDate <= endDate && expectedDates.length < 1000) {
        expectedDates.push(new Date(currentDate));
        currentDate = calculateNextDate(pattern, currentDate);
      }
      
      // التحقق من كل تاريخ متوقع
      for (const expectedDate of expectedDates) {
        const expectedISO = expectedDate.toISOString();
        
        // تخطي التواريخ المستقبلية
        if (expectedDate > now) continue;
        
        // التحقق: هل تم توليد طلب في هذا التاريخ؟
        const wasGenerated = generatedRequests.some(req => {
          if (req.automated_request_id !== template.id) return false;
          
          const scheduledDate = req.scheduled_generation_date || req.created_date;
          const reqDate = new Date(scheduledDate);
          
          // مقارنة التواريخ (بدون الوقت)
          return reqDate.toISOString().split('T')[0] === expectedISO.split('T')[0];
        });
        
        // التحقق: هل موجود في skipped_dates؟
        const wasSkipped = existingSkipped.some(skip => {
          const skipDate = typeof skip === 'string' ? skip : skip.date;
          return new Date(skipDate).toISOString().split('T')[0] === expectedISO.split('T')[0];
        });
        
        // التحقق: هل موجود في manually_generated_dates؟
        const wasManuallyGenerated = (template.manually_generated_dates || []).some(manual => {
          return new Date(manual.date).toISOString().split('T')[0] === expectedISO.split('T')[0];
        });
        
        // إذا لم يتم التوليد ولم يتم التخطي = فائت
        if (!wasGenerated && !wasSkipped && !wasManuallyGenerated) {
          missedDates.push({
            date: expectedISO,
            reason: 'لم يتم التوليد التلقائي',
            skipped_by: 'system',
            skipped_by_name: 'النظام (حساب تلقائي)',
            skipped_at: new Date().toISOString()
          });
          totalMissedFound++;
        }
      }
      
      // تحديث القالب إذا وُجدت تواريخ فائتة
      if (missedDates.length > 0) {
        await base44.asServiceRole.entities.AutomatedRequest.update(template.id, {
          skipped_dates: [...existingSkipped, ...missedDates]
        });
        totalUpdated++;
      }
    }
    
    return Response.json({ 
      success: true,
      templatesUpdated: totalUpdated,
      missedDatesFound: totalMissedFound,
      message: `تم تحديث ${totalUpdated} قالب بإجمالي ${totalMissedFound} تاريخ فائت`
    });
    
  } catch (error) {
    console.error('Error calculating missed dates:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});

function calculateNextDate(pattern, currentDate) {
  const date = new Date(currentDate);

  switch (pattern.type) {
    case 'minutely':
      date.setMinutes(date.getMinutes() + (pattern.interval || 1));
      return date;
    case 'hourly':
      date.setHours(date.getHours() + (pattern.interval || 1));
      return date;
    case 'daily':
      date.setDate(date.getDate() + (pattern.interval || 1));
      return date;
    case 'weekly':
      date.setDate(date.getDate() + (7 * (pattern.interval || 1)));
      return date;
    case 'monthly':
      date.setMonth(date.getMonth() + (pattern.interval || 1));
      if (pattern.day_of_month === 0) {
        date.setMonth(date.getMonth() + 1);
        date.setDate(0);
      } else {
        const maxDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
        date.setDate(Math.min(pattern.day_of_month, maxDay));
      }
      return date;
    case 'yearly':
      date.setFullYear(date.getFullYear() + (pattern.interval || 1));
      return date;
    default:
      return date;
  }
}