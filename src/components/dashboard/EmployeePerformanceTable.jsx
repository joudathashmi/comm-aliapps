import React, { useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, TrendingUp, TrendingDown, Minus, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function EmployeePerformanceTable({ approvals = [], users = [], requests = [], isLoading }) {
  const [searchTerm, setSearchTerm] = React.useState("");
  const [timePeriod, setTimePeriod] = React.useState("all");
  const [customDateFrom, setCustomDateFrom] = React.useState("");
  const [customDateTo, setCustomDateTo] = React.useState("");
  const [sortColumn, setSortColumn] = React.useState("employeeNumber");
  const [sortDirection, setSortDirection] = React.useState("asc");
  
  // تصفية الطلبات حسب الفترة الزمنية
  const filteredRequests = useMemo(() => {
    if (timePeriod === "all") return requests;
    
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    return requests.filter(request => {
      const createdDate = new Date(request.created_date);
      
      switch (timePeriod) {
        case "today":
          return createdDate >= today;
        case "yesterday":
          const yesterday = new Date(today);
          yesterday.setDate(yesterday.getDate() - 1);
          return createdDate >= yesterday && createdDate < today;
        case "week":
          const weekAgo = new Date(today);
          weekAgo.setDate(weekAgo.getDate() - 7);
          return createdDate >= weekAgo;
        case "month":
          const monthAgo = new Date(today);
          monthAgo.setMonth(monthAgo.getMonth() - 1);
          return createdDate >= monthAgo;
        case "year":
          const yearAgo = new Date(today);
          yearAgo.setFullYear(yearAgo.getFullYear() - 1);
          return createdDate >= yearAgo;
        case "custom":
          if (!customDateFrom && !customDateTo) return true;
          
          let isValid = true;
          
          if (customDateFrom) {
            const fromDate = new Date(customDateFrom);
            fromDate.setHours(0, 0, 0, 0);
            if (createdDate < fromDate) isValid = false;
          }
          
          if (customDateTo) {
            const toDate = new Date(customDateTo);
            toDate.setHours(23, 59, 59, 999);
            if (createdDate > toDate) isValid = false;
          }
          
          return isValid;
        default:
          return true;
      }
    });
  }, [requests, timePeriod, customDateFrom, customDateTo]);
  
  const employeeStats = useMemo(() => {
    const statsMap = new Map();
    
    // نحسب الإحصائيات من الطلبات المفلترة حسب تاريخ الإنشاء
    filteredRequests.forEach(request => {
      // نحصل على جميع المعتمدين للطلب من جدول الموافقات
      const requestApprovals = approvals.filter(a => a.request_id === request.id);
      const approverEmails = [...new Set(requestApprovals.map(a => a.approver_email))];
      
      // إضافة منشئ الطلب للإحصائيات
      const creatorEmail = request.created_by;
      if (creatorEmail && !statsMap.has(creatorEmail)) {
        statsMap.set(creatorEmail, {
          email: creatorEmail,
          total: 0,
          approved: 0,
          rejected: 0,
          pending: 0,
          draft: 0,
          returned_for_edit: 0,
          returned_for_edit_created: 0,
          draft_created: 0,
          financially_executed: 0,
          accounting_recorded: 0,
          completed: 0,
          cancelled: 0,
          created_by_me: 0,
          totalTime: 0,
          completedWithTime: 0
        });
      }
      
      // حساب الطلبات المنشأة
      if (creatorEmail) {
        const creatorStats = statsMap.get(creatorEmail);
        creatorStats.created_by_me++;
        
        // حساب الطلبات المنشأة حسب حالتها
        if (request.status === 'draft') creatorStats.draft_created++;
        else if (request.status === 'returned_for_edit') creatorStats.returned_for_edit_created++;
      }
      
      approverEmails.forEach(email => {
        if (!statsMap.has(email)) {
          statsMap.set(email, {
            email,
            total: 0,
            approved: 0,
            rejected: 0,
            pending: 0,
            draft: 0,
            returned_for_edit: 0,
            returned_for_edit_created: 0,
            draft_created: 0,
            financially_executed: 0,
            accounting_recorded: 0,
            completed: 0,
            cancelled: 0,
            created_by_me: 0,
            totalTime: 0,
            completedWithTime: 0
          });
        }
        
        const stats = statsMap.get(email);
        stats.total++; // عدد الطلبات التي للموظف دور فيها كمعتمد
        
        // حساب حالات الطلبات (كمعتمد)
        if (request.status === 'draft') stats.draft++;
        else if (request.status === 'returned_for_edit') stats.returned_for_edit++;
        else if (request.status === 'pending') stats.pending++;
        else if (request.status === 'financially_executed') stats.financially_executed++;
        else if (request.status === 'accounting_recorded') stats.accounting_recorded++;
        else if (request.status === 'completed') stats.completed++;
        else if (request.status === 'rejected') stats.rejected++;
        else if (request.status === 'cancelled') stats.cancelled++;
        
        // حساب الموافقات والرفض والوقت للموظف في هذا الطلب
        const employeeApprovals = requestApprovals.filter(a => a.approver_email === email);
        employeeApprovals.forEach(approval => {
          if (approval.status === 'approved') {
            // حساب الوقت للموافقات المكتملة
            if (approval.start_date && approval.action_date) {
              const start = new Date(approval.start_date);
              const end = new Date(approval.action_date);
              const minutes = (end - start) / (1000 * 60);
              stats.totalTime += minutes;
              stats.completedWithTime++;
            }
          }
        });
      });
    });
    
    // تحويل الـ Map إلى مصفوفة وحساب المعدلات
    return Array.from(statsMap.values()).map(stat => {
      const user = users.find(u => u.email === stat.email);

      // حساب عدد الموافقات والرفض من الموافقات الفردية
      const employeeApprovals = approvals.filter(a => a.approver_email === stat.email);
      const approvedCount = employeeApprovals.filter(a => a.status === 'approved').length;
      const rejectedCount = employeeApprovals.filter(a => a.status === 'rejected').length;
      const completedCount = approvedCount + rejectedCount;
      
      return {
        ...stat,
        name: user?.display_name || user?.full_name || stat.email,
        employeeNumber: user?.employee_number || '',
        approvalRate: completedCount > 0 ? Math.round((approvedCount / completedCount) * 100) : 0,
        avgTimeHours: stat.completedWithTime > 0 ? Math.round(stat.totalTime / stat.completedWithTime / 60) : 0
      };
    }).sort((a, b) => b.total - a.total);
    }, [filteredRequests, approvals, users]);
  
  // تطبيق الترتيب
  const sortedStats = useMemo(() => {
    const sorted = [...employeeStats];
    
    sorted.sort((a, b) => {
      let aVal = a[sortColumn];
      let bVal = b[sortColumn];
      
      // معالجة الرقم الوظيفي - تحويل إلى رقم للمقارنة الصحيحة
      if (sortColumn === "employeeNumber") {
        aVal = parseInt(aVal) || 0;
        bVal = parseInt(bVal) || 0;
      }
      
      // معالجة النصوص
      if (typeof aVal === "string") {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }
      
      if (sortDirection === "asc") {
        return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
      } else {
        return aVal < bVal ? 1 : aVal > bVal ? -1 : 0;
      }
    });
    
    return sorted;
  }, [employeeStats, sortColumn, sortDirection]);
  
  const filteredStats = sortedStats.filter(stat => 
    stat.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    stat.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    stat.employeeNumber.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  };
  
  const SortIcon = ({ column }) => {
    if (sortColumn !== column) {
      return <ArrowUpDown className="w-4 h-4 text-gray-400" />;
    }
    return sortDirection === "asc" ? (
      <ArrowUp className="w-4 h-4 text-blue-600" />
    ) : (
      <ArrowDown className="w-4 h-4 text-blue-600" />
    );
  };
  
  if (isLoading) {
    return (
      <Card className="shadow-lg">
        <CardContent className="p-8">
          <div className="animate-pulse">
            <div className="h-10 bg-gray-200 rounded mb-6"></div>
            <div className="space-y-4">
              {Array(5).fill(0).map((_, i) => (
                <div key={i} className="h-16 bg-gray-200 rounded"></div>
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
        <div className="flex items-center justify-between mb-4">
          <CardTitle className="text-xl">أداء الموظفين في طلبات الموافقات</CardTitle>
          <div className="relative w-64">
            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="بحث عن موظف..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pr-10"
            />
          </div>
        </div>
        
        {/* Time Period Filter */}
        <p className="text-sm text-gray-600 mb-2">عرض الطلبات التي تم <span className="font-bold text-gray-800">إنشاؤها</span> في:</p>
        <div className="flex gap-2 flex-wrap items-center">
          <button
            onClick={() => setTimePeriod("all")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              timePeriod === "all"
                ? "bg-blue-600 text-white shadow-md"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            الكل
          </button>
          <button
            onClick={() => setTimePeriod("today")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              timePeriod === "today"
                ? "bg-blue-600 text-white shadow-md"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            اليوم
          </button>
          <button
            onClick={() => setTimePeriod("yesterday")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              timePeriod === "yesterday"
                ? "bg-blue-600 text-white shadow-md"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            أمس
          </button>
          <button
            onClick={() => setTimePeriod("week")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              timePeriod === "week"
                ? "bg-blue-600 text-white shadow-md"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            هذا الأسبوع
          </button>
          <button
            onClick={() => setTimePeriod("month")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              timePeriod === "month"
                ? "bg-blue-600 text-white shadow-md"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            هذا الشهر
          </button>
          <button
            onClick={() => setTimePeriod("year")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              timePeriod === "year"
                ? "bg-blue-600 text-white shadow-md"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            هذا العام
          </button>
          <button
            onClick={() => setTimePeriod("custom")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              timePeriod === "custom"
                ? "bg-blue-600 text-white shadow-md"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            تاريخ مخصص
          </button>
          
          {/* Custom Date Range - inline */}
          {timePeriod === "custom" && (
            <>
              <div className="flex items-center gap-2 border-r pr-4">
                <label className="text-sm font-medium text-gray-700">من:</label>
                <Input
                  type="date"
                  value={customDateFrom}
                  onChange={(e) => setCustomDateFrom(e.target.value)}
                  className="w-auto"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">إلى:</label>
                <Input
                  type="date"
                  value={customDateTo}
                  onChange={(e) => setCustomDateTo(e.target.value)}
                  className="w-auto"
                />
              </div>
            </>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto rounded-b-2xl">
          <table className="w-full rounded-2xl overflow-hidden">
            <thead className="bg-gray-50 border-b rounded-t-2xl">
              <tr>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">#</th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("employeeNumber")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>الرقم الوظيفي</span>
                    <SortIcon column="employeeNumber" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("name")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>اسم الموظف</span>
                    <SortIcon column="name" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("total")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>إجمالي الموافقات</span>
                    <SortIcon column="total" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("created_by_me")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>منشأ من طرفي</span>
                    <SortIcon column="created_by_me" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("draft_created")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>مسودة (منشأ)</span>
                    <SortIcon column="draft_created" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("returned_for_edit_created")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>معاد للتعديل (منشأ)</span>
                    <SortIcon column="returned_for_edit_created" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("draft")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>مسودة (معتمد)</span>
                    <SortIcon column="draft" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("returned_for_edit")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>معاد للتعديل (معتمد)</span>
                    <SortIcon column="returned_for_edit" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("pending")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>قيد الاعتماد</span>
                    <SortIcon column="pending" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("financially_executed")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>بإنتظار التنفيذ المالي</span>
                    <SortIcon column="financially_executed" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("accounting_recorded")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>بإنتظار التقييد المحاسبي</span>
                    <SortIcon column="accounting_recorded" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("completed")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>مكتمل</span>
                    <SortIcon column="completed" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("rejected")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>مرفوض</span>
                    <SortIcon column="rejected" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("cancelled")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>ملغي</span>
                    <SortIcon column="cancelled" />
                  </div>
                </th>

              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredStats.length === 0 ? (
                <tr>
                  <td colSpan="13" className="px-6 py-12 text-center text-gray-500">
                    لا توجد بيانات
                  </td>
                </tr>
              ) : (
                <>
                  {filteredStats.map((stat, index) => (
                    <tr key={stat.email} className="hover:bg-blue-50 transition-colors cursor-pointer">
                      <td className="px-6 py-4 text-center border-l">
                        <span className="text-sm font-medium text-gray-700">{index + 1}</span>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <span className="text-sm font-medium text-blue-600">
                          {stat.employeeNumber || '-'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("RequestsReport")}?approverEmail=${encodeURIComponent(stat.email)}`}
                          className="flex flex-col items-center hover:text-blue-600 transition-colors"
                        >
                          <span className="text-sm font-medium text-gray-900">{stat.name}</span>
                          <span className="text-xs text-gray-500">{stat.email}</span>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("Requests")}?approverEmail=${encodeURIComponent(stat.email)}`}
                          className="inline-block"
                        >
                          <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100 cursor-pointer transition-colors">
                            {stat.total}
                          </Badge>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("Requests")}?creatorEmail=${encodeURIComponent(stat.email)}`}
                          className="inline-block"
                        >
                          <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-200 cursor-pointer transition-colors">
                            {stat.created_by_me}
                          </Badge>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("Requests")}?creatorEmail=${encodeURIComponent(stat.email)}&status=draft`}
                          className="inline-block"
                        >
                          <Badge className="bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-200 cursor-pointer transition-colors">
                            {stat.draft_created}
                          </Badge>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("Requests")}?creatorEmail=${encodeURIComponent(stat.email)}&status=returned_for_edit`}
                          className="inline-block"
                        >
                          <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200 hover:bg-yellow-200 cursor-pointer transition-colors">
                            {stat.returned_for_edit_created}
                          </Badge>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("Requests")}?approverEmail=${encodeURIComponent(stat.email)}&status=draft`}
                          className="inline-block"
                        >
                          <Badge className="bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-200 cursor-pointer transition-colors">
                            {stat.draft}
                          </Badge>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("Requests")}?approverEmail=${encodeURIComponent(stat.email)}&status=returned_for_edit`}
                          className="inline-block"
                        >
                          <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200 hover:bg-yellow-200 cursor-pointer transition-colors">
                            {stat.returned_for_edit}
                          </Badge>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("Requests")}?approverEmail=${encodeURIComponent(stat.email)}&status=pending`}
                          className="inline-block"
                        >
                          <Badge className="bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-200 cursor-pointer transition-colors">
                            {stat.pending}
                          </Badge>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("Requests")}?approverEmail=${encodeURIComponent(stat.email)}&status=financially_executed`}
                          className="inline-block"
                        >
                          <Badge className="bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-200 cursor-pointer transition-colors">
                            {stat.financially_executed}
                          </Badge>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("Requests")}?approverEmail=${encodeURIComponent(stat.email)}&status=accounting_recorded`}
                          className="inline-block"
                        >
                          <Badge className="bg-purple-100 text-purple-700 border-purple-200 hover:bg-purple-200 cursor-pointer transition-colors">
                            {stat.accounting_recorded}
                          </Badge>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("Requests")}?approverEmail=${encodeURIComponent(stat.email)}&status=completed`}
                          className="inline-block"
                        >
                          <Badge className="bg-teal-100 text-teal-700 border-teal-200 hover:bg-teal-200 cursor-pointer transition-colors">
                            {stat.completed}
                          </Badge>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Link 
                          to={`${createPageUrl("Requests")}?approverEmail=${encodeURIComponent(stat.email)}&status=rejected`}
                          className="inline-block"
                        >
                          <Badge className="bg-red-100 text-red-700 border-red-200 hover:bg-red-200 cursor-pointer transition-colors">
                            {stat.rejected}
                          </Badge>
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <Link 
                          to={`${createPageUrl("Requests")}?approverEmail=${encodeURIComponent(stat.email)}&status=cancelled`}
                          className="inline-block"
                        >
                          <Badge className="bg-rose-100 text-rose-700 border-rose-200 hover:bg-rose-200 cursor-pointer transition-colors">
                            {stat.cancelled}
                          </Badge>
                        </Link>
                      </td>
                    </tr>
                  ))}
                  
                  {/* صف الإجمالي */}
                  <tr className="bg-gray-100 font-bold border-t-2 border-gray-300">
                    <td colSpan="3" className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-gray-900">الإجمالي</span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-indigo-700">
                        {filteredStats.reduce((sum, s) => sum + s.total, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-green-700">
                        {filteredStats.reduce((sum, s) => sum + s.created_by_me, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-gray-700">
                        {filteredStats.reduce((sum, s) => sum + s.draft_created, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-yellow-700">
                        {filteredStats.reduce((sum, s) => sum + s.returned_for_edit_created, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-gray-700">
                        {filteredStats.reduce((sum, s) => sum + s.draft, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-yellow-700">
                        {filteredStats.reduce((sum, s) => sum + s.returned_for_edit, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-amber-700">
                        {filteredStats.reduce((sum, s) => sum + s.pending, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-blue-700">
                        {filteredStats.reduce((sum, s) => sum + s.financially_executed, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-purple-700">
                        {filteredStats.reduce((sum, s) => sum + s.accounting_recorded, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-teal-700">
                        {filteredStats.reduce((sum, s) => sum + s.completed, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-red-700">
                        {filteredStats.reduce((sum, s) => sum + s.rejected, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-sm font-bold text-rose-700">
                        {filteredStats.reduce((sum, s) => sum + s.cancelled, 0)}
                      </span>
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}