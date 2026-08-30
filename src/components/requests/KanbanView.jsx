import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, User, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, DollarSign, FileText, Building2, MapPin, Target, GitBranch, Paperclip, MessageSquare, CreditCard, TrendingUp, Edit, Copy, CheckSquare, Square } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { formatDate, formatDateTime } from "@/components/utils/dateHelpers";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import { DEFAULT_SETTINGS, ADDITIONAL_FIELDS } from "./RequestsCustomizeDialog";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";

const statusColors = {
  draft: "bg-gray-100 text-gray-800",
  automated_generated: "bg-purple-100 text-purple-800",
  returned_for_edit: "bg-orange-100 text-orange-800",
  pending: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-gray-100 text-gray-800",
  financially_executed: "bg-blue-100 text-blue-800",
  invoice_uploaded: "bg-indigo-100 text-indigo-800",
  accounting_recorded: "bg-purple-100 text-purple-800",
  completed: "bg-teal-100 text-teal-800"
};

const statusLabels = {
  draft: "مسودة",
  automated_generated: "طلب آلي يحتاج تأكيد",
  returned_for_edit: "معاد للتعديل",
  pending: "قيد الاعتماد",
  rejected: "مرفوض",
  cancelled: "ملغي",
  financially_executed: "بإنتظار التنفيذ المالي",
  invoice_uploaded: "إرفاق الفاتورة",
  accounting_recorded: "بإنتظار التقييد المحاسبي",
  completed: "مكتمل"
};

const columnColors = {
  draft: "bg-gray-100 border-gray-300",
  automated_generated: "bg-purple-50 border-purple-300",
  returned_for_edit: "bg-orange-50 border-orange-300",
  pending: "bg-amber-50 border-amber-300",
  financially_executed: "bg-blue-50 border-blue-300",
  invoice_uploaded: "bg-indigo-50 border-indigo-300",
  accounting_recorded: "bg-purple-50 border-purple-300",
  completed: "bg-teal-50 border-teal-300",
  rejected: "bg-red-50 border-red-300"
};

const columnHeaderColors = {
  draft: "bg-gray-200 text-gray-900",
  automated_generated: "bg-purple-200 text-purple-900",
  returned_for_edit: "bg-orange-200 text-orange-900",
  pending: "bg-amber-200 text-amber-900",
  financially_executed: "bg-blue-200 text-blue-900",
  invoice_uploaded: "bg-indigo-200 text-indigo-900",
  accounting_recorded: "bg-purple-200 text-purple-900",
  completed: "bg-teal-200 text-teal-900",
  rejected: "bg-red-200 text-red-900"
};

export default function KanbanView({ requests, typeLabels, customizeSettings, isSelectMode, selectedIds = [], onToggleSelect }) {
  const [expandedCards, setExpandedCards] = React.useState({});
  const settings = customizeSettings || DEFAULT_SETTINGS;
  const { toast } = useToast();
  
  // تجميع الطلبات
  const columns = [
    { id: 'draft', title: 'مسودة' },
    { id: 'returned_for_edit', title: 'معاد للتعديل' },
    { id: 'automated_generated', title: 'طلب آلي يحتاج تأكيد' },
    { id: 'pending', title: 'قيد الاعتماد' },
    { id: 'financially_executed', title: 'بإنتظار التنفيذ المالي' },
    { id: 'invoice_uploaded', title: 'إرفاق الفاتورة' },
    { id: 'accounting_recorded', title: 'بإنتظار التقييد المحاسبي' },
    { id: 'completed', title: 'مكتمل' },
    { id: 'rejected', title: 'مرفوض' }
  ];

  const groupedRequests = {};
  columns.forEach(col => {
    groupedRequests[col.id] = requests.filter(r => r.status === col.id);
  });
  
  // تحديد الأعمدة القابلة للطي والتي تبدأ مطوية إذا كانت فارغة
  const [draftExpanded, setDraftExpanded] = React.useState(groupedRequests['draft'].length > 0);
  const [automatedGeneratedExpanded, setAutomatedGeneratedExpanded] = React.useState(groupedRequests['automated_generated'].length > 0);
  const [returnedExpanded, setReturnedExpanded] = React.useState(groupedRequests['returned_for_edit'].length > 0);
  const [rejectedExpanded, setRejectedExpanded] = React.useState(false);

  // جلب المستخدمين والموافقات لعرض المعتمدين
  const { data: approvals = [] } = useQuery({
    queryKey: ['approvals-for-kanban'],
    queryFn: () => base44.entities.Approval.list(),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-for-kanban'],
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

  const { data: approvalSettings = [] } = useQuery({
    queryKey: ['approval-settings-for-kanban'],
    queryFn: () => base44.entities.ApprovalSettings.list(),
  });

  const { data: comments = [] } = useQuery({
    queryKey: ['comments-for-kanban'],
    queryFn: () => base44.entities.Comment.list(),
  });

  const { data: automatedRequests = [] } = useQuery({
    queryKey: ['automated-requests-for-kanban'],
    queryFn: () => base44.entities.AutomatedRequest.list(),
  });

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types-for-kanban'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-for-kanban'],
    queryFn: () => base44.entities.Company.list(),
  });

  const toggleCardExpansion = (requestId) => {
    setExpandedCards(prev => ({
      ...prev,
      [requestId]: !prev[requestId]
    }));
  };

  // تحديد/إلغاء تحديد عمود كامل
  const toggleColumnSelect = (columnId) => {
    if (!onToggleSelect) return;
    const columnRequestIds = groupedRequests[columnId].map(r => r.id);
    const allSelected = columnRequestIds.every(id => selectedIds.includes(id));
    if (allSelected) {
      // إلغاء تحديد الكل في هذا العمود
      columnRequestIds.forEach(id => {
        if (selectedIds.includes(id)) onToggleSelect(id);
      });
    } else {
      // تحديد الكل في هذا العمود
      columnRequestIds.forEach(id => {
        if (!selectedIds.includes(id)) onToggleSelect(id);
      });
    }
  };

  const isColumnFullySelected = (columnId) => {
    const columnRequestIds = groupedRequests[columnId].map(r => r.id);
    return columnRequestIds.length > 0 && columnRequestIds.every(id => selectedIds.includes(id));
  };

  const isColumnPartiallySelected = (columnId) => {
    const columnRequestIds = groupedRequests[columnId].map(r => r.id);
    return columnRequestIds.some(id => selectedIds.includes(id)) && !isColumnFullySelected(columnId);
  };

  const getApproversForRequest = (requestId) => {
    const requestApprovals = approvals.filter(a => a.request_id === requestId);
    const approverEmails = [...new Set(requestApprovals.map(a => a.approver_email))];
    return approverEmails.map(email => users.find(u => u.email === email)).filter(Boolean);
  };

  const getCreatorInfo = (request) => {
    // البحث بناءً على creator_phone فقط (تجاهل created_by لأنه حقل تلقائي)
    if (request.creator_phone) {
      const creator = users.find(u => 
        u.phone_number === request.creator_phone || 
        u.mobile_number === request.creator_phone
      );
      return creator;
    }
    return null;
  };

  // دالة لحساب الحالة الزمنية
  const calculateTimeStatus = (request) => {
    // دعم الحالات: pending, financially_executed, accounting_recorded
    if (!['pending', 'financially_executed', 'accounting_recorded'].includes(request.status)) {
      return null;
    }
    
    const pendingApprovals = approvals.filter(a => 
      a.request_id === request.id && 
      a.status === 'pending'
    );
    
    if (pendingApprovals.length === 0) return null;
    
    const currentLevel = pendingApprovals[0].level;
    const startDate = pendingApprovals[0].start_date;
    
    if (!startDate) return null;
    
    const levelSettings = approvalSettings.find(s => 
      s.request_type_id === request.request_type_id && 
      s.level === currentLevel
    );
    
    if (!levelSettings || !levelSettings.time_limit_minutes) {
      // لا يوجد حد زمني
      const now = new Date();
      const start = new Date(startDate);
      const diffMs = now - start;
      const diffMinutes = Math.floor(diffMs / (1000 * 60));
      const hours = Math.floor(diffMinutes / 60);
      const minutes = diffMinutes % 60;
      
      return {
        type: 'no_limit',
        label: `⏱️ منذ: ${hours}س ${minutes}د`,
        color: 'bg-gray-100 text-gray-700'
      };
    }
    
    // حساب الوقت المنقضي
    const now = new Date();
    const start = new Date(startDate);
    const diffMs = now - start;
    const elapsedMinutes = Math.floor(diffMs / (1000 * 60));
    const timeLimit = levelSettings.time_limit_minutes;
    
    if (elapsedMinutes < timeLimit) {
      // ما زال في الوقت
      const remainingMinutes = timeLimit - elapsedMinutes;
      const hours = Math.floor(remainingMinutes / 60);
      const minutes = remainingMinutes % 60;
      
      return {
        type: 'on_time',
        label: `⏳ متبقي: ${hours}س ${minutes}د`,
        color: 'bg-green-100 text-green-700'
      };
    } else {
      // متأخر
      const delayMinutes = elapsedMinutes - timeLimit;
      const hours = Math.floor(delayMinutes / 60);
      const minutes = delayMinutes % 60;
      
      return {
        type: 'delayed',
        label: `⚠️ متأخر: ${hours}س ${minutes}د`,
        color: 'bg-red-100 text-red-700'
      };
    }
  };

  const renderFieldValue = (request, fieldKey) => {
    switch (fieldKey) {
      case "supplier_name":
        return request.supplier_name || null;
      case "employee_name":
        return request.employee_name || null;
      case "invoice_number":
        return request.invoice_number || null;
      case "due_date":
        return request.due_date ? formatDateTime(request.due_date) : null;
      case "purpose":
        return request.purpose || null;
      case "project":
        return request.project || null;
      case "branch":
        return request.branch || null;
      case "current_level":
        // عرض المستوى الحالي - يشمل الطلبات الآلية وطلبات الاعتماد العادية
        
        // حالة خاصة: طلب آلي يحتاج تأكيد
        if (request.status === 'automated_generated') {
          const requestType = requestTypes.find(rt => rt.id === request.request_type_id);
          const timeLimit = requestType?.automated_confirmation_time_limit_minutes;
          // الحساب من تاريخ التوليد الفعلي فقط (created_date)
          const startDate = request.created_date;

          let confirmationTimeStatus = null;
          // فقط إذا كان هناك حد زمني محدد وأكبر من 0
          if (timeLimit && timeLimit > 0 && startDate) {
            const now = new Date();
            // التأكد من أن startDate بصيغة UTC صحيحة
            let normalizedStart = startDate;
            if (!startDate.includes('T')) {
              normalizedStart = startDate + 'T00:00:00.000Z';
            } else if (!startDate.endsWith('Z') && !startDate.includes('+')) {
              normalizedStart = startDate + 'Z';
            }
            const start = new Date(normalizedStart);
            const diffMs = now - start;
            const elapsedMinutes = Math.floor(diffMs / (1000 * 60));

            if (elapsedMinutes < timeLimit) {
              const remainingMinutes = timeLimit - elapsedMinutes;
              const hours = Math.floor(remainingMinutes / 60);
              const minutes = remainingMinutes % 60;
              confirmationTimeStatus = {
                label: `⏳ متبقي: ${hours}س ${minutes}د`,
                color: 'bg-green-100 text-green-700'
              };
            } else {
              const delayMinutes = elapsedMinutes - timeLimit;
              const hours = Math.floor(delayMinutes / 60);
              const minutes = delayMinutes % 60;
              confirmationTimeStatus = {
                label: `⚠️ متأخر: ${hours}س ${minutes}د`,
                color: 'bg-red-100 text-red-700'
              };
            }
          }

          return (
            <div className="flex items-center justify-between gap-2 w-full">
              <span>تأكيد الطلب الآلي</span>
              {confirmationTimeStatus && (
                <Badge className={`${confirmationTimeStatus.color} text-[9px] px-1.5 py-0.5 whitespace-nowrap`}>
                  {confirmationTimeStatus.label}
                </Badge>
              )}
            </div>
          );
        }
        
        // حالات الاعتماد العادية
        // البحث عن الموافقة في حالة pending للطلب
        const pendingApprovals = approvals.filter(a => 
          a.request_id === request.id && 
          a.status === 'pending'
        );
        
        if (pendingApprovals.length === 0) return null;
        
        // أخذ المستوى من أول موافقة pending
        const currentLevel = pendingApprovals[0].level;
        
        // البحث عن إعدادات المستوى
        const levelSettings = approvalSettings.find(s => 
          s.request_type_id === request.request_type_id && 
          s.level === currentLevel
        );
        
        const levelText = levelSettings?.description || `المستوى ${currentLevel}`;
        const timeStatusResult = calculateTimeStatus(request);
        
        return (
          <div className="flex items-center justify-between gap-2 w-full">
            <span>{levelText}</span>
            {timeStatusResult && (
              <Badge className={`${timeStatusResult.color} text-[9px] px-1.5 py-0.5 whitespace-nowrap`}>
                {timeStatusResult.label}
              </Badge>
            )}
          </div>
        );
      case "updated_date":
        return request.updated_date ? formatDateTime(request.updated_date) : null;
      case "attachments_count":
        return request.attachments?.length > 0 ? (
          <span className="flex items-center gap-1 text-gray-600">
            <Paperclip className="w-3.5 h-3.5" />
            {request.attachments.length} مرفق
          </span>
        ) : null;
      case "comments_count":
        const requestComments = comments.filter(c => c.request_id === request.id);
        return requestComments.length > 0 ? (
          <span className="flex items-center gap-1 text-gray-600">
            <MessageSquare className="w-3.5 h-3.5" />
            {requestComments.length} تعليق
          </span>
        ) : null;
      case "currency":
        return request.currency || null;
      case "payment_method":
        return request.payment_method || null;
      case "created_date":
        // استخدام submitted_date للطلبات الآلية، وإلا created_date
        const displayDate = request.submitted_date || request.created_date;
        return displayDate ? formatDateTime(displayDate) : null;
      case "request_source":
        if (!request.request_source) return null;
        
        let sourceText = '✍️ يدوي';
        let sourceClass = 'bg-gray-100 text-gray-800 border border-gray-300';
        
        if (request.request_source === 'automated') {
          // جلب نوع القالب من automated_request إذا كان موجوداً
          const templateType = request.automated_request?.template_type;
          if (templateType === 'fixed') {
            sourceText = '🔄 آلي - ثابت';
          } else if (templateType === 'variable') {
            sourceText = '🔄 آلي - متغير';
          } else {
            sourceText = '🔄 آلي';
          }
          sourceClass = 'bg-blue-100 text-blue-800 border border-blue-300';
        }
        
        return (
          <Badge className={sourceClass}>
            {sourceText}
          </Badge>
        );
      default:
        return null;
    }
  };

  // دالة للحصول على حالة التوسيع والتحكم فيها لكل عمود
  const getColumnExpansion = (columnId) => {
    if (columnId === 'draft') return { expanded: draftExpanded, setExpanded: setDraftExpanded };
    if (columnId === 'returned_for_edit') return { expanded: returnedExpanded, setExpanded: setReturnedExpanded };
    if (columnId === 'automated_generated') return { expanded: automatedGeneratedExpanded, setExpanded: setAutomatedGeneratedExpanded };
    if (columnId === 'rejected') return { expanded: rejectedExpanded, setExpanded: setRejectedExpanded };
    return null; // الأعمدة الأخرى غير قابلة للطي
  };

  return (
    <div className="flex gap-2 w-full overflow-x-auto pb-4">
      {columns.map(column => {
        const expansionControl = getColumnExpansion(column.id);
        const isCollapsible = expansionControl !== null;
        const isExpanded = isCollapsible ? expansionControl.expanded : true;
        
        // إذا كان العمود قابل للطي ومطوي
        if (isCollapsible && !isExpanded) {
          return (
            <div 
              key={column.id}
              className={`flex flex-col transition-all duration-300 ease-in-out flex-shrink-0`}
              style={{ width: '50px' }}
            >
              <button
                onClick={() => expansionControl.setExpanded(true)}
                className={`${columnHeaderColors[column.id]} rounded-xl p-2 border-2 ${columnColors[column.id].split(' ')[1]} cursor-pointer hover:opacity-80 transition-opacity h-full flex flex-col items-center justify-start gap-3`}
              >
                <ChevronLeft className="w-4 h-4 flex-shrink-0 rotate-90" />
                <div style={{ writingMode: 'vertical-lr', textOrientation: 'mixed' }}>
                  <span className="font-bold text-xs whitespace-nowrap">
                    {column.title} ({groupedRequests[column.id].length})
                  </span>
                </div>
              </button>
            </div>
          );
        }
        
        // عمود مفتوح (قابل للطي أو غير قابل)
        return (
        <div key={column.id} className="flex flex-col transition-all duration-300 ease-in-out flex-1 min-w-[280px]">
          <div 
            className={`${columnHeaderColors[column.id]} rounded-t-xl p-2 border-b-2 ${columnColors[column.id].split(' ')[1]} ${isCollapsible ? 'cursor-pointer hover:opacity-80 transition-opacity' : ''}`}
            onClick={isCollapsible ? () => expansionControl.setExpanded(false) : undefined}
          >
            <div className="flex items-center justify-between gap-1">
              {isSelectMode && groupedRequests[column.id].length > 0 && (
                <button
                  onClick={(e) => { e.stopPropagation(); toggleColumnSelect(column.id); }}
                  className="flex-shrink-0 hover:opacity-70 transition-opacity"
                  title={isColumnFullySelected(column.id) ? 'إلغاء تحديد العمود' : 'تحديد العمود كاملاً'}
                >
                  {isColumnFullySelected(column.id)
                    ? <CheckSquare className="w-4 h-4 text-red-600" />
                    : isColumnPartiallySelected(column.id)
                    ? <CheckSquare className="w-4 h-4 text-red-400 opacity-60" />
                    : <Square className="w-4 h-4 opacity-60" />
                  }
                </button>
              )}
              <div className="flex items-center justify-between w-full">
                <h3 className="font-bold text-xs">{column.title}</h3>
                <span className="text-xs font-bold opacity-90">{groupedRequests[column.id].length}</span>
              </div>
              {isCollapsible && (
                <ChevronRight className="w-3 h-3" />
              )}
            </div>
          </div>
          <div className={`space-y-2 p-2 ${columnColors[column.id].split(' ')[0]} rounded-b-xl min-h-[200px] border-l-2 border-r-2 border-b-2 ${columnColors[column.id].split(' ')[1]}`}>
            {groupedRequests[column.id].map(request => {
              const isExpanded = expandedCards[request.id] || false;
              const allAdditionalFields = settings.additionalFields || [];
              const visibleFieldsSet = new Set(settings.visibleFields || []);
              const visibleFields = allAdditionalFields.filter(f => visibleFieldsSet.has(f));
              const hiddenFields = allAdditionalFields.filter(f => !visibleFieldsSet.has(f));
              const hasHiddenFields = hiddenFields.length > 0;
              const approvers = getApproversForRequest(request.id);
              const creator = getCreatorInfo(request);
              
              // الحصول على المستخدم المسؤول عن التأكيد للطلبات الآلية
              let assignedConfirmer = null;
              if (request.request_source === 'automated' && request.automated_request_id) {
                const automatedReq = automatedRequests.find(ar => ar.id === request.automated_request_id);
                if (automatedReq?.assigned_user_ids?.length > 0) {
                  // البحث عن المستخدم المسؤول - نحاول مطابقته مع creator_phone
                  if (request.creator_phone) {
                    assignedConfirmer = users.find(u => 
                      automatedReq.assigned_user_ids.includes(u.id) &&
                      (u.phone_number === request.creator_phone || u.mobile_number === request.creator_phone)
                    );
                  }
                  // إذا لم نجد، نأخذ أول واحد من القائمة
                  if (!assignedConfirmer) {
                    const firstAssignedId = automatedReq.assigned_user_ids[0];
                    assignedConfirmer = users.find(u => u.id === firstAssignedId);
                  }
                }
              }

              return (
              <Card 
                key={request.id} 
                className={`hover:shadow-md transition-all bg-white overflow-hidden mb-2 p-3 space-y-2 ${isSelectMode && selectedIds.includes(request.id) ? 'ring-2 ring-red-400 bg-red-50' : ''}`}
                onClick={() => isSelectMode && onToggleSelect && onToggleSelect(request.id)}
              >
                  {/* مربع التحديد في وضع الحذف */}
                  {isSelectMode && (
                    <div className="flex items-center gap-2 pb-1 border-b border-gray-200 mb-1" onClick={e => { e.stopPropagation(); onToggleSelect && onToggleSelect(request.id); }}>
                      {selectedIds.includes(request.id)
                        ? <CheckSquare className="w-5 h-5 text-red-600 flex-shrink-0" />
                        : <Square className="w-5 h-5 text-gray-400 flex-shrink-0" />
                      }
                      <span className="text-xs text-gray-500">{selectedIds.includes(request.id) ? 'محدد للحذف' : 'انقر للتحديد'}</span>
                    </div>
                  )}
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      {settings.coreFields.request_number && (
                        <div>
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-gray-500">رقم الطلب : </span>
                            <Link
                              to={createPageUrl("RequestDetails") + "?id=" + request.id}
                              className="font-medium text-xs hover:text-teal-600"
                            >
                              {request.request_number}
                            </Link>
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                navigator.clipboard.writeText(request.request_number);
                                toast({ title: "تم النسخ ✓", description: "تم نسخ رقم الطلب" });
                              }}
                              className="text-gray-400 hover:text-teal-600 transition-colors p-0.5"
                              title="نسخ رقم الطلب"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                          {(() => {
                            const reqType = requestTypes.find(rt => rt.id === request.request_type_id);
                            const company = companies.find(c => c.id === reqType?.company_id);
                            if (!company) return null;
                            return (
                              <div className="flex items-center gap-1.5 mt-1">
                                {company.logo_url && (
                                  <img 
                                    src={company.logo_url} 
                                    alt={company.company_name}
                                    className="w-4 h-4 object-contain rounded"
                                  />
                                )}
                                <span className="text-[10px] text-gray-600">
                                  {company.company_name}
                                </span>
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                    {hasHiddenFields && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCardExpansion(request.id);
                        }}
                        className="shrink-0 flex items-center justify-center text-gray-400 hover:text-teal-600 transition-colors h-6 w-6"
                        title={isExpanded ? "طي الحقول" : "عرض كل الحقول"}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    )}
                  </div>

                  {settings.coreFields.request_type && (
                    <div className="text-[10px] text-gray-600">
                      <span className="text-gray-500">نوع الطلب : </span>
                      {typeLabels[request.request_type] || request.request_type}
                    </div>
                  )}

                  {settings.coreFields.amount && (
                    <div>
                      <span className="text-[10px] text-gray-500">مبلغ الطلب : </span>
                      <span className="font-bold text-indigo-700 text-xs">
                        {request.amount?.toLocaleString('en-US')} ريال
                      </span>
                    </div>
                  )}

                {/* عرض المستوى الحالي والحالة الزمنية تلقائياً - فقط إذا لم يكن في الحقول المرئية */}
                {(request.status === 'automated_generated' || ['pending', 'financially_executed', 'invoice_uploaded', 'accounting_recorded'].includes(request.status)) && 
                !visibleFields.includes('current_level') && (() => {
                  // حالة خاصة: طلب آلي يحتاج تأكيد
                  if (request.status === 'automated_generated') {
                    const requestType = requestTypes.find(rt => rt.id === request.request_type_id);
                    const timeLimit = requestType?.automated_confirmation_time_limit_minutes;
                    // الحساب من تاريخ التوليد الفعلي فقط (created_date)
                    const startDate = request.created_date;

                    let confirmationTimeStatus = null;
                    // فقط إذا كان هناك حد زمني محدد وأكبر من 0
                    if (timeLimit && timeLimit > 0 && startDate) {
                      const now = new Date();
                      const start = new Date(startDate);
                      const diffMs = now - start;
                      const elapsedMinutes = Math.floor(diffMs / (1000 * 60));

                      if (elapsedMinutes < timeLimit) {
                        const remainingMinutes = timeLimit - elapsedMinutes;
                        const hours = Math.floor(remainingMinutes / 60);
                        const minutes = remainingMinutes % 60;
                        confirmationTimeStatus = {
                          label: `⏳ متبقي: ${hours}س ${minutes}د`,
                          color: 'bg-green-100 text-green-700'
                        };
                      } else {
                        const delayMinutes = elapsedMinutes - timeLimit;
                        const hours = Math.floor(delayMinutes / 60);
                        const minutes = delayMinutes % 60;
                        confirmationTimeStatus = {
                          label: `⚠️ متأخر: ${hours}س ${minutes}د`,
                          color: 'bg-red-100 text-red-700'
                        };
                      }
                    }

                    return (
                      <div className="mb-1.5 pb-1.5 border-b border-gray-200">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-gray-500">المستوى الحالي : </span>
                            <span className="text-[10px] text-gray-700 font-medium">تأكيد الطلب الآلي</span>
                          </div>
                          {confirmationTimeStatus && (
                            <Badge className={`${confirmationTimeStatus.color} text-[9px] px-2 py-0.5 whitespace-nowrap`}>
                              {confirmationTimeStatus.label}
                            </Badge>
                          )}
                        </div>
                      </div>
                    );
                  }

                  // حالات الاعتماد العادية
                  const pendingApprovals = approvals.filter(a => 
                    a.request_id === request.id && 
                    a.status === 'pending'
                  );

                  if (pendingApprovals.length > 0) {
                    const currentLevel = pendingApprovals[0].level;
                    const levelSettings = approvalSettings.find(s => 
                      s.request_type_id === request.request_type_id && 
                      s.level === currentLevel
                    );
                    const levelText = levelSettings?.description || `المستوى ${currentLevel}`;
                    const timeStatusResult = calculateTimeStatus(request);
                    
                    // حساب عدد المستويات المتبقية
                    const allSettings = approvalSettings.filter(s => 
                      s.request_type_id === request.request_type_id &&
                      (!s.amount_threshold || request.amount >= s.amount_threshold)
                    ).sort((a, b) => a.level - b.level);
                    
                    const remainingLevels = allSettings.filter(s => s.level > currentLevel).length;
                    
                    return (
                      <div className="mb-1.5 pb-1.5 border-b border-gray-200">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-gray-500">المستوى الحالي : </span>
                            <span className="text-[10px] text-gray-700 font-medium">{levelText}</span>
                            {remainingLevels > 0 && (
                              <Badge className="bg-indigo-100 text-indigo-700 text-[8px] px-1.5 py-0">
                                متبقي: {remainingLevels}
                              </Badge>
                            )}
                          </div>
                          {timeStatusResult && (
                            <Badge className={`${timeStatusResult.color} text-[9px] px-2 py-0.5 whitespace-nowrap`}>
                              {timeStatusResult.label}
                            </Badge>
                          )}
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}

                {/* عرض المنشئ والتاريخ */}
                {(settings.coreFields.creator || settings.coreFields.created_date || settings.coreFields.request_source) && (
                  <div className="space-y-2 text-[10px]">
                    {settings.coreFields.creator && (
                      <div className="flex items-center gap-1">
                        <span className="text-gray-400 text-[10px]">منشئ الطلب :</span>
                        {(() => {
                          const creatorUser = users.find(u => u.email === request.created_by);
                          const displayName = request.creator_name || getUserDisplayName(creatorUser) || request.created_by || 'غير معروف';
                          return (
                            <>
                              {creatorUser?.profile_image ? (
                                <img
                                  src={creatorUser.profile_image}
                                  alt={displayName}
                                  className="w-5 h-5 rounded-full object-cover border border-gray-200"
                                />
                              ) : (
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-medium">
                                  {displayName.charAt(0)}
                                </span>
                              )}
                              <span className="text-gray-600 font-medium text-[10px] truncate">{displayName}</span>
                            </>
                          );
                        })()}
                      </div>
                    )}
                    {assignedConfirmer && request.status === 'automated_generated' && (
                      <div className="flex items-center gap-1">
                        <span className="text-gray-400 text-[10px]">مسؤول التأكيد :</span>
                        {assignedConfirmer.profile_image ? (
                          <img
                            src={assignedConfirmer.profile_image}
                            alt={assignedConfirmer.display_name || assignedConfirmer.email}
                            className="w-5 h-5 rounded-full object-cover border border-purple-300"
                          />
                        ) : (
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-medium">
                            {(assignedConfirmer.display_name || assignedConfirmer.email || "؟").charAt(0)}
                          </span>
                        )}
                        <span className="text-purple-700 font-medium text-[10px] truncate">{assignedConfirmer.display_name || assignedConfirmer.full_name || assignedConfirmer.email}</span>
                      </div>
                    )}
                    {settings.coreFields.created_date && (
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 flex-shrink-0 text-gray-400" />
                        <span className="text-gray-400 text-[10px]">تاريخ الإنشاء :</span>
                        <span className="text-gray-600 font-medium text-[10px]">{formatDateTime(request.submitted_date || request.created_date)}</span>
                      </div>
                    )}
                    {settings.coreFields.request_source && (
                      <div className="flex items-center gap-1">
                        <span className="text-gray-400 text-[10px]">مصدر الطلب :</span>
                        <Badge className={`text-[9px] px-1.5 py-0 ${request.request_source === 'automated' ? 'bg-blue-100 text-blue-800 border border-blue-300' : 'bg-gray-100 text-gray-800 border border-gray-300'}`}>
                          {(() => {
                            if (request.request_source === 'automated') {
                              const templateType = request.automated_request?.template_type;
                              if (templateType === 'fixed') return '🔄 آلي - ثابت';
                              if (templateType === 'variable') return '🔄 آلي - متغير';
                              return '🔄 آلي';
                            }
                            return '✍️ يدوي';
                          })()}
                        </Badge>
                      </div>
                    )}
                  </div>
                )}

                {/* الحقول المرئية - في جدول */}
                {visibleFields.length > 0 && (
                  <div className="pt-2 border-t">
                    <table className="w-full text-[10px]">
                      <tbody>
                        {visibleFields.map(fieldKey => {
                          const fieldDef = ADDITIONAL_FIELDS.find(f => f.key === fieldKey);
                          if (!fieldDef) return null;
                          const value = renderFieldValue(request, fieldKey);
                          if (!value) return null;

                          return (
                            <tr key={fieldKey} className="border-b border-gray-100 last:border-b-0">
                              <td className="py-0.5 pl-1 text-gray-400 whitespace-nowrap border-l border-gray-100 w-1">{fieldDef.label}</td>
                              <td className="py-0.5 pr-1 text-gray-600 truncate" title={typeof value === 'string' ? value : undefined}>{value}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* الحقول المخفية - تظهر عند التوسيع */}
                {isExpanded && hiddenFields.length > 0 && (
                  <div className="pt-2 border-t border-dashed border-gray-300 bg-gray-50 -mx-3 px-3 pb-2">
                    <p className="text-[10px] text-gray-400 mb-1">حقول إضافية:</p>
                    <table className="w-full text-xs">
                      <tbody>
                        {hiddenFields.map(fieldKey => {
                          const fieldDef = ADDITIONAL_FIELDS.find(f => f.key === fieldKey);
                          if (!fieldDef) return null;
                          const value = renderFieldValue(request, fieldKey);
                          if (!value) return null;

                          return (
                            <tr key={fieldKey} className="border-b border-gray-100 last:border-b-0">
                              <td className="py-0.5 pl-1 text-gray-400 whitespace-nowrap border-l border-gray-100 w-1">{fieldDef.label}</td>
                              <td className="py-0.5 pr-1 text-gray-600 truncate" title={typeof value === 'string' ? value : undefined}>{value}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* عرض تلميح للحقول المخفية */}
                {!isExpanded && hasHiddenFields && (
                  <div 
                    className="text-[10px] text-gray-400 text-center py-1 cursor-pointer hover:text-teal-600 border-t border-dashed"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleCardExpansion(request.id);
                    }}
                  >
                    + {hiddenFields.length} حقل إضافي
                  </div>
                )}

                {/* عرض المعتمدين - كما في المهام */}
                {approvers.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-2 border-t max-h-[80px] overflow-hidden">
                    {approvers.slice(0, 10).map((user, idx) => (
                      user?.profile_image ? (
                        <img
                          key={idx}
                          src={user.profile_image}
                          alt={user?.display_name || user?.email}
                          title={user?.display_name || user?.email}
                          className="w-6 h-6 rounded-full object-cover border border-gray-200 shrink-0"
                          style={{ minWidth: '24px', minHeight: '24px' }}
                        />
                      ) : (
                        <span
                          key={idx}
                          className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-medium shrink-0"
                          title={user?.display_name || user?.email}
                          style={{ minWidth: '24px', minHeight: '24px' }}
                        >
                          {(user?.display_name || user?.email || "؟").charAt(0)}
                        </span>
                      )
                    ))}
                    {approvers.length > 10 && (
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-200 text-gray-600 text-xs font-medium shrink-0">
                        +{approvers.length - 10}
                      </span>
                    )}
                  </div>
                )}
                </Card>
            );
            })}
            {groupedRequests[column.id].length === 0 && (
              <div className="text-center py-8 text-gray-400 text-sm">
                لا توجد طلبات
              </div>
            )}
          </div>
        </div>
        );
      })}

    </div>
  );
}