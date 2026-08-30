import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Plus, MoreVertical, Edit, Trash2, Calendar, Play, Pause, Search, FileText, LayoutGrid, Table2, Clock, Check, X, User, AlertCircle, Download, Printer, CalendarDays, List, Filter, FileSpreadsheet } from "lucide-react";
import ReactDOM from "react-dom/client";
import { useToast } from "@/components/ui/use-toast";
import { formatDate, formatDateTime } from "@/components/utils/dateHelpers";
import { getUserDisplayName, getUserSMSName } from "@/components/utils/userHelpers";
import RecurringFilterSidebar from "@/components/recurring/RecurringFilterSidebar";
import RecurringCalendar from "@/components/recurring/RecurringCalendar";
import ServerCheckBanner from "@/components/recurring/ServerCheckBanner";
import ListWithCalendarView from "@/components/recurring/ListWithCalendarView";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

async function sendSMS(base44, provider, phoneNumber, message) {
  try {
    console.log('📱 Sending SMS to:', phoneNumber, 'Message:', message);
    
    const response = await fetch('https://api.oursms.com/api-a/msgs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        username: provider.username,
        token: provider.api_token,
        src: provider.sender_name,
        dests: phoneNumber,
        body: message,
        priority: '0',
        delay: '0',
        validity: '0',
        maxParts: '0',
        dlr: '0',
        prevDups: '0'
      }).toString()
    });

    const responseText = await response.text();
    console.log('📡 SMS Response:', responseText);
    return response.ok;
  } catch (error) {
    console.error('❌ SMS Error:', error);
    return false;
  }
}

function replaceVars(template, data) {
  let result = template;
  Object.keys(data).forEach(key => {
    result = result.replace(new RegExp(`{{${key}}}`, 'g'), data[key] || '');
  });
  return result;
}

async function notifyOnArrival(base44, requestType, level, requestData, currentUser) {
  try {
    const companies = await base44.entities.Company.list();
    const company = companies.find(c => c.id === requestType.company_id);
    if (!company || !company.is_sms_enabled || !requestType.sms_provider_id) return;
    const providers = await base44.entities.SMSProvider.list();
    const provider = providers.find(p => p.id === requestType.sms_provider_id);
    if (!provider || !provider.is_active || provider.test_mode) return;
    const { data: usersData } = await base44.functions.invoke('getAllUsers');
    const users = usersData?.users || [];
    const smsSettings = requestType.sms_notification_settings?.on_request_created;
    if (smsSettings?.notify_creator && currentUser?.phone_number) {
      const creatorMessage = replaceVars(smsSettings.template_creator_ar || 'تم استلام طلبك رقم {{request_number}} بنجاح وهو قيد المراجعة.', { creator_name: getUserSMSName(currentUser), ...requestData });
      await sendSMS(base44, provider, currentUser.phone_number, creatorMessage);
    }
    const shouldNotifyApprover = (smsSettings?.notify_first_approver !== false) || (level.notify_approver_on_arrival !== false);
    if (shouldNotifyApprover) {
      for (const userId of (level.approver_user_ids || [])) {
        const user = users.find(u => u.id === userId);
        if (!user?.phone_number) continue;
        const message = replaceVars(level.sms_template_to_approver || 'لديك طلب جديد رقم {{request_number}}', { approver_name: getUserSMSName(user), ...requestData });
        await sendSMS(base44, provider, user.phone_number, message);
      }
    }
  } catch (error) {
    console.error('Error in notify:', error);
  }
}

const statusColors = {
  active: "bg-green-100 text-green-800",
  inactive: "bg-gray-100 text-gray-800",
  completed: "bg-blue-100 text-blue-800",
  draft: "bg-gray-100 text-gray-800",
  automated_generated: "bg-purple-100 text-purple-800",
  pending: "bg-yellow-100 text-yellow-800",
  rejected: "bg-red-100 text-red-800",
  financially_executed: "bg-teal-100 text-teal-800",
  accounting_recorded: "bg-indigo-100 text-indigo-800",
  cancelled: "bg-gray-100 text-gray-800"
};

const statusLabels = {
  active: "نشط",
  inactive: "متوقف",
  completed: "مكتمل",
  draft: "مسودة",
  automated_generated: "تم التوليد",
  pending: "قيد الاعتماد",
  rejected: "مرفوض",
  financially_executed: "تم التنفيذ المالي",
  accounting_recorded: "تم التقييد المحاسبي",
  cancelled: "ملغي"
};

const recurrenceLabels = {
  minutely: "دقيقة",
  hourly: "ساعة",
  daily: "يومي",
  weekly: "أسبوعي",
  monthly: "شهري",
  yearly: "سنوي"
};

export default function RecurringRequests() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [user, setUser] = React.useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedRecurring, setSelectedRecurring] = useState(null);
  const [viewMode, setViewMode] = useState("table"); // "table", "kanban", "calendar", or "list"
  const [filterOpen, setFilterOpen] = useState(false);
  const [generateNowConfirmOpen, setGenerateNowConfirmOpen] = useState(false);
  const [generateNowTarget, setGenerateNowTarget] = useState(null);
  const [filters, setFilters] = useState({
    status: "active",
    type: "all",
    recurrencePattern: "all",
    templateType: "all",
    company: "all"
  });
  const [activeTab, setActiveTab] = useState("templates");
  const [generationCalcMode, setGenerationCalcMode] = useState("until_today"); // "until_today" | "until_end"
  const [generatedFilters, setGeneratedFilters] = useState({
    template: "all",
    status: "all",
    startDate: "",
    endDate: ""
  });
  const [missedFilters, setMissedFilters] = useState({
    template: "all",
    startDate: "",
    endDate: ""
  });
  const [colFilters, setColFilters] = useState({
    company: "all",
    templateType: "all",
    status: "all",
    recurrencePattern: "all",
    requestType: "all",
    assignedUser: "all",
  });



  React.useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const { data: recurringRequests = [], isLoading } = useQuery({
    queryKey: ['automated-requests'],
    queryFn: () => base44.entities.AutomatedRequest.list('-created_date'),
  });

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types-recurring'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-recurring'],
    queryFn: () => base44.entities.Company.list('created_date'),
  });

  const { data: smsProviders = [] } = useQuery({
    queryKey: ['sms-providers'],
    queryFn: () => base44.entities.SMSProvider.list(),
  });

  const { data: allUsers = [], isLoading: isLoadingUsers } = useQuery({
    queryKey: ['all-users-for-recurring'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getAllUsers');
      return response.data?.users || [];
    },
    enabled: !!user,
    refetchInterval: 5000, // تحديث كل 5 ثواني
  });

  const { data: permissionGroups = [], isLoading: isLoadingPermissions } = useQuery({
    queryKey: ['permission-groups-recurring'],
    queryFn: () => base44.entities.PermissionGroup.list(),
    enabled: !!user && user.role !== 'admin',
    refetchInterval: 5000, // تحديث كل 5 ثواني
  });

  // هل انتهى تحميل الصلاحيات؟
  const permissionsLoaded = React.useMemo(() => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    // للمستخدمين العاديين، ننتظر تحميل البيانات
    return !isLoadingUsers && !isLoadingPermissions;
  }, [user, isLoadingUsers, isLoadingPermissions]);

  // التحقق من صلاحية معينة
  const hasPermission = React.useCallback((permissionKey) => {
    if (!user) return false;
    
    // الأدمن دائماً له جميع الصلاحيات
    if (user.role === 'admin') return true;
    
    // انتظر تحميل البيانات
    if (allUsers.length === 0 && permissionGroups.length === 0) return false;
    
    // ابحث عن بيانات المستخدم
    const currentUserData = allUsers.find(u => u.id === user.id);
    if (!currentUserData) return false;
    
    const userGroupIds = currentUserData.permission_group_ids || [];
    if (userGroupIds.length === 0) return false;
    
    // تحقق من أي مجموعة صلاحيات يملكها المستخدم
    for (const groupId of userGroupIds) {
      const userGroup = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (userGroup?.permissions?.[permissionKey] === true) {
        return true;
      }
    }
    
    return false;
  }, [user, allUsers, permissionGroups]);

  const { data: generatedRequests = [] } = useQuery({
    queryKey: ['generated-requests'],
    queryFn: async () => {
      const allRequests = await base44.entities.Request.list('-created_date');
      return allRequests.filter(r => r.automated_request_id);
    },
  });

  // حساب الطلبات الفائتة - التواريخ المتخطاة من جميع القوالب
  const missedRequests = React.useMemo(() => {
    const missed = [];
    
    recurringRequests.forEach(template => {
      const skippedDates = template.skipped_dates || [];
      const requestType = requestTypes.find(rt => rt.id === template.request_type_id);
      const company = requestType ? companies.find(c => c.id === requestType.company_id) : null;
      
      skippedDates.forEach(skip => {
        const skipDate = typeof skip === 'string' ? skip : skip.date;
        missed.push({
          id: `${template.id}_${skipDate}`,
          template_id: template.id,
          template_name: template.template_name,
          request_type_id: template.request_type_id,
          request_type_name: requestType?.type_name_ar || 'نوع غير محدد',
          company_id: requestType?.company_id,
          company_name: company?.company_name || 'شركة غير محددة',
          missed_date: skipDate,
          reason: typeof skip === 'string' ? 'غير محدد' : (skip.reason || 'غير محدد'),
          skipped_by_name: typeof skip === 'string' ? 'غير محدد' : (skip.skipped_by_name || 'غير محدد'),
          skipped_at: typeof skip === 'string' ? null : skip.skipped_at,
          template_type: template.template_type,
          amount: template.amount,
          currency: template.currency
        });
      });
    });
    
    return missed.sort((a, b) => new Date(b.missed_date) - new Date(a.missed_date));
  }, [recurringRequests, requestTypes, companies]);



  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.AutomatedRequest.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automated-requests'] });
      toast({ title: "تم الحذف ✓", description: "تم حذف الطلب الآلي بنجاح" });
      setDeleteDialogOpen(false);
      setSelectedRecurring(null);
    },
    onError: (error) => {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    }
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, currentStatus }) => {
      const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
      
      if (newStatus === 'active') {
        // عند التفعيل، نحسب التاريخ التالي الصالح ونتخطى التواريخ الماضية
        const recurring = recurringRequests.find(r => r.id === id);
        if (recurring) {
          const now = new Date();
          const skippedDates = recurring.skipped_dates || [];
          const newSkippedDates = [];
          
          // البحث عن أول تاريخ مستقبلي
          let current = new Date(recurring.next_generation_date || recurring.start_date);
          const endLimit = recurring.end_date ? new Date(recurring.end_date).getTime() : null;
          let nextValidDate = null;
          
          for (let i = 0; i < 500; i++) {
            const currentISO = current.toISOString();
            
            if (current > now) {
              // وجدنا أول تاريخ مستقبلي
              const isAlreadySkipped = skippedDates.some(skip => {
                const skipDate = typeof skip === 'string' ? skip : skip.date;
                return new Date(skipDate).toISOString().substring(0, 19) === currentISO.substring(0, 19);
              });
              
              if (!isAlreadySkipped) {
                nextValidDate = currentISO;
                break;
              }
            } else {
              // تاريخ ماضي - نضيفه للتواريخ المتخطاة
              const isAlreadySkipped = skippedDates.some(skip => {
                const skipDate = typeof skip === 'string' ? skip : skip.date;
                return new Date(skipDate).toISOString().substring(0, 19) === currentISO.substring(0, 19);
              });
              
              if (!isAlreadySkipped) {
                newSkippedDates.push({
                  date: currentISO,
                  reason: 'القالب كان متوقف',
                  skipped_by: 'system',
                  skipped_by_name: 'النظام (تفعيل تلقائي)',
                  skipped_at: new Date().toISOString()
                });
              }
            }
            
            if (endLimit && current.getTime() > endLimit) break;
            current = new Date(calculateNextDate(recurring.recurrence_pattern, currentISO));
          }
          
          // تحديث القالب مع التواريخ الجديدة
          await base44.entities.AutomatedRequest.update(id, { 
            status: newStatus,
            next_generation_date: nextValidDate || (recurring.next_generation_date || recurring.start_date),
            skipped_dates: [...skippedDates, ...newSkippedDates]
          });
          
          if (newSkippedDates.length > 0) {
            toast({ 
              title: "تم التفعيل ✓", 
              description: `تم تحديث التاريخ التالي - تم تخطي ${newSkippedDates.length} تاريخ فات موعده`,
              duration: 5000
            });
          }
          return;
        }
      }
      
      await base44.entities.AutomatedRequest.update(id, { status: newStatus });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automated-requests'] });
      queryClient.invalidateQueries({ queryKey: ['automated-request'] });
    }
  });

  const generateNowMutation = useMutation({
    mutationFn: async (recurring) => {
      console.log('🚀 Calling backend function generateRecurringRequest...');
      const response = await base44.functions.invoke('generateRecurringRequest', {
        recurringId: recurring.id,
        isManualGeneration: true
      });
      
      console.log('✅ Backend response:', response.data);
      
      if (!response.data.success) {
        throw new Error(response.data.error || 'فشل في توليد الطلب');
      }
      
      return response.data;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['automated-requests'] });
      queryClient.invalidateQueries({ queryKey: ['generated-requests'] });
      
      toast({ 
        title: "تم التوليد ✓", 
        description: `تم إنشاء الطلب رقم ${result.request_number} وإرسال الإشعارات`,
        action: (
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => navigate(createPageUrl("RequestDetails") + "?id=" + result.request_id)}
          >
            عرض الطلب
          </Button>
        )
      });
    },
    onError: (error) => {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    }
  });

  const calculateNextDate = (pattern, currentDate) => {
    const date = new Date(currentDate);

    switch (pattern.type) {
      case 'minutely':
        date.setMinutes(date.getMinutes() + (pattern.interval || 1));
        // للنمط الدقائقي نرجع التاريخ الكامل مع الوقت
        return date.toISOString();
      case 'hourly':
        date.setHours(date.getHours() + (pattern.interval || 1));
        // للنمط الساعي نرجع التاريخ الكامل مع الوقت
        return date.toISOString();
      case 'daily':
        date.setDate(date.getDate() + (pattern.interval || 1));
        break;
      case 'weekly':
        date.setDate(date.getDate() + (7 * (pattern.interval || 1)));
        break;
      case 'monthly':
        date.setMonth(date.getMonth() + (pattern.interval || 1));
        // إذا كان اليوم 0 = آخر يوم في الشهر
        if (pattern.day_of_month === 0) {
          date.setMonth(date.getMonth() + 1);
          date.setDate(0); // آخر يوم من الشهر السابق
        } else {
          // إذا كان اليوم المحدد أكبر من عدد أيام الشهر، استخدم آخر يوم
          const maxDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
          date.setDate(Math.min(pattern.day_of_month, maxDay));
        }
        break;
      case 'yearly':
        date.setFullYear(date.getFullYear() + (pattern.interval || 1));
        break;
    }

    // للأنماط غير الساعية نرجع التاريخ فقط
    return date.toISOString().split('T')[0];
  };

  const getRecurrenceText = (pattern) => {
    const type = recurrenceLabels[pattern.type] || pattern.type;
    const interval = pattern.interval > 1 ? `كل ${pattern.interval} ` : '';
    return `${interval}${type}`;
  };

  // حساب عدد التواريخ المتوقعة بين تاريخين
  const calcExpectedCount = (recurring, untilDate) => {
    if (!recurring.start_date || !recurring.recurrence_pattern?.type) return null;
    const start = new Date(recurring.start_date);
    const until = new Date(untilDate);
    // إذا لم يبدأ القالب بعد، لا يوجد توليد متوقع
    if (start > until) return 0;

    let count = 0;
    let current = new Date(start);
    const pattern = recurring.recurrence_pattern;
    const MAX_ITER = 5000;

    for (let i = 0; i < MAX_ITER; i++) {
      // نعد الموعد فقط إذا مر بالفعل (أقل من أو يساوي وقت الحساب)
      if (current > until) break;
      count++;  // هذا موعد كان يجب أن يُولَّد
      // حساب التاريخ التالي
      const next = new Date(current);
      switch (pattern.type) {
        case 'minutely': next.setMinutes(next.getMinutes() + (pattern.interval || 1)); break;
        case 'hourly':   next.setHours(next.getHours() + (pattern.interval || 1)); break;
        case 'daily':    next.setDate(next.getDate() + (pattern.interval || 1)); break;
        case 'weekly':   next.setDate(next.getDate() + 7 * (pattern.interval || 1)); break;
        case 'monthly':  next.setMonth(next.getMonth() + (pattern.interval || 1)); break;
        case 'yearly':   next.setFullYear(next.getFullYear() + (pattern.interval || 1)); break;
        default: return count;
      }
      current = next;
    }
    return count;
  };

  // استمع لأحداث من الهيدر
  React.useEffect(() => {
    const handleViewModeChange = (e) => setViewMode(e.detail);
    const handleFilterOpen = () => setFilterOpen(true);

    window.addEventListener('changeRecurringView', handleViewModeChange);
    window.addEventListener('openRecurringFilter', handleFilterOpen);

    return () => {
      window.removeEventListener('changeRecurringView', handleViewModeChange);
      window.removeEventListener('openRecurringFilter', handleFilterOpen);
    };
  }, []);

  // تحديد التبويب النشط بناءً على الصلاحيات
  React.useEffect(() => {
    if (!permissionsLoaded) return;
    
    // إذا كان التبويب الحالي لا يملك صلاحية له، انتقل للتبويب الأول المتاح
    if (activeTab === "templates" && !hasPermission('recurring_requests_tab_templates')) {
      if (hasPermission('recurring_requests_tab_generated')) {
        setActiveTab("generated");
      }
    } else if (activeTab === "generated" && !hasPermission('recurring_requests_tab_generated')) {
      if (hasPermission('recurring_requests_tab_templates')) {
        setActiveTab("templates");
      }
    } else if (activeTab === "missed" && !hasPermission('recurring_requests_tab_generated')) {
      if (hasPermission('recurring_requests_tab_templates')) {
        setActiveTab("templates");
      } else if (hasPermission('recurring_requests_tab_generated')) {
        setActiveTab("generated");
      }
    }
  }, [permissionsLoaded, activeTab, hasPermission]);

  const filteredRecurring = recurringRequests.filter(rec => {
    const matchesSearch = 
      rec.template_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rec.request_number?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = filters.status === "all" || rec.status === filters.status;
    const matchesType = filters.type === "all" || rec.request_type_id === filters.type;
    const matchesRecurrencePattern = filters.recurrencePattern === "all" || rec.recurrence_pattern?.type === filters.recurrencePattern;
    const matchesTemplateType = filters.templateType === "all" || rec.template_type === filters.templateType;
    
    const requestType = requestTypes.find(t => t.id === rec.request_type_id);
    const matchesCompany = filters.company === "all" || requestType?.company_id === filters.company;

    // فلاتر أعمدة الجدول
    const colMatchesCompany = colFilters.company === "all" || requestType?.company_id === colFilters.company;
    const colMatchesTemplateType = colFilters.templateType === "all" || rec.template_type === colFilters.templateType;
    const colMatchesStatus = colFilters.status === "all" || rec.status === colFilters.status;
    const colMatchesRecurrence = colFilters.recurrencePattern === "all" || rec.recurrence_pattern?.type === colFilters.recurrencePattern;
    const colMatchesRequestType = colFilters.requestType === "all" || rec.request_type_id === colFilters.requestType;
    const colMatchesUser = colFilters.assignedUser === "all" || (rec.assigned_user_ids || []).includes(colFilters.assignedUser);
    
    return matchesSearch && matchesStatus && matchesType && matchesRecurrencePattern && matchesTemplateType && matchesCompany
      && colMatchesCompany && colMatchesTemplateType && colMatchesStatus && colMatchesRecurrence && colMatchesRequestType && colMatchesUser;
  });

  const filteredGenerated = generatedRequests.filter(req => {
    const matchesTemplate = generatedFilters.template === "all" || req.automated_request_id === generatedFilters.template;
    const matchesStatus = generatedFilters.status === "all" || req.status === generatedFilters.status;
    
    let matchesDateRange = true;
    if (generatedFilters.startDate) {
      matchesDateRange = matchesDateRange && new Date(req.created_date) >= new Date(generatedFilters.startDate);
    }
    if (generatedFilters.endDate) {
      matchesDateRange = matchesDateRange && new Date(req.created_date) <= new Date(generatedFilters.endDate + 'T23:59:59');
    }
    
    return matchesTemplate && matchesStatus && matchesDateRange;
  });

  const filteredMissed = missedRequests.filter(missed => {
    const matchesTemplate = missedFilters.template === "all" || missed.template_id === missedFilters.template;
    
    let matchesDateRange = true;
    if (missedFilters.startDate) {
      matchesDateRange = matchesDateRange && new Date(missed.missed_date) >= new Date(missedFilters.startDate);
    }
    if (missedFilters.endDate) {
      matchesDateRange = matchesDateRange && new Date(missed.missed_date) <= new Date(missedFilters.endDate + 'T23:59:59');
    }
    
    return matchesTemplate && matchesDateRange;
  });

  // دوال التصدير والطباعة
  const handleExportCSV = () => {
    // جمع البيانات
    const data = filteredRecurring.map(recurring => {
      const requestType = requestTypes.find(rt => rt.id === recurring.request_type_id);
      const company = companies.find(c => c.id === requestType?.company_id);
      const assignedUsers = (recurring.assigned_user_ids || []).map(userId => 
        allUsers.find(u => u.id === userId)
      ).filter(Boolean);
      
      return {
        'اسم القالب': recurring.template_name,
        'اسم الشركة': company?.company_name || '-',
        'نوع القالب': recurring.template_type === 'fixed' ? 'ثابت' : 'متغير',
        'حالة القالب': statusLabels[recurring.status],
        'نمط التكرار': getRecurrenceText(recurring.recurrence_pattern),
        'نوع الطلب': requestType?.type_name_ar || '-',
        'المبلغ': recurring.template_type === 'fixed' && recurring.amount ? `${recurring.amount} ${recurring.currency}` : '-',
        'عدد المولدة': generatedRequests.filter(r => r.automated_request_id === recurring.id).length,
        'تاريخ البداية': recurring.start_date || '-',
        'التوليد القادم': recurring.next_generation_date || '-',
        'المسؤولون': assignedUsers.map(u => getUserDisplayName(u)).join(', ')
      };
    });
    
    // تحويل إلى CSV
    const headers = Object.keys(data[0] || {});
    const csvContent = [
      headers.join(','),
      ...data.map(row => headers.map(h => `"${row[h] || ''}"`).join(','))
    ].join('\n');
    
    // تنزيل الملف
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `الطلبات_الآلية_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
    
    toast({ title: "تم التصدير ✓", description: "تم تصدير البيانات بنجاح" });
  };

  const handlePrintPDF = (mode) => {
    if (mode === 'all') {
      // طباعة جميع القوالب في جدول واحد
      const printWindow = window.open('', '_blank');
      
      // بناء صفوف الجدول
      const tableRows = filteredRecurring.map(recurring => {
        const requestType = requestTypes.find(rt => rt.id === recurring.request_type_id);
        const company = companies.find(c => c.id === requestType?.company_id);
        const assignedUsers = (recurring.assigned_user_ids || []).map(userId => 
          allUsers.find(u => u.id === userId)
        ).filter(Boolean);
        
        return `
          <tr>
            <td>${recurring.template_name}</td>
            <td>${company?.company_name || '-'}</td>
            <td><span class="badge ${recurring.template_type === 'fixed' ? 'badge-green' : 'badge-orange'}">${recurring.template_type === 'fixed' ? 'ثابت' : 'متغير'}</span></td>
            <td>${statusLabels[recurring.status]}</td>
            <td>${getRecurrenceText(recurring.recurrence_pattern)}</td>
            <td>${requestType?.type_name_ar || '-'}</td>
            <td>${recurring.template_type === 'fixed' && recurring.amount ? `${recurring.amount.toLocaleString()} ${recurring.currency}` : '-'}</td>
            <td>${generatedRequests.filter(r => r.automated_request_id === recurring.id).length}</td>
            <td style="font-size: 10px;">${recurring.start_date ? formatDateTime(recurring.start_date) : '-'}</td>
            <td style="font-size: 10px;">${recurring.next_generation_date ? formatDateTime(recurring.next_generation_date) : '-'}</td>
            <td>${assignedUsers.map(u => getUserDisplayName(u)).join('، ')}</td>
          </tr>
        `;
      }).join('');
      
      printWindow.document.write(`
        <!DOCTYPE html>
        <html dir="rtl">
        <head>
          <title>قوالب الطلبات الآلية</title>
          <style>
            * { font-family: 'Arial', sans-serif; margin: 0; padding: 0; }
            body { padding: 30px; }
            h1 { color: #1e3a8a; border-bottom: 3px solid #14b8a6; padding-bottom: 10px; margin-bottom: 20px; text-align: center; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 11px; }
            th, td { border: 1px solid #ddd; padding: 10px; text-align: center; }
            th { background-color: #14b8a6; color: white; font-weight: bold; }
            tr:nth-child(even) { background-color: #f9fafb; }
            .badge { padding: 4px 8px; border-radius: 4px; display: inline-block; font-size: 10px; font-weight: bold; }
            .badge-green { background-color: #d1fae5; color: #065f46; }
            .badge-orange { background-color: #fed7aa; color: #9a3412; }
            .footer { margin-top: 30px; text-align: center; color: #666; font-size: 11px; border-top: 2px solid #ddd; padding-top: 15px; }
            @media print { 
              body { padding: 15px; } 
              @page { size: landscape; margin: 15mm; }
            }
          </style>
        </head>
        <body>
          <h1>قوالب الطلبات الآلية</h1>
          <table>
            <thead>
              <tr>
                <th>اسم القالب</th>
                <th>اسم الشركة</th>
                <th>نوع القالب</th>
                <th>حالة القالب</th>
                <th>نمط التكرار</th>
                <th>نوع الطلب</th>
                <th>المبلغ</th>
                <th>المولدة</th>
                <th>تاريخ البداية</th>
                <th>التوليد القادم</th>
                <th>المسؤولون</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
          <div class="footer">
            طُبع في: ${new Date().toLocaleString('ar-SA')} | إجمالي القوالب: ${filteredRecurring.length}
          </div>
        </body>
        </html>
      `);
      
      printWindow.document.close();
      setTimeout(() => {
        printWindow.print();
        toast({ title: "جاري الطباعة...", description: "سيتم فتح نافذة الطباعة" });
      }, 500);
    } else {
      // طباعة كل قالب على حدة
      for (let i = 0; i < filteredRecurring.length; i++) {
        const recurring = filteredRecurring[i];
        
        // إنشاء نافذة جديدة لكل قالب
        const printWindow = window.open('', '_blank');
        const requestType = requestTypes.find(rt => rt.id === recurring.request_type_id);
        const company = companies.find(c => c.id === requestType?.company_id);
        const assignedUsers = (recurring.assigned_user_ids || []).map(userId => 
          allUsers.find(u => u.id === userId)
        ).filter(Boolean);
        
        printWindow.document.write(`
          <!DOCTYPE html>
          <html dir="rtl">
          <head>
            <title>${recurring.template_name}</title>
            <style>
              * { font-family: 'Arial', sans-serif; }
              body { padding: 40px; max-width: 800px; margin: 0 auto; }
              h1 { color: #1e3a8a; border-bottom: 3px solid #14b8a6; padding-bottom: 10px; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; }
              th, td { border: 1px solid #ddd; padding: 12px; text-align: right; }
              th { background-color: #14b8a6; color: white; }
              .badge { padding: 4px 8px; border-radius: 4px; display: inline-block; font-size: 12px; }
              .badge-green { background-color: #d1fae5; color: #065f46; }
              .badge-orange { background-color: #fed7aa; color: #9a3412; }
              @media print { body { padding: 20px; } }
            </style>
          </head>
          <body>
            <h1>قالب الطلب الآلي: ${recurring.template_name}</h1>
            <table>
              <tr><th>البند</th><th>القيمة</th></tr>
              <tr><td>اسم الشركة</td><td>${company?.company_name || '-'}</td></tr>
              <tr><td>نوع القالب</td><td><span class="badge ${recurring.template_type === 'fixed' ? 'badge-green' : 'badge-orange'}">${recurring.template_type === 'fixed' ? 'ثابت' : 'متغير'}</span></td></tr>
              <tr><td>حالة القالب</td><td>${statusLabels[recurring.status]}</td></tr>
              <tr><td>نمط التكرار</td><td>${getRecurrenceText(recurring.recurrence_pattern)}</td></tr>
              <tr><td>نوع الطلب</td><td>${requestType?.type_name_ar || '-'}</td></tr>
              <tr><td>المبلغ</td><td>${recurring.template_type === 'fixed' && recurring.amount ? `${recurring.amount.toLocaleString()} ${recurring.currency}` : '-'}</td></tr>
              <tr><td>عدد الطلبات المولدة</td><td>${generatedRequests.filter(r => r.automated_request_id === recurring.id).length}</td></tr>
              <tr><td>تاريخ البداية</td><td>${recurring.start_date || '-'}</td></tr>
              <tr><td>التوليد القادم</td><td>${recurring.next_generation_date || '-'}</td></tr>
              <tr><td>المسؤولون</td><td>${assignedUsers.map(u => getUserDisplayName(u)).join('، ')}</td></tr>
            </table>
            <p style="margin-top: 30px; text-align: center; color: #666; font-size: 12px;">
              طُبع في: ${new Date().toLocaleString('ar-SA')}
            </p>
          </body>
          </html>
        `);
        
        printWindow.document.close();
        
        // انتظار تحميل المحتوى ثم الطباعة
        setTimeout(() => {
          printWindow.print();
          if (i === filteredRecurring.length - 1) {
            toast({ title: "تمت الطباعة ✓", description: `تم طباعة ${filteredRecurring.length} قالب` });
          }
        }, 500 * (i + 1));
      }
    }
  };

  React.useEffect(() => {
    const handleExport = () => handleExportCSV();
    const handlePrint = (e) => handlePrintPDF(e.detail);
    const handleSearch = (e) => setSearchTerm(e.detail);

    window.addEventListener('exportRecurringCSV', handleExport);
    window.addEventListener('printRecurringPDF', handlePrint);
    window.addEventListener('recurringSearchChanged', handleSearch);

    return () => {
      window.removeEventListener('exportRecurringCSV', handleExport);
      window.removeEventListener('printRecurringPDF', handlePrint);
      window.removeEventListener('recurringSearchChanged', handleSearch);
    };
  }, [filteredRecurring, requestTypes, companies, allUsers, generatedRequests]);

  // بث حالة الصلاحيات للـ Layout
  React.useEffect(() => {
    if (!permissionsLoaded) return;

    // بث الصلاحيات للـ Layout
    window.dispatchEvent(new CustomEvent('recurringPermissionsLoaded', { 
      detail: {
        canCreate: hasPermission('recurring_requests_create'),
        canExport: hasPermission('recurring_requests_export'),
        canFilter: hasPermission('recurring_requests_filter'),
        canViewTable: hasPermission('recurring_requests_view_table'),
        canViewKanban: hasPermission('recurring_requests_view_kanban'),
        canViewCalendar: hasPermission('recurring_requests_view_calendar'),
        canViewList: hasPermission('recurring_requests_view_list'),
      }
    }));
  }, [permissionsLoaded, user, allUsers, permissionGroups, hasPermission]);

  // فحص صلاحية العرض
  const canViewRecurringRequests = React.useMemo(() => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    return hasPermission('recurring_requests_view');
  }, [user, hasPermission]);

  // عرض شاشة التحميل حتى يتم تحميل البيانات الأساسية والصلاحيات
  if (isLoading || !permissionsLoaded) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center" dir="rtl">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  // عرض رسالة عدم الصلاحية
  if (!canViewRecurringRequests) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6" dir="rtl">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">لا يمكن الوصول</h2>
          <p className="text-gray-600">
            ليس لديك صلاحية عرض الطلبات الآلية. يرجى التواصل مع المسؤول للحصول على الصلاحيات اللازمة.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <ServerCheckBanner />
      {/* التبويبات - فقط إذا كان لديه صلاحية واحدة على الأقل */}
      {(hasPermission('recurring_requests_tab_templates') || hasPermission('recurring_requests_tab_generated')) && (
      <div className="bg-white border-b px-6 pt-4">
        <div className="flex items-center justify-between">
          <div className="flex gap-4 flex-1">
            {hasPermission('recurring_requests_tab_templates') && (
              <button
                onClick={() => setActiveTab("templates")}
                className={`pb-3 px-4 font-medium transition-colors border-b-2 ${
                  activeTab === "templates"
                    ? "border-teal-600 text-teal-600"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                القوالب ({recurringRequests.length})
              </button>
            )}
            {hasPermission('recurring_requests_tab_generated') && (
              <button
                onClick={() => setActiveTab("generated")}
                className={`pb-3 px-4 font-medium transition-colors border-b-2 ${
                  activeTab === "generated"
                    ? "border-teal-600 text-teal-600"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                الطلبات المولدة ({generatedRequests.length})
              </button>
            )}
            {hasPermission('recurring_requests_tab_generated') && (
              <button
                onClick={() => setActiveTab("missed")}
                className={`pb-3 px-4 font-medium transition-colors border-b-2 ${
                  activeTab === "missed"
                    ? "border-teal-600 text-teal-600"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                الطلبات الفائتة ({missedRequests.length})
              </button>
            )}
          </div>
          
          {activeTab === "templates" && (
            <div className="flex border rounded-lg overflow-hidden mb-3">
              <button
                onClick={() => setFilters({...filters, status: 'all'})}
                className={`px-4 py-2 text-sm font-medium transition-colors border-l ${
                  filters.status === 'all'
                    ? 'bg-gray-700 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                الكل ({recurringRequests.length})
              </button>
              <button
                onClick={() => setFilters({...filters, status: 'active'})}
                className={`px-4 py-2 text-sm font-medium transition-colors border-l ${
                  filters.status === 'active'
                    ? 'bg-green-500 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                نشط ({recurringRequests.filter(r => r.status === 'active').length})
              </button>
              <button
                onClick={() => setFilters({...filters, status: 'inactive'})}
                className={`px-4 py-2 text-sm font-medium transition-colors border-l ${
                  filters.status === 'inactive'
                    ? 'bg-amber-500 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                متوقف ({recurringRequests.filter(r => r.status === 'inactive').length})
              </button>
              <button
                onClick={() => setFilters({...filters, status: 'completed'})}
                className={`px-4 py-2 text-sm font-medium transition-colors ${
                  filters.status === 'completed'
                    ? 'bg-blue-500 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                مكتمل ({recurringRequests.filter(r => r.status === 'completed').length})
              </button>
            </div>
          )}
          
          {activeTab === "missed" && user?.role === 'admin' && (
            <Button
              onClick={async () => {
                try {
                  toast({ title: "جاري الحساب...", description: "جاري حساب الطلبات الفائتة السابقة" });
                  const response = await base44.functions.invoke('calculateMissedDates');
                  if (response.data.success) {
                    queryClient.invalidateQueries({ queryKey: ['automated-requests'] });
                    toast({ 
                      title: "تم الحساب ✓", 
                      description: response.data.message,
                      duration: 5000 
                    });
                  }
                } catch (error) {
                  toast({ 
                    title: "خطأ", 
                    description: error.message, 
                    variant: "destructive" 
                  });
                }
              }}
              variant="outline"
              className="mb-3 border-blue-300 text-blue-700 hover:bg-blue-50"
            >
              <Clock className="w-4 h-4 ml-2" />
              حساب الطلبات الفائتة السابقة
            </Button>
          )}
        </div>
      </div>
      )}

      <div>
        {activeTab === "templates" ? (
          <>
        {filteredRecurring.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <Calendar className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-lg font-medium mb-2">لا توجد طلبات آلية</p>
            <p className="text-sm">ابدأ بإنشاء قالب طلب آلي جديد</p>
          </div>
        ) : viewMode === "calendar" ? (
          <RecurringCalendar 
            recurringRequests={filteredRecurring} 
            requestTypes={requestTypes}
          />
        ) : viewMode === "list" ? (
          <div className="p-6">
            <ListWithCalendarView
              recurringRequests={filteredRecurring}
              requestTypes={requestTypes}
              allUsers={allUsers}
              companies={companies}
              toggleStatusMutation={toggleStatusMutation}
              generateNowMutation={generateNowMutation}
              setSelectedRecurring={setSelectedRecurring}
              setDeleteDialogOpen={setDeleteDialogOpen}
            />
          </div>
        ) : viewMode === "kanban" ? (
              <div className="pt-6 px-6">
                <div className="grid grid-cols-6 gap-4">
                  {['minutely', 'hourly', 'daily', 'weekly', 'monthly', 'yearly'].map(recurrenceType => {
                    const columnRequests = filteredRecurring.filter(
                      req => req.recurrence_pattern?.type === recurrenceType
                    );
                    
                    const columnLabels = {
                      minutely: 'دقائقي',
                      hourly: 'ساعي',
                      daily: 'يومي',
                      weekly: 'أسبوعي',
                      monthly: 'شهري',
                      yearly: 'سنوي'
                    };

                    const columnColors = {
                      minutely: { bg: 'bg-pink-50', border: 'border-pink-300', header: 'bg-pink-100', text: 'text-pink-800' },
                      hourly: { bg: 'bg-purple-50', border: 'border-purple-300', header: 'bg-purple-100', text: 'text-purple-800' },
                      daily: { bg: 'bg-blue-50', border: 'border-blue-300', header: 'bg-blue-100', text: 'text-blue-800' },
                      weekly: { bg: 'bg-green-50', border: 'border-green-300', header: 'bg-green-100', text: 'text-green-800' },
                      monthly: { bg: 'bg-orange-50', border: 'border-orange-300', header: 'bg-orange-100', text: 'text-orange-800' },
                      yearly: { bg: 'bg-red-50', border: 'border-red-300', header: 'bg-red-100', text: 'text-red-800' }
                    };

                    return (
                      <div key={recurrenceType} className="flex flex-col">
                        <div className={`${columnColors[recurrenceType].header} ${columnColors[recurrenceType].border} border-2 rounded-t-lg p-3 sticky top-0 z-10`}>
                          <h3 className={`font-bold text-center ${columnColors[recurrenceType].text}`}>
                            {columnLabels[recurrenceType]}
                          </h3>
                          <p className="text-xs text-center text-gray-600 mt-1">
                            {columnRequests.length} طلب
                          </p>
                        </div>
                        
                        <div className={`${columnColors[recurrenceType].bg} ${columnColors[recurrenceType].border} border-x-2 border-b-2 rounded-b-lg p-3 space-y-3 flex-1`}>
                          {columnRequests.map(item => {
                            const requestType = requestTypes.find(t => t.id === item.request_type_id);
                            const company = companies.find(c => c.id === requestType?.company_id);
                            const assignedUsers = (item.assigned_user_ids || []).map(userId => 
                              allUsers.find(u => u.id === userId)
                            ).filter(Boolean);
                            
                            return (
                              <Card key={item.id} className="shadow hover:shadow-lg transition-shadow border bg-white">
                                <CardContent className="p-4 space-y-3">
                                  <div className="flex items-start justify-between gap-2">
                                   <div className="flex-1 min-w-0">
                                     {hasPermission('recurring_requests_edit') ? (
                                       <Link 
                                         to={createPageUrl("EditRecurringRequest") + "?id=" + item.id}
                                       >
                                         <h4 className="font-bold text-blue-600 hover:text-blue-800 text-sm mb-2 line-clamp-2 hover:underline cursor-pointer">
                                           {item.template_name}
                                         </h4>
                                       </Link>
                                     ) : (
                                       <h4 className="font-bold text-gray-900 text-sm mb-2 line-clamp-2">
                                         {item.template_name}
                                       </h4>
                                     )}
                                   </div>
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                                          <MoreVertical className="w-4 h-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end">
                                       {hasPermission('recurring_requests_edit') && (
                                         <DropdownMenuItem onClick={() => navigate(createPageUrl("EditRecurringRequest") + "?id=" + item.id)}>
                                           <Edit className="w-4 h-4 ml-2" />
                                           تعديل
                                         </DropdownMenuItem>
                                       )}
                                       {hasPermission('recurring_requests_pause') && (
                                         <DropdownMenuItem 
                                           onClick={() => toggleStatusMutation.mutate({ id: item.id, currentStatus: item.status })}
                                           disabled={item.status === 'completed'}
                                         >
                                           {item.status === 'active' ? (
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
                                       )}
                                       {hasPermission('recurring_requests_duplicate') && (
                                         <DropdownMenuItem onClick={() => navigate(createPageUrl("NewRecurringRequest") + "?duplicateFrom=" + item.id)}>
                                           <FileText className="w-4 h-4 ml-2 text-blue-600" />
                                           تكرار
                                         </DropdownMenuItem>
                                       )}
                                       {hasPermission('recurring_requests_generate') && (
                                         <DropdownMenuItem 
                                           onClick={() => {
                                             setGenerateNowTarget(item);
                                             setGenerateNowConfirmOpen(true);
                                           }}
                                           disabled={item.status === 'inactive'}
                                         >
                                           <FileText className="w-4 h-4 ml-2 text-green-600" />
                                           توليد الآن
                                         </DropdownMenuItem>
                                       )}
                                       {hasPermission('recurring_requests_delete') && (
                                         <DropdownMenuItem
                                           className="text-red-600"
                                           onClick={() => {
                                             setSelectedRecurring(item);
                                             setDeleteDialogOpen(true);
                                           }}
                                         >
                                           <Trash2 className="w-4 h-4 ml-2" />
                                           حذف
                                         </DropdownMenuItem>
                                       )}
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </div>

                                  <div className="pt-2 border-t">
                                    <table className="w-full text-[10px]">
                                      <tbody>
                                        <tr className="border-b border-gray-100">
                                          <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">اسم الشركة</td>
                                          <td className="py-1 pr-2 text-gray-900 truncate">
                                            {company?.company_name || '-'}
                                          </td>
                                        </tr>
                                        <tr className="border-b border-gray-100">
                                          <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">نوع القالب</td>
                                          <td className="py-1 pr-2 truncate">
                                            <Badge variant="outline" className={item.template_type === 'fixed' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-orange-50 text-orange-700 border-orange-200'}>
                                              {item.template_type === 'fixed' ? 'ثابت' : 'متغير'}
                                            </Badge>
                                          </td>
                                        </tr>
                                        <tr className="border-b border-gray-100">
                                          <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">حالة القالب</td>
                                          <td className="py-1 pr-2 truncate">
                                            <Badge className={statusColors[item.status]}>
                                              {statusLabels[item.status]}
                                            </Badge>
                                          </td>
                                        </tr>
                                        <tr className="border-b border-gray-100">
                                          <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">نمط التكرار</td>
                                          <td className="py-1 pr-2 text-gray-900 truncate">
                                            {recurrenceLabels[item.recurrence_pattern?.type]}
                                          </td>
                                        </tr>
                                        <tr className="border-b border-gray-100">
                                          <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">نوع الطلب</td>
                                          <td className="py-1 pr-2 text-gray-900 truncate">
                                            {requestType?.type_name_ar || 'غير محدد'}
                                          </td>
                                        </tr>
                                        <tr className="border-b border-gray-100">
                                          <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">المبلغ</td>
                                          <td className="py-1 pr-2 text-blue-700 font-semibold truncate">
                                            {item.template_type === 'fixed' && item.amount ? `${item.amount?.toLocaleString()} ${item.currency}` : '-'}
                                          </td>
                                        </tr>
                                        <tr className="border-b border-gray-100">
                                          <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">المولدة</td>
                                          <td className="py-1 pr-2 text-gray-900 truncate">
                                            <Badge variant="outline" className="font-mono text-xs">
                                              {generatedRequests.filter(r => r.automated_request_id === item.id).length}
                                            </Badge>
                                          </td>
                                        </tr>
                                        <tr className="border-b border-gray-100">
                                          <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">تاريخ ووقت البداية</td>
                                          <td className="py-1 pr-2 text-gray-900 text-[9px] truncate">
                                            {item.start_date ? formatDateTime(item.start_date) : '-'}
                                          </td>
                                        </tr>
                                        <tr className="border-b border-gray-100">
                                          <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">التوليد القادم</td>
                                          <td className="py-1 pr-2 text-[9px] truncate">
                                            {item.status === 'completed' ? (
                                              <span className="text-blue-700 font-semibold">اكتمل - انتهت المدة</span>
                                            ) : item.status === 'inactive' ? (
                                              <span className="text-gray-600 font-semibold">⏸️ موقوف مؤقتاً</span>
                                            ) : item.next_generation_date ? (() => {
                                              // التحقق من وجود تعديل للتاريخ التالي
                                              const overridden = (item.overridden_dates || []).find(o => 
                                                new Date(o.original_date).toISOString().substring(0, 19) === 
                                                new Date(item.next_generation_date).toISOString().substring(0, 19)
                                              );
                                              
                                              const displayDate = overridden ? overridden.new_date : item.next_generation_date;
                                              return <span className="text-gray-900">{formatDateTime(displayDate)}</span>;
                                            })() : (
                                              '-'
                                            )}
                                          </td>
                                        </tr>
                                        <tr>
                                          <td className="py-1 pl-2 text-gray-500 whitespace-nowrap border-l border-gray-100">المسؤولون</td>
                                          <td className="py-1 pr-2">
                                            <TooltipProvider>
                                              <div className="flex flex-wrap gap-1">
                                                {assignedUsers.slice(0, 4).map(user => (
                                                  <Tooltip key={user.id}>
                                                    <TooltipTrigger>
                                                      <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center overflow-hidden">
                                                        {user.profile_image ? (
                                                          <img 
                                                            src={user.profile_image} 
                                                            alt={getUserDisplayName(user)}
                                                            className="w-full h-full object-cover"
                                                          />
                                                        ) : (
                                                          <span className="text-white font-bold text-[9px]">
                                                            {getUserDisplayName(user).charAt(0)}
                                                          </span>
                                                        )}
                                                      </div>
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                      <p>{getUserDisplayName(user)}</p>
                                                    </TooltipContent>
                                                  </Tooltip>
                                                ))}
                                                {assignedUsers.length > 4 && (
                                                  <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-[9px] font-bold text-gray-600">
                                                    +{assignedUsers.length - 4}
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
                          })}
                          
                          {columnRequests.length === 0 && (
                            <div className="text-center py-8 text-gray-400 text-xs border-2 border-dashed rounded-lg bg-white">
                              لا توجد طلبات
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto bg-white rounded-lg shadow-lg p-6">
                <Table>
                  <TableHeader>
                   <TableRow className="bg-gray-50 align-top">
                     <TableHead className="text-center font-bold border-l">اسم القالب</TableHead>
                     <TableHead className="text-center font-bold border-l min-w-[130px]">
                       <div className="flex flex-col items-center gap-1 py-1">
                         <span>اسم الشركة</span>
                         <select value={colFilters.company} onChange={e => setColFilters(f => ({...f, company: e.target.value}))} className="w-full text-[10px] font-normal border border-gray-300 rounded px-1 py-0.5 bg-white text-gray-700 focus:outline-none cursor-pointer">
                           <option value="all">الكل</option>
                           {companies.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
                         </select>
                       </div>
                     </TableHead>
                     <TableHead className="text-center font-bold border-l min-w-[110px]">
                       <div className="flex flex-col items-center gap-1 py-1">
                         <span>نوع القالب</span>
                         <select value={colFilters.templateType} onChange={e => setColFilters(f => ({...f, templateType: e.target.value}))} className="w-full text-[10px] font-normal border border-gray-300 rounded px-1 py-0.5 bg-white text-gray-700 focus:outline-none cursor-pointer">
                           <option value="all">الكل</option>
                           <option value="fixed">ثابت</option>
                           <option value="variable">متغير</option>
                         </select>
                       </div>
                     </TableHead>
                     <TableHead className="text-center font-bold border-l min-w-[110px]">
                       <div className="flex flex-col items-center gap-1 py-1">
                         <span>حالة القالب</span>
                         <select value={colFilters.status} onChange={e => setColFilters(f => ({...f, status: e.target.value}))} className="w-full text-[10px] font-normal border border-gray-300 rounded px-1 py-0.5 bg-white text-gray-700 focus:outline-none cursor-pointer">
                           <option value="all">الكل</option>
                           <option value="active">نشط</option>
                           <option value="inactive">متوقف</option>
                           <option value="completed">مكتمل</option>
                         </select>
                       </div>
                     </TableHead>
                     <TableHead className="text-center font-bold border-l min-w-[110px]">
                       <div className="flex flex-col items-center gap-1 py-1">
                         <span>نمط التكرار</span>
                         <select value={colFilters.recurrencePattern} onChange={e => setColFilters(f => ({...f, recurrencePattern: e.target.value}))} className="w-full text-[10px] font-normal border border-gray-300 rounded px-1 py-0.5 bg-white text-gray-700 focus:outline-none cursor-pointer">
                           <option value="all">الكل</option>
                           <option value="minutely">دقائقي</option>
                           <option value="hourly">ساعي</option>
                           <option value="daily">يومي</option>
                           <option value="weekly">أسبوعي</option>
                           <option value="monthly">شهري</option>
                           <option value="yearly">سنوي</option>
                         </select>
                       </div>
                     </TableHead>
                     <TableHead className="text-center font-bold border-l min-w-[130px]">
                       <div className="flex flex-col items-center gap-1 py-1">
                         <span>نوع الطلب</span>
                         <select value={colFilters.requestType} onChange={e => setColFilters(f => ({...f, requestType: e.target.value}))} className="w-full text-[10px] font-normal border border-gray-300 rounded px-1 py-0.5 bg-white text-gray-700 focus:outline-none cursor-pointer">
                           <option value="all">الكل</option>
                           {requestTypes.map(rt => <option key={rt.id} value={rt.id}>{rt.type_name_ar}</option>)}
                         </select>
                       </div>
                     </TableHead>
                     <TableHead className="text-center font-bold border-l">المبلغ</TableHead>
                     <TableHead className="text-center font-bold border-l min-w-[160px]">
                       <div className="flex flex-col items-center gap-1 py-1">
                         <span>التوليد</span>
                         <div className="flex border rounded overflow-hidden text-[10px] font-normal">
                           <button onClick={() => setGenerationCalcMode("until_today")} className={`px-2 py-0.5 transition-colors ${generationCalcMode === "until_today" ? "bg-teal-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>حتى اليوم</button>
                           <button onClick={() => setGenerationCalcMode("until_end")} className={`px-2 py-0.5 transition-colors border-r ${generationCalcMode === "until_end" ? "bg-teal-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>حتى النهاية</button>
                         </div>
                       </div>
                     </TableHead>
                     <TableHead className="text-center font-bold border-l">تاريخ ووقت البداية</TableHead>
                     <TableHead className="text-center font-bold border-l">التوليد القادم</TableHead>
                     <TableHead className="text-center font-bold border-l">تاريخ ووقت النهاية</TableHead>
                     <TableHead className="text-center font-bold border-l min-w-[130px]">
                       <div className="flex flex-col items-center gap-1 py-1">
                         <span>المسؤولون</span>
                         <select value={colFilters.assignedUser} onChange={e => setColFilters(f => ({...f, assignedUser: e.target.value}))} className="w-full text-[10px] font-normal border border-gray-300 rounded px-1 py-0.5 bg-white text-gray-700 focus:outline-none cursor-pointer">
                           <option value="all">الكل</option>
                           {allUsers.map(u => <option key={u.id} value={u.id}>{u.display_name || u.full_name || u.email}</option>)}
                         </select>
                       </div>
                     </TableHead>
                     <TableHead className="text-center font-bold sticky left-0 bg-gray-50">الإجراءات</TableHead>
                   </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRecurring.map((recurring) => {
                      const requestType = requestTypes.find(rt => rt.id === recurring.request_type_id);
                      const company = companies.find(c => c.id === requestType?.company_id);
                      const assignedUsers = (recurring.assigned_user_ids || []).map(userId => 
                        allUsers.find(u => u.id === userId)
                      ).filter(Boolean);
                      
                      return (
                        <TableRow key={recurring.id} className="hover:bg-gray-50">
                          <TableCell className="text-center border-l font-medium">
                            {hasPermission('recurring_requests_edit') ? (
                              <Link 
                                to={createPageUrl("EditRecurringRequest") + "?id=" + recurring.id}
                                className="text-blue-600 hover:text-blue-800 hover:underline"
                              >
                                {recurring.template_name}
                              </Link>
                            ) : (
                              <span className="text-gray-900">{recurring.template_name}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {company?.company_name || '-'}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {recurring.template_type === 'fixed' ? (
                              <Badge className="bg-green-100 text-green-800">ثابت</Badge>
                            ) : (
                              <Badge className="bg-orange-100 text-orange-800">متغير</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <Badge className={statusColors[recurring.status]}>
                              {statusLabels[recurring.status]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {getRecurrenceText(recurring.recurrence_pattern)}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {requestType?.type_name_ar || '-'}
                          </TableCell>
                          <TableCell className="text-center border-l font-semibold text-blue-700">
                            {recurring.template_type === 'fixed' && recurring.amount ? 
                              `${recurring.amount?.toLocaleString('ar-SA')} ${recurring.currency}` : 
                              '-'}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {(() => {
                              const actual = generatedRequests.filter(r => r.automated_request_id === recurring.id).length;
                              const untilDate = generationCalcMode === "until_end" && recurring.end_date
                                ? recurring.end_date
                                : new Date().toISOString();
                              const expected = calcExpectedCount(recurring, untilDate);

                              if (expected === null) {
                                return <Badge variant="outline" className="font-mono">{actual}</Badge>;
                              }

                              if (generationCalcMode === "until_end" && !recurring.end_date) {
                                return (
                                  <div className="flex flex-col items-center gap-0.5">
                                    <Badge variant="outline" className="font-mono">{actual}</Badge>
                                    <span className="text-[10px] text-gray-400">لا يوجد تاريخ نهاية</span>
                                  </div>
                                );
                              }

                              // إذا كان التوليد الفعلي أكثر من المتوقع (توليد يدوي خارج الجدول)
                              const pct = expected > 0 ? Math.round((actual / expected) * 100) : (actual > 0 ? 100 : 0);
                              const color = actual > expected ? "bg-blue-500" : pct >= 80 ? "bg-green-500" : pct >= 50 ? "bg-amber-400" : "bg-red-500";
                              const textColor = actual > expected ? "text-blue-700" : pct >= 80 ? "text-green-700" : pct >= 50 ? "text-amber-700" : "text-red-700";

                              return (
                                <div className="flex flex-col items-center gap-1 min-w-[120px]">
                                  <span className={`text-sm font-bold ${textColor}`}>{actual} من {expected}</span>
                                  <div className="w-full bg-gray-200 rounded-full h-1.5">
                                    <div className={`${color} h-1.5 rounded-full`} style={{ width: `${actual > expected ? 100 : Math.min(pct, 100)}%` }} />
                                  </div>
                                  <span className={`text-[10px] font-medium ${textColor}`}>
                                    {actual > expected ? `${actual} يدوي (خارج الجدول)` : `${pct}%`}
                                  </span>
                                </div>
                              );
                            })()}
                          </TableCell>
                          <TableCell className="text-center border-l text-[9px]">
                            {recurring.start_date ? formatDateTime(recurring.start_date) : '-'}
                          </TableCell>
                          <TableCell className="text-center border-l text-[9px]">
                            {recurring.status === 'completed' ? (
                              <span className="text-blue-700 font-semibold">اكتمل - انتهت المدة</span>
                            ) : recurring.status === 'inactive' ? (
                              <span className="text-gray-600 font-semibold">⏸️ موقوف مؤقتاً</span>
                            ) : recurring.next_generation_date ? (() => {
                              // التحقق من وجود تعديل للتاريخ التالي
                              const overridden = (recurring.overridden_dates || []).find(o => 
                                new Date(o.original_date).toISOString().substring(0, 19) === 
                                new Date(recurring.next_generation_date).toISOString().substring(0, 19)
                              );
                              
                              const displayDate = overridden ? overridden.new_date : recurring.next_generation_date;
                              return formatDateTime(displayDate);
                            })() : (
                              '-'
                            )}
                          </TableCell>
                          <TableCell className="text-center border-l text-[9px]">
                            {recurring.end_date ? formatDateTime(recurring.end_date) : <span className="text-gray-400">-</span>}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <TooltipProvider>
                              <div className="flex flex-wrap gap-1 justify-center">
                                {assignedUsers.slice(0, 3).map(user => (
                                  <Tooltip key={user.id}>
                                    <TooltipTrigger>
                                      <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center overflow-hidden">
                                        {user.profile_image ? (
                                          <img src={user.profile_image} alt={getUserDisplayName(user)} className="w-full h-full object-cover" />
                                        ) : (
                                          <span className="text-white font-bold text-xs">{getUserDisplayName(user).charAt(0)}</span>
                                        )}
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent><p>{getUserDisplayName(user)}</p></TooltipContent>
                                  </Tooltip>
                                ))}
                                {assignedUsers.length > 3 && (
                                  <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-600">
                                    +{assignedUsers.length - 3}
                                  </div>
                                )}
                              </div>
                            </TooltipProvider>
                          </TableCell>
                          <TableCell className="text-center sticky left-0 bg-white">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {hasPermission('recurring_requests_edit') && (
                                  <DropdownMenuItem
                                    onClick={() => navigate(createPageUrl("EditRecurringRequest") + "?id=" + recurring.id)}
                                    className="gap-2"
                                  >
                                    <Edit className="w-4 h-4" />
                                    تعديل
                                  </DropdownMenuItem>
                                )}
                                {hasPermission('recurring_requests_pause') && (
                                  <DropdownMenuItem
                                    onClick={() => toggleStatusMutation.mutate({ 
                                      id: recurring.id, 
                                      currentStatus: recurring.status 
                                    })}
                                    className="gap-2"
                                    disabled={recurring.status === 'completed'}
                                  >
                                    {recurring.status === 'active' ? (
                                      <>
                                        <Pause className="w-4 h-4" />
                                        إيقاف مؤقت
                                      </>
                                    ) : (
                                      <>
                                        <Play className="w-4 h-4" />
                                        تفعيل
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                )}
                                {hasPermission('recurring_requests_duplicate') && (
                                  <DropdownMenuItem
                                    onClick={() => navigate(createPageUrl("NewRecurringRequest") + "?duplicateFrom=" + recurring.id)}
                                    className="gap-2"
                                  >
                                    <FileText className="w-4 h-4 text-blue-600" />
                                    تكرار
                                  </DropdownMenuItem>
                                )}
                                {hasPermission('recurring_requests_generate') && (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setGenerateNowTarget(recurring);
                                      setGenerateNowConfirmOpen(true);
                                    }}
                                    className="gap-2"
                                    disabled={recurring.status === 'inactive'}
                                  >
                                    <FileText className="w-4 h-4 text-green-600" />
                                    توليد طلب الآن
                                  </DropdownMenuItem>
                                )}
                                {hasPermission('recurring_requests_delete') && (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setSelectedRecurring(recurring);
                                      setDeleteDialogOpen(true);
                                    }}
                                    className="gap-2 text-red-600"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                    حذف
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </>) : activeTab === "generated" ? (
          /* تبويب الطلبات المولدة */
          <div className="p-6">
            {/* فلاتر البحث */}
            <div className="bg-white p-4 rounded-lg shadow mb-4 flex gap-4 items-end">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">القالب</label>
                <Select
                  value={generatedFilters.template}
                  onValueChange={(value) => setGeneratedFilters({...generatedFilters, template: value})}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="جميع القوالب" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">جميع القوالب</SelectItem>
                    {recurringRequests.map(rec => (
                      <SelectItem key={rec.id} value={rec.id}>{rec.template_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">حالة الطلب</label>
                <Select
                  value={generatedFilters.status}
                  onValueChange={(value) => setGeneratedFilters({...generatedFilters, status: value})}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="جميع الحالات" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">جميع الحالات</SelectItem>
                    <SelectItem value="draft">مسودة</SelectItem>
                    <SelectItem value="automated_generated">تم التوليد</SelectItem>
                    <SelectItem value="pending">قيد الاعتماد</SelectItem>
                    <SelectItem value="rejected">مرفوض</SelectItem>
                    <SelectItem value="financially_executed">تم التنفيذ المالي</SelectItem>
                    <SelectItem value="accounting_recorded">تم التقييد المحاسبي</SelectItem>
                    <SelectItem value="completed">مكتمل</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">من تاريخ</label>
                <Input
                  type="date"
                  value={generatedFilters.startDate}
                  onChange={(e) => setGeneratedFilters({...generatedFilters, startDate: e.target.value})}
                />
              </div>

              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">إلى تاريخ</label>
                <Input
                  type="date"
                  value={generatedFilters.endDate}
                  onChange={(e) => setGeneratedFilters({...generatedFilters, endDate: e.target.value})}
                />
              </div>

              <Button
                variant="outline"
                onClick={() => setGeneratedFilters({template: "all", status: "all", startDate: "", endDate: ""})}
              >
                إعادة تعيين
              </Button>
            </div>

            {/* الجدول */}
            {filteredGenerated.length === 0 ? (
              <div className="p-12 text-center text-gray-500 bg-white rounded-lg shadow">
                <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-lg font-medium mb-2">لا توجد طلبات مولدة</p>
                <p className="text-sm">لم يتم توليد أي طلبات من القوالب الآلية بعد</p>
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50">
                      <TableHead className="text-center font-bold border-l">رقم الطلب</TableHead>
                      <TableHead className="text-center font-bold border-l">القالب</TableHead>
                      <TableHead className="text-center font-bold border-l">نوع الطلب</TableHead>
                      <TableHead className="text-center font-bold border-l">المبلغ</TableHead>
                      <TableHead className="text-center font-bold border-l">الحالة</TableHead>
                      <TableHead className="text-center font-bold border-l">تاريخ التوليد</TableHead>
                      <TableHead className="text-center font-bold sticky left-0 bg-gray-50">الإجراءات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredGenerated.map((request) => {
                      const template = recurringRequests.find(r => r.id === request.automated_request_id);
                      const requestType = requestTypes.find(rt => rt.id === request.request_type_id);
                      
                      return (
                        <TableRow key={request.id} className="hover:bg-gray-50">
                          <TableCell className="text-center border-l font-medium">
                            <div className="flex items-center justify-center gap-2">
                              <Link 
                                to={createPageUrl("RequestDetails") + "?id=" + request.id}
                                className="text-blue-600 hover:text-blue-800 hover:underline"
                              >
                                {request.request_number}
                              </Link>
                              <Badge className={statusColors[request.status]}>
                                {statusLabels[request.status]}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {template ? (
                              <Link 
                                to={createPageUrl("EditRecurringRequest") + "?id=" + template.id}
                                className="text-blue-600 hover:text-blue-800 hover:underline"
                              >
                                {template.template_name}
                              </Link>
                            ) : '-'}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <div>
                              <div>{requestType?.type_name_ar || '-'}</div>
                              {(() => {
                                const company = companies.find(c => c.id === requestType?.company_id);
                                return company ? (
                                  <div className="text-xs text-gray-500 mt-0.5">{company.company_name}</div>
                                ) : null;
                              })()}
                            </div>
                          </TableCell>
                          <TableCell className="text-center border-l font-semibold text-blue-700">
                            {request.amount ? `${request.amount?.toLocaleString('ar-SA')} ${request.currency}` : '-'}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <Badge className={statusColors[request.status]}>
                              {statusLabels[request.status]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {formatDateTime(request.created_date)}
                          </TableCell>
                          <TableCell className="text-center sticky left-0 bg-white">
                            <Link to={createPageUrl("RequestDetails") + "?id=" + request.id}>
                              <Button variant="ghost" size="sm">
                                عرض التفاصيل
                              </Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        ) : (
          /* تبويب الطلبات الفائتة */
          <div className="p-6">
            {/* فلاتر البحث */}
            <div className="bg-white p-4 rounded-lg shadow mb-4 flex gap-4 items-end">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">القالب</label>
                <Select
                  value={missedFilters.template}
                  onValueChange={(value) => setMissedFilters({...missedFilters, template: value})}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="جميع القوالب" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">جميع القوالب</SelectItem>
                    {recurringRequests.map(rec => (
                      <SelectItem key={rec.id} value={rec.id}>{rec.template_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">من تاريخ</label>
                <Input
                  type="date"
                  value={missedFilters.startDate}
                  onChange={(e) => setMissedFilters({...missedFilters, startDate: e.target.value})}
                />
              </div>

              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">إلى تاريخ</label>
                <Input
                  type="date"
                  value={missedFilters.endDate}
                  onChange={(e) => setMissedFilters({...missedFilters, endDate: e.target.value})}
                />
              </div>

              <Button
                variant="outline"
                onClick={() => setMissedFilters({template: "all", startDate: "", endDate: ""})}
              >
                إعادة تعيين
              </Button>
            </div>

            {/* الجدول */}
            {filteredMissed.length === 0 ? (
              <div className="p-12 text-center text-gray-500 bg-white rounded-lg shadow">
                <Clock className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-lg font-medium mb-2">لا توجد طلبات فائتة</p>
                <p className="text-sm">جميع القوالب تعمل بشكل صحيح</p>
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50">
                      <TableHead className="text-center font-bold border-l">القالب</TableHead>
                      <TableHead className="text-center font-bold border-l">نوع الطلب</TableHead>
                      <TableHead className="text-center font-bold border-l">التاريخ الفائت</TableHead>
                      <TableHead className="text-center font-bold border-l">سبب التخطي</TableHead>
                      <TableHead className="text-center font-bold border-l">تم التخطي بواسطة</TableHead>
                      <TableHead className="text-center font-bold border-l">تاريخ التخطي</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredMissed.map((missed) => {
                      return (
                        <TableRow key={missed.id} className="hover:bg-gray-50">
                          <TableCell className="text-center border-l">
                            <div>
                              <Link 
                                to={createPageUrl("EditRecurringRequest") + "?id=" + missed.template_id}
                                className="text-blue-600 hover:text-blue-800 hover:underline font-medium"
                              >
                                {missed.template_name}
                              </Link>
                              <div className="text-xs text-gray-500 mt-0.5">{missed.company_name}</div>
                            </div>
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {missed.request_type_name}
                          </TableCell>
                          <TableCell className="text-center border-l text-red-700 font-medium">
                            {formatDateTime(missed.missed_date)}
                          </TableCell>
                          <TableCell className="text-center border-l text-gray-700">
                            {missed.reason}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {missed.skipped_by_name}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {missed.skipped_at ? formatDateTime(missed.skipped_at) : '-'}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sidebar: التصفية */}
      <RecurringFilterSidebar
        isOpen={filterOpen}
        onClose={() => setFilterOpen(false)}
        filters={filters}
        onFiltersChange={setFilters}
        requestTypes={requestTypes}
        companies={companies}
      />

      {/* Dialog: تأكيد الحذف */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent dir="rtl">
            <DialogHeader>
              <DialogTitle className="text-red-600">حذف الطلب الآلي</DialogTitle>
              <DialogDescription>
                هل أنت متأكد من حذف هذا الطلب الآلي؟ لن يتم حذف الطلبات التي تم توليدها مسبقاً.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                إلغاء
              </Button>
              <Button
                variant="destructive"
                onClick={() => deleteMutation.mutate(selectedRecurring.id)}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? 'جاري الحذف...' : 'تأكيد الحذف'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

      {/* Dialog تأكيد التوليد الفوري */}
      <Dialog open={generateNowConfirmOpen} onOpenChange={setGenerateNowConfirmOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-green-600" />
              تأكيد توليد طلب جديد
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <Alert className="border-blue-300 bg-blue-50">
              <AlertCircle className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800 text-sm">
                سيتم إنشاء طلب جديد فوراً من القالب التالي:
              </AlertDescription>
            </Alert>

            {generateNowTarget && (
              <div className="bg-gray-100 p-4 rounded-lg space-y-2">
                <p className="font-semibold text-gray-900">
                  {generateNowTarget.template_name}
                </p>
                <div className="text-sm text-gray-600 space-y-1">
                  <p>النوع: {requestTypes.find(t => t.id === generateNowTarget.request_type_id)?.type_name_ar}</p>
                  {generateNowTarget.template_type === 'fixed' && generateNowTarget.amount && (
                    <p>المبلغ: {generateNowTarget.amount.toLocaleString()} ريال</p>
                  )}
                </div>
              </div>
            )}

            <p className="text-sm text-gray-600">
              هل أنت متأكد من رغبتك في توليد طلب جديد الآن من هذا القالب؟
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setGenerateNowConfirmOpen(false);
                setGenerateNowTarget(null);
              }}
            >
              إلغاء
            </Button>
            <Button 
              onClick={() => {
                generateNowMutation.mutate(generateNowTarget);
                setGenerateNowConfirmOpen(false);
                setGenerateNowTarget(null);
              }}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <Calendar className="w-4 h-4 ml-2" />
              توليد الآن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}