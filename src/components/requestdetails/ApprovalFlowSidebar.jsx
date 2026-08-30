import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { CheckCircle, XCircle, Clock, DollarSign, Users, ArrowDown, Timer, Banknote, FileCheck, UserPlus, AlertTriangle, Info, Eye, Shield, Upload } from "lucide-react";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import { formatDateTime } from "@/components/utils/dateHelpers";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export default function ApprovalFlowSidebar({ 
  request, 
  approvalSettings, 
  approvals, 
  users,
  canExceptionApprovalLevel,
  onOpenExceptionDialog,
  permissionGroups,
  requestType,
  onOpenConfirmationExceptionDialog,
  currentUser,
  mobileView = false
}) {
  // Filter and sort settings
  let relevantSettings = approvalSettings
    .filter(s => s.request_type_id === request.request_type_id)
    .filter(s => !s.amount_threshold || request.amount >= s.amount_threshold)
    .sort((a, b) => a.level - b.level);

  // إضافة مستوى رفع الفاتورة ديناميكياً إذا كان مطلوباً
  if (request.requires_invoice_upload && requestType?.requires_invoice_upload_before_accounting) {
    const financialLevel = relevantSettings.find(s => s.is_financial_execution_stage);
    const accountingLevel = relevantSettings.find(s => s.is_accounting_entry_stage);
    
    if (financialLevel && accountingLevel) {
      const invoiceUploadLevel = {
        request_type_id: requestType.id,
        level: financialLevel.level + 0.5,
        approver_user_ids: [request.created_by ? users.find(u => u.email === request.created_by)?.id : null].filter(Boolean),
        description: 'رفع الفاتورة النهائية',
        is_financial_execution_stage: false,
        is_accounting_entry_stage: false,
        is_invoice_upload_stage: true,
        notify_approver_on_arrival: true,
        time_limit_minutes: requestType.invoice_upload_time_limit_minutes || 0,
        amount_threshold: 0
      };
      
      relevantSettings.push(invoiceUploadLevel);
      relevantSettings.sort((a, b) => a.level - b.level);
      
      // إعادة ترقيم المستويات
      relevantSettings = relevantSettings.map((s, index) => ({
        ...s,
        level: index + 1
      }));
    }
  }

  const getApproval = (level) => {
    const allApprovalsForLevel = approvals.filter(a => 
      a.level === level && a.status !== 'cancelled'
    );
    
    if (allApprovalsForLevel.length === 0) return null;
    
    const sortedApprovals = [...allApprovalsForLevel].sort((a, b) => {
      const dateA = new Date(a.created_date || a.start_date).getTime();
      const dateB = new Date(b.created_date || b.start_date).getTime();
      return dateB - dateA;
    });
    
    return sortedApprovals[0];
  };

  const getLevelStatus = (level) => {
    const approval = getApproval(level);
    if (!approval) return 'pending';
    return approval.status;
  };

  const isCurrentLevel = (level) => {
    return request.current_level + 1 === level && request.status === 'pending';
  };

  const formatTime = (minutes) => {
    if (!minutes && minutes !== 0) return null;
    
    const totalSeconds = minutes * 60;
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    
    const hh = String(hours).padStart(2, '0');
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    
    return `${hh}:${mm}:${ss}`;
  };

  const calculateLevelDuration = (startDate, endDate) => {
    if (!startDate || !endDate) return null;
    
    const startTimestamp = new Date(startDate).getTime();
    const endTimestamp = new Date(endDate).getTime();
    
    const diffMs = endTimestamp - startTimestamp;
    const totalSeconds = Math.floor(diffMs / 1000);
    
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    
    const hh = String(hours).padStart(2, '0');
    const mm = String(minutes).padStart(2, '0');
    const ss = String(seconds).padStart(2, '0');
    
    return `${hh}:${mm}:${ss}`;
  };

  const calculateWorkingMinutes = (startDate, endDate, workPeriods) => {
    if (!workPeriods || workPeriods.length === 0) {
      return 0;
    }

    const sortedPeriods = [...workPeriods].sort((a, b) => {
      const [aH, aM] = a.start_time.split(':').map(Number);
      const [bH, bM] = b.start_time.split(':').map(Number);
      return (aH * 60 + aM) - (bH * 60 + bM);
    });

    let totalMinutes = 0;
    let currentDate = new Date(startDate);

    while (currentDate < endDate) {
      const dayOfWeek = currentDate.getDay();
      const dayNames = {
        0: 'sunday',
        1: 'monday',
        2: 'tuesday',
        3: 'wednesday',
        4: 'thursday',
        5: 'friday',
        6: 'saturday'
      };
      const dayName = dayNames[dayOfWeek];
      
      for (const period of sortedPeriods) {
        let workingDays = period.working_days || period.days || [];
        
        if (!workingDays || workingDays.length === 0) {
          workingDays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        }
        
        const isDayIncluded = workingDays.some(day => {
          if (typeof day === 'number') {
            return day === dayOfWeek;
          }
          if (typeof day === 'string') {
            return day.toLowerCase() === dayName || 
                   day.toLowerCase() === dayName.substring(0, 3) ||
                   day === dayOfWeek.toString();
          }
          return false;
        });
        
        if (!isDayIncluded) {
          continue;
        }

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
  };

  const formatMinutesToTime = (minutes) => {
    if (!minutes && minutes !== 0) return null;
    
    const totalSeconds = Math.floor(minutes * 60);
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    
    const hh = String(hours).padStart(2, '0');
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    
    return `${hh}:${mm}:${ss}`;
  };

  const isLevelDelayed = (approval, timeLimit) => {
    if (!approval || !timeLimit || !approval.start_date || !approval.end_date) {
      return false;
    }

    const approver = users.find(u => u.email === approval.approver_email);
    const workPeriods = approver?.work_periods || [];
    
    let calculatedMinutes = 0;
    
    if (workPeriods.length > 0) {
      calculatedMinutes = calculateWorkingMinutes(
        new Date(approval.start_date),
        new Date(approval.end_date),
        workPeriods
      );
    } else {
      const diffMs = new Date(approval.end_date) - new Date(approval.start_date);
      calculatedMinutes = diffMs / (1000 * 60);
    }
    
    return calculatedMinutes > timeLimit;
  };

  const approvalLevels = relevantSettings.filter(s => !s.is_financial_execution_stage && !s.is_accounting_entry_stage && !s.is_invoice_upload_stage);
  const financialExecutionLevel = relevantSettings.find(s => s.is_financial_execution_stage);
  const invoiceUploadLevel = relevantSettings.find(s => s.is_invoice_upload_stage);
  const accountingEntryLevel = relevantSettings.find(s => s.is_accounting_entry_stage);

  const renderTimeTooltip = (approval, timeLimit, levelDuration) => {
    const approver = users.find(u => u.email === approval.approver_email);
    const workPeriods = approver?.work_periods || [];
    
    let calculatedMinutes = 0;
    let calculationMethod = '-';
    
    if (workPeriods.length > 0) {
      calculatedMinutes = calculateWorkingMinutes(
        new Date(approval.start_date),
        new Date(approval.end_date),
        workPeriods
      );
      
      if (calculatedMinutes === 0) {
        calculationMethod = 'خارج أوقات العمل';
      } else {
        calculationMethod = 'أوقات العمل';
      }
    } else {
      const diffMs = new Date(approval.end_date) - new Date(approval.start_date);
      calculatedMinutes = diffMs / (1000 * 60);
      calculationMethod = 'الوقت الكلي (لا توجد فترات عمل)';
    }
    
    const calculatedTime = formatMinutesToTime(calculatedMinutes);
    const isDelayed = timeLimit && calculatedMinutes > timeLimit;
    const isException = approval.is_exception || false;
    
    let timeStatusColor = 'text-gray-700';
    let timeStatusBg = 'text-gray-600';
    
    if (approval.status === 'pending') {
      timeStatusColor = 'text-gray-800';
      timeStatusBg = 'text-gray-600';
    } else if (approval.status === 'approved') {
      if (isException) {
        timeStatusColor = 'text-orange-800';
        timeStatusBg = 'text-orange-600';
      } else if (isDelayed) {
        timeStatusColor = 'text-red-800';
        timeStatusBg = 'text-red-600';
      } else {
        timeStatusColor = 'text-green-800';
        timeStatusBg = 'text-green-600';
      }
    }
    
    const requiredTime = timeLimit > 0 ? formatTime(timeLimit) : null;
    
    return (
      <div className="flex items-center gap-1 text-xs">
        <Clock className={`w-3 h-3 ${timeStatusBg}`} />
        <span className={`font-semibold ${timeStatusBg}`}>الوقت المحسوب:</span>
        <span className={`${timeStatusColor} font-bold font-mono`}>{calculatedTime}</span>
        <Tooltip>
          <TooltipTrigger>
            <div className={`w-5 h-5 rounded-full flex items-center justify-center cursor-help ${
              isException ? 'bg-orange-100' : isDelayed ? 'bg-red-100' : 'bg-green-100'
            }`}>
              <Info className={`w-3.5 h-3.5 ${
                isException ? 'text-orange-600' : isDelayed ? 'text-red-600' : 'text-green-600'
              }`} />
            </div>
          </TooltipTrigger>
          <TooltipContent className="max-w-md max-h-[500px] overflow-y-auto text-right" dir="rtl">
            {isException ? (
              <>
                <p className="font-bold text-base mb-3 border-b pb-2 text-orange-900">
                  🔔 طلب مستثنى من حساب التأخير
                </p>
                <div className="space-y-2 text-sm">
                  <div className="bg-orange-50 p-2 rounded border border-orange-200">
                    <p className="text-orange-900 font-semibold mb-1">سبب الاستثناء:</p>
                    <p className="text-orange-800">{approval.exception_reason || 'لم يتم تحديد السبب'}</p>
                  </div>
                  <div className="bg-gray-50 p-2 rounded">
                    <p className="text-gray-700">• <strong>الحد الزمني المسموح:</strong> {requiredTime}</p>
                  </div>
                  <div className="bg-blue-50 p-2 rounded border border-blue-200">
                    <p className="text-blue-900">• <strong>الوقت المحسوب:</strong> {calculatedTime}</p>
                    <p className="text-xs text-blue-700 mt-1">({calculationMethod})</p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="font-bold text-base mb-3 border-b pb-2">
                  {isDelayed ? '⚠️ سبب التأخير:' : '✅ سبب عدم التأخير:'}
                </p>
                <div className="space-y-2 text-sm">
                  <div className="bg-gray-50 p-2 rounded">
                    <p className="text-gray-700">• <strong>الحد الزمني المسموح:</strong> {requiredTime}</p>
                  </div>
                  <div className="bg-blue-50 p-2 rounded border border-blue-200">
                    <p className="text-blue-900">• <strong>الوقت المحسوب (للمحاسبة):</strong> {calculatedTime}</p>
                    <p className="text-xs text-blue-700 mt-1">({calculationMethod})</p>
                  </div>

                  <div className="bg-purple-50 p-3 rounded border border-purple-200 mt-3">
                    <p className="text-purple-900 font-bold mb-2">🧮 كيف تم الحساب؟</p>
                    {calculationMethod === 'خارج أوقات العمل' ? (
                      <div className="text-xs text-purple-800 space-y-2">
                        <div className="bg-white p-2 rounded">
                          <p className="font-semibold text-purple-900 mb-1">📅 الفترة الزمنية:</p>
                          <p>• من: <strong className="text-blue-700">{formatDateTime(approval.start_date)}</strong></p>
                          <p>• إلى: <strong className="text-blue-700">{formatDateTime(approval.end_date)}</strong></p>
                          <p>• المدة الإجمالية: <strong className="text-orange-600">{levelDuration}</strong></p>
                        </div>
                        <div className="bg-white p-2 rounded">
                          <p className="font-semibold text-purple-900 mb-1">⏰ فترات عمل الموظف:</p>
                          {workPeriods.length > 0 ? (
                            workPeriods.map((period, idx) => {
                              const daysMap = {
                                0: 'الأحد', 1: 'الاثنين', 2: 'الثلاثاء', 3: 'الأربعاء', 
                                4: 'الخميس', 5: 'الجمعة', 6: 'السبت',
                                sunday: 'الأحد', monday: 'الاثنين', tuesday: 'الثلاثاء',
                                wednesday: 'الأربعاء', thursday: 'الخميس', friday: 'الجمعة', saturday: 'السبت'
                              };
                              const workingDays = period.working_days || period.days || [];
                              const days = workingDays.map(d => daysMap[d] || daysMap[d.toString()] || d).join('، ');
                              return (
                                <p key={idx}>• {days}: <strong>{period.start_time} - {period.end_time}</strong></p>
                              );
                            })
                          ) : (
                            <p>• لا توجد فترات عمل محددة</p>
                          )}
                        </div>
                        <div className="bg-amber-50 border border-amber-300 p-2 rounded">
                          <p className="font-bold text-amber-900 mb-1">📊 النتيجة:</p>
                          <p>• الفترة بالكامل خارج أوقات عمل الموظف</p>
                          <p className="font-bold text-purple-900 mt-1">→ الوقت المحسوب = <span className="text-green-700">0 دقيقة</span></p>
                        </div>
                      </div>
                    ) : calculationMethod === 'أوقات العمل' ? (
                      <div className="text-xs text-purple-800 space-y-2">
                        <div className="bg-white p-2 rounded">
                          <p className="font-semibold text-purple-900 mb-1">📅 الفترة الزمنية:</p>
                          <p>• من: <strong className="text-blue-700">{formatDateTime(approval.start_date)}</strong></p>
                          <p>• إلى: <strong className="text-blue-700">{formatDateTime(approval.end_date)}</strong></p>
                          <p>• المدة الإجمالية: <strong className="text-orange-600">{levelDuration}</strong></p>
                        </div>
                        <div className="bg-white p-2 rounded">
                          <p className="font-semibold text-purple-900 mb-1">⏰ فترات عمل الموظف:</p>
                          {workPeriods.length > 0 ? (
                            workPeriods.map((period, idx) => {
                              const daysMap = {
                                0: 'الأحد', 1: 'الاثنين', 2: 'الثلاثاء', 3: 'الأربعاء', 
                                4: 'الخميس', 5: 'الجمعة', 6: 'السبت',
                                sunday: 'الأحد', monday: 'الاثنين', tuesday: 'الثلاثاء',
                                wednesday: 'الأربعاء', thursday: 'الخميس', friday: 'الجمعة', saturday: 'السبت'
                              };
                              const workingDays = period.working_days || period.days || [];
                              const days = workingDays.map(d => daysMap[d] || daysMap[d.toString()] || d).join('، ');
                              return (
                                <p key={idx}>• {days}: <strong>{period.start_time} - {period.end_time}</strong></p>
                              );
                            })
                          ) : (
                            <p>• لا توجد فترات عمل محددة</p>
                          )}
                        </div>
                        <div className="bg-blue-50 border border-blue-300 p-2 rounded">
                          <p className="font-bold text-blue-900 mb-1">📊 النتيجة:</p>
                          <p className="font-bold text-purple-900">→ الوقت المحسوب = <span className={isDelayed ? "text-red-700" : "text-green-700"}>{calculatedTime}</span></p>
                        </div>
                      </div>
                    ) : calculationMethod.includes('الوقت الكلي') ? (
                      <div className="text-xs text-purple-800 space-y-2">
                        <div className="bg-white p-2 rounded">
                          <p className="font-semibold text-purple-900 mb-1">📅 الفترة الزمنية:</p>
                          <p>• من: <strong className="text-blue-700">{formatDateTime(approval.start_date)}</strong></p>
                          <p>• إلى: <strong className="text-blue-700">{formatDateTime(approval.end_date)}</strong></p>
                          <p>• المدة الإجمالية: <strong className="text-orange-600">{levelDuration}</strong></p>
                        </div>
                        <div className="bg-white p-2 rounded">
                          <p className="font-semibold text-purple-900 mb-1">⏰ طريقة الحساب:</p>
                          {calculationMethod.includes('لا توجد فترات عمل') ? (
                            <p>• الموظف ليس لديه فترات عمل محددة في النظام</p>
                          ) : (
                            <p>• تم إلغاء احتساب أوقات العمل من الفلاتر</p>
                          )}
                          <p>• تم احتساب الوقت بالكامل (24 ساعة)</p>
                        </div>
                        <div className="bg-blue-50 border border-blue-300 p-2 rounded">
                          <p className="font-bold text-blue-900 mb-1">📊 النتيجة:</p>
                          <p className="font-bold text-purple-900">→ الوقت المحسوب = <span className={isDelayed ? "text-red-700" : "text-green-700"}>{calculatedTime}</span></p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-purple-800">{calculationMethod}</p>
                    )}
                  </div>
                </div>
              </>
            )}
          </TooltipContent>
        </Tooltip>
      </div>
    );
  };

  const renderInvoiceUploadStage = () => {
    if (!invoiceUploadLevel) return null;

    const isCompleted = request.status === 'completed' || request.status === 'accounting_recorded';
    const isCurrent = request.status === 'invoice_uploaded';

    const requiredTime = invoiceUploadLevel.time_limit_minutes > 0 ? formatTime(invoiceUploadLevel.time_limit_minutes) : null;
    const approval = getApproval(invoiceUploadLevel.level);
    
    // الحصول على تاريخ اكتمال التنفيذ المالي (بداية مرحلة رفع الفاتورة)
    const financialApproval = financialExecutionLevel ? getApproval(financialExecutionLevel.level) : null;
    const financialExecutionDate = financialApproval?.action_date || financialApproval?.end_date;
    
    // تاريخ رفع الفاتورة الفعلي
    const invoiceUploadDate = request.details?.final_invoice?.[0]?.uploaded_date || approval?.action_date || approval?.end_date;
    
    let levelDuration = null;
    if (financialExecutionDate && invoiceUploadDate) {
      levelDuration = calculateLevelDuration(financialExecutionDate, invoiceUploadDate);
    }
    
    const showTimeInfo = isCompleted && financialExecutionDate && invoiceUploadDate && (requiredTime || levelDuration);

    return (
      <div>
        <div className="flex justify-center py-1">
          <ArrowDown className="w-5 h-5 text-gray-400" />
        </div>
        <div className={`rounded-2xl border-2 p-3 transition-all ${
          isCurrent 
            ? 'border-indigo-400 bg-indigo-50 shadow-md' 
            : isCompleted 
            ? 'border-green-300 bg-green-50' 
            : 'border-gray-200 bg-gray-50'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                isCurrent 
                  ? 'bg-indigo-500 text-white' 
                  : isCompleted 
                  ? 'bg-green-600 text-white' 
                  : 'bg-gray-400 text-white'
              }`}>
                <Upload className="w-4 h-4" />
              </div>
              <div>
                <p className="font-semibold text-sm text-gray-900">
                  رفع الفاتورة النهائية
                </p>
              </div>
            </div>
            
            {isCompleted && (
              <Badge className="bg-green-600 text-white">
                <CheckCircle className="w-3 h-3 ml-1" />
                تم الرفع
              </Badge>
            )}
            {isCurrent && (
              <Badge className="bg-indigo-500 text-white animate-pulse">
                <Clock className="w-3 h-3 ml-1" />
                الحالي
              </Badge>
            )}
          </div>

          <div className="space-y-1 mb-2">
            <div className="flex items-center gap-1 text-xs text-gray-600">
              <Users className="w-3 h-3" />
              <span className="font-semibold">المسؤول:</span>
            </div>
            <Badge variant="secondary" className="text-xs">
              {request.creator_name || 'منشئ الطلب'}
            </Badge>
          </div>

          {showTimeInfo && (
            <TooltipProvider>
              <div className="space-y-1 mb-2 bg-white/50 rounded p-2 border border-gray-200">
                {requiredTime && (
                  <div className="flex items-center gap-1 text-xs">
                    <Clock className="w-3 h-3 text-blue-600" />
                    <span className="font-semibold text-blue-700">الحد الأقصى لمعالجة الطلب:</span>
                    <span className="text-blue-800 font-bold font-mono">{requiredTime}</span>
                  </div>
                )}
                
                {levelDuration && (
                  <div className="flex items-center gap-1 text-xs">
                    <Timer className="w-3 h-3 text-purple-600" />
                    <span className="font-semibold text-purple-700">الوقت الكلي للاعتماد:</span>
                    <span className="text-purple-800 font-bold font-mono">{levelDuration}</span>
                  </div>
                )}
                
                {financialExecutionDate && invoiceUploadDate && renderTimeTooltip(
                  {
                    ...approval,
                    start_date: financialExecutionDate,
                    end_date: invoiceUploadDate,
                    approver_email: request.details?.final_invoice?.[0]?.uploaded_by || approval?.approver_email || request.created_by
                  }, 
                  invoiceUploadLevel.time_limit_minutes, 
                  levelDuration
                )}
              </div>
            </TooltipProvider>
          )}

          <p className="text-xs text-gray-600 bg-indigo-50 p-2 rounded border border-indigo-200 mt-2">
            يجب رفع الفاتورة النهائية بعد التنفيذ المالي وقبل التقييد المحاسبي
          </p>

          {approval && isCompleted && (
            <div className="mt-2 pt-2 border-t border-gray-200 space-y-2">
              <p className="text-xs text-gray-600">
                <span className="font-semibold">الرافع:</span> {
                  (() => {
                    const uploader = request.details?.final_invoice?.[0]?.uploaded_by 
                      ? users.find(u => u.email === request.details.final_invoice[0].uploaded_by)
                      : users.find(u => u.email === approval.approver_email);
                    return getUserDisplayName(uploader);
                  })()
                }
              </p>
              {invoiceUploadDate && (
                <p className="text-xs text-gray-600">
                  <span className="font-semibold">تاريخ الرفع : </span>
                  <span className="text-gray-500">{formatDateTime(invoiceUploadDate)}</span>
                </p>
              )}
              
              {approval.status === 'approved' && canExceptionApprovalLevel && isLevelDelayed(approval, invoiceUploadLevel.time_limit_minutes) && (
                <div className="mt-2">
                  {approval.is_exception ? (
                    <div className="bg-orange-50 border border-orange-300 rounded p-2">
                      <div className="flex items-center justify-between mb-1">
                        <Badge className="bg-orange-100 text-orange-800 text-xs">
                          <AlertTriangle className="w-3 h-3 ml-1" />
                          مستثنى من حساب التأخير
                        </Badge>
                      </div>
                      <p className="text-xs text-orange-700 mb-2">
                        السبب: {approval.exception_reason}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenExceptionDialog?.(approval)}
                        className="w-full text-xs h-7 border-red-300 text-red-600 hover:bg-red-50"
                      >
                        إزالة الاستثناء
                      </Button>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onOpenExceptionDialog?.(approval)}
                      className="w-full text-xs h-7 border-orange-300 text-orange-600 hover:bg-orange-50"
                    >
                      <AlertTriangle className="w-3 h-3 ml-1" />
                      تعيين كاستثناء
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderFinancialExecutionStage = () => {
    if (!financialExecutionLevel) return null;

    const isCompleted = request.status === 'completed' || request.status === 'accounting_recorded' || request.status === 'invoice_uploaded';
    const isCurrent = request.status === 'financially_executed';

    const requiredTime = financialExecutionLevel.time_limit_minutes > 0 ? formatTime(financialExecutionLevel.time_limit_minutes) : null;
    const approval = getApproval(financialExecutionLevel.level);
    
    // استخدام تاريخ رفع الإيصال المالي إذا لم يكن هناك action_date
    const executionDate = approval?.action_date || request.financial_execution_receipt?.[0]?.uploaded_date;
    
    let levelDuration = null;
    if (approval && approval.start_date && executionDate) {
      levelDuration = calculateLevelDuration(approval.start_date, executionDate);
    }
    
    const showTimeInfo = requiredTime || levelDuration;

    return (
      <div>
        <div className="flex justify-center py-1">
          <ArrowDown className="w-5 h-5 text-gray-400" />
        </div>
        <div className={`rounded-2xl border-2 p-3 transition-all ${
          isCurrent 
            ? 'border-blue-400 bg-blue-50 shadow-md' 
            : isCompleted 
            ? 'border-green-300 bg-green-50' 
            : 'border-gray-200 bg-gray-50'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                isCurrent 
                  ? 'bg-blue-500 text-white' 
                  : isCompleted 
                  ? 'bg-green-600 text-white' 
                  : 'bg-gray-400 text-white'
              }`}>
                <Banknote className="w-4 h-4" />
              </div>
              <div>
                <p className="font-semibold text-sm text-gray-900">
                  التنفيذ المالي
                </p>
              </div>
            </div>
            
            {isCompleted && (
              <Badge className="bg-green-600 text-white">
                <CheckCircle className="w-3 h-3 ml-1" />
                منفذ مالياً
              </Badge>
            )}
            {isCurrent && (
              <Badge className="bg-blue-500 text-white animate-pulse">
                <Clock className="w-3 h-3 ml-1" />
                الحالي
              </Badge>
            )}
          </div>

          <div className="space-y-1 mb-2">
            <div className="flex items-center gap-1 text-xs text-gray-600">
              <Users className="w-3 h-3" />
              <span className="font-semibold">المسؤولون:</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {(financialExecutionLevel.approver_user_ids || []).map(userId => {
                const user = users.find(u => u.id === userId);
                return (
                  <Badge key={userId} variant="secondary" className="text-xs">
                    {getUserDisplayName(user)}
                  </Badge>
                );
              })}
            </div>
          </div>

          {showTimeInfo && approval && approval.start_date && approval.end_date && (
            <TooltipProvider>
              <div className="space-y-1 mb-2 bg-white/50 rounded p-2 border border-gray-200">
                {requiredTime && (
                  <div className="flex items-center gap-1 text-xs">
                    <Clock className="w-3 h-3 text-blue-600" />
                    <span className="font-semibold text-blue-700">الحد الأقصى لمعالجة الطلب:</span>
                    <span className="text-blue-800 font-bold font-mono">{requiredTime}</span>
                  </div>
                )}
                
                {levelDuration && (
                  <div className="flex items-center gap-1 text-xs">
                    <Timer className="w-3 h-3 text-purple-600" />
                    <span className="font-semibold text-purple-700">الوقت الكلي للاعتماد:</span>
                    <span className="text-purple-800 font-bold font-mono">{levelDuration}</span>
                  </div>
                )}
                
                {renderTimeTooltip(approval, financialExecutionLevel.time_limit_minutes, levelDuration)}
              </div>
            </TooltipProvider>
          )}

          {financialExecutionLevel.description && (
            <p className="text-xs text-gray-600 mt-2">
              {financialExecutionLevel.description}
            </p>
          )}

          {approval && (
            <div className="mt-2 pt-2 border-t border-gray-200 space-y-2">
              <p className="text-xs text-gray-600">
                <span className="font-semibold">المنفذ:</span> {
                  (() => {
                    const executor = request.financial_execution_receipt?.[0]?.uploaded_by 
                      ? users.find(u => u.email === request.financial_execution_receipt[0].uploaded_by)
                      : users.find(u => u.email === approval.approver_email);
                    return getUserDisplayName(executor);
                  })()
                }
              </p>
              {approval.comment && (
                <p className="text-xs text-red-600 mt-1">
                  <span className="font-semibold">التعليق:</span> {approval.comment}
                </p>
              )}
              {executionDate && (
                <p className="text-xs text-gray-600">
                  <span className="font-semibold">تاريخ التنفيذ : </span>
                  <span className="text-gray-500">{formatDateTime(executionDate)}</span>
                </p>
              )}
              
              {approval.status === 'approved' && canExceptionApprovalLevel && isLevelDelayed(approval, financialExecutionLevel.time_limit_minutes) && (
                <div className="mt-2">
                  {approval.is_exception ? (
                    <div className="bg-orange-50 border border-orange-300 rounded p-2">
                      <div className="flex items-center justify-between mb-1">
                        <Badge className="bg-orange-100 text-orange-800 text-xs">
                          <AlertTriangle className="w-3 h-3 ml-1" />
                          مستثنى من حساب التأخير
                        </Badge>
                      </div>
                      <p className="text-xs text-orange-700 mb-2">
                        السبب: {approval.exception_reason}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenExceptionDialog?.(approval)}
                        className="w-full text-xs h-7 border-red-300 text-red-600 hover:bg-red-50"
                      >
                        إزالة الاستثناء
                      </Button>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onOpenExceptionDialog?.(approval)}
                      className="w-full text-xs h-7 border-orange-300 text-orange-600 hover:bg-orange-50"
                    >
                      <AlertTriangle className="w-3 h-3 ml-1" />
                      تعيين كاستثناء
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderAccountingEntryStage = () => {
    if (!accountingEntryLevel) return null;

    const isCompleted = request.status === 'completed';
    const isCurrent = request.status === 'accounting_recorded' || (request.status === 'invoice_uploaded' && !invoiceUploadLevel);

    const requiredTime = accountingEntryLevel.time_limit_minutes > 0 ? formatTime(accountingEntryLevel.time_limit_minutes) : null;
    const approval = getApproval(accountingEntryLevel.level);
    
    let levelDuration = null;
    if (approval && approval.start_date && approval.action_date) {
      levelDuration = calculateLevelDuration(approval.start_date, approval.action_date);
    }
    
    const showTimeInfo = requiredTime || levelDuration;

    return (
      <div>
        <div className="flex justify-center py-1">
          <ArrowDown className="w-5 h-5 text-gray-400" />
        </div>
        <div className={`rounded-2xl border-2 p-3 transition-all ${
          isCurrent 
            ? 'border-purple-400 bg-purple-50 shadow-md' 
            : isCompleted 
            ? 'border-green-300 bg-green-50' 
            : 'border-gray-200 bg-gray-50'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                isCurrent 
                  ? 'bg-purple-500 text-white' 
                  : isCompleted 
                  ? 'bg-green-600 text-white' 
                  : 'bg-gray-400 text-white'
              }`}>
                <FileCheck className="w-4 h-4" />
              </div>
              <div>
                <p className="font-semibold text-sm text-gray-900">
                  التقييد المحاسبي
                </p>
              </div>
            </div>
            
            {isCompleted && (
              <Badge className="bg-green-600 text-white">
                <CheckCircle className="w-3 h-3 ml-1" />
                مقيد محاسبياً
              </Badge>
            )}
            {isCurrent && (
              <Badge className="bg-purple-500 text-white animate-pulse">
                <Clock className="w-3 h-3 ml-1" />
                الحالي
              </Badge>
            )}
          </div>

          <div className="space-y-1 mb-2">
            <div className="flex items-center gap-1 text-xs text-gray-600">
              <Users className="w-3 h-3" />
              <span className="font-semibold">المسؤولون:</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {(accountingEntryLevel.approver_user_ids || []).map(userId => {
                const user = users.find(u => u.id === userId);
                return (
                  <Badge key={userId} variant="secondary" className="text-xs">
                    {getUserDisplayName(user)}
                  </Badge>
                );
              })}
            </div>
          </div>

          {showTimeInfo && approval && approval.start_date && approval.end_date && (
            <TooltipProvider>
              <div className="space-y-1 mb-2 bg-white/50 rounded p-2 border border-gray-200">
                {requiredTime && (
                  <div className="flex items-center gap-1 text-xs">
                    <Clock className="w-3 h-3 text-blue-600" />
                    <span className="font-semibold text-blue-700">الحد الأقصى لمعالجة الطلب:</span>
                    <span className="text-blue-800 font-bold font-mono">{requiredTime}</span>
                  </div>
                )}
                
                {levelDuration && (
                  <div className="flex items-center gap-1 text-xs">
                    <Timer className="w-3 h-3 text-purple-600" />
                    <span className="font-semibold text-purple-700">الوقت الكلي للاعتماد:</span>
                    <span className="text-purple-800 font-bold font-mono">{levelDuration}</span>
                  </div>
                )}
                
                {renderTimeTooltip(approval, accountingEntryLevel.time_limit_minutes, levelDuration)}
              </div>
            </TooltipProvider>
          )}

          {accountingEntryLevel.description && (
            <p className="text-xs text-gray-600 mt-2">
              {accountingEntryLevel.description}
            </p>
          )}

          {request.accounting_reference_number && (
            <div className="mt-2 pt-2 border-t border-gray-200">
              <p className="text-xs text-gray-600">
                <span className="font-semibold">
                  {request.accounting_document_type || 'رقم السند'}:
                </span>{' '}
                <span className="font-mono text-purple-700 font-bold">
                  {request.accounting_reference_number}
                </span>
              </p>
            </div>
          )}

          {approval && (
            <div className="mt-2 pt-2 border-t border-gray-200 space-y-2">
              <p className="text-xs text-gray-600">
                <span className="font-semibold">المقيد:</span> {getUserDisplayName(users.find(u => u.email === approval.approver_email))}
              </p>
              {approval.comment && (
                <p className="text-xs text-red-600 mt-1">
                  <span className="font-semibold">التعليق:</span> {approval.comment}
                </p>
              )}
              {approval.action_date && (
                <p className="text-xs text-gray-600">
                  <span className="font-semibold">تاريخ التقييد : </span>
                  <span className="text-gray-500">{formatDateTime(approval.action_date)}</span>
                </p>
              )}
              
              {approval.status === 'approved' && canExceptionApprovalLevel && isLevelDelayed(approval, accountingEntryLevel.time_limit_minutes) && (
                <div className="mt-2">
                  {approval.is_exception ? (
                    <div className="bg-orange-50 border border-orange-300 rounded p-2">
                      <div className="flex items-center justify-between mb-1">
                        <Badge className="bg-orange-100 text-orange-800 text-xs">
                          <AlertTriangle className="w-3 h-3 ml-1" />
                          مستثنى من حساب التأخير
                        </Badge>
                      </div>
                      <p className="text-xs text-orange-700 mb-2">
                        السبب: {approval.exception_reason}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenExceptionDialog?.(approval)}
                        className="w-full text-xs h-7 border-red-300 text-red-600 hover:bg-red-50"
                      >
                        إزالة الاستثناء
                      </Button>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onOpenExceptionDialog?.(approval)}
                      className="w-full text-xs h-7 border-orange-300 text-orange-600 hover:bg-orange-50"
                    >
                      <AlertTriangle className="w-3 h-3 ml-1" />
                      تعيين كاستثناء
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  // عرض المحتوى مباشرة للجوال بدون Card و Tabs
  if (mobileView) {
    return (
      <div className="space-y-3">
        {/* بوكس مؤكد الطلب الآلي */}
        {request?.request_source === 'automated' && (() => {
          // البحث عن المؤكد باستخدام creator_phone
          let confirmer = null;
          
          if (request.creator_phone) {
            // البحث عن المستخدم بناءً على رقم الجوال
            confirmer = users.find(u => 
              u.phone_number === request.creator_phone || 
              u.mobile_number === request.creator_phone
            );
          }
          
          // إذا لم نجد، نحاول البحث في assigned_user_ids
          if (!confirmer && request.automated_request?.assigned_user_ids?.length > 0) {
            const assignedUserId = request.automated_request.assigned_user_ids[0];
            confirmer = users.find(u => u.id === assignedUserId);
          }
          
          // البحث عن سجل موافقة في مستوى التأكيد (level: 0)
          const confirmationApproval = getApproval(0);
          const isRejectedAtConfirmation = confirmationApproval?.status === 'rejected';
          
          // حساب وقت التأكيد
          let confirmationTime = null;
          let totalConfirmationTime = null;
          let confirmationMinutes = 0;
          let isDelayed = false;
          let hasWorkPeriods = false;
          
          // نستخدم submitted_date إن وجد، وإلا نستخدم الآن (للطلبات التي ما زالت في حالة التأكيد)
          const endDate = request.submitted_date || new Date().toISOString();
          // بدء الحساب من تاريخ الإنشاء الفعلي للطلب (created_date) وليس scheduled_generation_date
          let startDate = request.created_date;
          // التأكد من أن startDate بصيغة UTC صحيحة
          if (startDate && !startDate.includes('T')) {
            startDate = startDate + 'T00:00:00.000Z';
          } else if (startDate && !startDate.endsWith('Z') && !startDate.includes('+')) {
            startDate = startDate + 'Z';
          }
          
          if (startDate && endDate) {
            // حساب الوقت الكلي دائماً
            const totalDiffMs = new Date(endDate) - new Date(startDate);
            const totalMinutes = Math.max(0, totalDiffMs / (1000 * 60));
            totalConfirmationTime = formatMinutesToTime(totalMinutes);
            
            // حساب الوقت المحسوب (ضمن أوقات العمل إن وجدت)
            let workingMinutes = totalMinutes;
            
            if (confirmer?.work_periods?.length > 0) {
              hasWorkPeriods = true;
              const calculated = calculateWorkingMinutes(
                new Date(startDate),
                new Date(endDate),
                confirmer.work_periods
              );
              workingMinutes = calculated > 0 ? calculated : totalMinutes;
            }
            
            confirmationMinutes = workingMinutes;
            confirmationTime = formatMinutesToTime(confirmationMinutes);
            
            // التحقق من التأخير فقط إذا كان هناك حد زمني محدد
            const timeLimit = requestType?.automated_confirmation_time_limit_minutes || 0;
            if (timeLimit > 0 && confirmationMinutes > timeLimit) {
              isDelayed = true;
            }
          }
          
          const exceptionData = request.confirmation_exception || {};
          const isException = exceptionData.is_exception || false;
          const isWaitingConfirmation = request.status === 'automated_generated';

          return (
            <>
              <div className={`rounded-2xl border-2 p-3 transition-all ${
                isRejectedAtConfirmation
                  ? 'border-red-300 bg-red-50'
                  : isException
                  ? 'border-purple-300 bg-purple-50'
                  : isDelayed && !isWaitingConfirmation
                  ? 'border-red-300 bg-red-50' 
                  : isWaitingConfirmation
                  ? 'border-amber-400 bg-amber-50 shadow-md'
                  : 'border-green-300 bg-green-50'
              }`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      isRejectedAtConfirmation
                        ? 'bg-red-600 text-white'
                        : isException
                        ? 'bg-purple-500 text-white'
                        : isDelayed && !isWaitingConfirmation
                        ? 'bg-red-600 text-white' 
                        : isWaitingConfirmation
                        ? 'bg-amber-500 text-white'
                        : 'bg-green-600 text-white'
                    }`}>
                      {isRejectedAtConfirmation ? <XCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-gray-900">
                        مؤكد الطلب الآلي
                      </p>
                    </div>
                  </div>
                  
                  {isRejectedAtConfirmation && (
                    <Badge className="bg-red-600 text-white">
                      <XCircle className="w-3 h-3 ml-1" />
                      مرفوض
                    </Badge>
                  )}
                  {!isRejectedAtConfirmation && isWaitingConfirmation && (
                    <Badge className="bg-amber-500 text-white animate-pulse">
                      <Clock className="w-3 h-3 ml-1" />
                      قيد التأكيد
                    </Badge>
                  )}
                  {!isRejectedAtConfirmation && !isWaitingConfirmation && isException && (
                    <Badge className="bg-purple-100 text-purple-800 border border-purple-300">
                      <Shield className="w-3 h-3 ml-1" />
                      متأخر (مستثنى)
                    </Badge>
                  )}
                  {!isRejectedAtConfirmation && !isWaitingConfirmation && isDelayed && !isException && (
                    <Badge className="bg-red-100 text-red-800 border border-red-300">
                      <AlertTriangle className="w-3 h-3 ml-1" />
                      متأخر
                    </Badge>
                  )}
                  {!isRejectedAtConfirmation && !isWaitingConfirmation && !isDelayed && (
                    <Badge className="bg-green-600 text-white">
                      <CheckCircle className="w-3 h-3 ml-1" />
                      في الوقت
                    </Badge>
                  )}
                </div>

                <div className="space-y-1 mb-2">
                  <div className="flex items-center gap-1 text-xs text-gray-600">
                    <Users className="w-3 h-3" />
                    <span className="font-semibold">المؤكد:</span>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    {getUserDisplayName(confirmer) || 'غير محدد'}
                  </Badge>
                </div>

                {(requestType?.automated_confirmation_time_limit_minutes > 0 || totalConfirmationTime || confirmationTime) && (
                  <TooltipProvider>
                    <div className="space-y-1 mb-2 bg-white/50 rounded p-2 border border-gray-200">
                      {requestType?.automated_confirmation_time_limit_minutes > 0 && (
                        <div className="flex items-center gap-1 text-xs">
                          <Clock className="w-3 h-3 text-blue-600" />
                          <span className="font-semibold text-blue-700">الحد الأقصى للتأكيد:</span>
                          <span className="text-blue-800 font-bold font-mono">{formatTime(requestType.automated_confirmation_time_limit_minutes)}</span>
                        </div>
                      )}
                      {totalConfirmationTime && (
                        <div className="flex items-center gap-1 text-xs">
                          <Timer className="w-3 h-3 text-purple-600" />
                          <span className="font-semibold text-purple-700">الوقت الكلي للتأكيد:</span>
                          <span className="font-bold font-mono text-purple-800">{totalConfirmationTime}</span>
                        </div>
                      )}
                      {confirmationTime && (() => {
                        // إنشاء كائن approval وهمي للتأكيد لاستخدام renderTimeTooltip
                        const confirmationApproval = {
                          start_date: startDate,
                          end_date: endDate,
                          approver_email: confirmer?.email,
                          status: isWaitingConfirmation ? 'pending' : 'approved',
                          is_exception: isException
                        };
                        
                        return renderTimeTooltip(
                          confirmationApproval, 
                          requestType?.automated_confirmation_time_limit_minutes, 
                          totalConfirmationTime
                        );
                      })()}
                    </div>
                  </TooltipProvider>
                )}

                {isException && exceptionData.reason && (
                  <div className="mt-2 pt-2 border-t border-purple-200">
                    <p className="text-xs font-semibold text-purple-900 mb-1">سبب الاستثناء:</p>
                    <p className="text-xs text-purple-800">{exceptionData.reason}</p>
                    <p className="text-xs text-purple-700 mt-2">
                      بواسطة: {exceptionData.exception_set_by_name} • {formatDateTime(exceptionData.exception_set_date)}
                    </p>
                  </div>
                )}

                {/* عرض معلومات الرفض إذا كان مرفوضاً */}
                {isRejectedAtConfirmation && confirmationApproval && (
                  <div className="mt-2 pt-2 border-t border-red-200 space-y-2">
                    <p className="text-xs text-gray-600">
                      <span className="font-semibold">المرفوض من قبل:</span> {getUserDisplayName(users.find(u => u.email === confirmationApproval.approver_email))}
                    </p>
                    {confirmationApproval.comment && (
                      <p className="text-xs text-red-600 mt-1">
                        <span className="font-semibold">السبب:</span> {confirmationApproval.comment}
                      </p>
                    )}
                    {confirmationApproval.action_date && (
                      <p className="text-xs text-gray-600">
                        <span className="font-semibold">تاريخ الرفض:</span> {formatDateTime(confirmationApproval.action_date)}
                      </p>
                    )}
                  </div>
                )}

                {!isWaitingConfirmation && !isRejectedAtConfirmation && (
                  <div className="mt-2 pt-2 border-t border-gray-200 space-y-2">
                    <p className="text-xs text-gray-600">
                      <span className="font-semibold">تاريخ التوليد:</span> {formatDateTime(request.created_date)}
                    </p>
                    {request.submitted_date && (
                      <p className="text-xs text-gray-600">
                        <span className="font-semibold">تاريخ التأكيد:</span> {formatDateTime(request.submitted_date)}
                      </p>
                    )}
                  </div>
                )}

                {isDelayed && !isException && !isWaitingConfirmation && canExceptionApprovalLevel && (
                  <div className="mt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onOpenConfirmationExceptionDialog}
                      className="w-full text-xs h-7 border-purple-300 text-purple-600 hover:bg-purple-50"
                    >
                      <Shield className="w-3 h-3 ml-1" />
                      استثناء من حساب التأخير
                    </Button>
                  </div>
                )}

                {isException && canExceptionApprovalLevel && (
                  <div className="mt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onOpenConfirmationExceptionDialog}
                      className="w-full text-xs h-7 border-red-300 text-red-600 hover:bg-red-50"
                    >
                      إزالة الاستثناء
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex justify-center py-1">
                <ArrowDown className="w-5 h-5 text-gray-400" />
              </div>
            </>
          );
        })()}

        <div className="rounded-lg border-2 border-blue-300 bg-blue-50 p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full flex items-center justify-center bg-blue-600 text-white">
                <UserPlus className="w-4 h-4" />
              </div>
              <div>
                <p className="font-semibold text-sm text-gray-900">
                  إنشاء الطلب
                </p>
              </div>
            </div>
            {request.status !== 'automated_generated' && (
              <Badge className="bg-blue-600 text-white">
                <CheckCircle className="w-3 h-3 ml-1" />
                تم الإنشاء
              </Badge>
            )}
          </div>

          <div className="space-y-1 mb-2">
            <div className="flex items-center gap-1 text-xs text-gray-600">
              <Users className="w-3 h-3" />
              <span className="font-semibold">منشئ الطلب:</span>
            </div>
            <Badge variant="secondary" className="text-xs">
              {request.creator_name || (() => {
                const creator = users.find(u => u.email === request.created_by);
                return getUserDisplayName(creator);
              })() || request.created_by || 'غير معروف'}
            </Badge>
          </div>

          {request.status !== 'automated_generated' && (
            <div className="mt-2 pt-2 border-t border-blue-200">
              <p className="text-xs text-gray-600 text-right">
                <span className="font-semibold">تاريخ الإرسال للاعتماد:</span> {formatDateTime(request.submitted_date || request.created_date)}
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-center py-1">
          <ArrowDown className="w-5 h-5 text-gray-400" />
        </div>

        {approvalLevels.map((setting, index) => {
          const approval = getApproval(setting.level);
          const status = getLevelStatus(setting.level);
          const isCurrent = isCurrentLevel(setting.level);
          const isCompleted = status === 'approved';
          const isRejected = status === 'rejected';
          
          const requiredTime = setting.time_limit_minutes > 0 ? formatTime(setting.time_limit_minutes) : null;
          
          let levelDuration = null;
          if (approval && approval.start_date && approval.action_date) {
            levelDuration = calculateLevelDuration(approval.start_date, approval.action_date);
          }
          
          const showTimeInfo = requiredTime || levelDuration;

          return (
            <div key={setting.id}>
              <div className={`rounded-2xl border-2 p-3 transition-all ${
                isCurrent 
                  ? 'border-amber-400 bg-amber-50 shadow-md' 
                  : isCompleted 
                  ? 'border-green-300 bg-green-50' 
                  : isRejected 
                  ? 'border-red-300 bg-red-50' 
                  : 'border-gray-200 bg-gray-50'
              }`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                      isCurrent 
                        ? 'bg-amber-500 text-white' 
                        : isCompleted 
                        ? 'bg-green-600 text-white' 
                        : isRejected 
                        ? 'bg-red-600 text-white' 
                        : 'bg-gray-400 text-white'
                    }`}>
                      {setting.level}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-gray-900">
                        {setting.description || `المستوى ${setting.level}`}
                      </p>
                    </div>
                  </div>
                  
                  {isCompleted && (
                    <Badge className="bg-green-600 text-white">
                      <CheckCircle className="w-3 h-3 ml-1" />
                      معتمد
                    </Badge>
                  )}
                  {isRejected && (
                    <Badge className="bg-red-600 text-white">
                      <XCircle className="w-3 h-3 ml-1" />
                      مرفوض
                    </Badge>
                  )}
                  {isCurrent && (
                    <Badge className="bg-amber-500 text-white animate-pulse">
                      <Clock className="w-3 h-3 ml-1" />
                      الحالي
                    </Badge>
                  )}
                </div>

                <div className="space-y-1 mb-2">
                  <div className="flex items-center gap-1 text-xs text-gray-600">
                    <Users className="w-3 h-3" />
                    <span className="font-semibold">المعتمدون:</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(setting.approver_user_ids || []).map(userId => {
                      const user = users.find(u => u.id === userId);
                      return (
                        <Badge key={userId} variant="secondary" className="text-xs">
                          {getUserDisplayName(user)}
                        </Badge>
                      );
                    })}
                  </div>
                </div>

                {showTimeInfo && approval && approval.start_date && approval.end_date && (
                  <TooltipProvider>
                    <div className="space-y-1 mb-2 bg-white/50 rounded p-2 border border-gray-200">
                      {requiredTime && (
                        <div className="flex items-center gap-1 text-xs">
                          <Clock className="w-3 h-3 text-blue-600" />
                          <span className="font-semibold text-blue-700">الحد الأقصى لمعالجة الطلب:</span>
                          <span className="text-blue-800 font-bold font-mono">{requiredTime}</span>
                        </div>
                      )}
                      
                      {levelDuration && (
                        <div className="flex items-center gap-1 text-xs">
                          <Timer className="w-3 h-3 text-purple-600" />
                          <span className="font-semibold text-purple-700">الوقت الكلي للاعتماد:</span>
                          <span className="text-purple-800 font-bold font-mono">{levelDuration}</span>
                        </div>
                      )}
                      
                      {renderTimeTooltip(approval, setting.time_limit_minutes, levelDuration)}
                    </div>
                  </TooltipProvider>
                )}

                <div className="flex flex-wrap gap-2 text-xs">
                  {setting.amount_threshold > 0 && (
                    <div className="flex items-center gap-1 text-amber-700 bg-amber-100 px-2 py-1 rounded">
                      <DollarSign className="w-3 h-3" />
                      <span>≥ {setting.amount_threshold.toLocaleString('ar-SA')}</span>
                    </div>
                  )}
                </div>

                {approval && (
                  <div className="mt-2 pt-2 border-t border-gray-200 space-y-2">
                    <p className="text-xs text-gray-600">
                      <span className="font-semibold">المعتمد:</span> {getUserDisplayName(users.find(u => u.email === approval.approver_email))}
                    </p>
                    {approval.comment && (
                      <p className="text-xs text-red-600 mt-1">
                        <span className="font-semibold">التعليق:</span> {approval.comment}
                      </p>
                    )}
                    {approval.action_date && (
                      <p className="text-xs text-gray-600">
                        <span className="font-semibold">تاريخ الإعتماد : </span>
                        <span className="text-gray-500">{formatDateTime(approval.action_date)}</span>
                      </p>
                    )}
                    
                    {approval.status === 'approved' && canExceptionApprovalLevel && isLevelDelayed(approval, setting.time_limit_minutes) && (
                      <div className="mt-2">
                        {approval.is_exception ? (
                          <div className="bg-orange-50 border border-orange-300 rounded p-2">
                            <div className="flex items-center justify-between mb-1">
                              <Badge className="bg-orange-100 text-orange-800 text-xs">
                                <AlertTriangle className="w-3 h-3 ml-1" />
                                مستثنى من حساب التأخير
                              </Badge>
                            </div>
                            <p className="text-xs text-orange-700 mb-2">
                              السبب: {approval.exception_reason}
                            </p>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => onOpenExceptionDialog?.(approval)}
                              className="w-full text-xs h-7 border-red-300 text-red-600 hover:bg-red-50"
                            >
                              إزالة الاستثناء
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onOpenExceptionDialog?.(approval)}
                            className="w-full text-xs h-7 border-orange-300 text-orange-600 hover:bg-orange-50"
                          >
                            <AlertTriangle className="w-3 h-3 ml-1" />
                            تعيين كاستثناء
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {index < approvalLevels.length - 1 && (
                <div className="flex justify-center py-1">
                  <ArrowDown className="w-5 h-5 text-gray-400" />
                </div>
              )}
            </div>
          );
        })}

        {renderFinancialExecutionStage()}
        {renderInvoiceUploadStage()}
        {renderAccountingEntryStage()}

        {request.status === 'completed' && (
          <div>
            <div className="flex justify-center py-1">
              <ArrowDown className="w-5 h-5 text-gray-400" />
            </div>
            <div className="bg-gradient-to-br from-green-100 to-emerald-100 rounded-lg p-4 border-2 border-green-400 text-center">
              <CheckCircle className="w-8 h-8 text-green-600 mx-auto mb-2" />
              <p className="font-bold text-green-900">اكتمل الطلب</p>
              <p className="text-xs text-green-700 mt-1">جميع المراحل تمت بنجاح</p>
            </div>
          </div>
        )}

        {request.status === 'rejected' && (
          <div className="bg-gradient-to-br from-red-100 to-rose-100 rounded-lg p-4 border-2 border-red-400 text-center">
            <XCircle className="w-8 h-8 text-red-600 mx-auto mb-2" />
            <p className="font-bold text-red-900">تم رفض الطلب</p>
          </div>
        )}

        {relevantSettings.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <p className="text-sm">لا توجد مستويات اعتماد</p>
          </div>
        )}
      </div>
    );
  }

  // العرض العادي للـ Desktop
  return (
    <Card className="sticky top-6 rounded-3xl shadow-xl">
      <CardHeader className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-t-3xl">
        <CardTitle className="text-base">مسار الاعتماد والمشاهدين</CardTitle>
      </CardHeader>
      <CardContent className="p-4">
        <Tabs defaultValue="approval-flow" dir="rtl">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="approval-flow">مسار الاعتماد</TabsTrigger>
            <TabsTrigger value="viewers">من يظهر لهم الطلب</TabsTrigger>
          </TabsList>
          
          <TabsContent value="approval-flow" className="space-y-3 mt-0">
            {/* بوكس مؤكد الطلب الآلي */}
            {request?.request_source === 'automated' && (() => {
              // البحث عن المؤكد باستخدام creator_phone
              let confirmer = null;
              
              if (request.creator_phone) {
                // البحث عن المستخدم بناءً على رقم الجوال
                confirmer = users.find(u => 
                  u.phone_number === request.creator_phone || 
                  u.mobile_number === request.creator_phone
                );
              }
              
              // إذا لم نجد، نحاول البحث في assigned_user_ids
              if (!confirmer && request.automated_request?.assigned_user_ids?.length > 0) {
                const assignedUserId = request.automated_request.assigned_user_ids[0];
                confirmer = users.find(u => u.id === assignedUserId);
              }
              
              // البحث عن سجل موافقة في مستوى التأكيد (level: 0)
              const confirmationApproval = getApproval(0);
              const isRejectedAtConfirmation = confirmationApproval?.status === 'rejected';
              
              // حساب وقت التأكيد
              let confirmationTime = null;
              let totalConfirmationTime = null;
              let confirmationMinutes = 0;
              let isDelayed = false;
              let hasWorkPeriods = false;
              
              // نستخدم submitted_date إن وجد، وإلا نستخدم الآن (للطلبات التي ما زالت في حالة التأكيد)
              const endDate = request.submitted_date || new Date().toISOString();
              // بدء الحساب من تاريخ الإنشاء الفعلي للطلب (created_date) وليس scheduled_generation_date
              let startDate = request.created_date;
              // التأكد من أن startDate بصيغة UTC صحيحة
              if (startDate && !startDate.includes('T')) {
                startDate = startDate + 'T00:00:00.000Z';
              } else if (startDate && !startDate.endsWith('Z') && !startDate.includes('+')) {
                startDate = startDate + 'Z';
              }
              
              if (startDate && endDate) {
                // حساب الوقت الكلي دائماً
                const totalDiffMs = new Date(endDate) - new Date(startDate);
                const totalMinutes = Math.max(0, totalDiffMs / (1000 * 60));
                totalConfirmationTime = formatMinutesToTime(totalMinutes);
                
                // حساب الوقت المحسوب (ضمن أوقات العمل إن وجدت)
                let workingMinutes = totalMinutes;
                
                if (confirmer?.work_periods?.length > 0) {
                  hasWorkPeriods = true;
                  const calculated = calculateWorkingMinutes(
                    new Date(startDate),
                    new Date(endDate),
                    confirmer.work_periods
                  );
                  workingMinutes = calculated > 0 ? calculated : totalMinutes;
                }
                
                confirmationMinutes = workingMinutes;
                confirmationTime = formatMinutesToTime(confirmationMinutes);
                
                // التحقق من التأخير فقط إذا كان هناك حد زمني محدد
                const timeLimit = requestType?.automated_confirmation_time_limit_minutes || 0;
                if (timeLimit > 0 && confirmationMinutes > timeLimit) {
                  isDelayed = true;
                }
              }
              
              const exceptionData = request.confirmation_exception || {};
              const isException = exceptionData.is_exception || false;
              const isWaitingConfirmation = request.status === 'automated_generated';

              return (
                <>
                  <div className={`rounded-2xl border-2 p-3 transition-all ${
                    isRejectedAtConfirmation
                      ? 'border-red-300 bg-red-50'
                      : isException
                      ? 'border-purple-300 bg-purple-50'
                      : isDelayed && !isWaitingConfirmation
                      ? 'border-red-300 bg-red-50' 
                      : isWaitingConfirmation
                      ? 'border-amber-400 bg-amber-50 shadow-md'
                      : 'border-green-300 bg-green-50'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          isRejectedAtConfirmation
                            ? 'bg-red-600 text-white'
                            : isException
                            ? 'bg-purple-500 text-white'
                            : isDelayed && !isWaitingConfirmation
                            ? 'bg-red-600 text-white' 
                            : isWaitingConfirmation
                            ? 'bg-amber-500 text-white'
                            : 'bg-green-600 text-white'
                        }`}>
                          {isRejectedAtConfirmation ? <XCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-gray-900">
                            مؤكد الطلب الآلي
                          </p>
                        </div>
                      </div>
                      
                      {isRejectedAtConfirmation && (
                        <Badge className="bg-red-600 text-white">
                          <XCircle className="w-3 h-3 ml-1" />
                          مرفوض
                        </Badge>
                      )}
                      {!isRejectedAtConfirmation && isWaitingConfirmation && (
                        <Badge className="bg-amber-500 text-white animate-pulse">
                          <Clock className="w-3 h-3 ml-1" />
                          قيد التأكيد
                        </Badge>
                      )}
                      {!isRejectedAtConfirmation && !isWaitingConfirmation && isException && (
                        <Badge className="bg-purple-100 text-purple-800 border border-purple-300">
                          <Shield className="w-3 h-3 ml-1" />
                          متأخر (مستثنى)
                        </Badge>
                      )}
                      {!isRejectedAtConfirmation && !isWaitingConfirmation && isDelayed && !isException && (
                        <Badge className="bg-red-100 text-red-800 border border-red-300">
                          <AlertTriangle className="w-3 h-3 ml-1" />
                          متأخر
                        </Badge>
                      )}
                      {!isRejectedAtConfirmation && !isWaitingConfirmation && !isDelayed && (
                        <Badge className="bg-green-600 text-white">
                          <CheckCircle className="w-3 h-3 ml-1" />
                          في الوقت
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-1 mb-2">
                      <div className="flex items-center gap-1 text-xs text-gray-600">
                        <Users className="w-3 h-3" />
                        <span className="font-semibold">المؤكد:</span>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {getUserDisplayName(confirmer) || 'غير محدد'}
                      </Badge>
                    </div>

                    {(requestType?.automated_confirmation_time_limit_minutes > 0 || totalConfirmationTime || confirmationTime) && (
                      <TooltipProvider>
                        <div className="space-y-1 mb-2 bg-white/50 rounded p-2 border border-gray-200">
                          {requestType?.automated_confirmation_time_limit_minutes > 0 && (
                            <div className="flex items-center gap-1 text-xs">
                              <Clock className="w-3 h-3 text-blue-600" />
                              <span className="font-semibold text-blue-700">الحد الأقصى للتأكيد:</span>
                              <span className="text-blue-800 font-bold font-mono">{formatTime(requestType.automated_confirmation_time_limit_minutes)}</span>
                            </div>
                          )}
                          {totalConfirmationTime && (
                            <div className="flex items-center gap-1 text-xs">
                              <Timer className="w-3 h-3 text-purple-600" />
                              <span className="font-semibold text-purple-700">الوقت الكلي للتأكيد:</span>
                              <span className="font-bold font-mono text-purple-800">{totalConfirmationTime}</span>
                            </div>
                          )}
                          {confirmationTime && (() => {
                            // إنشاء كائن approval وهمي للتأكيد لاستخدام renderTimeTooltip
                            const confirmationApproval = {
                              start_date: startDate,
                              end_date: endDate,
                              approver_email: confirmer?.email,
                              status: isWaitingConfirmation ? 'pending' : 'approved',
                              is_exception: isException
                            };
                            
                            return renderTimeTooltip(
                              confirmationApproval, 
                              requestType?.automated_confirmation_time_limit_minutes, 
                              totalConfirmationTime
                            );
                          })()}
                        </div>
                      </TooltipProvider>
                    )}

                    {isException && exceptionData.reason && (
                      <div className="mt-2 pt-2 border-t border-purple-200">
                        <p className="text-xs font-semibold text-purple-900 mb-1">سبب الاستثناء:</p>
                        <p className="text-xs text-purple-800">{exceptionData.reason}</p>
                        <p className="text-xs text-purple-700 mt-2">
                          بواسطة: {exceptionData.exception_set_by_name} • {formatDateTime(exceptionData.exception_set_date)}
                        </p>
                      </div>
                    )}

                    {/* عرض معلومات الرفض إذا كان مرفوضاً */}
                    {isRejectedAtConfirmation && confirmationApproval && (
                      <div className="mt-2 pt-2 border-t border-red-200 space-y-2">
                        <p className="text-xs text-gray-600">
                          <span className="font-semibold">المرفوض من قبل:</span> {getUserDisplayName(users.find(u => u.email === confirmationApproval.approver_email))}
                        </p>
                        {confirmationApproval.comment && (
                          <p className="text-xs text-red-600 mt-1">
                            <span className="font-semibold">السبب:</span> {confirmationApproval.comment}
                          </p>
                        )}
                        {confirmationApproval.action_date && (
                          <p className="text-xs text-gray-600">
                            <span className="font-semibold">تاريخ الرفض:</span> {formatDateTime(confirmationApproval.action_date)}
                          </p>
                        )}
                      </div>
                    )}

                    {!isWaitingConfirmation && !isRejectedAtConfirmation && (
                      <div className="mt-2 pt-2 border-t border-gray-200 space-y-2">
                        <p className="text-xs text-gray-600">
                          <span className="font-semibold">تاريخ التوليد:</span> {formatDateTime(request.created_date)}
                        </p>
                        {request.submitted_date && (
                          <p className="text-xs text-gray-600">
                            <span className="font-semibold">تاريخ التأكيد:</span> {formatDateTime(request.submitted_date)}
                          </p>
                        )}
                      </div>
                    )}

                    {isDelayed && !isException && !isWaitingConfirmation && canExceptionApprovalLevel && (
                      <div className="mt-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={onOpenConfirmationExceptionDialog}
                          className="w-full text-xs h-7 border-purple-300 text-purple-600 hover:bg-purple-50"
                        >
                          <Shield className="w-3 h-3 ml-1" />
                          استثناء من حساب التأخير
                        </Button>
                      </div>
                    )}

                    {isException && canExceptionApprovalLevel && (
                      <div className="mt-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={onOpenConfirmationExceptionDialog}
                          className="w-full text-xs h-7 border-red-300 text-red-600 hover:bg-red-50"
                        >
                          إزالة الاستثناء
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-center py-1">
                    <ArrowDown className="w-5 h-5 text-gray-400" />
                  </div>
                </>
              );
            })()}

            <div className="rounded-lg border-2 border-blue-300 bg-blue-50 p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center bg-blue-600 text-white">
                    <UserPlus className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-gray-900">
                      إنشاء الطلب
                    </p>
                  </div>
                </div>
                {request.status !== 'automated_generated' && (
                  <Badge className="bg-blue-600 text-white">
                    <CheckCircle className="w-3 h-3 ml-1" />
                    تم الإنشاء
                  </Badge>
                )}
              </div>

              <div className="space-y-1 mb-2">
                <div className="flex items-center gap-1 text-xs text-gray-600">
                  <Users className="w-3 h-3" />
                  <span className="font-semibold">منشئ الطلب:</span>
                </div>
                <Badge variant="secondary" className="text-xs">
                  {request.creator_name || (() => {
                    const creator = users.find(u => u.email === request.created_by);
                    return getUserDisplayName(creator);
                  })() || request.created_by || 'غير معروف'}
                </Badge>
              </div>

              {request.status !== 'automated_generated' && (
                <div className="mt-2 pt-2 border-t border-blue-200">
                  <p className="text-xs text-gray-600 text-right">
                    <span className="font-semibold">تاريخ الإرسال للاعتماد:</span> {formatDateTime(request.submitted_date || request.created_date)}
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-center py-1">
              <ArrowDown className="w-5 h-5 text-gray-400" />
            </div>

            {approvalLevels.map((setting, index) => {
              const approval = getApproval(setting.level);
              const status = getLevelStatus(setting.level);
              const isCurrent = isCurrentLevel(setting.level);
              const isCompleted = status === 'approved';
              const isRejected = status === 'rejected';
              
              const requiredTime = setting.time_limit_minutes > 0 ? formatTime(setting.time_limit_minutes) : null;
              
              let levelDuration = null;
              if (approval && approval.start_date && approval.action_date) {
                levelDuration = calculateLevelDuration(approval.start_date, approval.action_date);
              }
              
              const showTimeInfo = requiredTime || levelDuration;

              return (
                <div key={setting.id}>
                  <div className={`rounded-2xl border-2 p-3 transition-all ${
                    isCurrent 
                      ? 'border-amber-400 bg-amber-50 shadow-md' 
                      : isCompleted 
                      ? 'border-green-300 bg-green-50' 
                      : isRejected 
                      ? 'border-red-300 bg-red-50' 
                      : 'border-gray-200 bg-gray-50'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                          isCurrent 
                            ? 'bg-amber-500 text-white' 
                            : isCompleted 
                            ? 'bg-green-600 text-white' 
                            : isRejected 
                            ? 'bg-red-600 text-white' 
                            : 'bg-gray-400 text-white'
                        }`}>
                          {setting.level}
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-gray-900">
                            {setting.description || `المستوى ${setting.level}`}
                          </p>
                        </div>
                      </div>
                      
                      {isCompleted && (
                        <Badge className="bg-green-600 text-white">
                          <CheckCircle className="w-3 h-3 ml-1" />
                          معتمد
                        </Badge>
                      )}
                      {isRejected && (
                        <Badge className="bg-red-600 text-white">
                          <XCircle className="w-3 h-3 ml-1" />
                          مرفوض
                        </Badge>
                      )}
                      {isCurrent && (
                        <Badge className="bg-amber-500 text-white animate-pulse">
                          <Clock className="w-3 h-3 ml-1" />
                          الحالي
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-1 mb-2">
                      <div className="flex items-center gap-1 text-xs text-gray-600">
                        <Users className="w-3 h-3" />
                        <span className="font-semibold">المعتمدون:</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {(setting.approver_user_ids || []).map(userId => {
                          const user = users.find(u => u.id === userId);
                          return (
                            <Badge key={userId} variant="secondary" className="text-xs">
                              {getUserDisplayName(user)}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>

                    {showTimeInfo && approval && approval.start_date && approval.end_date && (
                      <TooltipProvider>
                        <div className="space-y-1 mb-2 bg-white/50 rounded p-2 border border-gray-200">
                          {requiredTime && (
                            <div className="flex items-center gap-1 text-xs">
                              <Clock className="w-3 h-3 text-blue-600" />
                              <span className="font-semibold text-blue-700">الحد الأقصى لمعالجة الطلب:</span>
                              <span className="text-blue-800 font-bold font-mono">{requiredTime}</span>
                            </div>
                          )}
                          
                          {levelDuration && (
                            <div className="flex items-center gap-1 text-xs">
                              <Timer className="w-3 h-3 text-purple-600" />
                              <span className="font-semibold text-purple-700">الوقت الكلي للاعتماد:</span>
                              <span className="text-purple-800 font-bold font-mono">{levelDuration}</span>
                            </div>
                          )}
                          
                          {renderTimeTooltip(approval, setting.time_limit_minutes, levelDuration)}
                        </div>
                      </TooltipProvider>
                    )}

                    <div className="flex flex-wrap gap-2 text-xs">
                      {setting.amount_threshold > 0 && (
                        <div className="flex items-center gap-1 text-amber-700 bg-amber-100 px-2 py-1 rounded">
                          <DollarSign className="w-3 h-3" />
                          <span>≥ {setting.amount_threshold.toLocaleString('ar-SA')}</span>
                        </div>
                      )}
                    </div>

                    {approval && (
                      <div className="mt-2 pt-2 border-t border-gray-200 space-y-2">
                        <p className="text-xs text-gray-600">
                          <span className="font-semibold">المعتمد:</span> {getUserDisplayName(users.find(u => u.email === approval.approver_email))}
                        </p>
                        {approval.comment && (
                          <p className="text-xs text-red-600 mt-1">
                            <span className="font-semibold">التعليق:</span> {approval.comment}
                          </p>
                        )}
                        {approval.action_date && (
                          <p className="text-xs text-gray-600">
                            <span className="font-semibold">تاريخ الإعتماد : </span>
                            <span className="text-gray-500">{formatDateTime(approval.action_date)}</span>
                          </p>
                        )}
                        
                        {approval.status === 'approved' && canExceptionApprovalLevel && isLevelDelayed(approval, setting.time_limit_minutes) && (
                          <div className="mt-2">
                            {approval.is_exception ? (
                              <div className="bg-orange-50 border border-orange-300 rounded p-2">
                                <div className="flex items-center justify-between mb-1">
                                  <Badge className="bg-orange-100 text-orange-800 text-xs">
                                    <AlertTriangle className="w-3 h-3 ml-1" />
                                    مستثنى من حساب التأخير
                                  </Badge>
                                </div>
                                <p className="text-xs text-orange-700 mb-2">
                                  السبب: {approval.exception_reason}
                                </p>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => onOpenExceptionDialog?.(approval)}
                                  className="w-full text-xs h-7 border-red-300 text-red-600 hover:bg-red-50"
                                >
                                  إزالة الاستثناء
                                </Button>
                              </div>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => onOpenExceptionDialog?.(approval)}
                                className="w-full text-xs h-7 border-orange-300 text-orange-600 hover:bg-orange-50"
                              >
                                <AlertTriangle className="w-3 h-3 ml-1" />
                                تعيين كاستثناء
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {index < approvalLevels.length - 1 && (
                    <div className="flex justify-center py-1">
                      <ArrowDown className="w-5 h-5 text-gray-400" />
                    </div>
                  )}
                </div>
              );
            })}

            {renderFinancialExecutionStage()}
            {renderInvoiceUploadStage()}
            {renderAccountingEntryStage()}

            {request.status === 'completed' && (
              <div>
                <div className="flex justify-center py-1">
                  <ArrowDown className="w-5 h-5 text-gray-400" />
                </div>
                <div className="bg-gradient-to-br from-green-100 to-emerald-100 rounded-lg p-4 border-2 border-green-400 text-center">
                  <CheckCircle className="w-8 h-8 text-green-600 mx-auto mb-2" />
                  <p className="font-bold text-green-900">اكتمل الطلب</p>
                  <p className="text-xs text-green-700 mt-1">جميع المراحل تمت بنجاح</p>
                </div>
              </div>
            )}

            {request.status === 'rejected' && (
              <div className="bg-gradient-to-br from-red-100 to-rose-100 rounded-lg p-4 border-2 border-red-400 text-center">
                <XCircle className="w-8 h-8 text-red-600 mx-auto mb-2" />
                <p className="font-bold text-red-900">تم رفض الطلب</p>
              </div>
            )}

            </TabsContent>

            <TabsContent value="viewers" className="mt-0">
            <div className="space-y-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2 mb-3">
                  <Eye className="w-4 h-4 text-indigo-600" />
                  <p className="font-semibold text-sm text-gray-900">
                    المستخدمين المسموح لهم بمشاهدة هذا الطلب:
                  </p>
                </div>
                
                <div className="space-y-2">
                  {(() => {
                    const userRoles = new Map();
                    
                    users.filter(u => u.role === 'admin').forEach(admin => {
                      if (!userRoles.has(admin.email)) {
                        userRoles.set(admin.email, {
                          user: admin,
                          roles: [],
                          priority: 1,
                          sortKey: parseInt(admin.employee_number) || 0
                        });
                      }
                      userRoles.get(admin.email).roles.push({ type: 'admin', label: 'مسؤول', color: 'red' });
                    });
                    
                    users.forEach(u => {
                      if (u.role === 'admin') return;
                      
                      const userGroupIds = u.permission_group_ids || [];
                      const hasViewAll = userGroupIds.some(groupId => {
                        const group = permissionGroups?.find(g => g.id === groupId && g.is_active);
                        return group?.permissions?.view_all_requests === true;
                      });
                      
                      if (hasViewAll) {
                        if (!userRoles.has(u.email)) {
                          userRoles.set(u.email, {
                            user: u,
                            roles: [],
                            priority: 2,
                            sortKey: 0
                          });
                        }
                        userRoles.get(u.email).roles.push({ type: 'view_all', label: 'صلاحية عرض شاملة', color: 'purple' });
                      }
                    });
                    
                    const creator = users.find(u => u.email === request.created_by);
                    if (creator) {
                      if (!userRoles.has(creator.email)) {
                        userRoles.set(creator.email, {
                          user: creator,
                          roles: [],
                          priority: 3,
                          sortKey: 0
                        });
                      }
                      userRoles.get(creator.email).roles.push({ type: 'creator', label: 'منشئ الطلب', color: 'blue' });
                    }
                    
                    if (request.automated_request?.assigned_user_ids) {
                      request.automated_request.assigned_user_ids.forEach(userId => {
                        const assignedUser = users.find(u => u.id === userId);
                        if (assignedUser) {
                          if (!userRoles.has(assignedUser.email)) {
                            userRoles.set(assignedUser.email, {
                              user: assignedUser,
                              roles: [],
                              priority: 3.5,
                              sortKey: 0
                            });
                          }
                          userRoles.get(assignedUser.email).roles.push({ 
                            type: 'assigned_confirmer', 
                            label: 'مسؤول عن التأكيد', 
                            color: 'blue' 
                          });
                        }
                      });
                    }
                    
                    relevantSettings.forEach(setting => {
                      (setting.approver_user_ids || []).forEach(userId => {
                        const user = users.find(u => u.id === userId);
                        if (user) {
                          if (!userRoles.has(user.email)) {
                            userRoles.set(user.email, {
                              user: user,
                              roles: [],
                              priority: 4,
                              sortKey: setting.level
                            });
                          }
                          userRoles.get(user.email).roles.push({ 
                            type: 'approver', 
                            label: `معتمد - المستوى ${setting.level}`,
                            color: 'teal',
                            level: setting.level
                          });
                        }
                      });
                    });
                    
                    const sortedUsers = Array.from(userRoles.values()).sort((a, b) => {
                      if (a.priority !== b.priority) return a.priority - b.priority;
                      return a.sortKey - b.sortKey;
                    });
                    
                    const getPrimaryColor = (roles) => {
                      if (roles.some(r => r.type === 'admin')) return 'red';
                      if (roles.some(r => r.type === 'view_all')) return 'purple';
                      if (roles.some(r => r.type === 'creator')) return 'blue';
                      return 'teal';
                    };
                    
                    return sortedUsers.map((item, index) => {
                      const primaryColor = getPrimaryColor(item.roles);
                      const colorClasses = {
                        red: {
                          bg: 'from-red-50 to-pink-50',
                          border: 'border-red-300 hover:border-red-400',
                          avatar: 'bg-red-500'
                        },
                        purple: {
                          bg: 'from-purple-50 to-violet-50',
                          border: 'border-purple-300 hover:border-purple-400',
                          avatar: 'bg-purple-500'
                        },
                        blue: {
                          bg: 'from-blue-50 to-sky-50',
                          border: 'border-blue-300 hover:border-blue-400',
                          avatar: 'bg-blue-500'
                        },
                        teal: {
                          bg: 'from-teal-50 to-cyan-50',
                          border: 'border-teal-300 hover:border-teal-400',
                          avatar: 'bg-teal-500'
                        }
                      };
                      
                      const colors = colorClasses[primaryColor];
                      
                      return (
                        <div 
                          key={`user-${index}`}
                          className={`p-3 bg-gradient-to-r ${colors.bg} rounded-lg border-2 ${colors.border} transition-all`}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`w-10 h-10 rounded-full ${colors.avatar} flex items-center justify-center flex-shrink-0 overflow-hidden`}>
                              {item.user.profile_image ? (
                                <img 
                                  src={item.user.profile_image} 
                                  alt={getUserDisplayName(item.user)}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-white font-bold text-sm">
                                  {getUserDisplayName(item.user).charAt(0)}
                                </span>
                              )}
                            </div>
                            <div className="flex-1">
                              <p className="font-semibold text-sm text-gray-900 mb-1">
                                {getUserDisplayName(item.user)}
                              </p>
                              <p className="text-xs text-gray-500 mb-2">{item.user.email}</p>
                              <div className="flex flex-wrap gap-1.5">
                                {item.roles.map((role, roleIndex) => {
                                  const badgeColors = {
                                    red: 'bg-red-500',
                                    purple: 'bg-purple-500',
                                    blue: 'bg-blue-500',
                                    teal: 'bg-teal-500'
                                  };
                                  
                                  return (
                                    <Badge key={roleIndex} className={`${badgeColors[role.color]} text-white text-xs px-2 py-0.5`}>
                                      {role.label}
                                    </Badge>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}