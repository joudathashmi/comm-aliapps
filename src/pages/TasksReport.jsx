import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  CheckSquare,
  Clock,
  AlertCircle,
  TrendingUp,
  Download,
  Search,
  Users,
  Filter,
  FileSpreadsheet,
  Printer,
  ChevronDown,
  ChevronUp,
  PanelLeftOpen,
  RotateCcw,
  MessageSquare,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useState as useStateReact } from "react";
import TaskSlidePanel from "@/components/tasks/TaskSlidePanel";

const formatDate = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const seconds = String(d.getSeconds()).padStart(2, "0");
  const ampm = hours >= 12 ? "م" : "ص";
  const h12 = hours % 12 || 12;
  return {
    date: `${year}/${month}/${day}`,
    time: `${String(h12).padStart(2, "0")}:${minutes}:${seconds} ${ampm}`,
  };
};

const DateTimeCell = ({ dateStr, className = "" }) => {
  const parts = formatDate(dateStr);
  if (!parts) return <span className="text-gray-400">-</span>;
  return (
    <div className={`flex flex-col items-center leading-tight ${className}`}>
      <span className="font-medium text-gray-800">{parts.date}</span>
      <span className="text-xs text-gray-500">{parts.time}</span>
    </div>
  );
};

const getApprovalRound = (rejectCount) => {
  if (rejectCount === 0) return { label: "من أول مرة", color: "bg-green-100 text-green-700" };
  if (rejectCount === 1) return { label: "من ثاني مرة", color: "bg-yellow-100 text-yellow-700" };
  if (rejectCount === 2) return { label: "من ثالث مرة", color: "bg-orange-100 text-orange-700" };
  return { label: `من المرة ${rejectCount + 1}`, color: "bg-red-100 text-red-700" };
};

export default function TasksReport() {
  const [tasks, setTasks] = useState([]);
  const [taskStatuses, setTaskStatuses] = useState([]);
  const [taskPriorities, setTaskPriorities] = useState([]);
  const [users, setUsers] = useState([]);
  const [taskHistory, setTaskHistory] = useState([]);
  const [taskComments, setTaskComments] = useState([]);
  const [taskSettings, setTaskSettings] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [showTaskPanel, setShowTaskPanel] = useState(false);

  // Filters
  const [searchUser, setSearchUser] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [filterUser, setFilterUser] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Expanded employee
  const [expandedUserId, setExpandedUserId] = useState(null);
  const [detailSearch, setDetailSearch] = useState("");
  const [detailStatusFilter, setDetailStatusFilter] = useState("all");
  const [detailTaskNumberSearch, setDetailTaskNumberSearch] = useState("");
  const [detailPriorityFilter, setDetailPriorityFilter] = useState("all");
  const [detailStartDateFilter, setDetailStartDateFilter] = useState("");
  const [detailDueDateFilter, setDetailDueDateFilter] = useState("");
  const [detailCompletedDateFilter, setDetailCompletedDateFilter] = useState("");
  const [detailRejectCountFilter, setDetailRejectCountFilter] = useState("all");
  const [detailApprovalRoundFilter, setDetailApprovalRoundFilter] = useState("all");
  const [detailCommentsFilter, setDetailCommentsFilter] = useState("all");
  const [detailCompletionStatusTabFilter, setDetailCompletionStatusTabFilter] = useState("all");

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const [tasksData, statusesData, prioritiesData, usersResp, historyData, commentsData, settingsData] = await Promise.all([
          base44.entities.Task.list("-created_date", 2000),
          base44.entities.TaskStatus.list("order"),
          base44.entities.TaskPriority.filter({ is_active: true }),
          base44.functions.invoke("getAllUsers"),
          base44.entities.TaskHistory.list("-created_date", 5000),
          base44.entities.TaskComment.list("-created_date", 5000),
          base44.entities.TaskSettings.list(),
        ]);
        const loadedTasks = tasksData || [];
        setTasks(loadedTasks);
        setTaskStatuses(statusesData || []);
        setTaskPriorities((prioritiesData || []).sort((a, b) => (a.order || 0) - (b.order || 0)));
        setTaskHistory(historyData || []);
        setTaskComments(commentsData || []);
        setTaskSettings(settingsData?.[0] || null);

        // بناء قائمة المستخدمين من getAllUsers
        const fetchedUsers = usersResp.data?.users || [];
        const userMap = {};
        fetchedUsers.forEach(u => { userMap[u.id] = u; });

        // إضافة أي مستخدم موجود في المهام كـ assignee ولكنه غائب عن getAllUsers
        // (يحدث مع الـ app admins / collaborators)
        loadedTasks.forEach(t => {
          (t.assignee_ids || []).forEach(aid => {
            if (!userMap[aid]) {
              // بناء بيانات المستخدم من بيانات المهمة
              // إذا كان المُعيَّن هو نفسه المنشئ للمهمة
              if (t.assigner_id === aid && t.created_by) {
                userMap[aid] = {
                  id: aid,
                  email: t.created_by,
                  full_name: t.created_by,
                  display_name: t.created_by,
                  role: 'admin',
                  is_active: true,
                  admin_approved: true,
                  profile_image: '',
                  permission_group_ids: [],
                  company_ids: [],
                };
              }
            }
          });
          // أيضاً إذا كان المنشئ هو المُعيَّن في مهمة أخرى
          if (t.assigner_id && !userMap[t.assigner_id] && t.created_by) {
            // نحتفظ بـ email فقط - الاسم سيأتي من STATIC_ADMIN_USERS في getAllUsers
          }
        });

        setUsers(Object.values(userMap));
      } catch (e) {
        console.error(e);
      }
      setIsLoading(false);
    };
    load();
  }, []);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filterStatus !== "all" && t.status_id !== filterStatus) return false;
      if (filterPriority !== "all" && t.priority_id !== filterPriority) return false;
      if (filterUser !== "all" && !t.assignee_ids?.includes(filterUser)) return false;
      if (dateFrom && new Date(t.created_date) < new Date(dateFrom)) return false;
      if (dateTo && new Date(t.created_date) > new Date(dateTo + "T23:59:59")) return false;
      return true;
    });
  }, [tasks, filterStatus, filterPriority, filterUser, dateFrom, dateTo]);

  const stats = useMemo(() => {
    const finalStatusIds = taskStatuses.filter((s) => s.is_final).map((s) => s.id);
    const reviewStatusIds = taskStatuses.filter((s) => s.requires_assigner_review).map((s) => s.id);
    const total = filteredTasks.length;
    const completed = filteredTasks.filter((t) => finalStatusIds.includes(t.status_id)).length;
    const now = new Date();
    const overdue = filteredTasks.filter(
      (t) => !finalStatusIds.includes(t.status_id) &&
             !t.executor_completed_date &&
             t.due_date && new Date(t.due_date) < now
    ).length;
    const inProgress = total - completed - overdue;
    return { total, completed, overdue, inProgress };
  }, [filteredTasks, taskStatuses]);

  // Per-employee summary data
  const employeeData = useMemo(() => {
    const finalStatusIds = taskStatuses.filter((s) => s.is_final).map((s) => s.id);
    const reviewStatusIds = taskStatuses.filter((s) => s.requires_assigner_review).map((s) => s.id);
    const now = new Date();
    const assigneeSet = new Set();
    filteredTasks.forEach((t) => (t.assignee_ids || []).forEach((id) => assigneeSet.add(id)));

    return Array.from(assigneeSet)
      .map((userId) => {
        let user = users.find((u) => u.id === userId);
        // إذا لم يُوجد المستخدم في القائمة، نبنيه من بيانات المهام
        if (!user) {
          const taskWithUser = filteredTasks.find(t => 
            (t.assignee_ids || []).includes(userId) && t.assigner_id === userId && t.created_by
          ) || filteredTasks.find(t => (t.assignee_ids || []).includes(userId) && t.created_by);
          if (taskWithUser) {
            user = {
              id: userId,
              email: taskWithUser.created_by || '',
              full_name: taskWithUser.created_by || userId,
              display_name: taskWithUser.created_by || userId,
              role: 'admin',
              is_active: true,
              profile_image: '',
            };
          } else {
            return null;
          }
        }
        const userTasks = filteredTasks.filter((t) => t.assignee_ids?.includes(userId));
        const total = userTasks.length;
        const completed = userTasks.filter((t) => finalStatusIds.includes(t.status_id)).length;
        const overdue = userTasks.filter(
          (t) => !finalStatusIds.includes(t.status_id) &&
                 !t.executor_completed_date &&
                 t.due_date && new Date(t.due_date) < now
        ).length;
        const inProgress = total - completed - overdue;
        const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

        // avg days
        const completedTasks = userTasks.filter(
          (t) => finalStatusIds.includes(t.status_id) && t.completed_date && t.created_date
        );
        let avgDays = 0;
        if (completedTasks.length > 0) {
          const totalDays = completedTasks.reduce((sum, t) => {
            return sum + (new Date(t.completed_date) - new Date(t.created_date)) / 86400000;
          }, 0);
          avgDays = (totalDays / completedTasks.length).toFixed(1);
        }

        // total rejections across all tasks
        const totalRejections = userTasks.reduce((sum, t) => {
          return sum + taskHistory.filter(
            (h) => h.task_id === t.id && (h.action_type === "review_rejected" || h.action_type === "reassigned_after_rejection")
          ).length;
        }, 0);

        return {
          userId,
          name: user.display_name || user.full_name || user.email,
          email: user.email,
          profileImage: user.profile_image,
          total, completed, overdue, inProgress, completionRate, avgDays, totalRejections,
        };
      })
      .filter(Boolean)
      .filter((e) =>
        searchUser === "" ||
        e.name.toLowerCase().includes(searchUser.toLowerCase()) ||
        e.email.toLowerCase().includes(searchUser.toLowerCase())
      )
      .sort((a, b) => b.total - a.total);
  }, [filteredTasks, taskStatuses, users, searchUser, taskHistory]);

  // Tasks for selected employee
  // حساب عدد المهام لكل فلتر للموظف المختار
  const getEmployeeFilterCounts = (userId) => {
    const finalStatusIds = taskStatuses.filter((s) => s.is_final).map((s) => s.id);
    const userTasks = filteredTasks.filter((t) => t.assignee_ids?.includes(userId));
    
    return {
      statuses: Object.fromEntries(
        taskStatuses.map(s => [s.id, userTasks.filter(t => t.status_id === s.id).length])
      ),
      priorities: Object.fromEntries(
        taskPriorities.map(p => [p.id, userTasks.filter(t => t.priority_id === p.id).length])
      ),
      completionStatuses: {
        "all": userTasks.length,
        "اكتملت قبل البداية": userTasks.filter(t => {
          const isFinal = finalStatusIds.includes(t.status_id);
          if (isFinal && t.completed_date && t.start_date) {
            return new Date(t.completed_date) < new Date(t.start_date);
          }
          return false;
        }).length,
        "اكتملت في الوقت": userTasks.filter(t => {
          const isFinal = finalStatusIds.includes(t.status_id);
          if (isFinal && t.completed_date && t.due_date) {
            const isBeforeStart = t.start_date && new Date(t.completed_date) < new Date(t.start_date);
            return new Date(t.completed_date) <= new Date(t.due_date) && !isBeforeStart;
          }
          return false;
        }).length,
        "اكتملت ولكن متأخرة": userTasks.filter(t => {
          const isFinal = finalStatusIds.includes(t.status_id);
          if (isFinal && t.completed_date && t.due_date) {
            return new Date(t.completed_date) > new Date(t.due_date);
          }
          return false;
        }).length,
        "متأخرة ولم تكتمل حتى الآن": userTasks.filter(t => {
        const isFinal = finalStatusIds.includes(t.status_id);
        const isOverdue = !isFinal && t.due_date && new Date(t.due_date) < new Date();
        return isOverdue;
        }).length,
        "قيد التنفيذ لم تستحق بعد": userTasks.filter(t => {
        const isFinal = finalStatusIds.includes(t.status_id);
        const isOnSchedule = !isFinal && t.due_date && new Date(t.due_date) >= new Date();
        return isOnSchedule;
        }).length
      }
    };
  };

  const employeeFilterCounts = expandedUserId ? getEmployeeFilterCounts(expandedUserId) : {};

  const employeeTaskDetails = useMemo(() => {
    if (!expandedUserId) return [];
    const finalStatusIds = taskStatuses.filter((s) => s.is_final).map((s) => s.id);
    const reviewStatusIds = taskStatuses.filter((s) => s.requires_assigner_review).map((s) => s.id);
    const now = new Date();

    return filteredTasks
      .filter((t) => t.assignee_ids?.includes(expandedUserId))
      .filter((t) => {
        if (detailStatusFilter !== "all" && t.status_id !== detailStatusFilter) return false;
        if (detailPriorityFilter !== "all" && t.priority_id !== detailPriorityFilter) return false;
        if (detailSearch && !t.title?.toLowerCase().includes(detailSearch.toLowerCase())) return false;
        if (detailTaskNumberSearch && !t.task_number?.toLowerCase().includes(detailTaskNumberSearch.toLowerCase())) return false;
        if (detailStartDateFilter && t.start_date && !t.start_date.startsWith(detailStartDateFilter)) return false;
        if (detailDueDateFilter && t.due_date && !t.due_date.startsWith(detailDueDateFilter)) return false;
        if (detailCompletedDateFilter && t.completed_date && !t.completed_date.startsWith(detailCompletedDateFilter)) return false;
        return true;
      })
      .map((t) => {
        const rejectionHistory = taskHistory.filter(
          (h) => h.task_id === t.id && (h.action_type === "review_rejected" || h.action_type === "reassigned_after_rejection")
        );
        const rejectCount = rejectionHistory.length;
        const approvalRound = getApprovalRound(rejectCount);
        const status = taskStatuses.find((s) => s.id === t.status_id);
        const priority = taskPriorities.find((p) => p.id === t.priority_id);
        const commentsCount = taskComments.filter((c) => c.task_id === t.id).length;
        // متأخرة لم تكتمل = لم تنته نهائياً + لم ينهِ المنفذ بعد (ليست قيد المراجعة) + تجاوزت الاستحقاق
        const isOverdue = !finalStatusIds.includes(t.status_id) &&
                          !t.executor_completed_date &&
                          t.due_date && new Date(t.due_date) < now;
        const isFinal = finalStatusIds.includes(t.status_id);

        // حالة الإكمال: مقارنة completed_date مع start_date وdue_date
        let completionStatus = null;
        if (isFinal && t.completed_date) {
          const completedAt = new Date(t.completed_date);
          if (t.start_date && completedAt < new Date(t.start_date)) {
            completionStatus = { label: "اكتملت قبل البداية", color: "bg-purple-100 text-purple-700" };
          } else if (t.due_date && completedAt <= new Date(t.due_date)) {
            completionStatus = { label: "اكتملت في الوقت", color: "bg-green-100 text-green-700" };
          } else {
            completionStatus = { label: "اكتملت ولكن متأخرة", color: "bg-red-100 text-red-700" };
          }
        } else if (isOverdue && !isFinal) {
          completionStatus = { label: "متأخرة ولم تكتمل حتى الآن", color: "bg-orange-100 text-orange-700" };
        }

        return { ...t, rejectCount, approvalRound, status, priority, commentsCount, isOverdue, isFinal, completionStatus };
      })
      .filter((t) => {
        if (detailRejectCountFilter === "has" && t.rejectCount === 0) return false;
        if (detailRejectCountFilter === "none" && t.rejectCount > 0) return false;
        if (detailApprovalRoundFilter !== "all" && t.isFinal && t.approvalRound.label !== detailApprovalRoundFilter) return false;
        if (detailApprovalRoundFilter !== "all" && !t.isFinal) return false;
        if (detailCommentsFilter === "has" && t.commentsCount === 0) return false;
        if (detailCommentsFilter === "none" && t.commentsCount > 0) return false;
        if (detailCompletionStatusTabFilter === "قيد التنفيذ" && !(
          !finalStatusIds.includes(t.status_id) && !reviewStatusIds.includes(t.status_id) && !t.executor_completed_date && t.due_date && new Date(t.due_date) >= now
        )) return false;
        if (detailCompletionStatusTabFilter === "منتهية" && !(finalStatusIds.includes(t.status_id) && !t.completed_date)) return false;
        if (detailCompletionStatusTabFilter === "قيد المراجعة" && !(reviewStatusIds.includes(t.status_id) && t.executor_completed_date)) return false;
        // "اكتملت في الوقت" = مكتملة + completed_date <= due_date + ليست قبل البداية
        if (detailCompletionStatusTabFilter === "اكتملت في الوقت" && !(
          finalStatusIds.includes(t.status_id) && t.completed_date && t.due_date &&
          new Date(t.completed_date) <= new Date(t.due_date) &&
          !(t.start_date && new Date(t.completed_date) < new Date(t.start_date))
        )) return false;
        // "اكتملت قبل البداية" = مكتملة + completed_date < start_date
        if (detailCompletionStatusTabFilter === "اكتملت قبل البداية" && !(
          finalStatusIds.includes(t.status_id) && t.completed_date && t.start_date && new Date(t.completed_date) < new Date(t.start_date)
        )) return false;
        // "اكتملت ولكن متأخرة" = مكتملة + completed_date > due_date
        if (detailCompletionStatusTabFilter === "اكتملت ولكن متأخرة" && !(
          finalStatusIds.includes(t.status_id) && t.completed_date && t.due_date && new Date(t.completed_date) > new Date(t.due_date)
        )) return false;
        // "متأخرة ولم تكتمل حتى الآن" = غير مكتملة + due_date < now
        if (detailCompletionStatusTabFilter === "متأخرة ولم تكتمل حتى الآن" && !(
          !finalStatusIds.includes(t.status_id) && !t.executor_completed_date && t.due_date && new Date(t.due_date) < now
        )) return false;
        if (!["all", "قيد التنفيذ", "منتهية", "قيد المراجعة", "اكتملت في الوقت", "اكتملت قبل البداية", "اكتملت ولكن متأخرة", "متأخرة ولم تكتمل حتى الآن"].includes(detailCompletionStatusTabFilter) && t.completionStatus?.label !== detailCompletionStatusTabFilter) return false;
        return true;
      });
  }, [expandedUserId, filteredTasks, taskStatuses, taskPriorities, taskHistory, taskComments, detailSearch, detailTaskNumberSearch, detailStatusFilter, detailPriorityFilter, detailStartDateFilter, detailDueDateFilter, detailCompletedDateFilter, detailRejectCountFilter, detailApprovalRoundFilter, detailCommentsFilter, detailCompletionStatusTabFilter]);

  const handleExportCSV = () => {
    const headers = ["الموظف", "البريد الإلكتروني", "إجمالي المهام", "مكتملة", "قيد التنفيذ", "متأخرة", "نسبة الإنجاز %", "متوسط أيام الإنجاز", "إجمالي الرفض"];
    const rows = employeeData.map((e) => [
      e.name, e.email, e.total, e.completed, e.inProgress, e.overdue,
      e.completionRate + "%", e.avgDays, e.totalRejections,
    ]);
    const csvContent = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `tasks_report_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  const resetFilters = () => {
    setFilterStatus("all"); setFilterPriority("all");
    setFilterUser("all"); setDateFrom(""); setDateTo(""); setSearchUser("");
  };

  const selectedEmployee = users.find((u) => u.id === expandedUserId);
  const selectedEmployeeName = selectedEmployee
    ? (selectedEmployee.display_name || selectedEmployee.full_name || selectedEmployee.email)
    : "";

  return (
    <div className="p-4 md:p-6 min-h-screen bg-gray-50" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">تقرير أداء المهام</h1>
          <p className="text-gray-500 text-sm mt-1">تحليل شامل لأداء الموظفين في المهام</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="btn-primary text-white h-10">
              <Download className="w-4 h-4 ml-2" />
              تصدير التقرير
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleExportCSV} className="gap-2">
              <FileSpreadsheet className="w-4 h-4 text-green-600" />
              تصدير إلى Excel / CSV
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => window.print()} className="gap-2">
              <Printer className="w-4 h-4 text-red-600" />
              طباعة
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Filters */}
      <Card className="mb-6 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Filter className="w-4 h-4 text-teal-600" />
            خيارات التصفية
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">من تاريخ</label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9" />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">إلى تاريخ</label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9" />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">الحالة</label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="h-9"><SelectValue placeholder="جميع الحالات" /></SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="all">جميع الحالات</SelectItem>
                  {taskStatuses.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">الأولوية</label>
              <Select value={filterPriority} onValueChange={setFilterPriority}>
                <SelectTrigger className="h-9"><SelectValue placeholder="جميع الأولويات" /></SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="all">جميع الأولويات</SelectItem>
                  {taskPriorities.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">الموظف</label>
              <Select value={filterUser} onValueChange={setFilterUser}>
                <SelectTrigger className="h-9"><SelectValue placeholder="جميع الموظفين" /></SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="all">جميع الموظفين</SelectItem>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.display_name || u.full_name || u.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            <Button variant="outline" size="sm" onClick={resetFilters}>إعادة تعيين الفلاتر</Button>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: "إجمالي المهام", value: stats.total, icon: CheckSquare, bg: "bg-blue-100", color: "text-blue-600", textColor: "text-gray-900" },
          { label: "مكتملة", value: stats.completed, icon: TrendingUp, bg: "bg-green-100", color: "text-green-600", textColor: "text-green-600" },
          { label: "قيد التنفيذ", value: stats.inProgress, icon: Clock, bg: "bg-orange-100", color: "text-orange-500", textColor: "text-orange-500" },
          { label: "متأخرة", value: stats.overdue, icon: AlertCircle, bg: "bg-red-100", color: "text-red-600", textColor: "text-red-600" },
        ].map((s) => (
          <Card key={s.label} className="shadow-sm">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full ${s.bg} flex items-center justify-center shrink-0`}>
                <s.icon className={`w-5 h-5 ${s.color}`} />
              </div>
              <div>
                <p className="text-xs text-gray-500">{s.label}</p>
                <p className={`text-2xl font-bold ${s.textColor}`}>{s.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Employee Table + inline details */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="w-4 h-4 text-teal-600" />
              أداء الموظفين
              <span className="text-xs text-gray-400 font-normal">(انقر على الموظف لعرض تفاصيل مهامه)</span>
            </CardTitle>
            <div className="relative w-64">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input placeholder="بحث باسم الموظف..." value={searchUser} onChange={(e) => setSearchUser(e.target.value)} className="h-9 pr-9" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600"></div>
            </div>
          ) : employeeData.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              لا توجد بيانات
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" style={{ tableLayout: "fixed" }}>
                <colgroup>
                  <col style={{ width: "50px" }} />
                  <col style={{ width: "220px" }} />
                  <col style={{ width: "120px" }} />
                  <col style={{ width: "100px" }} />
                  <col style={{ width: "110px" }} />
                  <col style={{ width: "100px" }} />
                  <col style={{ width: "120px" }} />
                  <col style={{ width: "130px" }} />
                  <col style={{ width: "140px" }} />
                </colgroup>
                <thead>
                  <tr className="table-header-bg">
                    <th className="text-center border-l border-white/20 text-white font-semibold px-3 py-3">#</th>
                    <th className="text-center border-l border-white/20 text-white font-semibold px-3 py-3">الموظف</th>
                    <th className="text-center border-l border-white/20 text-white font-semibold px-3 py-3">إجمالي المهام</th>
                    <th className="text-center border-l border-white/20 text-white font-semibold px-3 py-3">قيد التنفيذ</th>
                    <th className="text-center border-l border-white/20 text-white font-semibold px-3 py-3">متأخرة</th>
                    <th className="text-center border-l border-white/20 text-white font-semibold px-3 py-3">مكتملة</th>
                    <th className="text-center border-l border-white/20 text-white font-semibold px-3 py-3">إجمالي الرفض</th>
                    <th className="text-center border-l border-white/20 text-white font-semibold px-3 py-3">نسبة الإنجاز</th>
                    <th className="text-center text-white font-semibold px-3 py-3">متوسط أيام الإنجاز</th>
                  </tr>
                </thead>
                <tbody>
                  {employeeData.map((emp, idx) => (
                    <React.Fragment key={emp.userId}>
                      {/* Employee summary row */}
                      <tr
                        className={`border-b cursor-pointer transition-colors ${expandedUserId === emp.userId ? "bg-teal-50" : "hover:bg-gray-50"}`}
                        onClick={() => {
                          setExpandedUserId(expandedUserId === emp.userId ? null : emp.userId);
                          setDetailSearch("");
                          setDetailStatusFilter("all");
                        }}
                      >
                        <td className="text-center border-l px-3 py-3 text-gray-500 font-medium">{idx + 1}</td>
                        <td className="border-l px-3 py-3">
                          <div className="flex items-center gap-2">
                            {emp.profileImage ? (
                              <img src={emp.profileImage} alt={emp.name} className="w-8 h-8 rounded-full object-cover shrink-0" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-bold text-sm shrink-0">
                                {emp.name.charAt(0)}
                              </div>
                            )}
                            <div className="text-right flex-1 min-w-0">
                              <p className="font-medium text-gray-900 text-sm truncate">{emp.name}</p>
                              <p className="text-xs text-gray-400 truncate">{emp.email}</p>
                            </div>
                            <div className="shrink-0">
                              {expandedUserId === emp.userId
                                ? <ChevronUp className="w-4 h-4 text-teal-600" />
                                : <ChevronDown className="w-4 h-4 text-gray-400" />}
                            </div>
                          </div>
                        </td>
                        <td className="text-center border-l px-3 py-3 font-bold text-gray-900">{emp.total}</td>
                        <td className="text-center border-l px-3 py-3">
                          <Badge className="bg-orange-100 text-orange-700 border-orange-200">{emp.inProgress}</Badge>
                        </td>
                        <td className="text-center border-l px-3 py-3">
                          <Badge className="bg-red-100 text-red-700 border-red-200">{emp.overdue}</Badge>
                        </td>
                        <td className="text-center border-l px-3 py-3">
                          <Badge className="bg-green-100 text-green-700 border-green-200">{emp.completed}</Badge>
                        </td>
                        <td className="text-center border-l px-3 py-3">
                          {emp.totalRejections > 0
                            ? <Badge className="bg-red-100 text-red-700">{emp.totalRejections} رفض</Badge>
                            : <span className="text-gray-400 text-sm">-</span>}
                        </td>
                        <td className="text-center border-l px-3 py-3">
                          <div className="flex flex-col items-center gap-1">
                            <span className="font-bold text-sm" style={{ color: emp.completionRate >= 80 ? "#16a34a" : emp.completionRate >= 50 ? "#ca8a04" : "#dc2626" }}>
                              {emp.completionRate}%
                            </span>
                            <div className="w-20 h-2 bg-gray-200 rounded-full overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${emp.completionRate}%`, backgroundColor: emp.completionRate >= 80 ? "#16a34a" : emp.completionRate >= 50 ? "#ca8a04" : "#dc2626" }} />
                            </div>
                          </div>
                        </td>
                        <td className="text-center px-3 py-3">
                          <span className="text-gray-700 font-medium">{emp.avgDays > 0 ? `${emp.avgDays} يوم` : "-"}</span>
                        </td>
                      </tr>

                      {/* Inline Task Details for this employee */}
                      {expandedUserId === emp.userId && (
                        <tr>
                          <td colSpan={9} className="p-0 border-b">
                            <div className="bg-teal-50 border-t-2 border-teal-300 p-4">

                      {/* Completion Status Distribution Tabs - فلاتر تبويبية */}
                      {(() => {
                        const finalStatusIds = taskStatuses.filter((s) => s.is_final).map((s) => s.id);
                        const reviewStatusIds = taskStatuses.filter((s) => s.requires_assigner_review).map((s) => s.id);
                        const userTasks = filteredTasks.filter((t) => t.assignee_ids?.includes(expandedUserId));
                        const statsData = {
                          "all": userTasks.length,
                          "اكتملت قبل البداية": userTasks.filter(t => finalStatusIds.includes(t.status_id) && t.completed_date && t.start_date && new Date(t.completed_date) < new Date(t.start_date)).length,
                          "اكتملت في الوقت": userTasks.filter(t => finalStatusIds.includes(t.status_id) && t.completed_date && t.due_date && new Date(t.completed_date) <= new Date(t.due_date) && !(t.start_date && new Date(t.completed_date) < new Date(t.start_date))).length,
                          "اكتملت ولكن متأخرة": userTasks.filter(t => finalStatusIds.includes(t.status_id) && t.completed_date && t.due_date && new Date(t.completed_date) > new Date(t.due_date)).length,
                          "متأخرة ولم تكتمل حتى الآن": userTasks.filter(t => !finalStatusIds.includes(t.status_id) && !t.executor_completed_date && t.due_date && new Date(t.due_date) < new Date()).length,
                          "قيد التنفيذ": userTasks.filter(t => !finalStatusIds.includes(t.status_id) && !reviewStatusIds.includes(t.status_id) && !t.executor_completed_date && t.due_date && new Date(t.due_date) >= new Date()).length,
                          "منتهية": userTasks.filter(t => finalStatusIds.includes(t.status_id) && !t.completed_date).length,
                          "قيد المراجعة": userTasks.filter(t => reviewStatusIds.includes(t.status_id) && t.executor_completed_date).length,
                        };
                        return userTasks.length > 0 ? (
                          <div className="mb-3 bg-white rounded border">
                            <div className="flex flex-wrap items-center gap-2 p-2">
                              {/* مجموعة: الكل + الحالات الجارية */}
                              <div className="flex flex-wrap gap-1 items-center">
                                {[
                                  { value: "all", label: `الكل (${statsData.all})`, color: "bg-teal-600 text-white" },
                                  { value: "قيد التنفيذ", label: `قيد التنفيذ (${statsData["قيد التنفيذ"]})`, color: "bg-cyan-500 text-white" },
                                  { value: "قيد المراجعة", label: `قيد المراجعة (${statsData["قيد المراجعة"]})`, color: "bg-indigo-500 text-white" },
                                  { value: "منتهية", label: `منتهية (${statsData["منتهية"]})`, color: "bg-slate-500 text-white" },
                                  { value: "متأخرة ولم تكتمل حتى الآن", label: `متأخرة لم تكتمل (${statsData["متأخرة ولم تكتمل حتى الآن"]})`, color: "bg-orange-500 text-white" },
                                ].map((tab) => (
                                  <button
                                    key={tab.value}
                                    onClick={() => setDetailCompletionStatusTabFilter(tab.value)}
                                    className={`text-xs px-2.5 py-1.5 rounded-md font-medium transition-all border ${
                                      detailCompletionStatusTabFilter === tab.value
                                        ? tab.color
                                        : "border-gray-200 text-gray-700 hover:bg-gray-50"
                                    }`}
                                  >
                                    {tab.label}
                                  </button>
                                ))}
                              </div>

                              {/* فاصل عمودي */}
                              <div className="w-px bg-gray-300 self-stretch min-h-[28px]"></div>

                              {/* مجموعة: حالات الاكتمال */}
                              <div className="flex flex-wrap gap-1 items-center bg-gray-50 rounded-lg px-2 py-1 border border-dashed border-gray-300">
                                <span className="text-[10px] font-semibold text-gray-400 ml-1">✓ اكتمال</span>
                                {[
                                  { value: "اكتملت قبل البداية", label: `قبل البداية (${statsData["اكتملت قبل البداية"]})`, color: "bg-purple-500 text-white" },
                                  { value: "اكتملت في الوقت", label: `في الوقت (${statsData["اكتملت في الوقت"]})`, color: "bg-green-500 text-white" },
                                  { value: "اكتملت ولكن متأخرة", label: `اكتملت متأخرة (${statsData["اكتملت ولكن متأخرة"]})`, color: "bg-red-500 text-white" },
                                ].map((tab) => (
                                  <button
                                    key={tab.value}
                                    onClick={() => setDetailCompletionStatusTabFilter(tab.value)}
                                    className={`text-xs px-2.5 py-1.5 rounded-md font-medium transition-all border ${
                                      detailCompletionStatusTabFilter === tab.value
                                        ? tab.color
                                        : "border-gray-200 text-gray-700 hover:bg-gray-50"
                                    }`}
                                  >
                                    {tab.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        ) : null;
                      })()}

                      {/* Tasks detail table */}
                      <div className="rounded-lg overflow-hidden border bg-white">
                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-gray-100">
                                <TableHead className="text-center border-l text-gray-700 font-semibold">#</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[110px]">رقم المهمة</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[200px]">عنوان المهمة</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[130px]">الحالة</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[130px]">الأولوية</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[130px]">تاريخ البداية</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[130px]">تاريخ الاستحقاق</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[110px]">مدة التأخير</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[130px]">تاريخ الإكمال</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[140px]">حالة الإكمال</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[120px]">مرات الرفض</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[130px]">جولة الاعتماد</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[120px]">التعليقات</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[140px]">تقييم مدة الإنجاز</TableHead>
                                <TableHead className="text-center border-l text-gray-700 font-semibold min-w-[140px]">تقييم جودة الإنجاز</TableHead>
                                <TableHead className="text-center text-gray-700 font-semibold sticky left-0 bg-gray-100 min-w-[60px]">عرض</TableHead>
                              </TableRow>
                            </TableHeader>
                            {/* Filter row - outside of TableHeader */}
                            <tr className="bg-gray-50 border-b-2 border-gray-200">
                              <th className="border-l p-1"></th>
                              {/* Task number search */}
                              <th className="border-l p-1">
                                <input
                                  type="text"
                                  placeholder="بحث..."
                                  value={detailTaskNumberSearch}
                                  onChange={(e) => setDetailTaskNumberSearch(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400 text-right"
                                />
                              </th>
                              {/* Title search */}
                              <th className="border-l p-1">
                                <input
                                  type="text"
                                  placeholder="بحث في العنوان..."
                                  value={detailSearch}
                                  onChange={(e) => setDetailSearch(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400 text-right"
                                />
                              </th>
                              {/* Status filter */}
                              <th className="border-l p-1">
                                <select
                                  value={detailStatusFilter}
                                  onChange={(e) => setDetailStatusFilter(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full text-xs border border-gray-300 rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400 text-right bg-white"
                                  dir="rtl"
                                >
                                  <option value="all">الكل ({employeeFilterCounts.statuses?.["all"] || employeeTaskDetails.length})</option>
                                  {taskStatuses.map((s) => <option key={s.id} value={s.id}>{s.name} ({employeeFilterCounts.statuses?.[s.id] || 0})</option>)}
                                </select>
                              </th>
                              {/* Priority filter */}
                              <th className="border-l p-1">
                                <select
                                  value={detailPriorityFilter}
                                  onChange={(e) => setDetailPriorityFilter(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full text-xs border border-gray-300 rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400 text-right bg-white"
                                  dir="rtl"
                                >
                                  <option value="all">الكل ({employeeFilterCounts.priorities?.["all"] || employeeTaskDetails.length})</option>
                                  {taskPriorities.map((p) => <option key={p.id} value={p.id}>{p.name} ({employeeFilterCounts.priorities?.[p.id] || 0})</option>)}
                                </select>
                              </th>
                              {/* Start date filter */}
                              <th className="border-l p-1">
                                <input
                                  type="date"
                                  value={detailStartDateFilter}
                                  onChange={(e) => setDetailStartDateFilter(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full text-xs border border-gray-300 rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400 bg-white"
                                />
                              </th>
                              {/* Due date filter */}
                              <th className="border-l p-1">
                                <input
                                  type="date"
                                  value={detailDueDateFilter}
                                  onChange={(e) => setDetailDueDateFilter(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full text-xs border border-gray-300 rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400 bg-white"
                                />
                              </th>
                              {/* Delay duration filter */}
                              <th className="border-l p-1">
                              </th>
                              {/* Completed date filter */}
                              <th className="border-l p-1">
                                <input
                                  type="date"
                                  value={detailCompletedDateFilter}
                                  onChange={(e) => setDetailCompletedDateFilter(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full text-xs border border-gray-300 rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400 bg-white"
                                />
                              </th>

                              {/* Completion status filter - يقع بعد تاريخ الإكمال */}
                              <th className="border-l p-1">
                                <select
                                  value={["قيد التنفيذ","منتهية","قيد المراجعة","متأخرة ولم تكتمل حتى الآن"].includes(detailCompletionStatusTabFilter) ? "all" : detailCompletionStatusTabFilter}
                                  onChange={(e) => setDetailCompletionStatusTabFilter(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full text-xs border border-gray-300 rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400 text-right bg-white"
                                  dir="rtl"
                                >
                                  <option value="all">الكل</option>
                                  <option value="اكتملت قبل البداية">قبل البداية</option>
                                  <option value="اكتملت في الوقت">في الوقت</option>
                                  <option value="اكتملت ولكن متأخرة">اكتملت متأخرة</option>
                                </select>
                              </th>
                              {/* Reject count filter */}
                              <th className="border-l p-1">
                                <select
                                  value={detailRejectCountFilter}
                                  onChange={(e) => setDetailRejectCountFilter(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full text-xs border border-gray-300 rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400 text-right bg-white"
                                  dir="rtl"
                                >
                                  <option value="all">الكل ({employeeTaskDetails.length})</option>
                                  <option value="has">لديها رفض ({employeeTaskDetails.filter(t => t.rejectCount > 0).length})</option>
                                  <option value="none">لا يوجد رفض ({employeeTaskDetails.filter(t => t.rejectCount === 0).length})</option>
                                </select>
                              </th>
                              {/* Approval round filter */}
                              <th className="border-l p-1">
                                <select
                                  value={detailApprovalRoundFilter}
                                  onChange={(e) => setDetailApprovalRoundFilter(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full text-xs border border-gray-300 rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400 text-right bg-white"
                                  dir="rtl"
                                >
                                  <option value="all">الكل</option>
                                  <option value="من أول مرة">من أول مرة</option>
                                  <option value="من ثاني مرة">من ثاني مرة</option>
                                  <option value="من ثالث مرة+">من ثالث مرة+</option>
                                </select>
                              </th>
                              {/* Comments filter */}
                              <th className="border-l p-1">
                                <select
                                  value={detailCommentsFilter}
                                  onChange={(e) => setDetailCommentsFilter(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full text-xs border border-gray-300 rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400 text-right bg-white"
                                  dir="rtl"
                                >
                                  <option value="all">الكل ({employeeTaskDetails.length})</option>
                                  <option value="has">لديها تعليقات ({employeeTaskDetails.filter(t => t.commentsCount > 0).length})</option>
                                  <option value="none">لا توجد تعليقات ({employeeTaskDetails.filter(t => t.commentsCount === 0).length})</option>
                                </select>
                              </th>
                              {/* Quality rating filter placeholder */}
                              <th className="border-l p-1"></th>
                              {/* Reset filters */}
                              <th className="p-1 sticky left-0 bg-gray-50">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDetailSearch(""); setDetailTaskNumberSearch(""); setDetailStatusFilter("all");
                                    setDetailPriorityFilter("all"); setDetailStartDateFilter(""); setDetailDueDateFilter("");
                                    setDetailCompletedDateFilter(""); setDetailRejectCountFilter("all");
                                    setDetailApprovalRoundFilter("all"); setDetailCommentsFilter("all");
                                    setDetailCompletionStatusTabFilter("all");
                                  }}
                                  className="w-full text-[10px] text-red-500 hover:text-red-700 border border-red-300 rounded px-1 py-1 bg-white hover:bg-red-50 transition-colors"
                                  title="إعادة تعيين الفلاتر"
                                >
                                  مسح
                                </button>
                              </th>
                            </tr>
                            <TableBody>
                              {employeeTaskDetails.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={14} className="text-center py-8 text-gray-400" style={{ direction: 'rtl' }}>
                                    <CheckSquare className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                                    لا توجد مهام تطابق البحث
                                  </TableCell>
                                </TableRow>
                              ) : (
                                employeeTaskDetails.map((task, tIdx) => (
                                  <TableRow key={task.id} className={`${task.isOverdue ? "bg-red-50 hover:bg-red-100" : "bg-white hover:bg-gray-50"}`}>
                                    <TableCell className="text-center border-l text-gray-500">{tIdx + 1}</TableCell>
                                    <TableCell className="text-center border-l font-mono text-sm font-semibold text-teal-700">{task.task_number || "-"}</TableCell>
                                    <TableCell className="border-l">
                                      <div className="flex items-center gap-1">
                                        {task.isOverdue && <AlertCircle className="w-3 h-3 text-red-500 shrink-0" />}
                                        <span className="font-medium text-gray-800">{task.title}</span>
                                      </div>
                                    </TableCell>
                                    <TableCell className="text-center border-l">
                                      {task.status ? (
                                        <Badge style={{ backgroundColor: task.status.color + "20", color: task.status.color, borderColor: task.status.color }}>{task.status.name}</Badge>
                                      ) : "-"}
                                    </TableCell>
                                    <TableCell className="text-center border-l">
                                      {task.priority ? (
                                        <Badge style={{ backgroundColor: task.priority.color + "20", color: task.priority.color, borderColor: task.priority.color }}>{task.priority.name}</Badge>
                                      ) : "-"}
                                    </TableCell>
                                    <TableCell className="text-center border-l">
                                      <DateTimeCell dateStr={task.start_date} />
                                    </TableCell>
                                    <TableCell className="text-center border-l">
                                      {task.isOverdue ? (
                                        <div className="flex flex-col items-center leading-tight">
                                          <span className="font-medium text-red-600">{formatDate(task.due_date)?.date}</span>
                                          <span className="text-xs text-red-500">{formatDate(task.due_date)?.time}</span>
                                        </div>
                                      ) : (
                                        <DateTimeCell dateStr={task.due_date} />
                                      )}
                                    </TableCell>
                                    <TableCell className="text-center border-l">
                                      {(() => {
                                        if (!task.due_date) return <span className="text-gray-400">-</span>;
                                        const dueDate = new Date(task.due_date);
                                        // للمهام المكتملة متأخرة: من due_date إلى completed_date
                                        // للمهام غير المكتملة المتأخرة: من due_date إلى الآن
                                        const isCompletedLate = task.isFinal && task.completed_date && new Date(task.completed_date) > dueDate;
                                        const isNotCompletedOverdue = task.isOverdue && !task.isFinal;
                                        if (!isCompletedLate && !isNotCompletedOverdue) return <span className="text-gray-400">-</span>;
                                        const endPoint = isCompletedLate ? new Date(task.completed_date) : new Date();
                                        const endLabel = isCompletedLate ? "تاريخ الإكمال" : "الوقت الحالي";
                                        const diffMs = endPoint - dueDate;
                                        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                                        const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                                        const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
                                        const diffSecs = Math.floor((diffMs % (1000 * 60)) / 1000);
                                        const parts = [];
                                        if (diffDays > 0) parts.push(`${diffDays} يوم`);
                                        if (diffHours > 0) parts.push(`${diffHours} س`);
                                        if (diffMins > 0) parts.push(`${diffMins} د`);
                                        if (diffSecs > 0 || parts.length === 0) parts.push(`${diffSecs} ث`);
                                        const dueDateFormatted = formatDate(task.due_date);
                                        const endFormatted = formatDate(endPoint.toISOString());
                                        const tooltip = `طريقة الاحتساب:\nتاريخ الاستحقاق: ${dueDateFormatted?.date} ${dueDateFormatted?.time}\n${endLabel}: ${endFormatted?.date} ${endFormatted?.time}\nمدة التأخير = ${endLabel} - تاريخ الاستحقاق`;
                                        return (
                                          <div className="text-center cursor-help" title={tooltip}>
                                            <span className={`font-semibold text-xs leading-tight whitespace-nowrap ${isCompletedLate ? 'text-orange-600' : 'text-red-600'}`}>
                                              {parts.join(' ')}
                                            </span>
                                          </div>
                                        );
                                      })()}
                                    </TableCell>
                                    <TableCell className="text-center border-l">
                                      {task.isFinal ? <DateTimeCell dateStr={task.completed_date} /> : <span className="text-gray-400">-</span>}
                                    </TableCell>
                                    <TableCell className="text-center border-l">
                                      {task.completionStatus ? (
                                        <Badge className={task.completionStatus.color}>{task.completionStatus.label}</Badge>
                                      ) : <span className="text-gray-400">-</span>}
                                    </TableCell>
                                    <TableCell className="text-center border-l">
                                      {task.rejectCount > 0 ? (
                                        <div className="flex items-center justify-center gap-1">
                                          <RotateCcw className="w-3 h-3 text-red-500" />
                                          <span className="text-red-600 font-bold">{task.rejectCount}</span>
                                        </div>
                                      ) : <span className="text-green-600 text-sm">لا يوجد</span>}
                                    </TableCell>
                                    <TableCell className="text-center border-l">
                                      {task.isFinal ? (
                                        <Badge className={`${task.approvalRound.color}`}>{task.approvalRound.label}</Badge>
                                      ) : <span className="text-gray-400 text-sm">جارية</span>}
                                    </TableCell>
                                    <TableCell className="text-center border-l">
                                      {task.commentsCount > 0 ? (
                                        <div className="flex items-center justify-center gap-1">
                                          <MessageSquare className="w-4 h-4 text-blue-500" />
                                          <span className="text-blue-600 font-semibold">{task.commentsCount}</span>
                                        </div>
                                      ) : <span className="text-gray-400">-</span>}
                                    </TableCell>
                                    {/* تقييم مدة الإنجاز - نفس حساب TaskRatingsPanel: الساعات المقدرة ÷ الساعات الفعلية × 100 */}
                                    <TableCell className="text-center border-l">
                                      {(() => {
                                        if (!task.isFinal) return <span className="text-gray-400">-</span>;
                                        const levels = (taskSettings?.completion_rating_levels || [
                                          { label: 'ممتاز', min_percentage: 100, color: '#16a34a', icon: '⚡' },
                                          { label: 'جيد', min_percentage: 80, color: '#2563eb', icon: '✅' },
                                          { label: 'مقبول', min_percentage: 50, color: '#ea580c', icon: '⚠️' },
                                          { label: 'ضعيف', min_percentage: 0, color: '#dc2626', icon: '🔴' },
                                        ]).slice().sort((a, b) => b.min_percentage - a.min_percentage);

                                        // نفس منطق TaskRatingsPanel
                                        const executorCompletedD = task.executor_completed_date;
                                        const completedD = executorCompletedD || task.completed_date;
                                        const startD = task.start_date;
                                        const savedActual = task.actual_hours;
                                        const computedActual = (savedActual === undefined || savedActual === null) && completedD && startD
                                          ? Math.max(parseFloat(((new Date(completedD) - new Date(startD)) / 3600000).toFixed(2)), 0)
                                          : (savedActual ?? null);
                                        const estimated = task.estimated_hours;

                                        const showRating = computedActual !== null && computedActual >= 0 && estimated > 0;
                                        if (!showRating) return <span className="text-gray-400 text-xs">لا توجد بيانات</span>;

                                        const durationRatio = computedActual === 0 ? 100 : Math.round((estimated / computedActual) * 100);
                                        const matched = levels.find(l => durationRatio >= l.min_percentage) || levels[levels.length - 1];

                                        return (
                                          <div className="rounded-lg p-2 border text-center" style={{ backgroundColor: matched.color + '15', borderColor: matched.color }}>
                                            <div className="flex items-center justify-between mb-1">
                                              <span className="text-xs font-bold" style={{ color: matched.color }}>{matched.icon} {matched.label}</span>
                                              <span className="text-xs font-bold" style={{ color: matched.color }}>{durationRatio}%</span>
                                            </div>
                                            <div className="w-full bg-gray-200 rounded-full h-1.5">
                                              <div className="h-1.5 rounded-full" style={{ width: `${Math.min(durationRatio, 100)}%`, backgroundColor: matched.color }} />
                                            </div>
                                            <p className="text-[10px] text-gray-500 mt-1">كفاءة الإنجاز (مدة)</p>
                                          </div>
                                        );
                                      })()}
                                    </TableCell>
                                    {/* تقييم جودة الإنجاز - من quality_rating_levels في الإعدادات */}
                                    <TableCell className="text-center border-l">
                                      {(() => {
                                        if (!task.isFinal) return <span className="text-gray-400">-</span>;
                                        if (!taskSettings?.quality_rating_enabled) return <span className="text-gray-400 text-xs">غير مفعّل</span>;
                                        const rating = task.quality_rating_value;
                                        if (rating === null || rating === undefined) return <span className="text-gray-400 text-xs">لم يُقيَّم</span>;
                                        const qualityLevels = (taskSettings?.quality_rating_levels || [
                                          { label: 'ممتاز', value: 5, color: '#16a34a', icon: '⭐⭐⭐⭐⭐' },
                                          { label: 'جيد جداً', value: 4, color: '#2563eb', icon: '⭐⭐⭐⭐' },
                                          { label: 'جيد', value: 3, color: '#0891b2', icon: '⭐⭐⭐' },
                                          { label: 'مقبول', value: 2, color: '#ea580c', icon: '⭐⭐' },
                                          { label: 'ضعيف', value: 1, color: '#dc2626', icon: '⭐' },
                                        ]);
                                        const level = qualityLevels.find(l => l.value === rating);
                                        if (!level) return <span className="text-gray-400 text-xs">{rating}</span>;
                                        return (
                                          <div className="flex flex-col items-center gap-0.5">
                                            <span className="text-sm leading-none">{level.icon}</span>
                                            <Badge style={{ backgroundColor: level.color + '20', color: level.color, borderColor: level.color + '40' }} className="text-xs">{level.label}</Badge>
                                            {task.quality_rating_reason && (
                                              <span className="text-[10px] text-gray-400 max-w-[120px] truncate" title={task.quality_rating_reason}>{task.quality_rating_reason}</span>
                                            )}
                                          </div>
                                        );
                                      })()}
                                    </TableCell>
                                    <TableCell className="text-center sticky left-0 bg-white">
                                      <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="h-8 w-8 p-0 text-teal-600 hover:bg-teal-50"
                                        onClick={() => {
                                          setSelectedTaskId(task.id);
                                          setShowTaskPanel(true);
                                        }}
                                      >
                                        <PanelLeftOpen className="w-4 h-4" />
                                      </Button>
                                    </TableCell>
                                  </TableRow>
                                ))
                              )}
                            </TableBody>
                          </Table>
                        </div>{/* overflow-x-auto */}
                        </div>{/* rounded-lg border */}
                          </div>{/* bg-teal-50 */}
                        </td>
                      </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Task Slide Panel */}
      <TaskSlidePanel
        taskId={selectedTaskId}
        open={showTaskPanel}
        onOpenChange={setShowTaskPanel}
      />
    </div>
  );
}