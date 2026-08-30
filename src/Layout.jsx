import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  LayoutDashboard,
  FileText,
  Plus,
  Settings,
  LogOut,
  Menu,
  X,
  Clock,
  User,
  Bell,
  CheckSquare,
  Home,
  HelpCircle,
  ArrowRight,
  Star,
  ChevronLeft,
  ChevronRight,
  BarChart3,
  Calculator,
  Archive,
  Search,
  LayoutGrid,
  Table2,
  CalendarDays,
  GanttChart,
  Settings2,
  Check,
  Filter,
  Upload,
  Download,
  FileSpreadsheet,
  List,
  Printer,
  Calendar,
  FileSignature,
  RefreshCw,
  Files,
  CreditCard,
  Layers,
  Tags,
  Building2,
  FolderTree,
  BookOpen } from
"lucide-react";
import {
  SidebarProvider,
  SidebarTrigger } from
"@/components/ui/sidebar";
import { Toaster } from "@/components/ui/toaster";
import { base44 } from "@/api/base44Client";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";

// مكون أزرار الطلبات الآلية
function RecurringRequestsButtons({ hasPermission }) {
  const [permissions, setPermissions] = React.useState({
    canCreate: false,
    canExport: false,
    canFilter: false,
    canViewTable: false,
    canViewKanban: false,
    canViewCalendar: false,
    canViewList: false
  });

  React.useEffect(() => {
    // تحديث الصلاحيات من hasPermission
    setPermissions({
      canCreate: hasPermission('recurring_requests_create'),
      canExport: hasPermission('recurring_requests_export'),
      canFilter: hasPermission('recurring_requests_filter'),
      canViewTable: hasPermission('recurring_requests_view_table'),
      canViewKanban: hasPermission('recurring_requests_view_kanban'),
      canViewCalendar: hasPermission('recurring_requests_view_calendar'),
      canViewList: hasPermission('recurring_requests_view_list')
    });
  }, [hasPermission]);

  return (
    <div className="flex items-center justify-between gap-3">
      {/* أزرار الإجراءات */}
      <div className="flex items-center gap-3 flex-1">
        {permissions.canCreate &&
        <Link to={createPageUrl("NewRecurringRequest")}>
            <Button className="btn-primary hover:opacity-90 shadow-lg h-10 text-white">
              <Plus className="w-5 h-5 ml-2" />
              إضافة قالب جديد
            </Button>
          </Link>
        }

        {permissions.canExport &&
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-10">
                <Download className="w-5 h-5 ml-2" />
                تصدير
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
              onClick={() => window.dispatchEvent(new CustomEvent('exportRecurringCSV'))}
              className="gap-2">
              
                <FileSpreadsheet className="w-4 h-4 text-green-600" />
                تصدير إلى Excel
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="gap-2">
                  <Printer className="w-4 h-4 text-red-600" />
                  PDF / طباعة
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem
                  onClick={() => window.dispatchEvent(new CustomEvent('printRecurringPDF', { detail: 'all' }))}>
                  
                    طباعة تقرير ملخص
                  </DropdownMenuItem>
                  <DropdownMenuItem
                  onClick={() => window.dispatchEvent(new CustomEvent('printRecurringPDF', { detail: 'individual' }))}>
                  
                    طباعة تفصيلية (كل قالب بصفحة)
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      </div>

      {/* أزرار طريقة العرض والتصفية */}
      <div className="flex items-center gap-3">
        {permissions.canFilter &&
        <Button
          onClick={() => window.dispatchEvent(new CustomEvent('openRecurringFilter'))}
          variant="outline"
          className="relative h-10 border-blue-300 text-blue-700 hover:bg-blue-50">
          
            <Filter className="w-5 h-5 ml-2" />
            تصفية
          </Button>
        }

        {(permissions.canViewTable || permissions.canViewKanban || permissions.canViewCalendar || permissions.canViewList) &&
        <div className="flex gap-1 border rounded-lg p-1 bg-gray-50">
            {permissions.canViewTable &&
          <Button
            variant="ghost"
            size="icon"
            onClick={() => window.dispatchEvent(new CustomEvent('changeRecurringView', { detail: 'table' }))}
            className="w-9 h-9 hover:bg-gray-100"
            title="جدول">
            
                <Table2 className="w-4 h-4" />
              </Button>
          }
            {permissions.canViewKanban &&
          <Button
            variant="ghost"
            size="icon"
            onClick={() => window.dispatchEvent(new CustomEvent('changeRecurringView', { detail: 'kanban' }))}
            className="w-9 h-9 hover:bg-gray-100"
            title="كانبان">
            
                <LayoutGrid className="w-4 h-4" />
              </Button>
          }
            {permissions.canViewCalendar &&
          <Button
            variant="ghost"
            size="icon"
            onClick={() => window.dispatchEvent(new CustomEvent('changeRecurringView', { detail: 'calendar' }))}
            className="w-9 h-9 hover:bg-gray-100"
            title="التقويم">
            
                <CalendarDays className="w-4 h-4" />
              </Button>
          }
            {permissions.canViewList &&
          <Button
            variant="ghost"
            size="icon"
            onClick={() => window.dispatchEvent(new CustomEvent('changeRecurringView', { detail: 'list' }))}
            className="w-9 h-9 hover:bg-gray-100"
            title="قوائم">
            
                <List className="w-4 h-4" />
              </Button>
          }
          </div>
        }
      </div>
    </div>);

}
import { Badge } from "@/components/ui/badge";
import NotificationsDropdown from "@/components/layout/NotificationsDropdown";
import { NotebookPen } from "lucide-react";
import MobileTabBar from "@/components/layout/MobileTabBar";
import PageTransition from "@/components/layout/PageTransition";
import PullToRefresh from "@/components/layout/PullToRefresh";
import MobileHeader from "@/components/layout/MobileHeader";
import MyTasksFilterButtons from "@/components/tasks/MyTasksFilterButtons";
import HeaderContent from "@/components/layout/HeaderContent";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent } from
"@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger } from
"@/components/ui/tooltip";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger } from
"@/components/ui/context-menu";
import { useToast } from "@/components/ui/use-toast";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import ViewModeButtons from "@/components/layout/ViewModeButtons";
import TasksActionsDropdown from "@/components/tasks/TasksActionsDropdown";
import NewTaskSlidePanel from "@/components/tasks/NewTaskSlidePanel";
import NotesSlidePanel from "@/components/notes/NotesSlidePanel";
import TaskBrowserNotifications from "@/components/layout/TaskBrowserNotifications";
import ScrollToTopButton from "@/components/tasks/ScrollToTopButton";
import { addInboxHistory } from "@/components/utils/inboxHistory";
import { htmlToPlainText } from "@/components/utils/htmlToText";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import LanguageToggle from "@/components/settings/LanguageToggle";

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, dir } = useLanguage();
  const [user, setUser] = React.useState(null);
  const [checkingApproval, setCheckingApproval] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState("main"); // "main" or "settings"
  const [activeSystem, setActiveSystem] = React.useState(null); // null = main menu, "approvals" = نظام الموافقات, "tasks" = نظام المهام
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(() => {
    const saved = localStorage.getItem('sidebarCollapsed');
    return saved ? JSON.parse(saved) : false;
  });
  const [favorites, setFavorites] = React.useState([]);
  const [viewMode, setViewMode] = React.useState("kanban");
  const [defaultView, setDefaultView] = React.useState("kanban");
  const [showNewTaskPanel, setShowNewTaskPanel] = React.useState(false);
  const [newTaskInitialData, setNewTaskInitialData] = React.useState(null);

  // الاستماع لحدث فتح لوحة إنشاء مهمة من عنصر الوارد
  React.useEffect(() => {
    const handler = (e) => {
      const inboxItem = e.detail?.inboxItem;
      if (!inboxItem) return;
      setNewTaskInitialData({
        title: inboxItem.subject || "",
        description: htmlToPlainText(inboxItem.content || ""),
        link: inboxItem.source === "email" ? "" : (inboxItem.link || ""),
        attachments: (inboxItem.attachments || []).map((a) => ({ name: a.name, url: a.url, type: a.type, size: a.size })),
        inbox_item_id: inboxItem.id,
      });
      setShowNewTaskPanel(true);
    };
    window.addEventListener("openNewTaskPanelWithInbox", handler);
    return () => window.removeEventListener("openNewTaskPanelWithInbox", handler);
  }, []);
  const [showNotesPanel, setShowNotesPanel] = React.useState(false);
  const [kanbanSort, setKanbanSort] = React.useState({ type: "created_date", direction: "desc" });

  // جلب إعدادات مساحة العمل
  const { data: workspaceSettings = [] } = useQuery({
    queryKey: ['workspace-settings'],
    queryFn: () => base44.entities.WorkspaceSettings.list()
  });

  const { data: taskPriorities = [] } = useQuery({
    queryKey: ['task-priorities-layout'],
    queryFn: () => base44.entities.TaskPriority.list('order')
  });

  const workspaceData = React.useMemo(() => {
    if (workspaceSettings.length > 0) {
      return workspaceSettings[0];
    }
    return {
      system_name: 'نظام الموافقات المالية',
      logo_url: '',
      primary_color: '#14b8a6',
      button_color: '#14b8a6',
      active_tab_color: '#14b8a6',
      table_header_color: '#14b8a6',
      table_header_text_color: '#ffffff'
    };
  }, [workspaceSettings]);

  // تطبيق ألوان الهوية
  React.useEffect(() => {
    if (workspaceData.primary_color) {
      document.documentElement.style.setProperty('--primary-color', workspaceData.primary_color);
    }
    if (workspaceData.button_color) {
      document.documentElement.style.setProperty('--button-color', workspaceData.button_color);
    }
    if (workspaceData.active_tab_color) {
      document.documentElement.style.setProperty('--active-tab-color', workspaceData.active_tab_color);
    }
    if (workspaceData.table_header_color) {
      document.documentElement.style.setProperty('--table-header-color', workspaceData.table_header_color);
    }
    if (workspaceData.table_header_text_color) {
      document.documentElement.style.setProperty('--table-header-text-color', workspaceData.table_header_text_color);
    }
  }, [workspaceData.primary_color, workspaceData.button_color, workspaceData.active_tab_color, workspaceData.table_header_color, workspaceData.table_header_text_color]);

  React.useEffect(() => {
    localStorage.setItem('sidebarCollapsed', JSON.stringify(sidebarCollapsed));
  }, [sidebarCollapsed]);

  React.useEffect(() => {
    const loadUser = async () => {
      try {
        const currentUser = await base44.auth.me();

        // إذا كان المستخدم جديد وليس لديه admin_approved، نعطل حسابه
        if (currentUser && currentUser.admin_approved === undefined) {
          await base44.auth.updateMe({
            admin_approved: false,
            is_active: false
          });
          currentUser.admin_approved = false;
          currentUser.is_active = false;
        }

        // تحميل المفضلة من بيانات المستخدم
        if (currentUser?.sidebar_favorites) {
          setFavorites(currentUser.sidebar_favorites);
        }

        // تحميل طريقة العرض الافتراضية للمهام
        if (currentUser?.tasks_default_view) {
          setViewMode(currentUser.tasks_default_view);
          setDefaultView(currentUser.tasks_default_view);
        }
        // تحميل إعداد الترتيب المحفوظ
        if (currentUser?.tasks_kanban_sort) {
          setKanbanSort(currentUser.tasks_kanban_sort);
        }

        setUser(currentUser);
        setCheckingApproval(false);
      } catch (error) {
        console.error("Error loading user:", error);
        setCheckingApproval(false);
      }
    };
    loadUser();
  }, []);

  // Query for pending approvals, financial execution, and accounting entry count
  const { data: pendingApprovalsCount = 0 } = useQuery({
    queryKey: ['pending-tasks-count', user?.email],
    queryFn: async () => {
      if (!user) return 0;

      const [requests, allApprovals, approvalSettings] = await Promise.all([
      base44.entities.Request.list(),
      base44.entities.Approval.list(),
      base44.entities.ApprovalSettings.list()]
      );

      let count = 0;

      for (const req of requests) {
        // 1. Check for pending approvals
        if (req.status === 'pending') {
          const userApprovals = allApprovals.filter((a) =>
          a.request_id === req.id &&
          a.status === 'pending' &&
          a.approver_email === user.email
          );
          if (userApprovals.length > 0) {
            count++;
            continue;
          }
        }

        // 2. Check for financial execution tasks
        if (req.status === 'pending') {
          const reqSettings = approvalSettings.filter((s) =>
          s.request_type_id === req.request_type_id &&
          s.is_financial_execution_stage === true
          );
          for (const setting of reqSettings) {
            if (setting.approver_user_ids?.includes(user.id)) {
              const approval = allApprovals.find((a) =>
              a.request_id === req.id &&
              a.level === setting.level &&
              a.approver_email === user.email
              );
              if (approval && approval.status === 'pending') {
                count++;
                break;
              }
            }
          }
        }

        // 3. Check for accounting entry tasks
        if (req.status === 'accounting_recorded') {
          const reqSettings = approvalSettings.filter((s) =>
          s.request_type_id === req.request_type_id &&
          s.is_accounting_entry_stage === true
          );
          for (const setting of reqSettings) {
            if (setting.approver_user_ids?.includes(user.id)) {
              const approval = allApprovals.find((a) =>
              a.request_id === req.id &&
              a.level === setting.level &&
              a.approver_email === user.email
              );
              if (approval && approval.status === 'pending') {
                count++;
                break;
              }
            }
          }
        }
      }

      return count;
    },
    enabled: !!user,
    refetchInterval: 30000
  });

  // جلب جميع المستخدمين لقراءة permission_group_ids
  const { data: allUsers = [], isLoading: isLoadingUsers } = useQuery({
    queryKey: ['all-users-for-permissions'],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke('getAllUsers');
        return response.data?.users || [];
      } catch (error) {
        console.error('Error fetching users:', error);
        return [];
      }
    },
    enabled: !!user && user.role !== 'admin'
  });

  const { data: permissionGroups = [], isLoading: isLoadingGroups } = useQuery({
    queryKey: ['permission-groups'],
    queryFn: () => base44.entities.PermissionGroup.list(),
    enabled: !!user && user.role !== 'admin'
  });

  // التحقق من صلاحية التصدير للطلبات
  const canExportRequests = React.useMemo(() => {
    if (!user) return false;
    if (user.role === 'admin') return true;

    const currentUserData = allUsers.find((u) => u.id === user.id);
    if (!currentUserData) return false;

    const userGroupIds = currentUserData.permission_group_ids || [];
    if (userGroupIds.length === 0) return false;

    for (const groupId of userGroupIds) {
      const userGroup = permissionGroups.find((g) => g.id === groupId && g.is_active);
      if (userGroup?.permissions?.export_requests === true) {
        return true;
      }
    }

    return false;
  }, [user, permissionGroups, allUsers]);

  const canAccessSettings = React.useMemo(() => {
    if (!user) return false;

    // الأدمن دائماً له صلاحية
    if (user.role === 'admin') return true;

    // انتظر تحميل البيانات للمستخدمين العاديين
    if (isLoadingUsers || isLoadingGroups) return false;
    if (allUsers.length === 0 || permissionGroups.length === 0) return false;

    // ابحث عن بيانات المستخدم الكاملة من allUsers
    const currentUserData = allUsers.find((u) => u.id === user.id);
    if (!currentUserData) return false;

    // تحقق من permission_group_ids
    const userGroupIds = currentUserData.permission_group_ids || [];
    if (userGroupIds.length === 0) return false;

    // تحقق من أي مجموعة صلاحيات يملكها المستخدم
    for (const groupId of userGroupIds) {
      const userGroup = permissionGroups.find((g) => g.id === groupId && g.is_active);
      if (userGroup?.permissions?.access_settings === true) {
        return true;
      }
    }

    return false;
  }, [user, allUsers, permissionGroups, isLoadingUsers, isLoadingGroups]);

  // هل انتهى تحميل الصلاحيات؟
  const permissionsLoaded = React.useMemo(() => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    return !isLoadingUsers && !isLoadingGroups;
  }, [user, isLoadingUsers, isLoadingGroups]);

  // التحقق من صلاحية الوصول لكل نظام
  const canAccessSystem = React.useCallback((systemKey) => {
    if (!user) return false;

    // الأدمن دائماً له صلاحية الوصول لجميع الأنظمة
    if (user.role === 'admin') return true;

    // انتظر تحميل البيانات - لا نعرض شيء حتى يتم التحميل
    if (isLoadingUsers || isLoadingGroups) return false;
    if (allUsers.length === 0 || permissionGroups.length === 0) return false;

    // ابحث عن بيانات المستخدم
    const currentUserData = allUsers.find((u) => u.id === user.id);
    if (!currentUserData) return false;

    const userGroupIds = currentUserData.permission_group_ids || [];
    if (userGroupIds.length === 0) return false;

    // تحقق من أي مجموعة صلاحيات يملكها المستخدم
    for (const groupId of userGroupIds) {
      const userGroup = permissionGroups.find((g) => g.id === groupId && g.is_active);
      if (userGroup) {
        const allowedSystems = userGroup.allowed_systems || ['approvals'];
        if (allowedSystems.includes(systemKey)) {
          return true;
        }
      }
    }

    return false;
  }, [user, allUsers, permissionGroups, isLoadingUsers, isLoadingGroups]);

  // Query for assigned tasks count
  const { data: assignedTasksCount = 0 } = useQuery({
    queryKey: ['assigned-tasks-count', user?.id],
    queryFn: async () => {
      if (!user) return 0;

      const tasks = await base44.entities.Task.list();
      const statuses = await base44.entities.TaskStatus.list();

      // Get non-final status IDs
      const nonFinalStatusIds = statuses.
      filter((s) => s.is_final !== true).
      map((s) => s.id);

      // Count only non-personal tasks assigned to me for execution (not review)
      const count = tasks.filter((task) => {
        // يجب أن يكون المستخدم في assignee_ids
        if (!task.assignee_ids?.includes(user.id)) return false;
        // يجب ألا تكون الحالة نهائية
        if (!nonFinalStatusIds.includes(task.status_id)) return false;
        // استثناء المهام الشخصية
        if (task.task_category === "personal") return false;
        // استثناء المهام التي assignment_type = review (المستخدم مراجع وليس منفذاً)
        if (task.assignment_type === "review") return false;
        return true;
      }).length;

      return count;
    },
    enabled: !!user && canAccessSystem('tasks'),
    refetchInterval: 30000
  });

  // التحقق من صلاحية الوصول لشاشة معينة
  const canAccessScreen = React.useCallback((screenKey) => {
    if (!user) return false;

    // الأدمن دائماً له صلاحية الوصول لجميع الشاشات
    if (user.role === 'admin') return true;

    // انتظر تحميل البيانات
    if (isLoadingUsers || isLoadingGroups) return false;
    if (allUsers.length === 0 || permissionGroups.length === 0) return false;

    // ابحث عن بيانات المستخدم
    const currentUserData = allUsers.find((u) => u.id === user.id);
    if (!currentUserData) return false;

    const userGroupIds = currentUserData.permission_group_ids || [];
    if (userGroupIds.length === 0) return false;

    // تحقق من أي مجموعة صلاحيات يملكها المستخدم
    for (const groupId of userGroupIds) {
      const userGroup = permissionGroups.find((g) => g.id === groupId && g.is_active);
      if (userGroup) {
        const allowedScreens = userGroup.allowed_screens || [];
        if (allowedScreens.includes(screenKey)) {
          return true;
        }
      }
    }

    return false;
  }, [user, allUsers, permissionGroups, isLoadingUsers, isLoadingGroups]);

  // التحقق من صلاحية معينة
  const hasPermission = React.useCallback((permissionKey) => {
    if (!user) return false;

    // الأدمن دائماً له جميع الصلاحيات
    if (user.role === 'admin') return true;

    // انتظر تحميل البيانات
    if (isLoadingUsers || isLoadingGroups) return false;
    if (allUsers.length === 0 || permissionGroups.length === 0) return false;

    // ابحث عن بيانات المستخدم
    const currentUserData = allUsers.find((u) => u.id === user.id);
    if (!currentUserData) return false;

    const userGroupIds = currentUserData.permission_group_ids || [];
    if (userGroupIds.length === 0) return false;

    // تحقق من أي مجموعة صلاحيات يملكها المستخدم
    for (const groupId of userGroupIds) {
      const userGroup = permissionGroups.find((g) => g.id === groupId && g.is_active);
      if (userGroup?.permissions?.[permissionKey] === true) {
        return true;
      }
    }

    return false;
  }, [user, allUsers, permissionGroups, isLoadingUsers, isLoadingGroups]);

  // عناصر القائمة الرئيسية (الأنظمة)
  const systemsMenuItems = React.useMemo(() => [
  {
    titleKey: "nav.overview",
    url: createPageUrl("Dashboard"),
    icon: BarChart3,
    show: canAccessSystem('dashboard'),
    isSystem: false
  },
  {
    titleKey: "nav.approvals_system",
    icon: Calculator,
    show: canAccessSystem('approvals'),
    isSystem: true,
    systemKey: "approvals"
  },
  {
    titleKey: "nav.tasks_system",
    icon: CheckSquare,
    show: canAccessSystem('tasks'),
    isSystem: true,
    systemKey: "tasks"
  },
  {
    titleKey: "nav.signatures_system",
    icon: FileSignature,
    show: true,
    isSystem: true,
    systemKey: "signatures"
  },
  {
    titleKey: "nav.card_wallet",
    icon: Archive,
    show: canAccessSystem('card_wallet'),
    isSystem: true,
    systemKey: "card_wallet"
  },
  {
    titleKey: "nav.templates_system",
    icon: Files,
    show: canAccessSystem('templates'),
    isSystem: true,
    systemKey: "templates"
  }],
  [canAccessSystem]);

  // عناصر نظام الموافقات المالية
  const approvalsSystemItems = React.useMemo(() => [
  {
    titleKey: "nav.requests",
    url: createPageUrl("Requests"),
    icon: FileText,
    show: canAccessSystem('approvals') && canAccessScreen('requests')
  },
  {
    titleKey: "nav.recurring_requests",
    url: createPageUrl("RecurringRequests"),
    icon: Calendar,
    show: canAccessSystem('approvals') && canAccessScreen('recurring_requests')
  },
  {
    titleKey: "nav.approvals_report",
    url: createPageUrl("RequestsReport"),
    icon: BarChart3,
    show: canAccessSystem('approvals') && canAccessScreen('performance_reports')
  },
  {
    titleKey: "nav.approvals_settings",
    url: createPageUrl("Settings") + "?tab=approvals",
    icon: Settings,
    show: canAccessSystem('approvals') && canAccessSettings && canAccessScreen('approvals_settings')
  }],
  [canAccessSystem, canAccessSettings, canAccessScreen]);

  // عناصر نظام التوقيعات
  const signaturesSystemItems = React.useMemo(() => [
  {
    titleKey: "nav.sign_document",
    url: createPageUrl("SignDocument"),
    icon: FileText,
    show: true
  },
  {
    titleKey: "nav.signature_history",
    url: createPageUrl("SignatureHistory"),
    icon: RefreshCw,
    show: true
  }],
  []);


  // عناصر نظام إدارة المهام
  const tasksSystemItems = React.useMemo(() => [
  {
    titleKey: "nav.tasks",
    url: createPageUrl("TasksList"),
    icon: CheckSquare,
    show: canAccessSystem('tasks') && canAccessScreen('tasks')
  },
  {
    titleKey: "nav.recurring_tasks",
    url: createPageUrl("RecurringTasks"),
    icon: Calendar,
    show: canAccessSystem('tasks') && canAccessScreen('recurring_tasks')
  },
  {
    titleKey: "nav.tasks_report",
    url: createPageUrl("TasksReport"),
    icon: BarChart3,
    show: canAccessSystem('tasks') && canAccessScreen('tasks_report')
  },
  {
    titleKey: "nav.tasks_settings",
    url: createPageUrl("Settings") + "?tab=tasks",
    icon: Settings,
    show: canAccessSystem('tasks') && canAccessSettings && canAccessScreen('tasks_settings')
  }],
  [canAccessSystem, canAccessSettings, canAccessScreen]);

  // عناصر نظام النماذج والقوالب
  const templatesSystemItems = React.useMemo(() => [
  {
    titleKey: "nav.templates",
    url: createPageUrl("TemplatesList"),
    icon: Files,
    show: canAccessSystem('templates') && canAccessScreen('templates_list') && hasPermission('templates_view')
  },
  {
    titleKey: "nav.template_categories",
    url: createPageUrl("TemplateCategories"),
    icon: Settings2,
    show: canAccessSystem('templates') && canAccessScreen('templates_categories') && hasPermission('templates_categories_view')
  }],
  [canAccessSystem, canAccessScreen, hasPermission]);

  // عناصر محفظة البطاقات (صفحات منفصلة بدل التبويبات)
  const cardWalletSystemItems = React.useMemo(() => [
  {
    titleKey: "nav.cw_overview",
    url: createPageUrl("CardWallet") + "?tab=overview",
    tabKey: "overview",
    icon: BarChart3,
    show: canAccessSystem('card_wallet') && canAccessScreen('cw_overview')
  },
  {
    titleKey: "nav.cw_cards",
    url: createPageUrl("CardWallet") + "?tab=cards",
    tabKey: "cards",
    icon: CreditCard,
    show: canAccessSystem('card_wallet') && canAccessScreen('cw_cards')
  },
  {
    titleKey: "nav.cw_types",
    url: createPageUrl("CardWallet") + "?tab=types",
    tabKey: "types",
    icon: Layers,
    show: canAccessSystem('card_wallet') && canAccessScreen('cw_types')
  },
  {
    titleKey: "nav.cw_categories",
    url: createPageUrl("CardWallet") + "?tab=categories",
    tabKey: "categories",
    icon: FolderTree,
    show: canAccessSystem('card_wallet') && canAccessScreen('cw_categories')
  },
  {
    titleKey: "nav.cw_usages",
    url: createPageUrl("CardWallet") + "?tab=usages",
    tabKey: "usages",
    icon: Tags,
    show: canAccessSystem('card_wallet') && canAccessScreen('cw_usages')
  },
  {
    titleKey: "nav.cw_issuers",
    url: createPageUrl("CardWallet") + "?tab=issuers",
    tabKey: "issuers",
    icon: Building2,
    show: canAccessSystem('card_wallet') && canAccessScreen('cw_issuers')
  }],
  [canAccessSystem, canAccessScreen]);


  // عناصر قائمة الإعدادات
  const settingsNavigationItems = React.useMemo(() => [
  {
    titleKey: "nav.profile",
    url: createPageUrl("Settings") + "?tab=profile",
    icon: User,
    show: true
  },
  
  {
    titleKey: "nav.general_settings",
    url: createPageUrl("Settings") + "?tab=general",
    icon: Settings,
    show: canAccessSettings && canAccessScreen('general_settings')
  },
  {
    titleKey: "nav.email_settings",
    url: createPageUrl("Settings") + "?tab=email",
    icon: Bell,
    show: canAccessSettings && canAccessScreen('email_settings')
  },
  {
    titleKey: "nav.sms_settings",
    url: createPageUrl("Settings") + "?tab=sms",
    icon: Settings,
    show: canAccessSettings && canAccessScreen('sms_settings')
  },
  {
    titleKey: "nav.users_permissions",
    url: createPageUrl("Settings") + "?tab=users",
    icon: User,
    show: canAccessSettings && canAccessScreen('users_permissions')
  }],
  [canAccessSettings, canAccessScreen]);

  // تحديد التبويب النشط والنظام النشط بناءً على الصفحة الحالية
  React.useEffect(() => {
    const path = location.pathname;

    if (path.includes('Settings')) {
      setActiveTab("settings");
      setActiveSystem(null);
    } else if (path.includes('/Requests') || path.includes('/NewRequest') || path.includes('/EditRequest') || path.includes('/RequestDetails') || path.includes('/RequestsReport') || path.includes('/ApprovalSettings') || path.includes('/ApprovalPolicyReport') || path.includes('/RecurringRequests') || path.includes('/NewRecurringRequest') || path.includes('/EditRecurringRequest')) {
      setActiveTab("main");
      setActiveSystem("approvals");
    } else if (path.includes('/Tasks') || path.includes('/TasksList') || path.includes('/NewTask') || path.includes('/EditTask') || path.includes('/TaskDetails') || path.includes('/TasksReport')) {
      setActiveTab("main");
      setActiveSystem("tasks");
    } else if (path.includes('/SignDocument') || path.includes('/SignatureHistory')) {
      setActiveTab("main");
      setActiveSystem("signatures");
    } else if (path.includes('/TemplatesList') || path.includes('/NewTemplate') || path.includes('/TemplateDetails') || path.includes('/TemplateCategories')) {
      setActiveTab("main");
      setActiveSystem("templates");
    } else if (path.includes('/CardWallet')) {
      setActiveTab("main");
      setActiveSystem("card_wallet");
    } else if (path.includes('/Dashboard')) {
      setActiveTab("main");
      setActiveSystem(null);
    }
  }, [location.pathname]);

  const handleLogout = () => {
    base44.auth.logout();
  };

  const handleSetDefaultView = async (view) => {
    setDefaultView(view);
    try {
      await base44.auth.updateMe({ tasks_default_view: view });
    } catch (error) {
      console.error("Error saving default view:", error);
    }
  };

  const handleViewModeChange = (view) => {
    setViewMode(view);
    window.dispatchEvent(new CustomEvent('viewModeChanged', { detail: view }));
  };

  const handleKanbanSortChange = (sort) => {
    setKanbanSort(sort);
    window.dispatchEvent(new CustomEvent('kanbanSortChanged', { detail: sort }));
  };

  const handleOpenCustomize = () => {
    window.dispatchEvent(new CustomEvent('openCustomizeDialog'));
  };

  // إضافة عنصر للمفضلة
  const addToFavorites = async (item) => {
    // تحقق من عدم وجود العنصر مسبقاً
    if (favorites.some((f) => f.url === item.url)) {
      toast({ title: "العنصر موجود مسبقاً في المفضلة" });
      return;
    }

    const newFavorites = [...favorites, item];
    setFavorites(newFavorites);

    try {
      await base44.auth.updateMe({ sidebar_favorites: newFavorites });
      toast({ title: "✓ تمت الإضافة للمفضلة" });
    } catch (error) {
      console.error("Error saving favorites:", error);
    }
  };

  // إزالة عنصر من المفضلة
  const removeFromFavorites = async (url) => {
    const newFavorites = favorites.filter((f) => f.url !== url);
    setFavorites(newFavorites);

    try {
      await base44.auth.updateMe({ sidebar_favorites: newFavorites });
      toast({ title: "✓ تمت الإزالة من المفضلة" });
    } catch (error) {
      console.error("Error saving favorites:", error);
    }
  };

  // التحقق من وجود العنصر في المفضلة
  const isInFavorites = (url) => {
    return favorites.some((f) => f.url === url);
  };

  // إعادة ترتيب المفضلة بالسحب والإفلات
  const handleFavoritesDragEnd = async (result) => {
    if (!result.destination) return;

    const items = Array.from(favorites);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    setFavorites(items);

    try {
      await base44.auth.updateMe({ sidebar_favorites: items });
    } catch (error) {
      console.error("Error saving favorites order:", error);
    }
  };

  if (checkingApproval) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">جاري التحميل...</p>
        </div>
      </div>);

  }

  // Check if user is inactive or needs admin approval (excluding admins)
  if (user && user.role !== 'admin' && (user.is_active === false || user.admin_approved !== true)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 p-6" dir={dir}>
        <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl p-8 text-center">
          <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Clock className="w-10 h-10 text-amber-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            حسابك بانتظار التفعيل
          </h1>
          <p className="text-gray-600 mb-6 leading-relaxed">
            شكراً لتسجيلك! حسابك قيد المراجعة من قبل الإدارة. سيتم تفعيل حسابك قريباً وستتمكن من الوصول إلى النظام.
          </p>
          <div className="bg-blue-50 rounded-lg p-4 mb-6">
            <p className="text-sm text-blue-800">
              <span className="font-semibold">البريد الإلكتروني:</span> {user.email}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-lg hover:from-red-600 hover:to-red-700 transition-all duration-200 font-medium shadow-lg">
            
            <LogOut className="w-5 h-5" />
            <span>{t("nav.logout")}</span>
          </button>
        </div>
      </div>);

  }

  return (
    <SidebarProvider>
      <style>{`
        :root {
            --royal-blue: #1e3a8a;
            --gold: #d4af37;
            --light-gold: #f4e4b8;
            --dark-navy: #0f172a;
            --soft-gray: #f8fafc;
            --primary-color: #14b8a6;
          }
        
        * {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        }
        
        .gradient-bg {
          background: linear-gradient(135deg, var(--royal-blue) 0%, var(--dark-navy) 100%);
        }
        
        .gold-accent {
          color: var(--gold);
        }
        
        .hover-lift {
          transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        
        .hover-lift:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
        }

        .purple-icon {
          color: #9333ea;
        }
        
        .purple-active {
          background-color: #9333ea;
          color: white;
        }

        /* RTL Support */
        [data-sidebar] {
          right: 0 !important;
          left: auto !important;
          border: none !important;
        }

        [data-sidebar="sidebar"] {
          right: 0;
        }

        /* Remove all sidebar borders */
        .sidebar-no-border,
        .sidebar-no-border * {
          border: none !important;
        }

        /* Fix sidebar width transitions */
        .sidebar-wrapper {
          width: ${sidebarCollapsed ? '5rem' : 'fit-content'};
          min-width: ${sidebarCollapsed ? '5rem' : '14rem'};
          max-width: ${sidebarCollapsed ? '5rem' : '22rem'};
          transition: min-width 0.3s ease, max-width 0.3s ease;
        }

        /* تطبيق لون الهوية على العناصر */
        .primary-bg {
          background-color: var(--primary-color) !important;
        }
        .primary-bg-hover:hover {
          background-color: var(--primary-color) !important;
          opacity: 0.9;
        }
        .primary-border {
          border-color: var(--primary-color) !important;
        }
        .primary-text {
          color: var(--primary-color) !important;
        }

        /* أزرار الإجراءات - تطبيق لون الأزرار */
        .btn-primary,
        button.bg-gradient-to-r.from-blue-600,
        button.bg-gradient-to-r.from-teal-600,
        button.bg-gradient-to-r.from-green-600,
        button.bg-blue-600,
        button.bg-teal-600,
        button.bg-green-600,
        .bg-blue-600,
        .bg-teal-600,
        .bg-green-600 {
          background: var(--button-color) !important;
          border-color: var(--button-color) !important;
        }

        /* تطبيق لون ونص رأس الجدول */
        .table-header-bg,
        [class*="table-header-bg"] {
          background-color: var(--table-header-color) !important;
          color: var(--table-header-text-color) !important;
        }
        .table-header-bg *,
        [class*="table-header-bg"] * {
          color: var(--table-header-text-color) !important;
        }

        /* Mobile Safe Area Support */
        @supports (padding: env(safe-area-inset-top)) {
          .safe-area-top {
            padding-top: env(safe-area-inset-top);
          }
          .safe-area-bottom {
            padding-bottom: env(safe-area-inset-bottom);
          }
          .safe-area-right {
            padding-right: env(safe-area-inset-right);
          }
          .safe-area-left {
            padding-left: env(safe-area-inset-left);
          }
        }

        /* Prevent overscroll bounce on iOS */
        .no-overscroll {
          overscroll-behavior-y: none;
        }

        /* Mobile tap targets */
        @media (max-width: 768px) {
          button, a, [role="button"] {
            min-height: 44px;
            min-width: 44px;
          }

          input, select, textarea {
            font-size: 16px !important; /* Prevent zoom on iOS */
          }
        }

        button.bg-gradient-to-r.from-blue-600:hover,
        button.bg-gradient-to-r.from-teal-600:hover,
        button.bg-gradient-to-r.from-green-600:hover,
        button.bg-blue-600:hover,
        button.bg-teal-600:hover,
        button.bg-green-600:hover,
        .bg-blue-600:hover,
        .bg-teal-600:hover,
        .bg-green-600:hover {
          background: var(--button-color) !important;
          opacity: 0.85 !important;
        }

        /* تبويبات نشطة فقط - تطبيق لون التبويبات */
        button[role="tab"][data-state="active"],
        .tabs button[data-state="active"] {
          background-color: var(--active-tab-color) !important;
          color: white !important;
        }

        /* الروابط والعناصر التفاعلية */
        .text-blue-600,
        .text-teal-600,
        .text-green-600 {
          color: var(--primary-color) !important;
        }

        .hover\:bg-blue-50:hover,
        .hover\:bg-teal-50:hover,
        .hover\:bg-green-50:hover {
          background-color: color-mix(in srgb, var(--primary-color) 10%, white) !important;
        }
      `}</style>
      <div className="min-h-screen flex w-full bg-gray-50" dir={dir}>
        <aside className="sidebar-wrapper shrink-0 h-screen sticky top-0 relative z-40 hidden lg:block">
          {/* زر طي/فتح السايدبار - خارج السايدبار */}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="absolute -left-2.5 w-7 h-7 bg-white rounded-lg flex items-center justify-center shadow-lg hover:bg-gray-50 transition-all z-[9999] border-2"
            style={{ borderColor: 'var(--primary-color)', top: '21.75px' }}>
            
            {sidebarCollapsed ?
            <ChevronLeft className="w-4 h-4 font-bold" style={{ color: 'var(--primary-color)' }} /> :

            <ChevronRight className="w-4 h-4 font-bold" style={{ color: 'var(--primary-color)' }} />
            }
          </button>
          <div className={`h-full bg-white shadow-lg flex flex-col`}>
          <div className="p-4">

            {!sidebarCollapsed &&
              <div className="flex items-center gap-3 mb-4">
                {workspaceData.logo_url ?
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg overflow-hidden bg-white border">
                    <img
                    src={workspaceData.logo_url}
                    alt={workspaceData.system_name}
                    className="w-full h-full object-contain" />
                  
                  </div> :

                <div
                  className="w-10 h-10 bg-gradient-to-br rounded-xl flex items-center justify-center shadow-lg"
                  style={{
                    backgroundImage: `linear-gradient(to bottom right, ${workspaceData.primary_color}, ${workspaceData.primary_color}dd)`
                  }}>
                  
                    <FileText className="w-5 h-5 text-white" />
                  </div>
                }
                <div>
                  <h2 className="font-bold text-sm text-gray-900">{workspaceData.system_name}</h2>
                </div>
              </div>
              }

            {sidebarCollapsed &&
              <div className="flex justify-center mb-4">
                {workspaceData.logo_url ?
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg overflow-hidden bg-white border">
                    <img
                    src={workspaceData.logo_url}
                    alt={workspaceData.system_name}
                    className="w-full h-full object-contain" />
                  
                  </div> :

                <div
                  className="w-10 h-10 bg-gradient-to-br rounded-xl flex items-center justify-center shadow-lg"
                  style={{
                    backgroundImage: `linear-gradient(to bottom right, ${workspaceData.primary_color}, ${workspaceData.primary_color}dd)`
                  }}>
                  
                    <FileText className="w-5 h-5 text-white" />
                  </div>
                }
              </div>
              }

            {/* التبويبات */}
            {sidebarCollapsed ?
              <div className="flex flex-col gap-2 items-center">
                <button
                  onClick={() => {setActiveTab("main");setActiveSystem(null);}}
                  className={`w-10 h-10 flex items-center justify-center rounded-md text-sm font-medium transition-all ${
                  activeTab === "main" ?
                  "primary-bg text-white shadow-sm" :
                  "text-gray-500 hover:bg-gray-200"}`
                  }>
                  
                  <Home className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveTab("favorites")}
                  className={`w-10 h-10 flex items-center justify-center rounded-md text-sm font-medium transition-all ${
                  activeTab === "favorites" ?
                  "primary-bg text-white shadow-sm" :
                  "text-gray-500 hover:bg-gray-200"}`
                  }>
                  
                  <Star className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveTab("archive")}
                  className={`w-10 h-10 flex items-center justify-center rounded-md text-sm font-medium transition-all ${
                  activeTab === "archive" ?
                  "primary-bg text-white shadow-sm" :
                  "text-gray-500 hover:bg-gray-200"}`
                  }>
                  
                  <Archive className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveTab("settings")}
                  className={`w-10 h-10 flex items-center justify-center rounded-md text-sm font-medium transition-all ${
                  activeTab === "settings" ?
                  "primary-bg text-white shadow-sm" :
                  "text-gray-500 hover:bg-gray-200"}`
                  }>
                  
                  <Settings className="w-5 h-5" />
                </button>
              </div> :

              <div className="flex bg-gray-100 rounded-lg p-1 gap-1">
                <button
                  onClick={() => {setActiveTab("main");setActiveSystem(null);}}
                  className={`flex-1 flex items-center justify-center py-2.5 px-3 rounded-md text-sm font-medium transition-all ${
                  activeTab === "main" ?
                  "primary-bg text-white shadow-sm" :
                  "text-gray-500 hover:bg-gray-200"}`
                  }>
                  
                  <Home className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveTab("favorites")}
                  className={`flex-1 flex items-center justify-center py-2.5 px-3 rounded-md text-sm font-medium transition-all ${
                  activeTab === "favorites" ?
                  "primary-bg text-white shadow-sm" :
                  "text-gray-500 hover:bg-gray-200"}`
                  }>
                  
                  <Star className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveTab("archive")}
                  className={`flex-1 flex items-center justify-center py-2.5 px-3 rounded-md text-sm font-medium transition-all ${
                  activeTab === "archive" ?
                  "primary-bg text-white shadow-sm" :
                  "text-gray-500 hover:bg-gray-200"}`
                  }>
                  
                  <Archive className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveTab("settings")}
                  className={`flex-1 flex items-center justify-center py-2.5 px-3 rounded-md text-sm font-medium transition-all ${
                  activeTab === "settings" ?
                  "primary-bg text-white shadow-sm" :
                  "text-gray-500 hover:bg-gray-200"}`
                  }>
                  
                  <Settings className="w-5 h-5" />
                </button>
              </div>
              }
            </div>

          <div className="p-3 flex-1 overflow-y-auto">
            {/* عرض مؤشر تحميل أثناء جلب الصلاحيات */}
            {!permissionsLoaded && user?.role !== 'admin' &&
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-teal-600"></div>
              </div>
              }
            <nav className={!permissionsLoaded && user?.role !== 'admin' ? 'hidden' : ''}>
                  {activeTab === "main" ?
                <>
                      {/* زر العودة للقائمة الرئيسية */}
                      {activeSystem && !sidebarCollapsed &&
                  <div>
                          <button
                      onClick={() => setActiveSystem(null)}
                      className="w-full hover:bg-gray-50 transition-all duration-200 rounded-lg mb-3 flex items-center gap-2 px-2 py-2">
                      
                            <ArrowRight className="w-4 h-4 text-gray-500" />
                            <span className="font-medium text-sm text-gray-700">
                              {activeSystem === "approvals" ? t("nav.approvals_system") : activeSystem === "tasks" ? t("nav.tasks_system") : activeSystem === "signatures" ? t("nav.signatures_system") : activeSystem === "templates" ? t("nav.templates_system") : t("nav.card_wallet")}
                            </span>
                          </button>
                        </div>
                  }

                      {/* القائمة الرئيسية أو قائمة النظام */}
                      {!activeSystem ?
                  // عرض الأنظمة
                  systemsMenuItems.filter((item) => item.show).map((item) => {
                    const isActive = item.url && location.pathname === item.url;
                    return (
                      <div key={item.titleKey ? t(item.titleKey) : item.title} className="mb-1">
                              {item.isSystem ?
                        <button
                          onClick={() => setActiveSystem(item.systemKey)}
                          className={`w-full hover:bg-teal-50 transition-all duration-200 rounded-lg cursor-pointer flex items-center ${sidebarCollapsed ? 'justify-center' : ''} py-2.5 px-2`}>
                          
                                  <item.icon className="w-5 h-5 text-teal-600 shrink-0" />
                                  {!sidebarCollapsed && <span className="font-medium text-sm text-gray-700 mr-3">{item.titleKey ? t(item.titleKey) : item.title}</span>}
                                  {!sidebarCollapsed && <ChevronLeft className="w-4 h-4 text-gray-400 mr-auto" />}
                                </button> :

                        <Link
                          to={item.url}
                          className={`w-full hover:bg-teal-50 transition-all duration-200 rounded-lg flex items-center ${sidebarCollapsed ? 'justify-center' : ''} py-2.5 px-2 ${isActive ? 'bg-teal-50' : ''}`}>
                          
                                  <item.icon className={`w-5 h-5 shrink-0 text-teal-600`} />
                                  {!sidebarCollapsed && <span className={`font-medium text-sm mr-3 ${isActive ? 'text-teal-700' : 'text-gray-700'}`}>{item.titleKey ? t(item.titleKey) : item.title}</span>}
                                </Link>
                        }
                            </div>);

                  }) :
                  activeSystem === "approvals" ?
                  // عرض قائمة نظام الموافقات
                  approvalsSystemItems.filter((item) => item.show).map((item) => {
                    const isActive = location.pathname === item.url;
                    const inFavorites = isInFavorites(item.url);
                    return (
                      <div key={item.titleKey ? t(item.titleKey) : item.title} className="mb-1">
                              <ContextMenu>
                                <ContextMenuTrigger>
                                  <Link
                              to={item.url}
                              className={`w-full hover:bg-teal-50 transition-all duration-200 rounded-lg flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} py-2.5 ${isActive ? 'bg-teal-100 border-r-2 border-teal-500' : ''}`}>
                              
                                    <div className={`flex items-center ${sidebarCollapsed ? '' : 'gap-3'}`}>
                                     <item.icon className={`w-5 h-5 ${isActive ? 'text-teal-600' : 'text-teal-500'}`} />
                                     {!sidebarCollapsed && <span className={`font-medium text-sm ${isActive ? 'text-teal-700' : 'text-gray-700'}`}>{item.titleKey ? t(item.titleKey) : item.title}</span>}
                                    </div>
                                    </Link>
                                    </ContextMenuTrigger>
                                    <ContextMenuContent>
                                    {inFavorites ?
                                    <ContextMenuItem onClick={() => removeFromFavorites(item.url)} className="gap-2 text-red-600">
                                     <Star className="w-4 h-4 fill-current" />
                                     إزالة من المفضلة
                                    </ContextMenuItem> :

                                    <ContextMenuItem onClick={() => addToFavorites({ title: t(item.titleKey), titleKey: item.titleKey, url: item.url, icon: "FileText", system: "approvals" })} className="gap-2">
                                      <Star className="w-4 h-4" />
                                      إضافة للمفضلة
                                    </ContextMenuItem>
                            }
                                </ContextMenuContent>
                              </ContextMenu>
                            </div>);

                  }) :
                  activeSystem === "tasks" ?
                  // عرض قائمة نظام المهام
                  tasksSystemItems.filter((item) => item.show).map((item) => {
                    const isActive = location.pathname === item.url;
                    const inFavorites = isInFavorites(item.url);
                    return (
                      <div key={item.titleKey ? t(item.titleKey) : item.title} className="mb-1">
                              <ContextMenu>
                                <ContextMenuTrigger>
                                  <Link
                              to={item.url}
                              className={`w-full hover:bg-teal-50 transition-all duration-200 rounded-lg flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} py-2.5 ${isActive ? 'bg-teal-100 border-r-2 border-teal-500' : ''}`}>
                              
                                    <div className={`flex items-center ${sidebarCollapsed ? '' : 'gap-3'}`}>
                                     <item.icon className={`w-5 h-5 ${isActive ? 'text-teal-600' : 'text-teal-500'}`} />
                                     {!sidebarCollapsed && <span className={`font-medium text-sm ${isActive ? 'text-teal-700' : 'text-gray-700'}`}>{item.titleKey ? t(item.titleKey) : item.title}</span>}
                                    </div>
                                    </Link>
                                    </ContextMenuTrigger>
                                    <ContextMenuContent>
                                    {inFavorites ?
                                    <ContextMenuItem onClick={() => removeFromFavorites(item.url)} className="gap-2 text-red-600">
                                     <Star className="w-4 h-4 fill-current" />
                                     إزالة من المفضلة
                                    </ContextMenuItem> :

                                    <ContextMenuItem onClick={() => addToFavorites({ title: t(item.titleKey), titleKey: item.titleKey, url: item.url, icon: "CheckSquare", system: "tasks" })} className="gap-2">
                                      <Star className="w-4 h-4" />
                                      إضافة للمفضلة
                                    </ContextMenuItem>
                            }
                                </ContextMenuContent>
                              </ContextMenu>
                            </div>);

                  }) :
                  activeSystem === "signatures" ?
                  // عرض قائمة نظام التوقيعات
                  signaturesSystemItems.filter((item) => item.show).map((item) => {
                    const isActive = location.pathname === item.url;
                    return (
                      <div key={item.titleKey ? t(item.titleKey) : item.title} className="mb-1">
                        <Link
                          to={item.url}
                          className={`w-full hover:bg-teal-50 transition-all duration-200 rounded-lg flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} py-2.5 ${isActive ? 'bg-teal-100 border-r-2 border-teal-500' : ''}`}>
                          <div className={`flex items-center ${sidebarCollapsed ? '' : 'gap-3'}`}>
                            <item.icon className={`w-5 h-5 ${isActive ? 'text-teal-600' : 'text-teal-500'}`} />
                            {!sidebarCollapsed && <span className={`font-medium text-sm ${isActive ? 'text-teal-700' : 'text-gray-700'}`}>{item.titleKey ? t(item.titleKey) : item.title}</span>}
                          </div>
                        </Link>
                      </div>);
                  }) :
                  activeSystem === "templates" ?
                  // عرض قائمة نظام النماذج والقوالب
                  templatesSystemItems.filter((item) => item.show).map((item) => {
                    const isActive = location.pathname === item.url;
                    return (
                      <div key={item.titleKey ? t(item.titleKey) : item.title} className="mb-1">
                        <Link
                          to={item.url}
                          className={`w-full hover:bg-teal-50 transition-all duration-200 rounded-lg flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} py-2.5 ${isActive ? 'bg-teal-100 border-r-2 border-teal-500' : ''}`}>
                          <div className={`flex items-center ${sidebarCollapsed ? '' : 'gap-3'}`}>
                            <item.icon className={`w-5 h-5 ${isActive ? 'text-teal-600' : 'text-teal-500'}`} />
                            {!sidebarCollapsed && <span className={`font-medium text-sm ${isActive ? 'text-teal-700' : 'text-gray-700'}`}>{item.titleKey ? t(item.titleKey) : item.title}</span>}
                          </div>
                        </Link>
                      </div>);
                  }) :
                  activeSystem === "card_wallet" ?
                  // عرض قائمة محفظة البطاقات (صفحات منفصلة)
                  cardWalletSystemItems.filter((item) => item.show).map((item) => {
                    const activeTabParam = new URLSearchParams(location.search).get("tab");
                    const isActive = location.pathname.includes('/CardWallet') && activeTabParam === item.tabKey;
                    return (
                      <div key={item.titleKey ? t(item.titleKey) : item.title} className="mb-1">
                        <Link
                          to={item.url}
                          className={`w-full hover:bg-teal-50 transition-all duration-200 rounded-lg flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} py-2.5 ${isActive ? 'bg-teal-100 border-r-2 border-teal-500' : ''}`}>
                          <div className={`flex items-center ${sidebarCollapsed ? '' : 'gap-3'}`}>
                            <item.icon className={`w-5 h-5 ${isActive ? 'text-teal-600' : 'text-teal-500'}`} />
                            {!sidebarCollapsed && <span className={`font-medium text-sm ${isActive ? 'text-teal-700' : 'text-gray-700'}`}>{item.titleKey ? t(item.titleKey) : item.title}</span>}
                          </div>
                        </Link>
                      </div>);
                  }) :
                  null}
                    </> :
                activeTab === "archive" ?
                // تبويب الأرشيف - محفظة البطاقات
                <div className="mb-1">
                      <Link
                    to={createPageUrl("CardWallet")}
                    className={`w-full hover:bg-teal-50 transition-all duration-200 rounded-lg flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} py-2.5 ${location.pathname.includes('/CardWallet') ? 'bg-teal-100 border-r-2 border-teal-500' : ''}`}>
                    
                        <div className={`flex items-center ${sidebarCollapsed ? '' : 'gap-3'}`}>
                          <Archive className={`w-5 h-5 ${location.pathname.includes('/CardWallet') ? 'text-teal-600' : 'text-teal-500'}`} />
                          {!sidebarCollapsed && <span className={`font-medium text-sm ${location.pathname.includes('/CardWallet') ? 'text-teal-700' : 'text-gray-700'}`}>{t("nav.card_wallet")}</span>}
                        </div>
                      </Link>
                    </div> :
                activeTab === "settings" ?
                settingsNavigationItems.filter((item) => item.show).map((item) => {
                  const currentTab = new URLSearchParams(window.location.search).get("tab") || "general";
                  const itemTab = new URL(item.url, window.location.origin).searchParams.get("tab");
                  const isActive = location.pathname.includes('/Settings') && currentTab === itemTab;
                  return (
                    <div key={item.titleKey ? t(item.titleKey) : item.title} className="mb-1">
                          <Link
                        to={item.url}
                        className={`w-full hover:bg-teal-50 transition-all duration-200 rounded-lg flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} py-2.5 ${isActive ? 'bg-teal-100 border-r-2 border-teal-500' : ''}`}>
                        
                            <div className={`flex items-center ${sidebarCollapsed ? '' : 'gap-3'}`}>
                              <item.icon className={`w-5 h-5 ${isActive ? '' : ''}`} style={{ color: 'var(--primary-color)' }} />
                              {!sidebarCollapsed && <span className={`font-medium text-sm ${isActive ? 'text-teal-700' : 'text-gray-700'}`}>{item.titleKey ? t(item.titleKey) : item.title}</span>}
                            </div>
                          </Link>
                        </div>);

                }) :
                activeTab === "favorites" ?
                // تبويب المفضلة
                favorites.length === 0 ?
                <div className="text-center text-gray-500 py-8">
                        <Star className={`mx-auto mb-3 text-gray-300 ${sidebarCollapsed ? 'w-8 h-8' : 'w-12 h-12'}`} />
                        {!sidebarCollapsed && <p className="text-sm">لا توجد عناصر مفضلة</p>}
                        {!sidebarCollapsed && <p className="text-xs text-gray-400 mt-2">انقر بزر الفأرة الأيمن على أي صفحة داخل الأنظمة لإضافتها</p>}
                      </div> :

                <DragDropContext onDragEnd={handleFavoritesDragEnd}>
                        <Droppable droppableId="favorites-list">
                          {(provided) =>
                    <div ref={provided.innerRef} {...provided.droppableProps}>
                              {favorites.map((item, index) => {
                        const isActive = location.pathname === item.url || location.pathname + location.search === item.url;
                        const IconComponent = item.icon === "FileText" ? FileText : item.icon === "CheckSquare" ? CheckSquare : Star;
                        return (
                          <Draggable key={item.url} draggableId={item.url} index={index}>
                                    {(provided, snapshot) =>
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className={`mb-1 ${snapshot.isDragging ? 'opacity-80' : ''}`}>
                              
                                        <ContextMenu>
                                          <ContextMenuTrigger>
                                            <Link
                                    to={item.url}
                                    className={`w-full hover:bg-amber-50 transition-all duration-200 rounded-lg flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} py-2.5 ${isActive ? 'bg-amber-100 border-r-2 border-amber-500' : ''} ${snapshot.isDragging ? 'bg-amber-50 shadow-lg' : ''}`}>
                                    
                                              <div className={`flex items-center ${sidebarCollapsed ? '' : 'gap-3'}`}>
                                                <IconComponent className={`w-5 h-5 ${isActive ? 'text-amber-600' : 'text-amber-500'}`} />
                                                {!sidebarCollapsed && <span className={`font-medium text-sm ${isActive ? 'text-amber-700' : 'text-gray-700'}`}>{item.titleKey ? t(item.titleKey) : item.title}</span>}
                                              </div>
                                              {!sidebarCollapsed && <Star className="w-4 h-4 text-amber-400 fill-amber-400" />}
                                            </Link>
                                          </ContextMenuTrigger>
                                          <ContextMenuContent>
                                            <ContextMenuItem onClick={() => removeFromFavorites(item.url)} className="gap-2 text-red-600">
                                              <Star className="w-4 h-4 fill-current" />
                                              إزالة من المفضلة
                                            </ContextMenuItem>
                                          </ContextMenuContent>
                                        </ContextMenu>
                                      </div>
                            }
                                  </Draggable>);

                      })}
                              {provided.placeholder}
                            </div>
                    }
                        </Droppable>
                      </DragDropContext> :

                activeTab === "archive" ?
                <div className="mb-1">
                      <Link
                    to={createPageUrl("CardWallet")}
                    className={`w-full hover:bg-teal-50 transition-all duration-200 rounded-lg flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} py-2.5 ${location.pathname.includes('/CardWallet') ? 'bg-teal-100 border-r-2 border-teal-500' : ''}`}>
                    
                        <div className={`flex items-center ${sidebarCollapsed ? '' : 'gap-3'}`}>
                          <Archive className={`w-5 h-5 ${location.pathname.includes('/CardWallet') ? 'text-teal-600' : 'text-teal-500'}`} />
                          {!sidebarCollapsed && <span className={`font-medium text-sm ${location.pathname.includes('/CardWallet') ? 'text-teal-700' : 'text-gray-700'}`}>{t("nav.card_wallet")}</span>}
                        </div>
                      </Link>
                    </div> :
                null}
                  </nav>
                  </div>

          




            
          </div>
        </aside>

        <main className="flex-1 flex flex-col min-w-0 pb-0 md:pb-0 min-h-screen" style={{ overflow: 'visible' }}>
          {/* Mobile Header - shows on mobile only */}
          <MobileHeader
            currentPageName={currentPageName}
            onNotesClick={(user?.role === 'admin' || hasPermission('can_access_notes')) ? () => setShowNotesPanel(true) : undefined}
          />

          {/* Desktop Header - hidden on mobile */}
          <header className="hidden lg:block bg-white border-b border-gray-200 px-3 md:px-6 shadow-sm sticky z-50" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)', paddingBottom: '12px' }}>
            <div className="space-y-3">
              {/* الصف الأول */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 md:gap-4">
                  <SidebarTrigger className="lg:hidden hover:bg-gray-100 dark:hover:bg-gray-700 p-2 rounded-lg transition-colors duration-200 select-none touch-manipulation" />

                  {/* Import HeaderContent component */}
                  <HeaderContent
                    currentPageName={currentPageName}
                    location={location}
                    canAccessSystem={canAccessSystem}
                    hasPermission={hasPermission}
                    taskPriorities={taskPriorities}
                    permissionsLoaded={permissionsLoaded}
                    viewMode={viewMode}
                    handleViewModeChange={handleViewModeChange}
                    handleSetDefaultView={handleSetDefaultView}
                    handleOpenCustomize={handleOpenCustomize}
                    kanbanSort={kanbanSort}
                    onKanbanSortChange={handleKanbanSortChange} />
                  
                </div>

                <TooltipProvider>
                  <div className="flex items-center gap-2 md:gap-3">
                    {/* Notes Button */}
                    {(user?.role === 'admin' || hasPermission('can_access_notes')) && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setShowNotesPanel(true)}
                          onContextMenu={async (e) => {
                            e.preventDefault();
                            try {
                              const currentNotes = await base44.entities.Note.filter({ created_by: user.email }, '-updated_date');
                              // ابحث عن ملاحظة فارغة موجودة (بلا عنوان وبلا محتوى)
                              const emptyNote = currentNotes.find(n =>
                                !n.parent_id &&
                                (!n.title || n.title.trim() === '') &&
                                (!n.content || n.content.length === 0)
                              );
                              let targetId;
                              if (emptyNote) {
                                targetId = emptyNote.id;
                              } else {
                                const newNote = await base44.entities.Note.create({
                                  title: '',
                                  icon: '📄',
                                  content: [],
                                  parent_id: null,
                                  order: currentNotes.filter(n => !n.parent_id).length,
                                });
                                targetId = newNote.id;
                              }
                              setShowNotesPanel(true);
                              setTimeout(() => {
                                window.dispatchEvent(new CustomEvent('openNoteById', { detail: { id: targetId, focusTitle: true } }));
                              }, 300);
                            } catch {}
                          }}
                          className="relative border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 h-12 w-12 select-none touch-manipulation"
                          title={t("nav.my_notes")}
                        >
                          <NotebookPen className="w-5 h-5 text-gray-600" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent><p>{t("nav.my_notes")}</p></TooltipContent>
                    </Tooltip>
                    )}

                    {/* Language Toggle */}
                    <LanguageToggle compact />

                    {/* Notifications Dropdown */}
                    <NotificationsDropdown user={user} />

                    {/* Assigned Tasks Button */}
                    {canAccessSystem('tasks') &&
                    <Tooltip>
                        <TooltipTrigger asChild>
                              <Button
                            variant="outline"
                            size="icon"
                            onClick={() => navigate(createPageUrl("TasksList") + "?myTasksFilter=assigned_to_me")}
                            className="relative border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 h-12 w-12 select-none touch-manipulation">
                            
                              <CheckSquare className="w-5 h-5 text-gray-600" />
                              {assignedTasksCount > 0 &&
                            <Badge className="absolute -top-2 -right-2 h-5 min-w-5 flex items-center justify-center bg-blue-500 text-white text-xs px-1.5 rounded-full">
                                  {assignedTasksCount}
                                </Badge>
                            }
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{t("nav.assigned_tasks")}</p>
                        </TooltipContent>
                      </Tooltip>
                    }

                    {/* Pending Approvals Button */}
                    {canAccessSystem('approvals') &&
                    <Tooltip>
                          <TooltipTrigger asChild>
                            <Link to={createPageUrl("Requests") + "?assignedToMe=true"}>
                              <Button
                            variant="outline"
                            size="icon"
                            className="relative border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 h-12 w-12 select-none touch-manipulation">
                            
                              <FileText className="w-5 h-5 text-gray-600" />
                              {pendingApprovalsCount > 0 &&
                            <Badge className="absolute -top-2 -right-2 h-5 min-w-5 flex items-center justify-center bg-red-500 text-white text-xs px-1.5 rounded-full">
                                  {pendingApprovalsCount}
                                </Badge>
                            }
                            </Button>
                          </Link>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{t("nav.pending_approvals")}</p>
                        </TooltipContent>
                      </Tooltip>
                    }



                {/* User Info Dropdown */}
                <Tooltip>
                <TooltipTrigger asChild>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2 md:gap-3 px-2 md:px-4 h-12 bg-white rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors select-none touch-manipulation">
                      <div className="hidden lg:block text-right">
                            <p className="font-semibold text-gray-900 text-sm leading-tight">
                              {getUserDisplayName(user)}
                            </p>
                            <p className="text-xs text-gray-500 leading-tight">{user?.email}</p>
                          </div>
                          <div className="w-9 h-9 md:w-10 md:h-10 gradient-bg rounded-full flex items-center justify-center overflow-hidden">
                            {user?.profile_image ?
                                <img
                                  src={user.profile_image}
                                  alt={getUserDisplayName(user)}
                                  className="w-full h-full object-cover" /> :


                                <span className="text-white font-bold text-sm">
                                {getUserDisplayName(user).charAt(0) || 'م'}
                              </span>
                                }
                          </div>
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        <div className="px-2 py-2">
                          <p className="font-semibold text-gray-900">{getUserDisplayName(user)}</p>
                          <p className="text-xs text-gray-500">{user?.email}</p>
                        </div>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={handleLogout} className="text-red-600 cursor-pointer">
                          <LogOut className="w-4 h-4 ml-2" />
                          {t("nav.logout")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{t("nav.profile_tooltip")}</p>
                  </TooltipContent>
                </Tooltip>
                </div>
                </TooltipProvider>
                </div>

                {/* الصف الثاني - أزرار الفلترة وطريقة العرض (فقط في صفحة المهام والطلبات) */}
                {canAccessSystem('tasks') && currentPageName === "TasksList" &&
              <div className="flex items-center justify-between gap-3 overflow-x-auto pb-2">
                    {/* أزرار الفلترة */}
                    <div className="flex items-center gap-3 flex-nowrap">
                      {/* Select All Checkbox */}
                      <div id="tasks-select-all-container"></div>

                      {/* New Task Button */}
                      <Button
                    onClick={() => setShowNewTaskPanel(true)}
                    className="btn-primary hover:opacity-90 shadow-lg h-10 text-white select-none touch-manipulation">
                    
                        <Plus className="w-5 h-5 ml-2" />
                        {t("nav.new_task")}
                      </Button>

                      {/* Bulk Actions Button */}
                      <div id="tasks-bulk-actions-container"></div>

                      {/* My Tasks Filter Buttons */}
                      <MyTasksFilterButtons />

                      </div>

                    {/* أزرار طريقة العرض */}
                    <div className="flex items-center gap-2 md:gap-3 flex-nowrap">
                {/* Actions Dropdown - يمين مبدّل العرض */}
                <TasksActionsDropdown
                    taskPriorities={taskPriorities}
                    kanbanSort={kanbanSort}
                    onKanbanSortChange={handleKanbanSortChange} />

                {/* Filter Button */}
                <Button
                  onClick={() => window.dispatchEvent(new CustomEvent('openTasksFilter'))}
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 border-blue-300 text-blue-700 hover:bg-blue-50"
                  title="تصفية"
                >
                  <Filter className="w-4 h-4" />
                </Button>

                {/* View Mode Buttons */}
                <ViewModeButtons
                    viewMode={viewMode}
                    defaultView={defaultView}
                    onViewChange={handleViewModeChange}
                    onSetDefault={handleSetDefaultView} />

                {/* زر تحميل مهام أقدم - يُرسم من TasksList */}
                <div id="tasks-load-more-container"></div>

                </div>
                </div>
              }

                {/* الصف الثاني - زر العودة في صفحة طلب جديد */}
                {canAccessSystem('approvals') && currentPageName === "NewRequest" &&
              <div className="flex items-center gap-3">
                    <Button
                  onClick={() => window.dispatchEvent(new Event('newRequestBackButton'))}
                  variant="outline"
                  className="h-10">
                  
                      <ArrowRight className="w-5 h-5 ml-2" />
                      عودة
                    </Button>
                  </div>
              }

                {/* الصف الثاني - أزرار تفاصيل الطلب */}
                {canAccessSystem('approvals') && currentPageName === "RequestDetails" &&
              <div className="flex items-center gap-3">
                    <Button
                  onClick={() => window.dispatchEvent(new Event('printRequest'))}
                  variant="outline"
                  className="h-10 border-blue-300 text-blue-700 hover:bg-blue-50 select-none touch-manipulation min-h-[44px]"
                  style={{ fontSize: '14px' }}>
                  
                      <Printer className="w-5 h-5 ml-2" />
                      طباعة
                    </Button>
                  </div>
              }

                {/* الصف الثاني - أزرار إعدادات أنواع الموافقات */}
                {currentPageName === "Settings" && new URLSearchParams(location.search).get("tab") === "approvals" &&
              <div className="flex items-center gap-3" id="approvals-settings-buttons-container">
                    {/* Buttons will be injected here based on active sub-tab */}
                  </div>
              }

                {/* الصف الثاني - أزرار الطلبات المتكررة */}
                {canAccessSystem('approvals') && currentPageName === "RecurringRequests" && permissionsLoaded &&
              <RecurringRequestsButtons
                hasPermission={hasPermission} />

              }

                {/* الصف الثاني - أزرار المهام الآلية */}
                {canAccessSystem('tasks') && currentPageName === "RecurringTasks" &&
              <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-1">
                      <Link to={createPageUrl("NewTask") + "?recurring=true"}>
                        <Button className="btn-primary hover:opacity-90 shadow-lg h-10 text-white">
                          <Plus className="w-5 h-5 ml-2" />
                          إضافة مهمة آلية جديدة
                        </Button>
                      </Link>
                    </div>
                  </div>
              }

                {/* الصف الثاني - أزرار الطلبات */}
                {canAccessSystem('approvals') && currentPageName === "Requests" &&
              <div className="flex items-center justify-between gap-3 flex-wrap">
                    {/* أزرار الفلترة */}
                    <div className="flex items-center gap-3 flex-1">
                      {/* زر التحديد للحذف - للأدمن فقط */}
                      <div id="requests-select-btn-container"></div>

                      {/* New Request Button */}
                      {hasPermission('create_request') &&
                  <Link to={createPageUrl("NewRequest")}>
                          <Button className="btn-primary hover:opacity-90 shadow-lg h-10 text-white select-none touch-manipulation">
                            <Plus className="w-5 h-5 ml-2" />
                            طلب جديد
                          </Button>
                        </Link>
                  }

                      </div>

                      {/* أزرار طريقة العرض والتصفية والتصدير */}
                      <div className="flex items-center gap-2 md:gap-3 flex-wrap">
                        {/* Export Button */}
                        {canExportRequests && hasPermission('export_requests') &&
                  <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="outline" className="h-10">
                                <Download className="w-5 h-5 ml-2" />
                                تصدير
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                        onClick={() => window.dispatchEvent(new CustomEvent('exportRequests', { detail: 'excel' }))}
                        className="gap-2">
                        
                                <FileSpreadsheet className="w-4 h-4 text-green-600" />
                                Excel تصدير إلى
                              </DropdownMenuItem>
                              <DropdownMenuSub>
                                <DropdownMenuSubTrigger className="gap-2">
                                  <FileText className="w-4 h-4 text-red-600" />
                                  PDF / طباعة
                                </DropdownMenuSubTrigger>
                                <DropdownMenuSubContent>
                                  <DropdownMenuItem
                            onClick={() => window.dispatchEvent(new CustomEvent('exportRequests', { detail: { format: 'pdf', printMode: 'summary' } }))}>
                            
                                    طباعة تقرير ملخص
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                            onClick={() => window.dispatchEvent(new CustomEvent('exportRequests', { detail: { format: 'pdf', printMode: 'detailed' } }))}>
                            
                                    طباعة تفصيلية (كل طلب بصفحة)
                                  </DropdownMenuItem>
                                </DropdownMenuSubContent>
                              </DropdownMenuSub>
                            </DropdownMenuContent>
                          </DropdownMenu>
                  }

                        {/* Filter Button */}
                        {hasPermission('requests_filter') &&
                  <Button
                    onClick={() => window.dispatchEvent(new CustomEvent('openRequestsFilter'))}
                    variant="outline"
                    className="relative h-10 border-blue-300 text-blue-700 hover:bg-blue-50">
                    
                            <Filter className="w-5 h-5 ml-2" />
                            تصفية
                          </Button>
                  }

                      {/* أزرار طريقة العرض */}
                      {(hasPermission('requests_view_kanban') || hasPermission('requests_view_list') || hasPermission('requests_view_table')) &&
                  <div className="flex gap-1 border rounded-lg p-1 bg-gray-50">
                          {hasPermission('requests_view_kanban') &&
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => window.dispatchEvent(new CustomEvent('changeRequestsView', { detail: 'kanban' }))}
                      className="w-9 h-9 hover:bg-gray-100"
                      title="كانبان">
                      
                              <LayoutGrid className="w-4 h-4" />
                            </Button>
                    }
                          {hasPermission('requests_view_list') &&
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => window.dispatchEvent(new CustomEvent('changeRequestsView', { detail: 'list' }))}
                      className="w-9 h-9 hover:bg-gray-100"
                      title="قائمة">
                      
                              <List className="w-4 h-4" />
                            </Button>
                    }
                          {hasPermission('requests_view_table') &&
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => window.dispatchEvent(new CustomEvent('changeRequestsView', { detail: 'table' }))}
                      className="w-9 h-9 hover:bg-gray-100"
                      title="جدول">
                      
                              <Table2 className="w-4 h-4" />
                            </Button>
                    }
                        </div>
                  }

                    {/* زر التخصيص */}
                    {hasPermission('requests_customize') &&
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleOpenCustomize}
                    className="w-9 h-9 hover:bg-gray-100"
                    title="تخصيص">
                    
                        <Settings2 className="w-4 h-4" />
                      </Button>
                  }
                    </div>
                    </div>
              }
                    </div>
                    </header>

          <PullToRefresh>
            {/* على الجوال: padding سفلي = ارتفاع الشريط (60px) + safe-area-inset-bottom */}
            <div className="bg-gray-50" style={{ paddingBottom: 'calc(60px + env(safe-area-inset-bottom, 0px))', overflow: 'visible' }}>
              <div className="safe-area-right safe-area-left" style={{ overflow: 'visible' }}>
                <PageTransition>
                  {children}
                </PageTransition>
              </div>
            </div>
          </PullToRefresh>
          </main>
        </div>

        {/* Mobile Bottom Tab Bar - fixed positioning خارج flex container */}
        <MobileTabBar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab !== "main") {
              setActiveSystem(null);
            }
          }}
          activeSystem={activeSystem}
          onSystemChange={setActiveSystem}
          systemsMenuItems={systemsMenuItems}
          approvalsSystemItems={approvalsSystemItems}
          tasksSystemItems={tasksSystemItems}
          templatesSystemItems={templatesSystemItems}
          cardWalletSystemItems={cardWalletSystemItems}
          signaturesSystemItems={signaturesSystemItems}
          settingsNavigationItems={settingsNavigationItems}
          favorites={favorites}
          canAccessSettings={canAccessSettings}
          onRemoveFromFavorites={removeFromFavorites}
          pendingApprovalsCount={pendingApprovalsCount}
          assignedTasksCount={assignedTasksCount} />

        <Toaster />

        {/* New Task Slide Panel */}
        <NewTaskSlidePanel
          key={newTaskInitialData?.inbox_item_id || 'default'}
          open={showNewTaskPanel}
          onOpenChange={(open) => {
            setShowNewTaskPanel(open);
            if (!open) setNewTaskInitialData(null);
          }}
          currentUser={user}
          initialData={newTaskInitialData}
          onCreated={(task) => {
            window.dispatchEvent(new CustomEvent('refreshTasks'));
            // ربط عنصر الوارد بالمهمة المنشأة وتحديث حالته
            if (newTaskInitialData?.inbox_item_id && task?.id) {
              base44.entities.Inbox.update(newTaskInitialData.inbox_item_id, {
                status: "converted",
                linked_task_id: task.id,
                linked_task_number: task.task_number,
              }).then(() => {
                // تسجيل التحويل في سجل الوارد
                addInboxHistory(newTaskInitialData.inbox_item_id, {
                  action: "converted",
                  label: "تحويل لمهمة",
                  details: `رقم المهمة: ${task.task_number}`,
                }, user);
                window.dispatchEvent(new CustomEvent('refreshInbox'));
              }).catch(() => {});
            }
            setNewTaskInitialData(null);
          }} />

        {/* Notes Slide Panel */}
        <NotesSlidePanel
          open={showNotesPanel}
          onOpenChange={setShowNotesPanel}
          user={user} />

        {/* Scroll To Top Button */}
        <ScrollToTopButton />

        {/* Browser Notifications for Tasks */}
        <TaskBrowserNotifications user={user} />

      </SidebarProvider>);

}