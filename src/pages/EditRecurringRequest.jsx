import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useQueryClient } from "@tanstack/react-query";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowRight, Calendar, Save, Users } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import DynamicRequestForm from "@/components/newrequest/DynamicRequestForm";
import { Checkbox } from "@/components/ui/checkbox";
import UpcomingGenerationDates from "@/components/recurring/UpcomingGenerationDates";
import ServerCheckBanner from "@/components/recurring/ServerCheckBanner";

const daysOfWeek = [
  { value: 0, label: 'الأحد' },
  { value: 1, label: 'الإثنين' },
  { value: 2, label: 'الثلاثاء' },
  { value: 3, label: 'الأربعاء' },
  { value: 4, label: 'الخميس' },
  { value: 5, label: 'الجمعة' },
  { value: 6, label: 'السبت' }
];

export default function EditRecurringRequest() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const urlParams = new URLSearchParams(window.location.search);
  const recurringId = urlParams.get("id");

  const [templateName, setTemplateName] = useState("");
  const [templateType, setTemplateType] = useState("fixed");
  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("SAR");
  const [recurrenceType, setRecurrenceType] = useState("monthly");
  const [interval, setInterval] = useState(1);
  const [selectedDays, setSelectedDays] = useState([]);
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [detailsData, setDetailsData] = useState({});
  const [typeSearchTerm, setTypeSearchTerm] = useState("");
  const [assignedUserIds, setAssignedUserIds] = useState([]);
  const [creatorUserId, setCreatorUserId] = useState("");
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [skippedDates, setSkippedDates] = useState([]);
  const [overriddenDates, setOverriddenDates] = useState([]);

  const { data: recurring, isLoading } = useQuery({
    queryKey: ['automated-request', recurringId],
    queryFn: () => base44.entities.AutomatedRequest.filter({ id: recurringId }).then(r => r[0]),
    enabled: !!recurringId,
    staleTime: Infinity,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchInterval: false,
    placeholderData: (previousData) => previousData,
  });

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types-all'],
    queryFn: () => base44.entities.RequestType.filter({ is_active: true }),
    staleTime: 5 * 60 * 1000,
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-all'],
    queryFn: () => base44.entities.Company.filter({ is_active: true }),
    staleTime: 5 * 60 * 1000,
  });

  const { data: users = [] } = useQuery({
    queryKey: ['all-users-for-assignment'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getAllUsers');
      return response.data?.users || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  React.useEffect(() => {
    if (recurring) {
      setTemplateName(recurring.template_name || "");
      setTemplateType(recurring.template_type || "fixed");
      setSelectedTypeId(recurring.request_type_id || "");
      setAmount(recurring.amount?.toString() || "");
      setCurrency(recurring.currency || "SAR");
      setRecurrenceType(recurring.recurrence_pattern?.type || "monthly");
      setInterval(recurring.recurrence_pattern?.interval || 1);
      setSelectedDays(recurring.recurrence_pattern?.days_of_week || []);
      setDayOfMonth(recurring.recurrence_pattern?.day_of_month || 1);
      
      // عرض التواريخ بتوقيت السعودية في datetime-local
      if (recurring.start_date) {
        const d = new Date(recurring.start_date);
        const saudiDateStr = d.toLocaleString('en-CA', { 
          timeZone: 'Asia/Riyadh',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).replace(', ', 'T').replace(/\//g, '-');
        setStartDate(saudiDateStr);
      } else {
        setStartDate("");
      }
      
      if (recurring.end_date) {
        const d = new Date(recurring.end_date);
        const saudiDateStr = d.toLocaleString('en-CA', { 
          timeZone: 'Asia/Riyadh',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).replace(', ', 'T').replace(/\//g, '-');
        setEndDate(saudiDateStr);
      } else {
        setEndDate("");
      }
      
      setDetailsData({
        ...recurring.details || {},
        attachments: recurring.attachments || []
      });
      setAssignedUserIds(recurring.assigned_user_ids || []);
      setCreatorUserId(recurring.creator_user_id || "");
      setSkippedDates(recurring.skipped_dates || []);
      setOverriddenDates(recurring.overridden_dates || []);
    }
  }, [recurring]);

  const selectedType = requestTypes.find(t => t.id === selectedTypeId);
  const selectedCompany = companies.find(c => c.id === selectedType?.company_id);

  const calculateNextDate = (pattern, currentDate) => {
    const date = new Date(currentDate);
    
    switch (pattern.type) {
      case 'minutely':
        date.setMinutes(date.getMinutes() + (pattern.interval || 1));
        return date.toISOString();
      case 'hourly':
        date.setHours(date.getHours() + (pattern.interval || 1));
        return date.toISOString();
      case 'daily':
        date.setDate(date.getDate() + (pattern.interval || 1));
        break;
      case 'weekly':
        date.setDate(date.getDate() + (7 * (pattern.interval || 1)));
        break;
      case 'monthly':
        date.setMonth(date.getMonth() + (pattern.interval || 1));
        if (pattern.day_of_month === 0) {
          date.setMonth(date.getMonth() + 1);
          date.setDate(0);
        } else {
          const maxDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
          date.setDate(Math.min(pattern.day_of_month, maxDay));
        }
        break;
      case 'yearly':
        date.setFullYear(date.getFullYear() + (pattern.interval || 1));
        break;
    }
    
    return pattern.type === 'minutely' || pattern.type === 'hourly' 
      ? date.toISOString() 
      : date.toISOString().split('T')[0];
  };

  const calculateNextValidDate = (pattern, startDateISO, skippedDatesArray, endDateISO, overriddenDatesArray) => {
    const now = new Date();
    
    // جمع جميع التواريخ المحتملة (الأصلية + المعدلة)
    const allPossibleDates = [];
    let current = new Date(startDateISO);
    const endLimit = endDateISO ? new Date(endDateISO).getTime() : null;
    
    // توليد التواريخ الأصلية
    for (let i = 0; i < 500; i++) {
      const currentISO = current.toISOString();
      
      if (endLimit && current.getTime() > endLimit) break;
      
      // التحقق من أن التاريخ ليس متخطى
      const isSkipped = skippedDatesArray.some(skip => {
        const skipDate = typeof skip === 'string' ? skip : skip.date;
        return new Date(skipDate).toISOString().substring(0, 19) === currentISO.substring(0, 19);
      });
      
      if (!isSkipped) {
        // التحقق من وجود تعديل على هذا التاريخ
        const override = overriddenDatesArray.find(o => 
          new Date(o.original_date).toISOString().substring(0, 19) === currentISO.substring(0, 19)
        );
        
        const finalDate = override ? override.new_date : currentISO;
        allPossibleDates.push(new Date(finalDate));
      }
      
      current = new Date(calculateNextDate(pattern, currentISO));
    }
    
    // ترتيب التواريخ وإيجاد أول تاريخ مستقبلي
    allPossibleDates.sort((a, b) => a - b);
    
    for (const date of allPossibleDates) {
      if (date > now) {
        return date.toISOString();
      }
    }
    
    return null; // لا يوجد تاريخ صالح
  };

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!templateName.trim()) throw new Error("اسم الطلب الآلي مطلوب");
      if (!selectedTypeId) throw new Error("نوع الطلب مطلوب");
      if (templateType === 'fixed' && (!amount || amount <= 0)) throw new Error("المبلغ مطلوب للقالب الثابت");
      if (!startDate) throw new Error("تاريخ البدء مطلوب");
      if (assignedUserIds.length === 0) throw new Error("يجب اختيار مستخدم واحد على الأقل من المسؤولين عن تأكيد الطلبات المولدة");

      const recurrencePattern = {
        type: recurrenceType,
        interval: interval,
        days_of_week: recurrenceType === 'weekly' ? selectedDays : undefined,
        day_of_month: recurrenceType === 'monthly' ? dayOfMonth : undefined
      };

      // تحويل التواريخ من توقيت السعودية إلى UTC
      const startDateUTC = startDate ? new Date(startDate + '+03:00').toISOString() : startDate;
      const endDateUTC = endDate ? new Date(endDate + '+03:00').toISOString() : undefined;

      // حساب التاريخ التالي الصحيح للتوليد (أول تاريخ مستقبلي غير متخطى، مع مراعاة التواريخ المعدلة)
      const nextGenDate = calculateNextValidDate(
        recurrencePattern, 
        startDateUTC, 
        skippedDates, 
        endDateUTC,
        overriddenDates
      ) || startDateUTC;

      console.log('📅 Calculated next valid date:', nextGenDate);
      console.log('📋 Skipped dates count:', skippedDates.length);

      // إذا كان القالب مكتمل وتم إعادة جدولة تواريخ، نفعله تلقائياً
      let newStatus = recurring.status;
      if (recurring.status === 'completed' && overriddenDates.length > 0) {
        newStatus = 'active';
        console.log('✓ تفعيل تلقائي للقالب المكتمل بسبب إعادة الجدولة');
      }

      await base44.entities.AutomatedRequest.update(recurringId, {
        template_name: templateName,
        template_type: templateType,
        request_type_id: selectedTypeId,
        amount: templateType === 'fixed' && amount ? parseFloat(amount) : undefined,
        currency: currency,
        recurrence_pattern: recurrencePattern,
        start_date: startDateUTC,
        end_date: endDateUTC,
        next_generation_date: nextGenDate,
        status: newStatus,
        assigned_user_ids: assignedUserIds,
        skipped_dates: skippedDates,
        overridden_dates: overriddenDates,
        details: detailsData,
        supplier_name: detailsData.supplier_name,
        employee_name: detailsData.employee_name,
        purpose: detailsData.purpose,
        project: detailsData.project,
        branch: detailsData.branch,
        attachments: detailsData.attachments
      });
      
      // إبطال الاستعلامات لتحديث البيانات فوراً
      await queryClient.invalidateQueries({ queryKey: ['automated-requests'] });
    },
    onSuccess: () => {
      const wasReactivated = recurring.status === 'completed' && overriddenDates.length > 0;
      toast({ 
        title: "تم الحفظ ✓", 
        description: wasReactivated 
          ? "تم تحديث القالب وتفعيله تلقائياً لإعادة التوليد" 
          : "تم تحديث الطلب الآلي بنجاح" 
      });
      navigate(createPageUrl("RecurringRequests"));
    },
    onError: (error) => {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    }
  });

  if (isLoading) {
    return (
      <div className="p-6 md:p-8" dir="rtl">
        <Skeleton className="h-12 w-64 mb-6" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!recurring) {
    return (
      <div className="p-6 text-center" dir="rtl">
        <p className="text-gray-600">الطلب الآلي غير موجود</p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 min-h-screen bg-gray-50" dir="rtl">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" onClick={() => navigate(createPageUrl("RecurringRequests"))}>
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">تعديل الطلب الآلي</h1>
            <p className="text-gray-600 mt-1">{recurring.template_name}</p>
          </div>
        </div>

        <div className="space-y-6">
          {/* المعلومات الأساسية */}
          <Card className="shadow-lg border-none">
            <CardHeader className="border-b bg-gradient-to-r from-blue-50 to-white">
              <CardTitle>المعلومات الأساسية</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div>
                <Label>اسم الطلب الآلي *</Label>
                <Input
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="مثال: دفعة رواتب شهرية"
                  className="mt-2"
                />
              </div>

              <div>
                <Label>نوع القالب *</Label>
                <Select value={templateType} onValueChange={setTemplateType}>
                  <SelectTrigger className="mt-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">ثابت (مبلغ ومرفقات محددة)</SelectItem>
                    <SelectItem value="variable">متغير (يتطلب إدخال يدوي)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>نوع الطلب *</Label>
                <Select value={selectedTypeId} onValueChange={setSelectedTypeId}>
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="اختر نوع الطلب..." />
                  </SelectTrigger>
                  <SelectContent className="text-right">
                    <div className="p-2 border-b sticky top-0 bg-white z-10">
                      <Input
                        placeholder="ابحث..."
                        value={typeSearchTerm}
                        onChange={(e) => setTypeSearchTerm(e.target.value)}
                        className="h-8"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                    {requestTypes
                      .filter(type => {
                        const company = companies.find(c => c.id === type.company_id);
                        const searchLower = typeSearchTerm.toLowerCase();
                        return (
                          type.type_name_ar?.toLowerCase().includes(searchLower) ||
                          company?.company_name?.toLowerCase().includes(searchLower)
                        );
                      })
                      .map(type => {
                        const company = companies.find(c => c.id === type.company_id);
                        return (
                          <SelectItem key={type.id} value={type.id} className="text-right">
                            {type.type_name_ar} {company && `- ${company.company_name}`}
                          </SelectItem>
                        );
                      })}
                  </SelectContent>
                </Select>
              </div>

              {templateType === 'fixed' && (
                <div>
                  <Label>المبلغ الإجمالي (بالريال السعودي) *</Label>
                  <Input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="mt-2"
                    min="0"
                    step="0.01"
                  />
                </div>
              )}

              <div>
                <Label>المسؤولون عن تأكيد الطلبات المولدة *</Label>
                <div className="mt-2 border rounded-lg p-3 bg-white max-h-64 overflow-y-auto">
                  <Input
                    placeholder="ابحث عن مستخدم..."
                    value={userSearchTerm}
                    onChange={(e) => setUserSearchTerm(e.target.value)}
                    className="mb-3"
                  />
                  <div className="space-y-2">
                    {users
                      .filter(user => {
                        const searchLower = userSearchTerm.toLowerCase();
                        return (
                          user.display_name?.toLowerCase().includes(searchLower) ||
                          user.email?.toLowerCase().includes(searchLower) ||
                          user.employee_number?.toLowerCase().includes(searchLower)
                        );
                      })
                      .map(user => (
                        <div key={user.id} className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded">
                          <Checkbox
                            checked={assignedUserIds.includes(user.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setAssignedUserIds([...assignedUserIds, user.id]);
                              } else {
                                setAssignedUserIds(assignedUserIds.filter(id => id !== user.id));
                              }
                            }}
                          />
                          <div className="flex-1">
                            <p className="font-medium text-sm">{user.display_name || user.email}</p>
                            {user.employee_number && (
                              <p className="text-xs text-gray-500">رقم الموظف: {user.employee_number}</p>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
                <p className="text-xs text-gray-600 mt-2">
                  سيتم اختيار مستخدم عشوائي من القائمة عند توليد كل طلب، وسيكون هو المسؤول عن تأكيده وإرساله للاعتماد
                </p>
              </div>

            </CardContent>
          </Card>

          {/* إعدادات التكرار */}
          <Card className="shadow-lg border-none">
            <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-white">
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                إعدادات التكرار
              </CardTitle>
            </CardHeader>
            <ServerCheckBanner />
            <CardContent className="p-6 space-y-4">
              <div>
                <Label>نوع التكرار *</Label>
                <Select value={recurrenceType} onValueChange={setRecurrenceType}>
                  <SelectTrigger className="mt-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="minutely">دقيقة</SelectItem>
                    <SelectItem value="hourly">ساعة</SelectItem>
                    <SelectItem value="daily">يومي</SelectItem>
                    <SelectItem value="weekly">أسبوعي</SelectItem>
                    <SelectItem value="monthly">شهري</SelectItem>
                    <SelectItem value="yearly">سنوي</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>التكرار كل *</Label>
                <div className="flex items-center gap-2 mt-2">
                  <Input
                    type="number"
                    value={interval}
                    onChange={(e) => setInterval(parseInt(e.target.value) || 1)}
                    min="1"
                    className="w-24"
                  />
                  <span className="text-gray-600">
                    {recurrenceType === 'minutely' && 'دقيقة'}
                    {recurrenceType === 'hourly' && 'ساعة'}
                    {recurrenceType === 'daily' && 'يوم'}
                    {recurrenceType === 'weekly' && 'أسبوع'}
                    {recurrenceType === 'monthly' && 'شهر'}
                    {recurrenceType === 'yearly' && 'سنة'}
                  </span>
                </div>
              </div>

              {recurrenceType === 'weekly' && (
                <div>
                  <Label>أيام الأسبوع *</Label>
                  <div className="grid grid-cols-4 gap-2 mt-2">
                    {daysOfWeek.map(day => (
                      <Button
                        key={day.value}
                        type="button"
                        variant={selectedDays.includes(day.value) ? "default" : "outline"}
                        onClick={() => {
                          if (selectedDays.includes(day.value)) {
                            setSelectedDays(selectedDays.filter(d => d !== day.value));
                          } else {
                            setSelectedDays([...selectedDays, day.value]);
                          }
                        }}
                        className="btn-primary-hover"
                      >
                        {day.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {recurrenceType === 'monthly' && (
                <div>
                  <Label>يوم الشهر *</Label>
                  <Input
                    type="number"
                    value={dayOfMonth}
                    onChange={(e) => setDayOfMonth(parseInt(e.target.value) || 1)}
                    min="1"
                    max="31"
                    className="mt-2"
                  />
                </div>
              )}

              <div>
                <Label>تاريخ ووقت البدء *</Label>
                <div className="flex gap-2 mt-2">
                  <Input
                    type="datetime-local"
                    value={startDate}
                    onChange={(e) => {
                      const selectedDate = new Date(e.target.value);
                      const now = new Date();
                      if (selectedDate < now) {
                        toast({ 
                          title: "تنبيه", 
                          description: "لا يمكن اختيار تاريخ ووقت في الماضي", 
                          variant: "destructive" 
                        });
                        return;
                      }
                      setStartDate(e.target.value);
                    }}
                    className="w-64"
                    min={new Date().toISOString().slice(0, 16)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const now = new Date();
                      const year = now.getFullYear();
                      const month = String(now.getMonth() + 1).padStart(2, '0');
                      const day = String(now.getDate()).padStart(2, '0');
                      const hours = String(now.getHours()).padStart(2, '0');
                      const minutes = String(now.getMinutes()).padStart(2, '0');
                      setStartDate(`${year}-${month}-${day}T${hours}:${minutes}`);
                    }}
                    className="whitespace-nowrap"
                  >
                    الآن
                  </Button>
                  {recurrenceType === 'minutely' && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          const future = new Date();
                          future.setMinutes(future.getMinutes() + 1);
                          const year = future.getFullYear();
                          const month = String(future.getMonth() + 1).padStart(2, '0');
                          const day = String(future.getDate()).padStart(2, '0');
                          const hours = String(future.getHours()).padStart(2, '0');
                          const minutes = String(future.getMinutes()).padStart(2, '0');
                          setStartDate(`${year}-${month}-${day}T${hours}:${minutes}`);
                        }}
                        className="whitespace-nowrap"
                      >
                        بعد دقيقة
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          const future = new Date();
                          future.setMinutes(future.getMinutes() + 2);
                          const year = future.getFullYear();
                          const month = String(future.getMonth() + 1).padStart(2, '0');
                          const day = String(future.getDate()).padStart(2, '0');
                          const hours = String(future.getHours()).padStart(2, '0');
                          const minutes = String(future.getMinutes()).padStart(2, '0');
                          setStartDate(`${year}-${month}-${day}T${hours}:${minutes}`);
                        }}
                        className="whitespace-nowrap"
                      >
                        بعد دقيقتين
                      </Button>
                    </>
                  )}
                </div>
                <p className="text-xs text-gray-600 mt-1">
                  سيتم توليد الطلب الأول في هذا التاريخ والوقت بالضبط
                </p>
              </div>
              <div>
                <Label>تاريخ ووقت الانتهاء (اختياري)</Label>
                <Input
                  type="datetime-local"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-2"
                  min={startDate}
                />
              </div>
            </CardContent>
          </Card>

          {/* التواريخ القادمة للتوليد */}
          {startDate && recurrenceType && (
            <UpcomingGenerationDates
              recurrencePattern={{
                type: recurrenceType,
                interval: interval,
                days_of_week: recurrenceType === 'weekly' ? selectedDays : undefined,
                day_of_month: recurrenceType === 'monthly' ? dayOfMonth : undefined
              }}
              startDate={startDate}
              endDate={endDate}
              skippedDates={skippedDates}
              overriddenDates={overriddenDates}
              onSkippedDatesChange={setSkippedDates}
              onOverriddenDatesChange={setOverriddenDates}
              automatedRequestId={recurringId}
              manuallyGeneratedDates={recurring.manually_generated_dates || []}
              onGenerateNow={async (scheduledDate) => {
                // توليد طلب جديد مع التاريخ المخطط له
                const response = await base44.functions.invoke('generateRecurringRequest', { 
                  recurringId: recurringId,
                  scheduledDate: scheduledDate,
                  isManualGeneration: true
                });

                if (response.data?.success) {
                  queryClient.invalidateQueries({ queryKey: ['generated-requests', recurringId] });
                  queryClient.invalidateQueries({ queryKey: ['automated-request', recurringId] });
                  toast({ 
                    title: "تم التوليد ✓", 
                    description: `تم إنشاء الطلب رقم ${response.data.request_number}`,
                  });
                } else {
                  toast({ 
                    title: "خطأ", 
                    description: response.data?.error || "فشل التوليد", 
                    variant: "destructive" 
                  });
                }
              }}
            />
          )}

          {/* تفاصيل الطلب الإضافية */}
          {selectedType && (
            <DynamicRequestForm
              requestType={selectedType}
              formData={detailsData}
              onFormDataChange={setDetailsData}
              errors={{}}
              isRecurringTemplate={true}
              templateType={templateType}
              initialAttachments={recurring?.attachments || []}
            />
          )}

          {/* أزرار الإجراءات */}
          <div className="flex gap-3 justify-end">
            <Button
              variant="outline"
              onClick={() => navigate(createPageUrl("RecurringRequests"))}
            >
              إلغاء
            </Button>
            <Button
              onClick={() => updateMutation.mutate()}
              disabled={updateMutation.isPending}
              className="btn-primary text-white"
            >
              <Save className="w-5 h-5 ml-2" />
              {updateMutation.isPending ? 'جاري الحفظ...' : 'حفظ التعديلات'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}