import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { formatDateTime } from "@/components/utils/dateHelpers";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import { Search, FileText, Eye, Trash2, AlertCircle } from "lucide-react";

export default function GeneratedTasksTable({ templateTaskId, upcomingDates = [] }) {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: generatedTasks = [], isLoading } = useQuery({
    queryKey: ["generated-tasks", templateTaskId],
    queryFn: () => base44.entities.Task.filter({ template_task_id: templateTaskId }),
    enabled: !!templateTaskId,
  });

  const { data: taskStatuses = [] } = useQuery({
    queryKey: ["task-statuses-generated"],
    queryFn: () => base44.entities.TaskStatus.list("order"),
  });

  const { data: users = [] } = useQuery({
    queryKey: ["all-users-generated"],
    queryFn: async () => {
      const resp = await base44.functions.invoke("getAllUsers");
      return resp.data?.users || [];
    },
  });

  // التواريخ المستقبلية المتوقعة (لم تُولّد بعد)
  const upcomingNotGenerated = useMemo(() => {
    return upcomingDates
      .filter((d) => !d.isGenerated && !d.isPast && !d.isSkipped)
      .map((d) => ({
        id: `upcoming-${d.originalDate}`,
        isUpcoming: true,
        task_number: null,
        title: "—",
        status_id: "__upcoming__",
        start_date: d.display,
        due_date: null,
        assignee_ids: [],
        displayDate: d.display,
      }));
  }, [upcomingDates]);

  const filteredTasks = useMemo(() => {
    const generated = generatedTasks
      .filter((t) => {
        const matchesSearch =
          !searchTerm ||
          t.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          t.task_number?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus =
          statusFilter === "all" || t.status_id === statusFilter;
        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

    // عند عدم تطبيق فلتر حالة محدد، أضف التواريخ المستقبلية
    if (statusFilter === "all" || statusFilter === "__upcoming__") {
      const upcomingFiltered = upcomingNotGenerated.filter((u) => {
        const matchesSearch =
          !searchTerm ||
          u.title?.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesSearch;
      });
      // رتّب الكل حسب تاريخ البداية تصاعدياً
      return [...generated, ...upcomingFiltered].sort(
        (a, b) => new Date(a.start_date || a.created_date) - new Date(b.start_date || b.created_date)
      );
    }
    return generated;
  }, [generatedTasks, upcomingNotGenerated, searchTerm, statusFilter]);

  const getStatusInfo = (statusId) => {
    const status = taskStatuses.find((s) => s.id === statusId);
    if (!status) return { name: "غير محدد", color: "#6b7280" };
    return { name: status.name, color: status.color || "#6b7280" };
  };

  const handleDelete = async (taskId) => {
    if (!window.confirm("هل أنت متأكد من حذف هذه المهمة المولّدة؟")) return;
    try {
      await base44.entities.Task.delete(taskId);
      toast({ title: "تم حذف المهمة بنجاح" });
    } catch (error) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden" dir="rtl">
      {/* أدوات البحث والتصفية */}
      <div className="p-3 bg-gray-50 border-b flex gap-3 items-end flex-wrap">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs text-gray-500 mb-1">بحث</label>
          <div className="relative">
            <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث برقم المهمة أو العنوان..."
              className="pr-8 h-9 text-sm"
            />
          </div>
        </div>
        <div className="w-[180px]">
          <label className="block text-xs text-gray-500 mb-1">الحالة</label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 text-sm">
              <SelectValue placeholder="جميع الحالات" />
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="all">جميع الحالات</SelectItem>
              <SelectItem value="__upcoming__">قادمة (لم تُولّد بعد)</SelectItem>
              {taskStatuses
                .filter((s) => s.is_active)
                .map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
        <div className="text-xs text-gray-500 pb-2">
          العدد: <span className="font-bold text-gray-700">{filteredTasks.length}</span>
        </div>
      </div>

      {filteredTasks.length === 0 ? (
        <div className="p-10 text-center text-gray-500">
          <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
          <p className="font-medium">لا توجد مهام في القائمة</p>
          <p className="text-xs mt-1">ستظهر هنا المهام المولّدة والمتوقعة من هذا القالب</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="text-center font-bold border-l">رقم المهمة</TableHead>
                <TableHead className="text-center font-bold border-l">العنوان</TableHead>
                <TableHead className="text-center font-bold border-l">الحالة</TableHead>
                <TableHead className="text-center font-bold border-l">تاريخ البداية</TableHead>
                <TableHead className="text-center font-bold border-l">تاريخ الاستحقاق</TableHead>
                <TableHead className="text-center font-bold border-l">المنفذون</TableHead>
                <TableHead className="text-center font-bold sticky left-0 bg-gray-50">الإجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTasks.map((task) => {
                const isUpcoming = task.isUpcoming;
                const statusInfo = isUpcoming
                  ? { name: "قادمة", color: "#3b82f6" }
                  : getStatusInfo(task.status_id);
                const assignees = (task.assignee_ids || [])
                  .map((id) => users.find((u) => u.id === id))
                  .filter(Boolean);
                return (
                  <TableRow key={task.id} className={`hover:bg-gray-50 ${isUpcoming ? "bg-blue-50/40" : ""}`}>
                    <TableCell className="text-center border-l">
                      {task.task_number ? (
                        <span className="font-mono text-xs bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full border border-teal-200">
                          {task.task_number}
                        </span>
                      ) : (
                        <span className="text-gray-400 text-xs">{isUpcoming ? "بانتظار التوليد" : "—"}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center border-l text-sm max-w-[200px] truncate">
                      {isUpcoming ? (
                        <span className="text-gray-400 italic text-xs">بانتظار التوليد التلقائي</span>
                      ) : (
                        <Link
                          to={createPageUrl("TaskDetails") + `?id=${task.id}`}
                          className="text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {task.title || "—"}
                        </Link>
                      )}
                    </TableCell>
                    <TableCell className="text-center border-l">
                      <Badge
                        style={{
                          backgroundColor: statusInfo.color + "20",
                          color: statusInfo.color,
                          borderColor: statusInfo.color,
                        }}
                      >
                        {statusInfo.name}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center border-l text-xs">
                      {task.start_date ? formatDateTime(task.start_date) : "—"}
                    </TableCell>
                    <TableCell className="text-center border-l text-xs">
                      {task.due_date ? formatDateTime(task.due_date) : "—"}
                    </TableCell>
                    <TableCell className="text-center border-l">
                      {isUpcoming ? (
                        <span className="text-gray-400 text-xs">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1 justify-center">
                          {assignees.slice(0, 3).map((u) => (
                            <div
                              key={u.id}
                              className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center overflow-hidden"
                              title={getUserDisplayName(u)}
                            >
                              {u.profile_image ? (
                                <img
                                  src={u.profile_image}
                                  alt={getUserDisplayName(u)}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-white font-bold text-[10px]">
                                  {getUserDisplayName(u).charAt(0)}
                                </span>
                              )}
                            </div>
                          ))}
                          {assignees.length > 3 && (
                            <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-[10px] font-bold text-gray-600">
                              +{assignees.length - 3}
                            </div>
                          )}
                          {assignees.length === 0 && (
                            <span className="text-gray-400 text-xs">—</span>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-center sticky left-0 bg-white">
                      {isUpcoming ? (
                        <span className="text-gray-300 text-xs">—</span>
                      ) : (
                        <div className="flex items-center justify-center gap-1">
                          <Link to={createPageUrl("TaskDetails") + `?id=${task.id}`}>
                            <Button variant="ghost" size="icon" className="w-8 h-8" title="عرض">
                              <Eye className="w-4 h-4" />
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-8 h-8 text-red-600 hover:bg-red-50"
                            title="حذف"
                            onClick={() => handleDelete(task.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}