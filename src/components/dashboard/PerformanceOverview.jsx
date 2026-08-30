import React, { useState, useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AlertTriangle, TrendingUp, Clock, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { formatDateTime } from "../utils/dateHelpers";

export default function PerformanceOverview({ 
  requests = [], 
  approvals = [], 
  approvalSettings = [], 
  users = [],
  requestTypes = [],
  isLoading 
}) {
  const [activeTab, setActiveTab] = useState("delayed");

  // حساب الطلبات المتأخرة
  const delayedRequests = useMemo(() => {
    if (!requests.length || !approvals.length || !approvalSettings.length) return [];

    const delayed = [];

    requests.forEach(request => {
      // نشمل جميع الطلبات التي لها موافقات معلقة أو الطلبات الآلية
      if (!['pending', 'financially_executed', 'accounting_recorded', 'automated_generated'].includes(request.status)) return;

      // معالجة خاصة للطلبات الآلية
      if (request.status === 'automated_generated') {
        const reqType = requestTypes.find(t => t.id === request.request_type_id);
        if (reqType && reqType.automated_confirmation_time_limit_minutes) {
          // التأكد من قراءة التاريخ كـ UTC
          const createdDate = request.created_date.includes('Z') ? request.created_date : request.created_date + 'Z';
          const minutesPassed = (Date.now() - new Date(createdDate).getTime()) / (1000 * 60);
          
          if (minutesPassed > reqType.automated_confirmation_time_limit_minutes) {
            // البحث عن المستخدم المسؤول عن التأكيد
            let confirmerName = 'غير محدد';
            if (request.automated_request?.assigned_user_ids?.length > 0) {
              const confirmer = users.find(u => request.automated_request.assigned_user_ids.includes(u.id));
              confirmerName = confirmer?.display_name || confirmer?.full_name || confirmer?.email || 'غير محدد';
            }
            
            delayed.push({
              requestId: request.id,
              requestNumber: request.request_number,
              amount: request.amount,
              level: 0,
              stageType: 'تأكيد طلب آلي',
              approverName: confirmerName,
              approverEmail: '',
              timeLimit: reqType.automated_confirmation_time_limit_minutes,
              timePassed: minutesPassed,
              delay: minutesPassed - reqType.automated_confirmation_time_limit_minutes,
              startDate: request.created_date,
              createdDate: request.created_date
            });
          }
        }
        return;
      }

      // جلب إعدادات الموافقات لهذا النوع من الطلبات
      const requestSettings = approvalSettings.filter(s => 
        s.request_type_id === request.request_type_id
      );

      // البحث عن الموافقات المعلقة
      const requestApprovals = approvals.filter(a => 
        a.request_id === request.id && 
        a.status === 'pending'
      );

      requestApprovals.forEach(approval => {
        const setting = requestSettings.find(s => s.level === approval.level);

        // التحقق من الحد الزمني
        if (setting && setting.time_limit_minutes && approval.start_date) {
          // التأكد من قراءة التاريخ كـ UTC
          const startDate = approval.start_date.includes('Z') ? approval.start_date : approval.start_date + 'Z';
          const minutesPassed = (Date.now() - new Date(startDate).getTime()) / (1000 * 60);

          if (minutesPassed > setting.time_limit_minutes) {
            const approver = users.find(u => u.email === approval.approver_email);
            
            // تحديد نوع المرحلة
            let stageType = 'موافقة';
            if (setting.is_financial_execution_stage) {
              stageType = 'تنفيذ مالي';
            } else if (setting.is_accounting_entry_stage) {
              stageType = 'تقييد محاسبي';
            }
            
            delayed.push({
              requestId: request.id,
              requestNumber: request.request_number,
              amount: request.amount,
              level: approval.level,
              stageType: stageType,
              approverName: approver?.display_name || approver?.full_name || approval.approver_email,
              approverEmail: approval.approver_email,
              timeLimit: setting.time_limit_minutes,
              timePassed: minutesPassed,
              delay: minutesPassed - setting.time_limit_minutes,
              startDate: approval.start_date,
              createdDate: request.created_date
            });
          }
        }
      });
    });

    return delayed.sort((a, b) => b.delay - a.delay);
  }, [requests, approvals, approvalSettings, users, requestTypes]);

  // حساب الطلبات المتعطلة (لم يتم التعامل معها)
  const stuckRequests = useMemo(() => {
    if (!requests.length) return [];

    const stuck = [];
    const now = new Date();

    requests.forEach(request => {
      const createdDate = new Date(request.created_date);
      const hoursSinceCreation = (now - createdDate) / (1000 * 60 * 60);

      // مسودات أكثر من 48 ساعة
      if (request.status === 'draft' && hoursSinceCreation > 48) {
        const creator = users.find(u => u.email === request.created_by);
        stuck.push({
          requestId: request.id,
          requestNumber: request.request_number,
          amount: request.amount,
          status: 'مسودة',
          statusColor: 'bg-gray-100 text-gray-800',
          creatorName: creator?.display_name || creator?.full_name || request.created_by,
          hoursSinceCreation: Math.floor(hoursSinceCreation),
          createdDate: request.created_date
        });
      }

      // طلبات آلية أكثر من 48 ساعة
      if (request.status === 'automated_generated' && hoursSinceCreation > 48) {
        const creator = users.find(u => u.email === request.created_by);
        stuck.push({
          requestId: request.id,
          requestNumber: request.request_number,
          amount: request.amount,
          status: 'طلب آلي يحتاج تأكيد',
          statusColor: 'bg-purple-100 text-purple-800',
          creatorName: creator?.display_name || creator?.full_name || request.created_by,
          hoursSinceCreation: Math.floor(hoursSinceCreation),
          createdDate: request.created_date
        });
      }

      // معادة للتعديل أكثر من 48 ساعة
      if (request.status === 'returned_for_edit' && hoursSinceCreation > 48) {
        const creator = users.find(u => u.email === request.created_by);
        stuck.push({
          requestId: request.id,
          requestNumber: request.request_number,
          amount: request.amount,
          status: 'معادة للتعديل',
          statusColor: 'bg-yellow-100 text-yellow-800',
          creatorName: creator?.display_name || creator?.full_name || request.created_by,
          hoursSinceCreation: Math.floor(hoursSinceCreation),
          createdDate: request.created_date
        });
      }
    });

    return stuck.sort((a, b) => b.hoursSinceCreation - a.hoursSinceCreation);
  }, [requests, users]);

  // حساب أسرع المعتمدين
  const fastestApprovers = useMemo(() => {
    if (!approvals.length || !users.length) return [];

    const approversMap = new Map();

    approvals.forEach(approval => {
      if (approval.status === 'approved' && approval.start_date && approval.end_date) {
        const start = new Date(approval.start_date);
        const end = new Date(approval.end_date);
        const minutes = (end - start) / (1000 * 60);

        if (!approversMap.has(approval.approver_email)) {
          approversMap.set(approval.approver_email, {
            email: approval.approver_email,
            count: 0,
            totalTime: 0
          });
        }

        const data = approversMap.get(approval.approver_email);
        data.count++;
        data.totalTime += minutes;
      }
    });

    return Array.from(approversMap.values())
      .filter(a => a.count >= 3)
      .map(approver => {
        const user = users.find(u => u.email === approver.email);
        return {
          ...approver,
          name: user?.display_name || user?.full_name || approver.email,
          employeeNumber: user?.employee_number || '',
          avgMinutes: Math.round(approver.totalTime / approver.count)
        };
      })
      .sort((a, b) => a.avgMinutes - b.avgMinutes)
      .slice(0, 10);
  }, [approvals, users]);

  const formatTime = (minutes) => {
    const totalMinutes = Math.floor(minutes);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `${hours}س ${mins}د`;
  };

  if (isLoading) {
    return (
      <Card className="shadow-lg border-none rounded-2xl">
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
        <CardTitle className="text-xl">متابعة الأداء والطلبات</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} dir="rtl">
          <TabsList className="grid w-full grid-cols-3 mb-6">
            <TabsTrigger value="delayed" className="gap-2">
              <AlertTriangle className="w-4 h-4" />
              طلبات لا تزال متأخرة ({delayedRequests.length})
            </TabsTrigger>
            <TabsTrigger value="stuck" className="gap-2">
              <Clock className="w-4 h-4" />
              الطلبات المتعطلة ({stuckRequests.length})
            </TabsTrigger>
            <TabsTrigger value="champions" className="gap-2">
              <TrendingUp className="w-4 h-4" />
              لوحة الشرف ({fastestApprovers.length})
            </TabsTrigger>
          </TabsList>

          {/* التبويبة الأولى: طلبات لا تزال متأخرة */}
          <TabsContent value="delayed">
            {delayedRequests.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <AlertTriangle className="w-12 h-12 mx-auto mb-3 text-green-400" />
                <p className="font-semibold">ممتاز! لا توجد طلبات متأخرة</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full border-collapse">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">الترتيب</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">رقم الطلب</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">المبلغ</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">نوع المرحلة</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">المستوى</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">المعتمد</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">الحد الزمني</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">الوقت المنقضي</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">التأخير</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">تاريخ الإنشاء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {delayedRequests.map((item, index) => (
                      <tr key={index} className="hover:bg-red-50 transition-colors border-b">
                        <td className="px-4 py-3 text-center border">
                          <Badge className="bg-red-100 text-red-800 font-bold">#{index + 1}</Badge>
                        </td>
                        <td className="px-4 py-3 text-center border">
                          <Link 
                            to={createPageUrl("RequestDetails") + `?id=${item.requestId}`}
                            className="text-blue-600 hover:underline font-semibold"
                          >
                            {item.requestNumber}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-gray-900 border font-semibold">
                          {item.amount?.toLocaleString('ar-SA')} ريال
                        </td>
                        <td className="px-4 py-3 text-center border">
                          <Badge className={
                            item.stageType === 'تنفيذ مالي' ? 'bg-blue-100 text-blue-800' :
                            item.stageType === 'تقييد محاسبي' ? 'bg-purple-100 text-purple-800' :
                            'bg-gray-100 text-gray-800'
                          }>
                            {item.stageType}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-center border">
                          <Badge variant="outline">{item.level}</Badge>
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-gray-900 border">
                          {item.approverName}
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-gray-600 border">
                          {formatTime(item.timeLimit)}
                        </td>
                        <td className="px-4 py-3 text-center text-sm font-semibold text-orange-700 border">
                          {formatTime(item.timePassed)}
                        </td>
                        <td className="px-4 py-3 text-center border">
                          <div className="flex items-center justify-center gap-2">
                            <Badge className="bg-red-100 text-red-800 font-bold">
                              <AlertTriangle className="w-3 h-3 ml-1" />
                              {formatTime(item.delay)}
                            </Badge>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <div className="w-5 h-5 bg-blue-100 rounded-full flex items-center justify-center cursor-help hover:bg-blue-200 transition-colors">
                                    <Info className="w-3 h-3 text-blue-600" />
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-md text-right bg-white border-2 border-gray-300" dir="rtl">
                                  <div className="space-y-2 p-2">
                                    <p className="font-bold text-lg mb-2 border-b-2 border-gray-300 pb-2 text-gray-900">⏱️ كيف تم حساب التأخير؟</p>
                                    <div className="bg-gray-100 p-3 rounded border border-gray-300">
                                      <p className="text-sm font-semibold text-gray-900"><strong className="text-gray-900">الحد الزمني المسموح:</strong> {formatTime(item.timeLimit)}</p>
                                    </div>
                                    <div className="bg-orange-100 p-3 rounded border border-orange-300">
                                      <p className="text-sm font-semibold text-gray-900"><strong className="text-orange-800">الوقت المنقضي الفعلي:</strong> {formatTime(item.timePassed)}</p>
                                    </div>
                                    <div className="bg-red-100 p-3 rounded border-2 border-red-400">
                                      <p className="text-sm font-bold text-red-900">
                                        <strong>التأخير:</strong> {formatTime(item.delay)}
                                      </p>
                                      <p className="text-xs font-semibold text-red-800 mt-1">
                                        = الوقت المنقضي ({formatTime(item.timePassed)}) - الحد الزمني ({formatTime(item.timeLimit)})
                                      </p>
                                    </div>
                                    <div className="bg-blue-100 p-3 rounded border border-blue-300 text-sm">
                                      <p className="text-gray-900 font-semibold"><strong className="text-blue-800">تاريخ وصول الطلب:</strong> {formatDateTime(item.startDate)}</p>
                                      <p className="mt-1 text-gray-900 font-semibold"><strong className="text-blue-800">نوع المرحلة:</strong> {item.stageType}</p>
                                    </div>
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-gray-600 border">
                          {formatDateTime(item.createdDate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>

          {/* التبويبة الثانية: الطلبات المتعطلة */}
          <TabsContent value="stuck">
            {stuckRequests.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Clock className="w-12 h-12 mx-auto mb-3 text-green-400" />
                <p className="font-semibold">ممتاز! لا توجد طلبات متعطلة</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full border-collapse">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">الترتيب</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">رقم الطلب</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">المبلغ</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">الحالة</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">المنشئ</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">ساعات التعطل</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">تاريخ الإنشاء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stuckRequests.map((item, index) => (
                      <tr key={index} className="hover:bg-yellow-50 transition-colors border-b">
                        <td className="px-4 py-3 text-center border">
                          <Badge className="bg-amber-100 text-amber-800 font-bold">#{index + 1}</Badge>
                        </td>
                        <td className="px-4 py-3 text-center border">
                          <Link 
                            to={createPageUrl("RequestDetails") + `?id=${item.requestId}`}
                            className="text-blue-600 hover:underline font-semibold"
                          >
                            {item.requestNumber}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-gray-900 border font-semibold">
                          {item.amount?.toLocaleString('ar-SA')} ريال
                        </td>
                        <td className="px-4 py-3 text-center border">
                          <Badge className={item.statusColor}>
                            {item.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-gray-900 border">
                          {item.creatorName}
                        </td>
                        <td className="px-4 py-3 text-center border">
                          <Badge className="bg-orange-100 text-orange-800 font-bold">
                            <Clock className="w-3 h-3 ml-1" />
                            {item.hoursSinceCreation} ساعة
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-gray-600 border">
                          {formatDateTime(item.createdDate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>

          {/* التبويبة الثالثة: لوحة الشرف */}
          <TabsContent value="champions">
            {fastestApprovers.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <TrendingUp className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                <p className="font-semibold">لا توجد بيانات كافية</p>
                <p className="text-sm text-gray-400 mt-2">يجب أن يكون لدى المعتمد 3 موافقات على الأقل</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full border-collapse">
                  <thead className="bg-gradient-to-l from-amber-50 to-yellow-50">
                    <tr>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">المركز</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">الرقم الوظيفي</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">الاسم</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">عدد الموافقات</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 border">متوسط الوقت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fastestApprovers.map((approver, index) => (
                      <tr 
                        key={index} 
                        className={`hover:bg-amber-50 transition-colors border-b ${
                          index === 0 ? 'bg-gradient-to-l from-yellow-50 to-amber-50' :
                          index === 1 ? 'bg-gradient-to-l from-gray-50 to-slate-50' :
                          index === 2 ? 'bg-gradient-to-l from-orange-50 to-amber-50' : ''
                        }`}
                      >
                        <td className="px-4 py-3 text-center border">
                          {index === 0 && (
                            <Badge className="bg-gradient-to-r from-yellow-500 to-amber-500 text-white font-bold text-base px-3 py-1">
                              🏆 الأول
                            </Badge>
                          )}
                          {index === 1 && (
                            <Badge className="bg-gradient-to-r from-gray-400 to-slate-400 text-white font-bold px-3 py-1">
                              🥈 الثاني
                            </Badge>
                          )}
                          {index === 2 && (
                            <Badge className="bg-gradient-to-r from-orange-600 to-amber-600 text-white font-bold px-3 py-1">
                              🥉 الثالث
                            </Badge>
                          )}
                          {index > 2 && (
                            <Badge variant="outline" className="font-semibold">#{index + 1}</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-gray-600 border">
                          {approver.employeeNumber || '-'}
                        </td>
                        <td className="px-4 py-3 text-center text-sm font-semibold text-gray-900 border">
                          <Link
                            to={createPageUrl("RequestsReport") + `?selectedUsers=${approver.email}`}
                            className="text-blue-600 hover:underline"
                          >
                            {approver.name}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-center border">
                          <Badge className="bg-green-100 text-green-800 font-semibold">
                            {approver.count}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-center border">
                          <Badge className={`font-bold ${
                            index === 0 ? 'bg-yellow-100 text-yellow-800' :
                            index === 1 ? 'bg-gray-100 text-gray-800' :
                            index === 2 ? 'bg-orange-100 text-orange-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {formatTime(approver.avgMinutes)}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}