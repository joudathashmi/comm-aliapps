import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Download, TrendingUp, TrendingDown, Clock, AlertTriangle, CheckCircle, Filter, Info, HelpCircle, ChevronDown, ChevronUp } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatDateTime } from "../components/utils/dateHelpers";
import { getUserDisplayName } from "../components/utils/userHelpers";
import ReportFilterSidebar from "../components/reports/ReportFilterSidebar";

export default function RequestsReport() {
  const navigate = useNavigate();
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filters, setFilters] = useState({
    dateFrom: "",
    dateTo: "",
    selectedUsers: [],
    statuses: [],
    timeStatuses: [],
    requestTypes: [],
    companies: [],
    requestSources: [],
    levels: [],
    amountFrom: "",
    amountTo: "",
    onlyDelayed: false,
    considerWorkingHours: true
  });
  const [isInfoExpanded, setIsInfoExpanded] = useState(false);
  const [expandedUsers, setExpandedUsers] = useState({});

  const [currentUser, setCurrentUser] = React.useState(null);
  const [hasFilterPermission, setHasFilterPermission] = React.useState(false);
  const [hasExportPermission, setHasExportPermission] = React.useState(false);

  React.useEffect(() => {
    const loadUser = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
      } catch (error) {
        console.error("Error loading user:", error);
      }
    };
    loadUser();
  }, []);

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['all-users'],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke('getAllUsers');
        return response.data?.users || [];
      } catch (error) {
        console.error('Error fetching users:', error);
        return [];
      }
    },
  });

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ['permission-groups'],
    queryFn: () => base44.entities.PermissionGroup.list(),
    enabled: !!currentUser && currentUser.role !== 'admin',
  });

  const { data: requests = [], isLoading: requestsLoading } = useQuery({
    queryKey: ['requests'],
    queryFn: () => base44.entities.Request.list('-created_date'),
  });

  const { data: approvals = [], isLoading: approvalsLoading } = useQuery({
    queryKey: ['approvals'],
    queryFn: () => base44.entities.Approval.list(),
  });

  const { data: approvalSettings = [] } = useQuery({
    queryKey: ['approval-settings'],
    queryFn: () => base44.entities.ApprovalSettings.list(),
  });

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list(),
  });

  const { data: automatedRequests = [] } = useQuery({
    queryKey: ['automated-requests'],
    queryFn: () => base44.entities.AutomatedRequest.list(),
  });

  // التحقق من صلاحية الوصول لتقرير الأداء
  const canAccessPerformanceReport = React.useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') {
      return true;
    }
    
    const currentUserData = users.find(u => u.id === currentUser.id);
    if (!currentUserData) return false;
    
    const userGroupIds = currentUserData.permission_group_ids || [];
    if (userGroupIds.length === 0) return false;
    
    for (const groupId of userGroupIds) {
      const userGroup = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (userGroup?.permissions?.view_performance_report === true) return true;
    }
    
    return false;
  }, [currentUser, users, permissionGroups]);

  React.useEffect(() => {
    if (!currentUser) return;
    
    if (currentUser.role === 'admin') {
      setHasFilterPermission(true);
      setHasExportPermission(true);
      return;
    }
    
    const currentUserData = users.find(u => u.id === currentUser.id);
    if (!currentUserData) return;
    
    const userGroupIds = currentUserData.permission_group_ids || [];
    
    let canFilter = false;
    let canExport = false;
    
    for (const groupId of userGroupIds) {
      const userGroup = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (userGroup?.permissions?.performance_report_filter === true) canFilter = true;
      if (userGroup?.permissions?.performance_report_export === true) canExport = true;
    }
    
    setHasFilterPermission(canFilter);
    setHasExportPermission(canExport);
  }, [currentUser, users, permissionGroups]);

  // حساب البيانات المجمعة لكل مستخدم
  const userReportData = React.useMemo(() => {
    if (!users.length || !requests.length || !automatedRequests) return [];

    // Create a map of potential approvals including those not yet created
    const allPotentialApprovals = [];

    requests.forEach(request => {
      const requestType = requestTypes.find(rt => rt.id === request.request_type_id);
      if (!requestType) return;

      // إضافة مرحلة التأكيد للطلبات الآلية غير المؤكدة
      if (request.request_source === 'automated' && request.status === 'automated_generated') {
        // جلب القالب الآلي للحصول على assigned_user_ids
        const automatedTemplate = automatedRequests.find(ar => ar.id === request.automated_request_id);
        
        if (automatedTemplate?.assigned_user_ids && automatedTemplate.assigned_user_ids.length > 0) {
          // إضافة موافقة لكل مسؤول مكلف
          automatedTemplate.assigned_user_ids.forEach(userId => {
            const confirmer = users.find(u => u.id === userId);
            if (confirmer) {
              // الطلب بانتظار التأكيد
              allPotentialApprovals.push({
                request_id: request.id,
                request_number: request.request_number,
                level: 0, // مستوى التأكيد
                approver_email: confirmer.email,
                status: 'awaiting_confirmation',
                start_date: request.created_date,
                end_date: null,
                action_date: null,
                is_exception: false,
                exception_reason: '',
                is_confirmation_stage: true, // علامة لتمييز مرحلة التأكيد
                time_limit_minutes: requestType?.automated_confirmation_time_limit_minutes || 0
              });
            }
          });
        }
        return; // لا نضيف مستويات اعتماد للطلبات غير المؤكدة
      }
      
      // إضافة مرحلة التأكيد للطلبات الآلية المؤكدة (تم تأكيدها ومررت لمستويات الاعتماد)
      if (request.request_source === 'automated' && request.submitted_date && request.status !== 'automated_generated') {
        // إيجاد المسؤول الذي أكد من creator_phone
        let confirmer = null;
        if (request.creator_phone) {
          confirmer = users.find(u => 
            u.phone_number === request.creator_phone || 
            u.mobile_number === request.creator_phone
          );
        }

        if (confirmer) {
          const confirmationException = request.confirmation_exception || {};
          
          allPotentialApprovals.push({
            request_id: request.id,
            request_number: request.request_number,
            level: 0, // مستوى التأكيد
            approver_email: confirmer.email,
            status: 'approved',
            start_date: request.created_date,
            end_date: request.submitted_date,
            action_date: request.submitted_date,
            is_exception: confirmationException.is_exception || false,
            exception_reason: confirmationException.reason || '',
            is_confirmation_stage: true, // علامة لتمييز مرحلة التأكيد
            time_limit_minutes: requestType?.automated_confirmation_time_limit_minutes || 0
          });
        }
      }

      const requestSettings = approvalSettings
        .filter(s => s.request_type_id === request.request_type_id)
        .filter(s => !s.amount_threshold || request.amount >= s.amount_threshold)
        .sort((a, b) => a.level - b.level);

      requestSettings.forEach(setting => {
        if (!setting.approver_user_ids || setting.approver_user_ids.length === 0) {
          return;
        }

        // لكل معتمد في هذا المستوى، تحقق من وجود موافقة فعلية
        setting.approver_user_ids.forEach(userId => {
          const approverUser = users.find(u => u.id === userId);
          if (!approverUser) return;

          // البحث عن موافقة فعلية لهذا المعتمد في هذا المستوى
          const existingApproval = approvals.find(a => 
            a.request_id === request.id && 
            a.level === setting.level &&
            a.approver_email === approverUser.email
          );

          if (existingApproval) {
            // إضافة الموافقة الفعلية
            allPotentialApprovals.push(existingApproval);
          } else {
            // إنشاء placeholder فقط إذا لم يكن هناك موافقة فعلية
            allPotentialApprovals.push({
              request_id: request.id,
              request_number: request.request_number,
              level: setting.level,
              approver_email: approverUser.email,
              status: 'pending',
              start_date: null,
              end_date: null,
              action_date: null,
              is_exception: false,
              is_placeholder: true
            });
          }
        });
      });

      // إضافة مرحلة رفع الفاتورة النهائية فقط إذا تم رفع الفاتورة فعلياً
      // الشرط الوحيد: وجود فاتورة فعلية في details.final_invoice
      if (requestType && 
          requestType.requires_invoice_upload_before_accounting === true && 
          request.details?.final_invoice && 
          request.details.final_invoice.length > 0) {
        const financialExecutionLevel = requestSettings.find(s => s.is_financial_execution_stage === true);
        
        if (financialExecutionLevel) {
          // الحصول على تاريخ اكتمال التنفيذ المالي
          const financialApproval = approvals.find(a => 
            a.request_id === request.id && 
            a.level === financialExecutionLevel.level &&
            a.status === 'approved'
          );

          if (financialApproval) {
            // تحديد من رفع الفاتورة من بيانات الملف المرفوع
            const invoiceUploadedBy = request.details.final_invoice[0].uploaded_by;
            const uploader = users.find(u => u.email === invoiceUploadedBy);

            if (uploader && invoiceUploadedBy) {
              const invoiceUploadDate = request.details.final_invoice[0].uploaded_date;

              allPotentialApprovals.push({
                request_id: request.id,
                request_number: request.request_number,
                level: 'رفع الفاتورة النهائية',
                levelNumber: 999,
                approver_email: uploader.email,
                status: 'approved',
                start_date: financialApproval.action_date || financialApproval.end_date,
                end_date: invoiceUploadDate,
                action_date: invoiceUploadDate,
                is_exception: false,
                is_invoice_upload_stage: true,
                time_limit_minutes: requestType.invoice_upload_time_limit_minutes || 0
              });
            }
          }
        }
      }
    });

    const userData = users.map(user => {
      const userApprovals = allPotentialApprovals.filter(a => a.approver_email === user.email);
      
      const approvalDetails = userApprovals.map(approval => {
        const request = requests.find(r => r.id === approval.request_id);
        if (!request) return null;

        const requestType = requestTypes.find(rt => rt.id === request.request_type_id);
        
        // إذا كانت مرحلة التأكيد أو رفع الفاتورة، نستخدم الحد الزمني من RequestType
        const setting = (approval.is_confirmation_stage || approval.is_invoice_upload_stage)
          ? { time_limit_minutes: approval.time_limit_minutes }
          : approvalSettings.find(s => 
              s.request_type_id === request.request_type_id && 
              s.level === approval.level
            );

        let processingTime = null;
        let processingMinutes = 0;
        let calculatedMinutes = 0;
        let isDelayed = false;
        let isException = approval.is_exception || false;
        let exceptionReason = approval.exception_reason || '';
        let delayMinutes = 0;
        let calculationMethod = '-';

        // Use the status from database directly (it's now correct)
        let displayStatus = approval.is_placeholder 
          ? (request.status === 'pending' && approval.level === request.current_level ? 'pending' : 'awaiting_arrival')
          : approval.status;

        if (approval.is_placeholder) {
          return {
            requestId: request.id,
            requestNumber: request.request_number,
            requestType: requestType?.type_name_ar || request.request_type,
            requestTypeId: request.request_type_id,
            companyId: requestType?.company_id,
            createdDate: request.created_date,
            level: approval.level,
            status: displayStatus,
            startDate: null,
            endDate: null,
            actionDate: null,
            processingTime: '-',
            processingMinutes: 0,
            calculatedMinutes: 0,
            calculationMethod: '-',
            timeLimit: setting?.time_limit_minutes || null,
            isDelayed: false,
            isException: false,
            exceptionReason: '',
            delayMinutes: 0,
            amount: request.amount
          };
        }

        if (approval.start_date && approval.end_date) {
          // التأكد من أن التواريخ تُعامل كـ UTC
          let startDateStr = approval.start_date;
          let endDateStr = approval.end_date;
          
          // إذا لم يكن التاريخ ينتهي بـ Z، نضيفها لضمان معاملته كـ UTC
          if (typeof startDateStr === 'string' && !startDateStr.endsWith('Z') && !startDateStr.includes('+')) {
            startDateStr = startDateStr + 'Z';
          }
          if (typeof endDateStr === 'string' && !endDateStr.endsWith('Z') && !endDateStr.includes('+')) {
            endDateStr = endDateStr + 'Z';
          }
          
          const start = new Date(startDateStr);
          const end = new Date(endDateStr);
          const diffMs = end - start;
          processingMinutes = diffMs / (1000 * 60);
          
          const totalSeconds = Math.floor(diffMs / 1000);
          const hours = Math.floor(totalSeconds / 3600);
          const minutes = Math.floor((totalSeconds % 3600) / 60);
          const seconds = totalSeconds % 60;
          processingTime = `${hours}س ${minutes}د ${seconds}ث`;

          if (setting && setting.time_limit_minutes) {
            if (filters.considerWorkingHours && user.work_periods && user.work_periods.length > 0) {
              // الموظف لديه فترات عمل محددة - نحسب فقط الوقت ضمن هذه الفترات
              const workingMinutesResult = calculateWorkingMinutes(
                start,
                end,
                user.work_periods
              );
              
              calculatedMinutes = workingMinutesResult;
              
              if (workingMinutesResult === 0) {
                calculationMethod = 'خارج أوقات العمل (0 دقيقة)';
              } else {
                calculationMethod = 'أوقات العمل';
              }
              
              if (calculatedMinutes > setting.time_limit_minutes) {
                isDelayed = true;
                delayMinutes = calculatedMinutes - setting.time_limit_minutes;
              }
            } else {
              // إما لا توجد فترات عمل أو تم إلغاء احتساب أوقات العمل من الفلاتر
              calculatedMinutes = processingMinutes;
              
              if (!filters.considerWorkingHours) {
                calculationMethod = 'الوقت الكلي (24 ساعة)';
              } else {
                calculationMethod = 'الوقت الكلي (لا توجد فترات عمل)';
              }
              
              if (calculatedMinutes > setting.time_limit_minutes) {
                isDelayed = true;
                delayMinutes = calculatedMinutes - setting.time_limit_minutes;
              }
            }
          }
        }

        return {
          requestId: request.id,
          requestNumber: request.request_number,
          requestType: requestType?.type_name_ar || request.request_type,
          requestTypeId: request.request_type_id,
          companyId: requestType?.company_id,
          createdDate: request.created_date,
          level: approval.is_confirmation_stage ? 'مرحلة التأكيد' : (approval.is_invoice_upload_stage ? 'رفع الفاتورة النهائية' : approval.level),
          levelNumber: approval.levelNumber || approval.level,
          status: displayStatus,
          startDate: approval.start_date,
          endDate: approval.end_date,
          actionDate: approval.action_date,
          processingTime,
          processingMinutes,
          calculatedMinutes,
          calculationMethod,
          timeLimit: setting?.time_limit_minutes || null,
          isDelayed,
          isException,
          exceptionReason,
          delayMinutes,
          amount: request.amount
        };
      }).filter(Boolean);

      // Apply filters
      const filteredDetails = approvalDetails.filter(detail => {
        if (filters.dateFrom) {
          const detailDate = new Date(detail.startDate);
          const fromDate = new Date(filters.dateFrom);
          if (detailDate < fromDate) return false;
        }
        if (filters.dateTo) {
          const detailDate = new Date(detail.startDate);
          const toDate = new Date(filters.dateTo);
          toDate.setHours(23, 59, 59, 999);
          if (detailDate > toDate) return false;
        }

        if (filters.statuses.length > 0) {
          if (!filters.statuses.includes(detail.status)) return false;
        }

        if (filters.requestTypes.length > 0) {
          if (!filters.requestTypes.includes(detail.requestTypeId)) return false;
        }

        if (filters.companies.length > 0) {
          if (!filters.companies.includes(detail.companyId)) return false;
        }

        if (filters.amountFrom && detail.amount < parseFloat(filters.amountFrom)) return false;
        if (filters.amountTo && detail.amount > parseFloat(filters.amountTo)) return false;

        if (filters.onlyDelayed && !detail.isDelayed) return false;

        // تصفية حسب مصدر الطلب
        if (filters.requestSources && filters.requestSources.length > 0) {
          const request = requests.find(r => r.id === detail.requestId);
          const requestSource = request?.request_source || 'manual';
          if (!filters.requestSources.includes(requestSource)) return false;
        }

        // تصفية حسب المستوى
        if (filters.levels && filters.levels.length > 0) {
          // إذا كان المستوى هو "مرحلة التأكيد" نبحث عن "confirmation"
          if (detail.levelNumber === 0) {
            if (!filters.levels.includes('confirmation')) return false;
          } else if (detail.levelNumber === 999) {
            // مرحلة رفع الفاتورة
            if (!filters.levels.includes('invoice_upload')) return false;
          } else {
            if (!filters.levels.includes(detail.levelNumber)) return false;
          }
        }

        return true;
      });

      // تطبيق فلتر الحالة الزمنية
      let filteredByTimeStatus = filteredDetails;
      if (filters.timeStatuses && filters.timeStatuses.length > 0) {
        filteredByTimeStatus = filteredDetails.filter(detail => {
          const matchesAnyTimeStatus = filters.timeStatuses.some(timeStatus => {
            if (timeStatus === 'in_progress') {
              // جاري: قيد الانتظار أو بإنتظار الوصول
              return detail.status === 'pending' || detail.status === 'awaiting_arrival';
            }
            if (timeStatus === 'on_time') {
              // في الوقت: معتمد وغير متأخر
              return detail.status === 'approved' && !detail.isDelayed;
            }
            if (timeStatus === 'delayed') {
              // متأخر: معتمد ومتأخر وغير مستثنى
              return detail.status === 'approved' && detail.isDelayed && !detail.isException;
            }
            if (timeStatus === 'delayed_exception') {
              // متأخر مستثنى: معتمد ومتأخر ومستثنى
              return detail.status === 'approved' && detail.isDelayed && detail.isException;
            }
            return false;
          });
          return matchesAnyTimeStatus;
        });
      }

      const completedApprovals = filteredByTimeStatus.filter(a => a.status === 'approved');
      const pendingApprovals = filteredByTimeStatus.filter(a => a.status === 'pending');
      const awaitingArrivalApprovals = filteredByTimeStatus.filter(a => a.status === 'awaiting_arrival');
      const awaitingConfirmationApprovals = filteredByTimeStatus.filter(a => a.status === 'awaiting_confirmation');
      const onTimeApprovals = completedApprovals.filter(a => !a.isDelayed);
      const delayedApprovals = completedApprovals.filter(a => a.isDelayed && !a.isException);
      const exceptionApprovals = completedApprovals.filter(a => a.isDelayed && a.isException);
      const avgProcessingTime = completedApprovals.length > 0
        ? completedApprovals.reduce((sum, a) => sum + a.processingMinutes, 0) / completedApprovals.length
        : 0;

      const avgTimeFormatted = avgProcessingTime > 0 
        ? (() => {
            const totalSeconds = Math.floor(avgProcessingTime * 60);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;
            return `${hours}س ${minutes}د ${seconds}ث`;
          })()
        : '-';

      // استخدام البيانات المفلترة حسب الحالة الزمنية
      const finalFilteredDetails = filteredByTimeStatus;

      // حساب جميع الحالات
      const statusCounts = {
        completed: finalFilteredDetails.filter(a => a.status === 'approved').length,
        pending: finalFilteredDetails.filter(a => a.status === 'pending').length,
        awaiting: finalFilteredDetails.filter(a => a.status === 'awaiting_arrival').length,
        awaitingConfirmation: finalFilteredDetails.filter(a => a.status === 'awaiting_confirmation').length,
        rejected: finalFilteredDetails.filter(a => a.status === 'rejected').length,
      };

      return {
        user,
        totalApprovals: finalFilteredDetails.length,
        completedApprovals: statusCounts.completed,
        pendingApprovals: statusCounts.pending,
        awaitingArrivalApprovals: statusCounts.awaiting,
        awaitingConfirmationApprovals: statusCounts.awaitingConfirmation,
        rejectedApprovals: statusCounts.rejected,
        inProgressCount: pendingApprovals.length + awaitingArrivalApprovals.length + awaitingConfirmationApprovals.length,
        onTimeCount: onTimeApprovals.length,
        delayedCount: delayedApprovals.length,
        exceptionCount: exceptionApprovals.length,
        delayRate: completedApprovals.length > 0 
          ? (delayedApprovals.length / completedApprovals.length * 100).toFixed(1)
          : 0,
        avgProcessingTime: avgTimeFormatted,
        approvalDetails: finalFilteredDetails.sort((a, b) => 
          new Date(b.startDate) - new Date(a.startDate)
        )
      };
    }).filter(data => {
      if (filters.selectedUsers.length > 0) {
        if (!filters.selectedUsers.includes(data.user.id)) return false;
      }
      return data.totalApprovals > 0;
    });

    return userData;
  }, [users, requests, approvals, approvalSettings, requestTypes, automatedRequests, filters]);

  const activeFiltersCount = Object.values(filters).filter(v => {
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'boolean') return v;
    return v !== "" && v !== null;
  }).length;

  const isLoading = usersLoading || requestsLoading || approvalsLoading || !currentUser;

  if (isLoading) {
    return (
      <div className="p-6 md:p-8" dir="rtl">
        <div className="max-w-7xl mx-auto space-y-6">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (!canAccessPerformanceReport) {
    return (
      <div className="px-2 py-4 min-h-screen bg-gray-50" dir="rtl">
        <div className="w-full">
          <Card className="shadow-lg border-none">
            <CardContent className="p-12 text-center">
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">غير مصرح بالوصول</h2>
              <p className="text-gray-600 mb-6">
                ليس لديك صلاحية للوصول إلى تقرير الأداء. يرجى التواصل مع المسؤول لطلب الصلاحية.
              </p>
              <Button onClick={() => navigate(createPageUrl("Dashboard"))} className="bg-blue-600 hover:bg-blue-700">
                العودة للوحة التحكم
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="px-2 py-4 min-h-screen bg-gray-50" dir="rtl">
      <div className="w-full px-2">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" onClick={() => navigate(createPageUrl("Requests"))} className="hover:bg-gray-100">
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
              تقرير أداء الموافقات
            </h1>
            <p className="text-gray-600">
              تحليل أداء المعتمدين وأوقات معالجة الطلبات
            </p>
          </div>
          {hasExportPermission && (
            <Button
              onClick={async () => {
                try {
                  const response = await base44.functions.invoke('exportPerformanceReport', { filters });

                  const blob = new Blob([response.data], { 
                    type: 'text/csv; charset=utf-8'
                  });
                  const url = window.URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `تقرير_الأداء_${Date.now()}.csv`;
                  document.body.appendChild(a);
                  a.click();
                  window.URL.revokeObjectURL(url);
                  a.remove();
                } catch (error) {
                  console.error('Error exporting:', error);
                  alert('حدث خطأ أثناء التصدير: ' + error.message);
                }
              }}
              variant="outline"
              className="border-green-300 text-green-700 hover:bg-green-50"
              >
              <Download className="w-5 h-5 ml-2" />
              تصدير CSV
            </Button>
          )}
          {hasFilterPermission && (
            <Button
              onClick={() => setIsFilterOpen(true)}
              variant="outline"
              className="relative border-blue-300 text-blue-700 hover:bg-blue-50"
            >
              <Filter className="w-5 h-5 ml-2" />
              تصفية متقدمة
              {activeFiltersCount > 0 && (
                <Badge className="absolute -top-2 -right-2 h-5 min-w-5 flex items-center justify-center bg-blue-600 text-white text-xs px-1.5 rounded-full">
                  {activeFiltersCount}
                </Badge>
              )}
            </Button>
          )}
        </div>

        <Card className="mb-6 bg-blue-50 border-blue-200">
          <CardContent className="p-4">
            <button
              onClick={() => setIsInfoExpanded(!isInfoExpanded)}
              className="w-full flex items-start gap-3 text-right hover:bg-blue-100 rounded-lg p-2 -m-2 transition-colors"
            >
              <Info className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
              <div className="flex-1 text-sm text-blue-900">
                <p className="font-semibold">📊 شرح أعمدة التقرير</p>
                <p className="text-xs text-blue-700 mt-1">انقر للعرض أو الإخفاء</p>
              </div>
              <div className={`text-blue-600 transition-transform ${isInfoExpanded ? 'rotate-180' : ''}`}>
                ▼
              </div>
            </button>
            
            {isInfoExpanded && (
              <div className="text-sm text-blue-900 mt-4 pt-4 border-t border-blue-200">
                <div className="space-y-3 text-blue-800">
                  <div className="bg-white bg-opacity-50 p-3 rounded-lg">
                    <p className="font-semibold mb-1">🕐 الحد الزمني:</p>
                    <p className="text-xs">الوقت الأقصى المسموح به لإتمام الموافقة (يُحدد في إعدادات مستوى الاعتماد)</p>
                  </div>
                  
                  <div className="bg-white bg-opacity-50 p-3 rounded-lg">
                    <p className="font-semibold mb-1">⏱️ الوقت الكلي:</p>
                    <p className="text-xs">الوقت الفعلي المستغرق من استلام الطلب حتى اتخاذ القرار (يشمل 24 ساعة في اليوم بما فيها أوقات خارج العمل)</p>
                  </div>
                  
                  <div className="bg-white bg-opacity-50 p-3 rounded-lg">
                    <p className="font-semibold mb-1">⏳ الوقت المحسوب:</p>
                    <p className="text-xs mb-2">الوقت الذي يُحاسب عليه الموظف ويُقارن بالحد الزمني لتحديد التأخير</p>
                    <ul className="text-xs list-disc list-inside mr-4 space-y-0.5">
                      <li><strong>إذا كان للموظف فترات عمل:</strong> يُحسب فقط الوقت ضمن هذه الفترات</li>
                      <li><strong>إذا لم يكن للموظف فترات عمل:</strong> يساوي الوقت الكلي</li>
                      <li><strong>إذا تمت الموافقة خارج أوقات العمل تماماً:</strong> يكون صفر (لا يُحاسب الموظف)</li>
                    </ul>
                  </div>
                  
                  <div className="bg-white bg-opacity-50 p-3 rounded-lg">
                    <p className="font-semibold mb-1">🎯 طريقة الحساب:</p>
                    <p className="text-xs mb-2">توضح كيف تم احتساب "الوقت المحسوب":</p>
                    <ul className="text-xs list-disc list-inside mr-4 space-y-0.5">
                      <li><strong>"أوقات العمل":</strong> تم احتساب الوقت ضمن فترات عمل الموظف فقط</li>
                      <li><strong>"خارج أوقات العمل":</strong> الموافقة تمت خارج فترات العمل تماماً (الوقت المحسوب = 0)</li>
                      <li><strong>"الوقت الكلي (لا توجد فترات عمل)":</strong> الموظف ليس لديه فترات عمل محددة</li>
                      <li><strong>"الوقت الكلي (24 ساعة)":</strong> تم اختيار "عدم احتساب أوقات العمل" من الفلاتر</li>
                    </ul>
                  </div>
                  
                  <div className="bg-amber-50 border border-amber-300 p-3 rounded-lg">
                    <p className="font-semibold text-amber-800 mb-1">⚠️ متى يعتبر الموظف متأخراً؟</p>
                    <p className="text-xs text-amber-900">عندما يتجاوز <strong>"الوقت المحسوب"</strong> (وليس الوقت الكلي) <strong>"الحد الزمني"</strong> المحدد</p>
                  </div>
                  
                  <div className="bg-green-50 border border-green-300 p-3 rounded-lg">
                    <p className="font-semibold text-green-800 mb-1">💡 مثال توضيحي (1):</p>
                    <p className="text-xs text-green-900 mb-2">
                      طلب وصل للموظف الأحد 4 مساءً، ووافق عليه الاثنين 9:30 صباحاً (دوام 9ص-5م):
                    </p>
                    <ul className="text-xs list-disc list-inside mr-4 space-y-0.5 text-green-900">
                      <li><strong>الوقت الكلي:</strong> 17.5 ساعة (الفترة الكاملة من الأحد 4م → الاثنين 9:30ص)</li>
                      <li><strong>الوقت المحسوب:</strong> 1.5 ساعة فقط (الأحد 4م-5م + الاثنين 9ص-9:30ص)</li>
                      <li><strong>النتيجة:</strong> إذا كان الحد الزمني 60 دقيقة، يُعتبر متأخراً (90 أكبر من 60)</li>
                    </ul>
                    <p className="font-semibold text-green-800 mb-1 mt-3">💡 مثال توضيحي (2):</p>
                    <p className="text-xs text-green-900 mb-2">
                      طلب وصل للموظف الخميس 5 مساءً، ووافق عليه الأحد 8 صباحاً (دوام 9ص-5م):
                    </p>
                    <ul className="text-xs list-disc list-inside mr-4 space-y-0.5 text-green-900">
                      <li><strong>الوقت الكلي:</strong> 63 ساعة (من الخميس 5م → الأحد 8ص)</li>
                      <li><strong>الوقت المحسوب:</strong> 0 ساعة (الموافقة كانت خارج أوقات العمل تماماً)</li>
                      <li><strong>النتيجة:</strong> <span className="text-purple-700 font-semibold">لا يُحاسب الموظف</span> لأن الطلب وصل وتمت الموافقة خارج أوقات عمله</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {userReportData.length === 0 ? (
          <Card className="shadow-lg border-none">
            <CardContent className="p-12 text-center">
              <p className="text-gray-500">لا توجد بيانات متاحة</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {userReportData.map(userData => (
              <Card key={userData.user.id} className="shadow-lg border-none">
                <CardHeader 
                  className="border-b bg-gradient-to-r from-blue-50 to-white cursor-pointer hover:bg-blue-100 transition-colors"
                  onClick={() => setExpandedUsers(prev => ({...prev, [userData.user.id]: !prev[userData.user.id]}))}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <CardTitle className="text-2xl">{getUserDisplayName(userData.user)}</CardTitle>
                        {userData.user.work_periods && userData.user.work_periods.length > 0 && (
                          <Tooltip>
                            <TooltipTrigger>
                              <div className="w-5 h-5 bg-blue-100 rounded-full flex items-center justify-center cursor-help hover:bg-blue-200 transition-colors">
                                <Clock className="w-3 h-3 text-blue-600" />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-md text-right p-4" dir="rtl">
                              <p className="font-bold text-base mb-3 text-gray-900 border-b pb-2">⏰ فترات عمل الموظف:</p>
                              <div className="space-y-3">
                                {userData.user.work_periods.map((period, idx) => {
                                  const daysMap = {
                                    sunday: 'الأحد',
                                    monday: 'الاثنين',
                                    tuesday: 'الثلاثاء',
                                    wednesday: 'الأربعاء',
                                    thursday: 'الخميس',
                                    friday: 'الجمعة',
                                    saturday: 'السبت',
                                    Sun: 'الأحد',
                                    Mon: 'الاثنين',
                                    Tue: 'الثلاثاء',
                                    Wed: 'الأربعاء',
                                    Thu: 'الخميس',
                                    Fri: 'الجمعة',
                                    Sat: 'السبت',
                                    0: 'الأحد',
                                    1: 'الاثنين',
                                    2: 'الثلاثاء',
                                    3: 'الأربعاء',
                                    4: 'الخميس',
                                    5: 'الجمعة',
                                    6: 'السبت'
                                  };
                                  
                                  // التحقق من صيغ مختلفة للأيام
                                  let days = 'غير محدد';
                                  if (period.working_days && Array.isArray(period.working_days) && period.working_days.length > 0) {
                                    days = period.working_days.map(d => daysMap[d] || daysMap[d.toString()] || d).join('، ');
                                  } else if (period.days && Array.isArray(period.days) && period.days.length > 0) {
                                    days = period.days.map(d => daysMap[d] || daysMap[d.toString()] || d).join('، ');
                                  }
                                  
                                  return (
                                    <div key={idx} className="bg-gradient-to-l from-blue-50 to-blue-100 p-3 rounded-lg border border-blue-200">
                                      <p className="font-semibold text-sm text-blue-900 mb-1">الفترة {idx + 1}:</p>
                                      <div className="flex items-center gap-2 mb-2">
                                        <span className="text-xs bg-blue-600 text-white px-2 py-1 rounded">📅</span>
                                        <p className="text-sm font-medium text-gray-800">{days}</p>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs bg-blue-600 text-white px-2 py-1 rounded">🕐</span>
                                        <p className="text-sm font-bold text-blue-700">{period.start_time} - {period.end_time}</p>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                              {userData.user.work_periods.length > 1 && (
                                <p className="text-xs text-gray-600 mt-3 pt-2 border-t">
                                  💡 الموظف لديه {userData.user.work_periods.length} فترات عمل مختلفة
                                </p>
                              )}
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                      <div className="flex gap-2 text-sm text-gray-600">
                        <span>{userData.user.email}</span>
                        {userData.user.employee_number && (
                          <span>• الرقم الوظيفي: {userData.user.employee_number}</span>
                        )}
                        {userData.user.department && (
                          <span>• {userData.user.department}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {userData.delayRate > 30 ? (
                        <div className="flex items-center gap-2">
                          <Badge className="bg-red-100 text-red-800">
                            <TrendingDown className="w-4 h-4 ml-1" />
                            أداء ضعيف ({(((userData.onTimeCount + userData.exceptionCount) / userData.completedApprovals) * 100).toFixed(2)}%)
                          </Badge>
                          <Tooltip>
                            <TooltipTrigger>
                              <div className="w-5 h-5 bg-red-100 rounded-full flex items-center justify-center cursor-help hover:bg-red-200 transition-colors">
                                <AlertTriangle className="w-3 h-3 text-red-600" />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-md max-h-[500px] overflow-y-auto text-right p-4" dir="rtl">
                              <p className="font-bold text-base mb-3 text-gray-900 border-b pb-2">📊 كيف تم حساب نسبة الالتزام بالوقت؟</p>
                              <div className="space-y-2 text-sm">
                                <div className="bg-green-50 border border-green-200 p-3 rounded-lg">
                                  <p className="font-semibold text-green-800 mb-1">✅ في الوقت:</p>
                                  <p className="text-green-900">{userData.onTimeCount} طلب</p>
                                </div>
                                <div className="bg-orange-50 border border-orange-200 p-3 rounded-lg">
                                  <p className="font-semibold text-orange-800 mb-1">⚠️ متأخر (مستثنى):</p>
                                  <p className="text-orange-900">{userData.exceptionCount} طلب</p>
                                </div>
                                <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg">
                                  <p className="font-semibold text-blue-800 mb-1">📝 إجمالي المعتمد:</p>
                                  <p className="text-blue-900">{userData.completedApprovals} طلب</p>
                                </div>
                                <div className="bg-gray-100 border-2 border-gray-300 p-3 rounded-lg">
                                  <p className="font-bold text-gray-900 mb-2">🧮 المعادلة:</p>
                                  <p className="text-gray-800 font-mono text-xs mb-2">
                                    ({userData.onTimeCount} + {userData.exceptionCount}) ÷ {userData.completedApprovals} × 100
                                  </p>
                                  <p className="text-gray-800 font-mono text-xs">
                                    = {userData.onTimeCount + userData.exceptionCount} ÷ {userData.completedApprovals} × 100
                                  </p>
                                  <p className="text-gray-800 font-mono text-xs font-bold mt-2">
                                    = {(((userData.onTimeCount + userData.exceptionCount) / userData.completedApprovals) * 100).toFixed(2)}%
                                  </p>
                                </div>
                                <p className="text-xs text-gray-600 mt-2 bg-blue-50 p-2 rounded border border-blue-200">
                                  💡 <strong>ملاحظة:</strong> النسبة تشمل الطلبات في الوقت + المستثناة من حساب التأخير
                                </p>
                                <div className="mt-2 bg-gray-50 p-3 rounded border border-gray-200">
                                  <p className="text-xs font-semibold text-gray-700 mb-2">📊 معايير التقييم:</p>
                                  <div className="space-y-1 text-xs text-gray-600">
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                                      <span><strong>ممتاز:</strong> نسبة الالتزام 90% وأكثر (تأخير 10% أو أقل)</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                                      <span><strong>متوسط:</strong> نسبة الالتزام 70% - 89% (تأخير 11% - 30%)</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                                      <span><strong>ضعيف:</strong> نسبة الالتزام أقل من 70% (تأخير أكثر من 30%)</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      ) : userData.delayRate > 10 ? (
                        <div className="flex items-center gap-2">
                          <Badge className="bg-amber-100 text-amber-800">
                            <Clock className="w-4 h-4 ml-1" />
                            أداء متوسط ({(((userData.onTimeCount + userData.exceptionCount) / userData.completedApprovals) * 100).toFixed(2)}%)
                          </Badge>
                          <Tooltip>
                            <TooltipTrigger>
                              <div className="w-5 h-5 bg-amber-100 rounded-full flex items-center justify-center cursor-help hover:bg-amber-200 transition-colors">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-md max-h-[500px] overflow-y-auto text-right p-4" dir="rtl">
                              <p className="font-bold text-base mb-3 text-gray-900 border-b pb-2">📊 كيف تم حساب نسبة الالتزام بالوقت؟</p>
                              <div className="space-y-2 text-sm">
                                <div className="bg-green-50 border border-green-200 p-3 rounded-lg">
                                  <p className="font-semibold text-green-800 mb-1">✅ في الوقت:</p>
                                  <p className="text-green-900">{userData.onTimeCount} طلب</p>
                                </div>
                                <div className="bg-orange-50 border border-orange-200 p-3 rounded-lg">
                                  <p className="font-semibold text-orange-800 mb-1">⚠️ متأخر (مستثنى):</p>
                                  <p className="text-orange-900">{userData.exceptionCount} طلب</p>
                                </div>
                                <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg">
                                  <p className="font-semibold text-blue-800 mb-1">📝 إجمالي المعتمد:</p>
                                  <p className="text-blue-900">{userData.completedApprovals} طلب</p>
                                </div>
                                <div className="bg-gray-100 border-2 border-gray-300 p-3 rounded-lg">
                                  <p className="font-bold text-gray-900 mb-2">🧮 المعادلة:</p>
                                  <p className="text-gray-800 font-mono text-xs mb-2">
                                    ({userData.onTimeCount} + {userData.exceptionCount}) ÷ {userData.completedApprovals} × 100
                                  </p>
                                  <p className="text-gray-800 font-mono text-xs">
                                    = {userData.onTimeCount + userData.exceptionCount} ÷ {userData.completedApprovals} × 100
                                  </p>
                                  <p className="text-gray-800 font-mono text-xs font-bold mt-2">
                                    = {(((userData.onTimeCount + userData.exceptionCount) / userData.completedApprovals) * 100).toFixed(2)}%
                                  </p>
                                </div>
                                <p className="text-xs text-gray-600 mt-2 bg-blue-50 p-2 rounded border border-blue-200">
                                  💡 <strong>ملاحظة:</strong> النسبة تشمل الطلبات في الوقت + المستثناة من حساب التأخير
                                </p>
                                <div className="mt-2 bg-gray-50 p-3 rounded border border-gray-200">
                                  <p className="text-xs font-semibold text-gray-700 mb-2">📊 معايير التقييم:</p>
                                  <div className="space-y-1 text-xs text-gray-600">
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                                      <span><strong>ممتاز:</strong> نسبة الالتزام 90% وأكثر (تأخير 10% أو أقل)</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                                      <span><strong>متوسط:</strong> نسبة الالتزام 70% - 89% (تأخير 11% - 30%)</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                                      <span><strong>ضعيف:</strong> نسبة الالتزام أقل من 70% (تأخير أكثر من 30%)</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Badge className="bg-green-100 text-green-800">
                            <TrendingUp className="w-4 h-4 ml-1" />
                            أداء ممتاز ({(((userData.onTimeCount + userData.exceptionCount) / userData.completedApprovals) * 100).toFixed(2)}%)
                          </Badge>
                          <Tooltip>
                            <TooltipTrigger>
                              <div className="w-5 h-5 bg-green-100 rounded-full flex items-center justify-center cursor-help hover:bg-green-200 transition-colors">
                                <AlertTriangle className="w-3 h-3 text-green-600" />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-md max-h-[500px] overflow-y-auto text-right p-4" dir="rtl">
                              <p className="font-bold text-base mb-3 text-gray-900 border-b pb-2">📊 كيف تم حساب نسبة الالتزام بالوقت؟</p>
                              <div className="space-y-2 text-sm">
                                <div className="bg-green-50 border border-green-200 p-3 rounded-lg">
                                  <p className="font-semibold text-green-800 mb-1">✅ في الوقت:</p>
                                  <p className="text-green-900">{userData.onTimeCount} طلب</p>
                                </div>
                                <div className="bg-orange-50 border border-orange-200 p-3 rounded-lg">
                                  <p className="font-semibold text-orange-800 mb-1">⚠️ متأخر (مستثنى):</p>
                                  <p className="text-orange-900">{userData.exceptionCount} طلب</p>
                                </div>
                                <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg">
                                  <p className="font-semibold text-blue-800 mb-1">📝 إجمالي المعتمد:</p>
                                  <p className="text-blue-900">{userData.completedApprovals} طلب</p>
                                </div>
                                <div className="bg-gray-100 border-2 border-gray-300 p-3 rounded-lg">
                                  <p className="font-bold text-gray-900 mb-2">🧮 المعادلة:</p>
                                  <p className="text-gray-800 font-mono text-xs mb-2">
                                    ({userData.onTimeCount} + {userData.exceptionCount}) ÷ {userData.completedApprovals} × 100
                                  </p>
                                  <p className="text-gray-800 font-mono text-xs">
                                    = {userData.onTimeCount + userData.exceptionCount} ÷ {userData.completedApprovals} × 100
                                  </p>
                                  <p className="text-gray-800 font-mono text-xs font-bold mt-2">
                                    = {(((userData.onTimeCount + userData.exceptionCount) / userData.completedApprovals) * 100).toFixed(2)}%
                                  </p>
                                </div>
                                <p className="text-xs text-gray-600 mt-2 bg-blue-50 p-2 rounded border border-blue-200">
                                  💡 <strong>ملاحظة:</strong> النسبة تشمل الطلبات في الوقت + المستثناة من حساب التأخير
                                </p>
                                <div className="mt-2 bg-gray-50 p-3 rounded border border-gray-200">
                                  <p className="text-xs font-semibold text-gray-700 mb-2">📊 معايير التقييم:</p>
                                  <div className="space-y-1 text-xs text-gray-600">
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                                      <span><strong>ممتاز:</strong> نسبة الالتزام 90% وأكثر (تأخير 10% أو أقل)</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                                      <span><strong>متوسط:</strong> نسبة الالتزام 70% - 89% (تأخير 11% - 30%)</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                                      <span><strong>ضعيف:</strong> نسبة الالتزام أقل من 70% (تأخير أكثر من 30%)</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <span className="font-semibold">{userData.totalApprovals}</span>
                        <span>موافقة</span>
                      </div>
                      <div className="p-2">
                        {expandedUsers[userData.user.id] ? (
                          <ChevronUp className="w-5 h-5 text-blue-600" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-blue-600" />
                        )}
                      </div>
                    </div>
                  </div>
                </CardHeader>
                {expandedUsers[userData.user.id] && (
                  <CardContent className="p-6">
                  <div className="space-y-6 mb-6">
                    {/* قسم حالات الموافقات */}
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-1 h-6 bg-blue-600 rounded"></div>
                        <h3 className="text-lg font-bold text-gray-900">حالات الموافقات</h3>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                        <div className="bg-blue-50 rounded-lg p-4 border-2 border-blue-200">
                          <p className="text-sm text-gray-600 mb-1">إجمالي الموافقات</p>
                          <p className="text-2xl font-bold text-blue-700">{userData.totalApprovals}</p>
                        </div>
                        <div className="bg-purple-50 rounded-lg p-4 border-2 border-purple-200">
                          <p className="text-sm text-gray-600 mb-1">بإنتظار التأكيد</p>
                          <p className="text-2xl font-bold text-purple-700">{userData.awaitingConfirmationApprovals}</p>
                        </div>
                        <div className="bg-amber-50 rounded-lg p-4 border-2 border-amber-200">
                          <p className="text-sm text-gray-600 mb-1">قيد الانتظار</p>
                          <p className="text-2xl font-bold text-amber-700">{userData.pendingApprovals}</p>
                        </div>
                        <div className="bg-gray-50 rounded-lg p-4 border-2 border-gray-200">
                          <p className="text-sm text-gray-600 mb-1">بإنتظار الوصول</p>
                          <p className="text-2xl font-bold text-gray-700">{userData.awaitingArrivalApprovals}</p>
                        </div>
                        <div className="bg-green-50 rounded-lg p-4 border-2 border-green-200">
                          <p className="text-sm text-gray-600 mb-1">تم الاعتماد</p>
                          <p className="text-2xl font-bold text-green-700">{userData.completedApprovals}</p>
                        </div>
                        <div className="bg-red-50 rounded-lg p-4 border-2 border-red-200">
                          <p className="text-sm text-gray-600 mb-1">مرفوض</p>
                          <p className="text-2xl font-bold text-red-700">{userData.rejectedApprovals}</p>
                        </div>
                      </div>
                    </div>

                    {/* قسم الحالات الزمنية */}
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-1 h-6 bg-purple-600 rounded"></div>
                        <h3 className="text-lg font-bold text-gray-900">الحالات الزمنية</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="bg-gray-50 rounded-lg p-4 border-2 border-gray-300">
                          <p className="text-sm text-gray-600 mb-1">جاري</p>
                          <p className="text-2xl font-bold text-gray-700">{userData.inProgressCount}</p>
                        </div>
                        <div className="bg-green-50 rounded-lg p-4 border-2 border-green-300">
                          <p className="text-sm text-gray-600 mb-1">في الوقت</p>
                          <p className="text-2xl font-bold text-green-700">{userData.onTimeCount}</p>
                        </div>
                        <div className="bg-red-50 rounded-lg p-4 border-2 border-red-300">
                          <p className="text-sm text-gray-600 mb-1">متأخر</p>
                          <p className="text-2xl font-bold text-red-700">{userData.delayedCount}</p>
                          <p className="text-xs text-red-600">{userData.delayRate}%</p>
                        </div>
                        <div className="bg-orange-50 rounded-lg p-4 border-2 border-orange-300">
                          <p className="text-sm text-gray-600 mb-1">متأخر (مستثنى)</p>
                          <p className="text-2xl font-bold text-orange-700">{userData.exceptionCount}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <TooltipProvider>
                      <table className="w-full border-collapse">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">رقم الطلب</th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">نوع الطلب</th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">تاريخ إنشاء الطلب</th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">المستوى</th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">الحالة</th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">المبلغ</th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">تاريخ وصول الطلب للاعتماد</th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">تاريخ الاعتماد</th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">
                              <div className="flex items-center justify-center gap-1">
                                الحد الزمني
                                <Tooltip>
                                  <TooltipTrigger>
                                    <HelpCircle className="w-4 h-4 text-blue-500" />
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs text-right" dir="rtl">
                                    <p className="font-semibold mb-1">الحد الزمني المتوقع</p>
                                    <p className="text-xs">الوقت الأقصى المحدد لإتمام الموافقة في هذا المستوى (يُحدد في إعدادات المستوى)</p>
                                  </TooltipContent>
                                </Tooltip>
                              </div>
                            </th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">
                              <div className="flex items-center justify-center gap-1">
                                الوقت الكلي
                                <Tooltip>
                                  <TooltipTrigger>
                                    <HelpCircle className="w-4 h-4 text-blue-500" />
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs text-right" dir="rtl">
                                    <p className="font-semibold mb-1">الوقت الكلي المستغرق</p>
                                    <p className="text-xs">الوقت الفعلي الذي استغرقه الموظف من استلام الطلب حتى اتخاذ القرار (24 ساعة في اليوم، بما في ذلك أوقات العمل وخارجها)</p>
                                  </TooltipContent>
                                </Tooltip>
                              </div>
                            </th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">
                              <div className="flex items-center justify-center gap-1">
                                الوقت المحسوب
                                <Tooltip>
                                  <TooltipTrigger>
                                    <HelpCircle className="w-4 h-4 text-blue-500" />
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs text-right" dir="rtl">
                                   <p className="font-semibold mb-1">الوقت المُستخدم لتحديد التأخير</p>
                                   <p className="text-xs mb-2">هذا هو الوقت الذي يُحاسب عليه الموظف ويُقارن بالحد الزمني:</p>
                                   <ul className="text-xs list-disc list-inside space-y-1">
                                     <li><strong>أوقات العمل:</strong> يُحسب فقط ضمن فترات عمل الموظف</li>
                                     <li><strong>خارج أوقات العمل:</strong> صفر (الموافقة تمت خارج الدوام)</li>
                                     <li><strong>الوقت الكلي:</strong> يُحسب 24 ساعة</li>
                                   </ul>
                                  </TooltipContent>
                                </Tooltip>
                              </div>
                            </th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">
                              <div className="flex items-center justify-center gap-1">
                                طريقة الحساب
                                <Tooltip>
                                  <TooltipTrigger>
                                    <HelpCircle className="w-4 h-4 text-blue-500" />
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs text-right" dir="rtl">
                                   <p className="font-semibold mb-1">كيف تم احتساب الوقت المحسوب؟</p>
                                   <ul className="text-xs list-disc list-inside space-y-1">
                                     <li><strong>أوقات العمل:</strong> احتساب الوقت ضمن فترات عمل الموظف فقط</li>
                                     <li><strong>خارج أوقات العمل:</strong> الموافقة تمت خارج الدوام تماماً (= صفر)</li>
                                     <li><strong>الوقت الكلي (لا توجد فترات عمل):</strong> لا يوجد جدول عمل للموظف</li>
                                     <li><strong>الوقت الكلي (24 ساعة):</strong> تم إلغاء احتساب أوقات العمل من الفلاتر</li>
                                   </ul>
                                  </TooltipContent>
                                </Tooltip>
                              </div>
                            </th>
                            <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border border-gray-300">التقييم</th>
                          </tr>
                        </thead>
                      <tbody className="divide-y divide-gray-200">
                        {userData.approvalDetails.map((detail, idx) => {
                          const timeLimitSeconds = detail.timeLimit ? detail.timeLimit * 60 : 0;
                          const timeLimitHours = Math.floor(timeLimitSeconds / 3600);
                          const timeLimitMinutes = Math.floor((timeLimitSeconds % 3600) / 60);
                          const timeLimitSecs = timeLimitSeconds % 60;
                          const timeLimitFormatted = detail.timeLimit 
                            ? `${timeLimitHours}س ${timeLimitMinutes}د ${timeLimitSecs}ث`
                            : '-';
                          
                          const calculatedSeconds = Math.floor(detail.calculatedMinutes * 60);
                          const calculatedHours = Math.floor(calculatedSeconds / 3600);
                          const calculatedMins = Math.floor((calculatedSeconds % 3600) / 60);
                          const calculatedSecs = calculatedSeconds % 60;
                          const calculatedFormatted = detail.calculatedMinutes > 0 
                            ? `${calculatedHours}س ${calculatedMins}د ${calculatedSecs}ث`
                            : detail.calculationMethod === 'خارج أوقات العمل (0 دقيقة)' 
                              ? '0س 0د 0ث'
                              : '-';
                          
                          return (
                            <tr key={idx} className="hover:bg-gray-50">
                              <td className="px-4 py-3 text-center border border-gray-300">
                                <button
                                  onClick={() => navigate(createPageUrl("RequestDetails") + "?id=" + detail.requestId)}
                                  className="text-blue-600 hover:underline font-medium"
                                >
                                  {detail.requestNumber}
                                </button>
                              </td>
                              <td className="px-4 py-3 text-center text-sm text-gray-700 border border-gray-300">{detail.requestType}</td>
                              <td className="px-4 py-3 text-center text-sm text-gray-600 border border-gray-300">
                                {formatDateTime(detail.createdDate)}
                              </td>
                              <td className="px-4 py-3 text-center text-sm text-gray-700 border border-gray-300">
                                {typeof detail.level === 'string' ? detail.level : `المستوى ${detail.level}`}
                              </td>
                              <td className="px-4 py-3 text-center border border-gray-300">
                                {detail.status === 'awaiting_confirmation' && (
                                  <Badge className="bg-purple-100 text-purple-800">بإنتظار التأكيد</Badge>
                                )}
                                {detail.status === 'pending' && (
                                  <Badge className="bg-amber-100 text-amber-800">قيد الانتظار</Badge>
                                )}
                                {detail.status === 'awaiting_arrival' && (
                                  <Badge className="bg-gray-100 text-gray-800">بإنتظار الوصول</Badge>
                                )}
                                {detail.status === 'approved' && (
                                  <Badge className="bg-green-100 text-green-800">معتمد</Badge>
                                )}
                                {detail.status === 'rejected' && (
                                  <Badge className="bg-red-100 text-red-800">مرفوض</Badge>
                                )}
                              </td>
                              <td className="px-4 py-3 text-center text-sm text-gray-700 border border-gray-300">
                                {detail.amount?.toLocaleString('ar-SA')} ريال
                              </td>
                              <td className="px-4 py-3 text-center text-sm text-gray-600 border border-gray-300">
                                {detail.startDate ? formatDateTime(detail.startDate) : '-'}
                              </td>
                              <td className="px-4 py-3 text-center text-sm text-gray-600 border border-gray-300">
                                {detail.actionDate ? formatDateTime(detail.actionDate) : detail.endDate ? formatDateTime(detail.endDate) : '-'}
                              </td>
                              <td className="px-4 py-3 text-center text-sm text-gray-600 font-mono border border-gray-300">
                                {timeLimitFormatted}
                              </td>
                              <td className="px-4 py-3 text-center text-sm text-gray-700 font-mono border border-gray-300">
                                {detail.processingTime || '-'}
                              </td>
                              <td className="px-4 py-3 text-center text-sm font-mono border border-gray-300">
                                <span className={
                                  detail.calculationMethod === 'خارج أوقات العمل (0 دقيقة)' 
                                    ? 'text-gray-500 font-bold' 
                                    : detail.isDelayed 
                                      ? 'text-red-700 font-bold' 
                                      : 'text-green-700 font-bold'
                                }>
                                  {calculatedFormatted}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-center text-xs border border-gray-300">
                                <Badge variant="outline" className="whitespace-nowrap text-[10px]">
                                  {detail.calculationMethod}
                                </Badge>
                              </td>
                              <td className="px-4 py-3 text-center border border-gray-300">
                                <div className="flex items-center justify-center gap-2">
                                  {detail.status === 'approved' && (
                                    detail.isException ? (
                                      <Badge className="bg-orange-100 text-orange-800">
                                        <AlertTriangle className="w-3 h-3 ml-1" />
                                        متأخر (مستثنى)
                                      </Badge>
                                    ) : detail.isDelayed ? (
                                      <Badge className="bg-red-100 text-red-800">
                                        <AlertTriangle className="w-3 h-3 ml-1" />
                                        متأخر
                                      </Badge>
                                    ) : (
                                      <Badge className="bg-green-100 text-green-800">
                                        <CheckCircle className="w-3 h-3 ml-1" />
                                        في الوقت
                                      </Badge>
                                    )
                                  )}
                                  {detail.status === 'awaiting_confirmation' && (
                                    <Badge className="bg-purple-100 text-purple-800">
                                      <Clock className="w-3 h-3 ml-1" />
                                      بإنتظار التأكيد
                                    </Badge>
                                  )}
                                  {detail.status === 'pending' && (
                                    <Badge className="bg-amber-100 text-amber-800">
                                      <Clock className="w-3 h-3 ml-1" />
                                      قيد الانتظار
                                    </Badge>
                                  )}
                                  {detail.status === 'awaiting_arrival' && (
                                    <Badge className="bg-gray-100 text-gray-800">
                                      <Clock className="w-3 h-3 ml-1" />
                                      بإنتظار الوصول
                                    </Badge>
                                  )}
                                  {detail.status === 'approved' && detail.timeLimit && (
                                    <Tooltip>
                                      <TooltipTrigger>
                                        <div className={`w-5 h-5 rounded-full flex items-center justify-center cursor-help ${
                                          detail.isException ? 'bg-orange-100' : detail.isDelayed ? 'bg-red-100' : 'bg-green-100'
                                        }`}>
                                          <Info className={`w-3.5 h-3.5 ${
                                            detail.isException ? 'text-orange-600' : detail.isDelayed ? 'text-red-600' : 'text-green-600'
                                          }`} />
                                        </div>
                                      </TooltipTrigger>
                                      <TooltipContent className="max-w-md max-h-[500px] overflow-y-auto text-right" dir="rtl">
                                        {detail.isException ? (
                                          <>
                                            <p className="font-bold text-base mb-3 border-b pb-2 text-orange-900">
                                              🔔 طلب مستثنى من حساب التأخير
                                            </p>
                                            <div className="space-y-2 text-sm">
                                              <div className="bg-orange-50 p-2 rounded border border-orange-200">
                                                <p className="text-orange-900 font-semibold mb-1">سبب الاستثناء:</p>
                                                <p className="text-orange-800">{detail.exceptionReason || 'لم يتم تحديد السبب'}</p>
                                              </div>
                                              <div className="bg-gray-50 p-2 rounded">
                                                <p className="text-gray-700">• <strong>الحد الزمني المسموح:</strong> {timeLimitFormatted}</p>
                                              </div>
                                              <div className="bg-blue-50 p-2 rounded border border-blue-200">
                                                <p className="text-blue-900">• <strong>الوقت المحسوب:</strong> {calculatedFormatted}</p>
                                                <p className="text-xs text-blue-700 mt-1">({detail.calculationMethod})</p>
                                              </div>
                                            </div>
                                          </>
                                        ) : (
                                          <>
                                            <p className="font-bold text-base mb-3 border-b pb-2">
                                              {detail.isDelayed ? '⚠️ سبب التأخير:' : '✅ سبب عدم التأخير:'}
                                        </p>
                                        <div className="space-y-2 text-sm">
                                          <div className="bg-gray-50 p-2 rounded">
                                            <p className="text-gray-700">• <strong>الحد الزمني المسموح:</strong> {timeLimitFormatted}</p>
                                          </div>
                                          <div className="bg-blue-50 p-2 rounded border border-blue-200">
                                            <p className="text-blue-900">• <strong>الوقت المحسوب (للمحاسبة):</strong> {calculatedFormatted}</p>
                                            <p className="text-xs text-blue-700 mt-1">({detail.calculationMethod})</p>
                                          </div>

                                          <div className="bg-purple-50 p-3 rounded border border-purple-200 mt-3">
                                            <p className="text-purple-900 font-bold mb-2">🧮 كيف تم الحساب؟</p>
                                            {detail.calculationMethod === 'خارج أوقات العمل (0 دقيقة)' ? (
                                              <div className="text-xs text-purple-800 space-y-2">
                                                <div className="bg-white p-2 rounded">
                                                  <p className="font-semibold text-purple-900 mb-1">📅 الفترة الزمنية:</p>
                                                  <p>• من: <strong className="text-blue-700">{formatDateTime(detail.startDate)}</strong></p>
                                                  <p>• إلى: <strong className="text-blue-700">{formatDateTime(detail.endDate)}</strong></p>
                                                  <p>• المدة الإجمالية: <strong className="text-orange-600">{detail.processingTime}</strong></p>
                                                </div>
                                                <div className="bg-white p-2 rounded">
                                                  <p className="font-semibold text-purple-900 mb-1">⏰ فترات عمل الموظف:</p>
                                                  {userData.user.work_periods && userData.user.work_periods.length > 0 ? (
                                                    userData.user.work_periods.map((period, idx) => {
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
                                            ) : detail.calculationMethod === 'أوقات العمل' ? (
                                              (() => {
                                                // التأكد من معاملة التواريخ كـ UTC
                                                let startStr = detail.startDate;
                                                let endStr = detail.endDate;
                                                if (typeof startStr === 'string' && !startStr.endsWith('Z') && !startStr.includes('+')) {
                                                  startStr = startStr + 'Z';
                                                }
                                                if (typeof endStr === 'string' && !endStr.endsWith('Z') && !endStr.includes('+')) {
                                                  endStr = endStr + 'Z';
                                                }

                                                const start = new Date(startStr);
                                                const end = new Date(endStr);
                                                const workPeriods = userData.user.work_periods || [];
                                                const daysMap = {
                                                  0: 'الأحد', 1: 'الاثنين', 2: 'الثلاثاء', 3: 'الأربعاء', 
                                                  4: 'الخميس', 5: 'الجمعة', 6: 'السبت',
                                                  sunday: 'الأحد', monday: 'الاثنين', tuesday: 'الثلاثاء',
                                                  wednesday: 'الأربعاء', thursday: 'الخميس', friday: 'الجمعة', saturday: 'السبت'
                                                };

                                                const periodBreakdown = [];
                                                let currentDate = new Date(start);
                                                let totalCalculatedMinutes = 0;

                                                while (currentDate < end) {
                                                  const dayOfWeek = currentDate.getUTCDay();
                                                  const dayName = daysMap[dayOfWeek];

                                                  for (const period of workPeriods) {
                                                    const workingDays = period.working_days || period.days || [];
                                                    const isDayIncluded = workingDays.some(day => {
                                                      if (typeof day === 'number') return day === dayOfWeek;
                                                      if (typeof day === 'string') {
                                                        return day.toLowerCase() === daysMap[dayOfWeek].toLowerCase() || 
                                                               day.toLowerCase() === daysMap[dayOfWeek].substring(0, 3).toLowerCase() ||
                                                               day === dayOfWeek.toString();
                                                      }
                                                      return false;
                                                    });

                                                    if (!isDayIncluded) continue;

                                                    const [startHour, startMinute] = period.start_time.split(':').map(Number);
                                                    const [endHour, endMinute] = period.end_time.split(':').map(Number);

                                                    // إنشاء أوقات العمل في UTC (تحويل من التوقيت السعودي UTC+3)
                                                    const periodStart = new Date(Date.UTC(
                                                      currentDate.getUTCFullYear(),
                                                      currentDate.getUTCMonth(),
                                                      currentDate.getUTCDate(),
                                                      startHour - 3,
                                                      startMinute,
                                                      0,
                                                      0
                                                    ));

                                                    const periodEnd = new Date(Date.UTC(
                                                      currentDate.getUTCFullYear(),
                                                      currentDate.getUTCMonth(),
                                                      currentDate.getUTCDate(),
                                                      endHour - 3,
                                                      endMinute,
                                                      0,
                                                      0
                                                    ));

                                                    const overlapStart = currentDate < periodStart ? periodStart : currentDate;
                                                    const overlapEnd = end > periodEnd ? periodEnd : end;

                                                    if (overlapStart < overlapEnd) {
                                                      const diffMs = overlapEnd - overlapStart;
                                                      const minutes = diffMs / (1000 * 60);
                                                      totalCalculatedMinutes += minutes;

                                                      const totalSeconds = Math.floor(diffMs / 1000);
                                                      const hours = Math.floor(totalSeconds / 3600);
                                                      const mins = Math.floor((totalSeconds % 3600) / 60);
                                                      const secs = totalSeconds % 60;

                                                      periodBreakdown.push({
                                                        day: dayName,
                                                        from: formatDateTime(overlapStart),
                                                        to: formatDateTime(overlapEnd),
                                                        duration: `${hours}س ${mins}د ${secs}ث`
                                                      });
                                                    }
                                                  }

                                                  currentDate.setUTCDate(currentDate.getUTCDate() + 1);
                                                  currentDate.setUTCHours(0, 0, 0, 0);
                                                }

                                                return (
                                                  <div className="text-xs text-purple-800 space-y-2">
                                                    <div className="bg-white p-2 rounded">
                                                      <p className="font-semibold text-purple-900 mb-1">📅 الفترة الزمنية:</p>
                                                      <p>• من: <strong className="text-blue-700">{formatDateTime(detail.startDate)}</strong></p>
                                                      <p>• إلى: <strong className="text-blue-700">{formatDateTime(detail.endDate)}</strong></p>
                                                      <p>• المدة الإجمالية: <strong className="text-orange-600">{detail.processingTime}</strong></p>
                                                    </div>
                                                    <div className="bg-white p-2 rounded">
                                                      <p className="font-semibold text-purple-900 mb-1">⏰ فترات عمل الموظف:</p>
                                                      {workPeriods.length > 0 ? (
                                                        workPeriods.map((period, idx) => {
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
                                                    <div className="bg-green-50 border border-green-300 p-2 rounded">
                                                      <p className="font-semibold text-green-900 mb-2">✅ الفترات المحتسبة:</p>
                                                      {periodBreakdown.length > 0 ? (
                                                        periodBreakdown.map((item, idx) => (
                                                          <div key={idx} className="bg-white p-1.5 rounded mb-1.5 border border-green-200">
                                                            <p className="font-semibold text-green-800">{item.day}:</p>
                                                            <p className="text-green-700">من {item.from}</p>
                                                            <p className="text-green-700">إلى {item.to}</p>
                                                            <p className="font-bold text-green-900 mt-1">المدة: {item.duration}</p>
                                                          </div>
                                                        ))
                                                      ) : (
                                                        <p className="text-green-700">لا توجد فترات محتسبة</p>
                                                      )}
                                                    </div>
                                                    <div className="bg-blue-50 border border-blue-300 p-2 rounded">
                                                      <p className="font-bold text-blue-900 mb-1">📊 النتيجة:</p>
                                                      <p className="font-bold text-purple-900">→ الوقت المحسوب = <span className={detail.isDelayed ? "text-red-700" : "text-green-700"}>{calculatedFormatted}</span></p>
                                                    </div>
                                                  </div>
                                                );
                                              })()
                                            ) : detail.calculationMethod.includes('الوقت الكلي') ? (
                                              <div className="text-xs text-purple-800 space-y-2">
                                                <div className="bg-white p-2 rounded">
                                                  <p className="font-semibold text-purple-900 mb-1">📅 الفترة الزمنية:</p>
                                                  <p>• من: <strong className="text-blue-700">{formatDateTime(detail.startDate)}</strong></p>
                                                  <p>• إلى: <strong className="text-blue-700">{formatDateTime(detail.endDate)}</strong></p>
                                                  <p>• المدة الإجمالية: <strong className="text-orange-600">{detail.processingTime}</strong></p>
                                                </div>
                                                <div className="bg-white p-2 rounded">
                                                  <p className="font-semibold text-purple-900 mb-1">⏰ طريقة الحساب:</p>
                                                  {detail.calculationMethod.includes('لا توجد فترات عمل') ? (
                                                    <p>• الموظف ليس لديه فترات عمل محددة في النظام</p>
                                                  ) : (
                                                    <p>• تم إلغاء احتساب أوقات العمل من الفلاتر</p>
                                                  )}
                                                  <p>• تم احتساب الوقت بالكامل (24 ساعة)</p>
                                                </div>
                                                <div className="bg-blue-50 border border-blue-300 p-2 rounded">
                                                  <p className="font-bold text-blue-900 mb-1">📊 النتيجة:</p>
                                                  <p className="font-bold text-purple-900">→ الوقت المحسوب = <span className={detail.isDelayed ? "text-red-700" : "text-green-700"}>{calculatedFormatted}</span></p>
                                                </div>
                                              </div>
                                            ) : (
                                              <p className="text-xs text-purple-800">{detail.calculationMethod}</p>
                                            )}
                                          </div>

                                        </div>
                                          </>
                                        )}
                                        </TooltipContent>
                                        </Tooltip>
                                        )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      </table>
                    </TooltipProvider>
                  </div>
                </CardContent>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      <ReportFilterSidebar
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        filters={filters}
        onApplyFilters={setFilters}
        users={users}
        requestTypes={requestTypes}
        companies={companies}
      />
    </div>
  );
}

// دالة مساعدة لحساب الوقت الفعلي ضمن أوقات العمل فقط
function calculateWorkingMinutes(startDate, endDate, workPeriods) {
  if (!workPeriods || workPeriods.length === 0) {
    return 0;
  }

  const sortedPeriods = [...workPeriods].sort((a, b) => {
    const [aH, aM] = a.start_time.split(':').map(Number);
    const [bH, bM] = b.start_time.split(':').map(Number);
    return (aH * 60 + aM) - (bH * 60 + bM);
  });

  let totalMinutes = 0;
  
  // التأكد من معاملة التواريخ كـ UTC
  let start = startDate;
  let end = endDate;
  if (typeof startDate === 'string') {
    start = startDate.endsWith('Z') || startDate.includes('+') ? startDate : startDate + 'Z';
  }
  if (typeof endDate === 'string') {
    end = endDate.endsWith('Z') || endDate.includes('+') ? endDate : endDate + 'Z';
  }
  
  let currentDate = new Date(start);
  const finalEnd = new Date(end);

  while (currentDate < finalEnd) {
    const dayOfWeek = currentDate.getUTCDay();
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
      // التحقق من أيام العمل بصيغ مختلفة
      let workingDays = period.working_days || period.days || [];
      
      // إذا لم تكن أيام العمل محددة، نفترض أنها تعمل كل الأيام
      if (!workingDays || workingDays.length === 0) {
        workingDays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      }
      
      // التحقق من تطابق اليوم بصيغ مختلفة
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

      // إنشاء أوقات العمل في UTC (تحويل من التوقيت السعودي UTC+3)
      const periodStart = new Date(Date.UTC(
        currentDate.getUTCFullYear(),
        currentDate.getUTCMonth(),
        currentDate.getUTCDate(),
        startHour - 3,
        startMinute,
        0,
        0
      ));

      const periodEnd = new Date(Date.UTC(
        currentDate.getUTCFullYear(),
        currentDate.getUTCMonth(),
        currentDate.getUTCDate(),
        endHour - 3,
        endMinute,
        0,
        0
      ));

      const overlapStart = currentDate < periodStart ? periodStart : currentDate;
      const overlapEnd = finalEnd > periodEnd ? periodEnd : finalEnd;

      if (overlapStart < overlapEnd) {
        totalMinutes += (overlapEnd - overlapStart) / (1000 * 60);
      }
    }

    currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    currentDate.setUTCHours(0, 0, 0, 0);
  }

  return totalMinutes;
}