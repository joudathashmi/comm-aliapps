import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, Plus, LayoutGrid, List, Table as TableIcon, Filter, FileSpreadsheet, FileText, Download, FileStack, BarChart3, AlertCircle, Settings, Trash2, CheckSquare, Square, X } from "lucide-react";
import ReactDOM from "react-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import KanbanView from "../components/requests/KanbanView";
import ListView from "../components/requests/ListView";
import TableView from "../components/requests/TableView";
import FilterSidebar from "../components/requests/FilterSidebar";
import RequestsCustomizeDialog from "../components/requests/RequestsCustomizeDialog";
import { useToast } from "@/components/ui/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";

const statusColors = {
  draft: "bg-gray-100 text-gray-800",
  automated_generated: "bg-purple-100 text-purple-800",
  returned_for_edit: "bg-orange-100 text-orange-800",
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-gray-100 text-gray-800",
  financially_executed: "bg-blue-100 text-blue-800",
  invoice_uploaded: "bg-indigo-100 text-indigo-800",
  accounting_recorded: "bg-purple-100 text-purple-800",
  completed: "bg-teal-100 text-teal-800"
};

const statusLabels = {
  draft: "مسودة",
  automated_generated: "طلب آلي يحتاج تأكيد",
  returned_for_edit: "معاد للتعديل",
  pending: "قيد الاعتماد",
  approved: "معتمد",
  rejected: "مرفوض",
  cancelled: "ملغي",
  financially_executed: "بإنتظار التنفيذ المالي",
  invoice_uploaded: "إرفاق الفاتورة",
  accounting_recorded: "بإنتظار التقييد المحاسبي",
  completed: "مكتمل"
};

export default function Requests() {
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [viewMode, setViewMode] = useState("kanban");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [customizeSettings, setCustomizeSettings] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [currentUser, setCurrentUser] = React.useState(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // قراءة URL parameter بشكل reactive مع تغييرات الـ URL
  const urlParams = new URLSearchParams(location.search);
  const assignedToMeParam = urlParams.get('assignedToMe') === 'true';

  // حقن زر التحديد في الهيدر
  React.useEffect(() => {
    if (currentUser?.role !== 'admin') return;

    const container = document.getElementById('requests-select-btn-container');
    if (!container) return;

    const root = ReactDOM.createRoot(container);
    root.render(
      <button
        onClick={() => setIsSelectMode(prev => !prev)}
        title={isSelectMode ? 'إلغاء وضع التحديد' : 'تحديد للحذف'}
        className={`w-10 h-10 flex items-center justify-center rounded-lg border-2 transition-all ${
          isSelectMode
            ? 'border-red-500 bg-red-50 text-red-600'
            : 'border-gray-300 bg-white text-gray-500 hover:border-red-400 hover:text-red-500'
        }`}
      >
        {isSelectMode
          ? <CheckSquare className="w-5 h-5" />
          : <Square className="w-5 h-5" />
        }
      </button>
    );

    return () => {
      try { root.unmount(); } catch {}
    };
  }, [currentUser, isSelectMode]);

  // Listen for header events
  React.useEffect(() => {
    const handleExportEvent = (e) => {
      if (typeof e.detail === 'string') {
        // Old format: detail is just 'excel' or 'pdf'
        if (e.detail === 'excel') {
          handleExport('excel');
        } else if (e.detail === 'pdf') {
          handleExport('pdf', 'summary');
        }
      } else {
        // New format: detail is an object with format and printMode
        const { format, printMode = 'summary' } = e.detail;
        handleExport(format, printMode);
      }
    };

    const handleOpenFilter = () => {
      setIsFilterOpen(true);
    };

    const handleChangeView = (e) => {
      setViewMode(e.detail);
    };
    
    const handleSearchChange = (e) => {
      setSearchTerm(e.detail);
    };

    window.addEventListener('exportRequests', handleExportEvent);
    window.addEventListener('openRequestsFilter', handleOpenFilter);
    window.addEventListener('changeRequestsView', handleChangeView);
    window.addEventListener('requestsSearchChanged', handleSearchChange);

    return () => {
      window.removeEventListener('exportRequests', handleExportEvent);
      window.removeEventListener('openRequestsFilter', handleOpenFilter);
      window.removeEventListener('changeRequestsView', handleChangeView);
      window.removeEventListener('requestsSearchChanged', handleSearchChange);
    };
  }, []);
  
  // قراءة فلتر حالة الموافقة من URL
  const approvalStatusParam = urlParams.get('approvalStatus');

  // Parse URL filters
  const creatorEmailParam = urlParams.get('creatorEmail');
  const approverEmailParam = urlParams.get('approverEmail');
  const statusParam = urlParams.get('status');

  const [advancedFilters, setAdvancedFilters] = useState({
    dateFrom: "",
    dateTo: "",
    creator: creatorEmailParam || "",
    approverAtLevel: "",
    approverUser: approverEmailParam || "",
    statuses: statusParam ? [statusParam] : [],
    amountOperator: "",
    amountValue: "",
    amountValueTo: "",
    requestType: "",
    company: "",
    hasAttachments: null,
    financiallyExecuted: null,
    accountingRecorded: null,
    overdueApprovals: false,
    assignedToMe: assignedToMeParam,
    approvalStatus: approvalStatusParam || null
  });

  // تحديث فلتر assignedToMe عند كل تغيير في الـ URL أو عند re-navigation لنفس الـ URL
  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    const newAssignedToMe = params.get('assignedToMe') === 'true';
    // دائماً حدّث الـ state من الـ URL (حتى لو نفس القيمة، يُعيد تطبيق الفلتر)
    setAdvancedFilters(prev => ({
      ...prev,
      assignedToMe: newAssignedToMe
    }));
  }, [location.search, location.key]);

  // Auto-open filter sidebar if URL has filters
  React.useEffect(() => {
    if (creatorEmailParam || approverEmailParam || statusParam) {
      setIsFilterOpen(true);
    }
  }, [creatorEmailParam, approverEmailParam, statusParam]);

  // تحميل إعدادات التخصيص عند تحميل الصفحة
  React.useEffect(() => {
    const loadCustomizeSettings = async () => {
      try {
        const user = await base44.auth.me();
        if (user?.requests_customize_settings) {
          setCustomizeSettings(user.requests_customize_settings);
        }
      } catch (error) {
        console.error("Error loading customize settings:", error);
      }
    };
    loadCustomizeSettings();
  }, []);

  // الاستماع لحدث فتح التخصيص من Layout
  React.useEffect(() => {
    const handleOpenCustomize = () => {
      setIsCustomizeOpen(true);
    };
    window.addEventListener('openCustomizeDialog', handleOpenCustomize);
    return () => {
      window.removeEventListener('openCustomizeDialog', handleOpenCustomize);
    };
  }, []);

  // حفظ إعدادات التخصيص
  const handleSaveCustomize = async (settings) => {
    try {
      await base44.auth.updateMe({ requests_customize_settings: settings });
      setCustomizeSettings(settings);
      toast({ title: "✓ تم حفظ الإعدادات" });
    } catch (error) {
      console.error("Error saving customize settings:", error);
      toast({ 
        title: "❌ خطأ في حفظ الإعدادات", 
        description: error.message,
        variant: "destructive" 
      });
    }
  };

  // التحقق من صلاحية الوصول لنظام الموافقات
  React.useEffect(() => {
    const checkAccess = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
        
        // الأدمن دائماً له صلاحية
        if (user.role === 'admin') {
          setHasAccess(true);
          setCheckingAccess(false);
          return;
        }
        
        // جلب بيانات المستخدمين ومجموعات الصلاحيات
        const [usersResponse, groups] = await Promise.all([
          base44.functions.invoke('getAllUsers'),
          base44.entities.PermissionGroup.list()
        ]);
        
        const allUsers = usersResponse.data?.users || [];
        
        // البحث عن بيانات المستخدم الحالي
        const currentUserData = allUsers.find(u => u.id === user.id);
        const userGroupIds = currentUserData?.permission_group_ids || [];
        
        if (userGroupIds.length === 0) {
          setHasAccess(false);
          setCheckingAccess(false);
          return;
        }
        
        // التحقق من صلاحية الوصول لنظام الموافقات
        let canAccessApprovals = false;
        for (const groupId of userGroupIds) {
          const group = groups.find(g => g.id === groupId && g.is_active);
          if (group) {
            const allowedSystems = group.allowed_systems || ['approvals'];
            if (allowedSystems.includes('approvals')) {
              canAccessApprovals = true;
              break;
            }
          }
        }
        
        setHasAccess(canAccessApprovals);
        setCheckingAccess(false);
      } catch (error) {
        console.error("Error checking access:", error);
        setCheckingAccess(false);
        setHasAccess(false);
      }
    };
    checkAccess();
  }, []);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['requests'],
    queryFn: async () => {
      const allRequests = await base44.entities.Request.list('-created_date');
      const automatedRequests = await base44.entities.AutomatedRequest.list();
      
      // ربط كل طلب بالطلب الآلي المرتبط به
      return allRequests.map(req => {
        if (req.automated_request_id) {
          const automatedReq = automatedRequests.find(ar => ar.id === req.automated_request_id);
          return {
            ...req,
            automated_request: automatedReq
          };
        }
        return req;
      });
    },
  });

  // Real-time subscription للطلبات - تحديث فوري عند أي تغيير
  React.useEffect(() => {
    let unsubscribeRequest = null;
    let unsubscribeApproval = null;
    let reconnectTimer = null;
    let isDestroyed = false;

    const setupSubscriptions = () => {
      if (isDestroyed) return;

      // إلغاء الاشتراكات السابقة
      if (unsubscribeRequest) { try { unsubscribeRequest(); } catch {} unsubscribeRequest = null; }
      if (unsubscribeApproval) { try { unsubscribeApproval(); } catch {} unsubscribeApproval = null; }

      // الاشتراك في تحديثات الطلبات
      unsubscribeRequest = base44.entities.Request.subscribe(async (event) => {
        if (event.type === 'create') {
          const getData = async () => {
            if (event.payload_too_large || !event.data) {
              try {
                const result = await base44.entities.Request.filter({ id: event.id });
                return result[0];
              } catch { return null; }
            }
            return event.data;
          };
          const newReq = await getData();
          if (newReq) {
            queryClient.setQueryData(['requests'], (old = []) => {
              if (old.some(r => r.id === event.id)) return old;
              return [newReq, ...old];
            });
          }
        } else if (event.type === 'update') {
          const getData = async () => {
            if (event.payload_too_large || !event.data) {
              try {
                const result = await base44.entities.Request.filter({ id: event.id });
                return result[0];
              } catch { return null; }
            }
            return event.data;
          };
          const updated = await getData();
          if (updated) {
            queryClient.setQueryData(['requests'], (old = []) =>
              old.map(r => r.id === event.id ? { ...r, ...updated } : r)
            );
          }
        } else if (event.type === 'delete') {
          queryClient.setQueryData(['requests'], (old = []) =>
            old.filter(r => r.id !== event.id)
          );
        }
      });

      // الاشتراك في تحديثات الموافقات (تحديث فوري عند الاعتماد/الرفض)
      unsubscribeApproval = base44.entities.Approval.subscribe(() => {
        queryClient.invalidateQueries({ queryKey: ['all-approvals'] });
      });
    };

    setupSubscriptions();

    const handleOnline = () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(setupSubscriptions, 1000);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (reconnectTimer) clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(setupSubscriptions, 500);
        // تحديث صامت عند العودة للصفحة
        queryClient.invalidateQueries({ queryKey: ['requests'] });
        queryClient.invalidateQueries({ queryKey: ['all-approvals'] });
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isDestroyed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (unsubscribeRequest) { try { unsubscribeRequest(); } catch {} }
      if (unsubscribeApproval) { try { unsubscribeApproval(); } catch {} }
    };
  }, [queryClient]);

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list(),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['all-users'],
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

  const { data: approvals = [] } = useQuery({
    queryKey: ['all-approvals'],
    queryFn: () => base44.entities.Approval.list(),
  });

  const { data: approvalSettings = [] } = useQuery({
    queryKey: ['all-approval-settings'],
    queryFn: () => base44.entities.ApprovalSettings.list(),
  });

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ['permission-groups'],
    queryFn: () => base44.entities.PermissionGroup.list(),
  });

  // التحقق من صلاحية التصدير
  const canExport = React.useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    
    const currentUserData = users.find(u => u.id === currentUser.id);
    if (!currentUserData) return false;
    
    const userGroupIds = currentUserData.permission_group_ids || [];
    if (userGroupIds.length === 0) return false;
    
    for (const groupId of userGroupIds) {
      const userGroup = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (userGroup?.permissions?.export_requests === true) {
        return true;
      }
    }
    
    return false;
  }, [currentUser, permissionGroups, users]);

  // Create a map of type_key to type_name_ar
  const typeLabels = requestTypes.reduce((acc, type) => {
    acc[type.type_key] = type.type_name_ar;
    return acc;
  }, {});

  const applyAdvancedFilters = (req) => {
    // تصفية حسب حالة الموافقة
    if (advancedFilters.approvalStatus) {
      const reqApprovals = approvals.filter(a => a.request_id === req.id);
      const hasMatchingStatus = reqApprovals.some(a => a.status === advancedFilters.approvalStatus);
      if (!hasMatchingStatus) return false;
    }

    // تصفية الطلبات المسندة لي
    if (advancedFilters.assignedToMe && currentUser) {
      // البحث عن approvals للطلب حيث المستخدم الحالي هو المعتمد والحالة pending
      const userApprovals = approvals.filter(a => 
        a.request_id === req.id &&
        a.status === 'pending' &&
        a.approver_email === currentUser.email
      );
      
      if (userApprovals.length === 0) return false;
    }

    // تصفية التاريخ
    if (advancedFilters.dateFrom) {
      const reqDate = new Date(req.created_date);
      const fromDate = new Date(advancedFilters.dateFrom);
      if (reqDate < fromDate) return false;
    }
    if (advancedFilters.dateTo) {
      const reqDate = new Date(req.created_date);
      const toDate = new Date(advancedFilters.dateTo);
      toDate.setHours(23, 59, 59, 999);
      if (reqDate > toDate) return false;
    }

    // تصفية منشئ الطلب
    if (advancedFilters.creator && advancedFilters.creator !== "all") {
      if (req.created_by !== advancedFilters.creator) return false;
    }

    // تصفية المعتمد (بدون مستوى محدد أو مع مستوى)
    if (advancedFilters.approverUser && advancedFilters.approverUser !== "all") {
      const reqApprovals = approvals.filter(a => a.request_id === req.id);
      
      // إذا كان هناك مستوى محدد، نفلتر حسب المستوى أيضاً
      if (advancedFilters.approverAtLevel && advancedFilters.approverAtLevel !== "all") {
        const level = parseInt(advancedFilters.approverAtLevel);
        const hasApproverAtLevel = reqApprovals.some(a => 
          a.approver_email === advancedFilters.approverUser && a.level === level
        );
        if (!hasApproverAtLevel) return false;
      } else {
        // إذا لم يكن هناك مستوى محدد، نتحقق فقط من وجود المعتمد في أي مستوى
        const hasApprover = reqApprovals.some(a => a.approver_email === advancedFilters.approverUser);
        if (!hasApprover) return false;
      }
    } else if (advancedFilters.approverAtLevel && advancedFilters.approverAtLevel !== "all") {
      // إذا كان هناك مستوى محدد فقط بدون معتمد محدد
      const level = parseInt(advancedFilters.approverAtLevel);
      const reqApprovals = approvals.filter(a => a.request_id === req.id && a.level === level);
      if (reqApprovals.length === 0) return false;
    }

    // تصفية الحالات
    if (advancedFilters.statuses.length > 0) {
      if (!advancedFilters.statuses.includes(req.status)) return false;
    }

    // تصفية المبلغ
    if (advancedFilters.amountOperator && advancedFilters.amountValue) {
      const amount = parseFloat(req.amount);
      const value = parseFloat(advancedFilters.amountValue);
      
      switch (advancedFilters.amountOperator) {
        case "gt":
          if (amount <= value) return false;
          break;
        case "lt":
          if (amount >= value) return false;
          break;
        case "eq":
          if (amount !== value) return false;
          break;
        case "gte":
          if (amount < value) return false;
          break;
        case "lte":
          if (amount > value) return false;
          break;
        case "between":
          if (advancedFilters.amountValueTo) {
            const valueTo = parseFloat(advancedFilters.amountValueTo);
            if (amount < value || amount > valueTo) return false;
          }
          break;
      }
    }

    // تصفية نوع الطلب
    if (advancedFilters.requestType && advancedFilters.requestType !== "all") {
      if (req.request_type !== advancedFilters.requestType) return false;
    }

    // تصفية الشركة
    if (advancedFilters.company && advancedFilters.company !== "all") {
      const reqType = requestTypes.find(t => t.type_key === req.request_type);
      if (!reqType || reqType.company_id !== advancedFilters.company) return false;
    }

    // تصفية وجود مرفقات
    if (advancedFilters.hasAttachments === true) {
      if (!req.attachments || req.attachments.length === 0) return false;
    }

    // تصفية التنفيذ المالي
    if (advancedFilters.financiallyExecuted === true) {
      if (!req.financial_execution_receipt) return false;
    }

    // تصفية التقييد المحاسبي
    if (advancedFilters.accountingRecorded === true) {
      if (!req.accounting_reference_number) return false;
    }

    // تصفية الموافقات المتأخرة
    if (advancedFilters.overdueApprovals) {
      const reqApprovals = approvals.filter(a => a.request_id === req.id && a.status === 'pending');
      let isOverdue = false;
      
      for (const approval of reqApprovals) {
        const setting = approvalSettings.find(s => 
          s.request_type_id === req.request_type_id && 
          s.level === approval.level
        );
        
        if (setting && setting.time_limit_minutes && approval.start_date) {
          const startDate = new Date(approval.start_date);
          const now = new Date();
          const minutesPassed = (now - startDate) / (1000 * 60);
          
          if (minutesPassed > setting.time_limit_minutes) {
            isOverdue = true;
            break;
          }
        }
      }
      
      if (!isOverdue) return false;
    }

    return true;
  };

  // تصفية الطلبات حسب صلاحيات المستخدم
  const accessibleRequests = React.useMemo(() => {
    if (!currentUser) return [];
    
    // الأدمن يرى كل الطلبات
    if (currentUser.role === 'admin') return requests;
    
    // التحقق من صلاحية requests_view أولاً - هذه الصلاحية الأساسية للوصول
    const currentUserData = users.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];

    // يجب أن تكون صلاحية requests_view الأساسية مفعلة صراحة
    // الصلاحيات الفرعية (kanban, list, table) تتحكم فقط في طرق العرض المتاحة
    let hasRequestsView = false;
    
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (!group) continue;
      
      // التحقق الصارم: requests_view يجب أن تكون true وليست undefined
      if (group.permissions?.requests_view === true) {
        hasRequestsView = true;
        break;
      }
    }

    // إذا لم يكن لديه صلاحية العرض الأساسية (requests_view = true)، لا يرى أي طلبات
    if (!hasRequestsView) {
      return [];
    }

    // الآن بعد التأكد من وجود صلاحية العرض، نتحقق من view_all_requests
    const hasViewAllPermission = userGroupIds.some(groupId => {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      return group?.permissions?.view_all_requests === true;
    });

    if (hasViewAllPermission) return requests;
    
    // تصفية الطلبات بناءً على الصلاحيات - فقط الطلبات التي للمستخدم علاقة فعلية بها
    return requests.filter(req => {
      // تطبيق منطق allowed_viewers أولاً (إذا كانت فارغة = لا يظهر لأحد إلا الأدمن)
      if (req.allowed_viewers && Array.isArray(req.allowed_viewers)) {
        // إذا القائمة فارغة = لا يظهر لأحد
        if (req.allowed_viewers.length === 0) return false;
        
        // إذا القائمة موجودة ومش فارغة، نتحقق من وجود المستخدم فيها
        if (!req.allowed_viewers.includes(currentUser.email)) return false;
      }
      
      // بعد التحقق من allowed_viewers، نتحقق من الصلاحيات الأخرى
      
      // 1. منشئ الطلب يرى طلبه
      if (req.created_by === currentUser.email) return true;
      
      // 2. المعتمد الذي لديه سجل موافقة فعلي على الطلب (حالي أو سابق)
      const userApprovals = approvals.filter(a => 
        a.request_id === req.id && 
        a.approver_email === currentUser.email
      );
      if (userApprovals.length > 0) return true;
      
      // 3. الموجود في allowed_viewers (تم التحقق منه أعلاه)
      return true;
    });
  }, [requests, currentUser, users, permissionGroups, approvals]);

  const filteredRequests = accessibleRequests.filter(req => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = !searchTerm || 
      req.request_number?.includes(searchTerm) ||
      req.supplier_name?.toLowerCase().includes(searchLower) ||
      req.employee_name?.toLowerCase().includes(searchLower) ||
      req.invoice_number?.toLowerCase().includes(searchLower) ||
      req.purpose?.toLowerCase().includes(searchLower) ||
      req.project?.toLowerCase().includes(searchLower) ||
      req.branch?.toLowerCase().includes(searchLower) ||
      req.creator_name?.toLowerCase().includes(searchLower) ||
      req.amount?.toString().includes(searchTerm) ||
      typeLabels[req.request_type]?.toLowerCase().includes(searchLower) ||
      statusLabels[req.status]?.toLowerCase().includes(searchLower);
    
    const matchesStatus = statusFilter === "all" || req.status === statusFilter;
    const matchesType = typeFilter === "all" || req.request_type === typeFilter;
    const matchesAdvanced = applyAdvancedFilters(req);
    
    return matchesSearch && matchesStatus && matchesType && matchesAdvanced;
  });

  const activeFiltersCount = Object.values(advancedFilters).filter(v => {
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'boolean') return v;
    return v !== "" && v !== null;
  }).length;

  // حذف الطلبات المحددة مع حذف جميع الموافقات والتعليقات المرتبطة
  const handleBulkDelete = async () => {
    setIsDeleting(true);
    try {
      for (const id of selectedIds) {
        // جلب وحذف جميع الموافقات المرتبطة بالطلب
        const requestApprovals = await base44.entities.Approval.filter({ request_id: id });
        for (const approval of requestApprovals) {
          await base44.entities.Approval.delete(approval.id);
        }
        // جلب وحذف جميع التعليقات المرتبطة بالطلب
        const requestComments = await base44.entities.Comment.filter({ request_id: id });
        for (const comment of requestComments) {
          await base44.entities.Comment.delete(comment.id);
        }
        // حذف الطلب نفسه
        await base44.entities.Request.delete(id);
      }
      await queryClient.invalidateQueries({ queryKey: ['requests'] });
      await queryClient.invalidateQueries({ queryKey: ['all-approvals'] });
      toast({ title: `✓ تم حذف ${selectedIds.length} طلب بنجاح مع جميع بياناته` });
      setSelectedIds([]);
      setIsSelectMode(false);
      setDeleteConfirmOpen(false);
    } catch (error) {
      toast({ title: "❌ خطأ في الحذف", description: error.message, variant: "destructive" });
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredRequests.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRequests.map(r => r.id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleExport = async (format, printMode = 'summary') => {
    if (!currentUser) {
      toast({ 
        title: "الرجاء الانتظار", 
        description: "جاري تحميل البيانات...",
      });
      return;
    }

    if (format === 'excel') {
      setExportingExcel(true);
    } else {
      setExportingPdf(true);
    }

    try {
      const requestIds = filteredRequests.map(r => r.id).join(',');
      
      const response = await base44.functions.invoke('exportRequests', { 
        format: format, 
        ids: requestIds,
        printMode: printMode
      });

      if (format === 'excel') {
        const blob = new Blob([response.data], { 
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `الطلبات_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
      } else {
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
          throw new Error("فشل فتح نافذة الطباعة. تأكد من السماح بالنوافذ المنبثقة");
        }

        printWindow.document.write(response.data);
        printWindow.document.close();
        setTimeout(() => {
          printWindow.print();
        }, 500);
      }

      toast({ 
        title: "✓ تم التصدير بنجاح", 
        description: `تم تصدير ${filteredRequests.length} طلب`
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({ 
        title: "❌ خطأ في التصدير", 
        description: error.message || 'حدث خطأ أثناء التصدير',
        variant: "destructive" 
      });
    } finally {
      setExportingExcel(false);
      setExportingPdf(false);
    }
  };

  // عرض شاشة التحميل أثناء التحقق من الصلاحيات
  if (checkingAccess) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center" dir="rtl">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">جاري التحقق من الصلاحيات...</p>
        </div>
      </div>
    );
  }

  // عرض رسالة عدم الصلاحية
  if (!hasAccess) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center" dir="rtl">
        <Card className="p-8 text-center max-w-md">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">غير مصرح بالوصول</h2>
          <p className="text-gray-600">
            ليس لديك صلاحية للوصول إلى نظام الموافقات المالية. يرجى التواصل مع المسؤول.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-1 sm:p-2 md:px-4 min-h-screen" dir="rtl">
      <div className="w-full max-w-[100vw] overflow-x-hidden">

        {/* Mobile Toolbar - تحت الهيدر مباشرة */}
        <div className="lg:hidden bg-white border-b border-gray-200 p-3 mb-3 sticky top-0 z-40 shadow-sm">
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide" style={{scrollbarWidth: 'none', msOverflowStyle: 'none'}}>
            <Link to={createPageUrl("NewRequest")} className="flex-shrink-0">
              <Button className="bg-gradient-to-r from-teal-600 to-blue-600 hover:opacity-90 shadow-lg h-10 text-white text-sm">
                <Plus className="w-4 h-4 ml-1" />
                طلب جديد
              </Button>
            </Link>

            {canExport && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="h-10 text-sm flex-shrink-0">
                    <Download className="w-4 h-4 ml-1" />
                    تصدير
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem 
                    onClick={() => handleExport('excel')}
                    className="gap-2"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-green-600" />
                    تصدير إلى Excel
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger className="gap-2">
                      <FileText className="w-4 h-4 text-red-600" />
                      PDF / طباعة
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      <DropdownMenuItem 
                        onClick={() => handleExport('pdf', 'summary')}
                      >
                        طباعة تقرير ملخص
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        onClick={() => handleExport('pdf', 'detailed')}
                      >
                        طباعة تفصيلية
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <Button
              onClick={() => setIsFilterOpen(true)}
              variant="outline"
              className="relative h-10 border-blue-300 text-blue-700 hover:bg-blue-50 text-sm flex-shrink-0"
            >
              <Filter className="w-4 h-4 ml-1" />
              تصفية
              {activeFiltersCount > 0 && (
                <Badge className="absolute -top-2 -left-2 h-5 min-w-5 flex items-center justify-center bg-blue-500 text-white text-xs px-1.5 rounded-full">
                  {activeFiltersCount}
                </Badge>
              )}
            </Button>

            <div className="flex gap-1 border rounded-lg p-1 bg-gray-50 flex-shrink-0">
              <Button
                variant={viewMode === "kanban" ? "default" : "ghost"}
                size="icon"
                onClick={() => setViewMode("kanban")}
                className={`w-9 h-9 ${viewMode === "kanban" ? "primary-bg text-white" : ""}`}
                title="كانبان"
              >
                <LayoutGrid className="w-4 h-4" />
              </Button>
              <Button
                variant={viewMode === "list" ? "default" : "ghost"}
                size="icon"
                onClick={() => setViewMode("list")}
                className={`w-9 h-9 ${viewMode === "list" ? "primary-bg text-white" : ""}`}
                title="قائمة"
              >
                <List className="w-4 h-4" />
              </Button>
              <Button
                variant={viewMode === "table" ? "default" : "ghost"}
                size="icon"
                onClick={() => setViewMode("table")}
                className={`w-9 h-9 ${viewMode === "table" ? "primary-bg text-white" : ""}`}
                title="جدول"
              >
                <TableIcon className="w-4 h-4" />
              </Button>
            </div>

            <Button
              variant="outline"
              size="icon"
              onClick={() => setIsCustomizeOpen(true)}
              className="w-10 h-10 flex-shrink-0"
              title="تخصيص"
            >
              <Settings className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Admin Bulk Delete Bar - في وضع التحديد فقط تظهر شريط الإجراءات أسفل الهيدر */}
        {currentUser?.role === 'admin' && isSelectMode && (
          <div className="flex items-center gap-2 mb-3 px-1 bg-red-50 border border-red-200 rounded-lg p-2 flex-wrap">
            <button
              onClick={toggleSelectAll}
              className="flex items-center gap-1.5 text-sm font-medium text-gray-700 hover:text-gray-900"
            >
              {selectedIds.length === filteredRequests.length && filteredRequests.length > 0
                ? <CheckSquare className="w-4 h-4 text-red-600" />
                : <Square className="w-4 h-4 text-gray-500" />
              }
              تحديد الكل ({filteredRequests.length})
            </button>
            {selectedIds.length > 0 && (
              <Button
                size="sm"
                className="bg-red-600 hover:bg-red-700 text-white gap-1.5 mr-2"
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 className="w-4 h-4" />
                حذف ({selectedIds.length}) طلب
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setIsSelectMode(false); setSelectedIds([]); }}
              className="mr-auto text-gray-500 hover:text-gray-700 gap-1"
            >
              <X className="w-4 h-4" />
              إلغاء التحديد
            </Button>
          </div>
        )}

        {/* Requests Views */}
        {isLoading ? (
          <div className="space-y-4">
            {Array(5).fill(0).map((_, i) => (
              <Card key={i} className="p-6">
                <Skeleton className="h-20" />
              </Card>
            ))}
          </div>
        ) : (
          <>
            {viewMode === 'kanban' && (
              <KanbanView 
                requests={filteredRequests} 
                typeLabels={typeLabels}
                customizeSettings={customizeSettings}
                isSelectMode={isSelectMode}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelectOne}
              />
            )}
            {viewMode === 'list' && (
              <ListView 
                requests={filteredRequests} 
                typeLabels={typeLabels}
                customizeSettings={customizeSettings}
                isSelectMode={isSelectMode}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelectOne}
              />
            )}
            {viewMode === 'table' && (
              <TableView 
                requests={filteredRequests} 
                typeLabels={typeLabels}
                customizeSettings={customizeSettings}
                isSelectMode={isSelectMode}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelectOne}
              />
            )}
          </>
          )}
          </div>

          {/* Filter Sidebar */}
          <FilterSidebar
          isOpen={isFilterOpen}
          onClose={() => setIsFilterOpen(false)}
          filters={advancedFilters}
          onApplyFilters={setAdvancedFilters}
          requestTypes={requestTypes}
          companies={companies}
          users={users}
          approvalSettings={approvalSettings}
          />

          {/* Bulk Delete Confirm Dialog */}
          <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
            <DialogContent dir="rtl">
              <DialogHeader>
                <DialogTitle className="text-red-600 flex items-center gap-2">
                  <Trash2 className="w-5 h-5" />
                  تأكيد حذف الطلبات
                </DialogTitle>
                <DialogDescription>
                  سيتم حذف <strong>{selectedIds.length}</strong> طلب نهائياً. هذا الإجراء لا يمكن التراجع عنه.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-2 flex-row-reverse">
                <Button
                  variant="destructive"
                  onClick={handleBulkDelete}
                  disabled={isDeleting}
                  className="gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  {isDeleting ? 'جاري الحذف...' : `حذف ${selectedIds.length} طلب`}
                </Button>
                <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)} disabled={isDeleting}>
                  إلغاء
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Customize Dialog */}
          <RequestsCustomizeDialog
          isOpen={isCustomizeOpen}
          onClose={() => setIsCustomizeOpen(false)}
          onSave={handleSaveCustomize}
          initialSettings={customizeSettings}
          />
          </div>
          );
          }