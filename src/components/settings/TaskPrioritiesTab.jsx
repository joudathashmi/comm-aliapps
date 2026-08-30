import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Edit, Trash2, Plus, Flag, GripVertical } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

export default function TaskPrioritiesTab() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showDialog, setShowDialog] = useState(false);
  const [editingPriority, setEditingPriority] = useState(null);

  const { data: priorities = [], isLoading } = useQuery({
    queryKey: ['task-priorities'],
    queryFn: async () => {
      const data = await base44.entities.TaskPriority.list();
      return data.sort((a, b) => a.order - b.order);
    },
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.TaskPriority.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-priorities'] });
      toast({ title: "✅ تم الإضافة", description: "تم إضافة الأولوية بنجاح" });
      setShowDialog(false);
      setEditingPriority(null);
    },
    onError: (error) => {
      toast({ 
        title: "❌ خطأ", 
        description: "فشلت الإضافة: " + error.message, 
        variant: "destructive" 
      });
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.TaskPriority.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-priorities'] });
      toast({ title: "✅ تم التحديث", description: "تم تحديث الأولوية بنجاح" });
      setShowDialog(false);
      setEditingPriority(null);
    },
    onError: (error) => {
      toast({ 
        title: "❌ خطأ", 
        description: "فشل التحديث: " + error.message, 
        variant: "destructive" 
      });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.TaskPriority.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-priorities'] });
      toast({ title: "✅ تم الحذف", description: "تم حذف الأولوية بنجاح" });
    },
    onError: (error) => {
      toast({ 
        title: "❌ خطأ", 
        description: "فشل الحذف: " + error.message, 
        variant: "destructive" 
      });
    }
  });

  const reorderMutation = useMutation({
    mutationFn: async (reorderedPriorities) => {
      const updates = reorderedPriorities.map((priority, index) => 
        base44.entities.TaskPriority.update(priority.id, { order: index + 1 })
      );
      await Promise.all(updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-priorities'] });
      toast({ title: "✅ تم إعادة الترتيب", description: "تم إعادة ترتيب الأولويات بنجاح" });
    },
    onError: (error) => {
      toast({ 
        title: "❌ خطأ", 
        description: "فشل إعادة الترتيب: " + error.message, 
        variant: "destructive" 
      });
    }
  });

  const handleAdd = () => {
    setEditingPriority({
      name: '',
      color: '#3b82f6',
      order: priorities.length + 1,
      is_default: false,
      is_active: true,
      sms_show: false,
      sms_default_enabled: false
    });
    setShowDialog(true);
  };

  const handleEdit = (priority) => {
    setEditingPriority({ ...priority });
    setShowDialog(true);
  };

  const handleDelete = (priority) => {
    if (confirm(`هل أنت متأكد من حذف أولوية "${priority.name}"؟`)) {
      deleteMutation.mutate(priority.id);
    }
  };

  const handleSave = () => {
    if (!editingPriority.name.trim()) {
      toast({ 
        title: "❌ خطأ", 
        description: "اسم الأولوية مطلوب", 
        variant: "destructive" 
      });
      return;
    }

    if (editingPriority.id) {
      updateMutation.mutate({
        id: editingPriority.id,
        data: {
          name: editingPriority.name,
          color: editingPriority.color,
          order: editingPriority.order,
          is_default: editingPriority.is_default,
          is_active: editingPriority.is_active,
          sms_show: editingPriority.sms_show || false,
          sms_default_enabled: editingPriority.sms_show ? (editingPriority.sms_default_enabled || false) : false
        }
      });
    } else {
      createMutation.mutate({
        name: editingPriority.name,
        color: editingPriority.color,
        order: editingPriority.order,
        is_default: editingPriority.is_default,
        is_active: editingPriority.is_active,
        sms_show: editingPriority.sms_show || false,
        sms_default_enabled: editingPriority.sms_show ? (editingPriority.sms_default_enabled || false) : false
      });
    }
  };

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    
    const items = Array.from(priorities);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    
    reorderMutation.mutate(items);
  };

  return (
    <div className="space-y-6" dir="rtl">
      <Card className="shadow-lg border-none">
        <CardHeader className="border-b bg-gradient-to-r from-orange-50 to-white">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Flag className="w-5 h-5 text-orange-600" />
                أولويات المهام
              </CardTitle>
              <CardDescription>
                إدارة أولويات المهام وترتيبها
              </CardDescription>
            </div>
            <Button
              onClick={handleAdd}
              className="btn-primary hover:opacity-90"
            >
              <Plus className="w-4 h-4 ml-2" />
              إضافة أولوية
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <DragDropContext onDragEnd={handleDragEnd}>
              <Droppable droppableId="priorities-list">
                {(provided) => (
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-50">
                        <TableHead className="text-center font-semibold w-16 border-l"></TableHead>
                        <TableHead className="text-center font-semibold border-l">الاسم</TableHead>
                        <TableHead className="text-center font-semibold border-l">اللون</TableHead>
                        <TableHead className="text-center font-semibold border-l">الترتيب</TableHead>
                        <TableHead className="text-center font-semibold border-l">افتراضية</TableHead>
                        <TableHead className="text-center font-semibold border-l">إظهار SMS</TableHead>
                        <TableHead className="text-center font-semibold border-l">SMS افتراضي</TableHead>
                        <TableHead className="text-center font-semibold border-l">الحالة</TableHead>
                        <TableHead className="text-center font-semibold w-32">إجراءات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody ref={provided.innerRef} {...provided.droppableProps}>
                      {isLoading ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8">
                            جاري التحميل...
                          </TableCell>
                        </TableRow>
                      ) : priorities.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                            لا توجد أولويات. قم بإضافة أولوية جديدة للبدء.
                          </TableCell>
                        </TableRow>
                      ) : (
                        priorities.map((priority, index) => (
                          <Draggable key={priority.id} draggableId={priority.id} index={index}>
                            {(provided, snapshot) => (
                              <TableRow
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                className={snapshot.isDragging ? 'bg-gray-50' : ''}
                              >
                                <TableCell className="text-center border-l" {...provided.dragHandleProps}>
                                  <GripVertical className="w-5 h-5 text-gray-400 mx-auto cursor-grab" />
                                </TableCell>
                                <TableCell className="text-center border-l">
                                  <span className="font-semibold text-gray-900">{priority.name}</span>
                                </TableCell>
                                <TableCell className="text-center border-l">
                                  <div className="flex items-center justify-center gap-2">
                                    <div 
                                      className="w-8 h-8 rounded border-2 border-gray-300"
                                      style={{ backgroundColor: priority.color }}
                                    />
                                    <span className="text-sm text-gray-600">{priority.color}</span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-center border-l">
                                  <Badge variant="outline">{priority.order}</Badge>
                                </TableCell>
                                <TableCell className="text-center border-l">
                                  {priority.is_default ? (
                                    <Badge className="bg-blue-100 text-blue-800">نعم</Badge>
                                  ) : (
                                    <Badge variant="outline">لا</Badge>
                                  )}
                                </TableCell>
                                <TableCell className="text-center border-l">
                                  {priority.sms_show ? (
                                    <Badge className="bg-orange-100 text-orange-800">نعم</Badge>
                                  ) : (
                                    <Badge variant="outline">لا</Badge>
                                  )}
                                </TableCell>
                                <TableCell className="text-center border-l">
                                  {priority.sms_show && priority.sms_default_enabled ? (
                                    <Badge className="bg-orange-100 text-orange-800">نعم</Badge>
                                  ) : (
                                    <Badge variant="outline">لا</Badge>
                                  )}
                                </TableCell>
                                <TableCell className="text-center border-l">
                                  <Badge className={priority.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                                    {priority.is_active ? 'نشط' : 'معطل'}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-center">
                                  <div className="flex items-center justify-center gap-1">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleEdit(priority)}
                                      className="hover:bg-blue-50"
                                      title="تعديل"
                                    >
                                      <Edit className="w-4 h-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleDelete(priority)}
                                      className="hover:bg-red-50 text-red-600"
                                      title="حذف"
                                    >
                                      <Trash2 className="w-4 h-4" />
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
                  </Table>
                )}
              </Droppable>
            </DragDropContext>
          </div>
        </CardContent>
      </Card>

      {/* Dialog للإضافة/التعديل */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-md" dir="rtl" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>
              {editingPriority?.id ? 'تعديل الأولوية' : 'إضافة أولوية جديدة'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">اسم الأولوية *</Label>
              <Input
                id="name"
                value={editingPriority?.name || ''}
                onChange={(e) => setEditingPriority({ ...editingPriority, name: e.target.value })}
                placeholder="مثال: عاجل جداً"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="color">اللون</Label>
              <div className="flex gap-2">
                <Input
                  id="color"
                  type="color"
                  value={editingPriority?.color || '#3b82f6'}
                  onChange={(e) => setEditingPriority({ ...editingPriority, color: e.target.value })}
                  className="w-20 h-10"
                />
                <Input
                  type="text"
                  value={editingPriority?.color || '#3b82f6'}
                  onChange={(e) => setEditingPriority({ ...editingPriority, color: e.target.value })}
                  placeholder="#3b82f6"
                  className="flex-1"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="order">الترتيب</Label>
              <Input
                id="order"
                type="number"
                value={editingPriority?.order || 1}
                onChange={(e) => setEditingPriority({ ...editingPriority, order: parseInt(e.target.value) })}
                min={1}
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is_default"
                checked={editingPriority?.is_default || false}
                onChange={(e) => setEditingPriority({ ...editingPriority, is_default: e.target.checked })}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <Label htmlFor="is_default" className="cursor-pointer">
                أولوية افتراضية (يتم اختيارها تلقائياً عند إنشاء مهمة جديدة)
              </Label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is_active"
                checked={editingPriority?.is_active !== false}
                onChange={(e) => setEditingPriority({ ...editingPriority, is_active: e.target.checked })}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <Label htmlFor="is_active" className="cursor-pointer">
                نشط
              </Label>
            </div>

            {/* خيارات SMS */}
            <div className="border rounded-lg p-4 space-y-3 bg-orange-50">
              <h4 className="font-semibold text-sm text-orange-800 flex items-center gap-2">
                📱 إعدادات SMS
              </h4>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="sms_show"
                  checked={editingPriority?.sms_show || false}
                  onChange={(e) => setEditingPriority({ 
                    ...editingPriority, 
                    sms_show: e.target.checked,
                    sms_default_enabled: e.target.checked ? editingPriority.sms_default_enabled : false
                  })}
                  className="w-4 h-4 text-orange-600 rounded"
                />
                <Label htmlFor="sms_show" className="cursor-pointer text-sm">
                  إظهار خيار إرسال SMS عند اختيار هذه الأولوية
                </Label>
              </div>

              {editingPriority?.sms_show && (
                <div className="flex items-center gap-2 mr-6">
                  <input
                    type="checkbox"
                    id="sms_default_enabled"
                    checked={editingPriority?.sms_default_enabled || false}
                    onChange={(e) => setEditingPriority({ ...editingPriority, sms_default_enabled: e.target.checked })}
                    className="w-4 h-4 text-orange-600 rounded"
                  />
                  <Label htmlFor="sms_default_enabled" className="cursor-pointer text-sm">
                    مفعّل افتراضياً (يكون السويتش شغّالاً تلقائياً)
                  </Label>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              إلغاء
            </Button>
            <Button
              onClick={handleSave}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="btn-primary hover:opacity-90"
            >
              {(createMutation.isPending || updateMutation.isPending) ? 'جاري الحفظ...' : 'حفظ'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}