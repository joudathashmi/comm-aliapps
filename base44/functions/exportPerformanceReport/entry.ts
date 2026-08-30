import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

function formatDate(date) {
  if (!date) return '';
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}/${month}/${day}`;
}

function calculateWorkingMinutes(startDate, endDate, workPeriods) {
  if (!workPeriods || workPeriods.length === 0) return 0;
  
  let totalMinutes = 0;
  let currentDate = new Date(startDate);
  
  while (currentDate < endDate) {
    const dayOfWeek = currentDate.getDay();
    
    for (const period of workPeriods) {
      const workingDays = period.working_days || period.days || [];
      if (workingDays.length === 0) continue;
      
      const isDayIncluded = workingDays.some(day => {
        if (typeof day === 'number') return day === dayOfWeek;
        const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        if (typeof day === 'string') {
          return day.toLowerCase() === dayNames[dayOfWeek] || 
                 day.toLowerCase() === dayNames[dayOfWeek].substring(0, 3) ||
                 day === dayOfWeek.toString();
        }
        return false;
      });
      
      if (!isDayIncluded) continue;
      
      const [startHour, startMinute] = period.start_time.split(':').map(Number);
      const [endHour, endMinute] = period.end_time.split(':').map(Number);
      
      const periodStart = new Date(currentDate);
      periodStart.setHours(startHour, startMinute, 0, 0);
      
      const periodEnd = new Date(currentDate);
      periodEnd.setHours(endHour, endMinute, 0, 0);
      
      const overlapStart = currentDate < periodStart ? periodStart : currentDate;
      const overlapEnd = endDate > periodEnd ? periodEnd : endDate;
      
      if (overlapStart < overlapEnd) {
        totalMinutes += (overlapEnd - overlapStart) / (1000 * 60);
      }
    }
    
    currentDate.setDate(currentDate.getDate() + 1);
    currentDate.setHours(0, 0, 0, 0);
  }
  
  return totalMinutes;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const body = await req.json();
    const filters = body.filters || {};

    const requests = await base44.entities.Request.list();
    const approvals = await base44.entities.Approval.list();
    const approvalSettings = await base44.entities.ApprovalSettings.list();
    const requestTypes = await base44.entities.RequestType.list();
    
    const usersResponse = await base44.functions.invoke('getAllUsers');
    const allUsers = usersResponse.data?.users || [];

    const csvLines = [];
    csvLines.push('المعتمد,البريد الإلكتروني,الرقم الوظيفي,القسم,رقم الطلب,نوع الطلب,تاريخ إنشاء الطلب,المستوى,الحالة,المبلغ,تاريخ وصول الطلب,تاريخ الاعتماد,الحد الزمني,الوقت الكلي,الوقت المحسوب,طريقة الحساب,التقييم,سبب الاستثناء');

    // Loop through all requests first
    requests.forEach(request => {
      const requestType = requestTypes.find(rt => rt.id === request.request_type_id);
      if (!requestType) return;

      // Get all approval settings for this request type
      const requestSettings = approvalSettings
        .filter(s => s.request_type_id === request.request_type_id)
        .filter(s => !s.amount_threshold || request.amount >= s.amount_threshold)
        .sort((a, b) => a.level - b.level);

      requestSettings.forEach(setting => {
        const levelApprovals = approvals.filter(a => 
          a.request_id === request.id && 
          a.level === setting.level
        );

        // If no approval exists for this level yet, create placeholder entries for potential approvers
        if (levelApprovals.length === 0 && setting.approver_user_ids) {
          setting.approver_user_ids.forEach(userId => {
            const usr = allUsers.find(u => u.id === userId);
            if (!usr) return;

            // Determine correct status
            let statusText = 'بإنتظار الوصول';
            let statusForFilter = 'awaiting_arrival';
            if (request.status === 'pending' && setting.level === request.current_level) {
              statusText = 'قيد الانتظار';
              statusForFilter = 'pending';
            }

            // Apply filters
            if (filters.selectedUsers && filters.selectedUsers.length > 0 && !filters.selectedUsers.includes(usr.id)) return;
            if (filters.statuses && filters.statuses.length > 0 && !filters.statuses.includes(statusForFilter)) return;
            if (filters.requestTypes && filters.requestTypes.length > 0 && !filters.requestTypes.includes(request.request_type_id)) return;
            if (filters.companies && filters.companies.length > 0 && requestType && !filters.companies.includes(requestType.company_id)) return;
            if (filters.amountFrom && request.amount < parseFloat(filters.amountFrom)) return;
            if (filters.amountTo && request.amount > parseFloat(filters.amountTo)) return;
            if (filters.dateFrom && request.created_date && new Date(request.created_date) < new Date(filters.dateFrom)) return;
            if (filters.dateTo && request.created_date) {
              const toDate = new Date(filters.dateTo);
              toDate.setHours(23, 59, 59, 999);
              if (new Date(request.created_date) > toDate) return;
            }

            if (filters.timeStatuses && filters.timeStatuses.length > 0 && !filters.timeStatuses.includes('in_progress')) return;

            const formatTime = (mins) => {
              if (!mins || mins === 0) return '-';
              const h = Math.floor(mins / 60);
              const m = Math.floor(mins % 60);
              return `${h}س ${m}د`;
            };

            csvLines.push(`${usr.display_name || usr.email || '-'},${usr.email || '-'},${usr.employee_number || '-'},${usr.department || '-'},${request.request_number || '-'},${requestType?.type_name_ar || '-'},${formatDate(request.created_date)},${setting.level},${statusText},${request.amount || 0},-,-,${formatTime(setting.time_limit_minutes)},-,-,-,${statusText === 'قيد الانتظار' ? 'جاري' : 'بإنتظار الوصول'},-`);
          });
        }

        // Process existing approvals
        levelApprovals.forEach(approval => {
          const usr = allUsers.find(u => u.email === approval.approver_email);
          if (!usr) return;

          // Apply filters
          if (filters.selectedUsers && filters.selectedUsers.length > 0 && !filters.selectedUsers.includes(usr.id)) return;
          if (filters.dateFrom && approval.start_date && new Date(approval.start_date) < new Date(filters.dateFrom)) return;
          if (filters.dateTo && approval.start_date) {
            const toDate = new Date(filters.dateTo);
            toDate.setHours(23, 59, 59, 999);
            if (new Date(approval.start_date) > toDate) return;
          }
          if (filters.statuses && filters.statuses.length > 0 && !filters.statuses.includes(approval.status)) return;
          if (filters.requestTypes && filters.requestTypes.length > 0 && !filters.requestTypes.includes(request.request_type_id)) return;
          if (filters.companies && filters.companies.length > 0 && requestType && !filters.companies.includes(requestType.company_id)) return;
          if (filters.amountFrom && request.amount < parseFloat(filters.amountFrom)) return;
          if (filters.amountTo && request.amount > parseFloat(filters.amountTo)) return;

          let processingMinutes = 0;
          let calculatedMinutes = 0;
          let isDelayed = false;
          let calculationMethod = '-';

          if (approval.start_date && approval.end_date) {
            const start = new Date(approval.start_date);
            const end = new Date(approval.end_date);
            processingMinutes = (end - start) / (1000 * 60);

            if (setting && setting.time_limit_minutes) {
              if (filters.considerWorkingHours !== false && usr.work_periods && usr.work_periods.length > 0) {
                calculatedMinutes = calculateWorkingMinutes(start, end, usr.work_periods);
                calculationMethod = calculatedMinutes === 0 ? 'خارج أوقات العمل' : 'أوقات العمل';
              } else {
                calculatedMinutes = processingMinutes;
                calculationMethod = filters.considerWorkingHours === false ? 
                  'الوقت الكلي (24 ساعة)' : 'الوقت الكلي (لا توجد فترات عمل)';
              }

              if (calculatedMinutes > setting.time_limit_minutes) {
                isDelayed = true;
              }
            } else {
              calculatedMinutes = processingMinutes;
            }
          }

          if (filters.timeStatuses && filters.timeStatuses.length > 0) {
            let matches = false;
            if (filters.timeStatuses.includes('in_progress') && (approval.status === 'pending' || approval.status === 'awaiting_arrival')) matches = true;
            if (filters.timeStatuses.includes('on_time') && approval.status === 'approved' && !isDelayed) matches = true;
            if (filters.timeStatuses.includes('delayed') && approval.status === 'approved' && isDelayed && !approval.is_exception) matches = true;
            if (filters.timeStatuses.includes('delayed_exception') && approval.status === 'approved' && isDelayed && approval.is_exception) matches = true;
            if (!matches) return;
          }

          const formatTime = (mins) => {
            if (!mins || mins === 0) return '-';
            const h = Math.floor(mins / 60);
            const m = Math.floor(mins % 60);
            return `${h}س ${m}د`;
          };

          const approverName = usr.display_name || usr.email || '-';
          const email = usr.email || '-';
          const empNum = usr.employee_number || '-';
          const dept = usr.department || '-';
          const reqNum = request.request_number || '-';
          const reqType = requestType?.type_name_ar || '-';
          const created = formatDate(request.created_date);
          const level = approval.level || '-';
          const status = approval.status === 'pending' ? 'قيد الانتظار' : 
                        approval.status === 'awaiting_arrival' ? 'بإنتظار الوصول' :
                        approval.status === 'approved' ? 'معتمد' : 'مرفوض';
          const amount = request.amount || 0;
          const start = formatDate(approval.start_date);
          const end = formatDate(approval.end_date);
          const limit = formatTime(setting.time_limit_minutes);
          const procTime = formatTime(processingMinutes);
          const calcTime = formatTime(calculatedMinutes);
          const method = calculationMethod;
          const evaluation = approval.status === 'approved' ? (approval.is_exception ? 'متأخر مستثنى' : isDelayed ? 'متأخر' : 'في الوقت') : 
                           approval.status === 'pending' ? 'جاري' : 'بإنتظار الوصول';
          const exception = approval.exception_reason || '-';

          csvLines.push(`${approverName},${email},${empNum},${dept},${reqNum},${reqType},${created},${level},${status},${amount},${start},${end},${limit},${procTime},${calcTime},${method},${evaluation},${exception}`);
        });
      });
    });

    const csv = '\uFEFF' + csvLines.join('\n');

    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename=performance-report-${Date.now()}.csv`
      }
    });

  } catch (error) {
    console.error('Export error:', error);
    return new Response(JSON.stringify({ error: error.message }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
});