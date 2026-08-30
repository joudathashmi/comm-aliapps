import React from 'react';

/**
 * مكوّن عرض التاريخ للوارد: يوم/شهر/سنة على اليمين ثم الوقت (يمنع إعادة ترتيب bidi)
 */
export function InboxDateDisplay({ date, className }) {
  if (!date) return null;
  try {
    let d;
    if (date instanceof Date) {
      d = date;
    } else {
      let dateStr = date;
      if (typeof date === 'string' && !dateStr.endsWith('Z') && !dateStr.includes('+')) {
        dateStr = dateStr + 'Z';
      }
      d = new Date(dateStr);
    }
    if (isNaN(d.getTime())) return null;
    const opts = {
      timeZone: 'Asia/Riyadh',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    };
    const parts = new Intl.DateTimeFormat('en-US', opts).formatToParts(d);
    const get = (t) => (parts.find(p => p.type === t) || {}).value;
    const period = get('dayPeriod') === 'AM' ? 'ص' : 'م';
    const y = get('year'), m = get('month'), dd = get('day'), h = get('hour'), mi = get('minute'), s = get('second');
    return (
      <span dir="rtl" className={`inline-flex items-center gap-1 whitespace-nowrap ${className || ''}`}>
        <span dir="ltr">{y}/{m}/{dd}</span>
        <span className="text-gray-300">-</span>
        <span dir="ltr">{h}:{mi}:{s}</span>
        <span>{period}</span>
      </span>
    );
  } catch (e) {
    return null;
  }
}

/**
 * Format date to YYYY/MM/DD format (Saudi Arabia timezone)
 */
export function formatDate(dateInput) {
  if (!dateInput) return '';
  
  try {
    let date;
    
    // إذا كان dateInput هو Date object بالفعل، نستخدمه مباشرة
    if (dateInput instanceof Date) {
      date = dateInput;
    } else {
      // التأكد من أن التاريخ يُفسر كـ UTC صراحة
      let dateStr = dateInput;
      if (typeof dateInput === 'string' && !dateInput.endsWith('Z') && !dateInput.includes('+')) {
        dateStr = dateInput + 'Z'; // إضافة Z لضمان التفسير كـ UTC
      }
      date = new Date(dateStr);
    }
    
    if (isNaN(date.getTime())) {
      console.error('Invalid date:', dateInput);
      return '';
    }
    
    // التحويل إلى التوقيت السعودي
    const options = {
      timeZone: 'Asia/Riyadh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    };
    
    const formatter = new Intl.DateTimeFormat('en-US', options);
    const parts = formatter.formatToParts(date);
    
    const year = parts.find(p => p.type === 'year').value;
    const month = parts.find(p => p.type === 'month').value;
    const day = parts.find(p => p.type === 'day').value;
    
    return `${year}/${month}/${day}`;
  } catch (error) {
    console.error('Error formatting date:', error, dateInput);
    return '';
  }
}

/**
 * Format date and time to YYYY/MM/DD - HH:MM:SS ص/م format (Saudi Arabia timezone)
 */
export function formatDateTime(dateInput) {
  if (!dateInput) return '';
  
  try {
    let date;
    
    // إذا كان dateInput هو Date object بالفعل، نستخدمه مباشرة
    if (dateInput instanceof Date) {
      date = dateInput;
    } else {
      // التأكد من أن التاريخ يُفسر كـ UTC صراحة
      let dateStr = dateInput;
      if (typeof dateInput === 'string' && !dateInput.endsWith('Z') && !dateInput.includes('+')) {
        dateStr = dateInput + 'Z'; // إضافة Z لضمان التفسير كـ UTC
      }
      date = new Date(dateStr);
    }
    
    if (isNaN(date.getTime())) {
      console.error('Invalid date:', dateInput);
      return '';
    }
    
    // التحويل إلى التوقيت السعودي باستخدام Intl
    const options = {
      timeZone: 'Asia/Riyadh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    };
    
    const formatter = new Intl.DateTimeFormat('en-US', options);
    const parts = formatter.formatToParts(date);
    
    const year = parts.find(p => p.type === 'year').value;
    const month = parts.find(p => p.type === 'month').value;
    const day = parts.find(p => p.type === 'day').value;
    const hour = parts.find(p => p.type === 'hour').value;
    const minute = parts.find(p => p.type === 'minute').value;
    const second = parts.find(p => p.type === 'second').value;
    const dayPeriod = parts.find(p => p.type === 'dayPeriod').value;
    
    const period = dayPeriod === 'AM' ? 'ص' : 'م';
    
    // عزل bidi لضمان ظهور ص/م في أقصى اليسار في سياق RTL
    // النتيجة المرئية: ص HH:MM:SS - YYYY/MM/DD
    const LRI = '\u2066';
    const PDI = '\u2069';
    return `${LRI}${year}/${month}/${day}${PDI} - ${LRI}${hour}:${minute}:${second}${PDI} ${period}`;
  } catch (error) {
    console.error('Error formatting datetime:', error, dateInput);
    return '';
  }
}

/**
 * حساب حالة تاريخ الاستحقاق مع اللون والنص المناسب
 */
export function getDueDateStatus(task, settings, taskStatuses = []) {
  if (!task.due_date) {
    return null;
  }

  // إيقاف العداد إذا أنهى المنفذ المهمة (executor_completed_date موجود)
  if (task.executor_completed_date) {
    return null;
  }

  // إيقاف العداد إذا كانت المهمة مكتملة نهائياً (completed_date موجود)
  if (task.completed_date) {
    return null;
  }

  // إيقاف العداد إذا كانت الحالة نهائية أو تتطلب مراجعة
  if (taskStatuses && taskStatuses.length > 0 && task.status_id) {
    const currentStatus = taskStatuses.find(s => s.id === task.status_id);
    if (currentStatus && (currentStatus.is_final || currentStatus.requires_assigner_review)) {
      return null;
    }
  }

  const now = new Date();
  const dueDate = new Date(task.due_date);
  const startDate = task.start_date ? new Date(task.start_date) : task.created_date ? new Date(task.created_date) : now;

  // حساب الفرق بالميلي ثانية
  const diffMs = dueDate - now;
  const totalDuration = dueDate - startDate;
  
  // تحويل الفرق إلى أيام وساعات ودقائق
  const absDiffMs = Math.abs(diffMs);
  const days = Math.floor(absDiffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((absDiffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((absDiffMs % (1000 * 60 * 60)) / (1000 * 60));

  // تنسيق النص
  let timeText = "";
  if (days > 0) timeText += `${days} ي `;
  if (hours > 0 || days > 0) timeText += `${hours} س `;
  timeText += `${minutes} د`;

  // الحصول على الإعدادات
  const greenThreshold = settings?.due_date_green_threshold || 66;
  const orangeThreshold = settings?.due_date_orange_threshold || 33;
  const greenColor = settings?.due_date_green_color || "#16a34a";
  const orangeColor = settings?.due_date_orange_color || "#ea580c";
  const redColor = settings?.due_date_red_color || "#dc2626";

  let status, color;

  if (diffMs < 0) {
    // متأخر
    status = "متأخر";
    color = redColor;
  } else {
    // متبقي - حساب النسبة المئوية من الوقت المتبقي
    const remainingPercentage = totalDuration > 0 ? (diffMs / totalDuration) * 100 : 100;
    
    status = "متبقي";
    if (remainingPercentage > greenThreshold) {
      color = greenColor;
    } else if (remainingPercentage > orangeThreshold) {
      color = orangeColor;
    } else {
      color = redColor;
    }
  }

  const dateTimeFormatted = formatDateTime(task.due_date);

  return {
    status,
    color,
    timeText,
    dateTimeFormatted,
    fullText: `${status} ${timeText}`,
  };
}