import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MoreVertical, Edit, Trash2, Play, Pause, FileText, Calendar, CheckCircle2, Clock } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatDate, formatDateTime } from "@/components/utils/dateHelpers";
import { getUserDisplayName } from "@/components/utils/userHelpers";

const statusColors = {
  active: "bg-green-100 text-green-800",
  inactive: "bg-gray-100 text-gray-800",
  completed: "bg-blue-100 text-blue-800",
};

const statusLabels = {
  active: "نشط",
  inactive: "متوقف",
  completed: "مكتمل",
};

const recurrenceLabels = {
  minutely: "دقائقي",
  hourly: "ساعي",
  daily: "يومي",
  weekly: "أسبوعي",
  monthly: "شهري",
  yearly: "سنوي"
};

function calculateTotalExpectedGenerations(recurring) {
  if (!recurring.end_date) return null;
  
  const pattern = recurring.recurrence_pattern;
  const startDate = new Date(recurring.start_date);
  const endDate = new Date(recurring.end_date);
  let count = 0;
  let currentDate = new Date(startDate);

  while (currentDate <= endDate) {
    count++;
    
    switch (pattern.type) {
      case 'minutely':
        currentDate.setMinutes(currentDate.getMinutes() + (pattern.interval || 1));
        break;
      case 'hourly':
        currentDate.setHours(currentDate.getHours() + (pattern.interval || 1));
        break;
      case 'daily':
        currentDate.setDate(currentDate.getDate() + (pattern.interval || 1));
        break;
      case 'weekly':
        currentDate.setDate(currentDate.getDate() + (7 * (pattern.interval || 1)));
        break;
      case 'monthly':
        currentDate.setMonth(currentDate.getMonth() + (pattern.interval || 1));
        break;
      case 'yearly':
        currentDate.setFullYear(currentDate.getFullYear() + (pattern.interval || 1));
        break;
    }
  }

  return count;
}

function calculateFutureGenerations(recurring, count = 30) {
  const generations = [];
  let currentDate = new Date(recurring.next_generation_date || recurring.start_date);
  const endDate = recurring.end_date ? new Date(recurring.end_date) : null;
  const pattern = recurring.recurrence_pattern;

  for (let i = 0; i < count; i++) {
    if (endDate && currentDate > endDate) break;
    
    generations.push({
      date: new Date(currentDate),
      template: recurring
    });

    switch (pattern.type) {
      case 'minutely':
        currentDate.setMinutes(currentDate.getMinutes() + (pattern.interval || 1));
        break;
      case 'hourly':
        currentDate.setHours(currentDate.getHours() + (pattern.interval || 1));
        break;
      case 'daily':
        currentDate.setDate(currentDate.getDate() + (pattern.interval || 1));
        break;
      case 'weekly':
        currentDate.setDate(currentDate.getDate() + (7 * (pattern.interval || 1)));
        break;
      case 'monthly':
        currentDate.setMonth(currentDate.getMonth() + (pattern.interval || 1));
        break;
      case 'yearly':
        currentDate.setFullYear(currentDate.getFullYear() + (pattern.interval || 1));
        break;
    }
  }

  return generations;
}

export default function ListWithCalendarView({
  recurringRequests = [],
  requestTypes = [],
  allUsers = [],
  companies = [],
  toggleStatusMutation,
  generateNowMutation,
  setSelectedRecurring,
  setDeleteDialogOpen
}) {
  const navigate = useNavigate();
  const [listFilter, setListFilter] = useState("all"); // all, minutely, hourly, daily, weekly, monthly, yearly
  const [companyFilter, setCompanyFilter] = useState("all");
  const [calendarMode, setCalendarMode] = useState("month"); // all, day, week, month, year
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);

  const filteredList = useMemo(() => {
    let filtered = recurringRequests;
    
    // تطبيق فلتر التكرار
    if (listFilter !== "all") {
      filtered = filtered.filter(r => r.recurrence_pattern?.type === listFilter);
    }
    
    // تطبيق فلتر الشركة
    if (companyFilter !== "all") {
      filtered = filtered.filter(r => {
        const reqType = requestTypes.find(t => t.id === r.request_type_id);
        return reqType?.company_id === companyFilter;
      });
    }
    
    return filtered;
  }, [recurringRequests, listFilter, companyFilter, requestTypes]);

  const calendarGenerations = useMemo(() => {
    const generations = [];
    const requestsToProcess = selectedTemplateId 
      ? recurringRequests.filter(r => r.id === selectedTemplateId)
      : recurringRequests;
    
    requestsToProcess.forEach(recurring => {
      const futureGens = calculateFutureGenerations(recurring, 30);
      const nextGenDate = recurring.next_generation_date ? new Date(recurring.next_generation_date) : null;
      
      generations.push(...futureGens.map(gen => ({
        ...gen,
        isGenerated: nextGenDate ? gen.date < nextGenDate : false
      })));
    });
    return generations.sort((a, b) => a.date - b.date);
  }, [recurringRequests, selectedTemplateId]);

  const filteredCalendarGenerations = useMemo(() => {
    if (calendarMode === "all") {
      return calendarGenerations;
    }

    const start = new Date(currentDate);
    const end = new Date(currentDate);

    if (calendarMode === "day") {
      end.setDate(end.getDate() + 1);
    } else if (calendarMode === "week") {
      start.setDate(start.getDate() - start.getDay());
      end.setDate(start.getDate() + 7);
    } else if (calendarMode === "month") {
      start.setDate(1);
      end.setMonth(end.getMonth() + 1);
      end.setDate(0);
    } else if (calendarMode === "year") {
      start.setMonth(0, 1);
      end.setFullYear(end.getFullYear() + 1);
      end.setMonth(0, 0);
    }

    return calendarGenerations.filter(gen => {
      const genDate = new Date(gen.date);
      return genDate >= start && genDate <= end;
    });
  }, [calendarGenerations, currentDate, calendarMode]);

  const navigateDate = (direction) => {
    const newDate = new Date(currentDate);
    if (calendarMode === "day") {
      newDate.setDate(newDate.getDate() + direction);
    } else if (calendarMode === "week") {
      newDate.setDate(newDate.getDate() + (direction * 7));
    } else if (calendarMode === "month") {
      newDate.setMonth(newDate.getMonth() + direction);
    } else if (calendarMode === "year") {
      newDate.setFullYear(newDate.getFullYear() + direction);
    }
    setCurrentDate(newDate);
  };

  const getDateRangeText = () => {
    if (calendarMode === "all") {
      return "جميع التوليدات";
    } else if (calendarMode === "day") {
      return formatDate(currentDate);
    } else if (calendarMode === "week") {
      const start = new Date(currentDate);
      start.setDate(start.getDate() - start.getDay());
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      return `${formatDate(start)} - ${formatDate(end)}`;
    } else if (calendarMode === "month") {
      return `${currentDate.getMonth() + 1}/${currentDate.getFullYear()}`;
    } else {
      return currentDate.getFullYear().toString();
    }
  };

  return (
    <div className="flex gap-4 h-[calc(100vh-250px)]" dir="rtl">
      {/* القوائم على اليمين */}
      <div className="w-1/3 flex flex-col">
        <div className="bg-white rounded-lg shadow-lg p-4 mb-4">
          <h3 className="font-bold text-lg mb-3">تصفية القوالب</h3>
          <div className="space-y-3">
            <div className="flex gap-2 flex-wrap">
              <Button
                variant={listFilter === "all" ? "default" : "outline"}
                onClick={() => setListFilter("all")}
                size="sm"
                className={listFilter === "all" ? "bg-blue-600 hover:bg-blue-700" : ""}
              >
                الكل ({recurringRequests.length})
              </Button>
              {['minutely', 'hourly', 'daily', 'weekly', 'monthly', 'yearly'].map(type => {
                const count = recurringRequests.filter(r => r.recurrence_pattern?.type === type).length;
                return (
                  <Button
                    key={type}
                    variant={listFilter === type ? "default" : "outline"}
                    onClick={() => setListFilter(type)}
                    size="sm"
                    className={listFilter === type ? "bg-teal-600 hover:bg-teal-700" : ""}
                  >
                    {recurrenceLabels[type]} ({count})
                  </Button>
                );
              })}
            </div>

            <div className="border-t pt-3">
              <label className="text-sm font-medium text-gray-700 mb-2 block">الشركة</label>
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant={companyFilter === "all" ? "default" : "outline"}
                  onClick={() => setCompanyFilter("all")}
                  size="sm"
                  className={companyFilter === "all" ? "bg-purple-600 hover:bg-purple-700" : ""}
                >
                  جميع الشركات
                </Button>
                {companies.map(company => {
                  const count = recurringRequests.filter(r => {
                    const reqType = requestTypes.find(t => t.id === r.request_type_id);
                    return reqType?.company_id === company.id;
                  }).length;
                  return (
                    <Button
                      key={company.id}
                      variant={companyFilter === company.id ? "default" : "outline"}
                      onClick={() => setCompanyFilter(company.id)}
                      size="sm"
                      className={companyFilter === company.id ? "bg-purple-600 hover:bg-purple-700" : ""}
                    >
                      {company.company_name} ({count})
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 bg-gray-50 rounded-lg p-4">
          {filteredList.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
              <p>لا توجد قوالب</p>
            </div>
          ) : (
            filteredList.map(recurring => {
              const requestType = requestTypes.find(t => t.id === recurring.request_type_id);
              const totalExpected = calculateTotalExpectedGenerations(recurring);
              const generated = recurring.total_generated_count || 0;

              return (
                <Card 
                  key={recurring.id} 
                  className={`hover:shadow-lg transition-shadow cursor-pointer ${selectedTemplateId === recurring.id ? 'ring-2 ring-teal-500 bg-teal-50' : ''}`}
                  onClick={() => setSelectedTemplateId(selectedTemplateId === recurring.id ? null : recurring.id)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h4 className="font-bold text-gray-900 mb-1">
                          {recurring.template_name}
                        </h4>
                        <p className="text-sm text-gray-600">{requestType?.type_name_ar}</p>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={(e) => {
                            e.stopPropagation();
                            navigate(createPageUrl("EditRecurringRequest") + "?id=" + recurring.id);
                          }}>
                            <Edit className="w-4 h-4 ml-2" />
                            تعديل
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleStatusMutation.mutate({ id: recurring.id, currentStatus: recurring.status });
                            }}
                            disabled={recurring.status === 'completed'}
                          >
                            {recurring.status === 'active' ? (
                              <>
                                <Pause className="w-4 h-4 ml-2" />
                                إيقاف
                              </>
                            ) : (
                              <>
                                <Play className="w-4 h-4 ml-2" />
                                تفعيل
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={(e) => {
                              e.stopPropagation();
                              generateNowMutation.mutate(recurring);
                            }}
                            disabled={recurring.status === 'inactive'}
                          >
                            <FileText className="w-4 h-4 ml-2 text-green-600" />
                            توليد الآن
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-red-600"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedRecurring(recurring);
                              setDeleteDialogOpen(true);
                            }}
                          >
                            <Trash2 className="w-4 h-4 ml-2" />
                            حذف
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <div className="pt-2 border-t">
                      <table className="w-full text-[10px]">
                        <tbody>
                          <tr className="border-b border-gray-100">
                            <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">اسم الشركة</td>
                            <td className="py-1 pr-2 text-gray-900 truncate">
                              {(() => {
                                const company = companies.find(c => c.id === requestType?.company_id);
                                return company?.company_name || '-';
                              })()}
                            </td>
                          </tr>
                          <tr className="border-b border-gray-100">
                            <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">نوع القالب</td>
                            <td className="py-1 pr-2 truncate">
                              <Badge variant="outline" className={recurring.template_type === 'fixed' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-orange-50 text-orange-700 border-orange-200'}>
                                {recurring.template_type === 'fixed' ? 'ثابت' : 'متغير'}
                              </Badge>
                            </td>
                          </tr>
                          <tr className="border-b border-gray-100">
                            <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">حالة القالب</td>
                            <td className="py-1 pr-2 truncate">
                              <Badge className={statusColors[recurring.status]}>
                                {statusLabels[recurring.status]}
                              </Badge>
                            </td>
                          </tr>
                          <tr className="border-b border-gray-100">
                            <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">نمط التكرار</td>
                            <td className="py-1 pr-2 text-gray-900 truncate">
                              {recurrenceLabels[recurring.recurrence_pattern?.type]}
                            </td>
                          </tr>
                          <tr className="border-b border-gray-100">
                            <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">نوع الطلب</td>
                            <td className="py-1 pr-2 text-gray-900 truncate">
                              {requestType?.type_name_ar || '-'}
                            </td>
                          </tr>
                          <tr className="border-b border-gray-100">
                            <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">المبلغ</td>
                            <td className="py-1 pr-2 text-teal-700 font-semibold truncate">
                              {recurring.template_type === 'fixed' && recurring.amount ? 
                                `${recurring.amount.toLocaleString('ar-SA')} ${recurring.currency || 'ر.س'}` : 
                                '-'}
                            </td>
                          </tr>
                          <tr className="border-b border-gray-100">
                            <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">المولدة</td>
                            <td className="py-1 pr-2 text-blue-700 font-semibold truncate">
                              {totalExpected ? `${generated} من ${totalExpected}` : `${generated}`}
                            </td>
                          </tr>
                          <tr className="border-b border-gray-100">
                            <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">تاريخ ووقت البداية</td>
                            <td className="py-1 pr-2 text-gray-900 text-[9px] truncate">
                              {recurring.start_date ? formatDateTime(recurring.start_date) : '-'}
                            </td>
                          </tr>
                          <tr className="border-b border-gray-100">
                            <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">التوليد القادم</td>
                            <td className="py-1 pr-2 text-[9px] truncate">
                              {recurring.status === 'completed' ? (
                                <span className="text-blue-700 font-semibold">اكتمل - انتهت المدة</span>
                              ) : recurring.status === 'inactive' ? (
                                <span className="text-gray-600 font-semibold">⏸️ موقوف مؤقتاً</span>
                              ) : recurring.next_generation_date ? (
                                <span className="text-gray-900">{formatDateTime(recurring.next_generation_date)}</span>
                              ) : (
                                '-'
                              )}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">المسؤولون</td>
                            <td className="py-1 pr-2">
                              <TooltipProvider>
                                <div className="flex flex-wrap gap-1">
                                  {recurring.assigned_user_ids?.slice(0, 4).map(userId => {
                                    const user = allUsers.find(u => u.id === userId);
                                    if (!user) return null;
                                    
                                    return (
                                      <Tooltip key={userId}>
                                        <TooltipTrigger>
                                          <div className="w-6 h-6 rounded-full bg-gradient-to-br from-teal-400 to-blue-600 flex items-center justify-center text-white font-bold border-2 border-white shadow-sm overflow-hidden">
                                            {user.profile_image ? (
                                              <img 
                                                src={user.profile_image} 
                                                alt={getUserDisplayName(user)}
                                                className="w-full h-full object-cover"
                                              />
                                            ) : (
                                              <span className="text-[9px]">{(user.display_name || user.email || 'م').charAt(0).toUpperCase()}</span>
                                            )}
                                          </div>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                          <p>{getUserDisplayName(user)}</p>
                                        </TooltipContent>
                                      </Tooltip>
                                    );
                                  })}
                                  {recurring.assigned_user_ids?.length > 4 && (
                                    <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 text-[9px] font-bold border-2 border-white shadow-sm">
                                      +{recurring.assigned_user_ids.length - 4}
                                    </div>
                                  )}
                                </div>
                              </TooltipProvider>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>

      {/* التقويم على اليسار */}
      <div className="w-2/3 flex flex-col">
        <div className="bg-white rounded-lg shadow-lg p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-bold text-lg mb-1">التقويم</h3>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">المجموع:</span>
                  <span className="text-2xl font-bold text-teal-600">{filteredCalendarGenerations.length}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                  <span className="text-sm text-gray-600">تم توليدها:</span>
                  <span className="text-lg font-bold text-green-600">
                    {filteredCalendarGenerations.filter(g => g.isGenerated).length}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <span className="text-sm text-gray-600">قادمة:</span>
                  <span className="text-lg font-bold text-blue-600">
                    {filteredCalendarGenerations.filter(g => !g.isGenerated).length}
                  </span>
                </div>
                <span className="text-xs text-gray-500">
                  ({calendarMode === "all" ? "الكل" : calendarMode === "day" ? "اليوم" : calendarMode === "week" ? "الأسبوع" : calendarMode === "month" ? "الشهر" : "السنة"})
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant={calendarMode === "all" ? "default" : "outline"}
                onClick={() => setCalendarMode("all")}
                size="sm"
                className={calendarMode === "all" ? "bg-teal-600 hover:bg-teal-700" : ""}
              >
                الكل
              </Button>
              <Button
                variant={calendarMode === "day" ? "default" : "outline"}
                onClick={() => setCalendarMode("day")}
                size="sm"
                className={calendarMode === "day" ? "bg-teal-600 hover:bg-teal-700" : ""}
              >
                يومي
              </Button>
              <Button
                variant={calendarMode === "week" ? "default" : "outline"}
                onClick={() => setCalendarMode("week")}
                size="sm"
                className={calendarMode === "week" ? "bg-teal-600 hover:bg-teal-700" : ""}
              >
                أسبوعي
              </Button>
              <Button
                variant={calendarMode === "month" ? "default" : "outline"}
                onClick={() => setCalendarMode("month")}
                size="sm"
                className={calendarMode === "month" ? "bg-teal-600 hover:bg-teal-700" : ""}
              >
                شهري
              </Button>
              <Button
                variant={calendarMode === "year" ? "default" : "outline"}
                onClick={() => setCalendarMode("year")}
                size="sm"
                className={calendarMode === "year" ? "bg-teal-600 hover:bg-teal-700" : ""}
              >
                سنوي
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => navigateDate(-1)}
              disabled={calendarMode === "all"}
            >
              السابق
            </Button>
            <div className="font-semibold text-gray-900">
              {getDateRangeText()}
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => navigateDate(1)}
              disabled={calendarMode === "all"}
            >
              التالي
            </Button>
          </div>
          
          {selectedTemplateId && (
            <div className="mt-2 p-2 bg-teal-100 rounded-lg text-center">
              <span className="text-sm text-teal-800 font-medium">
                عرض توليدات: {recurringRequests.find(r => r.id === selectedTemplateId)?.template_name}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedTemplateId(null)}
                className="mr-2"
              >
                إلغاء التحديد
              </Button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto bg-white rounded-lg shadow-lg p-4">
          {filteredCalendarGenerations.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Calendar className="w-16 h-16 mx-auto mb-4 text-gray-300" />
              <p>لا توجد توليدات مجدولة</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredCalendarGenerations.map((gen, idx) => {
                const totalExpected = calculateTotalExpectedGenerations(gen.template);
                const generated = gen.template.total_generated_count || 0;

                return (
                  <div
                    key={idx}
                    onClick={() => navigate(createPageUrl("EditRecurringRequest") + "?id=" + gen.template.id)}
                    className={`p-3 rounded-lg border hover:shadow-md transition-shadow cursor-pointer ${
                      gen.isGenerated 
                        ? 'border-green-300 bg-green-50' 
                        : 'border-blue-200 bg-blue-50'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          {gen.isGenerated ? (
                            <CheckCircle2 className="w-4 h-4 text-green-600" />
                          ) : (
                            <Clock className="w-4 h-4 text-blue-600" />
                          )}
                          <div className={`font-semibold ${gen.isGenerated ? 'text-green-900' : 'text-blue-900'}`}>
                            {gen.template.template_name}
                          </div>
                        </div>
                        <div className={`text-sm ${gen.isGenerated ? 'text-green-700' : 'text-blue-700'}`}>
                          {formatDateTime(gen.date)}
                        </div>
                        <div className="text-xs text-gray-600 mt-1">
                          {(() => {
                            const requestType = requestTypes.find(t => t.id === gen.template.request_type_id);
                            return requestType?.type_name_ar || '-';
                          })()}
                        </div>
                        <div className="text-xs text-gray-500">
                          {(() => {
                            const requestType = requestTypes.find(t => t.id === gen.template.request_type_id);
                            const company = companies.find(c => c.id === requestType?.company_id);
                            return company ? company.company_name : '';
                          })()}
                        </div>
                      </div>
                      <div className="flex flex-col gap-1 items-end">
                        <Badge className={gen.isGenerated ? 'bg-green-200 text-green-900' : 'bg-blue-200 text-blue-900'}>
                          {recurrenceLabels[gen.template.recurrence_pattern?.type]}
                        </Badge>
                        <Badge variant="outline" className={gen.isGenerated ? 'bg-green-100 text-green-800 border-green-300' : 'bg-blue-100 text-blue-800 border-blue-300'}>
                          {gen.isGenerated ? 'تم التوليد' : 'قادم'}
                        </Badge>
                      </div>
                    </div>
                    <div className={`text-xs font-semibold ${gen.isGenerated ? 'text-green-600' : 'text-blue-600'}`}>
                      {totalExpected ? `${generated} من ${totalExpected} مولد` : `${generated} مولد`}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}