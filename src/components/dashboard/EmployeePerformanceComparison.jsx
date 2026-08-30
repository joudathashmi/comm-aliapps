import React, { useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, TrendingUp, TrendingDown, Minus, Calendar, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function EmployeePerformanceComparison({ approvals = [], users = [], approvalSettings = [], requests = [], isLoading }) {
  const [searchTerm, setSearchTerm] = React.useState("");
  const [selectedEmployee, setSelectedEmployee] = React.useState("all");
  const [comparisonType, setComparisonType] = React.useState("day"); // day, week, month, year
  const [sortColumn, setSortColumn] = React.useState("period");
  const [sortDirection, setSortDirection] = React.useState("desc");

  // حساب البيانات حسب الفترة والموظف
  const performanceData = useMemo(() => {
    // تصفية الموافقات المكتملة
    const completedApprovals = approvals.filter(a => 
      (a.status === 'approved' || a.status === 'rejected') && 
      a.start_date && 
      a.action_date
    );

    // تصفية حسب الموظف
    const filteredApprovals = selectedEmployee === "all" 
      ? completedApprovals 
      : completedApprovals.filter(a => a.approver_email === selectedEmployee);

    // تجميع البيانات حسب الفترة
    const periodsMap = new Map();

    filteredApprovals.forEach(approval => {
      const date = new Date(approval.action_date);
      let periodKey;

      switch (comparisonType) {
        case "day":
          periodKey = date.toISOString().split('T')[0]; // YYYY-MM-DD
          break;
        case "week":
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          periodKey = weekStart.toISOString().split('T')[0];
          break;
        case "month":
          periodKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          break;
        case "year":
          periodKey = date.getFullYear().toString();
          break;
      }

      if (!periodsMap.has(periodKey)) {
        periodsMap.set(periodKey, {
          period: periodKey,
          totalCompleted: 0,
          totalTime: 0,
          onTimeCount: 0,
          overdueCount: 0
        });
      }

      const periodData = periodsMap.get(periodKey);
      periodData.totalCompleted++;

      // حساب الوقت
      const start = new Date(approval.start_date);
      const end = new Date(approval.action_date);
      const minutes = (end - start) / (1000 * 60);
      periodData.totalTime += minutes;

      // حساب التأخير
      const request = requests.find(r => r.id === approval.request_id);
      if (request && !approval.is_exception) {
        const setting = approvalSettings.find(s => 
          s.request_type_id === request.request_type_id && 
          s.level === approval.level
        );
        
        if (setting && setting.time_limit_minutes) {
          if (minutes <= setting.time_limit_minutes) {
            periodData.onTimeCount++;
          } else {
            periodData.overdueCount++;
          }
        }
      }
    });

    // تحويل Map إلى مصفوفة وإضافة المتوسطات والنسب
    const periodsArray = Array.from(periodsMap.values()).map(period => ({
      ...period,
      avgTime: period.totalCompleted > 0 ? Math.round(period.totalTime / period.totalCompleted) : 0,
      onTimeRate: (period.onTimeCount + period.overdueCount) > 0 
        ? Math.round((period.onTimeCount / (period.onTimeCount + period.overdueCount)) * 100) 
        : 0
    })).sort((a, b) => b.period.localeCompare(a.period));

    // حساب نسب التغيير
    return periodsArray.map((period, index) => {
      if (index === periodsArray.length - 1) {
        // الفترة الأولى (الأقدم) - لا يوجد مقارنة
        return {
          ...period,
          completedChange: null,
          avgTimeChange: null,
          onTimeRateChange: null
        };
      }

      const previousPeriod = periodsArray[index + 1];
      
      return {
        ...period,
        completedChange: previousPeriod.totalCompleted > 0 
          ? Math.round(((period.totalCompleted - previousPeriod.totalCompleted) / previousPeriod.totalCompleted) * 100)
          : null,
        avgTimeChange: previousPeriod.avgTime > 0 
          ? Math.round(((period.avgTime - previousPeriod.avgTime) / previousPeriod.avgTime) * 100)
          : null,
        onTimeRateChange: previousPeriod.onTimeRate > 0 
          ? Math.round(period.onTimeRate - previousPeriod.onTimeRate)
          : null
      };
    });
  }, [approvals, approvalSettings, requests, selectedEmployee, comparisonType]);

  // تطبيق الترتيب
  const sortedData = useMemo(() => {
    const sorted = [...performanceData];
    
    sorted.sort((a, b) => {
      let aVal = a[sortColumn];
      let bVal = b[sortColumn];
      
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
  }, [performanceData, sortColumn, sortDirection]);

  // تصفية حسب البحث في الفترة
  const filteredData = sortedData.filter(data => 
    data.period.includes(searchTerm)
  );

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDirection("desc");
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

  // دالة لتنسيق الفترة للعرض
  const formatPeriod = (period) => {
    switch (comparisonType) {
      case "day":
        return new Date(period).toLocaleDateString('ar-SA', { 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        });
      case "week":
        const weekEnd = new Date(period);
        weekEnd.setDate(weekEnd.getDate() + 6);
        return `${new Date(period).toLocaleDateString('ar-SA', { month: 'short', day: 'numeric' })} - ${weekEnd.toLocaleDateString('ar-SA', { month: 'short', day: 'numeric' })}`;
      case "month":
        const [year, month] = period.split('-');
        return new Date(year, month - 1).toLocaleDateString('ar-SA', { 
          year: 'numeric', 
          month: 'long' 
        });
      case "year":
        return `عام ${period}`;
      default:
        return period;
    }
  };

  // مكون عرض التغيير
  const ChangeIndicator = ({ change, reverse = false }) => {
    if (change === null || change === 0) {
      return (
        <div className="flex items-center justify-center gap-1 text-gray-500">
          <Minus className="w-4 h-4" />
          <span className="text-sm">-</span>
        </div>
      );
    }

    const isPositive = reverse ? change < 0 : change > 0;
    const color = isPositive ? "text-green-600" : "text-red-600";
    const Icon = isPositive ? TrendingUp : TrendingDown;

    return (
      <div className={`flex items-center justify-center gap-1 ${color}`}>
        <Icon className="w-4 h-4" />
        <span className="text-sm font-semibold">{Math.abs(change)}%</span>
      </div>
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
        <CardTitle className="text-xl mb-4">مقارنة الأداء بين الفترات الزمنية</CardTitle>
        
        <div className="flex gap-4 flex-wrap items-center">
          {/* بحث حسب الموظف */}
          <div className="flex-1 min-w-[250px]">
            <label className="text-sm font-medium text-gray-700 mb-2 block">الموظف</label>
            <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
              <SelectTrigger>
                <SelectValue placeholder="اختر موظف..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع الموظفين</SelectItem>
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.email}>
                    {user.employee_number ? `${user.employee_number} - ` : ''}
                    {user.display_name || user.full_name || user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* نوع المقارنة */}
          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium text-gray-700 mb-2 block">نوع المقارنة</label>
            <Select value={comparisonType} onValueChange={setComparisonType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="day">يوم بيوم</SelectItem>
                <SelectItem value="week">أسبوع بأسبوع</SelectItem>
                <SelectItem value="month">شهر بشهر</SelectItem>
                <SelectItem value="year">سنة بسنة</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* بحث في الفترة */}
          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium text-gray-700 mb-2 block">بحث في الفترة</label>
            <div className="relative">
              <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="ابحث..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pr-10"
              />
            </div>
          </div>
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
                  onClick={() => handleSort("period")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <Calendar className="w-4 h-4" />
                    <span>الفترة الزمنية</span>
                    <SortIcon column="period" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("totalCompleted")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>عدد الموافقات</span>
                    <SortIcon column="totalCompleted" />
                  </div>
                </th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">
                  التغيير في العدد
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("avgTime")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>متوسط الوقت (دقيقة)</span>
                    <SortIcon column="avgTime" />
                  </div>
                </th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">
                  التغيير في الوقت
                </th>
                <th 
                  className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => handleSort("onTimeRate")}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>نسبة الالتزام</span>
                    <SortIcon column="onTimeRate" />
                  </div>
                </th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700 border-l">
                  التغيير في الالتزام
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-6 py-12 text-center text-gray-500">
                    لا توجد بيانات للفترة المحددة
                  </td>
                </tr>
              ) : (
                filteredData.map((data, index) => (
                  <tr key={data.period} className="hover:bg-blue-50 transition-colors">
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-medium text-gray-700">{index + 1}</span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-medium text-gray-900">
                        {formatPeriod(data.period)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200">
                        {data.totalCompleted}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <ChangeIndicator change={data.completedChange} />
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className="text-sm font-semibold text-gray-900">{data.avgTime}</span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <ChangeIndicator change={data.avgTimeChange} reverse={true} />
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <span className={`text-sm font-semibold ${
                        data.onTimeRate >= 80 ? "text-green-700" :
                        data.onTimeRate >= 60 ? "text-amber-700" :
                        "text-red-700"
                      }`}>
                        {data.onTimeRate}%
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-l">
                      <ChangeIndicator change={data.onTimeRateChange} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}