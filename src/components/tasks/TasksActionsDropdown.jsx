import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  Upload,
  Download,
  RefreshCw,
  LayoutDashboard,
  Focus,
  ChevronDown,
  ArrowUpDown,
  GripVertical,
  Check,
  ChevronLeft,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { base44 } from "@/api/base44Client";

export default function TasksActionsDropdown({ taskPriorities, kanbanSort, onKanbanSortChange }) {
  const navigate = useNavigate();
  const [showPriorityDialog, setShowPriorityDialog] = useState(false);
  const [priorityOrder, setPriorityOrder] = useState([]);

  useEffect(() => {
    if (taskPriorities?.length > 0) {
      if (kanbanSort?.type === "priority" && kanbanSort?.priorityOrder?.length > 0) {
        setPriorityOrder(kanbanSort.priorityOrder);
      } else {
        setPriorityOrder(taskPriorities.map(p => p.id));
      }
    }
  }, [taskPriorities, kanbanSort?.type]);

  const params = new URLSearchParams(window.location.search);
  const showSubTasksActive = params.get("showSubTasks") === "true";
  const focusModeActive = params.get("focusMode") === "true";

  const handleExport = async () => {
    try {
      const response = await base44.functions.invoke('exportTasks');
      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tasks_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (error) {
      console.error('Error exporting:', error);
    }
  };

  const handleRefresh = () => window.dispatchEvent(new CustomEvent('refreshTasks'));

  const toggleSubTasks = () => {
    const p = new URLSearchParams(window.location.search);
    const current = p.get("showSubTasks") === "true";
    p.set("showSubTasks", (!current).toString());
    navigate(`${window.location.pathname}?${p.toString()}`);
  };

  const toggleFocusMode = () => window.dispatchEvent(new CustomEvent('toggleFocusMode'));

  const handleCustomize = () => window.dispatchEvent(new CustomEvent('openCustomizeDialog'));

  const applySort = async (sortConfig) => {
    onKanbanSortChange(sortConfig);
    try { await base44.auth.updateMe({ tasks_kanban_sort: sortConfig }); } catch {}
  };

  const handleUseDefault = () => {
    applySort({ type: "created_date", direction: "desc" });
  };

  const getPriorityName = (id) => taskPriorities?.find(p => p.id === id)?.name || id;
  const getPriorityColor = (id) => taskPriorities?.find(p => p.id === id)?.color || "#6b7280";

  const handlePriorityDragEnd = (result) => {
    if (!result.destination) return;
    const items = Array.from(priorityOrder);
    const [moved] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, moved);
    setPriorityOrder(items);
  };

  const savePriorityOrder = async () => {
    const newSort = { type: "priority", priorityOrder };
    await applySort(newSort);
    setShowPriorityDialog(false);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="h-10 px-3 select-none touch-manipulation gap-1.5">
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-sm font-medium">الإجراءات</span>
            <ChevronDown className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" dir="rtl" className="w-56">
          <DropdownMenuItem onClick={handleExport} className="gap-2 cursor-pointer">
            <Download className="w-4 h-4" />
            تصدير
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="gap-2 cursor-pointer">
            <Link to={createPageUrl("ImportTasks")} className="flex items-center w-full">
              <Upload className="w-4 h-4" />
              استيراد
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleRefresh} className="gap-2 cursor-pointer">
            <RefreshCw className="w-4 h-4" />
            تحديث البيانات
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={toggleSubTasks}
            className={`gap-2 cursor-pointer ${showSubTasksActive ? "bg-purple-50 font-semibold" : ""}`}
          >
            <LayoutDashboard className={`w-4 h-4 ${showSubTasksActive ? "text-purple-600" : ""}`} />
            تجميع المهام الفرعية
            {showSubTasksActive && <span className="mr-auto text-purple-600">●</span>}
          </DropdownMenuItem>

          {/* ترتيب - قائمة فرعية */}
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="gap-2">
              <ArrowUpDown className="w-4 h-4" />
              ترتيب
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-60" dir="rtl">
              {/* رأس القائمة: العنوان + زر استخدام الافتراضية */}
              <div className="flex items-center justify-between px-2 py-2 border-b border-gray-100">
                <span className="text-sm text-gray-500 font-medium">ترتيب المهام</span>
                <button
                  onClick={handleUseDefault}
                  className="text-xs font-medium text-purple-700 bg-purple-100 hover:bg-purple-200 rounded-md px-2.5 py-1 transition-colors"
                >
                  استخدام الافتراضية
                </button>
              </div>

              {/* حسب الأولوية - يفتح نافذة السحب للترتيب */}
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => { setShowPriorityDialog(true); }}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="flex items-center gap-2">
                    {kanbanSort?.type === "priority" && <Check className="w-4 h-4 text-teal-600" />}
                    حسب الأولوية
                  </span>
                  <ChevronLeft className="w-4 h-4 text-gray-400" />
                </div>
              </DropdownMenuItem>

              {/* حسب تاريخ الإنشاء - قائمة فرعية */}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="gap-0">
                  <div className="flex items-center justify-between w-full">
                    <span className="flex items-center gap-2">
                      {kanbanSort?.type === "created_date" && <Check className="w-4 h-4 text-teal-600" />}
                      حسب تاريخ الإنشاء
                    </span>
                  </div>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-48" dir="rtl" side="left">
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => applySort({ type: "created_date", direction: "desc" })}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span>الأحدث أولاً</span>
                      {kanbanSort?.type === "created_date" && kanbanSort?.direction === "desc" && <Check className="w-4 h-4 text-teal-600" />}
                    </div>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => applySort({ type: "created_date", direction: "asc" })}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span>الأقدم أولاً</span>
                      {kanbanSort?.type === "created_date" && kanbanSort?.direction === "asc" && <Check className="w-4 h-4 text-teal-600" />}
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              {/* حسب تاريخ الاستحقاق - قائمة فرعية */}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="gap-0">
                  <div className="flex items-center justify-between w-full">
                    <span className="flex items-center gap-2">
                      {kanbanSort?.type === "due_date" && <Check className="w-4 h-4 text-teal-600" />}
                      حسب تاريخ الاستحقاق
                    </span>
                  </div>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-48" dir="rtl" side="left">
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => applySort({ type: "due_date", direction: "asc" })}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span>الأقرب استحقاقاً</span>
                      {kanbanSort?.type === "due_date" && kanbanSort?.direction === "asc" && <Check className="w-4 h-4 text-teal-600" />}
                    </div>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => applySort({ type: "due_date", direction: "desc" })}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span>الأبعد استحقاقاً</span>
                      {kanbanSort?.type === "due_date" && kanbanSort?.direction === "desc" && <Check className="w-4 h-4 text-teal-600" />}
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuSubContent>
          </DropdownMenuSub>

          <DropdownMenuItem
            onClick={toggleFocusMode}
            className={`gap-2 cursor-pointer ${focusModeActive ? "bg-indigo-50 font-semibold" : ""}`}
          >
            <Focus className={`w-4 h-4 ${focusModeActive ? "text-indigo-600" : ""}`} />
            وضع التركيز
            {focusModeActive && <span className="mr-auto text-indigo-600">●</span>}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleCustomize} className="gap-2 cursor-pointer">
            <SlidersHorizontal className="w-4 h-4" />
            تخصيص البطاقات
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* نافذة ترتيب الأولويات */}
      <Dialog open={showPriorityDialog} onOpenChange={setShowPriorityDialog}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>ترتيب الأولويات</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-500 mb-3">اسحب لترتيب الأولويات من الأعلى (تظهر أولاً) إلى الأسفل</p>
          <DragDropContext onDragEnd={handlePriorityDragEnd}>
            <Droppable droppableId="priority-sort-list-actions">
              {(provided) => (
                <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
                  {priorityOrder.map((id, index) => (
                    <Draggable key={id} draggableId={id} index={index}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                          className={`flex items-center gap-3 p-3 bg-white border rounded-lg cursor-grab active:cursor-grabbing ${
                            snapshot.isDragging ? "shadow-lg border-teal-300" : "border-gray-200 hover:border-gray-300"
                          }`}
                        >
                          <GripVertical className="w-5 h-5 text-gray-400 shrink-0" />
                          <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: getPriorityColor(id) }} />
                          <span className="text-sm font-medium">{getPriorityName(id)}</span>
                          <span className="text-xs text-gray-400 mr-auto">#{index + 1}</span>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
          <div className="flex gap-2 mt-4">
            <Button onClick={savePriorityOrder} className="flex-1 bg-teal-600 hover:bg-teal-700 text-white">
              حفظ الترتيب
            </Button>
            <Button variant="outline" onClick={() => setShowPriorityDialog(false)} className="flex-1">
              إلغاء
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}