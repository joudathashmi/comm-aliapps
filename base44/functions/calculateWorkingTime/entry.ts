import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

/**
 * حساب الوقت الفعلي للعمل بين تاريخين مع مراعاة فترات العمل المتعددة
 */
function calculateWorkingMinutes(startDate, endDate, workPeriods) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  let totalMinutes = 0;
  const current = new Date(start);
  
  if (start >= end) return 0;
  
  // فرز الفترات حسب وقت البداية
  const sortedPeriods = workPeriods.map(p => {
    const [startHour, startMin] = p.start_time.split(':').map(Number);
    const [endHour, endMin] = p.end_time.split(':').map(Number);
    return {
      ...p,
      startHour,
      startMin,
      endHour,
      endMin,
      startDecimal: startHour + startMin / 60,
      endDecimal: endHour + endMin / 60
    };
  }).sort((a, b) => a.startDecimal - b.startDecimal);
  
  while (current < end) {
    const dayOfWeek = current.getDay();
    
    // الحصول على فترات العمل لهذا اليوم
    const dayPeriods = sortedPeriods.filter(p => p.days.includes(dayOfWeek));
    
    if (dayPeriods.length > 0) {
      const currentHour = current.getHours();
      const currentMinute = current.getMinutes();
      const currentTime = currentHour + currentMinute / 60;
      
      // البحث عن الفترة المناسبة
      let foundPeriod = false;
      
      for (const period of dayPeriods) {
        if (currentTime >= period.startDecimal && currentTime < period.endDecimal) {
          // نحن ضمن فترة عمل
          const periodEndTime = new Date(current);
          periodEndTime.setHours(period.endHour, period.endMin, 0, 0);
          
          const periodEnd = end < periodEndTime ? end : periodEndTime;
          const minutes = Math.floor((periodEnd - current) / (1000 * 60));
          totalMinutes += minutes;
          
          current.setTime(periodEnd.getTime());
          foundPeriod = true;
          break;
        } else if (currentTime < period.startDecimal) {
          // نحن قبل بداية هذه الفترة، ننتقل إلى بدايتها
          current.setHours(period.startHour, period.startMin, 0, 0);
          foundPeriod = true;
          break;
        }
      }
      
      if (!foundPeriod) {
        // لا توجد فترات متبقية في هذا اليوم، ننتقل إلى اليوم التالي
        current.setDate(current.getDate() + 1);
        current.setHours(0, 0, 0, 0);
      }
    } else {
      // ليس يوم عمل، ننتقل إلى اليوم التالي
      current.setDate(current.getDate() + 1);
      current.setHours(0, 0, 0, 0);
    }
    
    if (current > end) break;
  }
  
  return totalMinutes;
}

/**
 * تنسيق الوقت بصيغة HH:MM:SS
 */
function formatTime(minutes) {
  const hours = Math.floor(minutes / 60);
  const mins = Math.floor(minutes % 60);
  const secs = Math.floor((minutes % 1) * 60);
  
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const body = await req.json();
    const { start_date, end_date, user_id } = body;
    
    if (!start_date || !end_date || !user_id) {
      return Response.json({ 
        error: 'Missing required parameters: start_date, end_date, user_id' 
      }, { status: 400 });
    }
    
    const targetUser = await base44.asServiceRole.entities.User.filter({ id: user_id }).then(users => users[0]);
    
    if (!targetUser) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }
    
    // استخدام work_periods الجديدة أو القيم القديمة للتوافق
    let workPeriods = targetUser.work_periods;
    
    // دعم البيانات القديمة (start_work_hour, end_work_hour, working_days)
    if (!workPeriods || workPeriods.length === 0) {
      const startWorkHour = targetUser.start_work_hour ?? 9;
      const endWorkHour = targetUser.end_work_hour ?? 17;
      const workingDays = targetUser.working_days ?? [0, 1, 2, 3, 4];
      
      workPeriods = [{
        start_time: `${String(startWorkHour).padStart(2, '0')}:00`,
        end_time: `${String(endWorkHour).padStart(2, '0')}:00`,
        days: workingDays
      }];
    }
    
    const workingMinutes = calculateWorkingMinutes(start_date, end_date, workPeriods);
    const totalMinutes = (new Date(end_date) - new Date(start_date)) / (1000 * 60);
    
    return Response.json({
      working_minutes: workingMinutes,
      working_time_formatted: formatTime(workingMinutes),
      total_minutes: totalMinutes,
      total_time_formatted: formatTime(totalMinutes),
      user_work_schedule: {
        work_periods: workPeriods
      }
    });
    
  } catch (error) {
    console.error('Error:', error);
    return Response.json({ 
      error: error.message || 'Internal server error' 
    }, { status: 500 });
  }
});