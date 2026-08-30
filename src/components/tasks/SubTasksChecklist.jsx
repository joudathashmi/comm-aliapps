import React, { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, CheckCircle2, Circle, GripVertical } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

/**
 * Fully Controlled Checklist Component.
 * يعتمد بالكامل على `items` من الخارج، ولا يحتفظ بأي state داخلية للقائمة.
 * كل تغيير يُمرَّر فوراً عبر onChange إلى formData في TaskLayout.
 */
export default function SubTasksChecklist({ 
  subTasks = [], 
  onChange, 
  isViewMode = false, 
  canEditChecklist = false,
  // props إضافية لحساب الصلاحية داخلياً إذا لم تُمرَّر canEditChecklist
  currentUser = null,
  taskAssigneeIds = [],
  permissionGroups = [],
  allUsersWithPermissions = [],
}) {
  // حساب صلاحية التعديل الداخلي إذا كانت canEditChecklist غير محددة
  const checklistEditable = React.useMemo(() => {
    // إذا كنا في وضع العرض المقيّد (المسند إليه)، لا تعديل
    if (isViewMode) return false;
    // وضع التعديل الكامل - كل الميزات متاحة
    return true;
  }, [isViewMode]);

  // هل المستخدم مسند إليه فقط (بدون صلاحية تعديل كاملة للمهمة)
  const isAssigneeOnly = React.useMemo(() => {
    if (!isViewMode) return false; // في وضع التعديل الكامل، لا قيود
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return false;
    // إذا كان canEditChecklist مُمرَّرة من الخارج (أي هو assignee مع صلاحية محدودة)
    return canEditChecklist === true;
  }, [isViewMode, canEditChecklist, currentUser]);
  const [newTitle, setNewTitle] = useState("");

  // استخدام subTasks مباشرة (controlled) مع ضمان tempId لكل عنصر
  const items = (subTasks || []).map((t, idx) => ({
    ...t,
    tempId: t.tempId || t.id || `item-${idx}`,
  }));

  const notify = (updated) => {
    onChange?.(updated);
  };

  const handleAdd = () => {
    if (!newTitle.trim()) return;
    const updated = [
      ...items,
      { tempId: `item-${Date.now()}`, title: newTitle.trim(), completed: false },
    ];
    notify(updated);
    setNewTitle("");
  };

  const handleToggle = (tempId) => {
    if (isAssigneeOnly) return; // المسند إليه لا يمكنه التعديل
    notify(items.map((t) => (t.tempId === tempId ? { ...t, completed: !t.completed } : t)));
  };

  const handleDelete = (tempId) => {
    notify(items.filter((t) => t.tempId !== tempId));
  };

  const handleDragEnd = (result) => {
    if (isAssigneeOnly) return; // المسند إليه لا يمكنه السحب
    const { source, destination } = result;
    if (!destination) return;
    if (source.index === destination.index) return;

    const reordered = Array.from(items);
    const [moved] = reordered.splice(source.index, 1);
    reordered.splice(destination.index, 0, moved);
    notify(reordered);
  };

  const completedCount = items.filter((t) => t.completed).length;
  const progress = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <div className="space-y-3" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-teal-600" />
          <h3 className="font-semibold text-gray-700 text-sm">قائمة النقاط</h3>
          {items.length > 0 && (
            <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
              {completedCount}/{items.length}
            </span>
          )}
        </div>
        {items.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="w-24 h-1.5 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-500 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-xs text-gray-400">{progress}%</span>
          </div>
        )}
      </div>

      {/* Items List */}
      {items.length > 0 && (
        <DragDropContext onDragEnd={handleDragEnd}>
          <Droppable droppableId="subtasks-list">
            {(provided, snapshot) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={`space-y-1.5 border border-gray-200 rounded-lg p-3 transition-colors ${
                  snapshot.isDraggingOver ? "bg-teal-50" : "bg-gray-50"
                }`}
              >
                {items.map((item, index) => (
                 <Draggable key={item.tempId} draggableId={item.tempId} index={index} isDragDisabled={isAssigneeOnly}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        className={`flex items-start gap-2.5 p-2 rounded-lg transition-colors ${
                          snapshot.isDragging ? "bg-teal-100 shadow-lg" : item.completed ? "bg-teal-50 border border-teal-100" : "bg-white border border-gray-100 hover:bg-gray-50"
                        }`}
                      >
                        {/* Drag Handle */}
                        {!isAssigneeOnly && (
                          <div {...provided.dragHandleProps} className="shrink-0 cursor-grab active:cursor-grabbing mt-0.5 text-gray-300 hover:text-gray-400 transition-colors">
                            <GripVertical className="w-4 h-4" />
                          </div>
                        )}

                        {/* Toggle Button */}
                        <button
                          type="button"
                          onClick={() => !isAssigneeOnly && handleToggle(item.tempId)}
                          disabled={isAssigneeOnly}
                          className={`shrink-0 mt-0.5 transition-colors ${isAssigneeOnly ? "cursor-default" : "cursor-pointer"}`}
                        >
                          {item.completed ? (
                            <CheckCircle2 className="w-5 h-5 text-teal-500" />
                          ) : (
                            <Circle className="w-5 h-5 text-gray-300 hover:text-teal-400" />
                          )}
                        </button>

                        {/* Title */}
                        <span
                          className={`flex-1 text-sm leading-relaxed ${
                            item.completed ? "line-through text-gray-400" : "text-gray-700"
                          }`}
                        >
                          {item.title}
                        </span>

                        {/* Delete - لا يظهر للمسند إليه فقط */}
                        {!isViewMode && checklistEditable && !isAssigneeOnly && (
                          <button
                            type="button"
                            onClick={() => handleDelete(item.tempId)}
                            className="shrink-0 text-gray-300 hover:text-red-500 transition-colors p-0.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      )}

      {/* Empty State */}
      {items.length === 0 && checklistEditable && (
        <div className="text-center py-4 text-gray-400 border border-dashed border-gray-200 rounded-lg bg-gray-50">
          <p className="text-xs">أضف نقاط للمهمة...</p>
        </div>
      )}

      {/* Add Input - يظهر فقط في وضع التعديل الكامل (وليس للمسند إليه فقط) */}
      {checklistEditable && !isAssigneeOnly && (
        <div className="flex gap-2">
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="أضف نقطة جديدة..."
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            className="flex-1 h-9 text-sm"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!newTitle.trim()}
            className="shrink-0 h-9 w-9 flex items-center justify-center bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}