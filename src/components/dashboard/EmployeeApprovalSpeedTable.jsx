import React, { useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Clock, Zap, TrendingDown, ArrowUpDown, ArrowUp, ArrowDown, AlertCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function EmployeeApprovalSpeedTable({ approvals = [], users = [], approvalSettings = [], requests = [], isLoading }) {
  const [searchTerm, setSearchTerm] = React.useState("");
  const [timePeriod, setTimePeriod] = React.useState("all");
  const [customDateFrom, setCustomDateFrom] = React.useState("");
  const [customDateTo, setCustomDateTo] = React.useState("");
  const [sortColumn, setSortColumn] = React.useState("employeeNumber");
  const [sortDirection, setSortDirection] = React.useState("asc");
  
  // تصفية الموافقات حسب الفترة الزمنية
  const filteredApprovals = useMemo(() => {
    if (timePeriod === "all") return approvals;
    
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    return approvals.filter(approval => {
      const createdDate = new Date(approval.created_date);
      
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
  }, [approvals, timePeriod, customDateFrom, customDateTo]);
  
  const employeeSpeedStats = useMemo(() => {
    const statsMap = new Map();
    
    filteredApprovals.forEach(approval => {
      const email = approval.approver_email;
      
      if (!statsMap.has(email)) {
        statsMap.set(email, {
          email,
          totalCompleted: 0,
          totalTime: 0,
          fastestTime: null,
          slowestTime: null,
          overdueCount: 0,
          onTimeCount: 0,
          times: []
        });
      }
      
      const stats = statsMap.get(email);
      
      // حساب الوقت فقط للموافقات المكتملة (موافق أو مرفوض)
      if ((approval.status === 'approved' || approval.status === 'rejected') && approval.start_date && approval.action_date) {
        const start = new Date(approval.start_date);
        const end = new Date(approval.action_date);
        const minutes = (end - start) / (1000 * 60);
        
        stats.totalCompleted++;
        stats.totalTime += minutes;
        stats.times.push(minutes);
        
        if (stats.fastestTime === null || minutes < stats.fastestTime) {
          stats.fastestTime = minutes;
        }
        if (stats.slowestTime === null || minutes > stats.slowestTime) {
          stats.slowestTime = minutes;
        }
        
        // التحقق من التأخير - نحتاج للحصول على request_type_id من جدول Request
        const request = requests.find(r => r.id === approval.request_id);
        
        if (request && !approval.is_exception) {
          const setting = approvalSettings.find(s => 
            s.request_type_id === request.request_type_id && 
            s.level === approval.level
          );
          
          if (setting && setting.time_limit_minutes) {
            if (minutes <= setting.time_limit_minutes) {
              stats.onTimeCount++;
            } else {
              stats.overdueCount++;
            }
          }
        }
      }
    });
    
    return Array.from(statsMap.values()).map(stat => {
      const user = users.find(u => u.email === stat.email);
      
      return {
        ...stat,
        name: user?.display_name || user?.full_name || stat.email,
        employeeNumber: user?.employee_number || '',
        avgTimeMinutes: stat.totalCompleted > 0 ? Math.round(stat.totalTime / stat.totalCompleted) : 0,
        fastestTimeMinutes: stat.fastestTime !== null ? Math.round(stat.fastestTime) : 0,
        slowestTimeMinutes: stat.slowestTime !== null ? Math.round(stat.slowestTime) : 0,
        onTimeRate: (stat.onTimeCount + stat.overdueCount) > 0 
          ? Math.round((stat.onTimeCount / (stat.onTimeCount + stat.overdueCount)) * 100) 
          : 0
      };
    }).filter(stat => stat.totalCompleted > 0).sort((a, b) => b.totalCompleted - a.totalCompleted);
  }, [filteredApprovals, users, approvalSettings, requests]);
  
  // تطبيق الترتيب
  const sortedStats = useMemo(() => {
    const sorted = [...employeeSpeedStats];
    
    sorted.sort((a, b) => {
      let aVal = a[sortColumn];
      let bVal = b[sortColumn];
      
      if (sortColumn === "employeeNumber") {
        aVal = parseInt(aVal) || 0;
        bVal = parseInt(bVal) || 0;
      }
      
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
  }, [employeeSpeedStats, sortColumn, sortDirection]);
  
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
          <CardTitle className="text-xl">سرعة ومدد الاعتماد للموظفين</CardTitle>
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
        <p className="text-sm text-gray-600 mb-2">عرض الموافقات التي تم <span className="font-bold text-gray-800">إنشاؤها</span> في:</p>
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
                  onClick={() => handleSort("totalCompleted")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>عدد الموافقات المكتملة</span>
                    <SortIcon column="totalCompleted" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("avgTimeMinutes")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>متوسط الوقت (دقيقة)</span>
                    <SortIcon column="avgTimeMinutes" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("fastestTimeMinutes")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>أسرع موافقة (دقيقة)</span>
                    <SortIcon column="fastestTimeMinutes" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("slowestTimeMinutes")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>أبطأ موافقة (دقيقة)</span>
                    <SortIcon column="slowestTimeMinutes" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("overdueCount")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>موافقات متأخرة</span>
                    <SortIcon column="overdueCount" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("onTimeRate")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>نسبة الالتزام بالوقت</span>
                    <SortIcon column="onTimeRate" />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredStats.length === 0 ? (
                <tr>
                  <td colSpan="9" className="px-6 py-12 text-center text-gray-500">
                    لا توجد بيانات
                  </td>
                </tr>
              ) : (
                <>
                  {filteredStats.map((stat, index) => (
                    <tr key={stat.email} className="hover:bg-blue-50 transition-colors">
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
                        <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200">
                          {stat.totalCompleted}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <div className="flex items-center justify-center gap-2">
                          <Clock className="w-4 h-4 text-blue-600" />
                          <span className="text-sm font-semibold text-gray-900">{stat.avgTimeMinutes}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <div className="flex items-center justify-center gap-2">
                          <Zap className="w-4 h-4 text-green-600" />
                          <span className="text-sm font-semibold text-green-700">{stat.fastestTimeMinutes}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <div className="flex items-center justify-center gap-2">
                          <TrendingDown className="w-4 h-4 text-amber-600" />
                          <span className="text-sm font-semibold text-amber-700">{stat.slowestTimeMinutes}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <Badge 
                          className={`${
                            stat.overdueCount > 0 
                              ? "bg-red-100 text-red-700 border-red-200" 
                              : "bg-green-100 text-green-700 border-green-200"
                          }`}
                        >
                          {stat.overdueCount}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-center border-l">
                        <div className="flex items-center justify-center gap-2">
                          <span className={`text-sm font-semibold ${
                            stat.onTimeRate >= 80 ? "text-green-700" :
                            stat.onTimeRate >= 60 ? "text-amber-700" :
                            "text-red-700"
                          }`}>
                            {stat.onTimeRate}%
                          </span>
                          {stat.onTimeRate < 60 && (
                            <AlertCircle className="w-4 h-4 text-red-600" />
                          )}
                        </div>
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
                        {filteredStats.reduce((sum, s) => sum + s.totalCompleted, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-blue-700">
                        {filteredStats.length > 0 
                          ? Math.round(filteredStats.reduce((sum, s) => sum + s.avgTimeMinutes, 0) / filteredStats.length)
                          : 0}
                      </span>
                    </td>
                    <td colSpan="2" className="px-6 py-4 text-center border-l">
                      <span className="text-xs text-gray-600">متوسطات</span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-bold text-red-700">
                        {filteredStats.reduce((sum, s) => sum + s.overdueCount, 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-xs text-gray-600">({filteredStats.length} موظف)</span>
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