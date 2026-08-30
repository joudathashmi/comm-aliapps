import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { 
  MessageSquare, 
  Plus, 
  Edit, 
  Trash2, 
  CheckCircle, 
  XCircle,
  AlertCircle,
  Send,
  Loader2,
  Eye,
  Building2
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function SMSSettings() {
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [showTestDialog, setShowTestDialog] = useState(false);
  const [editingProvider, setEditingProvider] = useState(null);
  const [testingProvider, setTestingProvider] = useState(null);
  const [testResult, setTestResult] = useState(null);
  const [balances, setBalances] = useState({});
  const [loadingBalances, setLoadingBalances] = useState({});
  const [formData, setFormData] = useState({
    company_id: '',
    connection_name: '',
    provider_type: 'oursms',
    username: '',
    api_token: '',
    sender_name: '',
    sender_type: 'service',
    is_active: true,
    test_mode: false
  });
  const [testData, setTestData] = useState({
    phone_number: '',
    message: 'هذه رسالة تجريبية من نظام الموافقات المالية للتأكد من عمل الاتصال بنجاح.'
  });

  const { data: providers = [], isLoading } = useQuery({
    queryKey: ['sms-providers'],
    queryFn: () => base44.entities.SMSProvider.list('-created_date'),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list(),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.SMSProvider.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-providers'] });
      setShowDialog(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.SMSProvider.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-providers'] });
      setShowDialog(false);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.SMSProvider.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-providers'] });
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: async ({ provider, phoneNumber, message }) => {
      const response = await fetch('https://api.oursms.com/api-a/msgs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          username: provider.username,
          token: provider.api_token,
          src: provider.sender_name,
          dests: phoneNumber,
          body: message,
          priority: '0',
          delay: '0',
          validity: '0',
          maxParts: '0',
          dlr: '0',
          prevDups: '0'
        }).toString()
      });

      if (!response.ok) {
        throw new Error('فشل الاتصال بخدمة OurSMS');
      }

      return await response.json();
    },
    onSuccess: (data) => {
      setTestResult({
        success: true,
        message: 'تم إرسال الرسالة التجريبية بنجاح! ✓',
        details: data
      });
    },
    onError: (error) => {
      setTestResult({
        success: false,
        message: 'فشل إرسال الرسالة التجريبية',
        details: error.message
      });
    },
  });

  const fetchBalance = async (provider) => {
    setLoadingBalances(prev => ({ ...prev, [provider.id]: true }));
    
    try {
      const response = await fetch(
        `https://api.oursms.com/api-a/billing/credits?username=${provider.username}&token=${provider.api_token}`
      );

      if (!response.ok) {
        throw new Error('فشل جلب الرصيد');
      }

      const data = await response.json();
      const balance = data.credits || data.balance || 0;
      
      setBalances(prev => ({ ...prev, [provider.id]: balance }));
      
      await updateMutation.mutateAsync({
        id: provider.id,
        data: { ...provider, balance: balance }
      });
    } catch (error) {
      console.error('Error fetching balance:', error);
      setBalances(prev => ({ ...prev, [provider.id]: 'خطأ' }));
    } finally {
      setLoadingBalances(prev => ({ ...prev, [provider.id]: false }));
    }
  };

  const resetForm = () => {
    setFormData({
      company_id: '',
      connection_name: '',
      provider_type: 'oursms',
      username: '',
      api_token: '',
      sender_name: '',
      sender_type: 'service',
      is_active: true,
      test_mode: false
    });
    setEditingProvider(null);
  };

  const handleEdit = (provider) => {
    setEditingProvider(provider);
    setFormData({
      company_id: provider.company_id || '',
      connection_name: provider.connection_name,
      provider_type: provider.provider_type || 'oursms',
      username: provider.username,
      api_token: provider.api_token,
      sender_name: provider.sender_name,
      sender_type: provider.sender_type || 'service',
      is_active: provider.is_active !== false,
      test_mode: provider.test_mode || false
    });
    setShowDialog(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingProvider) {
      await updateMutation.mutateAsync({ id: editingProvider.id, data: formData });
    } else {
      await createMutation.mutateAsync(formData);
    }
  };

  const handleDelete = async (id) => {
    if (confirm('هل أنت متأكد من حذف هذا الاتصال؟')) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const handleTestConnection = (provider) => {
    setTestingProvider(provider);
    setTestResult(null);
    setTestData({
      phone_number: '',
      message: 'هذه رسالة تجريبية من نظام الموافقات المالية للتأكد من عمل الاتصال بنجاح.'
    });
    setShowTestDialog(true);
  };

  const handleSendTest = async (e) => {
    e.preventDefault();
    await testConnectionMutation.mutateAsync({
      provider: testingProvider,
      phoneNumber: testData.phone_number,
      message: testData.message
    });
  };

  const getCompanyName = (companyId) => {
    const company = companies.find(c => c.id === companyId);
    return company ? company.company_name : '-';
  };

  const activeCompanies = companies.filter(c => c.is_active !== false);

  return (
    <div className="space-y-6">
      <Alert className="bg-blue-50 border-blue-200">
        <MessageSquare className="h-4 w-4 text-blue-600" />
        <AlertDescription className="text-blue-900">
          إدارة وتكوين اتصالات شركات الرسائل النصية المختلفة. يمكنك إضافة أكثر من اتصال لنفس الشركة.
        </AlertDescription>
      </Alert>

      <Card className="shadow-lg border-none">
        <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl mb-2">
                <MessageSquare className="w-6 h-6 text-blue-600" />
                شركة أور اس ام اس (OurSMS)
              </CardTitle>
              <Badge className="bg-blue-100 text-blue-800">OS</Badge>
            </div>
            <Button
              onClick={() => {
                resetForm();
                setShowDialog(true);
              }}
              className="btn-primary"
            >
              <Plus className="w-4 h-4 ml-2" />
              إضافة اتصال جديد
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {providers.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <MessageSquare className="w-16 h-16 mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-semibold mb-2">لم يتم إضافة أي اتصالات لـ OurSMS بعد</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50 border-b">
                    <TableHead className="border-l text-center font-semibold">الشركة</TableHead>
                    <TableHead className="border-l text-center font-semibold">اسم الاتصال</TableHead>
                    <TableHead className="border-l text-center font-semibold">اسم المرسل</TableHead>
                    <TableHead className="border-l text-center font-semibold">نوع المرسل</TableHead>
                    <TableHead className="border-l text-center font-semibold">الحالة</TableHead>
                    <TableHead className="border-l text-center font-semibold">الرصيد</TableHead>
                    <TableHead className="border-l text-center font-semibold">الحالة</TableHead> {/* Changed from "افتراضي" to "الحالة" */}
                    <TableHead className="text-center font-semibold">الإجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {providers.map((provider) => (
                    <TableRow key={provider.id} className="border-b">
                      <TableCell className="border-l text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Building2 className="w-4 h-4 text-gray-500" />
                          <span className="font-medium">{getCompanyName(provider.company_id)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-semibold border-l text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span>{provider.connection_name}</span>
                          {provider.test_mode && (
                            <Badge className="bg-orange-100 text-orange-800">تجريبي</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="border-l text-center">{provider.sender_name}</TableCell>
                      <TableCell className="border-l text-center">
                        {provider.sender_type === 'service' ? 'خدمي' : 'مخصص'}
                      </TableCell>
                      <TableCell className="border-l text-center">
                        <div className="flex justify-center">
                          {provider.is_active ? (
                            <Badge className="bg-green-100 text-green-800 flex items-center gap-1">
                              <CheckCircle className="w-3 h-3" />
                              مفعل
                            </Badge>
                          ) : (
                            <Badge className="bg-gray-100 text-gray-800 flex items-center gap-1">
                              <XCircle className="w-3 h-3" />
                              غير مفعل
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="border-l text-center">
                        {balances[provider.id] !== undefined ? (
                          <div className="flex flex-col items-center gap-1">
                            <span className="font-semibold text-green-600">
                              {typeof balances[provider.id] === 'number' 
                                ? balances[provider.id].toLocaleString('ar-SA')
                                : balances[provider.id]
                              }
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => fetchBalance(provider)}
                              disabled={loadingBalances[provider.id]}
                              className="text-xs text-blue-600 hover:text-blue-700 h-6"
                            >
                              {loadingBalances[provider.id] ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                'تحديث'
                              )}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => fetchBalance(provider)}
                            disabled={loadingBalances[provider.id]}
                            className="mx-auto"
                          >
                            {loadingBalances[provider.id] ? (
                              <>
                                <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                                جاري الجلب...
                              </>
                            ) : (
                              <>
                                <Eye className="w-4 h-4 ml-2" />
                                عرض الرصيد
                              </>
                            )}
                          </Button>
                        )}
                      </TableCell>
                      <TableCell className="border-l text-center">
                        <div className="flex justify-center">
                          <Switch 
                            checked={provider.is_active}
                            onCheckedChange={async (checked) => {
                              await updateMutation.mutateAsync({
                                id: provider.id,
                                data: { ...provider, is_active: checked }
                              });
                            }}
                            className="data-[state=checked]:bg-green-500"
                          />
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleTestConnection(provider)}
                            className="text-purple-600 hover:text-purple-700 hover:bg-purple-50"
                            title="اختبار الاتصال"
                          >
                            <Send className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(provider)}
                            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(provider.id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent dir="rtl" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingProvider ? 'تعديل اتصال' : 'إضافة اتصال جديد لـ OurSMS'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="company_id">الشركة *</Label>
                <Select
                  value={formData.company_id}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, company_id: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="اختر الشركة" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeCompanies.map((company) => (
                      <SelectItem key={company.id} value={company.id}>
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4" />
                          {company.company_name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500">اختر الشركة التي يتبع لها هذا الاتصال</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="connection_name">
                  اسم الاتصال *
                </Label>
                <Input
                  id="connection_name"
                  value={formData.connection_name}
                  onChange={(e) => setFormData(prev => ({ ...prev, connection_name: e.target.value }))}
                  placeholder="مثال: حساب رئيسي، حساب تسويقي"
                  required
                />
                <p className="text-xs text-gray-500">يستخدم للتمييز بين الاتصالات المختلفة</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="username">اسم المستخدم *</Label>
                <Input
                  id="username"
                  value={formData.username}
                  onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                  placeholder="اسم المستخدم في OurSMS"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="api_token">مفتاح API *</Label>
                <Input
                  id="api_token"
                  type="password"
                  value={formData.api_token}
                  onChange={(e) => setFormData(prev => ({ ...prev, api_token: e.target.value }))}
                  placeholder="API Token من OurSMS"
                  required
                />
                <p className="text-xs text-gray-500">يمكنك الحصول عليه من لوحة تحكم OurSMS</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="sender_name">اسم المرسل *</Label>
                  <Input
                    id="sender_name"
                    value={formData.sender_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, sender_name: e.target.value }))}
                    placeholder="اسم الشركة"
                    maxLength={11}
                    required
                  />
                  <p className="text-xs text-gray-500">الحد الأقصى 11 حرف</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="sender_type">نوع اسم المرسل</Label>
                  <Select
                    value={formData.sender_type}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, sender_type: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="service">خدمي</SelectItem>
                      <SelectItem value="custom">مخصص</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <Label>مفعل</Label>
                    <p className="text-xs text-gray-500">سيتم استخدام هذا الاتصال تلقائياً</p>
                  </div>
                  <Switch
                    checked={formData.is_active}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_active: checked }))}
                  />
                </div>

                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <Label>وضع التجربة</Label>
                    <p className="text-xs text-gray-500">لن يتم إرسال الرسائل فعلياً في هذا الوضع</p>
                  </div>
                  <Switch
                    checked={formData.test_mode}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, test_mode: checked }))}
                  />
                </div>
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
                disabled={!formData.company_id || createMutation.isPending || updateMutation.isPending}
                className="bg-gradient-to-r from-blue-600 to-blue-700"
              >
                {createMutation.isPending || updateMutation.isPending ? 'جاري الحفظ...' : 'حفظ'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Test Connection Dialog */}
      <Dialog open={showTestDialog} onOpenChange={setShowTestDialog}>
        <DialogContent dir="rtl" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="w-5 h-5 text-purple-600" />
              اختبار الاتصال - {testingProvider?.connection_name}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSendTest}>
            <div className="space-y-4 py-4">
              <Alert className="bg-purple-50 border-purple-200">
                <AlertCircle className="h-4 w-4 text-purple-600" />
                <AlertDescription className="text-purple-900">
                  سيتم إرسال رسالة تجريبية للتأكد من صحة الاتصال بخدمة OurSMS
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Label htmlFor="phone_number">رقم الجوال *</Label>
                <Input
                  id="phone_number"
                  value={testData.phone_number}
                  onChange={(e) => setTestData(prev => ({ ...prev, phone_number: e.target.value }))}
                  placeholder="966XXXXXXXXX"
                  required
                  dir="ltr"
                  className="text-right"
                />
                <p className="text-xs text-gray-500">أدخل الرقم بصيغة دولية (مثال: 966501234567)</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="test_message">نص الرسالة التجريبية</Label>
                <Textarea
                  id="test_message"
                  value={testData.message}
                  onChange={(e) => setTestData(prev => ({ ...prev, message: e.target.value }))}
                  rows={4}
                  placeholder="نص الرسالة..."
                />
              </div>

              {testResult && (
                <Alert className={testResult.success ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}>
                  {testResult.success ? (
                    <CheckCircle className="h-4 w-4 text-green-600" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-600" />
                  )}
                  <AlertDescription className={testResult.success ? "text-green-900" : "text-red-900"}>
                    <p className="font-semibold">{testResult.message}</p>
                    {testResult.details && (
                      <p className="text-sm mt-1">{JSON.stringify(testResult.details, null, 2)}</p>
                    )}
                  </AlertDescription>
                </Alert>
              )}
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowTestDialog(false);
                  setTestResult(null);
                }}
              >
                إغلاق
              </Button>
              <Button
                type="submit"
                disabled={testConnectionMutation.isPending}
                className="bg-gradient-to-r from-purple-600 to-purple-700"
              >
                {testConnectionMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                    جاري الإرسال...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 ml-2" />
                    إرسال رسالة تجريبية
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}