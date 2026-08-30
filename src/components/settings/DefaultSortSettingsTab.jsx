import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Check, GripVertical, ChevronDown, AlertCircle } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

export default function DefaultSortSettingsTab() {
  const queryClient = useQueryClient();
  const [sortOpen, setSortOpen] = useState(false);
  const [sortType, setSortType] = useState("created_date");
  const [sortDirection, setSortDirection] = useState("desc");
  const [priorityOrder, setPriorityOrder] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");

  // جلب الأولويات
  const { data: taskPriorities = [] } = useQuery({
    queryKey: ["task-priorities-sort-settings"],
    queryFn: () => base44.entities.TaskPriority.filter({ is_active: true }),
  });

  // جلب الإعدادات الحالية
  const { data: defaultSettings = [] } = useQuery({
    queryKey: ["default-sort-config"],
    queryFn: () => base44.entities.DefaultCardSettings.list(),
  });

  // تهيئة القيم من البيانات المحفوظة
  useEffect(() => {
    if (defaultSettings[0]?.default_sort) {
      const saved = defaultSettings[0].default_sort;
      setSortType(saved.type || "created_date");
      setSortDirection(saved.direction || "desc");
      if (saved.priorityOrder?.length > 0) {
        setPriorityOrder(saved.priorityOrder);
      }
    }
  }, [defaultSettings]);

  // تهيئة ترتيب الأولويات من البيانات
  useEffect(() => {
    if (taskPriorities.length > 0 && priorityOrder.length === 0) {
      const sorted = [...taskPriorities].sort((a, b) => (a.order || 0) - (b.order || 0));
      setPriorityOrder(sorted.map(p => p.id));
    }
  }, [taskPriorities]);

  const handlePriorityDragEnd = (result) => {
    if (!result.destination) return;
    const items = Array.from(priorityOrder);
    const [moved] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, moved);
    setPriorityOrder(items);
  };

  const handleSave = async () => {
    const recordId = defaultSettings[0]?.id;
    setIsSaving(true);
    setMessage("");
    
    try {
      const sortData = {
        type: sortType,
        direction: sortType === "manual" ? undefined : sortDirection,
        priorityOrder: sortType === "priority" ? priorityOrder : undefined,
      };

      if (recordId) {
        await base44.entities.DefaultCardSettings.update(recordId, { default_sort: sortData });
      } else {
        await base44.entities.DefaultCardSettings.create({
          card_settings: {},
          subtask_card_settings: {},
          default_sort: sortData,
          is_active: true,
        });
      }

      queryClient.invalidateQueries({ queryKey: ["default-sort-config"] });
      setMessage("✓ تم الحفظ بنجاح");
      setTimeout(() => setMessage(""), 2500);
    } catch (error) {
      setMessage(`✗ ${error.message || 'فشل الحفظ'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const getPriorityName = (id) => taskPriorities.find(p => p.id === id)?.name || id;
  const getPriorityColor = (id) => taskPriorities.find(p => p.id === id)?.color || "#6b7280";

  return (
    <div className="space-y-4" dir="rtl">
      <div className="border border-gray-200 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setSortOpen(!sortOpen)}
          className="w-full flex items-center justify-between px-5 py-4 bg-white hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-1 h-6 bg-amber-500 rounded-full" />
            <div className="text-right">
              <h3 className="text-base font-bold text-gray-900">الإعدادات الافتراضية لترتيب المهام</h3>
              <p className="text-sm text-gray-500">يُطبق على جميع المستخدمين الجدد</p>
            </div>
          </div>
          <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${sortOpen ? "rotate-180" : ""}`} />
        </button>

        {sortOpen && (
          <div className="border-t border-gray-100 p-5 space-y-4 bg-gray-50">
            {message && (
              <div className={`p-3 rounded-lg flex gap-2 ${message.includes("✗") ? "bg-red-50 text-red-800" : "bg-green-50 text-green-800"}`}>
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="text-sm">{message}</span>
              </div>
            )}

            {/* اختيار نوع الترتيب */}
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <label className="text-sm font-semibold text-gray-800 block mb-3">نوع الترتيب</label>
              <Select value={sortType} onValueChange={setSortType}>
                <SelectTrigger className="w-full text-right">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end" dir="rtl">
                  <SelectItem value="created_date">حسب تاريخ الإنشاء</SelectItem>
                  <SelectItem value="due_date">حسب تاريخ الاستحقاق</SelectItem>
                  <SelectItem value="priority">حسب الأولوية</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* اختيار الاتجاه */}
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <label className="text-sm font-semibold text-gray-800 block mb-3">الاتجاه</label>
              <Select value={sortDirection} onValueChange={setSortDirection}>
                <SelectTrigger className="w-full text-right">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end" dir="rtl">
                  <SelectItem value="desc">تنازلي (الأحدث أولاً)</SelectItem>
                  <SelectItem value="asc">تصاعدي (الأقدم أولاً)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* ترتيب الأولويات */}
            {sortType === "priority" && taskPriorities.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <p className="text-sm font-semibold text-gray-800 mb-3">ترتيب الأولويات</p>
                <DragDropContext onDragEnd={handlePriorityDragEnd}>
                  <Droppable droppableId="sort-priority-list">
                    {(provided) => (
                      <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
                        {priorityOrder.map((id, index) => (
                          <Draggable key={id} draggableId={id} index={index}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={`flex items-center gap-3 p-3 bg-gray-50 border rounded-lg cursor-grab ${
                                  snapshot.isDragging ? "shadow-lg bg-white" : ""
                                }`}
                              >
                                <GripVertical className="w-4 h-4 text-gray-400 shrink-0" />
                                <div
                                  className="w-3 h-3 rounded-full shrink-0"
                                  style={{ backgroundColor: getPriorityColor(id) }}
                                />
                                <span className="text-sm font-medium flex-1">{getPriorityName(id)}</span>
                                <span className="text-xs text-gray-400">#{index + 1}</span>
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </DragDropContext>
              </div>
            )}

            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="w-full bg-amber-500 hover:bg-amber-600 text-white"
            >
              {isSaving ? "جاري الحفظ..." : "حفظ الإعدادات"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}