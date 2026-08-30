import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  DialogDescription,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  MoreVertical, Edit, Trash2, Calendar, Play, Pause,
  CheckSquare, AlertCircle, Clock, FileText, Plus, Search,
  LayoutGrid, Eye
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { formatDateTime } from "@/components/utils/dateHelpers";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import ServerCheckBanner from "@/components/recurring/ServerCheckBanner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
  minutely: "دقيقة",
  hourly: "ساعة",
  daily: "يومي",
  weekly: "أسبوعي",
  monthly: "شهري",
  yearly: "سنوي",
};

// حساب عدد التواريخ المتوقعة بين تاريخين
function calcExpectedCount(task, untilDate) {
  const rec = task.recurrence;
  // استخدم start_date من recurrence أو من المهمة نفسها كاحتياطي
  const startDateStr = rec?.start_date || task.start_date;
  if (!startDateStr || !rec?.pattern) return null;
  const start = new Date(startDateStr);
  const until = new Date(untilDate);
  if (start > until) return 0;

  let count = 0;
  let current = new Date(start);
  const interval = rec.interval || 1;
  const MAX_ITER = 5000;

  for (let i = 0; i < MAX_ITER; i++) {
    if (current > until) break;
    count++;
    const next = new Date(current);
    switch (rec.pattern) {
      case 'minutely': next.setMinutes(next.getMinutes() + interval); break;
      case 'hourly':   next.setHours(next.getHours() + interval); break;
      case 'daily':    next.setDate(next.getDate() + interval); break;
      case 'weekly':   next.setDate(next.getDate() + 7 * interval); break;
      case 'monthly':  next.setMonth(next.getMonth() + interval); break;
      case 'yearly':   next.setFullYear(next.getFullYear() + interval); break;
      default: return count;
    }
    current = next;
  }
  return count;
}

export default function RecurringTasks() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [user, setUser] = React.useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [generateNowConfirmOpen, setGenerateNowConfirmOpen] = useState(false);
  const [generateNowTarget, setGenerateNowTarget] = useState(null);
  const [activeTab, setActiveTab] = useState("templates");
  const [generationCalcMode, setGenerationCalcMode] = useState("until_today");
  const [filters, setFilters] = useState({
    status: "active",
    recurrencePattern: "all",
    priority: "all",
    assignee: "all",
  });
  const [colFilters, setColFilters] = useState({
    status: "all",
    recurrencePattern: "all",
    priority: "all",
    assignee: "all",
  });
  const [generatedFilters, setGeneratedFilters] = useState({
    template: "all",
    status: "all",
    startDate: "",
    endDate: "",
  });
  const [selectedGeneratedIds, setSelectedGeneratedIds] = useState([]);
  const [deleteGeneratedDialogOpen, setDeleteGeneratedDialogOpen] = useState(false);
  const [missedFilters, setMissedFilters] = useState({
    template: "all",
    startDate: "",
    endDate: "",
  });

  React.useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const { data: recurringTasks = [], isLoading } = useQuery({
    queryKey: ['recurring-tasks'],
    queryFn: async () => {
      const allTasks = await base44.entities.Task.list('-created_date');
      return allTasks.filter(t =>
        t.recurrence?.enabled === true &&
        !t.template_task_id &&
        !t.parent_task_id
      );
    },
  });

  const { data: taskStatuses = [] } = useQuery({
    queryKey: ['task-statuses'],
    queryFn: () => base44.entities.TaskStatus.list('order'),
  });

  const { data: taskPriorities = [] } = useQuery({
    queryKey: ['task-priorities'],
    queryFn: () => base44.entities.TaskPriority.list('order'),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-recurring-tasks'],
    queryFn: () => base44.entities.Company.list(),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-tasks'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getAllUsers');
      return response.data?.users || [];
    },
    enabled: !!user,
  });

  const { data: generatedTasks = [] } = useQuery({
    queryKey: ['generated-tasks'],
    queryFn: async () => {
      const allTasks = await base44.entities.Task.list('-created_date');
      return allTasks.filter(t => !!t.template_task_id);
    },
  });

  // المهام الفائتة (المتخطاة)
  const missedTasks = React.useMemo(() => {
    const missed = [];
    recurringTasks.forEach(template => {
      const skippedDates = template.recurrence?.skipped_dates || [];
      skippedDates.forEach(skip => {
        const skipDate = typeof skip === 'string' ? skip : skip.date;
        missed.push({
          id: `${template.id}_${skipDate}`,
          template_id: template.id,
          template_title: template.title,
          missed_date: skipDate,
          reason: typeof skip === 'string' ? 'غير محدد' : (skip.reason || 'غير محدد'),
          skipped_by_name: typeof skip === 'string' ? 'غير محدد' : (skip.skipped_by_name || 'غير محدد'),
          skipped_at: typeof skip === 'string' ? null : skip.skipped_at,
        });
      });
    });
    return missed.sort((a, b) => new Date(b.missed_date) - new Date(a.missed_date));
  }, [recurringTasks]);

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Task.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-tasks'] });
      toast({ title: "تم الحذف ✓", description: "تم حذف المهمة الآلية بنجاح" });
      setDeleteDialogOpen(false);
      setSelectedTask(null);
    },
    onError: (error) => {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, currentStatus }) => {
      const task = recurringTasks.find(t => t.id === id);
      if (!task) return;
      const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
      const recurrence = { ...task.recurrence, status: newStatus };
      await base44.entities.Task.update(id, { recurrence });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-tasks'] });
      toast({ title: "تم التحديث ✓" });
    },
  });

  const generateNowMutation = useMutation({
    mutationFn: async (task) => {
      const response = await base44.functions.invoke('generateTaskNow', {
        taskId: task.id,
        generationDate: new Date().toISOString(),
      });
      if (!response.data.success) {
        throw new Error(response.data.error || 'فشل في توليد المهمة');
      }
      return response.data;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['recurring-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['generated-tasks'] });
      toast({
        title: "تم التوليد ✓",
        description: `تم إنشاء المهمة رقم ${result.task?.task_number || ''}`,
        action: result.task ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(createPageUrl("EditTask") + "?id=" + result.task.id)}
          >
            عرض المهمة
          </Button>
        ) : undefined,
      });
    },
    onError: (error) => {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    },
  });

  const deleteGeneratedMutation = useMutation({
    mutationFn: async (ids) => {
      await Promise.all(ids.map(id => base44.entities.Task.delete(id)));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['generated-tasks'] });
      toast({ title: "تم الحذف ✓", description: "تم حذف المهام المحددة بنجاح" });
      setSelectedGeneratedIds([]);
      setDeleteGeneratedDialogOpen(false);
    },
    onError: (error) => {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    },
  });

  const getRecurrenceText = (recurrence) => {
    if (!recurrence) return '-';
    const type = recurrenceLabels[recurrence.pattern] || recurrence.pattern;
    const interval = recurrence.interval > 1 ? `كل ${recurrence.interval} ` : '';
    return `${interval}${type}`;
  };

  const getNextGenerationDate = (task) => {
    const rec = task.recurrence;
    if (!rec?.start_date || !rec?.pattern) return null;
    if (rec.status === 'inactive' || rec.status === 'completed') return null;
    if (rec.end_date && new Date(rec.end_date) < new Date()) return null;

    const taskGenerated = generatedTasks
      .filter(t => t.template_task_id === task.id)
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

    const lastGenerated = taskGenerated[0];
    if (!lastGenerated) {
      const start = new Date(rec.start_date);
      return start > new Date() ? rec.start_date : null;
    }

    const lastDate = new Date(lastGenerated.start_date || lastGenerated.created_date);
    const next = new Date(lastDate);
    const interval = rec.interval || 1;

    switch (rec.pattern) {
      case 'minutely': next.setMinutes(next.getMinutes() + interval); break;
      case 'hourly': next.setHours(next.getHours() + interval); break;
      case 'daily': next.setDate(next.getDate() + interval); break;
      case 'weekly': next.setDate(next.getDate() + 7 * interval); break;
      case 'monthly': next.setMonth(next.getMonth() + interval); break;
      case 'yearly': next.setFullYear(next.getFullYear() + interval); break;
    }

    if (rec.end_date && next > new Date(rec.end_date)) return null;
    return next.toISOString();
  };

  // فلترة القوالب
  const filteredRecurring = recurringTasks.filter(task => {
    const matchesSearch =
      task.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      task.task_number?.toLowerCase().includes(searchTerm.toLowerCase());

    const taskStatus = task.recurrence?.status || 'active';
    const matchesStatus = filters.status === "all" || taskStatus === filters.status;
    const matchesRecurrencePattern = filters.recurrencePattern === "all" || task.recurrence?.pattern === filters.recurrencePattern;
    const matchesPriority = filters.priority === "all" || task.priority_id === filters.priority;

    const colMatchesStatus = colFilters.status === "all" || taskStatus === colFilters.status;
    const colMatchesPattern = colFilters.recurrencePattern === "all" || task.recurrence?.pattern === colFilters.recurrencePattern;
    const colMatchesPriority = colFilters.priority === "all" || task.priority_id === colFilters.priority;
    const colMatchesAssignee = colFilters.assignee === "all" || (task.assignee_ids || []).includes(colFilters.assignee);

    return matchesSearch && matchesStatus && matchesRecurrencePattern && matchesPriority
      && colMatchesStatus && colMatchesPattern && colMatchesPriority && colMatchesAssignee;
  });

  // فلترة المولدة
  const filteredGenerated = generatedTasks.filter(task => {
    const matchesTemplate = generatedFilters.template === "all" || task.template_task_id === generatedFilters.template;
    const status = taskStatuses.find(s => s.id === task.status_id);
    const matchesStatus = generatedFilters.status === "all" || task.status_id === generatedFilters.status;

    let matchesDateRange = true;
    if (generatedFilters.startDate) {
      matchesDateRange = matchesDateRange && new Date(task.created_date) >= new Date(generatedFilters.startDate);
    }
    if (generatedFilters.endDate) {
      matchesDateRange = matchesDateRange && new Date(task.created_date) <= new Date(generatedFilters.endDate + 'T23:59:59');
    }

    return matchesTemplate && matchesStatus && matchesDateRange;
  });

  // فلترة الفائتة
  const filteredMissed = missedTasks.filter(missed => {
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

  if (isLoading) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center" dir="rtl">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      {/* شريط معلومات السيرفر */}
      <ServerCheckBanner />

      {/* التبويبات الرئيسية + فلاتر الحالة */}
      <div className="bg-white border-b px-6 pt-4">
        <div className="flex items-center justify-between">
          <div className="flex gap-4 flex-1">
            <button
              onClick={() => setActiveTab("templates")}
              className={`pb-3 px-4 font-medium transition-colors border-b-2 ${
                activeTab === "templates"
                  ? "border-teal-600 text-teal-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              القوالب ({recurringTasks.length})
            </button>
            <button
              onClick={() => setActiveTab("generated")}
              className={`pb-3 px-4 font-medium transition-colors border-b-2 ${
                activeTab === "generated"
                  ? "border-teal-600 text-teal-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              المهام المولدة ({generatedTasks.length})
            </button>
            <button
              onClick={() => setActiveTab("missed")}
              className={`pb-3 px-4 font-medium transition-colors border-b-2 ${
                activeTab === "missed"
                  ? "border-teal-600 text-teal-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              المهام الفائتة ({missedTasks.length})
            </button>
          </div>

          {activeTab === "templates" && (
            <div className="flex border rounded-lg overflow-hidden mb-3">
              <button
                onClick={() => setFilters({ ...filters, status: 'all' })}
                className={`px-4 py-2 text-sm font-medium transition-colors border-l ${
                  filters.status === 'all' ? 'bg-gray-700 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                الكل ({recurringTasks.length})
              </button>
              <button
                onClick={() => setFilters({ ...filters, status: 'active' })}
                className={`px-4 py-2 text-sm font-medium transition-colors border-l ${
                  filters.status === 'active' ? 'bg-green-500 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                نشط ({recurringTasks.filter(t => (t.recurrence?.status || 'active') === 'active').length})
              </button>
              <button
                onClick={() => setFilters({ ...filters, status: 'inactive' })}
                className={`px-4 py-2 text-sm font-medium transition-colors border-l ${
                  filters.status === 'inactive' ? 'bg-amber-500 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                متوقف ({recurringTasks.filter(t => t.recurrence?.status === 'inactive').length})
              </button>
              <button
                onClick={() => setFilters({ ...filters, status: 'completed' })}
                className={`px-4 py-2 text-sm font-medium transition-colors ${
                  filters.status === 'completed' ? 'bg-blue-500 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                مكتمل ({recurringTasks.filter(t => t.recurrence?.status === 'completed').length})
              </button>
            </div>
          )}
        </div>
      </div>

      {/* المحتوى */}
      <div>
        {/* ===== تبويب القوالب ===== */}
        {activeTab === "templates" && (
          <>
            {filteredRecurring.length === 0 ? (
              <div className="p-12 text-center text-gray-500">
                <Calendar className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-lg font-medium mb-2">لا توجد مهام آلية</p>
                <p className="text-sm">ابدأ بإنشاء مهمة آلية جديدة</p>
              </div>
            ) : (
              <div className="overflow-x-auto bg-white rounded-lg shadow-lg mx-6 mt-4">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-teal-600 align-top">
                      {/* عنوان المهمة */}
                      <TableHead className="text-center font-bold border-l border-teal-500 min-w-[180px] text-white">
                        <div className="flex flex-col items-center gap-1 py-1">
                          <span>عنوان المهمة</span>
                          <input
                            type="text"
                            placeholder="بحث..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="w-full text-[10px] font-normal border border-teal-400 rounded px-1 py-0.5 bg-white text-gray-800 focus:outline-none"
                          />
                        </div>
                      </TableHead>

                      {/* الحالة */}
                      <TableHead className="text-center font-bold border-l border-teal-500 min-w-[110px] text-white">
                        <div className="flex flex-col items-center gap-1 py-1">
                          <span>الحالة</span>
                          <select
                            value={colFilters.status}
                            onChange={e => setColFilters(f => ({ ...f, status: e.target.value }))}
                            className="w-full text-[10px] font-normal border border-teal-400 rounded px-1 py-0.5 bg-white text-gray-800 focus:outline-none cursor-pointer"
                          >
                            <option value="all">الكل</option>
                            <option value="active">نشط</option>
                            <option value="inactive">متوقف</option>
                            <option value="completed">مكتمل</option>
                          </select>
                        </div>
                      </TableHead>

                      {/* الأولوية */}
                      <TableHead className="text-center font-bold border-l border-teal-500 min-w-[110px] text-white">
                        <div className="flex flex-col items-center gap-1 py-1">
                          <span>الأولوية</span>
                          <select
                            value={colFilters.priority}
                            onChange={e => setColFilters(f => ({ ...f, priority: e.target.value }))}
                            className="w-full text-[10px] font-normal border border-teal-400 rounded px-1 py-0.5 bg-white text-gray-800 focus:outline-none cursor-pointer"
                          >
                            <option value="all">الكل</option>
                            {taskPriorities.map(p => (
                              <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                          </select>
                        </div>
                      </TableHead>

                      {/* نمط التكرار */}
                      <TableHead className="text-center font-bold border-l border-teal-500 min-w-[110px] text-white">
                        <div className="flex flex-col items-center gap-1 py-1">
                          <span>نمط التكرار</span>
                          <select
                            value={colFilters.recurrencePattern}
                            onChange={e => setColFilters(f => ({ ...f, recurrencePattern: e.target.value }))}
                            className="w-full text-[10px] font-normal border border-teal-400 rounded px-1 py-0.5 bg-white text-gray-800 focus:outline-none cursor-pointer"
                          >
                            <option value="all">الكل</option>
                            {Object.entries(recurrenceLabels).map(([key, label]) => (
                              <option key={key} value={key}>{label}</option>
                            ))}
                          </select>
                        </div>
                      </TableHead>

                      {/* المسند لهم */}
                      <TableHead className="text-center font-bold border-l border-teal-500 min-w-[130px] text-white">
                        <div className="flex flex-col items-center gap-1 py-1">
                          <span>المسند لهم</span>
                          <select
                            value={colFilters.assignee}
                            onChange={e => setColFilters(f => ({ ...f, assignee: e.target.value }))}
                            className="w-full text-[10px] font-normal border border-teal-400 rounded px-1 py-0.5 bg-white text-gray-800 focus:outline-none cursor-pointer"
                          >
                            <option value="all">الكل</option>
                            {allUsers.map(u => (
                              <option key={u.id} value={u.id}>{u.full_name || u.email}</option>
                            ))}
                          </select>
                        </div>
                      </TableHead>

                      {/* التوليد - مع تبويب حتى اليوم / حتى النهاية */}
                      <TableHead className="text-center font-bold border-l border-teal-500 min-w-[160px] text-white">
                        <div className="flex flex-col items-center gap-1 py-1">
                          <span>التوليد</span>
                          <div className="flex border border-teal-400 rounded overflow-hidden text-[10px] font-normal">
                            <button
                              onClick={() => setGenerationCalcMode("until_today")}
                              className={`px-2 py-0.5 transition-colors ${generationCalcMode === "until_today" ? "bg-white text-teal-700 font-bold" : "bg-teal-700 text-white hover:bg-teal-800"}`}
                            >
                              حتى الآن
                            </button>
                            <button
                              onClick={() => setGenerationCalcMode("until_end")}
                              className={`px-2 py-0.5 transition-colors border-r border-teal-400 ${generationCalcMode === "until_end" ? "bg-white text-teal-700 font-bold" : "bg-teal-700 text-white hover:bg-teal-800"}`}
                            >
                              حتى النهاية
                            </button>
                          </div>
                        </div>
                      </TableHead>

                      <TableHead className="text-center font-bold border-l border-teal-500 whitespace-nowrap text-white">تاريخ ووقت البدء</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 whitespace-nowrap text-white">التوليد القادم</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 whitespace-nowrap text-white">تاريخ ووقت النهاية</TableHead>
                      <TableHead className="text-center font-bold sticky left-0 bg-teal-600 whitespace-nowrap text-white">الإجراءات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRecurring.map((task) => {
                      const priority = taskPriorities.find(p => p.id === task.priority_id);
                      const assignedUsers = (task.assignee_ids || []).map(userId =>
                        allUsers.find(u => u.id === userId)
                      ).filter(Boolean);
                      const taskStatus = task.recurrence?.status || 'active';

                      return (
                        <TableRow key={task.id} className="hover:bg-gray-50">
                          {/* العنوان */}
                          <TableCell className="text-center border-l font-medium">
                            <Link
                              to={createPageUrl("EditTask") + "?id=" + task.id}
                              className="text-blue-600 hover:text-blue-800 hover:underline"
                            >
                              {task.title}
                            </Link>
                          </TableCell>

                          {/* الحالة */}
                          <TableCell className="text-center border-l">
                            <Badge className={statusColors[taskStatus]}>
                              {statusLabels[taskStatus]}
                            </Badge>
                          </TableCell>

                          {/* الأولوية */}
                          <TableCell className="text-center border-l">
                            {priority ? (
                              <Badge style={{ backgroundColor: priority.color + '20', color: priority.color }}>
                                {priority.name}
                              </Badge>
                            ) : '-'}
                          </TableCell>

                          {/* نمط التكرار */}
                          <TableCell className="text-center border-l">
                            {getRecurrenceText(task.recurrence)}
                          </TableCell>

                          {/* المسند لهم */}
                          <TableCell className="text-center border-l">
                            <TooltipProvider>
                              <div className="flex flex-wrap gap-1 justify-center">
                                {assignedUsers.slice(0, 3).map(u => (
                                  <Tooltip key={u.id}>
                                    <TooltipTrigger>
                                      <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center overflow-hidden">
                                        {u.profile_image ? (
                                          <img src={u.profile_image} alt={getUserDisplayName(u)} className="w-full h-full object-cover" />
                                        ) : (
                                          <span className="text-white font-bold text-xs">{getUserDisplayName(u).charAt(0)}</span>
                                        )}
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent><p>{getUserDisplayName(u)}</p></TooltipContent>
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

                          {/* التوليد مع شريط تقدم */}
                          <TableCell className="text-center border-l">
                            {(() => {
                              const actual = generatedTasks.filter(t => t.template_task_id === task.id).length;
                              const untilDate = generationCalcMode === "until_end" && task.recurrence?.end_date
                                ? task.recurrence.end_date
                                : new Date().toISOString();
                              const expected = calcExpectedCount(task, untilDate);

                              if (expected === null) {
                                return <Badge variant="outline" className="font-mono">{actual}</Badge>;
                              }

                              if (generationCalcMode === "until_end" && !task.recurrence?.end_date) {
                                return (
                                  <div className="flex flex-col items-center gap-0.5">
                                    <Badge variant="outline" className="font-mono">{actual}</Badge>
                                    <span className="text-[10px] text-gray-400">لا يوجد تاريخ نهاية</span>
                                  </div>
                                );
                              }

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

                          {/* تاريخ البدء */}
                          <TableCell className="text-center border-l text-xs">
                            {task.recurrence?.start_date ? formatDateTime(task.recurrence.start_date) : '-'}
                          </TableCell>

                          {/* التوليد القادم */}
                          <TableCell className="text-center border-l text-xs">
                            {taskStatus === 'completed' ? (
                              <span className="text-blue-700 font-semibold">اكتمل - انتهت المدة</span>
                            ) : taskStatus === 'inactive' ? (
                              <span className="text-gray-600 font-semibold">⏸️ موقوف مؤقتاً</span>
                            ) : (() => {
                              const nextDate = getNextGenerationDate(task);
                              return nextDate ? formatDateTime(nextDate) : '-';
                            })()}
                          </TableCell>

                          {/* تاريخ النهاية */}
                          <TableCell className="text-center border-l text-xs">
                            {task.recurrence?.end_date ? formatDateTime(task.recurrence.end_date) : <span className="text-gray-400">-</span>}
                          </TableCell>

                          {/* الإجراءات */}
                          <TableCell className="text-center sticky left-0 bg-white">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => navigate(createPageUrl("EditTask") + "?id=" + task.id)} className="gap-2">
                                  <Edit className="w-4 h-4" />
                                  تعديل
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => toggleStatusMutation.mutate({ id: task.id, currentStatus: taskStatus })}
                                  className="gap-2"
                                  disabled={taskStatus === 'completed'}
                                >
                                  {taskStatus === 'active' ? (
                                    <><Pause className="w-4 h-4" />إيقاف مؤقت</>
                                  ) : (
                                    <><Play className="w-4 h-4" />تفعيل</>
                                  )}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => { setGenerateNowTarget(task); setGenerateNowConfirmOpen(true); }}
                                  className="gap-2"
                                  disabled={taskStatus === 'inactive'}
                                >
                                  <CheckSquare className="w-4 h-4 text-green-600" />
                                  توليد مهمة الآن
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => { setSelectedTask(task); setDeleteDialogOpen(true); }}
                                  className="gap-2 text-red-600"
                                >
                                  <Trash2 className="w-4 h-4" />
                                  حذف
                                </DropdownMenuItem>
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
          </>
        )}

        {/* ===== تبويب المهام المولدة ===== */}
        {activeTab === "generated" && (
          <div className="p-6">
            {/* فلاتر البحث */}
            <div className="bg-white p-4 rounded-lg shadow mb-4 flex gap-4 items-end flex-wrap">
              <div className="flex-1 min-w-[150px]">
                <label className="block text-sm font-medium text-gray-700 mb-2">القالب</label>
                <Select
                  value={generatedFilters.template}
                  onValueChange={(value) => setGeneratedFilters({ ...generatedFilters, template: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="جميع القوالب" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">جميع القوالب</SelectItem>
                    {recurringTasks.map(t => (
                      <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex-1 min-w-[150px]">
                <label className="block text-sm font-medium text-gray-700 mb-2">حالة المهمة</label>
                <Select
                  value={generatedFilters.status}
                  onValueChange={(value) => setGeneratedFilters({ ...generatedFilters, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="جميع الحالات" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">جميع الحالات</SelectItem>
                    {taskStatuses.map(s => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex-1 min-w-[130px]">
                <label className="block text-sm font-medium text-gray-700 mb-2">من تاريخ</label>
                <Input
                  type="date"
                  value={generatedFilters.startDate}
                  onChange={(e) => setGeneratedFilters({ ...generatedFilters, startDate: e.target.value })}
                />
              </div>

              <div className="flex-1 min-w-[130px]">
                <label className="block text-sm font-medium text-gray-700 mb-2">إلى تاريخ</label>
                <Input
                  type="date"
                  value={generatedFilters.endDate}
                  onChange={(e) => setGeneratedFilters({ ...generatedFilters, endDate: e.target.value })}
                />
              </div>

              <Button
                variant="outline"
                onClick={() => setGeneratedFilters({ template: "all", status: "all", startDate: "", endDate: "" })}
              >
                إعادة تعيين
              </Button>
            </div>

            {/* شريط الحذف الجماعي */}
            {selectedGeneratedIds.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-3 flex items-center justify-between">
                <span className="text-red-700 font-medium text-sm">تم تحديد {selectedGeneratedIds.length} مهمة</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setSelectedGeneratedIds([])}>إلغاء التحديد</Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setDeleteGeneratedDialogOpen(true)}
                  >
                    <Trash2 className="w-4 h-4 ml-1" />
                    حذف المحدد
                  </Button>
                </div>
              </div>
            )}

            {filteredGenerated.length === 0 ? (
              <div className="p-12 text-center text-gray-500 bg-white rounded-lg shadow">
                <CheckSquare className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-lg font-medium mb-2">لا توجد مهام مولدة</p>
                <p className="text-sm">لم يتم توليد أي مهام من القوالب الآلية بعد</p>
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-teal-600">
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white w-10">
                        <input
                          type="checkbox"
                          checked={selectedGeneratedIds.length === filteredGenerated.length && filteredGenerated.length > 0}
                          onChange={(e) => setSelectedGeneratedIds(e.target.checked ? filteredGenerated.map(t => t.id) : [])}
                          className="w-4 h-4 cursor-pointer"
                        />
                      </TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">رقم المهمة</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">العنوان</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">القالب الأصلي</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">الحالة</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">الأولوية</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">المسند لهم</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">تاريخ التوليد</TableHead>
                      <TableHead className="text-center font-bold sticky left-0 bg-teal-600 text-white">الإجراءات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredGenerated.map((task) => {
                      const parentTask = recurringTasks.find(t => t.id === task.template_task_id);
                      const status = taskStatuses.find(s => s.id === task.status_id);
                      const priority = taskPriorities.find(p => p.id === task.priority_id);
                      const assignedUsers = (task.assignee_ids || []).map(uid => allUsers.find(u => u.id === uid)).filter(Boolean);
                      const isSelected = selectedGeneratedIds.includes(task.id);

                      return (
                        <TableRow key={task.id} className={`hover:bg-gray-50 ${isSelected ? 'bg-red-50' : ''}`}>
                          <TableCell className="text-center border-l">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => setSelectedGeneratedIds(prev =>
                                e.target.checked ? [...prev, task.id] : prev.filter(id => id !== task.id)
                              )}
                              className="w-4 h-4 cursor-pointer"
                            />
                          </TableCell>
                          <TableCell className="text-center border-l font-medium font-mono">
                            {task.task_number || '-'}
                          </TableCell>
                          <TableCell className="text-center border-l">{task.title}</TableCell>
                          <TableCell className="text-center border-l">
                            {parentTask ? (
                              <Link
                                to={createPageUrl("EditTask") + "?id=" + parentTask.id}
                                className="text-blue-600 hover:text-blue-800 hover:underline"
                              >
                                {parentTask.title}
                              </Link>
                            ) : '-'}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {status ? (
                              <Badge style={{ backgroundColor: status.color + '20', color: status.color }}>
                                {status.name}
                              </Badge>
                            ) : '-'}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            {priority ? (
                              <Badge style={{ backgroundColor: priority.color + '20', color: priority.color }}>
                                {priority.name}
                              </Badge>
                            ) : '-'}
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <TooltipProvider>
                              <div className="flex flex-wrap gap-1 justify-center">
                                {assignedUsers.slice(0, 3).map(u => (
                                  <Tooltip key={u.id}>
                                    <TooltipTrigger>
                                      <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center overflow-hidden">
                                        {u.profile_image ? (
                                          <img src={u.profile_image} alt={getUserDisplayName(u)} className="w-full h-full object-cover" />
                                        ) : (
                                          <span className="text-white font-bold text-xs">{getUserDisplayName(u).charAt(0)}</span>
                                        )}
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent><p>{getUserDisplayName(u)}</p></TooltipContent>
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
                          <TableCell className="text-center border-l text-xs">
                            {formatDateTime(task.created_date)}
                          </TableCell>
                          <TableCell className="text-center sticky left-0 bg-white">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => navigate(createPageUrl("TaskDetails") + "?id=" + task.id)} className="gap-2">
                                  <Eye className="w-4 h-4" />
                                  عرض التفاصيل
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => navigate(createPageUrl("EditTask") + "?id=" + task.id)} className="gap-2">
                                  <Edit className="w-4 h-4" />
                                  تعديل
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => {
                                    if (confirm(`هل تريد حذف المهمة "${task.title}"؟`)) {
                                      deleteGeneratedMutation.mutate([task.id]);
                                    }
                                  }}
                                  className="gap-2 text-red-600"
                                >
                                  <Trash2 className="w-4 h-4" />
                                  حذف
                                </DropdownMenuItem>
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
          </div>
        )}

        {/* ===== تبويب المهام الفائتة ===== */}
        {activeTab === "missed" && (
          <div className="p-6">
            {/* فلاتر البحث */}
            <div className="bg-white p-4 rounded-lg shadow mb-4 flex gap-4 items-end flex-wrap">
              <div className="flex-1 min-w-[150px]">
                <label className="block text-sm font-medium text-gray-700 mb-2">القالب</label>
                <Select
                  value={missedFilters.template}
                  onValueChange={(value) => setMissedFilters({ ...missedFilters, template: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="جميع القوالب" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">جميع القوالب</SelectItem>
                    {recurringTasks.map(t => (
                      <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex-1 min-w-[130px]">
                <label className="block text-sm font-medium text-gray-700 mb-2">من تاريخ</label>
                <Input
                  type="date"
                  value={missedFilters.startDate}
                  onChange={(e) => setMissedFilters({ ...missedFilters, startDate: e.target.value })}
                />
              </div>

              <div className="flex-1 min-w-[130px]">
                <label className="block text-sm font-medium text-gray-700 mb-2">إلى تاريخ</label>
                <Input
                  type="date"
                  value={missedFilters.endDate}
                  onChange={(e) => setMissedFilters({ ...missedFilters, endDate: e.target.value })}
                />
              </div>

              <Button
                variant="outline"
                onClick={() => setMissedFilters({ template: "all", startDate: "", endDate: "" })}
              >
                إعادة تعيين
              </Button>
            </div>

            {filteredMissed.length === 0 ? (
              <div className="p-12 text-center text-gray-500 bg-white rounded-lg shadow">
                <Clock className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-lg font-medium mb-2">لا توجد مهام فائتة</p>
                <p className="text-sm">جميع القوالب تعمل بشكل صحيح</p>
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-teal-600">
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">القالب</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">التاريخ الفائت</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">سبب التخطي</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">تم التخطي بواسطة</TableHead>
                      <TableHead className="text-center font-bold border-l border-teal-500 text-white">تاريخ التخطي</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredMissed.map((missed) => (
                      <TableRow key={missed.id} className="hover:bg-gray-50">
                        <TableCell className="text-center border-l">
                          <Link
                            to={createPageUrl("EditTask") + "?id=" + missed.template_id}
                            className="text-blue-600 hover:text-blue-800 hover:underline font-medium"
                          >
                            {missed.template_title}
                          </Link>
                        </TableCell>
                        <TableCell className="text-center border-l text-red-700 font-medium text-xs">
                          {formatDateTime(missed.missed_date)}
                        </TableCell>
                        <TableCell className="text-center border-l text-gray-700">
                          {missed.reason}
                        </TableCell>
                        <TableCell className="text-center border-l">
                          {missed.skipped_by_name}
                        </TableCell>
                        <TableCell className="text-center border-l text-xs">
                          {missed.skipped_at ? formatDateTime(missed.skipped_at) : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dialog: تأكيد الحذف */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-red-600">حذف المهمة الآلية</DialogTitle>
            <DialogDescription>
              هل أنت متأكد من حذف هذه المهمة الآلية؟ لن يتم حذف المهام التي تم توليدها مسبقاً.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>إلغاء</Button>
            <Button
              variant="destructive"
              onClick={() => deleteMutation.mutate(selectedTask.id)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? 'جاري الحذف...' : 'تأكيد الحذف'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: تأكيد حذف المهام المولدة */}
      <Dialog open={deleteGeneratedDialogOpen} onOpenChange={setDeleteGeneratedDialogOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-red-600">حذف المهام المولدة</DialogTitle>
            <DialogDescription>
              هل أنت متأكد من حذف {selectedGeneratedIds.length} مهمة محددة؟ لا يمكن التراجع عن هذا الإجراء.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteGeneratedDialogOpen(false)}>إلغاء</Button>
            <Button
              variant="destructive"
              onClick={() => deleteGeneratedMutation.mutate(selectedGeneratedIds)}
              disabled={deleteGeneratedMutation.isPending}
            >
              {deleteGeneratedMutation.isPending ? 'جاري الحذف...' : 'تأكيد الحذف'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: تأكيد التوليد الفوري */}
      <Dialog open={generateNowConfirmOpen} onOpenChange={setGenerateNowConfirmOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-green-600" />
              تأكيد توليد مهمة جديدة
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <Alert className="border-blue-300 bg-blue-50">
              <AlertCircle className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800 text-sm">
                سيتم إنشاء مهمة جديدة فوراً من القالب التالي:
              </AlertDescription>
            </Alert>

            {generateNowTarget && (
              <div className="bg-gray-100 p-4 rounded-lg space-y-2">
                <p className="font-semibold text-gray-900">{generateNowTarget.title}</p>
                <div className="text-sm text-gray-600 space-y-1">
                  <p>نمط التكرار: {getRecurrenceText(generateNowTarget.recurrence)}</p>
                </div>
              </div>
            )}

            <p className="text-sm text-gray-600">
              هل أنت متأكد من رغبتك في توليد مهمة جديدة الآن؟
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => { setGenerateNowConfirmOpen(false); setGenerateNowTarget(null); }}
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