import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import ExcelJS from 'npm:exceljs@4.4.0';

// Helper functions
function getUserDisplayName(user) {
  if (!user) return 'غير محدد';
  return user.display_name || user.full_name || user.email || 'غير محدد';
}

function formatDate(date) {
  if (!date) return '';
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateTime(date) {
  if (!date) return '';
  const d = new Date(date);
  const datePart = formatDate(d);
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');
  return `${datePart} ${hours}:${minutes}:${seconds}`;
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
    const format = body.format || 'excel';
    const printMode = body.printMode || 'summary';
    const requestIds = body.ids?.split(',').filter(Boolean) || [];

    // جلب الطلبات
    let requests;
    if (requestIds.length > 0) {
      const allRequests = await base44.entities.Request.list();
      requests = allRequests.filter(r => requestIds.includes(r.id));
    } else {
      requests = await base44.entities.Request.list('-created_date');
    }

    // التحقق من صلاحية المستخدم لعرض كل طلب
    const filteredRequests = [];
    for (const req of requests) {
      // الأدمن يرى كل الطلبات
      if (user.role === 'admin') {
        filteredRequests.push(req);
        continue;
      }

      // منشئ الطلب يرى طلبه
      if (req.created_by === user.email) {
        filteredRequests.push(req);
        continue;
      }

      // التحقق من allowed_viewers
      if (req.allowed_viewers && Array.isArray(req.allowed_viewers)) {
        if (req.allowed_viewers.length === 0) continue; // قائمة فارغة = لا أحد
        if (!req.allowed_viewers.includes(user.email)) continue; // غير موجود في القائمة
      }

      // المعتمد الذي لديه سجل موافقة فعلي على الطلب
      const approvals = await base44.entities.Approval.filter({ request_id: req.id });
      const userApprovals = approvals.filter(a => a.approver_email === user.email);
      if (userApprovals.length > 0) {
        filteredRequests.push(req);
        continue;
      }
    }
    requests = filteredRequests;

    // جلب أنواع الطلبات
    const requestTypes = await base44.entities.RequestType.list();
    const typeLabels = {};
    requestTypes.forEach(type => {
      typeLabels[type.type_key] = type.type_name_ar;
    });

    const statusLabels = {
      draft: "مسودة",
      returned_for_edit: "مُعادة للتعديل",
      pending: "قيد الانتظار",
      rejected: "مرفوض",
      cancelled: "ملغي",
      financially_executed: "بإنتظار التنفيذ المالي",
      accounting_recorded: "بإنتظار التقييد المحاسبي",
      completed: "مكتمل"
    };

    const printStatusBackgroundColors = {
      draft: "#f3f4f6",
      pending: "#fff3e0",
      rejected: "#fee2e2",
      cancelled: "#f3f4f6",
      financially_executed: "#dbeafe",
      accounting_recorded: "#f3e8ff",
      completed: "#ccfbf1",
      returned_for_edit: "#fff7ed"
    };

    if (format === 'excel') {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('الطلبات المالية', {
        properties: { defaultRowHeight: 20 },
        views: [{ rightToLeft: true }]
      });

      worksheet.columns = [
        { header: 'رقم الطلب', key: 'request_number', width: 20 },
        { header: 'نوع الطلب', key: 'request_type', width: 25 },
        { header: 'الحالة', key: 'status', width: 25 },
        { header: 'المبلغ', key: 'amount', width: 18 },
        { header: 'المورد', key: 'supplier_name', width: 25 },
        { header: 'الموظف', key: 'employee_name', width: 25 },
        { header: 'المنشئ', key: 'created_by', width: 30 },
        { header: 'اسم المنشئ', key: 'creator_name', width: 25 },
        { header: 'رقم الجوال', key: 'creator_phone', width: 20 },
        { header: 'تاريخ الإنشاء', key: 'created_date', width: 20 },
        { header: 'تاريخ التحديث', key: 'updated_date', width: 20 },
        { header: 'الغرض', key: 'purpose', width: 35 },
        { header: 'المشروع', key: 'project', width: 25 },
        { header: 'الفرع', key: 'branch', width: 20 },
        { header: 'رقم الفاتورة', key: 'invoice_number', width: 20 },
        { header: 'طريقة الدفع', key: 'payment_method', width: 20 },
        { header: 'تاريخ الاستحقاق', key: 'due_date', width: 20 },
        { header: 'المستوى الحالي', key: 'current_level', width: 15 },
        { header: 'رقم السند', key: 'accounting_reference_number', width: 25 },
        { header: 'نوع الوثيقة', key: 'accounting_document_type', width: 25 },
      ];

      const headerRow = worksheet.getRow(1);
      headerRow.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF4472C4' }
      };
      headerRow.alignment = { horizontal: 'center', vertical: 'middle' };
      headerRow.height = 25;

      requests.forEach(req => {
        const row = worksheet.addRow({
          request_number: req.request_number || '-',
          request_type: typeLabels[req.request_type] || req.request_type || '-',
          status: statusLabels[req.status] || req.status || '-',
          amount: req.amount || 0,
          supplier_name: req.supplier_name || '-',
          employee_name: req.employee_name || '-',
          created_by: req.created_by || '-',
          creator_name: req.creator_name || '-',
          creator_phone: req.creator_phone || '-',
          created_date: formatDate(req.created_date) || '-',
          updated_date: formatDate(req.updated_date) || '-',
          purpose: req.purpose || '-',
          project: req.project || '-',
          branch: req.branch || '-',
          invoice_number: req.invoice_number || '-',
          payment_method: req.payment_method || '-',
          due_date: formatDate(req.due_date) || '-',
          current_level: req.current_level !== undefined ? req.current_level : '-',
          accounting_reference_number: req.accounting_reference_number || '-',
          accounting_document_type: req.accounting_document_type || '-',
        });
        
        row.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
      });

      worksheet.eachRow((row, rowNumber) => {
        row.eachCell(cell => {
          cell.border = {
            top: { style: 'thin', color: { argb: 'FF000000' } },
            left: { style: 'thin', color: { argb: 'FF000000' } },
            bottom: { style: 'thin', color: { argb: 'FF000000' } },
            right: { style: 'thin', color: { argb: 'FF000000' } }
          };
        });
      });

      const totalRow = worksheet.addRow({
        request_number: '',
        request_type: '',
        status: 'الإجمالي',
        amount: requests.reduce((sum, req) => sum + (req.amount || 0), 0),
      });

      totalRow.font = { bold: true, size: 12 };
      totalRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE7E6E6' }
      };
      totalRow.alignment = { horizontal: 'center', vertical: 'middle' };

      const buffer = await workbook.xlsx.writeBuffer();

      return new Response(buffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename=requests-${Date.now()}.xlsx`,
          'Content-Length': buffer.byteLength.toString()
        }
      });
    } else if (format === 'pdf') {
      if (printMode === 'summary') {
        const htmlContent = `
          <!DOCTYPE html>
          <html dir="rtl" lang="ar">
          <head>
            <meta charset="UTF-8">
            <style>
              body {
                font-family: 'Arial', sans-serif;
                direction: rtl;
                text-align: right;
              }
              h1 {
                text-align: center;
                color: #1e3a8a;
                margin-bottom: 10px;
              }
              .info {
                text-align: center;
                color: #666;
                margin-bottom: 20px;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 20px;
                font-size: 11px;
              }
              th {
                background-color: #4472C4;
                color: white;
                padding: 10px;
                border: 1px solid #ddd;
                font-weight: bold;
              }
              td {
                padding: 8px;
                border: 1px solid #ddd;
              }
              tr:nth-child(even) {
                background-color: #f9f9f9;
              }
              .total-row {
                background-color: #E7E6E6;
                font-weight: bold;
              }
            </style>
          </head>
          <body>
            <h1>تقرير الطلبات المالية</h1>
            <div class="info">
              <p>تاريخ التقرير: ${formatDate(new Date())}</p>
              <p>عدد الطلبات: ${requests.length}</p>
            </div>
            <table>
              <thead>
                <tr>
                  <th>رقم الطلب</th>
                  <th>النوع</th>
                  <th>الحالة</th>
                  <th>المبلغ</th>
                  <th>التفاصيل</th>
                  <th>المنشئ</th>
                  <th>التاريخ</th>
                </tr>
              </thead>
              <tbody>
                ${requests.map(req => `
                  <tr>
                    <td>${req.request_number || '-'}</td>
                    <td>${typeLabels[req.request_type] || req.request_type || '-'}</td>
                    <td>${statusLabels[req.status] || req.status || '-'}</td>
                    <td>${(req.amount || 0).toLocaleString('ar-SA')} ريال</td>
                    <td>${req.supplier_name || req.employee_name || '-'}</td>
                    <td>${req.creator_name || req.created_by || '-'}</td>
                    <td>${req.created_date ? formatDate(req.created_date) : '-'}</td>
                  </tr>
                `).join('')}
                <tr class="total-row">
                  <td colspan="3" style="text-align: center;">الإجمالي</td>
                  <td>${requests.reduce((sum, req) => sum + (req.amount || 0), 0).toLocaleString('ar-SA')} ريال</td>
                  <td colspan="3"></td>
                </tr>
              </tbody>
            </table>
          </body>
          </html>
        `;

        return new Response(htmlContent, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Disposition': `inline; filename=requests-summary-${Date.now()}.html`
          }
        });
      } else {
        // جلب البيانات الإضافية للطباعة التفصيلية
        const allApprovalSettings = await base44.entities.ApprovalSettings.list();
        const allApprovals = await base44.entities.Approval.list();
        const allUsers = (await base44.functions.invoke('getAllUsers'))?.data?.users || [];
        const allComments = await base44.entities.Comment.list();

        const requestDetailsHTML = requests.map((request, index) => {
          const isLastRequest = index === requests.length - 1;
          const pageBreakStyle = isLastRequest ? '' : 'page-break-after: always;';
          
          const requestType = requestTypes.find(rt => rt.id === request.request_type_id);
          const approvalSettings = allApprovalSettings
            .filter(s => s.request_type_id === request.request_type_id)
            .filter(s => !s.amount_threshold || request.amount >= s.amount_threshold)
            .sort((a, b) => a.level - b.level);

          const approvals = allApprovals.filter(a => a.request_id === request.id);
          const comments = allComments.filter(c => c.request_id === request.id).sort((a, b) => 
            new Date(b.created_date).getTime() - new Date(a.created_date).getTime()
          );

          const customFields = requestType?.form_fields || [];
          const requestDetails = request.details || {};

          // بناء HTML لمراحل الاعتماد
          const approvalsHTML = approvalSettings.map(setting => {
            const matchingApprovals = approvals.filter(a => a.level === setting.level);
            
            let timeLimitText = '-';
            if (setting.time_limit_minutes) {
              const totalSeconds = setting.time_limit_minutes * 60;
              const hours = Math.floor(totalSeconds / 3600);
              const minutes = Math.floor((totalSeconds % 3600) / 60);
              const seconds = totalSeconds % 60;
              
              const hh = String(hours).padStart(2, '0');
              const mm = String(minutes).padStart(2, '0');
              const ss = String(seconds).padStart(2, '0');
              
              timeLimitText = `${hh}:${mm}:${ss}`;
            }
            
            if (matchingApprovals.length > 0) {
              return matchingApprovals.map(approval => {
                const approver = allUsers.find(u => u.id === approval.approver_id || u.email === approval.approver_email);
                const statusText = approval.status === 'approved' ? 'معتمد ✓' : approval.status === 'rejected' ? 'مرفوض ✗' : approval.status === 'cancelled' ? 'ملغي' : approval.status === 'awaiting_arrival' ? 'بإنتظار الوصول' : 'قيد الانتظار';
                const statusColor = approval.status === 'approved' ? '#10b981' : approval.status === 'rejected' ? '#ef4444' : approval.status === 'cancelled' ? '#6b7280' : approval.status === 'awaiting_arrival' ? '#6b7280' : '#f59e0b';
                
                let totalTimeText = '-';
                if (approval.start_date && approval.end_date) {
                  const startDate = new Date(approval.start_date);
                  const endDate = new Date(approval.end_date);
                  const diffMs = endDate - startDate;
                  
                  let totalSeconds = Math.floor(diffMs / 1000);
                  const hours = Math.floor(totalSeconds / 3600);
                  totalSeconds %= 3600;
                  const minutes = Math.floor(totalSeconds / 60);
                  const seconds = totalSeconds % 60;
                  
                  const hh = String(hours).padStart(2, '0');
                  const mm = String(minutes).padStart(2, '0');
                  const ss = String(seconds).padStart(2, '0');
                  
                  totalTimeText = `${hh}:${mm}:${ss}`;
                }

                return `
                  <tr>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center;">${setting.level}</td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${setting.description || '-'}</td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${getUserDisplayName(approver) || approval.approver_email}</td>
                    <td style="padding: 10px; border: 1px solid #ddd; color: ${statusColor}; font-weight: bold;">${statusText}</td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${approval.action_date ? formatDateTime(approval.action_date) : '-'}</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; font-family: monospace;">${timeLimitText}</td>
                    <td style="padding: 10px; border: 1px solid #ddd; text-align: center; font-family: monospace;">${totalTimeText}</td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${approval.comment || '-'}</td>
                  </tr>
                `;
              }).join('');
            } else {
              const approverNames = (setting.approver_user_ids || [])
                .map(userId => {
                  const user = allUsers.find(u => u.id === userId);
                  return getUserDisplayName(user);
                })
                .join(' / ');
              
              return `
                <tr style="background: #f9fafb;">
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center;">${setting.level}</td>
                  <td style="padding: 10px; border: 1px solid #ddd;">${setting.description || '-'}</td>
                  <td style="padding: 10px; border: 1px solid #ddd; color: #6b7280;">${approverNames}</td>
                  <td style="padding: 10px; border: 1px solid #ddd; color: #6b7280; font-weight: bold;">بإنتظار الوصول</td>
                  <td style="padding: 10px; border: 1px solid #ddd;">-</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; font-family: monospace;">${timeLimitText}</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center;">-</td>
                  <td style="padding: 10px; border: 1px solid #ddd;">-</td>
                </tr>
              `;
            }
          }).join('');

          // بناء HTML للحقول المخصصة
          const customFieldsHTML = customFields.map(field => {
            const value = requestDetails[field.id];
            let displayValue = '-';
            if (value !== undefined && value !== null && value !== '') {
              if (field.type === 'checkbox') {
                displayValue = value ? 'نعم' : 'لا';
              } else if (field.type === 'date') {
                displayValue = formatDate(value);
              } else if (field.type === 'number') {
                displayValue = value.toLocaleString('ar-SA');
              } else {
                displayValue = value;
              }
            }
            return `
              <tr>
                <td style="padding: 8px; border: 1px solid #ddd; font-weight: bold; background: #f9f9f9;">${field.label}</td>
                <td style="padding: 8px; border: 1px solid #ddd;">${displayValue}</td>
              </tr>
            `;
          }).join('');

          return `
            <div class="request-page" style="${pageBreakStyle}">
              <div class="header">
                <h1>نظام الموافقات المالية</h1>
              </div>

              <div class="section-title">المعلومات الأساسية</div>
              <table>
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9; width: 30%;">نوع الطلب</td>
                  <td>${requestType?.type_name_ar || request.request_type}</td>
                </tr>
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9;">رقم الطلب</td>
                  <td style="font-weight: bold; color: #1e3a8a; font-size: 16px;">${request.request_number}</td>
                </tr>
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9;">حالة الطلب</td>
                  <td>
                    <span style="display: inline-block; padding: 5px 15px; border-radius: 5px; font-size: 14px; font-weight: bold; color: #333; background: ${printStatusBackgroundColors[request.status] || '#f0f0f0'};">
                      ${statusLabels[request.status]}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9;">المبلغ الإجمالي</td>
                  <td style="font-size: 18px; font-weight: bold; color: #1e3a8a;">${request.amount?.toLocaleString('ar-SA')} ريال</td>
                </tr>
                ${request.supplier_name ? `
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9;">اسم المورد</td>
                  <td>${request.supplier_name}</td>
                </tr>` : ''}
                ${request.employee_name ? `
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9;">اسم الموظف</td>
                  <td>${request.employee_name}</td>
                </tr>` : ''}
                ${request.purpose ? `
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9;">الغرض</td>
                  <td>${request.purpose}</td>
                </tr>` : ''}
                ${request.project ? `
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9;">المشروع</td>
                  <td>${request.project}</td>
                </tr>` : ''}
                ${request.branch ? `
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9;">الفرع</td>
                  <td>${request.branch}</td>
                </tr>` : ''}
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9;">منشئ الطلب</td>
                  <td>${request.creator_name || request.created_by}</td>
                </tr>
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9;">تاريخ الإنشاء</td>
                  <td>${formatDateTime(request.created_date)}</td>
                </tr>
                ${request.accounting_reference_number ? `
                <tr>
                  <td style="font-weight: bold; background: #f9f9f9;">${request.accounting_document_type || 'رقم السند المحاسبي'}</td>
                  <td style="font-family: monospace; font-weight: bold;">${request.accounting_reference_number}</td>
                </tr>` : ''}
              </table>

              ${customFields.length > 0 ? `
              <div class="section-title">معلومات إضافية</div>
              <table>
                ${customFieldsHTML}
              </table>
              ` : ''}

              ${approvalSettings.length > 0 ? `
              <div class="section-title">مراحل الاعتماد</div>
              <table>
                <thead>
                  <tr>
                    <th style="width: 5%;">المستوى</th>
                    <th style="width: 18%;">وصف المستوى</th>
                    <th style="width: 15%;">المعتمد</th>
                    <th style="width: 10%;">الحالة</th>
                    <th style="width: 15%;">التاريخ</th>
                    <th style="width: 10%;">الحد الزمني</th>
                    <th style="width: 12%;">الوقت الكلي للإعتماد</th>
                    <th style="width: 15%;">التعليق</th>
                  </tr>
                </thead>
                <tbody>
                  ${approvalsHTML}
                </tbody>
              </table>
              ` : ''}

              ${comments.length > 0 ? `
              <div class="section-title">التعليقات</div>
              ${comments.map(c => `
                <div class="comment-block">
                  <div>${c.created_by} - ${formatDateTime(c.created_date)}</div>
                  <div>${c.comment_text}</div>
                </div>
              `).join('')}
              ` : ''}

              <div class="footer">
                تم الطباعة بتاريخ: ${formatDateTime(new Date())}
              </div>
            </div>
          `;
        }).join('');

        const htmlContent = `
          <!DOCTYPE html>
          <html dir="rtl" lang="ar">
          <head>
            <meta charset="UTF-8">
            <title>الطلبات المالية - طباعة تفصيلية</title>
            <style>
              body {
                font-family: 'Arial', sans-serif;
                direction: rtl;
                text-align: right;
                padding: 20px;
                color: #333;
                line-height: 1.6;
              }
              .request-page {
                min-height: 100vh;
              }
              .header {
                text-align: center;
                margin-bottom: 30px;
                border-bottom: 3px solid #1e3a8a;
                padding-bottom: 15px;
              }
              .header h1 {
                color: #1e3a8a;
                margin: 0;
                font-size: 28px;
              }
              .status-badge {
                display: inline-block;
                padding: 5px 15px;
                border-radius: 5px;
                font-size: 14px;
                font-weight: bold;
                color: #333;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 20px;
                background-color: #fff;
                box-shadow: 0 0 5px rgba(0,0,0,0.05);
              }
              th {
                background-color: #4472C4;
                color: white;
                padding: 12px;
                border: 1px solid #ccc;
                font-weight: bold;
                text-align: right;
              }
              td {
                padding: 10px;
                border: 1px solid #eee;
                vertical-align: top;
              }
              .section-title {
                background-color: #e7f3ff;
                padding: 12px;
                font-weight: bold;
                font-size: 18px;
                margin-top: 30px;
                margin-bottom: 15px;
                border-right: 5px solid #1e3a8a;
                color: #1e3a8a;
              }
              .comment-block {
                background: #f9f9f9; 
                padding: 15px; 
                margin-bottom: 10px; 
                border-right: 4px solid #b0c4de;
                border-radius: 4px;
              }
              .comment-block div:first-child {
                font-weight: bold; 
                margin-bottom: 8px; 
                color: #444;
              }
              .comment-block div:last-child {
                color: #555;
              }
              .footer {
                margin-top: 40px; 
                text-align: center; 
                color: #777; 
                font-size: 13px; 
                border-top: 1px solid #ddd; 
                padding-top: 20px;
              }
              @media print {
                body { padding: 0; margin: 0; font-size: 11pt; }
                .request-page { padding: 20px 10px; }
                .header { border-bottom: 2px solid #1e3a8a; padding-bottom: 10px; margin-bottom: 20px; }
                .header h1 { font-size: 24px; }
                .section-title { font-size: 16px; padding: 10px; margin-top: 25px; margin-bottom: 10px; border-right: 3px solid #1e3a8a; }
                table { margin-bottom: 15px; }
                th, td { padding: 8px; }
                .comment-block { padding: 10px; margin-bottom: 8px; }
                .footer { margin-top: 30px; padding-top: 15px; font-size: 10pt; }
              }
            </style>
          </head>
          <body>
            ${requestDetailsHTML}
          </body>
          </html>
        `;

        return new Response(htmlContent, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Disposition': `inline; filename=requests-detailed-${Date.now()}.html`
          }
        });
      }
    } else {
      return new Response(JSON.stringify({ error: 'Invalid format' }), { 
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  } catch (error) {
    console.error('Export error:', error);
    return new Response(JSON.stringify({ error: error.message, stack: error.stack }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
});