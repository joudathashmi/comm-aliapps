import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, CheckCircle2, Clock, User } from "lucide-react";
import { formatDate, formatDateTime } from "@/components/utils/dateHelpers";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const recurrenceLabels = {
  minutely: 'دقائقي',
  hourly: 'ساعي',
  daily: 'يومي',
  weekly: 'أسبوعي',
  monthly: 'شهري',
  yearly: 'سنوي'
};

const statusColors = {
  active: "bg-green-100 text-green-800 border-green-200",
  inactive: "bg-gray-100 text-gray-800 border-gray-200",
  completed: "bg-blue-100 text-blue-800 border-blue-200"
};

function calculateTotalExpectedGenerations(recurring) {
  if (!recurring.end_date) return null; // بدون نهاية
  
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
        if (pattern.day_of_month === 0) {
          currentDate.setMonth(currentDate.getMonth() + 1);
          currentDate.setDate(0);
        } else {
          const maxDay = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
          currentDate.setDate(Math.min(pattern.day_of_month, maxDay));
        }
        break;
      case 'yearly':
        currentDate.setFullYear(currentDate.getFullYear() + (pattern.interval || 1));
        break;
    }
  }

  return count;
}

function calculateFutureGenerations(recurring, count = 12) {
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

    // حساب التاريخ التالي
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
        if (pattern.day_of_month === 0) {
          currentDate.setMonth(currentDate.getMonth() + 1);
          currentDate.setDate(0);
        } else {
          const maxDay = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
          currentDate.setDate(Math.min(pattern.day_of_month, maxDay));
        }
        break;
      case 'yearly':
        currentDate.setFullYear(currentDate.getFullYear() + (pattern.interval || 1));
        break;
    }
  }

  return generations;
}

export default function RecurringCalendar({ recurringRequests = [], requestTypes = [] }) {
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState("month"); // month, week, year, day, hour
  const [selectedType, setSelectedType] = useState("all"); // all, minutely, hourly, daily, weekly, monthly, yearly

  // جلب الطلبات المولدة والمستخدمين
  const { data: generatedRequests = [] } = useQuery({
    queryKey: ['generated-requests-calendar'],
    queryFn: async () => {
      const allRequests = await base44.entities.Request.list('-created_date');
      return allRequests.filter(r => r.automated_request_id && r.request_source === 'automated');
    },
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-calendar'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getAllUsers');
      return response.data?.users || [];
    },
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-calendar'],
    queryFn: () => base44.entities.Company.list(),
  });

  const allGenerations = useMemo(() => {
    let activeRecurring = recurringRequests.filter(r => r.status === 'active');
    
    // فلترة حسب النوع المختار
    if (selectedType !== "all") {
      activeRecurring = activeRecurring.filter(r => r.recurrence_pattern?.type === selectedType);
    }
    
    const generations = [];
    
    activeRecurring.forEach(recurring => {
      const futureGens = calculateFutureGenerations(recurring, 50);
      generations.push(...futureGens);
    });

    return generations.sort((a, b) => a.date - b.date);
  }, [recurringRequests, selectedType]);

  const filteredGenerations = useMemo(() => {
    const start = new Date(currentDate);
    const end = new Date(currentDate);

    if (viewMode === "month") {
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(end.getMonth() + 1);
      end.setDate(0);
      end.setHours(23, 59, 59, 999);
    } else if (viewMode === "week") {
      const day = start.getDay();
      start.setDate(start.getDate() - day);
      start.setHours(0, 0, 0, 0);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
    } else if (viewMode === "year") {
      start.setMonth(0, 1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(11, 31);
      end.setHours(23, 59, 59, 999);
    }

    return allGenerations.filter(g => g.date >= start && g.date <= end);
  }, [allGenerations, currentDate, viewMode]);

  const groupedByDate = useMemo(() => {
    const grouped = {};
    filteredGenerations.forEach(gen => {
      const dateKey = gen.date.toISOString().split('T')[0];
      if (!grouped[dateKey]) {
        grouped[dateKey] = [];
      }
      grouped[dateKey].push(gen);
    });
    return grouped;
  }, [filteredGenerations]);

  const navigateMonth = (direction) => {
    const newDate = new Date(currentDate);
    if (viewMode === "month") {
      newDate.setMonth(newDate.getMonth() + direction);
    } else if (viewMode === "week") {
      newDate.setDate(newDate.getDate() + (direction * 7));
    } else if (viewMode === "year") {
      newDate.setFullYear(newDate.getFullYear() + direction);
    } else if (viewMode === "day") {
      newDate.setDate(newDate.getDate() + direction);
    } else if (viewMode === "hour") {
      newDate.setHours(newDate.getHours() + direction);
    }
    setCurrentDate(newDate);
  };

  // التحقق من وجود طلب تم توليده فعلياً لهذا التوليد
  const isGenerated = (templateId, scheduledDate) => {
    const generatedRequest = generatedRequests.find(req => 
      req.automated_request_id === templateId &&
      Math.abs(new Date(req.created_date) - scheduledDate) < 60000 // خلال دقيقة من الوقت المجدول
    );
    return generatedRequest;
  };

  const getMonthDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    // أيام من الشهر السابق
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    // أيام الشهر الحالي
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(year, month, i));
    }

    return days;
  };

  const renderMonthView = () => {
    const days = getMonthDays();
    const weekDays = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

    return (
      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="grid grid-cols-7 bg-gray-50 border-b">
          {weekDays.map(day => (
            <div key={day} className="p-3 text-center font-bold text-gray-700 border-l">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day, idx) => {
            if (!day) {
              return <div key={`empty-${idx}`} className="min-h-[120px] bg-gray-50 border-l border-b" />;
            }

            const dateKey = day.toISOString().split('T')[0];
            const dayGenerations = groupedByDate[dateKey] || [];
            const isToday = new Date().toDateString() === day.toDateString();

            return (
              <div key={idx} className="min-h-[120px] border-l border-b p-2 hover:bg-gray-50 transition-colors">
                <div className={`text-sm font-semibold mb-2 ${isToday ? 'bg-teal-600 text-white rounded-full w-7 h-7 flex items-center justify-center' : 'text-gray-700'}`}>
                  {day.getDate()}
                </div>
                <div className="space-y-1">
                  {dayGenerations.slice(0, 3).map((gen, i) => {
                    const requestType = requestTypes.find(t => t.id === gen.template.request_type_id);
                    const company = companies.find(c => c.id === requestType?.company_id);
                    const generatedReq = isGenerated(gen.template.id, gen.date);
                    const assignedUsers = (gen.template.assigned_user_ids || []).map(userId => 
                      allUsers.find(u => u.id === userId)
                    ).filter(Boolean);
                    
                    return (
                      <Card
                        key={i}
                        onClick={() => {
                          if (generatedReq) {
                            navigate(createPageUrl("RequestDetails") + "?id=" + generatedReq.id);
                          } else {
                            navigate(createPageUrl("EditRecurringRequest") + "?id=" + gen.template.id);
                          }
                        }}
                        className={`cursor-pointer hover:shadow-md transition-shadow ${
                          generatedReq 
                            ? 'bg-green-50 border-green-300' 
                            : 'bg-blue-50 border-blue-200'
                        }`}
                      >
                        <CardContent className="p-2">
                          <div className="font-semibold text-[10px] mb-1 truncate flex items-center gap-1">
                            {generatedReq ? (
                              <CheckCircle2 className="w-3 h-3 text-green-600 shrink-0" />
                            ) : (
                              <Clock className="w-3 h-3 text-blue-600 shrink-0" />
                            )}
                            {gen.template.template_name}
                          </div>
                          <table className="w-full text-[8px]">
                           <tbody>
                             <tr className="border-b border-gray-100">
                               <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">الشركة</td>
                               <td className="py-0.5 pr-1 text-gray-900 truncate">{company?.company_name || '-'}</td>
                             </tr>
                             <tr className="border-b border-gray-100">
                               <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نوع القالب</td>
                               <td className="py-0.5 pr-1 truncate">
                                 <Badge variant="outline" className={`text-[7px] h-3 px-1 ${gen.template.template_type === 'fixed' ? 'bg-green-50 text-green-700' : 'bg-orange-50 text-orange-700'}`}>
                                   {gen.template.template_type === 'fixed' ? 'ثابت' : 'متغير'}
                                 </Badge>
                               </td>
                             </tr>
                             <tr className="border-b border-gray-100">
                               <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">حالة القالب</td>
                               <td className="py-0.5 pr-1 truncate">
                                 <Badge className={`text-[7px] h-3 px-1 ${gen.template.status === 'active' ? 'bg-green-100 text-green-800' : gen.template.status === 'inactive' ? 'bg-gray-100 text-gray-800' : 'bg-blue-100 text-blue-800'}`}>
                                   {gen.template.status === 'active' ? 'نشط' : gen.template.status === 'inactive' ? 'متوقف' : 'مكتمل'}
                                 </Badge>
                               </td>
                             </tr>
                             <tr className="border-b border-gray-100">
                               <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نمط التكرار</td>
                               <td className="py-0.5 pr-1 text-gray-900 truncate">{recurrenceLabels[gen.template.recurrence_pattern?.type] || '-'}</td>
                             </tr>
                             <tr className="border-b border-gray-100">
                               <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نوع الطلب</td>
                               <td className="py-0.5 pr-1 text-gray-900 truncate">{requestType?.type_name_ar || '-'}</td>
                             </tr>
                             <tr className="border-b border-gray-100">
                               <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المبلغ</td>
                               <td className="py-0.5 pr-1 text-blue-700 font-semibold truncate">
                                 {gen.template.amount ? `${gen.template.amount.toLocaleString()} ${gen.template.currency}` : '-'}
                               </td>
                             </tr>
                             <tr className="border-b border-gray-100">
                               <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المولدة</td>
                               <td className="py-0.5 pr-1 text-gray-900 truncate">
                                 <Badge variant="outline" className="font-mono text-[7px] h-3 px-1">
                                   {gen.template.total_generated_count || 0}
                                 </Badge>
                               </td>
                             </tr>
                             <tr className="border-b border-gray-100">
                               <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">تاريخ البداية</td>
                               <td className="py-0.5 pr-1 text-gray-700 text-[7px] truncate">
                                 {gen.template.start_date ? formatDateTime(gen.template.start_date) : '-'}
                               </td>
                             </tr>
                             <tr className="border-b border-gray-100">
                               <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">التوليد القادم</td>
                               <td className="py-0.5 pr-1 text-gray-700 text-[7px] truncate">
                                 {gen.template.next_generation_date ? formatDateTime(gen.template.next_generation_date) : '-'}
                               </td>
                             </tr>
                             <tr>
                               <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المسؤولون</td>
                               <td className="py-0.5 pr-1">
                                 <div className="flex gap-0.5">
                                   {assignedUsers.slice(0, 2).map(user => (
                                     <div key={user.id} className="w-3 h-3 rounded-full bg-indigo-500 flex items-center justify-center overflow-hidden">
                                       {user.profile_image ? (
                                         <img src={user.profile_image} alt="" className="w-full h-full object-cover" />
                                       ) : (
                                         <span className="text-white font-bold text-[6px]">{getUserDisplayName(user).charAt(0)}</span>
                                       )}
                                     </div>
                                   ))}
                                   {assignedUsers.length > 2 && (
                                     <div className="w-3 h-3 rounded-full bg-gray-400 flex items-center justify-center text-[6px] text-white font-bold">
                                       +{assignedUsers.length - 2}
                                     </div>
                                   )}
                                 </div>
                               </td>
                             </tr>
                           </tbody>
                          </table>
                        </CardContent>
                      </Card>
                    );
                  })}
                  {dayGenerations.length > 3 && (
                    <div className="text-xs text-gray-500 text-center">
                      +{dayGenerations.length - 3} أخرى
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderWeekView = () => {
    const weekStart = new Date(currentDate);
    const day = weekStart.getDay();
    weekStart.setDate(weekStart.getDate() - day);
    weekStart.setHours(0, 0, 0, 0);

    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(weekStart);
      date.setDate(date.getDate() + i);
      weekDays.push(date);
    }

    return (
      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="grid grid-cols-7 gap-4 p-4">
          {weekDays.map((day, idx) => {
            const dateKey = day.toISOString().split('T')[0];
            const dayGenerations = groupedByDate[dateKey] || [];
            const isToday = new Date().toDateString() === day.toDateString();
            const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

            return (
              <div key={idx} className="border rounded-lg p-3">
                <div className="text-center mb-3">
                  <div className="text-sm font-medium text-gray-600">{dayNames[day.getDay()]}</div>
                  <div className={`text-2xl font-bold ${isToday ? 'text-teal-600' : 'text-gray-800'}`}>
                    {day.getDate()}
                  </div>
                </div>
                <div className="space-y-2">
                  {dayGenerations.map((gen, i) => {
                    const requestType = requestTypes.find(t => t.id === gen.template.request_type_id);
                    const company = companies.find(c => c.id === requestType?.company_id);
                    const generatedReq = isGenerated(gen.template.id, gen.date);
                    const assignedUsers = (gen.template.assigned_user_ids || []).map(userId => 
                      allUsers.find(u => u.id === userId)
                    ).filter(Boolean);
                    
                    return (
                      <Card
                        key={i}
                        onClick={() => {
                          if (generatedReq) {
                            navigate(createPageUrl("RequestDetails") + "?id=" + generatedReq.id);
                          } else {
                            navigate(createPageUrl("EditRecurringRequest") + "?id=" + gen.template.id);
                          }
                        }}
                        className={`cursor-pointer hover:shadow-md transition-shadow ${
                          generatedReq 
                            ? 'bg-green-50 border-green-300' 
                            : 'bg-blue-50 border-blue-200'
                        }`}
                      >
                        <CardContent className="p-2">
                          <div className="font-semibold text-[10px] mb-1 truncate flex items-center gap-1">
                            {generatedReq ? (
                              <CheckCircle2 className="w-3 h-3 text-green-600 shrink-0" />
                            ) : (
                              <Clock className="w-3 h-3 text-blue-600 shrink-0" />
                            )}
                            {gen.template.template_name}
                          </div>
                          <table className="w-full text-[8px]">
                            <tbody>
                              <tr className="border-b border-gray-100">
                                <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">الشركة</td>
                                <td className="py-0.5 pr-1 text-gray-900 truncate">{company?.company_name || '-'}</td>
                              </tr>
                              <tr className="border-b border-gray-100">
                                <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نوع القالب</td>
                                <td className="py-0.5 pr-1 truncate">
                                  <Badge variant="outline" className={`text-[7px] h-3 px-1 ${gen.template.template_type === 'fixed' ? 'bg-green-50 text-green-700' : 'bg-orange-50 text-orange-700'}`}>
                                    {gen.template.template_type === 'fixed' ? 'ثابت' : 'متغير'}
                                  </Badge>
                                </td>
                              </tr>
                              <tr className="border-b border-gray-100">
                                <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">حالة القالب</td>
                                <td className="py-0.5 pr-1 truncate">
                                  <Badge className={`text-[7px] h-3 px-1 ${gen.template.status === 'active' ? 'bg-green-100 text-green-800' : gen.template.status === 'inactive' ? 'bg-gray-100 text-gray-800' : 'bg-blue-100 text-blue-800'}`}>
                                    {gen.template.status === 'active' ? 'نشط' : gen.template.status === 'inactive' ? 'متوقف' : 'مكتمل'}
                                  </Badge>
                                </td>
                              </tr>
                              <tr className="border-b border-gray-100">
                                <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نمط التكرار</td>
                                <td className="py-0.5 pr-1 text-gray-900 truncate">{recurrenceLabels[gen.template.recurrence_pattern?.type] || '-'}</td>
                              </tr>
                              <tr className="border-b border-gray-100">
                                <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نوع الطلب</td>
                                <td className="py-0.5 pr-1 text-gray-900 truncate">{requestType?.type_name_ar || '-'}</td>
                              </tr>
                              <tr className="border-b border-gray-100">
                                <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المبلغ</td>
                                <td className="py-0.5 pr-1 text-blue-700 font-semibold truncate">
                                  {gen.template.amount ? `${gen.template.amount.toLocaleString()} ${gen.template.currency}` : '-'}
                                </td>
                              </tr>
                              <tr className="border-b border-gray-100">
                                <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المولدة</td>
                                <td className="py-0.5 pr-1 text-gray-900 truncate">
                                  <Badge variant="outline" className="font-mono text-[7px] h-3 px-1">
                                    {gen.template.total_generated_count || 0}
                                  </Badge>
                                </td>
                              </tr>
                              <tr className="border-b border-gray-100">
                                <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">تاريخ البداية</td>
                                <td className="py-0.5 pr-1 text-gray-700 text-[7px] truncate">
                                  {gen.template.start_date ? formatDateTime(gen.template.start_date) : '-'}
                                </td>
                              </tr>
                              <tr className="border-b border-gray-100">
                                <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">التوليد القادم</td>
                                <td className="py-0.5 pr-1 text-gray-700 text-[7px] truncate">
                                  {gen.template.next_generation_date ? formatDateTime(gen.template.next_generation_date) : '-'}
                                </td>
                              </tr>
                              <tr>
                                <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المسؤولون</td>
                                <td className="py-0.5 pr-1">
                                  <div className="flex gap-0.5">
                                    {assignedUsers.slice(0, 2).map(user => (
                                      <div key={user.id} className="w-3 h-3 rounded-full bg-indigo-500 flex items-center justify-center overflow-hidden">
                                        {user.profile_image ? (
                                          <img src={user.profile_image} alt="" className="w-full h-full object-cover" />
                                        ) : (
                                          <span className="text-white font-bold text-[6px]">{getUserDisplayName(user).charAt(0)}</span>
                                        )}
                                      </div>
                                    ))}
                                    {assignedUsers.length > 2 && (
                                      <div className="w-3 h-3 rounded-full bg-gray-400 flex items-center justify-center text-[6px] text-white font-bold">
                                        +{assignedUsers.length - 2}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderYearView = () => {
    const year = currentDate.getFullYear();
    const months = [];
    for (let i = 0; i < 12; i++) {
      months.push(new Date(year, i, 1));
    }

    const monthNames = [
      'يناير', 'فبراير', 'مارس', 'إبريل', 'مايو', 'يونيو',
      'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
    ];

    return (
      <div className="bg-white rounded-lg shadow-lg p-4">
        <div className="grid grid-cols-4 gap-4">
          {months.map((month, idx) => {
            const monthStart = new Date(year, idx, 1);
            const monthEnd = new Date(year, idx + 1, 0);
            const monthGenerations = allGenerations.filter(g => 
              g.date >= monthStart && g.date <= monthEnd
            );

            return (
              <div 
                key={idx} 
                className="border rounded-lg p-3 hover:shadow-md transition-shadow cursor-pointer hover:bg-gray-50"
                onClick={() => {
                  setCurrentDate(new Date(year, idx, 1));
                  setViewMode("month");
                }}
              >
                <div className="text-center font-bold text-gray-800 mb-3 pb-2 border-b">
                  {monthNames[idx]}
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-teal-600 mb-1">
                    {monthGenerations.length}
                  </div>
                  <div className="text-xs text-gray-500">توليد مجدول</div>
                </div>
                {monthGenerations.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {monthGenerations.slice(0, 2).map((gen, i) => {
                      const generatedReq = isGenerated(gen.template.id, gen.date);
                      const assignedUsers = (gen.template.assigned_user_ids || []).map(userId => 
                        allUsers.find(u => u.id === userId)
                      ).filter(Boolean);
                      
                      return (
                        <Card
                          key={i} 
                          className={`cursor-pointer hover:shadow-md transition-shadow ${
                            generatedReq ? 'bg-green-50 border-green-300' : 'bg-blue-50 border-blue-200'
                          }`} 
                          onClick={() => {
                            if (generatedReq) {
                              navigate(createPageUrl("RequestDetails") + "?id=" + generatedReq.id);
                            } else {
                              navigate(createPageUrl("EditRecurringRequest") + "?id=" + gen.template.id);
                            }
                          }}
                        >
                          <CardContent className="p-2">
                            <div className="font-semibold text-[9px] mb-1 truncate flex items-center gap-1">
                              {generatedReq ? (
                                <CheckCircle2 className="w-3 h-3 text-green-600 shrink-0" />
                              ) : (
                                <Clock className="w-3 h-3 text-blue-600 shrink-0" />
                              )}
                              {gen.template.template_name}
                            </div>
                            <table className="w-full text-[7px]">
                              <tbody>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">الشركة</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">
                                    {(() => {
                                      const requestType = requestTypes.find(t => t.id === gen.template.request_type_id);
                                      const company = companies.find(c => c.id === requestType?.company_id);
                                      return company?.company_name || '-';
                                    })()}
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نوع القالب</td>
                                  <td className="py-0.5 pr-1 truncate">
                                    <Badge variant="outline" className={`text-[6px] h-3 px-1 ${gen.template.template_type === 'fixed' ? 'bg-green-50 text-green-700' : 'bg-orange-50 text-orange-700'}`}>
                                      {gen.template.template_type === 'fixed' ? 'ثابت' : 'متغير'}
                                    </Badge>
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">حالة القالب</td>
                                  <td className="py-0.5 pr-1 truncate">
                                    <Badge className={`text-[6px] h-3 px-1 ${gen.template.status === 'active' ? 'bg-green-100 text-green-800' : gen.template.status === 'inactive' ? 'bg-gray-100 text-gray-800' : 'bg-blue-100 text-blue-800'}`}>
                                      {gen.template.status === 'active' ? 'نشط' : gen.template.status === 'inactive' ? 'متوقف' : 'مكتمل'}
                                    </Badge>
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نمط التكرار</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">{recurrenceLabels[gen.template.recurrence_pattern?.type] || '-'}</td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نوع الطلب</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">
                                    {(() => {
                                      const requestType = requestTypes.find(t => t.id === gen.template.request_type_id);
                                      return requestType?.type_name_ar || '-';
                                    })()}
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المبلغ</td>
                                  <td className="py-0.5 pr-1 text-blue-700 font-semibold truncate">
                                    {gen.template.amount ? `${gen.template.amount.toLocaleString()} ${gen.template.currency}` : '-'}
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المولدة</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">
                                    <Badge variant="outline" className="font-mono text-[6px] h-3 px-1">
                                      {gen.template.total_generated_count || 0}
                                    </Badge>
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">تاريخ البداية</td>
                                  <td className="py-0.5 pr-1 text-gray-700 text-[6px] truncate">
                                    {gen.template.start_date ? formatDateTime(gen.template.start_date) : '-'}
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">التوليد القادم</td>
                                  <td className="py-0.5 pr-1 text-gray-700 text-[6px] truncate">
                                    {gen.template.next_generation_date ? formatDateTime(gen.template.next_generation_date) : '-'}
                                  </td>
                                </tr>
                                <tr>
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المسؤولون</td>
                                  <td className="py-0.5 pr-1">
                                    <div className="flex gap-0.5">
                                      {assignedUsers.slice(0, 2).map(user => (
                                        <div key={user.id} className="w-3 h-3 rounded-full bg-indigo-500 flex items-center justify-center overflow-hidden">
                                          {user.profile_image ? (
                                            <img src={user.profile_image} alt="" className="w-full h-full object-cover" />
                                          ) : (
                                            <span className="text-white font-bold text-[6px]">{getUserDisplayName(user).charAt(0)}</span>
                                          )}
                                        </div>
                                      ))}
                                      {assignedUsers.length > 2 && (
                                        <div className="w-3 h-3 rounded-full bg-gray-400 flex items-center justify-center text-[6px] text-white font-bold">
                                          +{assignedUsers.length - 2}
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </CardContent>
                        </Card>
                      );
                    })}
                    {monthGenerations.length > 2 && (
                      <div className="text-xs text-gray-500 text-center">
                        +{monthGenerations.length - 2}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const getDateRangeText = () => {
    if (viewMode === "month") {
      const monthNames = [
        'يناير', 'فبراير', 'مارس', 'إبريل', 'مايو', 'يونيو',
        'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
      ];
      return `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
    } else if (viewMode === "week") {
      const weekStart = new Date(currentDate);
      const day = weekStart.getDay();
      weekStart.setDate(weekStart.getDate() - day);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      return `${formatDate(weekStart.toISOString())} - ${formatDate(weekEnd.toISOString())}`;
    } else if (viewMode === "year") {
      return `${currentDate.getFullYear()}`;
    } else if (viewMode === "day") {
      return formatDate(currentDate.toISOString());
    } else if (viewMode === "hour") {
      return formatDateTime(currentDate.toISOString());
    }
  };

  const renderDayView = () => {
    const hours = Array.from({ length: 24 }, (_, i) => i);
    
    return (
      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="grid grid-cols-1 divide-y">
          {hours.map(hour => {
            const hourStart = new Date(currentDate);
            hourStart.setHours(hour, 0, 0, 0);
            const hourEnd = new Date(hourStart);
            hourEnd.setHours(hour, 59, 59, 999);
            
            const hourGenerations = allGenerations.filter(g => 
              g.date >= hourStart && g.date <= hourEnd
            );

            return (
              <div key={hour} className="grid grid-cols-12 border-l">
                <div className="col-span-1 p-2 bg-gray-50 text-center font-semibold text-sm text-gray-700 border-l">
                  {hour.toString().padStart(2, '0')}:00
                </div>
                <div className="col-span-11 p-2 min-h-[80px]">
                  <div className="space-y-1">
                    {hourGenerations.map((gen, i) => {
                      const requestType = requestTypes.find(t => t.id === gen.template.request_type_id);
                      const company = companies.find(c => c.id === requestType?.company_id);
                      const generatedReq = isGenerated(gen.template.id, gen.date);
                      const assignedUsers = (gen.template.assigned_user_ids || []).map(userId => 
                        allUsers.find(u => u.id === userId)
                      ).filter(Boolean);
                      
                      return (
                        <Card
                          key={i}
                          onClick={() => {
                            if (generatedReq) {
                              navigate(createPageUrl("RequestDetails") + "?id=" + generatedReq.id);
                            } else {
                              navigate(createPageUrl("EditRecurringRequest") + "?id=" + gen.template.id);
                            }
                          }}
                          className={`cursor-pointer hover:shadow-md transition-shadow ${
                            generatedReq 
                              ? 'bg-green-50 border-green-300' 
                              : 'bg-blue-50 border-blue-200'
                          }`}
                        >
                          <CardContent className="p-2">
                            <div className="font-semibold text-[10px] mb-2 truncate flex items-center gap-1">
                              {generatedReq ? (
                                <CheckCircle2 className="w-3 h-3 text-green-600 shrink-0" />
                              ) : (
                                <Clock className="w-3 h-3 text-blue-600 shrink-0" />
                              )}
                              {gen.template.template_name}
                            </div>
                            <table className="w-full text-[9px]">
                              <tbody>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">الشركة</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">{company?.company_name || '-'}</td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نوع القالب</td>
                                  <td className="py-0.5 pr-1 truncate">
                                    <Badge variant="outline" className={`text-[7px] h-3 px-1 ${gen.template.template_type === 'fixed' ? 'bg-green-50 text-green-700' : 'bg-orange-50 text-orange-700'}`}>
                                      {gen.template.template_type === 'fixed' ? 'ثابت' : 'متغير'}
                                    </Badge>
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">حالة القالب</td>
                                  <td className="py-0.5 pr-1 truncate">
                                    <Badge className={`text-[7px] h-3 px-1 ${gen.template.status === 'active' ? 'bg-green-100 text-green-800' : gen.template.status === 'inactive' ? 'bg-gray-100 text-gray-800' : 'bg-blue-100 text-blue-800'}`}>
                                      {gen.template.status === 'active' ? 'نشط' : gen.template.status === 'inactive' ? 'متوقف' : 'مكتمل'}
                                    </Badge>
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نمط التكرار</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">{recurrenceLabels[gen.template.recurrence_pattern?.type] || '-'}</td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نوع الطلب</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">{requestType?.type_name_ar || '-'}</td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المبلغ</td>
                                  <td className="py-0.5 pr-1 text-blue-700 font-semibold truncate">
                                    {gen.template.amount ? `${gen.template.amount.toLocaleString()} ${gen.template.currency}` : '-'}
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المولدة</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">
                                    <Badge variant="outline" className="font-mono text-[7px] h-3 px-1">
                                      {gen.template.total_generated_count || 0}
                                    </Badge>
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">تاريخ البداية</td>
                                  <td className="py-0.5 pr-1 text-gray-700 text-[7px] truncate">
                                    {gen.template.start_date ? formatDateTime(gen.template.start_date) : '-'}
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">وقت التوليد</td>
                                  <td className="py-0.5 pr-1 text-gray-700 text-[7px] truncate">
                                    {formatDateTime(gen.date.toISOString())}
                                  </td>
                                </tr>
                                <tr>
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المسؤولون</td>
                                  <td className="py-0.5 pr-1">
                                    <div className="flex gap-0.5">
                                      {assignedUsers.slice(0, 3).map(user => (
                                        <div key={user.id} className="w-4 h-4 rounded-full bg-indigo-500 flex items-center justify-center overflow-hidden">
                                          {user.profile_image ? (
                                            <img src={user.profile_image} alt="" className="w-full h-full object-cover" />
                                          ) : (
                                            <span className="text-white font-bold text-[7px]">{getUserDisplayName(user).charAt(0)}</span>
                                          )}
                                        </div>
                                      ))}
                                      {assignedUsers.length > 3 && (
                                        <div className="w-4 h-4 rounded-full bg-gray-400 flex items-center justify-center text-[7px] text-white font-bold">
                                          +{assignedUsers.length - 3}
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderHourView = () => {
    const minutes = Array.from({ length: 60 }, (_, i) => i);
    const currentHour = currentDate.getHours();
    
    return (
      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="grid grid-cols-1 divide-y max-h-[600px] overflow-y-auto">
          {minutes.map(minute => {
            const minuteStart = new Date(currentDate);
            minuteStart.setMinutes(minute, 0, 0);
            const minuteEnd = new Date(minuteStart);
            minuteEnd.setMinutes(minute, 59, 999);
            
            const minuteGenerations = allGenerations.filter(g => 
              g.date >= minuteStart && g.date <= minuteEnd
            );

            return (
              <div key={minute} className="grid grid-cols-12 border-l">
                <div className="col-span-1 p-2 bg-gray-50 text-center font-semibold text-xs text-gray-700 border-l">
                  {currentHour.toString().padStart(2, '0')}:{minute.toString().padStart(2, '0')}
                </div>
                <div className="col-span-11 p-2 min-h-[60px]">
                  <div className="space-y-1">
                    {minuteGenerations.map((gen, i) => {
                      const requestType = requestTypes.find(t => t.id === gen.template.request_type_id);
                      const company = companies.find(c => c.id === requestType?.company_id);
                      const generatedReq = isGenerated(gen.template.id, gen.date);
                      const assignedUsers = (gen.template.assigned_user_ids || []).map(userId => 
                        allUsers.find(u => u.id === userId)
                      ).filter(Boolean);
                      
                      return (
                        <Card
                          key={i}
                          onClick={() => {
                            if (generatedReq) {
                              navigate(createPageUrl("RequestDetails") + "?id=" + generatedReq.id);
                            } else {
                              navigate(createPageUrl("EditRecurringRequest") + "?id=" + gen.template.id);
                            }
                          }}
                          className={`cursor-pointer hover:shadow-md transition-shadow ${
                            generatedReq 
                              ? 'bg-green-50 border-green-300' 
                              : 'bg-blue-50 border-blue-200'
                          }`}
                        >
                          <CardContent className="p-2">
                            <div className="font-semibold text-[10px] mb-2 truncate flex items-center gap-1">
                              {generatedReq ? (
                                <CheckCircle2 className="w-3 h-3 text-green-600 shrink-0" />
                              ) : (
                                <Clock className="w-3 h-3 text-blue-600 shrink-0" />
                              )}
                              {gen.template.template_name}
                            </div>
                            <table className="w-full text-[9px]">
                              <tbody>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">الشركة</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">{company?.company_name || '-'}</td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نوع القالب</td>
                                  <td className="py-0.5 pr-1 truncate">
                                    <Badge variant="outline" className={`text-[7px] h-3 px-1 ${gen.template.template_type === 'fixed' ? 'bg-green-50 text-green-700' : 'bg-orange-50 text-orange-700'}`}>
                                      {gen.template.template_type === 'fixed' ? 'ثابت' : 'متغير'}
                                    </Badge>
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">حالة القالب</td>
                                  <td className="py-0.5 pr-1 truncate">
                                    <Badge className={`text-[7px] h-3 px-1 ${gen.template.status === 'active' ? 'bg-green-100 text-green-800' : gen.template.status === 'inactive' ? 'bg-gray-100 text-gray-800' : 'bg-blue-100 text-blue-800'}`}>
                                      {gen.template.status === 'active' ? 'نشط' : gen.template.status === 'inactive' ? 'متوقف' : 'مكتمل'}
                                    </Badge>
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نمط التكرار</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">{recurrenceLabels[gen.template.recurrence_pattern?.type] || '-'}</td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">نوع الطلب</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">{requestType?.type_name_ar || '-'}</td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المبلغ</td>
                                  <td className="py-0.5 pr-1 text-blue-700 font-semibold truncate">
                                    {gen.template.amount ? `${gen.template.amount.toLocaleString()} ${gen.template.currency}` : '-'}
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المولدة</td>
                                  <td className="py-0.5 pr-1 text-gray-900 truncate">
                                    <Badge variant="outline" className="font-mono text-[7px] h-3 px-1">
                                      {gen.template.total_generated_count || 0}
                                    </Badge>
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">تاريخ البداية</td>
                                  <td className="py-0.5 pr-1 text-gray-700 text-[7px] truncate">
                                    {gen.template.start_date ? formatDateTime(gen.template.start_date) : '-'}
                                  </td>
                                </tr>
                                <tr className="border-b border-gray-100">
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">وقت التوليد</td>
                                  <td className="py-0.5 pr-1 text-gray-700 text-[7px] truncate">
                                    {formatDateTime(gen.date.toISOString())}
                                  </td>
                                </tr>
                                <tr>
                                  <td className="py-0.5 pl-1 text-gray-500 whitespace-nowrap border-l">المسؤولون</td>
                                  <td className="py-0.5 pr-1">
                                    <div className="flex gap-0.5">
                                      {assignedUsers.slice(0, 3).map(user => (
                                        <div key={user.id} className="w-4 h-4 rounded-full bg-indigo-500 flex items-center justify-center overflow-hidden">
                                          {user.profile_image ? (
                                            <img src={user.profile_image} alt="" className="w-full h-full object-cover" />
                                          ) : (
                                            <span className="text-white font-bold text-[7px]">{getUserDisplayName(user).charAt(0)}</span>
                                          )}
                                        </div>
                                      ))}
                                      {assignedUsers.length > 3 && (
                                        <div className="w-4 h-4 rounded-full bg-gray-400 flex items-center justify-center text-[7px] text-white font-bold">
                                          +{assignedUsers.length - 3}
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // حساب الإحصائيات
  const stats = useMemo(() => {
    const total = filteredGenerations.length;
    const byType = {};
    filteredGenerations.forEach(gen => {
      const type = gen.template.recurrence_pattern.type;
      byType[type] = (byType[type] || 0) + 1;
    });
    return { total, byType };
  }, [filteredGenerations]);

  return (
    <div className="px-6 pb-6 pt-1 space-y-3" dir="rtl">
      {/* Header */}
      <div className="bg-white rounded-lg shadow border-none px-3 py-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-teal-600" />
            <h2 className="text-base font-bold">تقويم التوليدات الآلية</h2>
            <span className="text-xs text-gray-500">
              {stats.total} توليد مجدول في الفترة المعروضة
            </span>
          </div>
          <div className="flex gap-1">
            <Button
              variant={viewMode === "hour" ? "default" : "outline"}
              onClick={() => setViewMode("hour")}
              size="sm"
              className={viewMode === "hour" ? "bg-teal-600 hover:bg-teal-700 h-7 text-xs px-2" : "h-7 text-xs px-2"}
            >
              ساعة
            </Button>
            <Button
              variant={viewMode === "day" ? "default" : "outline"}
              onClick={() => setViewMode("day")}
              size="sm"
              className={viewMode === "day" ? "bg-teal-600 hover:bg-teal-700 h-7 text-xs px-2" : "h-7 text-xs px-2"}
            >
              يوم
            </Button>
            <Button
              variant={viewMode === "week" ? "default" : "outline"}
              onClick={() => setViewMode("week")}
              size="sm"
              className={viewMode === "week" ? "bg-teal-600 hover:bg-teal-700 h-7 text-xs px-2" : "h-7 text-xs px-2"}
            >
              أسبوع
            </Button>
            <Button
              variant={viewMode === "month" ? "default" : "outline"}
              onClick={() => setViewMode("month")}
              size="sm"
              className={viewMode === "month" ? "bg-teal-600 hover:bg-teal-700 h-7 text-xs px-2" : "h-7 text-xs px-2"}
            >
              شهر
            </Button>
            <Button
              variant={viewMode === "year" ? "default" : "outline"}
              onClick={() => setViewMode("year")}
              size="sm"
              className={viewMode === "year" ? "bg-teal-600 hover:bg-teal-700 h-7 text-xs px-2" : "h-7 text-xs px-2"}
            >
              سنة
            </Button>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between bg-white px-3 py-1.5 rounded-lg shadow">
        <Button
          variant="outline"
          onClick={() => navigateMonth(-1)}
          size="icon"
          className="h-7 w-7"
        >
          <ChevronRight className="w-4 h-4" />
        </Button>
        <div className="text-base font-bold text-gray-800">
          {getDateRangeText()}
        </div>
        <Button
          variant="outline"
          onClick={() => navigateMonth(1)}
          size="icon"
          className="h-7 w-7"
        >
          <ChevronLeft className="w-4 h-4" />
        </Button>
      </div>

      {/* Calendar View */}
      {viewMode === "month" && renderMonthView()}
      {viewMode === "week" && renderWeekView()}
      {viewMode === "year" && renderYearView()}
      {viewMode === "day" && renderDayView()}
      {viewMode === "hour" && renderHourView()}
    </div>
  );
}