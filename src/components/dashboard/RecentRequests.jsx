import React, { useMemo, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { ArrowUp, ArrowDown } from "lucide-react";

const statusColors = {
  draft: "bg-gray-100 text-gray-800",
  returned_for_edit: "bg-yellow-100 text-yellow-800",
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-gray-100 text-gray-800",
  financially_executed: "bg-blue-100 text-blue-800",
  accounting_recorded: "bg-purple-100 text-purple-800",
  completed: "bg-teal-100 text-teal-800"
};

const statusLabels = {
  draft: "مسودة",
  returned_for_edit: "معادة للتعديل",
  pending: "قيد الاعتماد",
  approved: "معتمد",
  rejected: "مرفوض",
  cancelled: "ملغي",
  financially_executed: "بإنتظار التنفيذ المالي",
  accounting_recorded: "بإنتظار التقييد المحاسبي",
  completed: "مكتمل"
};

export default function RecentRequests({ requests = [], approvalSettings = [], approvals = [], users = [], isLoading }) {
  const [sortDirection, setSortDirection] = useState("desc"); // desc = الأحدث، asc = الأقدم
  const [searchFilters, setSearchFilters] = useState({
    requestNumber: "",
    creator: "",
    amount: "",
    status: "all"
  });

  const sortedAndFilteredRequests = useMemo(() => {
    let filtered = [...requests];
    
    // تطبيق فلاتر البحث
    if (searchFilters.requestNumber) {
      filtered = filtered.filter(r => 
        r.request_number?.toLowerCase().includes(searchFilters.requestNumber.toLowerCase())
      );
    }
    if (searchFilters.creator) {
      filtered = filtered.filter(r => 
        (r.creator_name?.toLowerCase() || r.created_by?.toLowerCase() || "").includes(searchFilters.creator.toLowerCase())
      );
    }
    if (searchFilters.amount) {
      filtered = filtered.filter(r => 
        r.amount?.toString().includes(searchFilters.amount)
      );
    }
    if (searchFilters.status !== "all") {
      filtered = filtered.filter(r => r.status === searchFilters.status);
    }
    
    // الترتيب
    filtered.sort((a, b) => {
      const dateA = new Date(a.created_date);
      const dateB = new Date(b.created_date);
      return sortDirection === "desc" ? dateB - dateA : dateA - dateB;
    });
    
    return filtered;
  }, [requests, sortDirection, searchFilters]);

  const handleSort = () => {
    setSortDirection(sortDirection === "desc" ? "asc" : "desc");
  };

  const SortIcon = () => {
    if (sortDirection === "desc") {
      return <ArrowDown className="w-4 h-4 text-blue-600" />;
    }
    return <ArrowUp className="w-4 h-4 text-blue-600" />;
  };

  if (isLoading) {
    return (
      <Card className="shadow-lg">
        <CardContent className="p-8">
          <div className="animate-pulse">
            <div className="h-10 bg-gray-200 rounded mb-6"></div>
            <div className="space-y-4">
              {Array(5).fill(0).map((_, i) => (
                <div key={i} className="h-20 bg-gray-200 rounded"></div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-lg border-none rounded-2xl">
      <CardHeader className="border-b bg-white rounded-t-2xl">
        <CardTitle className="text-xl">أحدث الطلبات</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {requests.length === 0 ? (
          <p className="text-center text-gray-500 py-8">لا توجد طلبات</p>
        ) : (
          <div className="overflow-x-auto rounded-b-2xl">
            <table className="w-full rounded-2xl overflow-hidden">
              <thead className="bg-gray-50 border-b rounded-t-2xl">
                <tr>
                  <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">#</th>
                  <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">رقم الطلب</th>
                  <th 
                    className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                    onClick={handleSort}
                  >
                    <div className="flex items-center justify-center gap-2">
                      <span>تاريخ الإنشاء</span>
                      <SortIcon />
                    </div>
                  </th>
                  <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">المنشئ</th>
                  <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">المبلغ</th>
                  <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">عدد المستويات</th>
                  <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">المستوى الحالي</th>
                  <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">اسم المستوى والموظفين</th>
                  <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {/* Search Row */}
                <tr className="bg-blue-50">
                  <td className="px-2 py-2 border-l"></td>
                  <td className="px-2 py-2 border-l">
                    <input
                      type="text"
                      placeholder="بحث..."
                      value={searchFilters.requestNumber}
                      onChange={(e) => setSearchFilters({...searchFilters, requestNumber: e.target.value})}
                      className="w-full px-2 py-1 text-sm border rounded text-center"
                    />
                  </td>
                  <td className="px-2 py-2 border-l"></td>
                  <td className="px-2 py-2 border-l">
                    <input
                      type="text"
                      placeholder="بحث..."
                      value={searchFilters.creator}
                      onChange={(e) => setSearchFilters({...searchFilters, creator: e.target.value})}
                      className="w-full px-2 py-1 text-sm border rounded text-center"
                    />
                  </td>
                  <td className="px-2 py-2 border-l">
                    <input
                      type="text"
                      placeholder="بحث..."
                      value={searchFilters.amount}
                      onChange={(e) => setSearchFilters({...searchFilters, amount: e.target.value})}
                      className="w-full px-2 py-1 text-sm border rounded text-center"
                    />
                  </td>
                  <td className="px-2 py-2 border-l"></td>
                  <td className="px-2 py-2 border-l"></td>
                  <td className="px-2 py-2 border-l"></td>
                  <td className="px-2 py-2 border-l">
                    <select
                      value={searchFilters.status}
                      onChange={(e) => setSearchFilters({...searchFilters, status: e.target.value})}
                      className="w-full px-2 py-1 text-sm border rounded text-center"
                    >
                      <option value="all">الكل</option>
                      <option value="draft">مسودة</option>
                      <option value="returned_for_edit">معادة للتعديل</option>
                      <option value="pending">قيد الاعتماد</option>
                      <option value="approved">معتمد</option>
                      <option value="rejected">مرفوض</option>
                      <option value="cancelled">ملغي</option>
                      <option value="financially_executed">بإنتظار التنفيذ المالي</option>
                      <option value="accounting_recorded">بإنتظار التقييد المحاسبي</option>
                      <option value="completed">مكتمل</option>
                    </select>
                  </td>
                </tr>
                {sortedAndFilteredRequests.map((request, index) => {
                  // حساب عدد المستويات
                  const requestTypeSettings = approvalSettings.filter(
                    s => s.request_type_id === request.request_type_id
                  );
                  const totalLevels = requestTypeSettings.length;
                  
                  // حساب المستوى الحالي بناءً على سجلات الموافقات
                  const requestApprovals = approvals.filter(a => a.request_id === request.id);
                  let currentLevel = 0;
                  
                  if (request.status === 'draft' || request.status === 'returned_for_edit') {
                    currentLevel = 0;
                  } else if (request.status === 'cancelled' || request.status === 'rejected') {
                    // حساب آخر مستوى تم الوصول إليه
                    const approvedOrRejected = requestApprovals.filter(a => a.status === 'approved' || a.status === 'rejected');
                    if (approvedOrRejected.length > 0) {
                      currentLevel = Math.max(...approvedOrRejected.map(a => a.level));
                    }
                  } else {
                    // حساب عدد المستويات المكتملة (approved)
                    const approvedLevels = requestApprovals.filter(a => a.status === 'approved');
                    currentLevel = approvedLevels.length;
                  }

                  // الحصول على معلومات المستوى الحالي
                  const currentLevelSetting = requestTypeSettings.find(s => s.level === currentLevel + 1);
                  const currentLevelName = currentLevelSetting?.description || '-';
                  const currentLevelApprovers = currentLevelSetting?.approver_user_ids || [];
                  const approverNames = currentLevelApprovers
                    .map(userId => {
                      const user = users.find(u => u.id === userId);
                      return user?.display_name || user?.full_name || user?.email || '';
                    })
                    .filter(name => name)
                    .join(' - ');

                  return (
                    <tr key={request.id} className="hover:bg-blue-50 transition-colors border-b">
                      <td className="px-6 py-4 text-center border-l">
                        <span className="text-sm font-medium text-gray-700">{index + 1}</span>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={createPageUrl("RequestDetails") + `?id=${request.id}`}
                          className="text-sm font-semibold text-blue-600 hover:text-blue-800"
                        >
                          {request.request_number}
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <span className="text-sm text-gray-600">
                          {new Date(request.created_date).toLocaleDateString('en-GB', {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit'
                          }).split('/').reverse().join('/')} - {new Date(request.created_date).toLocaleTimeString('ar-SA', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                            hour12: true
                          })}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <span className="text-sm text-gray-900">
                          {request.creator_name || request.created_by || '-'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <span className="text-sm font-semibold text-gray-900">
                          {request.amount?.toLocaleString('ar-SA')} ريال
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200">
                          {totalLevels}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                          {currentLevel} / {totalLevels}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <div className="flex flex-col gap-1">
                          <span className="text-sm font-medium text-gray-900">{currentLevelName}</span>
                          {approverNames && (
                            <span className="text-xs text-gray-600">{approverNames}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Badge className={statusColors[request.status]}>
                          {statusLabels[request.status]}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}