import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, FileText, Copy, User, CheckSquare, Square } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { formatDate } from "@/components/utils/dateHelpers";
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
  accounting_recorded: "بإنتظار التقييد المحاسبي",
  completed: "مكتمل"
};

export default function ListView({ requests, typeLabels, isSelectMode, selectedIds = [], onToggleSelect }) {
  const { toast } = useToast();

  const { data: automatedRequests = [] } = useQuery({
    queryKey: ['automated-requests-for-list'],
    queryFn: () => base44.entities.AutomatedRequest.list(),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-for-list'],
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

  const { data: approvals = [] } = useQuery({
    queryKey: ['approvals-for-list'],
    queryFn: () => base44.entities.Approval.list(),
  });

  const { data: approvalSettings = [] } = useQuery({
    queryKey: ['approval-settings-for-list'],
    queryFn: () => base44.entities.ApprovalSettings.list(),
  });

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types-for-list'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-for-list'],
    queryFn: () => base44.entities.Company.list(),
  });
  
  if (requests.length === 0) {
    return (
      <div className="text-center py-16 bg-white rounded-xl border-2 border-dashed border-gray-300">
        <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
        <h3 className="text-xl font-bold text-gray-900 mb-2">لا توجد طلبات</h3>
        <p className="text-gray-600 mb-6">ابدأ بإنشاء طلب مالي جديد</p>
        <Link to={createPageUrl("NewRequest")}>
          <Button className="bg-gradient-to-r from-blue-600 to-blue-700">
            <Plus className="w-5 h-5 ml-2" />
            طلب جديد
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {requests.map((request) => {
        // الحصول على المستخدم المسؤول عن التأكيد للطلبات الآلية
        let assignedConfirmer = null;
        if (request.request_source === 'automated' && request.automated_request_id) {
          const automatedReq = automatedRequests.find(ar => ar.id === request.automated_request_id);
          if (automatedReq?.assigned_user_ids?.length > 0) {
            if (request.creator_phone) {
              assignedConfirmer = users.find(u => 
                automatedReq.assigned_user_ids.includes(u.id) &&
                (u.phone_number === request.creator_phone || u.mobile_number === request.creator_phone)
              );
            }
            if (!assignedConfirmer) {
              const firstAssignedId = automatedReq.assigned_user_ids[0];
              assignedConfirmer = users.find(u => u.id === firstAssignedId);
            }
          }
        }

        return (
        <div key={request.id} className="relative">
          {isSelectMode && (
            <div 
              className="absolute top-4 right-4 z-10 cursor-pointer"
              onClick={() => onToggleSelect && onToggleSelect(request.id)}
            >
              {selectedIds.includes(request.id)
                ? <CheckSquare className="w-6 h-6 text-red-600" />
                : <Square className="w-6 h-6 text-gray-400" />
              }
            </div>
          )}
          <Link
            to={isSelectMode ? '#' : createPageUrl("RequestDetails") + "?id=" + request.id}
            onClick={e => { if (isSelectMode) { e.preventDefault(); onToggleSelect && onToggleSelect(request.id); } }}
          >
          <Card className={`p-6 hover:shadow-xl transition-all cursor-pointer hover-lift border-none bg-white ${isSelectMode && selectedIds.includes(request.id) ? 'ring-2 ring-red-400 bg-red-50' : ''}`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="font-bold text-gray-900 text-lg">{request.request_number}</h3>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      navigator.clipboard.writeText(request.request_number);
                      toast({ title: "تم النسخ ✓", description: "تم نسخ رقم الطلب" });
                    }}
                    className="text-gray-400 hover:text-teal-600 transition-colors p-1"
                    title="نسخ رقم الطلب"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <Badge className={statusColors[request.status]}>
                    {statusLabels[request.status]}
                  </Badge>
                </div>
                {(() => {
                  const reqType = requestTypes.find(rt => rt.id === request.request_type_id);
                  const company = companies.find(c => c.id === reqType?.company_id);
                  if (!company) return null;
                  return (
                    <div className="flex items-center gap-2 mb-2">
                      {company.logo_url && (
                        <img 
                          src={company.logo_url} 
                          alt={company.company_name}
                          className="w-5 h-5 object-contain rounded"
                        />
                      )}
                      <span className="text-sm text-gray-600 font-medium">
                        {company.company_name}
                      </span>
                    </div>
                  );
                })()}
                <p className="text-sm text-gray-600 mb-2">
                  {typeLabels[request.request_type] || request.request_type}
                </p>
                {(request.supplier_name || request.employee_name) && (
                  <p className="text-sm text-gray-700">
                    {request.supplier_name || request.employee_name}
                  </p>
                )}
                
                {/* عرض المستوى الحالي وعدد المستويات المتبقية - يشمل الطلبات الآلية */}
                {(request.status === 'automated_generated' || ['pending', 'financially_executed', 'accounting_recorded'].includes(request.status)) && (() => {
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
                      <div className="flex items-center gap-2 mt-2 text-sm text-gray-700 bg-gray-50 px-2 py-1 rounded border border-gray-200 inline-flex">
                        <span className="text-xs text-gray-600">المستوى الحالي:</span>
                        <span className="font-medium text-xs">تأكيد الطلب الآلي</span>
                        {confirmationTimeStatus && (
                          <Badge className={`${confirmationTimeStatus.color} text-[9px] px-1.5 py-0`}>
                            {confirmationTimeStatus.label}
                          </Badge>
                        )}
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
                    
                    // حساب عدد المستويات المتبقية
                    const allSettings = approvalSettings.filter(s => 
                      s.request_type_id === request.request_type_id &&
                      (!s.amount_threshold || request.amount >= s.amount_threshold)
                    ).sort((a, b) => a.level - b.level);
                    
                    const remainingLevels = allSettings.filter(s => s.level > currentLevel).length;
                    
                    return (
                      <div className="flex items-center gap-2 mt-2 text-sm text-gray-700 bg-gray-50 px-2 py-1 rounded border border-gray-200 inline-flex">
                        <span className="text-xs text-gray-600">المستوى الحالي:</span>
                        <span className="font-medium text-xs">{levelText}</span>
                        {remainingLevels > 0 && (
                          <Badge className="bg-indigo-100 text-indigo-700 text-[9px] px-1.5 py-0">
                            متبقي: {remainingLevels}
                          </Badge>
                        )}
                      </div>
                    );
                  }
                  return null;
                })()}
                
                {assignedConfirmer && request.status === 'automated_generated' && (
                  <div className="flex items-center gap-2 mt-2 text-sm text-purple-700 bg-purple-50 px-2 py-1 rounded border border-purple-200 inline-flex">
                    <User className="w-4 h-4" />
                    <span className="text-xs">مسؤول التأكيد:</span>
                    {assignedConfirmer.profile_image ? (
                      <img
                        src={assignedConfirmer.profile_image}
                        alt={assignedConfirmer.display_name || assignedConfirmer.email}
                        className="w-5 h-5 rounded-full object-cover border border-purple-300"
                      />
                    ) : (
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-purple-200 text-purple-800 text-xs font-medium">
                        {(assignedConfirmer.display_name || assignedConfirmer.email || "؟").charAt(0)}
                      </span>
                    )}
                    <span className="font-medium text-xs">{assignedConfirmer.display_name || assignedConfirmer.full_name || assignedConfirmer.email}</span>
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="text-left">
                  <span className="text-2xl font-bold text-indigo-700">
                    {request.amount?.toLocaleString('ar-SA')}
                  </span>
                  <span className="text-sm text-gray-600 mr-1">ريال</span>
                </div>
                <p className="text-xs text-gray-500">
                  {formatDate(request.submitted_date || request.created_date)}
                </p>
              </div>
            </div>
          </Card>
          </Link>
        </div>
      );
      })}
    </div>
  );
}