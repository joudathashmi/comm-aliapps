import React, { useState, useEffect } from "react";
import { ArrowUpDown, GripVertical, Check, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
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
import { useQuery } from "@tanstack/react-query";

// الإعداد الافتراضي للترتيب
export const DEFAULT_SORT = { type: "created_date", direction: "desc" };

export default function KanbanSortButton({ taskPriorities, currentSort, onSortChange }) {
  const [showPriorityDialog, setShowPriorityDialog] = useState(false);
  const [priorityOrder, setPriorityOrder] = useState([]);
  const [subMenuOpen, setSubMenuOpen] = useState(null); // "created_date" | "due_date"
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // جلب الإعدادات الافتراضية
  const { data: defaultSettings = [] } = useQuery({
    queryKey: ["default-sort-config"],
    queryFn: () => base44.entities.DefaultCardSettings.list(),
  });

  // تهيئة قائمة الأولويات
  useEffect(() => {
    if (taskPriorities?.length > 0) {
      // إذا كان هناك ترتيب محفوظ في currentSort
      if (currentSort?.type === "priority" && currentSort?.priorityOrder?.length > 0) {
        setPriorityOrder(currentSort.priorityOrder);
      } else {
        setPriorityOrder(taskPriorities.map(p => p.id));
      }
    }
  }, [taskPriorities, currentSort?.type]);

  const getSortLabel = () => {
    if (!currentSort || currentSort.type === "created_date") {
      return currentSort?.direction === "asc" ? "الأقدم أولاً" : "الأحدث أولاً";
    }
    if (currentSort.type === "due_date") {
      return currentSort.direction === "asc" ? "الأقرب أولاً" : "الأبعد أولاً";
    }
    if (currentSort.type === "priority") return "حسب الأولوية";
    if (currentSort.type === "manual") return "يدوي";
    return "";
  };

  const isActive = currentSort && currentSort.type !== "created_date" || currentSort?.direction === "asc";

  const handlePriorityDragEnd = (result) => {
    if (!result.destination) return;
    const items = Array.from(priorityOrder);
    const [moved] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, moved);
    setPriorityOrder(items);
  };

  const savePriorityOrder = async () => {
    const newSort = { type: "priority", priorityOrder };
    onSortChange(newSort);
    setShowPriorityDialog(false);
    // حفظ في بيانات المستخدم
    try {
      await base44.auth.updateMe({ tasks_kanban_sort: newSort });
    } catch {}
  };

  const applySort = async (sortConfig) => {
    onSortChange(sortConfig);
    setDropdownOpen(false);
    setSubMenuOpen(null);
    try {
      await base44.auth.updateMe({ tasks_kanban_sort: sortConfig });
    } catch {}
  };

  const getPriorityName = (id) => {
    return taskPriorities?.find(p => p.id === id)?.name || id;
  };

  const getPriorityColor = (id) => {
    return taskPriorities?.find(p => p.id === id)?.color || "#6b7280";
  };

  return (
    <>
      <DropdownMenu open={dropdownOpen} onOpenChange={(open) => { setDropdownOpen(open); if (!open) setSubMenuOpen(null); }}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 select-none touch-manipulation relative"
            title={`ترتيب: ${getSortLabel()}`}
          >
            <ArrowUpDown className="w-5 h-5" />

          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56" dir="rtl">
          <div className="flex items-center justify-between px-2 py-1.5 mb-1">
            <span className="text-xs font-semibold text-gray-500">ترتيب المهام</span>
            <DropdownMenuItem
              className="cursor-pointer bg-purple-50 border border-purple-200 rounded px-2 py-1 hover:bg-purple-100 m-0"
              onClick={() => {
                const defaultSort = defaultSettings[0]?.default_sort || DEFAULT_SORT;
                applySort(defaultSort);
              }}
            >
              <span className="text-purple-700 font-medium text-xs">استخدام الافتراضية</span>
            </DropdownMenuItem>
          </div>

          {/* حسب الأولوية */}
          <DropdownMenuItem
            className="cursor-pointer"
            onClick={() => {
              setDropdownOpen(false);
              setShowPriorityDialog(true);
            }}
          >
            <div className="flex items-center justify-between w-full">
              <span>حسب الأولوية</span>
              <div className="flex items-center gap-1">
                {currentSort?.type === "priority" && <Check className="w-4 h-4 text-teal-600" />}
                <ChevronLeft className="w-4 h-4 text-gray-400" />
              </div>
            </div>
          </DropdownMenuItem>

          {/* حسب تاريخ الإنشاء */}
          <div className="relative">
            <DropdownMenuItem
              className="cursor-pointer"
              onSelect={(e) => { e.preventDefault(); setSubMenuOpen(subMenuOpen === "created_date" ? null : "created_date"); }}
            >
              <div className="flex items-center justify-between w-full">
                <span>حسب تاريخ الإنشاء</span>
                <div className="flex items-center gap-1">
                  {currentSort?.type === "created_date" && <Check className="w-4 h-4 text-teal-600" />}
                  <ChevronLeft className={`w-4 h-4 text-gray-400 transition-transform ${subMenuOpen === "created_date" ? "rotate-90" : ""}`} />
                </div>
              </div>
            </DropdownMenuItem>
            {subMenuOpen === "created_date" && (
              <div className="mr-2 mt-1 bg-white border border-gray-200 rounded-lg shadow-md">
                <button
                  className={`w-full text-right px-4 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${currentSort?.type === "created_date" && currentSort?.direction === "desc" ? "text-teal-600 font-medium" : ""}`}
                  onClick={() => applySort({ type: "created_date", direction: "desc" })}
                >
                  الأحدث أولاً
                  {currentSort?.type === "created_date" && currentSort?.direction === "desc" && <Check className="w-4 h-4" />}
                </button>
                <button
                  className={`w-full text-right px-4 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${currentSort?.type === "created_date" && currentSort?.direction === "asc" ? "text-teal-600 font-medium" : ""}`}
                  onClick={() => applySort({ type: "created_date", direction: "asc" })}
                >
                  الأقدم أولاً
                  {currentSort?.type === "created_date" && currentSort?.direction === "asc" && <Check className="w-4 h-4" />}
                </button>
              </div>
            )}
          </div>

          {/* حسب تاريخ الاستحقاق */}
          <div className="relative">
            <DropdownMenuItem
              className="cursor-pointer"
              onSelect={(e) => { e.preventDefault(); setSubMenuOpen(subMenuOpen === "due_date" ? null : "due_date"); }}
            >
              <div className="flex items-center justify-between w-full">
                <span>حسب تاريخ الاستحقاق</span>
                <div className="flex items-center gap-1">
                  {currentSort?.type === "due_date" && <Check className="w-4 h-4 text-teal-600" />}
                  <ChevronLeft className={`w-4 h-4 text-gray-400 transition-transform ${subMenuOpen === "due_date" ? "rotate-90" : ""}`} />
                </div>
              </div>
            </DropdownMenuItem>
            {subMenuOpen === "due_date" && (
              <div className="mr-2 mt-1 bg-white border border-gray-200 rounded-lg shadow-md">
                <button
                  className={`w-full text-right px-4 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${currentSort?.type === "due_date" && currentSort?.direction === "asc" ? "text-teal-600 font-medium" : ""}`}
                  onClick={() => applySort({ type: "due_date", direction: "asc" })}
                >
                  الأقرب أولاً
                  {currentSort?.type === "due_date" && currentSort?.direction === "asc" && <Check className="w-4 h-4" />}
                </button>
                <button
                  className={`w-full text-right px-4 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${currentSort?.type === "due_date" && currentSort?.direction === "desc" ? "text-teal-600 font-medium" : ""}`}
                  onClick={() => applySort({ type: "due_date", direction: "desc" })}
                >
                  الأبعد أولاً
                  {currentSort?.type === "due_date" && currentSort?.direction === "desc" && <Check className="w-4 h-4" />}
                </button>
              </div>
            )}
          </div>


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
            <Droppable droppableId="priority-sort-list">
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
                          <div
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: getPriorityColor(id) }}
                          />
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