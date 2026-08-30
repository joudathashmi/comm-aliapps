import { formatDate, formatDateTime } from "../utils/dateHelpers";
import { getUserDisplayName } from "../utils/userHelpers";

const printStatusBackgroundColors = {
  draft: "#f3f4f6",
  automated_generated: "#f3e8ff",
  pending: "#fff3e0",
  rejected: "#fee2e2",
  cancelled: "#f3f4f6",
  financially_executed: "#dbeafe",
  invoice_uploaded: "#e0e7ff",
  accounting_recorded: "#f3e8ff",
  completed: "#ccfbf1",
  returned_for_edit: "#fff7ed"
};

const statusLabels = {
  draft: "مسودة",
  automated_generated: "طلب آلي يحتاج تأكيد",
  pending: "قيد الاعتماد",
  rejected: "مرفوض",
  cancelled: "ملغي",
  financially_executed: "بإنتظار التنفيذ المالي",
  invoice_uploaded: "إرفاق الفاتورة",
  accounting_recorded: "بإنتظار التقييد المحاسبي",
  completed: "مكتمل",
  returned_for_edit: "معاد للتعديل"
};

export function printRequest({ request, requestType, approvals, relevantSettings, users, customFields, requestDetails, comments }) {
  const printWindow = window.open('', '_blank');

  const approvalsHTML = relevantSettings.map(setting => {
    const matchingApprovals = approvals.filter(a => a.level === setting.level);

    let timeLimitText = '-';
    if (setting.time_limit_minutes) {
      const totalSeconds = setting.time_limit_minutes * 60;
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      timeLimitText = `${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;
    }

    if (matchingApprovals.length > 0) {
      return matchingApprovals.map(approval => {
        const approver = users.find(u => u.id === approval.approver_id || u.email === approval.approver_email);
        const statusText = approval.status === 'approved' ? 'معتمد ✓' : approval.status === 'rejected' ? 'مرفوض ✗' : approval.status === 'cancelled' ? 'ملغي' : approval.status === 'awaiting_arrival' ? 'بإنتظار الوصول' : 'قيد الانتظار';
        const statusColor = approval.status === 'approved' ? '#10b981' : approval.status === 'rejected' ? '#ef4444' : approval.status === 'cancelled' ? '#6b7280' : approval.status === 'awaiting_arrival' ? '#6b7280' : '#f59e0b';

        let totalTimeText = '-';
        if (approval.start_date && approval.end_date) {
          const diffMs = new Date(approval.end_date) - new Date(approval.start_date);
          let totalSeconds = Math.floor(diffMs / 1000);
          const hours = Math.floor(totalSeconds / 3600); totalSeconds %= 3600;
          const minutes = Math.floor(totalSeconds / 60);
          const seconds = totalSeconds % 60;
          totalTimeText = `${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;
        }

        return `<tr>
          <td style="padding:10px;border:1px solid #ddd;text-align:center;">${setting.level}</td>
          <td style="padding:10px;border:1px solid #ddd;">${setting.description || '-'}</td>
          <td style="padding:10px;border:1px solid #ddd;">${getUserDisplayName(approver) || approval.approver_email}</td>
          <td style="padding:10px;border:1px solid #ddd;color:${statusColor};font-weight:bold;">${statusText}</td>
          <td style="padding:10px;border:1px solid #ddd;">${approval.action_date ? formatDateTime(approval.action_date) : '-'}</td>
          <td style="padding:10px;border:1px solid #ddd;text-align:center;font-family:monospace;">${timeLimitText}</td>
          <td style="padding:10px;border:1px solid #ddd;text-align:center;font-family:monospace;">${totalTimeText}</td>
          <td style="padding:10px;border:1px solid #ddd;">${approval.comment || '-'}</td>
        </tr>`;
      }).join('');
    } else {
      const approverNames = (setting.approver_user_ids || []).map(userId => {
        const user = users.find(u => u.id === userId);
        return getUserDisplayName(user) || user?.email || 'غير محدد';
      }).join(' / ');
      return `<tr style="background:#f9fafb;">
        <td style="padding:10px;border:1px solid #ddd;text-align:center;">${setting.level}</td>
        <td style="padding:10px;border:1px solid #ddd;">${setting.description || '-'}</td>
        <td style="padding:10px;border:1px solid #ddd;color:#6b7280;">${approverNames}</td>
        <td style="padding:10px;border:1px solid #ddd;color:#6b7280;font-weight:bold;">بإنتظار الوصول</td>
        <td style="padding:10px;border:1px solid #ddd;">-</td>
        <td style="padding:10px;border:1px solid #ddd;text-align:center;font-family:monospace;">${timeLimitText}</td>
        <td style="padding:10px;border:1px solid #ddd;text-align:center;">-</td>
        <td style="padding:10px;border:1px solid #ddd;">-</td>
      </tr>`;
    }
  }).join('');

  const customFieldsHTML = customFields.map(field => {
    const value = requestDetails[field.id];
    let displayValue = '-';
    if (value !== undefined && value !== null && value !== '') {
      if (field.type === 'checkbox') displayValue = value ? 'نعم' : 'لا';
      else if (field.type === 'date') displayValue = formatDate(value);
      else if (field.type === 'date_range') {
        if (typeof value === 'object' && value !== null && (value.from || value.to)) {
          displayValue = `من ${value.from ? formatDate(value.from) : '---'} إلى ${value.to ? formatDate(value.to) : '---'}`;
        }
      } else if (field.type === 'number') displayValue = value.toLocaleString('ar-SA');
      else displayValue = value;
    }
    return `<tr>
      <td style="padding:8px;border:1px solid #ddd;font-weight:bold;background:#f9f9f9;">${field.label}</td>
      <td style="padding:8px;border:1px solid #ddd;">${displayValue}</td>
    </tr>`;
  }).join('');

  const htmlContent = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head><meta charset="UTF-8"><title>طلب رقم: ${request.request_number}</title>
<style>
  body{font-family:'Arial',sans-serif;direction:rtl;text-align:right;padding:20px;color:#333;line-height:1.6;}
  .header{text-align:center;margin-bottom:30px;border-bottom:3px solid #1e3a8a;padding-bottom:15px;}
  .header h1{color:#1e3a8a;margin:0;font-size:28px;}
  table{width:100%;border-collapse:collapse;margin-bottom:20px;background-color:#fff;}
  th{background-color:#4472C4;color:white;padding:12px;border:1px solid #ccc;font-weight:bold;text-align:right;}
  td{padding:10px;border:1px solid #eee;vertical-align:top;}
  .section-title{background-color:#e7f3ff;padding:12px;font-weight:bold;font-size:18px;margin-top:30px;margin-bottom:15px;border-right:5px solid #1e3a8a;color:#1e3a8a;}
  .comment-block{background:#f9f9f9;padding:15px;margin-bottom:10px;border-right:4px solid #b0c4de;border-radius:4px;}
  .footer{margin-top:40px;text-align:center;color:#777;font-size:13px;border-top:1px solid #ddd;padding-top:20px;}
</style></head>
<body>
  <div class="header"><h1>نظام الموافقات المالية</h1></div>
  <div class="section-title">المعلومات الأساسية</div>
  <table>
    <tr><td style="font-weight:bold;background:#f9f9f9;width:30%;">نوع الطلب</td><td>${requestType?.type_name_ar || request.request_type}</td></tr>
    <tr><td style="font-weight:bold;background:#f9f9f9;">رقم الطلب</td><td style="font-family:monospace;font-weight:bold;color:#1e3a8a;">${request.request_number}</td></tr>
    <tr><td style="font-weight:bold;background:#f9f9f9;">حالة الطلب</td><td><span style="display:inline-block;padding:5px 15px;border-radius:5px;background:${printStatusBackgroundColors[request.status]||'#f0f0f0'};font-weight:bold;">${statusLabels[request.status]}</span></td></tr>
    <tr><td style="font-weight:bold;background:#f9f9f9;">المبلغ الإجمالي</td><td style="font-size:18px;font-weight:bold;color:#1e3a8a;">${request.amount?.toLocaleString('ar-SA')} ريال</td></tr>
    ${request.supplier_name ? `<tr><td style="font-weight:bold;background:#f9f9f9;">اسم المورد</td><td>${request.supplier_name}</td></tr>` : ''}
    ${request.employee_name ? `<tr><td style="font-weight:bold;background:#f9f9f9;">اسم الموظف</td><td>${request.employee_name}</td></tr>` : ''}
    ${request.purpose ? `<tr><td style="font-weight:bold;background:#f9f9f9;">الغرض</td><td>${request.purpose}</td></tr>` : ''}
    ${request.project ? `<tr><td style="font-weight:bold;background:#f9f9f9;">المشروع</td><td>${request.project}</td></tr>` : ''}
    ${request.branch ? `<tr><td style="font-weight:bold;background:#f9f9f9;">الفرع</td><td>${request.branch}</td></tr>` : ''}
    <tr><td style="font-weight:bold;background:#f9f9f9;">منشئ الطلب</td><td>${request.creator_name || request.created_by || 'يظهر بعد إرسال الطلب للاعتماد'}</td></tr>
    <tr><td style="font-weight:bold;background:#f9f9f9;">تاريخ الإنشاء</td><td>${formatDateTime(request.created_date)}</td></tr>
    ${request.accounting_reference_number ? `<tr><td style="font-weight:bold;background:#f9f9f9;">${request.accounting_document_type||'رقم السند المحاسبي'}</td><td style="font-family:monospace;font-weight:bold;">${request.accounting_reference_number}</td></tr>` : ''}
  </table>
  ${customFields.length > 0 ? `<div class="section-title">معلومات إضافية</div><table>${customFieldsHTML}</table>` : ''}
  ${relevantSettings.length > 0 ? `<div class="section-title">مراحل الاعتماد</div>
  <table><thead><tr>
    <th style="width:5%;">المستوى</th><th style="width:18%;">وصف المستوى</th><th style="width:15%;">المعتمد</th>
    <th style="width:10%;">الحالة</th><th style="width:15%;">التاريخ</th><th style="width:10%;">الحد الزمني</th>
    <th style="width:12%;">الوقت الكلي للإعتماد</th><th style="width:15%;">التعليق</th>
  </tr></thead><tbody>${approvalsHTML}</tbody></table>` : ''}
  ${comments.length > 0 ? `<div class="section-title">التعليقات</div>${comments.map(c=>`<div class="comment-block"><div>${c.created_by} - ${formatDateTime(c.created_date)}</div><div>${c.comment_text}</div></div>`).join('')}` : ''}
  <div class="footer">تم الطباعة بتاريخ: ${formatDateTime(new Date().toISOString())}</div>
</body></html>`;

  printWindow.document.write(htmlContent);
  printWindow.document.close();
  setTimeout(() => printWindow.print(), 500);
}