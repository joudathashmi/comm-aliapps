import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Trash2, Shield, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

const roleLabels = {
  accountant: "محاسب",
  senior_accountant: "رئيس حسابات",
  cfo: "مدير مالي",
  ceo: "مدير عام"
};

export default function ApprovalLevelsTab() {
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [selectedType, setSelectedType] = useState(null);
  const [formData, setFormData] = useState({
    request_type: '',
    level: 1,
    role_required: '',
    amount_threshold: 0,
    description: ''
  });

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: settings = [], isLoading } = useQuery({
    queryKey: ['approval-settings'],
    queryFn: () => base44.entities.ApprovalSettings.list(),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.ApprovalSettings.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approval-settings'] });
      setShowDialog(false);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.ApprovalSettings.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approval-settings'] });
    },
  });

  const resetForm = () => {
    setFormData({
      request_type: selectedType || '',
      level: 1,
      role_required: '',
      amount_threshold: 0,
      description: ''
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await createMutation.mutateAsync(formData);
  };

  const handleDelete = async (id) => {
    if (confirm('هل أنت متأكد من حذف هذا المستوى؟')) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const activeTypes = requestTypes.filter(t => t.is_active !== false);
  
  const groupedSettings = settings.reduce((acc, setting) => {
    if (!acc[setting.request_type]) {
      acc[setting.request_type] = [];
    }
    acc[setting.request_type].push(setting);
    return acc;
  }, {});

  Object.keys(groupedSettings).forEach(type => {
    groupedSettings[type].sort((a, b) => a.level - b.level);
  });

  const getTypeName = (typeKey) => {
    const type = requestTypes.find(t => t.type_key === typeKey);
    return type?.type_name_ar || typeKey;
  };

  return (
    <div className="space-y-6">
      {activeTypes.length === 0 && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            يجب إضافة أنواع الموافقات أولاً من تبويب "أنواع الموافقات"
          </AlertDescription>
        </Alert>
      )}

      {activeTypes.map(type => (
        <Card key={type.id} className="shadow-lg border-none">
          <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-xl">
                <Shield className="w-6 h-6 text-blue-600" />
                {type.type_name_ar}
              </CardTitle>
              <Button
                onClick={() => {
                  setSelectedType(type.type_key);
                  setFormData(prev => ({ ...prev, request_type: type.type_key }));
                  setShowDialog(true);
                }}
                size="sm"
                className="bg-gradient-to-r from-blue-600 to-blue-700"
              >
                <Plus className="w-4 h-4 ml-2" />
                إضافة مستوى
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>المستوى</TableHead>
                  <TableHead>الدور المطلوب</TableHead>
                  <TableHead>الحد الأدنى للمبلغ</TableHead>
                  <TableHead>الوصف</TableHead>
                  <TableHead className="w-24">إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groupedSettings[type.type_key]?.length > 0 ? (
                  groupedSettings[type.type_key].map((setting) => (
                    <TableRow key={setting.id}>
                      <TableCell className="font-medium">
                        المستوى {setting.level}
                      </TableCell>
                      <TableCell>
                        {roleLabels[setting.role_required]}
                      </TableCell>
                      <TableCell>
                        {setting.amount_threshold 
                          ? `${setting.amount_threshold.toLocaleString('ar-SA')} ريال`
                          : 'دائماً'
                        }
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {setting.description || '-'}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(setting.id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-gray-500 py-8">
                      لم يتم إضافة مستويات اعتماد لهذا النوع بعد
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}

      {/* Add Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent dir="rtl" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>إضافة مستوى اعتماد</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="level">رقم المستوى *</Label>
                  <Input
                    id="level"
                    type="number"
                    min="1"
                    value={formData.level}
                    onChange={(e) => setFormData(prev => ({ ...prev, level: parseInt(e.target.value) }))}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="role_required">الدور المطلوب *</Label>
                  <Select
                    value={formData.role_required}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, role_required: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="اختر الدور" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(roleLabels).map(([key, label]) => (
                        <SelectItem key={key} value={key}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 col-span-2">
                  <Label htmlFor="amount_threshold">الحد الأدنى للمبلغ (ريال)</Label>
                  <Input
                    id="amount_threshold"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.amount_threshold}
                    onChange={(e) => setFormData(prev => ({ ...prev, amount_threshold: parseFloat(e.target.value) || 0 }))}
                    placeholder="0 = دائماً"
                  />
                  <p className="text-xs text-gray-500">
                    اترك 0 إذا كنت تريد تطبيق هذا المستوى على جميع المبالغ
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">الوصف</Label>
                <Input
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="وصف اختياري للمستوى"
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowDialog(false);
                  resetForm();
                }}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                disabled={!formData.role_required || createMutation.isPending}
                className="bg-gradient-to-r from-blue-600 to-blue-700"
              >
                {createMutation.isPending ? 'جاري الحفظ...' : 'حفظ'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}