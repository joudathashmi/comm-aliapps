import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Search,
  Plus,
  Filter,
  Calendar,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Users,
  ListTodo,
  LayoutGrid,
  List,
  Table2,
  Check,
  CalendarDays,
  GanttChart,
  Settings2,
  MapPin,
  Link as LinkIcon,
  Paperclip,
  Percent,
  MessageSquare,
  GitBranch,
  CornerDownRight,
  Focus,
  Bell,
  Upload,
  Download,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { formatDateTime, getDueDateStatus } from "@/components/utils/dateHelpers";
import { playTone } from "@/components/settings/NotificationSettingsTab";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { useToast } from "@/components/ui/use-toast";
import TasksCalendarView from "@/components/tasks/TasksCalendarView";
import TasksGanttView from "@/components/tasks/TasksGanttView";
import TasksFilterSidebar from "@/components/tasks/TasksFilterSidebar";
import TasksCustomizeDialog, { ADDITIONAL_FIELDS, DEFAULT_SETTINGS, DEFAULT_SUBTASK_SETTINGS, DEFAULT_INBOX_SETTINGS } from "@/components/tasks/TasksCustomizeDialog";
import KanbanTreeView from "@/components/tasks/KanbanTreeView";
import FocusModeSelectionOverlay from "@/components/tasks/FocusModeSelectionOverlay";
import WorkloadViewMode from "@/components/tasks/WorkloadViewMode";
import FocusModeExitDialog from "@/components/tasks/FocusModeExitDialog";
import MobileTasksControls from "@/components/tasks/MobileTasksControls";
import { applyTeamFilter } from "@/components/tasks/taskTeamFilter";
import { canUserViewTask } from "@/components/tasks/taskVisibilityFilter";

const taskTypeLabels = {
  individual: "فردية",
  multi_parallel: "متعددة متوازية",
  multi_sequential: "متعددة متسلسلة",
};

// حجم الصفحة لتقسيم تحميل المهام (Pagination - تحميل المزيد)
const TASKS_PAGE_SIZE = 300;

export default function TasksList() {
  const queryClient = useQueryClient();
  const location = useLocation(); // يجبر React على إعادة الرسم عند تغيير الـ URL
  
  // قراءة جميع الفلاتر من الـ URL مباشرةً عبر location.search (reactive مع useLocation)
  const urlParams = new URLSearchParams(location.search);
  const searchTerm = urlParams.get("search") || "";
  const myTasksFilter = urlParams.get("myTasksFilter") || "";
  const assignedToUserIds = (() => {
    const ids = urlParams.get("assignedToUserIds");
    return ids ? ids.split(',') : [];
  })();
  const teamFilterType = urlParams.get("teamFilterType") || null;
  const classificationFilter = urlParams.get("classificationFilter") || null;
  const showSubTasks = urlParams.get("showSubTasks") === "true";
  const sortByPriority = urlParams.get("sortByPriority") === "true";
  const commentsFilter = urlParams.get("commentsFilter") || "all"; // all | unread | read
  const unreadSubFilter = urlParams.get("unreadSubFilter") || "all"; // all | assigned_to_me | personal | team
  const isFocusModeFromUrl = urlParams.get("focusMode");
  const showInbox = urlParams.get("showInbox") !== "false";
  const showCalendar = urlParams.get("showCalendar") === "true";
  const [showFilterSidebar, setShowFilterSidebar] = useState(false);
  const [isFocusModeActive, setIsFocusModeActive] = useState(() => {
    const saved = localStorage.getItem('tasks_focus_mode');
    return saved === 'true';
  });
  const [showCustomizeDialog, setShowCustomizeDialog] = useState(false);
  const [kanbanSort, setKanbanSort] = useState({ type: "created_date", direction: "desc" });
  const [manualOrder, setManualOrder] = useState({}); // { statusId: [taskId, ...] }
  const [cardSettings, setCardSettings] = useState(DEFAULT_SETTINGS);
  const [subtaskCardSettings, setSubtaskCardSettings] = useState(DEFAULT_SUBTASK_SETTINGS);
  const [inboxCardSettings, setInboxCardSettings] = useState(DEFAULT_INBOX_SETTINGS);
  const [isLoadingSettings, setIsLoadingSettings] = useState(true);
  const [taskSettings, setTaskSettings] = useState(null);
  const [advancedFilters, setAdvancedFilters] = useState({
  statuses: [],
  priorities: [],
  assigneeId: "all",
  assignerId: "all",
  createdDateFrom: "",
  createdDateTo: "",
  startDateFrom: "",
  startDateTo: "",
  dueDateFrom: "",
  dueDateTo: "",
  taskType: "all",
  taskClassification: "all",
  hasAttachments: "all",
  });
  const [viewMode, setViewMode] = useState(() => {
    return "kanban";
  });
  const [defaultView, setDefaultView] = useState("kanban");

  const [showFocusSelection, setShowFocusSelection] = useState(false);
  const [showFocusExitDialog, setShowFocusExitDialog] = useState(false);
  const [selectedFocusTasks, setSelectedFocusTasks] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  
  const { toast } = useToast();

  const [currentUser, setCurrentUser] = useState(null);
  const currentUserRef = React.useRef(null);
  const myEmailsRef = React.useRef([]);
  React.useEffect(() => { currentUserRef.current = currentUser; }, [currentUser]);
  const [allUsers, setAllUsers] = useState([]);
  const [permissionGroups, setPermissionGroups] = useState([]);
  const [allowedUserIdsForTasks, setAllowedUserIdsForTasks] = useState([]);
  const [allowedUserIdsAssigned, setAllowedUserIdsAssigned] = useState([]); // IDs لصلاحية "مهام أُسندت إليه"
  const [allowedUserIdsPersonal, setAllowedUserIdsPersonal] = useState([]); // IDs لصلاحية "مهام شخصية"
  const [allowedUserIdsCreatedAssigned, setAllowedUserIdsCreatedAssigned] = useState([]); // IDs لصلاحية "مهام أنشأها وأسندها"
  const [taskPermissions, setTaskPermissions] = useState({
    view_tasks_created_by_user_assigned: false,
    view_tasks_created_by_user_personal: false,
    view_tasks_assigned_to_user: false,
  });

  const [tasks, setTasks] = useState([]);
  const [taskStatuses, setTaskStatuses] = useState([]);
  const [taskPriorities, setTaskPriorities] = useState([]);
  const [users, setUsers] = useState([]);
  const [taskComments, setTaskComments] = useState([]);
  const [inboxItems, setInboxItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreTasks, setHasMoreTasks] = useState(true);

  const bulkDeleteMutation = useMutation({
    mutationFn: async ({ deletableIds, skippedCount }) => {
      // تنظيف رابط الوارد للمهام المحذوفة قبل الحذف
      try {
        // $in غير مدعوم — نجلب لكل مهمة على حدة
        const linkedInbox = [];
        for (const tid of deletableIds) {
          try {
            const items = await base44.entities.Inbox.filter({ linked_task_id: tid });
            linkedInbox.push(...items);
          } catch {}
        }
        if (linkedInbox.length > 0) {
          await Promise.all(linkedInbox.map(item =>
            base44.entities.Inbox.update(item.id, {
              status: "read",
              linked_task_id: null,
              linked_task_number: null,
            })
          ));
        }
      } catch (e) {
        console.error("Error clearing inbox links on delete:", e);
      }
      await Promise.all(deletableIds.map(id => base44.entities.Task.delete(id)));
      return { deletedCount: deletableIds.length, skippedCount };
    },
    onSuccess: (result, variables) => {
      setTasks(prevTasks => prevTasks.filter(t => !variables.deletableIds.includes(t.id)));
      setSelectedTaskIds([]);
      // تحديث الوارد محلياً وإرسال حدث التحديث
      setInboxItems(prev => prev.map(i =>
        variables.deletableIds.includes(i.linked_task_id)
          ? { ...i, status: "read", linked_task_id: null, linked_task_number: null }
          : i
      ));
      window.dispatchEvent(new CustomEvent('refreshInbox'));
      // إشعار المهام المحذوفة بنجاح
      if (result.deletedCount > 0) {
        toast({
          title: `✅ تم حذف ${result.deletedCount} مهمة بنجاح`,
          variant: "default",
          duration: 6000,
        });
      }
      // إشعار المهام المحجوبة باللون الأحمر فوراً
      if (result.skippedCount > 0) {
        toast({
          title: `⛔ لم يتم حذف ${result.skippedCount} مهمة`,
          description: "ليس لديك صلاحية حذف هذه المهام",
          variant: "destructive",
          duration: 8000,
        });
      }
    },
    onError: (error) => {
      console.error("Error deleting tasks:", error);
      toast({
        title: "خطأ",
        description: "فشل حذف المهام",
        variant: "destructive",
      });
    },
  });



  const bulkStatusChangeMutation = useMutation({
    mutationFn: async ({ taskIds, statusId }) => {
      await Promise.all(
        taskIds.map(async (id) => {
          const task = tasks.find(t => t.id === id);
          
          // التحقق من صحة تغيير الحالة
          const error = validateStatusTransition(task, statusId);
          if (error) {
            throw new Error(error);
          }
          
          return base44.entities.Task.update(id, { status_id: statusId });
        })
      );
    },
    onSuccess: (_, variables) => {
      setTasks(prevTasks => 
        prevTasks.map(t => 
          selectedTaskIds.includes(t.id) ? { ...t, status_id: variables.statusId } : t
        )
      );
      setSelectedTaskIds([]);
      toast({
        title: "✓ تم التحديث",
        description: `تم تحديث حالة المهام المحددة`,
      });
    },
    onError: (error) => {
      console.error("Error updating tasks:", error);
      toast({
        title: "خطأ",
        description: error?.message || "فشل تحديث المهام",
        variant: "destructive",
      });
    },
  });

  const handleSetDefaultView = async (view) => {
    setDefaultView(view);
    try {
      await base44.auth.updateMe({ tasks_default_view: view });
    } catch (error) {
      console.error("Error saving default view:", error);
    }
  };

  // التحقق من صلاحية الوصول لنظام المهام
  React.useEffect(() => {
    const checkAccess = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
        
        // الأدمن دائماً له صلاحية
        if (user.role === 'admin') {
          setHasAccess(true);
          setCheckingAccess(false);
          
          // Load user's saved settings (أو الافتراضية إذا لم تكن شخصية)
          if (user?.tasks_card_settings) {
            // دمج الإعدادات المحفوظة مع DEFAULT_SETTINGS وحذف الخصائص القديمة المُلغاة
            const { keepEmptyColumnsOpen, collapseFinalColumns, ...cleanedSettings } = user.tasks_card_settings;
            setCardSettings({ ...DEFAULT_SETTINGS, ...cleanedSettings });
          } else {
            // جلب الإعدادات الافتراضية من الـ Entity
            try {
              const defaults = await base44.entities.DefaultCardSettings.list();
              if (defaults?.[0]?.card_settings) {
                const { keepEmptyColumnsOpen, collapseFinalColumns, ...cleanedDefaults } = defaults[0].card_settings;
                setCardSettings({ ...DEFAULT_SETTINGS, ...cleanedDefaults });
              }
            } catch {}
          }
          if (user?.tasks_subtask_card_settings) {
            setSubtaskCardSettings(user.tasks_subtask_card_settings);
          } else {
            try {
              const defaults = await base44.entities.DefaultCardSettings.list();
              if (defaults?.[0]?.subtask_card_settings) setSubtaskCardSettings(defaults[0].subtask_card_settings);
              else setSubtaskCardSettings(DEFAULT_SUBTASK_SETTINGS);
            } catch { setSubtaskCardSettings(DEFAULT_SUBTASK_SETTINGS); }
          }
          if (user?.tasks_inbox_card_settings) {
            setInboxCardSettings({ ...DEFAULT_INBOX_SETTINGS, ...user.tasks_inbox_card_settings });
          }
          if (user?.tasks_default_view) {
            setViewMode(user.tasks_default_view);
            setDefaultView(user.tasks_default_view);
          }
          setIsLoadingSettings(false);
          return;
          }

          // جلب بيانات المستخدمين ومجموعات الصلاحيات
        const [usersResponse, groups] = await Promise.all([
          base44.functions.invoke('getAllUsers'),
          base44.entities.PermissionGroup.list()
        ]);
        
        const users = usersResponse.data?.users || [];
        setAllUsers(users);
        setPermissionGroups(groups);
        
        // البحث عن بيانات المستخدم الحالي
        const currentUserData = users.find(u => u.id === user.id);
        const userGroupIds = currentUserData?.permission_group_ids || [];
        
        if (userGroupIds.length === 0) {
          setHasAccess(false);
          setCheckingAccess(false);
          return;
        }
        
        // التحقق من صلاحية الوصول لنظام المهام
        let canAccessTasks = false;
        const allowedUserIdsSet = new Set();
        
        for (const groupId of userGroupIds) {
          const group = groups.find(g => g.id === groupId && g.is_active);
          if (group) {
            const allowedSystems = group.allowed_systems || ['approvals'];
            if (allowedSystems.includes('tasks')) {
              canAccessTasks = true;
              
              // جمع المستخدمين والصلاحيات حسب نوعها
              const newTaskPermissions = {
                view_tasks_created_by_user_assigned: group.permissions?.view_tasks_created_by_user_assigned === true,
                view_tasks_created_by_user_personal: group.permissions?.view_tasks_created_by_user_personal === true,
                view_tasks_assigned_to_user: group.permissions?.view_tasks_assigned_to_user === true,
              };
              
              if (newTaskPermissions.view_tasks_created_by_user_assigned) {
                const assignedUsers = group.allowed_user_ids_for_tasks?.view_tasks_created_by_user_assigned_users || [];
                assignedUsers.forEach(id => allowedUserIdsSet.add(id));
              }
              if (newTaskPermissions.view_tasks_created_by_user_personal) {
                const personalUsers = group.allowed_user_ids_for_tasks?.view_tasks_created_by_user_personal_users || [];
                personalUsers.forEach(id => allowedUserIdsSet.add(id));
              }
              if (newTaskPermissions.view_tasks_assigned_to_user) {
                const assignedToUsers = group.allowed_user_ids_for_tasks?.view_tasks_assigned_to_user_users || [];
                assignedToUsers.forEach(id => allowedUserIdsSet.add(id));
              }
              
              // جمع IDs منفصلة لكل نوع صلاحية
              const createdAssignedIds = group.allowed_user_ids_for_tasks?.view_tasks_created_by_user_assigned_users || [];
              const personalIds = group.allowed_user_ids_for_tasks?.view_tasks_created_by_user_personal_users || [];
              const assignedToIds = group.allowed_user_ids_for_tasks?.view_tasks_assigned_to_user_users || [];
              
              setAllowedUserIdsCreatedAssigned(prev => [...new Set([...prev, ...createdAssignedIds])]);
              setAllowedUserIdsPersonal(prev => [...new Set([...prev, ...personalIds])]);
              setAllowedUserIdsAssigned(prev => [...new Set([...prev, ...assignedToIds])]);
              
              setTaskPermissions(newTaskPermissions);
            }
          }
        }
        
        setAllUsers(users);
        setPermissionGroups(groups);
        setHasAccess(canAccessTasks);
        setAllowedUserIdsForTasks(Array.from(allowedUserIdsSet));
        setCheckingAccess(false);
        
            // تحميل إعداد الترتيب المحفوظ
        if (user?.tasks_kanban_sort) {
          setKanbanSort(user.tasks_kanban_sort);
        }
        if (user?.tasks_manual_order) {
          setManualOrder(user.tasks_manual_order);
        }

        // Load user's saved settings (أو الافتراضية إذا لم تكن شخصية) + حذف الخصائص القديمة المُلغاة
        if (user?.tasks_card_settings) {
          const { keepEmptyColumnsOpen, collapseFinalColumns, ...cleanedSettings } = user.tasks_card_settings;
          setCardSettings({ ...DEFAULT_SETTINGS, ...cleanedSettings });
        } else {
          try {
            const defaults = await base44.entities.DefaultCardSettings.list();
            if (defaults?.[0]?.card_settings) {
              const { keepEmptyColumnsOpen, collapseFinalColumns, ...cleanedDefaults } = defaults[0].card_settings;
              setCardSettings({ ...DEFAULT_SETTINGS, ...cleanedDefaults });
            }
          } catch {}
        }
        if (user?.tasks_subtask_card_settings) {
          setSubtaskCardSettings(user.tasks_subtask_card_settings);
        } else {
          try {
            const defaults = await base44.entities.DefaultCardSettings.list();
            if (defaults?.[0]?.subtask_card_settings) setSubtaskCardSettings(defaults[0].subtask_card_settings);
            else setSubtaskCardSettings(DEFAULT_SUBTASK_SETTINGS);
          } catch { setSubtaskCardSettings(DEFAULT_SUBTASK_SETTINGS); }
        }
        if (user?.tasks_inbox_card_settings) {
          setInboxCardSettings({ ...DEFAULT_INBOX_SETTINGS, ...user.tasks_inbox_card_settings });
        }
        if (user?.tasks_default_view) {
          setViewMode(user.tasks_default_view);
          setDefaultView(user.tasks_default_view);
        }
        setIsLoadingSettings(false);
      } catch (error) {
        console.error("Error checking access:", error);
        // حاول مجدداً جلب المستخدم بشكل مستقل
        try {
          const user = await base44.auth.me();
          setCurrentUser(user);
          setHasAccess(true);
        } catch (e) {
          setHasAccess(true);
        }
        setCheckingAccess(false);
        setIsLoadingSettings(false);
      }
    };
    checkAccess();
  }, []);

  const canBypassAssignerReview = React.useCallback(() => {
    if (!currentUser || currentUser.role === 'admin') return true;
    
    const currentUserData = allUsers.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (group?.permissions?.bypass_requires_assigner_review === true) {
        return true;
      }
    }
    
    return false;
  }, [currentUser, allUsers, permissionGroups]);

  const validateStatusTransition = React.useCallback((task, newStatusId) => {
    if (!task) return null;
    const oldStatusId = task.status_id;
    if (oldStatusId === newStatusId) return null;

    const isAdmin = currentUser?.role === 'admin';
    const isAssigner = task.assigner_id === currentUser?.id || task.created_by === currentUser?.email;
    const oldStatus = taskStatuses.find(s => s.id === oldStatusId);
    const newStatus = taskStatuses.find(s => s.id === newStatusId);

    // منع المنفذ (غير المنشئ وغير الأدمن) من تغيير الحالة إذا كانت الحالة الحالية تتطلب مراجعة
    if (oldStatus?.requires_assigner_review === true && !isAdmin && !isAssigner) {
      if (!canBypassAssignerReview()) {
        return `فقط منشئ المهمة يمكنه تغيير الحالة من "${oldStatus.name}"`;
      }
    }

    // منع الجميع (بما فيهم المنشئ والأدمن) من تجاوز حالة تتطلب مراجعة
    const sortedStatuses = [...taskStatuses].sort((a, b) => (a.order || 0) - (b.order || 0));
    const oldIndex = sortedStatuses.findIndex(s => s.id === oldStatusId);
    const newIndex = sortedStatuses.findIndex(s => s.id === newStatusId);
    if (newIndex > oldIndex) {
      const skippedReviewStatus = sortedStatuses.slice(oldIndex + 1, newIndex).find(s => s.requires_assigner_review === true && s.is_active);
      if (skippedReviewStatus) {
        return `لا يمكن تجاوز حالة "${skippedReviewStatus.name}" — يجب المرور بها أولاً`;
      }
    }

    // منع وضع المهمة الرئيسية في حالة نهائية إذا كانت لها مهام فرعية غير مكتملة
    if (newStatus?.is_final && !task.parent_task_id) {
      const subTasks = tasks.filter(t => t.parent_task_id === task.id);
      if (subTasks.length > 0) {
        const finalStatusIds = taskStatuses.filter(s => s.is_final).map(s => s.id);
        const incompleteSubTasks = subTasks.filter(t => !finalStatusIds.includes(t.status_id));
        if (incompleteSubTasks.length > 0) {
          return `لا يمكن إكمال هذه المهمة — يوجد ${incompleteSubTasks.length} مهمة فرعية غير مكتملة`;
        }
      }
    }

    return null;
  }, [currentUser, taskStatuses, canBypassAssignerReview, tasks]);

  const canEditTask = React.useCallback((task) => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    const isCreator = task.assigner_id === currentUser.id || task.created_by === currentUser.email;
    if (isCreator) return true;
    const currentUserData = allUsers.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (group?.permissions?.edit_others_tasks === true) return true;
    }
    return false;
  }, [currentUser, allUsers, permissionGroups]);

  // Helper function to check if user can delete a task
  const canDeleteTask = React.useCallback((task) => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    
    // المنشئ يمكنه دائماً حذف مهامه
    const isCreator = task.assigner_id === currentUser.id || task.created_by === currentUser.email;
    if (isCreator) return true;
    
    // التحقق من صلاحية حذف مهام الآخرين
    const currentUserData = allUsers.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (group?.permissions?.delete_others_tasks === true) {
        return true;
      }
    }
    
    return false;
  }, [currentUser, allUsers, permissionGroups]);

  const updateTaskStatusMutation = useMutation({
    mutationFn: async ({ taskId, newStatusId, oldStatusId, task: taskData, qualityRating }) => {
      try {
        // جلب الحالات الحديثة للتحقق من requires_assigner_review
        const [freshStatuses] = await Promise.all([
          base44.entities.TaskStatus.list("order"),
        ]);

        const newStatus = freshStatuses.find(s => s.id === newStatusId);
        const oldStatus = freshStatuses.find(s => s.id === oldStatusId);

        let extraFields = {};
        let isReviewTransition = false;

        // إذا انتقلنا إلى حالة تتطلب مراجعة وكان الإسناد للتنفيذ
        if (newStatus?.requires_assigner_review && taskData?.assignment_type !== "review") {
          const assignerId = taskData?.assigner_id;
          if (assignerId) {
            const executorCompletedNow = new Date().toISOString();
            const startDate = taskData?.start_date;
            let actualHours = null;
            if (startDate) {
              const diffMs = new Date(executorCompletedNow) - new Date(startDate);
              // إذا أُنجزت قبل تاريخ البداية → 0 ساعة (أنجزها فوراً)
              actualHours = diffMs > 0 ? parseFloat((diffMs / 3600000).toFixed(2)) : 0;
            }
            extraFields = {
              executor_ids: taskData?.assignee_ids || [],
              assignee_ids: [assignerId],
              assignment_type: "review",
              task_category: "assigned",
              executor_completed_date: executorCompletedNow,
              ...(actualHours !== null ? { actual_hours: actualHours } : {}),
            };
            isReviewTransition = true;
          }
        }
        // إذا انتقلنا من حالة مراجعة إلى حالة أخرى - استعادة المنفذين
        else if (oldStatus?.requires_assigner_review && taskData?.assignment_type === "review") {
          const executors = taskData?.executor_ids || [];
          extraFields = {
            assignee_ids: executors.length > 0 ? executors : taskData?.assignee_ids || [],
            executor_ids: [],
            assignment_type: "execution",
          };
        }

        // تعيين/مسح completed_date (الإغلاق النهائي) تلقائياً
        const newStatusObj = freshStatuses.find(s => s.id === newStatusId);
        const oldStatusObj = freshStatuses.find(s => s.id === oldStatusId);
        let completedDateField = {};
        if (newStatusObj?.is_final) {
          const completedNow = new Date().toISOString();
          const taskForCalc = tasks.find(t => t.id === taskId);
          const alreadyHasExecutorDate = taskForCalc?.executor_completed_date || extraFields.executor_completed_date;
          let actualHours = null;
          if (!alreadyHasExecutorDate) {
            const startDate = taskForCalc?.start_date;
            if (startDate) {
              const diffMs = new Date(completedNow) - new Date(startDate);
              // إذا أُنجزت قبل تاريخ البداية → 0 ساعة (أنجزها فوراً)
              actualHours = diffMs > 0 ? parseFloat((diffMs / 3600000).toFixed(2)) : 0;
            }
          }
          completedDateField = { 
            completed_date: completedNow,
            ...(!alreadyHasExecutorDate ? { executor_completed_date: completedNow } : {}),
            ...(actualHours !== null ? { actual_hours: actualHours } : {}),
          };
        } else if (oldStatusObj?.is_final && !newStatusObj?.is_final) {
          completedDateField = { completed_date: null, executor_completed_date: null, actual_hours: null };
        }

        const qualityFields = qualityRating ? { quality_rating_value: qualityRating.value, quality_rating_reason: qualityRating.reason } : {};
        await base44.entities.Task.update(taskId, { status_id: newStatusId, ...extraFields, ...completedDateField, ...qualityFields });

        // سجل تغيير الحالة
        if (isReviewTransition) {
          // جلب أسماء المستخدمين لتخزينها في السجل
          let allUsersForHistory = [];
          try {
            const usersResp = await base44.functions.invoke('getAllUsers');
            allUsersForHistory = usersResp?.data?.users || [];
          } catch {}

          const executorNames = (extraFields.executor_ids || [])
            .map(id => {
              const u = allUsersForHistory.find(u => u.id === id);
              return u?.display_name || u?.full_name || u?.email || id;
            })
            .join("، ");
          const reviewerUser = allUsersForHistory.find(u => u.id === taskData?.assigner_id);
          const reviewerName = reviewerUser?.display_name || reviewerUser?.full_name || reviewerUser?.email || taskData?.assigner_id;

          await base44.entities.TaskHistory.create({
            task_id: taskId,
            action_type: "status_changed",
            old_value: oldStatusId || "",
            new_value: newStatusId,
          });
          await base44.entities.TaskHistory.create({
            task_id: taskId,
            action_type: "assigned_for_review",
            details: {
              executor_names: executorNames,
              reviewer_name: reviewerName,
              status_name: newStatus?.name,
            },
          });
        } else {
          await base44.entities.TaskHistory.create({
            task_id: taskId,
            action_type: "status_changed",
            old_value: oldStatusId || "",
            new_value: newStatusId,
          });
        }

        return { extraFields, isReviewTransition };
      } catch (error) {
        console.error("Error in mutation:", error);
        throw error;
      }
    },
    onMutate: async ({ taskId, newStatusId, task: taskData }) => {
      // التحقق المبكر قبل أي تحديث تفاؤلي
      const error = validateStatusTransition(taskData, newStatusId);
      if (error) throw new Error(error);

      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      
      // Snapshot previous value
      const previousTasks = [...tasks];
      
      // Optimistically update status + extraFields معاً (إعادة الإسناد للمراجعة فوراً)
      // نحسب extraFields هنا أيضاً حتى لا تكون هناك نافذة زمنية ببيانات ناقصة
      let optimisticExtra = {};
      const optNewStatus = taskStatuses.find(s => s.id === newStatusId);
      if (optNewStatus?.requires_assigner_review && taskData?.assignment_type !== "review") {
        const assignerId = taskData?.assigner_id;
        if (assignerId) {
          optimisticExtra = {
            executor_ids: taskData?.assignee_ids || [],
            assignee_ids: [assignerId],
            assignment_type: "review",
          };
        }
      } else if (taskStatuses.find(s => s.id === taskData?.status_id)?.requires_assigner_review && taskData?.assignment_type === "review") {
        const executors = taskData?.executor_ids || [];
        optimisticExtra = {
          assignee_ids: executors.length > 0 ? executors : taskData?.assignee_ids || [],
          executor_ids: [],
          assignment_type: "execution",
        };
      }
      setTasks(prevTasks =>
        prevTasks.map(t =>
          t.id === taskId ? { ...t, status_id: newStatusId, ...optimisticExtra } : t
        )
      );
      
      return { previousTasks, taskId };
    },
    onError: (error, variables, context) => {
      // Rollback on error
      if (context?.previousTasks) {
        setTasks(context.previousTasks);
      }
      
      console.error("Error updating task status:", error);
      toast({
        title: "خطأ في نقل المهمة",
        description: error?.message || "فشل تحديث حالة المهمة - تم التراجع",
        variant: "destructive",
      });
    },
    onSuccess: (result, variables) => {
      // تحديث الحالة المحلية بـ extraFields (إعادة الإسناد عند المراجعة)
      if (result?.extraFields && Object.keys(result.extraFields).length > 0) {
        setTasks(prevTasks =>
          prevTasks.map(t =>
            t.id === variables.taskId ? { ...t, ...result.extraFields } : t
          )
        );
        if (result.isReviewTransition) {
          toast({
            title: "🔍 نُقلت المهمة للمراجعة",
            description: "تم إسناد المهمة لمنشئها للمراجعة",
          });
          return;
        }
      }
      toast({
        title: "✓ تم تحديث الحالة",
        description: "تم نقل المهمة بنجاح",
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const handleCardReviewApprove = React.useCallback(async (taskId, qualityRatingValue, qualityRatingReason) => {
    const taskData = tasks.find(t => t.id === taskId);
    if (!taskData) return;
    const freshStatuses = await base44.entities.TaskStatus.list("order");
    const currentStatusObj = freshStatuses.find(s => s.id === taskData.status_id);
    const approvalTargetStatusId = currentStatusObj?.approval_target_status_id;
    const executors = taskData.executor_ids || [];
    const restoredAssignees = executors.length > 0 ? executors : taskData.assignee_ids || [];
    const approvalTargetStatus = freshStatuses.find(s => s.id === approvalTargetStatusId);
    const updateData = {
      assignee_ids: restoredAssignees,
      executor_ids: [],
      assignment_type: "execution",
      last_updated_by: currentUser?.id,
    };
    if (approvalTargetStatusId) {
      updateData.status_id = approvalTargetStatusId;
      if (approvalTargetStatus?.is_final) {
        // سجّل تاريخ الإغلاق النهائي فقط (executor_completed_date محفوظ مسبقاً)
        updateData.completed_date = new Date().toISOString();
      }
    }
    if (qualityRatingValue !== undefined && qualityRatingValue !== null) {
      updateData.quality_rating_value = qualityRatingValue;
      updateData.quality_rating_reason = qualityRatingReason || "";
    }
    await base44.entities.Task.update(taskId, updateData);
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, ...updateData } : t));
    await base44.entities.TaskHistory.create({
      task_id: taskId,
      action_type: "review_approved",
      old_value: taskData.status_id,
      new_value: approvalTargetStatusId || taskData.status_id,
      details: { reviewer_name: currentUser?.display_name || currentUser?.email },
    });
    toast({ title: "✅ تم قبول المهمة وإعادة الإسناد للمنفذ" });
  }, [tasks, currentUser, toast]);

  const handleCardReviewReject = React.useCallback(async (taskId, reason, targetStatusId) => {
    const taskData = tasks.find(t => t.id === taskId);
    if (!taskData) return;
    const executors = taskData.executor_ids || [];
    const restoredAssignees = executors.length > 0 ? executors : taskData.assignee_ids || [];
    const updateData = {
      assignee_ids: restoredAssignees,
      executor_ids: [],
      assignment_type: "execution",
      status_id: targetStatusId,
      last_updated_by: currentUser?.id,
      // مسح تاريخ إنهاء المنفذ حتى يُسجَّل من جديد عند إعادة الإرسال
      executor_completed_date: null,
      actual_hours: null,
    };
    await base44.entities.Task.update(taskId, updateData);
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, ...updateData } : t));
    await base44.entities.TaskHistory.create({
      task_id: taskId,
      action_type: "review_rejected",
      old_value: taskData.status_id,
      new_value: targetStatusId,
      details: { reason, reviewer_name: currentUser?.display_name || currentUser?.email },
    });
    await base44.entities.TaskHistory.create({
      task_id: taskId,
      action_type: "reassigned_after_rejection",
      details: { reason },
    });
    toast({ title: "🔄 تم رفض المهمة وإعادة الإسناد للمنفذ" });
  }, [tasks, currentUser, toast]);

  const handleDragEnd = (result) => {
    const { destination, source, draggableId } = result;

    // If dropped outside a droppable area
    if (!destination) return;

    // If dropped in the same position
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    // في وضع الترتيب اليدوي - حفظ الترتيب داخل نفس العمود
    if (kanbanSort?.type === "manual" && destination.droppableId === source.droppableId) {
      const statusId = destination.droppableId;
      const columnTasks = filteredTasks
        .filter(t => t.status_id === statusId)
        .map(t => t.id);
      const [moved] = columnTasks.splice(source.index, 1);
      columnTasks.splice(destination.index, 0, moved);
      const newManualOrder = { ...manualOrder, [statusId]: columnTasks };
      setManualOrder(newManualOrder);
      // حفظ في بيانات المستخدم
      base44.auth.updateMe({ tasks_manual_order: newManualOrder }).catch(() => {});
      return;
    }

    // If dropped in a different column (status change)
    if (destination.droppableId !== source.droppableId) {
      const newStatusId = destination.droppableId;
      const actualTaskId = draggableId;
      const task = tasks.find(t => t.id === actualTaskId);
      const oldStatusId = task?.status_id;
      
      // التحقق الشامل من صحة تغيير الحالة
      const validationError = validateStatusTransition(task, newStatusId);
      if (validationError) {
        toast({
          title: "❌ لا توجد صلاحية",
          description: validationError,
          variant: "destructive",
        });
        return;
      }
      
      // Send to server with optimistic update
      updateTaskStatusMutation.mutate({
        taskId: actualTaskId,
        newStatusId: newStatusId,
        oldStatusId: oldStatusId,
        task: tasks.find(t => t.id === actualTaskId) || task,
        qualityRating: result.qualityRating || null,
      });
    }
  };

  React.useEffect(() => {
    const handlePopState = () => {
      // force re-render by bumping page back to 1
      setCurrentPage(1);
      // sync focus mode from URL
      const urlP = new URLSearchParams(window.location.search);
      const urlFocus = urlP.get("focusMode");
      if (urlFocus !== null) {
        const newFocus = urlFocus === "true";
        setIsFocusModeActive(newFocus);
        localStorage.setItem('tasks_focus_mode', newFocus.toString());
      }
    };
    
    const handleMyTasksFilterChange = () => {
      setCurrentPage(1);
    };
    
    const handleOpenFilter = () => {
      setShowFilterSidebar(true);
    };

    const handleKanbanSortChange = (event) => {
      setKanbanSort(event.detail);
    };

    const handleViewModeChange = (event) => {
      setViewMode(event.detail);
    };

    const handleOpenCustomize = () => {
      setShowCustomizeDialog(true);
    };

    const handleShowBulkDeleteToast = (event) => {
      const { type } = event.detail;
      if (type === 'no_permission') {
        toast({
          title: "❌ لا توجد صلاحية",
          description: "ليس لديك صلاحية حذف أي من المهام المحددة",
          variant: "destructive",
        });
      }
    };

    const handleToggleFocusMode = () => {
      if (isFocusModeActive) {
        // إنهاء وضع التركيز
        setShowFocusExitDialog(true);
      } else {
        // تفعيل وضع التركيز - فتح نافذة اختيار المهام
        setShowFocusSelection(true);
      }
    };
    
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('myTasksFilterChanged', handleMyTasksFilterChange);
    window.addEventListener('openTasksFilter', handleOpenFilter);
    window.addEventListener('viewModeChanged', handleViewModeChange);
    window.addEventListener('openCustomizeDialog', handleOpenCustomize);
    window.addEventListener('toggleFocusMode', handleToggleFocusMode);
    window.addEventListener('showBulkDeleteToast', handleShowBulkDeleteToast);
    window.addEventListener('kanbanSortChanged', handleKanbanSortChange);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('myTasksFilterChanged', handleMyTasksFilterChange);
      window.removeEventListener('openTasksFilter', handleOpenFilter);
      window.removeEventListener('viewModeChanged', handleViewModeChange);
      window.removeEventListener('openCustomizeDialog', handleOpenCustomize);
      window.removeEventListener('toggleFocusMode', handleToggleFocusMode);
      window.removeEventListener('showBulkDeleteToast', handleShowBulkDeleteToast);
      window.removeEventListener('kanbanSortChanged', handleKanbanSortChange);
    };
  }, [isFocusModeActive]);

  React.useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        const meId = currentUserRef.current?.id;
        // تصفية على الخادم: رسائل حساباتي + الم手动 التي أنشأتها أنا فقط
        const [tasksData, statusesData, prioritiesData, usersResponse, commentsData, settingsData, rawInboxData] = await Promise.all([
          base44.entities.Task.list("-created_date", TASKS_PAGE_SIZE),
          base44.entities.TaskStatus.list("order"),
          base44.entities.TaskPriority.filter({ is_active: true }),
          base44.functions.invoke("getAllUsers"),
          base44.entities.TaskComment.list(),
          base44.entities.TaskSettings.list(),
          meId
            ? base44.entities.Inbox.filter({ user_id: meId }, "-received_date", 200)
            : Promise.resolve([]),
        ]);
        const inboxData = rawInboxData || [];
        setTasks(tasksData || []);
        setHasMoreTasks((tasksData || []).length >= TASKS_PAGE_SIZE);
        setTaskStatuses(statusesData || []);
        setTaskPriorities((prioritiesData || []).sort((a, b) => (a.order || 0) - (b.order || 0)));
        setUsers(usersResponse.data?.users || []);
        setTaskComments(commentsData || []);
        setTaskSettings(settingsData?.length > 0 ? settingsData[0] : null);
        // لا نُكتب قائمة فارغة فوق الوارد إن لم يكن المستخدم متاحاً بعد؛
        // تأثير الوارد المخصص سيتولى التحميل فور توفر المستخدم.
        if (meId) setInboxItems(inboxData || []);
      } catch (error) {
        console.error("Error loading data:", error);
      }
      setIsLoading(false);
    };
    loadData();
  }, []);

  // Real-time subscription للتعليقات - يحدّث الشارات فوراً
  React.useEffect(() => {
    const unsub = base44.entities.TaskComment.subscribe((event) => {
      if (event.type === 'create' && event.data) {
        setTaskComments(prev => prev.some(c => c.id === event.id) ? prev : [...prev, event.data]);
      } else if (event.type === 'update' && event.data) {
        setTaskComments(prev => prev.map(c => c.id === event.id ? { ...c, ...event.data } : c));
      } else if (event.type === 'delete') {
        setTaskComments(prev => prev.filter(c => c.id !== event.id));
      }
    });
    return () => { try { unsub(); } catch {} };
  }, []);

  React.useEffect(() => {
    let unsubscribe = null;
    let reconnectTimer = null;
    let isDestroyed = false;

    const setupSubscription = () => {
      if (isDestroyed) return;
      if (unsubscribe) { try { unsubscribe(); } catch {} unsubscribe = null; }

      unsubscribe = base44.entities.Task.subscribe(async (event) => {
        if (event.type === 'create') {
          if (event.payload_too_large || !event.data) {
            try {
              const result = await base44.entities.Task.filter({ id: event.id });
              const task = result[0];
              if (task) {
                setTasks(prev => {
                  if (prev.some(t => t.id === event.id)) return prev;
                  return [task, ...prev];
                });
              }
            } catch {}
          } else {
            setTasks(prev => {
              if (prev.some(t => t.id === event.id)) return prev;
              return [event.data, ...prev];
            });
          }
        } else if (event.type === 'update') {
          if (event.payload_too_large || !event.data) {
            try {
              const result = await base44.entities.Task.filter({ id: event.id });
              const task = result[0];
              if (task) {
                setTasks(prev => prev.map(t => t.id === event.id ? task : t));
              }
            } catch {}
          } else {
            setTasks(prev => prev.map(t => t.id === event.id ? { ...t, ...event.data } : t));
          }
        } else if (event.type === 'delete') {
          setTasks(prev => prev.filter(t => t.id !== event.id));
        }
      });
    };

    setupSubscription();

      const handleOnline = () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(setupSubscription, 1000);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (reconnectTimer) clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(setupSubscription, 500);
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isDestroyed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (unsubscribe) { try { unsubscribe(); } catch {} }
    };
  }, []);

  React.useEffect(() => {
    const silentRefresh = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const tasksData = await base44.entities.Task.list("-created_date", TASKS_PAGE_SIZE);
        if (tasksData) {
          // دمج التحديث دون إسقاط المهام الأقدم المحمّلة عبر "تحميل المزيد"
          setTasks(prev => {
            const byId = new Map(prev.map(t => [t.id, t]));
            const toPrepend = [];
            for (const nt of tasksData) {
              if (byId.has(nt.id)) {
                byId.set(nt.id, { ...byId.get(nt.id), ...nt });
              } else {
                toPrepend.push(nt);
              }
            }
            return [...toPrepend, ...Array.from(byId.values())];
          });
        }
      } catch {}
    };
    const pollInterval = setInterval(silentRefresh, 60000); // كل 60 ثانية
    
    const handleManualRefresh = () => { silentRefresh(); };
    window.addEventListener('refreshTasks', handleManualRefresh);
    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('refreshTasks', handleManualRefresh);
    };
  }, []);

  // تحميل صندوق الوارد + الاشتراك الفوري
  // يتم تصفية الوارد لعرض رسائل حسابات المستخدم الحالي المربوطة فقط
  const fetchMyInbox = async () => {
    const meId = currentUserRef.current?.id;
    // تصفية على الخادم بمساواة بسيطة على user_id (عزل البيانات)
    if (!meId) return [];
    const data = (await base44.entities.Inbox.filter({ user_id: meId }, "-received_date", 200)) || [];
    return data;
  };

  React.useEffect(() => {
    const loadInbox = async () => {
      try {
        const data = await fetchMyInbox();
        setInboxItems(data || []);
      } catch {}
    };
    loadInbox();
    const handleRefreshInbox = () => loadInbox();
    window.addEventListener('refreshInbox', handleRefreshInbox);
    let unsub = null;
    try {
      unsub = base44.entities.Inbox.subscribe((event) => {
        if (event.type === 'create' && event.data) {
          // تجاهل الرسائل التي ليست ملك للمستخدم الحالي (عزل البيانات)
          if (event.data.user_id !== currentUserRef.current?.id) return;
          setInboxItems((prev) => (prev.some((i) => i.id === event.id) ? prev : [event.data, ...prev]));
        } else if (event.type === 'update' && event.data) {
          setInboxItems((prev) => prev.map((i) => (i.id === event.id ? { ...i, ...event.data } : i)));
        } else if (event.type === 'delete') {
          setInboxItems((prev) => prev.filter((i) => i.id !== event.id));
        }
      });
    } catch {}
    return () => {
      window.removeEventListener('refreshInbox', handleRefreshInbox);
      if (unsub) { try { unsub(); } catch {} }
    };
  }, [currentUser?.id]);

  // تحميل دفعة أقدم من المهام (Pagination عبر skip)
  const loadMoreTasks = React.useCallback(async () => {
    setLoadingMore(true);
    try {
      const skip = tasks.length;
      const olderTasks = await base44.entities.Task.list("-created_date", TASKS_PAGE_SIZE, skip);
      if (!olderTasks || olderTasks.length === 0) {
        setHasMoreTasks(false);
        toast({ title: "لا توجد مهام أقدم للتحميل" });
      } else {
        const existingIds = new Set(tasks.map(t => t.id));
        const newOnes = olderTasks.filter(t => !existingIds.has(t.id));
        if (newOnes.length > 0) {
          setTasks(prev => {
            const ids = new Set(prev.map(t => t.id));
            return [...prev, ...newOnes.filter(t => !ids.has(t.id))];
          });
          toast({ title: `✓ تم تحميل ${newOnes.length} مهمة إضافية` });
        } else {
          toast({ title: "لا توجد مهام جديدة للتحميل" });
        }
        setHasMoreTasks(olderTasks.length >= TASKS_PAGE_SIZE);
      }
    } catch (e) {
      console.error("Error loading more tasks:", e);
      toast({ title: "تعذر تحميل المزيد من المهام", variant: "destructive" });
    } finally {
      setLoadingMore(false);
    }
  }, [tasks]);

  const getStatusById = React.useCallback((statusId) => {
    return taskStatuses.find((s) => s.id === statusId);
  }, [taskStatuses]);

  const getUserById = (userId) => {
    return users.find((u) => u.id === userId);
  };

  const filteredTasks = React.useMemo(() => {
    // لا نفلتر قبل اكتمال تحميل بيانات المستخدم
    if (checkingAccess || !currentUser) return [];

    const userId = currentUser.id;
    const userEmail = currentUser.email;
    const isAdmin = currentUser.role === 'admin';

    let result = tasks.filter((task) => {

      // ---- 0. استبعاد المسودات من كل العروض العادية (تظهر فقط في عمود المسودة بالكانبان وضغط العمل) ----
      if (task.is_draft) return false;

      // ---- 1. فلتر الصلاحيات (للمستخدمين العاديين فقط) ----
      if (!isAdmin) {
        const canView = canUserViewTask({
          task, userId, userEmail,
          taskPermissions,
          allowedUserIdsCreatedAssigned,
          allowedUserIdsPersonal,
          allowedUserIdsAssigned,
          allUsers,
          permissionGroups,
          users,
        });
        if (!canView) return false;
      }

      // ---- 2. فلتر البحث ----
      if (searchTerm) {
        const lower = searchTerm.toLowerCase();
        if (!task.title?.toLowerCase().includes(lower) && !task.task_number?.includes(searchTerm)) return false;
      }

      // ---- 3. الفلاتر المتقدمة ----
      if (advancedFilters.statuses.length > 0 && !advancedFilters.statuses.includes(task.status_id)) return false;
      if (advancedFilters.priorities.length > 0 && !advancedFilters.priorities.includes(task.priority_id)) return false;
      if (advancedFilters.assigneeId !== "all" && !task.assignee_ids?.includes(advancedFilters.assigneeId)) return false;
      if (advancedFilters.assignerId !== "all" && task.assigner_id !== advancedFilters.assignerId) return false;
      if (advancedFilters.taskType !== "all" && task.task_type !== advancedFilters.taskType) return false;
      if (advancedFilters.taskClassification !== "all" && task.task_classification !== advancedFilters.taskClassification) return false;
      if (advancedFilters.hasAttachments === "yes" && !task.attachments?.length) return false;
      if (advancedFilters.hasAttachments === "no" && task.attachments?.length > 0) return false;

      const taskCreatedDate = task.created_date ? new Date(task.created_date).toISOString().split('T')[0] : null;
      if (advancedFilters.createdDateFrom && (!taskCreatedDate || taskCreatedDate < advancedFilters.createdDateFrom)) return false;
      if (advancedFilters.createdDateTo && (!taskCreatedDate || taskCreatedDate > advancedFilters.createdDateTo)) return false;

      const taskStartDate = task.start_date ? new Date(task.start_date).toISOString().split('T')[0] : null;
      if (advancedFilters.startDateFrom && (!taskStartDate || taskStartDate < advancedFilters.startDateFrom)) return false;
      if (advancedFilters.startDateTo && (!taskStartDate || taskStartDate > advancedFilters.startDateTo)) return false;

      const taskDueDate = task.due_date ? new Date(task.due_date).toISOString().split('T')[0] : null;
      if (advancedFilters.dueDateFrom && (!taskDueDate || taskDueDate < advancedFilters.dueDateFrom)) return false;
      if (advancedFilters.dueDateTo && (!taskDueDate || taskDueDate > advancedFilters.dueDateTo)) return false;

      // ---- 4. فلتر التصنيف (مهمة/اجتماع) ----
      if (classificationFilter === "task" && task.task_classification !== "task") return false;
      if (classificationFilter === "meeting" && task.task_classification !== "meeting") return false;

      // ---- 5. فلتر "مهامي" من الـ URL ----
      if (myTasksFilter === "assigned_to_me") {
        if (!task.assignee_ids?.includes(userId)) return false;
        if (task.task_category === "personal") return false;
      } else if (myTasksFilter === "personal") {
        if (task.task_category !== "personal") return false;
        if (task.assigner_id !== userId && task.created_by !== userEmail) return false;
      } else if (myTasksFilter === "team") {
        if (!applyTeamFilter(task, assignedToUserIds, teamFilterType, userId, users)) return false;
      }

      return true;
    });

    const hasUnread = (t) => taskComments.some(c => c.task_id === t.id && c.created_by !== currentUser?.email && !(c.read_by || []).includes(currentUser?.id));
    if (commentsFilter === "unread") {
      result = result.filter(t => hasUnread(t));
      if (unreadSubFilter === "assigned_to_me") result = result.filter(t => (t.assignee_ids||[]).includes(userId) && t.task_category !== "personal");
      else if (unreadSubFilter === "personal") result = result.filter(t => t.task_category === "personal" && (t.assigner_id === userId || t.created_by === userEmail));
      else if (unreadSubFilter === "team") result = result.filter(t => !((t.assignee_ids||[]).includes(userId) && t.task_category !== "personal") && !(t.task_category === "personal" && (t.assigner_id === userId || t.created_by === userEmail)));
    } else if (commentsFilter === "read") {
      result = result.filter(t => !hasUnread(t));
    }
    if (sortByPriority) result = result.sort((a, b) => (taskPriorities.find(p => p.id === a.priority_id)?.order ?? 9999) - (taskPriorities.find(p => p.id === b.priority_id)?.order ?? 9999));
    return result;
  }, [
    tasks, currentUser, checkingAccess, taskPermissions,
    allowedUserIdsAssigned, allowedUserIdsPersonal, allowedUserIdsCreatedAssigned,
    allUsers, permissionGroups,
    users, searchTerm, advancedFilters, myTasksFilter, assignedToUserIds, teamFilterType, classificationFilter, showSubTasks, sortByPriority, taskPriorities, commentsFilter, unreadSubFilter, taskComments
  ]);

  // مسودات المستخدم الحالي فقط (تظهر في عمود المسودة بالكانبان وفي ضغط العمل)
  const myDraftTasks = React.useMemo(() => {
    if (!currentUser) return [];
    return tasks.filter(t => t.is_draft && (t.assigner_id === currentUser.id || t.created_by === currentUser.email));
  }, [tasks, currentUser]);

  // تحويل مسودة إلى مهمة حقيقية عند سحبها للحالة الابتدائية (توليد رقم + إشعار/SMS)
  const handleConvertDraft = React.useCallback(async (taskId, destStatusId) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    // assignee_ids: استخدم المسند إليه المحفوظ في المسودة، وإلا اجعل المنشئ هو المسند إليه كاحتياط
    const finalAssigneeIds = (task.assignee_ids?.length > 0)
      ? task.assignee_ids
      : [task.assigner_id].filter(Boolean);

    // تحديث تفاؤلي
    setTasks(prev => prev.map(t => t.id === taskId
      ? { ...t, is_draft: false, status_id: destStatusId, assignee_ids: finalAssigneeIds }
      : t
    ));
    try {
      const settingsList = await base44.entities.TaskSettings.list();
      const settings = settingsList[0] || null;
      const isMeeting = task.task_classification === "meeting";
      const prefix = isMeeting ? (settings?.meeting_number_prefix || "M") : (settings?.task_number_prefix || "T");
      const digits = isMeeting ? (settings?.meeting_number_digits || 5) : (settings?.task_number_digits || 5);
      const allTasks = await base44.entities.Task.list();
      let maxNumber = 0;
      allTasks.forEach(t => {
        if (t.task_number && t.task_number.startsWith(prefix + "-")) {
          const m = t.task_number.match(/\d+/);
          if (m) { const n = parseInt(m[0]); if (n > maxNumber) maxNumber = n; }
        }
      });
      const taskNumber = `${prefix}-${String(maxNumber + 1).padStart(digits, "0")}`;
      // إذا لم يكن هناك start_date → اجعله وقت الإرسال الآن
      const startDateField = task.start_date ? {} : { start_date: new Date().toISOString() };

      await base44.entities.Task.update(taskId, {
        is_draft: false,
        task_number: taskNumber,
        status_id: destStatusId,
        assignee_ids: finalAssigneeIds,
        converted_from_draft_date: new Date().toISOString(),
        ...startDateField,
      });

      // تحديث تفاؤلي للـ start_date إذا عُيِّن
      if (startDateField.start_date) {
        setTasks(prev => prev.map(t => t.id === taskId ? { ...t, start_date: startDateField.start_date } : t));
      }
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, task_number: taskNumber } : t));
      await base44.entities.TaskHistory.create({ task_id: taskId, action_type: "created", new_value: task.title });
      if (task.sms_enabled && task.sms_assignments?.length > 0) {
        try {
          await base44.functions.invoke("sendTaskSMS", {
            taskId, taskTitle: task.title, taskNumber, smsAssignments: task.sms_assignments,
          });
        } catch {}
      }
      // تشغيل الصوت فقط إذا كان المستخدم الحالي مسنداً إليه (وليس المنشئ نفسه)
      const isAssignedToMe = finalAssigneeIds.includes(currentUser?.id);
      const isCreator = task.assigner_id === currentUser?.id;
      if (isAssignedToMe && !isCreator) {
        try {
          const ns = JSON.parse(localStorage.getItem('notification_settings') || '{}');
          if (ns.sound_enabled !== false) {
            playTone(ns.tone || 'five_beeps', ns.volume ?? 0.3);
          }
        } catch {}
      }

      toast({ title: "✓ تم إرسال المهمة", description: `رقم المهمة: ${taskNumber}` });
    } catch (error) {
      // تراجع
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, is_draft: true } : t));
      toast({ title: "خطأ", description: "فشل إرسال المسودة", variant: "destructive" });
    }
  }, [tasks, toast]);

  // تحويل رسالة واردة إلى مهمة فعلية
  const handleConvertInboxToTask = React.useCallback(async (inboxItem, destStatusId) => {
    if (!destStatusId) {
      const initialStatus = taskStatuses.find((s) => s.is_initial && s.is_active);
      if (!initialStatus) {
        toast({ title: "خطأ", description: "لا توجد حالة ابتدائية مفعّلة", variant: "destructive" });
        return;
      }
      destStatusId = initialStatus.id;
    }
    try {
      const settingsList = await base44.entities.TaskSettings.list();
      const settings = settingsList[0] || null;
      const prefix = settings?.task_number_prefix || "T";
      const digits = settings?.task_number_digits || 5;
      const allTasks = await base44.entities.Task.list();
      let maxNumber = 0;
      allTasks.forEach((t) => {
        if (t.task_number && t.task_number.startsWith(prefix + "-")) {
          const m = t.task_number.match(/\d+/);
          if (m) { const n = parseInt(m[0]); if (n > maxNumber) maxNumber = n; }
        }
      });
      const taskNumber = `${prefix}-${String(maxNumber + 1).padStart(digits, "0")}`;

      const newTask = await base44.entities.Task.create({
        title: inboxItem.subject || "بدون عنوان",
        description: inboxItem.content || "",
        is_draft: false,
        task_number: taskNumber,
        status_id: destStatusId,
        assigner_id: currentUser?.id,
        start_date: new Date().toISOString(),
        attachments: (inboxItem.attachments || []).map((a) => ({ name: a.name, url: a.url, type: a.type, size: a.size })),
      });

      await base44.entities.Inbox.update(inboxItem.id, {
        status: "converted",
        linked_task_id: newTask.id,
        linked_task_number: taskNumber,
      });

      await base44.entities.TaskHistory.create({
        task_id: newTask.id,
        action_type: "created",
        new_value: newTask.title,
        details: { source: "inbox", inbox_id: inboxItem.id, inbox_source: inboxItem.source },
      });

      toast({ title: "✓ تم تحويل الرسالة لمهمة", description: `رقم المهمة: ${taskNumber}` });
    } catch (error) {
      console.error("Error converting inbox to task:", error);
      toast({ title: "خطأ", description: "فشل تحويل الرسالة لمهمة", variant: "destructive" });
    }
  }, [taskStatuses, currentUser, toast]);

  // في وضع الجدول مع تفعيل "تجميع المهام الفرعية"، أخفِ المهام الفرعية
  const displayedTasks = (viewMode === "table" && showSubTasks)
    ? filteredTasks.filter(t => !t.parent_task_id)
    : filteredTasks;

  const totalPages = Math.ceil(displayedTasks.length / itemsPerPage);
  const paginatedTasks = displayedTasks.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const getSubTasksCount = (taskId) => {
    return tasks.filter((t) => t.parent_task_id === taskId).length;
  };

  const getCommentsCount = (taskId) => {
    return taskComments.filter((c) => c.task_id === taskId).length;
  };

  const getUnreadCommentsCount = React.useCallback((taskId) => {
    if (!currentUser) return 0;
    return taskComments.filter((c) => {
      if (c.task_id !== taskId) return false;
      if (c.created_by === currentUser.email) return false;
      return !(c.read_by || []).includes(currentUser.id);
    }).length;
  }, [taskComments, currentUser]);

  const getReminderText = (reminder) => {
    if (!reminder || !reminder.enabled) return null;
    const unitLabels = {
      hours: "ساعة",
      days: "يوم",
      weeks: "أسبوع",
      months: "شهر",
    };
    return `قبل ${reminder.value} ${unitLabels[reminder.unit] || reminder.unit}`;
  };

  const getRecurrenceText = (recurrence) => {
    if (!recurrence || !recurrence.enabled) return null;
    const patternLabels = {
      daily: "يومي",
      weekly: "أسبوعي",
      biweekly: "كل أسبوعين",
      monthly: "شهري",
      yearly: "سنوي",
      custom: "مخصص",
    };
    return patternLabels[recurrence.pattern] || "متكرر";
  };

  const selectAllRootRef = React.useRef(null);
  const bulkActionsRootRef = React.useRef(null);
  const loadMoreRootRef = React.useRef(null);

  React.useEffect(() => {
    const selectAllContainer = document.getElementById('tasks-select-all-container');
    const bulkActionsContainer = document.getElementById('tasks-bulk-actions-container');
    const loadMoreContainer = document.getElementById('tasks-load-more-container');
    
    if (!selectAllContainer || !bulkActionsContainer) return;

    // Create roots only once
    if (!selectAllRootRef.current) {
      selectAllRootRef.current = ReactDOM.createRoot(selectAllContainer);
    }
    if (!bulkActionsRootRef.current) {
      bulkActionsRootRef.current = ReactDOM.createRoot(bulkActionsContainer);
    }
    if (loadMoreContainer && !loadMoreRootRef.current) {
      loadMoreRootRef.current = ReactDOM.createRoot(loadMoreContainer);
    }

    // حساب المهام القابلة للحذف في لحظة الـ render بناءً على القيم الحالية
    const computeDeletableTasks = (ids) => {
      const isAdmin = currentUser?.role === 'admin';
      return ids.filter(id => {
        const task = tasks.find(t => t.id === id);
        if (!task || !currentUser) return false;
        if (isAdmin) return true;
        const isCreator = task.assigner_id === currentUser.id || task.created_by === currentUser.email;
        if (isCreator) return true;
        const currentUserData = allUsers.find(u => u.id === currentUser.id);
        const userGroupIds = currentUserData?.permission_group_ids || [];
        for (const groupId of userGroupIds) {
          const group = permissionGroups.find(g => g.id === groupId && g.is_active);
          if (group?.permissions?.delete_others_tasks === true) return true;
        }
        return false;
      });
    };

    // Render select all
    selectAllRootRef.current.render(
      <div className="flex items-center border rounded-lg p-2 bg-white shadow-sm">
        <input
          type="checkbox"
          checked={selectedTaskIds.length > 0 && selectedTaskIds.length === filteredTasks.length}
          onChange={(e) => {
            if (e.target.checked) {
              setSelectedTaskIds(filteredTasks.map(t => t.id));
            } else {
              setSelectedTaskIds([]);
            }
          }}
          className="w-5 h-5 rounded border-gray-300"
          title={selectedTaskIds.length > 0 ? `محدد ${selectedTaskIds.length}` : 'تحديد الكل'}
        />
      </div>
    );

    // Render bulk actions
    if (selectedTaskIds.length > 0) {
      bulkActionsRootRef.current.render(
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-10 border-orange-300 text-orange-700 hover:bg-orange-50">
              <MoreHorizontal className="w-5 h-5 ml-2" />
              إجراءات ({selectedTaskIds.length})
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <span>تغيير الحالة</span>
                <ChevronLeft className="w-4 h-4" />
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent align="end">
                {taskStatuses.filter(s => s.is_active).map(status => (
                  <DropdownMenuItem
                    key={status.id}
                    onClick={() => {
                      bulkStatusChangeMutation.mutate({ taskIds: selectedTaskIds, statusId: status.id });
                    }}
                  >
                    <div 
                      className="w-3 h-3 rounded-full ml-2"
                      style={{ backgroundColor: status.color }}
                    />
                    {status.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={() => {
                localStorage.setItem('bulk_task_ids', JSON.stringify(selectedTaskIds));
                window.location.href = createPageUrl("BulkChangePriority");
              }}
            >
              <Badge className="w-4 h-4 ml-2" />
              تغيير الأولوية
            </DropdownMenuItem>
            
            <DropdownMenuItem 
              onClick={() => {
                localStorage.setItem('bulk_task_ids', JSON.stringify(selectedTaskIds));
                window.location.href = createPageUrl("BulkAssignTasks");
              }}
            >
              <User className="w-4 h-4 ml-2" />
              تعيين المسند إليه
            </DropdownMenuItem>
            
            <DropdownMenuItem 
              onClick={() => {
                localStorage.setItem('bulk_task_ids', JSON.stringify(selectedTaskIds));
                window.location.href = createPageUrl("BulkChangeDates");
              }}
            >
              <CalendarDays className="w-4 h-4 ml-2" />
              تعديل التواريخ
            </DropdownMenuItem>
            
            <DropdownMenuItem 
              onClick={() => {
                localStorage.setItem('bulk_task_ids', JSON.stringify(selectedTaskIds));
                window.location.href = createPageUrl("BulkManageTags");
              }}
            >
              <ListTodo className="w-4 h-4 ml-2" />
              إدارة الوسوم
            </DropdownMenuItem>
            
            <DropdownMenuItem 
              onClick={() => {
                localStorage.setItem('bulk_task_ids', JSON.stringify(selectedTaskIds));
                window.location.href = createPageUrl("BulkSetRecurrence");
              }}
            >
              <Clock className="w-4 h-4 ml-2" />
              إعداد التكرار
            </DropdownMenuItem>
            
            <DropdownMenuItem 
              onClick={() => {
                localStorage.setItem('bulk_task_ids', JSON.stringify(selectedTaskIds));
                window.location.href = createPageUrl("BulkSetReminder");
              }}
            >
              <Bell className="w-4 h-4 ml-2" />
              إعداد التذكير
            </DropdownMenuItem>
            
            <DropdownMenuItem 
              onClick={() => {
                localStorage.setItem('bulk_task_ids', JSON.stringify(selectedTaskIds));
                window.location.href = createPageUrl("BulkAddComment");
              }}
            >
              <MessageSquare className="w-4 h-4 ml-2" />
              إضافة تعليق
            </DropdownMenuItem>
            
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={() => {
                const deletableTasks = computeDeletableTasks(selectedTaskIds);
                if (deletableTasks.length === 0) {
                  window.dispatchEvent(new CustomEvent('showBulkDeleteToast', { 
                    detail: { type: 'no_permission' }
                  }));
                  return;
                }
                const skippedCount = selectedTaskIds.length - deletableTasks.length;
                const msg = skippedCount > 0
                  ? `سيتم حذف ${deletableTasks.length} مهمة فقط (${skippedCount} مهمة لا تملك صلاحية حذفها). هل تريد المتابعة؟`
                  : `هل تريد حذف ${deletableTasks.length} مهمة؟`;
                if (confirm(msg)) {
                  bulkDeleteMutation.mutate({ deletableIds: deletableTasks, skippedCount });
                }
              }}
              className="text-red-600"
            >
              <Trash2 className="w-4 h-4 ml-2" />
              حذف المحدد
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    } else {
      bulkActionsRootRef.current.render(null);
    }
  }, [selectedTaskIds, filteredTasks, taskStatuses, tasks, currentUser, allUsers, permissionGroups]);

  // رسم زر تحميل مهام أقدم في هيدر الصفحة (يبقى ظاهراً دائماً)
  React.useEffect(() => {
    if (!loadMoreRootRef.current) return;
    if (isLoading) {
      loadMoreRootRef.current.render(null);
      return;
    }
    const noMore = !hasMoreTasks;
    loadMoreRootRef.current.render(
      <Button
        onClick={loadMoreTasks}
        disabled={loadingMore || noMore}
        variant="outline"
        size="icon"
        title={noMore ? "لا توجد مهام أقدم" : loadingMore ? "جاري التحميل..." : `تحميل مهام أقدم (${tasks.length} محمّل)`}
        className={`h-9 w-9 bg-white shadow-sm ${
          noMore
            ? "border-gray-200 text-gray-300 cursor-not-allowed"
            : "border-teal-400 text-teal-700 hover:bg-teal-50"
        }`}
      >
        <RefreshCw className={`w-4 h-4 ${loadingMore ? "animate-spin" : ""}`} />
      </Button>
    );
  }, [isLoading, hasMoreTasks, loadingMore, tasks.length, loadMoreTasks]);

  // عرض شاشة التحميل أثناء التحقق من الصلاحيات
  if (checkingAccess) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center" dir="rtl">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600 mx-auto mb-4"></div>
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
            ليس لديك صلاحية للوصول إلى نظام إدارة المهام. يرجى التواصل مع المسؤول.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-2 md:p-4 lg:p-6 bg-gray-50 dark:bg-gray-900" style={{ minHeight: '100vh', overflow: 'visible' }} dir="rtl">
      {/* Mobile Controls - Show only on mobile */}
      <div className="lg:hidden mb-4">
        <MobileTasksControls
          canCreateTask={true}
          onOpenCustomize={() => setShowCustomizeDialog(true)}
          onToggleFocusMode={() => {
            if (isFocusModeActive) {
              setShowFocusExitDialog(true);
            } else {
              setShowFocusSelection(true);
            }
          }}
          onToggleSubtasks={() => {
            const params = new URLSearchParams(location.search);
            const current = params.get("showSubTasks") === "true";
            params.set("showSubTasks", (!current).toString());
            window.history.replaceState({}, '', `${location.pathname}?${params.toString()}`);
          }}
          focusModeActive={isFocusModeActive}
          subtasksVisible={showSubTasks}
        />
      </div>

      <div className="w-full">

        {/* Tasks Views */}
        {isLoading ? (
          <Card className="p-6">
            <div className="space-y-4">
              {Array(5)
                .fill(0)
                .map((_, i) => (
                  <Skeleton key={i} className="h-16" />
                ))}
            </div>
          </Card>
        ) : viewMode === "calendar" ? (
          <TasksCalendarView 
            tasks={filteredTasks} 
            taskStatuses={taskStatuses} 
            users={users} 
          />
        ) : viewMode === "gantt" ? (
          <TasksGanttView 
            tasks={filteredTasks} 
            taskStatuses={taskStatuses} 
            users={users} 
          />
        ) : viewMode === "table" ? (
          <Card className="shadow-lg border-none overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50">
                    <TableHead className="text-center border-l w-12">
                      <input
                        type="checkbox"
                        checked={selectedTaskIds.length > 0 && selectedTaskIds.length === paginatedTasks.length}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedTaskIds(paginatedTasks.map(t => t.id));
                          } else {
                            setSelectedTaskIds([]);
                          }
                        }}
                        className="w-4 h-4 rounded border-gray-300"
                      />
                    </TableHead>
                    <TableHead className="text-center border-l">رقم المهمة</TableHead>
                    <TableHead className="text-center border-l">العنوان</TableHead>
                    <TableHead className="text-center border-l">النوع</TableHead>
                    <TableHead className="text-center border-l">الحالة</TableHead>
                    <TableHead className="text-center border-l">الأولوية</TableHead>
                    <TableHead className="text-center border-l">المسند إليه</TableHead>
                    <TableHead className="text-center border-l">تاريخ الاستحقاق</TableHead>
                    <TableHead className="text-center border-l">المهام الفرعية</TableHead>
                    <TableHead className="text-center sticky left-0 bg-gray-50">الإجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedTasks.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center py-12">
                        <ListTodo className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                        <p className="text-gray-500">لا توجد مهام</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedTasks.map((task) => {
                      const status = getStatusById(task.status_id);
                      const assignees = (task.assignee_ids || []).map((id) =>
                        getUserById(id)
                      );
                      const subTasksCount = getSubTasksCount(task.id);

                      return (
                        <TableRow key={task.id} className="hover:bg-gray-50">
                          <TableCell className="text-center border-l">
                            <input
                              type="checkbox"
                              checked={selectedTaskIds.includes(task.id)}
                              onChange={() => {
                                setSelectedTaskIds(prev => 
                                  prev.includes(task.id) 
                                    ? prev.filter(id => id !== task.id)
                                    : [...prev, task.id]
                                );
                              }}
                              className="w-4 h-4 rounded border-gray-300"
                            />
                          </TableCell>
                          <TableCell className="text-center border-l font-mono">
                            {task.task_number || "-"}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <Link
                              to={createPageUrl("TaskDetails") + `?id=${task.id}`}
                              className="text-teal-600 hover:underline font-medium"
                            >
                              {task.title}
                            </Link>
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <Badge variant="outline">
                              {taskTypeLabels[task.task_type] || "فردية"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {status ? (
                              <div className="flex flex-col items-center gap-0.5">
                                <Badge
                                  style={{
                                    backgroundColor: status.color + "20",
                                    color: status.color,
                                    borderColor: status.color,
                                  }}
                                >
                                  {status.name}
                                </Badge>
                                {status.subtitle && (
                                  <span className="text-[10px] text-gray-400">{status.subtitle}</span>
                                )}
                              </div>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {(() => {
                              const priority = taskPriorities.find(p => p.id === task.priority_id);
                              return priority ? (
                                <Badge
                                  style={{
                                    backgroundColor: priority.color + "20",
                                    color: priority.color,
                                    borderColor: priority.color,
                                  }}
                                >
                                  {priority.name}
                                </Badge>
                              ) : "-";
                            })()}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <div className="flex items-center justify-center gap-1">
                              {assignees.slice(0, 2).map((user, idx) => (
                                user?.profile_image ? (
                                  <img
                                    key={idx}
                                    src={user.profile_image}
                                    alt={user?.display_name || user?.email}
                                    title={user?.display_name || user?.email}
                                    className="w-8 h-8 rounded-full object-cover border border-gray-200 shrink-0"
                                    style={{ minWidth: '32px', minHeight: '32px' }}
                                  />
                                ) : (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-teal-100 text-teal-700 text-xs font-medium shrink-0"
                                    title={user?.display_name || user?.email}
                                    style={{ minWidth: '32px', minHeight: '32px' }}
                                  >
                                    {(user?.display_name || user?.email || "؟").charAt(0)}
                                  </span>
                                )
                              ))}
                              {assignees.length > 2 && (
                                <span className="text-xs text-gray-500">
                                  +{assignees.length - 2}
                                </span>
                              )}
                              {/* Mentioned Assignees */}
                              {task.mentioned_assignee_ids?.length > 0 && (
                                <>
                                  {assignees.length > 0 && <span className="text-gray-300 mx-1">|</span>}
                                  {task.mentioned_assignee_ids.slice(0, 2).map((id) => {
                                    const mentionedUser = getUserById(id);
                                    return mentionedUser?.profile_image ? (
                                      <img
                                        key={id}
                                        src={mentionedUser.profile_image}
                                        alt={mentionedUser?.display_name || mentionedUser?.email}
                                        title={`@ ${mentionedUser?.display_name || mentionedUser?.email}`}
                                        className="w-8 h-8 rounded-full object-cover border-2 border-purple-400 shrink-0"
                                        style={{ minWidth: '32px', minHeight: '32px' }}
                                      />
                                    ) : (
                                      <span
                                        key={id}
                                        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-purple-100 text-purple-700 text-xs font-medium shrink-0 border-2 border-purple-400"
                                        title={`@ ${mentionedUser?.display_name || mentionedUser?.email}`}
                                        style={{ minWidth: '32px', minHeight: '32px' }}
                                      >
                                        {(mentionedUser?.display_name || mentionedUser?.email || "؟").charAt(0)}
                                      </span>
                                    );
                                  })}
                                  {task.mentioned_assignee_ids.length > 2 && (
                                    <span className="text-xs text-purple-500">
                                      +{task.mentioned_assignee_ids.length - 2}
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {task.due_date ? (
                              (() => {
                                const dueDateStatus = getDueDateStatus(task, taskSettings, taskStatuses);
                                if (!dueDateStatus) return formatDateTime(task.due_date);
                                return (
                                  <div className="space-y-1">
                                    <div
                                      className="inline-block px-3 py-1 rounded text-sm font-medium"
                                      style={{
                                        backgroundColor: dueDateStatus.color + '20',
                                        color: dueDateStatus.color,
                                        border: `1px solid ${dueDateStatus.color}`
                                      }}
                                    >
                                      {dueDateStatus.fullText}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      {dueDateStatus.dateTimeFormatted}
                                    </div>
                                  </div>
                                );
                              })()
                            ) : "-"}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {subTasksCount > 0 ? (
                              <Badge variant="outline" className="bg-purple-50 text-purple-700">
                                {subTasksCount} مهام فرعية
                              </Badge>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell className="text-center sticky left-0 bg-white">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                 <DropdownMenuItem asChild>
                                   <Link to={createPageUrl("TaskDetails") + `?id=${task.id}`}>
                                     <Eye className="w-4 h-4 ml-2" />
                                     عرض
                                   </Link>
                                 </DropdownMenuItem>
                                 {canEditTask(task) && (
                                   <DropdownMenuItem asChild>
                                     <Link to={createPageUrl("EditTask") + `?id=${task.id}`}>
                                       <Edit className="w-4 h-4 ml-2" />
                                       تعديل
                                     </Link>
                                   </DropdownMenuItem>
                                 )}
                                 {canDeleteTask(task) && (
                                   <>
                                     <DropdownMenuSeparator />
                                     <DropdownMenuItem
                                       className="text-red-600"
                                       onClick={() => {
                                         if (confirm(`هل تريد حذف المهمة "${task.title}"؟`)) {
                                           bulkDeleteMutation.mutate({ deletableIds: [task.id], skippedCount: 0 });
                                         }
                                       }}
                                     >
                                       <Trash2 className="w-4 h-4 ml-2" />
                                       حذف
                                     </DropdownMenuItem>
                                   </>
                                 )}
                               </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t">
                <div className="text-sm text-gray-500">
                  عرض {(currentPage - 1) * itemsPerPage + 1} -{" "}
                  {Math.min(currentPage * itemsPerPage, filteredTasks.length)} من{" "}
                  {filteredTasks.length}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </Card>
        ) : viewMode === "workload" ? (
           <WorkloadViewMode tasks={[...filteredTasks, ...myDraftTasks]} users={users} taskStatuses={taskStatuses} taskSettings={taskSettings} currentUser={currentUser} />
        ) : viewMode === "kanban" ? (
           // Kanban View with Tree Structure
           <KanbanTreeView
              tasks={tasks}
              filteredTasks={filteredTasks}
              draftTasks={myDraftTasks}
              onConvertDraft={handleConvertDraft}
              inboxItems={inboxItems}
              onConvertInboxToTask={handleConvertInboxToTask}
              inboxCardSettings={inboxCardSettings}
              showInbox={showInbox}
              showCalendar={showCalendar}
              kanbanSort={kanbanSort}
              manualOrder={manualOrder}
              taskPriorities={taskPriorities}
              taskStatuses={taskStatuses}
              users={users}
              cardSettings={cardSettings}
              subtaskCardSettings={subtaskCardSettings}
              taskTypeLabels={taskTypeLabels}
              getSubTasksCount={getSubTasksCount}
              getCommentsCount={getCommentsCount}
              getUnreadCommentsCount={getUnreadCommentsCount}
              taskComments={taskComments}
              getReminderText={getReminderText}
              getRecurrenceText={getRecurrenceText}
              onDragEnd={handleDragEnd}
              getUserById={getUserById}
              getStatusById={getStatusById}
              showSubTasksTree={showSubTasks}
              isFocusModeActive={isFocusModeActive}
              toast={toast}
              taskSettings={taskSettings}
              selectedTaskIds={selectedTaskIds}
              onTaskSelect={(taskId) => {
                setSelectedTaskIds(prev => 
                  prev.includes(taskId) 
                    ? prev.filter(id => id !== taskId)
                    : [...prev, taskId]
                );
              }}
              canDeleteTask={canDeleteTask}
              onDeleteTask={(taskId) => {
                const task = tasks.find(t => t.id === taskId);
                if (task && canDeleteTask(task)) {
                  bulkDeleteMutation.mutate({ deletableIds: [taskId], skippedCount: 0 });
                }
              }}
              canEditTask={canEditTask}
              currentUser={currentUser}
              onReviewApprove={handleCardReviewApprove}
              onReviewReject={handleCardReviewReject}
              collapseAlwaysStatusIds={cardSettings?.collapseAlwaysStatusIds || []}
              collapseIfEmptyStatusIds={cardSettings?.collapseIfEmptyStatusIds || []}
              />
        ) : (
          <Card className="p-6 text-center text-gray-500">
            اختر طريقة عرض
          </Card>
        )}

        </div>

      {/* Filter Sidebar */}
      <TasksFilterSidebar
        isOpen={showFilterSidebar}
        onClose={() => setShowFilterSidebar(false)}
        filters={advancedFilters}
        onFiltersChange={setAdvancedFilters}
        taskStatuses={taskStatuses}
        taskPriorities={taskPriorities}
        users={users}
      />

      {/* Customize Dialog */}
      <TasksCustomizeDialog
        isOpen={showCustomizeDialog}
        onClose={() => setShowCustomizeDialog(false)}
        initialSettings={cardSettings}
        initialSubtaskSettings={subtaskCardSettings}
        initialInboxSettings={inboxCardSettings}
        taskStatuses={taskStatuses}
        onSave={async (newSettings, newSubtaskSettings, newInboxSettings) => {
          setCardSettings(newSettings);
          setSubtaskCardSettings(newSubtaskSettings);
          if (newInboxSettings) setInboxCardSettings(newInboxSettings);
          try {
            await base44.auth.updateMe({ 
              tasks_card_settings: newSettings,
              tasks_subtask_card_settings: newSubtaskSettings,
              tasks_inbox_card_settings: newInboxSettings || inboxCardSettings
            });
            toast({ title: "✓ تم حفظ تخصيص البطاقات بنجاح" });
            setShowCustomizeDialog(false);
          } catch (error) {
            console.error("Error saving card settings:", error);
            toast({ title: "حدث خطأ أثناء الحفظ", variant: "destructive" });
          }
        }}
      />

      {/* Focus Mode Selection Overlay */}
      <FocusModeSelectionOverlay
        isOpen={showFocusSelection}
        tasks={filteredTasks.filter(t => {
          // Only show tasks that are not already in focus columns
          const focusStatuses = taskStatuses.filter(s => s.is_focus_mode_eligible === true);
          return !focusStatuses.some(s => s.id === t.status_id);
        })}
        taskStatuses={taskStatuses}
        taskPriorities={taskPriorities}
        users={users}
        selectedTasks={selectedFocusTasks}
        onTaskSelect={(taskId) => {
          setSelectedFocusTasks(prev => 
            prev.includes(taskId) 
              ? prev.filter(id => id !== taskId)
              : [...prev, taskId]
          );
        }}
        focusStatus={taskStatuses.find(s => s.is_focus_mode_eligible === true)}
        maxTasks={taskStatuses.find(s => s.is_focus_mode_eligible === true)?.max_tasks_in_focus_mode || 3}
        originalTasks={tasks}
        onConfirm={async () => {
          // Move selected tasks to focus status
          const focusStatus = taskStatuses.find(s => s.is_focus_mode_eligible === true);
          if (!focusStatus || selectedFocusTasks.length === 0) return;

          try {
            // Update tasks in parallel - save previous status
            await Promise.all(
              selectedFocusTasks.map(taskId => {
                const originalTask = tasks.find(t => t.id === taskId);
                return base44.entities.Task.update(taskId, {
                  status_id: focusStatus.id,
                  previous_status_id: originalTask?.status_id || null,
                });
              })
            );

            // Update local state
            setTasks(prevTasks =>
              prevTasks.map(task =>
                selectedFocusTasks.includes(task.id)
                  ? { ...task, status_id: focusStatus.id, previous_status_id: task.status_id }
                  : task
              )
            );

            // Activate focus mode
            setIsFocusModeActive(true);
            localStorage.setItem('tasks_focus_mode', 'true');
            setShowFocusSelection(false);
            setSelectedFocusTasks([]);

            toast({
              title: "✓ تم تفعيل وضع التركيز",
              description: `تم نقل ${selectedFocusTasks.length} مهمة إلى وضع التركيز`,
            });
          } catch (error) {
            console.error("Error moving tasks to focus:", error);
            toast({
              title: "خطأ",
              description: "فشل في نقل المهام",
              variant: "destructive",
            });
          }
        }}
        onCancel={() => {
          setShowFocusSelection(false);
          setSelectedFocusTasks([]);
        }}
      />

      {/* Focus Mode Exit Dialog */}
      <FocusModeExitDialog
        isOpen={showFocusExitDialog}
        focusTasks={tasks.filter(t => {
          const focusStatuses = taskStatuses.filter(s => s.is_focus_mode_eligible === true);
          return focusStatuses.some(s => s.id === t.status_id);
        })}
        taskStatuses={taskStatuses}
        onConfirm={async (targetStatusId, revertToPrevious) => {
          const focusStatuses = taskStatuses.filter(s => s.is_focus_mode_eligible === true);
          const focusTasksList = tasks.filter(t => focusStatuses.some(s => s.id === t.status_id));

          try {
            // Move all focus tasks - either revert or to target status
            await Promise.all(
              focusTasksList.map(task => {
                const newStatus = revertToPrevious && task.previous_status_id 
                  ? task.previous_status_id 
                  : targetStatusId;
                return base44.entities.Task.update(task.id, { 
                  status_id: newStatus, 
                  previous_status_id: null 
                });
              })
            );

            // Update local state
            setTasks(prevTasks =>
              prevTasks.map(task => {
                const focusTask = focusTasksList.find(ft => ft.id === task.id);
                if (focusTask) {
                  const newStatus = revertToPrevious && task.previous_status_id 
                    ? task.previous_status_id 
                    : targetStatusId;
                  return { ...task, status_id: newStatus, previous_status_id: null };
                }
                return task;
              })
            );

            // Deactivate focus mode
            setIsFocusModeActive(false);
            localStorage.setItem('tasks_focus_mode', 'false');
            setShowFocusExitDialog(false);

            toast({
              title: "✓ تم إنهاء وضع التركيز",
              description: revertToPrevious 
                ? `تم إرجاع ${focusTasksList.length} مهمة للحالة السابقة`
                : `تم نقل ${focusTasksList.length} مهمة`,
            });
          } catch (error) {
            console.error("Error moving tasks:", error);
            toast({
              title: "خطأ",
              description: "فشل في نقل المهام",
              variant: "destructive",
            });
          }
        }}
        onCancel={() => setShowFocusExitDialog(false)}
      />
      </div>
      );
}