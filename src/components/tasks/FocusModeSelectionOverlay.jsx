import React, { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Focus,
  X,
  Check,
  AlertCircle,
  Filter,
  Clock,
  AlertTriangle,
} from "lucide-react";

export default function FocusModeSelectionOverlay({
  isOpen,
  tasks,
  taskStatuses,
  taskPriorities,
  users,
  selectedTasks,
  onTaskSelect,
  onConfirm,
  onCancel,
  focusStatus,
  maxTasks,
  originalTasks,
}) {
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [dueDateFilter, setDueDateFilter] = useState("all");

  const getUserById = (userId) => users.find((u) => u.id === userId);

  // Filter tasks based on filters
  const filteredTasks = useMemo(() => {
    if (!isOpen) return [];
    return tasks.filter((task) => {
      // Priority filter
      if (priorityFilter !== "all" && task.priority_id !== priorityFilter) {
        return false;
      }
      
      // Due date filter
      if (dueDateFilter !== "all" && task.due_date) {
        const now = new Date();
        const dueDate = new Date(task.due_date);
        const diff = dueDate - now;
        const hoursLeft = diff / (1000 * 60 * 60);
        const daysLeft = diff / (1000 * 60 * 60 * 24);
        
        switch (dueDateFilter) {
          case "overdue":
            if (diff >= 0) return false;
            break;
          case "today":
            if (daysLeft < 0 || daysLeft >= 1) return false;
            break;
          case "urgent_24h":
            if (hoursLeft < 0 || hoursLeft > 24) return false;
            break;
          case "this_week":
            if (daysLeft < 0 || daysLeft > 7) return false;
            break;
          default:
            break;
        }
      } else if (dueDateFilter !== "all" && !task.due_date) {
        // If filter is set but task has no due date, exclude it (except for "all")
        if (dueDateFilter === "no_due_date") {
          return true;
        }
        return false;
      }
      
      return true;
    });
  }, [tasks, priorityFilter, dueDateFilter, isOpen]);

  if (!isOpen) return null;

  // Group tasks by status
  const tasksByStatus = {};
  taskStatuses
    .filter((s) => s.is_active && !s.is_focus_mode_eligible)
    .forEach((status) => {
      tasksByStatus[status.id] = filteredTasks.filter((t) => t.status_id === status.id);
    });

  const remainingSlots = maxTasks - selectedTasks.length;
  const canSelectMore = remainingSlots > 0;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
      <Card className="w-full max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 border-b bg-gradient-to-l from-indigo-500 to-indigo-600 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Focus className="w-6 h-6" />
              <div>
                <h2 className="text-lg font-bold">اختيار مهام للتركيز</h2>
                <p className="text-sm text-indigo-100">
                  اختر المهام التي تريد التركيز عليها (الحد الأقصى: {maxTasks} مهام)
                </p>
              </div>
            </div>
            <button
              onClick={onCancel}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="p-3 bg-gray-100 border-b">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-500" />
              <span className="text-sm text-gray-600 font-medium">فلترة:</span>
            </div>
            
            {/* Priority Filter */}
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="w-36 h-9 bg-white">
                <SelectValue placeholder="الأولوية" />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">كل الأولويات</SelectItem>
                {taskPriorities
                  .filter((p) => p.is_active)
                  .map((priority) => (
                    <SelectItem key={priority.id} value={priority.id}>
                      {priority.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            
            {/* Due Date Filter */}
            <Select value={dueDateFilter} onValueChange={setDueDateFilter}>
              <SelectTrigger className="w-44 h-9 bg-white">
                <SelectValue placeholder="وقت الاستحقاق" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل المهام</SelectItem>
                <SelectItem value="overdue">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="w-3 h-3 text-red-500" />
                    متأخرة
                  </span>
                </SelectItem>
                <SelectItem value="today">مستحقة اليوم</SelectItem>
                <SelectItem value="urgent_24h">خلال 24 ساعة</SelectItem>
                <SelectItem value="this_week">هذا الأسبوع</SelectItem>
                <SelectItem value="no_due_date">بدون تاريخ استحقاق</SelectItem>
              </SelectContent>
            </Select>
            
            {/* Reset Filters */}
            {(priorityFilter !== "all" || dueDateFilter !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPriorityFilter("all");
                  setDueDateFilter("all");
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-4 h-4 ml-1" />
                إعادة تعيين
              </Button>
            )}
            
            {/* Filtered count */}
            <Badge variant="outline" className="mr-auto">
              {filteredTasks.length} مهمة
            </Badge>
          </div>
        </div>

        {/* Selection Status */}
        <div className="p-3 bg-gray-50 border-b flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Badge className={`${selectedTasks.length >= maxTasks ? 'bg-red-100 text-red-700' : 'bg-indigo-100 text-indigo-700'}`}>
              تم اختيار {selectedTasks.length} من {maxTasks}
            </Badge>
            {focusStatus && (
              <span className="text-sm text-gray-600">
                سيتم نقلها إلى: <span className="font-medium" style={{ color: focusStatus.color }}>{focusStatus.name}</span>
              </span>
            )}
          </div>
          {!canSelectMore && (
            <div className="flex items-center gap-2 text-amber-600 text-sm">
              <AlertCircle className="w-4 h-4" />
              وصلت للحد الأقصى
            </div>
          )}
        </div>

        {/* Tasks List */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="space-y-6">
            {taskStatuses
              .filter((s) => s.is_active && !s.is_focus_mode_eligible)
              .map((status) => {
                const statusTasks = tasksByStatus[status.id] || [];
                if (statusTasks.length === 0) return null;

                return (
                  <div key={status.id}>
                    <div
                      className="flex items-center gap-2 mb-3 pb-2 border-b-2"
                      style={{ borderColor: status.color }}
                    >
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: status.color }}
                      />
                      <h3 className="font-semibold">{status.name}</h3>
                      <Badge variant="outline">{statusTasks.length}</Badge>
                    </div>

                    <div className="grid gap-2">
                      {statusTasks.map((task) => {
                        const isSelected = selectedTasks.includes(task.id);
                        const isDisabled = !isSelected && !canSelectMore;
                        const assignees = (task.assignee_ids || []).map((id) => getUserById(id));

                        return (
                          <div
                            key={task.id}
                            onClick={() => !isDisabled && onTaskSelect(task.id)}
                            className={`p-3 rounded-lg border-2 cursor-pointer transition-all ${
                              isSelected
                                ? "border-indigo-500 bg-indigo-50"
                                : isDisabled
                                ? "border-gray-200 bg-gray-50 opacity-50 cursor-not-allowed"
                                : "border-gray-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/50"
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <Checkbox
                                checked={isSelected}
                                disabled={isDisabled}
                                className="mt-1"
                              />
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="font-medium text-sm">{task.title}</span>
                                  {task.task_number && (
                                    <span className="text-xs text-gray-400 font-mono">
                                      {task.task_number}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  {(() => {
                                    const priority = taskPriorities?.find(p => p.id === task.priority_id);
                                    return priority ? (
                                      <Badge 
                                        className="text-xs"
                                        style={{
                                          backgroundColor: priority.color + "20",
                                          color: priority.color,
                                          borderColor: priority.color,
                                        }}
                                      >
                                        {priority.name}
                                      </Badge>
                                    ) : null;
                                  })()}
                                  {/* Due Date Info */}
                                  {task.due_date && (() => {
                                    const now = new Date();
                                    const dueDate = new Date(task.due_date);
                                    const diff = dueDate - now;
                                    const isOverdue = diff < 0;
                                    const hoursLeft = Math.abs(diff) / (1000 * 60 * 60);
                                    const daysLeft = Math.abs(diff) / (1000 * 60 * 60 * 24);
                                    
                                    let label = "";
                                    let colorClass = "";
                                    
                                    if (isOverdue) {
                                      label = daysLeft >= 1 ? `متأخر ${Math.floor(daysLeft)} يوم` : `متأخر ${Math.floor(hoursLeft)} ساعة`;
                                      colorClass = "bg-red-100 text-red-700";
                                    } else if (hoursLeft <= 24) {
                                      label = `${Math.floor(hoursLeft)} ساعة`;
                                      colorClass = "bg-amber-100 text-amber-700";
                                    } else if (daysLeft <= 7) {
                                      label = `${Math.floor(daysLeft)} يوم`;
                                      colorClass = "bg-blue-100 text-blue-700";
                                    } else {
                                      label = `${Math.floor(daysLeft)} يوم`;
                                      colorClass = "bg-gray-100 text-gray-700";
                                    }
                                    
                                    return (
                                      <Badge className={`text-xs ${colorClass} flex items-center gap-1`}>
                                        {isOverdue ? <AlertTriangle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                                        {label}
                                      </Badge>
                                    );
                                  })()}
                                  {assignees.slice(0, 2).map((user, idx) =>
                                    user?.profile_image ? (
                                      <img
                                        key={idx}
                                        src={user.profile_image}
                                        alt={user?.display_name || user?.email}
                                        className="w-5 h-5 rounded-full object-cover border border-gray-200"
                                      />
                                    ) : (
                                      <span
                                        key={idx}
                                        className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-teal-100 text-teal-700 text-xs font-medium"
                                      >
                                        {(user?.display_name || user?.email || "؟").charAt(0)}
                                      </span>
                                    )
                                  )}
                                  {assignees.length > 2 && (
                                    <span className="text-xs text-gray-500">+{assignees.length - 2}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50 flex items-center justify-between">
          <Button variant="outline" onClick={onCancel}>
            إلغاء
          </Button>
          <Button
            onClick={onConfirm}
            disabled={selectedTasks.length === 0}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            <Check className="w-4 h-4 ml-2" />
            إضافة {selectedTasks.length > 0 ? `(${selectedTasks.length})` : ""} لوضع التركيز
          </Button>
        </div>
      </Card>
    </div>
  );
}