import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import {
  Plus,
  Edit,
  Trash2,
  Save,
  X,
  GripVertical,
  CheckCircle2,
  Circle,
  Focus,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

export default function TaskStatusesTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [editingStatus, setEditingStatus] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    subtitle: "",
    color: "#3B82F6",
    order: 1,
    is_initial: false,
    is_final: false,
    can_assignee_move_to: true,
    requires_assigner_review: false,
    rejection_target_status_id: "",
    approval_target_status_id: "",
    is_active: true,
    is_focus_mode_eligible: false,
    max_tasks_in_focus_mode: 3,
  });

  const { data: statuses = [], isLoading } = useQuery({
    queryKey: ["task-statuses"],
    queryFn: () => base44.entities.TaskStatus.list("order"),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.TaskStatus.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task-statuses"] });
      toast({ title: "✓ تم إنشاء الحالة بنجاح" });
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.TaskStatus.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task-statuses"] });
      toast({ title: "✓ تم تحديث الحالة بنجاح" });
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.TaskStatus.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task-statuses"] });
      toast({ title: "✓ تم حذف الحالة بنجاح" });
      setDeleteId(null);
    },
  });

  const handleDragEnd = async (result) => {
    if (!result.destination) return;
    
    const sourceIndex = result.source.index;
    const destIndex = result.destination.index;
    
    if (sourceIndex === destIndex) return;
    
    const reorderedStatuses = Array.from(statuses);
    const [movedItem] = reorderedStatuses.splice(sourceIndex, 1);
    reorderedStatuses.splice(destIndex, 0, movedItem);
    
    // Update order for all affected statuses
    const updates = reorderedStatuses.map((status, index) => ({
      id: status.id,
      order: index + 1
    }));
    
    try {
      await Promise.all(
        updates.map(({ id, order }) => 
          base44.entities.TaskStatus.update(id, { order })
        )
      );
      queryClient.invalidateQueries({ queryKey: ["task-statuses"] });
      toast({ title: "✓ تم تحديث الترتيب بنجاح" });
    } catch (error) {
      toast({ title: "❌ حدث خطأ أثناء تحديث الترتيب", variant: "destructive" });
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      subtitle: "",
      color: "#3B82F6",
      order: statuses.length + 1,
      is_initial: false,
      is_final: false,
      can_assignee_move_to: true,
      requires_assigner_review: false,
      rejection_target_status_id: "",
      approval_target_status_id: "",
      is_active: true,
      is_focus_mode_eligible: false,
      max_tasks_in_focus_mode: 3,
    });
    setEditingStatus(null);
    setShowForm(false);
  };

  const handleEdit = (status) => {
    setEditingStatus(status);
    setFormData({
      name: status.name,
      subtitle: status.subtitle || "",
      color: status.color || "#3B82F6",
      order: status.order,
      is_initial: status.is_initial || false,
      is_final: status.is_final || false,
      can_assignee_move_to: status.can_assignee_move_to !== false,
      requires_assigner_review: status.requires_assigner_review || false,
      rejection_target_status_id: status.rejection_target_status_id || "",
      approval_target_status_id: status.approval_target_status_id || "",
      is_active: status.is_active !== false,
      is_focus_mode_eligible: status.is_focus_mode_eligible || false,
      max_tasks_in_focus_mode: status.max_tasks_in_focus_mode || 3,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) {
      toast({ title: "❌ يرجى إدخال اسم الحالة", variant: "destructive" });
      return;
    }

    // التحقق من عدم وجود أكثر من حالة ابتدائية واحدة
    if (formData.is_initial) {
      const existingInitialStatus = statuses.find(
        (s) => s.is_initial && s.id !== editingStatus?.id
      );
      
      if (existingInitialStatus) {
        toast({ 
          title: "❌ لا يمكن وجود أكثر من حالة ابتدائية واحدة", 
          description: `الحالة "${existingInitialStatus.name}" هي الحالة الابتدائية الحالية`,
          variant: "destructive" 
        });
        return;
      }
    }

    if (editingStatus) {
      updateMutation.mutate({ id: editingStatus.id, data: formData });
    } else {
      createMutation.mutate({ ...formData, order: statuses.length + 1 });
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">حالات المهام</h2>
          <p className="text-gray-500 text-sm">إدارة حالات سير عمل المهام</p>
        </div>
        <Button
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className="bg-teal-600 hover:bg-teal-700"
        >
          <Plus className="w-4 h-4 ml-2" />
          إضافة حالة
        </Button>
      </div>

      {/* Form */}
      {showForm && (
        <Card className="shadow-lg border-teal-200">
          <CardHeader className="border-b bg-teal-50">
            <CardTitle className="text-lg">
              {editingStatus ? "تعديل الحالة" : "إضافة حالة جديدة"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <Label>اسم الحالة *</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="مثال: قيد التنفيذ"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>العنوان الفرعي</Label>
                  <Input
                    value={formData.subtitle}
                    onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                    placeholder="وصف مختصر يظهر تحت الاسم"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>اللون</Label>
                  <div className="flex gap-2 mt-1">
                    <Input
                      type="color"
                      value={formData.color}
                      onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                      className="w-16 h-10 p-1 cursor-pointer"
                    />
                    <Input
                      value={formData.color}
                      onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                </div>
                <div>
                  <Label>الترتيب</Label>
                  <Input
                    type="number"
                    value={formData.order}
                    onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 1 })}
                    min="1"
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t">
                <div className="flex items-center gap-3">
                  <Switch
                    checked={formData.is_initial}
                    onCheckedChange={(checked) => setFormData({ ...formData, is_initial: checked })}
                  />
                  <Label className="text-sm">حالة ابتدائية</Label>
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={formData.is_final}
                    onCheckedChange={(checked) => setFormData({ ...formData, is_final: checked })}
                  />
                  <Label className="text-sm">حالة نهائية</Label>
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={formData.can_assignee_move_to}
                    onCheckedChange={(checked) => setFormData({ ...formData, can_assignee_move_to: checked })}
                  />
                  <Label className="text-sm">يمكن للموظف التحريك إليها</Label>
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={formData.requires_assigner_review}
                    onCheckedChange={(checked) => setFormData({ ...formData, requires_assigner_review: checked, rejection_target_status_id: checked ? formData.rejection_target_status_id : "" })}
                  />
                  <Label className="text-sm">تتطلب مراجعة المنشئ</Label>
                </div>
              </div>

              {/* حالات المراجعة - تظهر فقط إذا كانت تتطلب مراجعة */}
              {formData.requires_assigner_review && (
                <div className="space-y-3">
                  {/* حالة القبول */}
                  <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                    <Label className="text-sm font-medium text-green-800 mb-2 block">
                      ✅ الحالة التي تنتقل إليها المهمة عند قبول المراجعة
                    </Label>
                    <p className="text-xs text-green-600 mb-2">عند قبول المنشئ للمهمة، ستنتقل تلقائياً إلى هذه الحالة</p>
                    <Select
                      value={formData.approval_target_status_id || "none"}
                      onValueChange={(val) => setFormData({ ...formData, approval_target_status_id: val === "none" ? "" : val })}
                    >
                      <SelectTrigger className="w-full bg-white">
                        <SelectValue placeholder="اختر الحالة..." />
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="none">-- لا يوجد (تبقى في نفس الحالة) --</SelectItem>
                        {statuses.filter(s => s.id !== editingStatus?.id && s.is_active).map(s => (
                          <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* حالة الرفض */}
                  <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                    <Label className="text-sm font-medium text-amber-800 mb-2 block">
                      ⚠ الحالة التي ترجع إليها المهمة عند رفض المراجعة
                    </Label>
                    <p className="text-xs text-amber-600 mb-2">عند رفض المنشئ للمهمة، ستنتقل إلى الحالة المحددة هنا ويُعاد الإسناد للمنفذ الأصلي</p>
                    <Select
                      value={formData.rejection_target_status_id || "none"}
                      onValueChange={(val) => setFormData({ ...formData, rejection_target_status_id: val === "none" ? "" : val })}
                    >
                      <SelectTrigger className="w-full bg-white">
                        <SelectValue placeholder="اختر الحالة..." />
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="none">-- لا يوجد (يختار المنشئ عند الرفض) --</SelectItem>
                        {statuses.filter(s => s.id !== editingStatus?.id && s.is_active).map(s => (
                          <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 pt-4 border-t">
                <Switch
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <Label>الحالة نشطة</Label>
              </div>

              {/* Focus Mode Settings */}
              <div className="pt-4 border-t space-y-4">
                <h4 className="font-medium text-gray-700">إعدادات وضع التركيز</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={formData.is_focus_mode_eligible}
                      onCheckedChange={(checked) => setFormData({ ...formData, is_focus_mode_eligible: checked })}
                    />
                    <Label className="text-sm">مؤهلة لوضع التركيز</Label>
                  </div>
                  {formData.is_focus_mode_eligible && (
                    <div>
                      <Label className="text-sm">الحد الأقصى للمهام في وضع التركيز</Label>
                      <Input
                        type="number"
                        value={formData.max_tasks_in_focus_mode}
                        onChange={(e) => setFormData({ ...formData, max_tasks_in_focus_mode: parseInt(e.target.value) || 1 })}
                        min="1"
                        max="20"
                        className="mt-1 w-32"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <Button type="button" variant="outline" onClick={resetForm}>
                  <X className="w-4 h-4 ml-2" />
                  إلغاء
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="bg-teal-600 hover:bg-teal-700"
                >
                  <Save className="w-4 h-4 ml-2" />
                  {editingStatus ? "تحديث" : "حفظ"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Table */}
      <Card className="shadow-lg border-none">
        <div className="overflow-x-auto">
          <DragDropContext onDragEnd={handleDragEnd}>
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="text-center border-l w-16">الترتيب</TableHead>
                  <TableHead className="text-center border-l">اسم الحالة</TableHead>
                  <TableHead className="text-center border-l">العنوان الفرعي</TableHead>
                  <TableHead className="text-center border-l">اللون</TableHead>
                  <TableHead className="text-center border-l">النوع</TableHead>
                  <TableHead className="text-center border-l">صلاحيات الموظف</TableHead>
                  <TableHead className="text-center border-l">وضع التركيز</TableHead>
                  <TableHead className="text-center border-l">الحالة</TableHead>
                  <TableHead className="text-center sticky left-0 bg-gray-50 w-32">الإجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <Droppable droppableId="statuses-list">
                {(provided) => (
                  <TableBody ref={provided.innerRef} {...provided.droppableProps}>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8">
                          جاري التحميل...
                        </TableCell>
                      </TableRow>
                    ) : statuses.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-gray-500">
                          لا توجد حالات
                        </TableCell>
                      </TableRow>
                    ) : (
                      statuses.map((status, index) => (
                        <Draggable key={status.id} draggableId={status.id} index={index}>
                          {(provided, snapshot) => (
                            <TableRow 
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className={`hover:bg-gray-50 ${snapshot.isDragging ? "bg-teal-50 shadow-lg" : ""}`}
                            >
                              <TableCell className="text-center border-l">
                                <div 
                                  {...provided.dragHandleProps}
                                  className="flex items-center justify-center gap-2 cursor-grab active:cursor-grabbing"
                                >
                                  <GripVertical className="w-4 h-4 text-gray-400 hover:text-teal-600" />
                                  {status.order}
                                </div>
                              </TableCell>
                              <TableCell className="text-center border-l font-medium">
                                <div className="flex flex-col items-center gap-0.5">
                                  <span>{status.name}</span>
                                  {status.subtitle && (
                                    <span className="text-xs text-gray-400">{status.subtitle}</span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-center border-l text-sm text-gray-500">
                                {status.subtitle || "-"}
                              </TableCell>
                              <TableCell className="text-center border-l">
                                <div className="flex items-center justify-center gap-2">
                                  <div
                                    className="w-6 h-6 rounded-full border"
                                    style={{ backgroundColor: status.color }}
                                  />
                                  <span className="text-xs text-gray-500 font-mono">
                                    {status.color}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-center border-l">
                                <div className="flex items-center justify-center gap-1">
                                  {status.is_initial && (
                                    <Badge className="bg-blue-100 text-blue-700">ابتدائية</Badge>
                                  )}
                                  {status.is_final && (
                                    <Badge className="bg-purple-100 text-purple-700">نهائية</Badge>
                                  )}
                                  {!status.is_initial && !status.is_final && (
                                    <Badge variant="outline">وسيطة</Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-center border-l">
                                <div className="flex flex-col items-center gap-1 text-xs">
                                  {status.can_assignee_move_to !== false ? (
                                    <span className="text-green-600">✓ يمكن التحريك</span>
                                  ) : (
                                    <span className="text-red-600">✗ لا يمكن التحريك</span>
                                  )}
                                  {status.requires_assigner_review && (
                                    <div className="flex flex-col items-center gap-0.5">
                                      <span className="text-amber-600">⚠ تتطلب مراجعة</span>
                                      {status.approval_target_status_id && (
                                        <span className="text-green-600 text-xs">
                                          قبول → {statuses.find(s => s.id === status.approval_target_status_id)?.name || "؟"}
                                        </span>
                                      )}
                                      {status.rejection_target_status_id && (
                                        <span className="text-gray-500 text-xs">
                                          رفض → {statuses.find(s => s.id === status.rejection_target_status_id)?.name || "؟"}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-center border-l">
                                {status.is_focus_mode_eligible ? (
                                  <div className="flex flex-col items-center gap-1">
                                    <Badge className="bg-indigo-100 text-indigo-700">
                                      <Focus className="w-3 h-3 ml-1" />
                                      مؤهلة
                                    </Badge>
                                    <span className="text-xs text-gray-500">
                                      حد أقصى: {status.max_tasks_in_focus_mode || 3}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-gray-400 text-xs">-</span>
                                )}
                              </TableCell>
                              <TableCell className="text-center border-l">
                                {status.is_active !== false ? (
                                  <Badge className="bg-green-100 text-green-700">نشطة</Badge>
                                ) : (
                                  <Badge className="bg-gray-100 text-gray-700">غير نشطة</Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-center sticky left-0 bg-white">
                                <div className="flex items-center justify-center gap-2">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleEdit(status)}
                                    className="h-8 w-8"
                                  >
                                    <Edit className="w-4 h-4 text-blue-600" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setDeleteId(status.id)}
                                    className="h-8 w-8"
                                  >
                                    <Trash2 className="w-4 h-4 text-red-600" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </Draggable>
                      ))
                    )}
                    {provided.placeholder}
                  </TableBody>
                )}
              </Droppable>
            </Table>
          </DragDropContext>
        </div>
      </Card>

      {/* Delete Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>هل أنت متأكد من حذف هذه الحالة؟</AlertDialogTitle>
            <AlertDialogDescription>
              سيؤثر هذا على المهام المرتبطة بهذه الحالة. هذا الإجراء لا يمكن التراجع عنه.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteMutation.mutate(deleteId)}
              className="bg-red-600 hover:bg-red-700"
            >
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}