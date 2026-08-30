import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, Copy, CheckSquare, Square } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { formatDate } from "@/components/utils/dateHelpers";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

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

export default function TableView({ requests, typeLabels, isSelectMode, selectedIds = [], onToggleSelect }) {
  const { toast } = useToast();

  const { data: users = [] } = useQuery({
    queryKey: ['users-for-table'],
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

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types-for-table'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-for-table'],
    queryFn: () => base44.entities.Company.list(),
  });
  
  if (requests.length === 0) {
    return (
      <Card className="p-8">
        <div className="text-center py-8">
          <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
          <h3 className="text-xl font-bold text-gray-900 mb-2">لا توجد طلبات</h3>
          <p className="text-gray-600">لم يتم العثور على أي طلبات مطابقة</p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden shadow-lg border-none">
      <div className="overflow-x-auto">
        <table className="w-full" dir="rtl">
          <thead className="bg-gradient-to-r from-gray-50 to-white border-b-2 border-gray-200">
            <tr>
              {isSelectMode && (
                <th className="px-4 py-4 text-center text-sm font-bold text-gray-900 border-l border-gray-200 w-12">
                  تحديد
                </th>
              )}
              <th className="px-6 py-4 text-right text-sm font-bold text-gray-900">رقم الطلب</th>
              <th className="px-6 py-4 text-right text-sm font-bold text-gray-900">النوع</th>
              <th className="px-6 py-4 text-right text-sm font-bold text-gray-900">التفاصيل</th>
              <th className="px-6 py-4 text-right text-sm font-bold text-gray-900">المبلغ</th>
              <th className="px-6 py-4 text-right text-sm font-bold text-gray-900">الحالة</th>
              <th className="px-6 py-4 text-right text-sm font-bold text-gray-900">المنشئ</th>
              <th className="px-6 py-4 text-right text-sm font-bold text-gray-900">التاريخ</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-100">
            {requests.map((request) => (
              <tr 
                key={request.id} 
                className={`hover:bg-blue-50 transition-colors cursor-pointer ${isSelectMode && selectedIds.includes(request.id) ? 'bg-red-50' : ''}`}
                onClick={() => isSelectMode && onToggleSelect && onToggleSelect(request.id)}
              >
                {isSelectMode && (
                  <td className="px-4 py-4 text-center border-l border-gray-200" onClick={e => { e.stopPropagation(); onToggleSelect && onToggleSelect(request.id); }}>
                    {selectedIds.includes(request.id)
                      ? <CheckSquare className="w-5 h-5 text-red-600 mx-auto" />
                      : <Square className="w-5 h-5 text-gray-400 mx-auto" />
                    }
                  </td>
                )}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Link
                      to={createPageUrl("RequestDetails") + "?id=" + request.id}
                      className="font-bold text-indigo-700 hover:text-indigo-900 hover:underline"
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
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {(() => {
                    const reqType = requestTypes.find(rt => rt.id === request.request_type_id);
                    const company = companies.find(c => c.id === reqType?.company_id);
                    if (!company) return null;
                    return (
                      <div className="flex items-center gap-1.5">
                        {company.logo_url && (
                          <img 
                            src={company.logo_url} 
                            alt={company.company_name}
                            className="w-4 h-4 object-contain rounded"
                          />
                        )}
                        <span className="text-xs text-gray-600">
                          {company.company_name}
                        </span>
                      </div>
                    );
                  })()}
                </td>
                <td className="px-6 py-4 text-sm text-gray-700">
                  {typeLabels[request.request_type] || request.request_type}
                </td>
                <td className="px-6 py-4 text-sm text-gray-700">
                  {request.supplier_name || request.employee_name || '-'}
                </td>
                <td className="px-6 py-4">
                  <span className="font-bold text-gray-900">
                    {request.amount?.toLocaleString('ar-SA')}
                  </span>
                  <span className="text-xs text-gray-600 mr-1">ريال</span>
                </td>
                <td className="px-6 py-4">
                  <Badge className={statusColors[request.status]}>
                    {statusLabels[request.status]}
                  </Badge>
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">
                  {request.created_by ? (() => {
                    const creator = users.find(u => u.email === request.created_by);
                    return getUserDisplayName(creator) || request.creator_name || request.created_by;
                  })() : (
                    <span className="text-gray-400 italic">يظهر بعد إرسال الطلب للاعتماد</span>
                  )}
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">
                  {formatDate(request.submitted_date || request.created_date)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}