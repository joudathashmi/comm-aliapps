import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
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
import { ArrowRight, Plus, Trash2, Edit } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

const typeLabels = {
  supplier_payment: "دفع لمورد",
  cash_advance: "صرف نقدي",
  employee_advance: "سلفة موظف",
  settlement: "تسوية",
  bank_transfer: "تحويل بنكي",
  invoice_approval: "اعتماد فاتورة",
  credit_limit: "حد ائتماني",
  customer_discount: "خصم عميل"
};

const roleLabels = {
  accountant: "محاسب",
  senior_accountant: "رئيس حسابات",
  cfo: "مدير مالي",
  ceo: "مدير عام"
};

export default function ApprovalSettings() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [editingSetting, setEditingSetting] = useState(null);
  const [formData, setFormData] = useState({
    request_type: '',
    level: 1,
    role_required: '',
    amount_threshold: 0,
    description: ''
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
      request_type: '',
      level: 1,
      role_required: '',
      amount_threshold: 0,
      description: ''
    });
    setEditingSetting(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await createMutation.mutateAsync(formData);
  };

  const handleDelete = async (id) => {
    if (confirm('هل أنت متأكد من حذف هذا الإعداد؟')) {
      await deleteMutation.mutateAsync(id);
    }
  };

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

  return (
    <div className="p-6 md:p-8 min-h-screen" dir="rtl">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate(createPageUrl("Settings"))}
            className="hover:bg-gray-100"
          >
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
              مستويات الموافقات
            </h1>
            <p className="text-gray-600">
              إدارة مستويات الاعتماد وحدود المبالغ
            </p>
          </div>
          <Button
            onClick={() => setShowDialog(true)}
            className="bg-gradient-to-r from-blue-600 to-blue-700"
          >
            <Plus className="w-5 h-5 ml-2" />
            إضافة مستوى
          </Button>
        </div>

        {/* Settings by Type */}
        <div className="space-y-6">
          {Object.keys(typeLabels).map(type => (
            <Card key={type} className="shadow-lg border-none">
              <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
                <CardTitle className="text-xl">
                  {typeLabels[type]}
                </CardTitle>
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
                    {groupedSettings[type]?.length > 0 ? (
                      groupedSettings[type].map((setting) => (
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
        </div>

        {/* Add/Edit Dialog */}
        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogContent dir="rtl" className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingSetting ? 'تعديل مستوى الاعتماد' : 'إضافة مستوى اعتماد جديد'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="request_type">نوع الطلب *</Label>
                    <Select
                      value={formData.request_type}
                      onValueChange={(value) => setFormData(prev => ({ ...prev, request_type: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر النوع" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(typeLabels).map(([key, label]) => (
                          <SelectItem key={key} value={key}>{label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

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

                  <div className="space-y-2">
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
                  disabled={!formData.request_type || !formData.role_required || createMutation.isPending}
                  className="bg-gradient-to-r from-blue-600 to-blue-700"
                >
                  {createMutation.isPending ? 'جاري الحفظ...' : 'حفظ'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}