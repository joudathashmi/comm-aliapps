import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DepartmentsTab from "./DepartmentsTab";
import BanksTab from "./BanksTab";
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
import { Building2, Save, Plus, Edit, Trash2, CheckCircle, XCircle, MessageSquare, Settings2, Upload, Image as ImageIcon } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function GeneralSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { language, dir, t } = useLanguage();
  const [showDialog, setShowDialog] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [companyNameLanguage, setCompanyNameLanguage] = useState(language);
  const [formData, setFormData] = useState({
    company_name: '',
    company_code: '',
    company_name_en: '',
    tax_number: '',
    unified_number: '',
    cr_number: '',
    address: '',
    phone: '',
    email: '',
    is_sms_enabled: true,
    is_active: true
  });
  const [workspaceData, setWorkspaceData] = useState({
    system_name: 'نظام الموافقات المالية',
    logo_url: '',
    primary_color: '#14b8a6',
    button_color: '#14b8a6',
    active_tab_color: '#14b8a6',
    table_header_color: '#14b8a6',
    table_header_text_color: '#ffffff'
  });

  React.useEffect(() => {
    setCompanyNameLanguage(language);
  }, [language]);

  const { data: companies = [], isLoading } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list('created_date'),
  });

  const { data: workspaceSettings = [] } = useQuery({
    queryKey: ['workspace-settings'],
    queryFn: () => base44.entities.WorkspaceSettings.list(),
  });

  React.useEffect(() => {
    if (workspaceSettings.length > 0) {
      const settings = workspaceSettings[0];
      setWorkspaceData({
        system_name: settings.system_name || 'نظام الموافقات المالية',
        logo_url: settings.logo_url || '',
        primary_color: settings.primary_color || '#14b8a6',
        button_color: settings.button_color || '#14b8a6',
        active_tab_color: settings.active_tab_color || '#14b8a6',
        table_header_color: settings.table_header_color || '#14b8a6',
        table_header_text_color: settings.table_header_text_color || '#ffffff'
      });
      
      // تطبيق الألوان على النظام
      document.documentElement.style.setProperty('--primary-color', settings.primary_color || '#14b8a6');
      document.documentElement.style.setProperty('--button-color', settings.button_color || '#14b8a6');
      document.documentElement.style.setProperty('--active-tab-color', settings.active_tab_color || '#14b8a6');
      document.documentElement.style.setProperty('--table-header-color', settings.table_header_color || '#14b8a6');
      document.documentElement.style.setProperty('--table-header-text-color', settings.table_header_text_color || '#ffffff');
    }
  }, [workspaceSettings]);

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Company.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      setShowDialog(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Company.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      setShowDialog(false);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Company.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
    },
  });

  const updateWorkspaceMutation = useMutation({
    mutationFn: async (data) => {
      if (workspaceSettings.length > 0) {
        return base44.entities.WorkspaceSettings.update(workspaceSettings[0].id, data);
      } else {
        return base44.entities.WorkspaceSettings.create(data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace-settings'] });
      toast({ title: "✓ تم حفظ بيانات مساحة العمل بنجاح" });
    },
  });

  const resetForm = () => {
    setFormData({
      company_name: '',
      company_code: '',
      company_name_en: '',
      tax_number: '',
      unified_number: '',
      cr_number: '',
      address: '',
      phone: '',
      email: '',
      logo_url: '',
      is_sms_enabled: true,
      is_active: true
    });
    setEditingCompany(null);
  };

  const handleCompanyLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData(prev => ({ ...prev, logo_url: file_url }));
      toast({ title: "✓ تم رفع الشعار بنجاح" });
    } catch (error) {
      toast({ title: "خطأ في رفع الشعار", variant: "destructive" });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleEdit = (company) => {
    setEditingCompany(company);
    setFormData({
      company_name: company.company_name,
      company_code: company.company_code || '',
      company_name_en: company.company_name_en || '',
      tax_number: company.tax_number || '',
      unified_number: company.unified_number || '',
      cr_number: company.cr_number || '',
      address: company.address || '',
      phone: company.phone || '',
      email: company.email || '',
      logo_url: company.logo_url || '',
      is_sms_enabled: company.is_sms_enabled !== false,
      is_active: company.is_active !== false
    });
    setShowDialog(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingCompany) {
      await updateMutation.mutateAsync({ id: editingCompany.id, data: formData });
    } else {
      await createMutation.mutateAsync(formData);
    }
  };

  const handleDelete = async (id) => {
    if (confirm('هل أنت متأكد من حذف هذه الشركة؟')) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setWorkspaceData(prev => ({ ...prev, logo_url: file_url }));
      toast({ title: "✓ تم رفع الشعار بنجاح" });
    } catch (error) {
      toast({ 
        title: "❌ خطأ في رفع الشعار", 
        description: error.message,
        variant: "destructive" 
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveWorkspace = async () => {
    await updateWorkspaceMutation.mutateAsync(workspaceData);
    // تطبيق الألوان على النظام
    document.documentElement.style.setProperty('--primary-color', workspaceData.primary_color);
    document.documentElement.style.setProperty('--button-color', workspaceData.button_color);
    document.documentElement.style.setProperty('--active-tab-color', workspaceData.active_tab_color);
    document.documentElement.style.setProperty('--table-header-color', workspaceData.table_header_color);
    document.documentElement.style.setProperty('--table-header-text-color', workspaceData.table_header_text_color);
  };

  return (
    <div className="space-y-6">
      <Tabs defaultValue="workspace" dir="rtl" className="w-full">
        <TabsList className="grid w-full grid-cols-4 bg-white border rounded-lg p-1">
          <TabsTrigger value="workspace">بيانات مساحة العمل</TabsTrigger>
          <TabsTrigger value="companies">الشركات</TabsTrigger>
          <TabsTrigger value="departments">الأقسام</TabsTrigger>
          <TabsTrigger value="banks">البنوك</TabsTrigger>
        </TabsList>

        <TabsContent value="workspace" className="mt-6">
          <Card className="shadow-lg border-none">
            <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
              <CardTitle className="flex items-center gap-2 text-xl">
                <Settings2 className="w-6 h-6 text-teal-600" />
                بيانات مساحة العمل
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid gap-6">
                <div className="space-y-2">
                  <Label htmlFor="system_name">اسم النظام</Label>
                  <Input
                    id="system_name"
                    value={workspaceData.system_name}
                    onChange={(e) => setWorkspaceData(prev => ({ ...prev, system_name: e.target.value }))}
                    placeholder="نظام الموافقات المالية"
                  />
                </div>

                <div className="space-y-2">
                  <Label>شعار النظام</Label>
                  <div className="flex items-start gap-4">
                    {workspaceData.logo_url && (
                      <div className="w-32 h-32 border-2 border-gray-200 rounded-lg overflow-hidden bg-white flex items-center justify-center">
                        <img 
                          src={workspaceData.logo_url} 
                          alt="شعار النظام" 
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-teal-400 transition-colors cursor-pointer">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="hidden"
                          id="logo-upload"
                          disabled={uploadingLogo}
                        />
                        <label htmlFor="logo-upload" className="cursor-pointer">
                          <ImageIcon className="w-12 h-12 mx-auto text-gray-400 mb-2" />
                          <p className="text-sm text-gray-600 mb-1">
                            {uploadingLogo ? 'جاري الرفع...' : 'اضغط لرفع الشعار'}
                          </p>
                          <p className="text-xs text-gray-400">PNG, JPG حتى 2MB</p>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="primary_color">لون الهوية</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="primary_color"
                      type="color"
                      value={workspaceData.primary_color}
                      onChange={(e) => setWorkspaceData(prev => ({ ...prev, primary_color: e.target.value }))}
                      className="w-20 h-12 p-1 cursor-pointer"
                    />
                    <Input
                      value={workspaceData.primary_color}
                      onChange={(e) => setWorkspaceData(prev => ({ ...prev, primary_color: e.target.value }))}
                      placeholder="#14b8a6"
                      className="flex-1"
                    />
                    <div 
                      className="w-12 h-12 rounded-lg border-2"
                      style={{ backgroundColor: workspaceData.primary_color }}
                    />
                  </div>
                  <p className="text-xs text-gray-500">هذا اللون سيتم استخدامه في جميع أنحاء النظام</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="button_color">لون الأزرار</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="button_color"
                      type="color"
                      value={workspaceData.button_color}
                      onChange={(e) => setWorkspaceData(prev => ({ ...prev, button_color: e.target.value }))}
                      className="w-20 h-12 p-1 cursor-pointer"
                    />
                    <Input
                      value={workspaceData.button_color}
                      onChange={(e) => setWorkspaceData(prev => ({ ...prev, button_color: e.target.value }))}
                      placeholder="#14b8a6"
                      className="flex-1"
                    />
                    <div 
                      className="w-12 h-12 rounded-lg border-2"
                      style={{ backgroundColor: workspaceData.button_color }}
                    />
                  </div>
                  <p className="text-xs text-gray-500">لون الأزرار الرئيسية في النظام</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="active_tab_color">لون التبويبات المختارة</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="active_tab_color"
                      type="color"
                      value={workspaceData.active_tab_color}
                      onChange={(e) => setWorkspaceData(prev => ({ ...prev, active_tab_color: e.target.value }))}
                      className="w-20 h-12 p-1 cursor-pointer"
                    />
                    <Input
                      value={workspaceData.active_tab_color}
                      onChange={(e) => setWorkspaceData(prev => ({ ...prev, active_tab_color: e.target.value }))}
                      placeholder="#14b8a6"
                      className="flex-1"
                    />
                    <div 
                      className="w-12 h-12 rounded-lg border-2"
                      style={{ backgroundColor: workspaceData.active_tab_color }}
                    />
                  </div>
                  <p className="text-xs text-gray-500">لون التبويبات النشطة والمختارة</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="table_header_color">لون رأس الجدول</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="table_header_color"
                      type="color"
                      value={workspaceData.table_header_color}
                      onChange={(e) => setWorkspaceData(prev => ({ ...prev, table_header_color: e.target.value }))}
                      className="w-20 h-12 p-1 cursor-pointer"
                    />
                    <Input
                      value={workspaceData.table_header_color}
                      onChange={(e) => setWorkspaceData(prev => ({ ...prev, table_header_color: e.target.value }))}
                      placeholder="#14b8a6"
                      className="flex-1"
                    />
                    <div 
                      className="w-12 h-12 rounded-lg border-2"
                      style={{ backgroundColor: workspaceData.table_header_color }}
                    />
                  </div>
                  <p className="text-xs text-gray-500">لون خلفية رأس الجداول في جميع أنحاء النظام</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="table_header_text_color">لون النص في رأس الجدول</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="table_header_text_color"
                      type="color"
                      value={workspaceData.table_header_text_color}
                      onChange={(e) => setWorkspaceData(prev => ({ ...prev, table_header_text_color: e.target.value }))}
                      className="w-20 h-12 p-1 cursor-pointer"
                    />
                    <Input
                      value={workspaceData.table_header_text_color}
                      onChange={(e) => setWorkspaceData(prev => ({ ...prev, table_header_text_color: e.target.value }))}
                      placeholder="#ffffff"
                      className="flex-1"
                    />
                    <div 
                      className="w-12 h-12 rounded-lg border-2 flex items-center justify-center text-sm font-bold"
                      style={{ 
                        backgroundColor: workspaceData.table_header_color,
                        color: workspaceData.table_header_text_color
                      }}
                    >
                      نص
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">لون النص في رؤوس الجداول</p>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t">
                <Button
                  onClick={handleSaveWorkspace}
                  disabled={updateWorkspaceMutation.isPending}
                  className="btn-primary text-white"
                  style={{ background: `linear-gradient(to right, ${workspaceData.primary_color}, ${workspaceData.primary_color})` }}
                >
                  <Save className="w-4 h-4 ml-2" />
                  {updateWorkspaceMutation.isPending ? 'جاری الحفظ...' : 'حفظ التغییرات'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="companies" className="mt-6">
          <Card className="shadow-lg border-none">
            <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <Building2 className="w-6 h-6 text-blue-600" />
                  الشركات
                </CardTitle>
                <Button
                  onClick={() => {
                    resetForm();
                    setShowDialog(true);
                  }}
                  className="bg-gradient-to-r from-blue-600 to-blue-700"
                >
                  <Plus className="w-4 h-4 ml-2" />
                  إضافة شركة
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow style={{ backgroundColor: 'var(--table-header-color)', color: 'var(--table-header-text-color)' }}>
                  <TableHead className="border-l text-center font-bold w-16" style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}>#</TableHead>
                  <TableHead className="border-l text-center font-bold" style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}>الشعار</TableHead>
                  <TableHead className="border-l text-center font-bold" style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}>رمز الشركة</TableHead>
                  <TableHead className="border-l text-center font-bold" style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}>
                    <div className="flex flex-col items-center gap-2">
                      <span>اسم الشركة</span>
                      <Tabs value={companyNameLanguage} onValueChange={setCompanyNameLanguage} dir={dir} className="w-auto">
                        <TabsList className="h-7 p-0.5 bg-white/20">
                          <TabsTrigger value="ar" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: companyNameLanguage === 'ar' ? 'var(--table-header-color)' : 'white' }}>{t('common.arabic')}</TabsTrigger>
                          <TabsTrigger value="en" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: companyNameLanguage === 'en' ? 'var(--table-header-color)' : 'white' }}>{t('common.english')}</TabsTrigger>
                        </TabsList>
                      </Tabs>
                    </div>
                  </TableHead>
                  <TableHead className="border-l text-center font-bold" style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}>الرقم الضريبي</TableHead>
                  <TableHead className="border-l text-center font-bold" style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}>الرقم الموحد</TableHead>
                  <TableHead className="border-l text-center font-bold" style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}>رقم السجل</TableHead>
                  <TableHead className="border-l text-center font-bold" style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}>الهاتف</TableHead>
                  <TableHead className="border-l text-center font-bold" style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}>SMS</TableHead>
                  <TableHead className="border-l text-center font-bold" style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}>الحالة</TableHead>
                  <TableHead className="text-center font-bold sticky left-0" style={{ backgroundColor: 'var(--table-header-color)', color: 'var(--table-header-text-color)' }}>إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {companies.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} className="text-center py-8 text-gray-500">
                        لا توجد شركات. اضغط "إضافة شركة" للبدء
                      </TableCell>
                  </TableRow>
                ) : (
                  companies.map((company, index) => (
                    <TableRow key={company.id}>
                      <TableCell className="border-l text-center font-semibold text-gray-600">{index + 1}</TableCell>
                      <TableCell className="border-l text-center">
                        {company.logo_url ? (
                          <div className="flex justify-center">
                            <img 
                              src={company.logo_url} 
                              alt={company.company_name} 
                              className="w-12 h-12 object-contain rounded border"
                            />
                          </div>
                        ) : (
                          <div className="flex justify-center">
                            <div className="w-12 h-12 bg-gray-100 rounded border flex items-center justify-center">
                              <Building2 className="w-6 h-6 text-gray-400" />
                            </div>
                          </div>
                        )}
                        </TableCell>
                        <TableCell className="font-semibold border-l text-center">
                          {company.company_code || '-'}
                        </TableCell>
                        <TableCell className="font-semibold border-l text-center">
                          {companyNameLanguage === "ar" ? company.company_name : (company.company_name_en || '-')}
                        </TableCell>
                      <TableCell className="border-l text-center">{company.tax_number || '-'}</TableCell>
                      <TableCell className="border-l text-center">{company.unified_number || '-'}</TableCell>
                      <TableCell className="border-l text-center">{company.cr_number || '-'}</TableCell>
                      <TableCell className="border-l text-center">{company.phone || '-'}</TableCell>
                      <TableCell className="border-l text-center">
                        <div className="flex justify-center">
                          {company.is_sms_enabled !== false ? (
                            <Badge className="bg-green-100 text-green-800 flex items-center gap-1 w-fit">
                              <MessageSquare className="w-3 h-3" />
                              مفعل
                            </Badge>
                          ) : (
                            <Badge className="bg-gray-100 text-gray-800 flex items-center gap-1 w-fit">
                              <XCircle className="w-3 h-3" />
                              معطل
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="border-l text-center">
                        <div className="flex justify-center">
                          {company.is_active !== false ? (
                            <Badge className="bg-green-100 text-green-800 flex items-center gap-1 w-fit">
                              <CheckCircle className="w-3 h-3" />
                              نشط
                            </Badge>
                          ) : (
                            <Badge className="bg-gray-100 text-gray-800 flex items-center gap-1 w-fit">
                              <XCircle className="w-3 h-3" />
                              غير نشط
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center sticky left-0 bg-white">
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(company)}
                            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(company.id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="departments" className="mt-6">
          <DepartmentsTab />
        </TabsContent>

        <TabsContent value="banks" className="mt-6">
          <BanksTab />
        </TabsContent>
      </Tabs>

      {/* Add/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent dir="rtl" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingCompany ? 'تعديل بيانات الشركة' : 'إضافة شركة جديدة'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>شعار الشركة</Label>
                <div className="flex items-center gap-4">
                  {formData.logo_url ? (
                    <div className="relative">
                      <img 
                        src={formData.logo_url} 
                        alt="شعار الشركة" 
                        className="w-24 h-24 object-contain rounded border"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute -top-2 -left-2 h-6 w-6 rounded-full bg-red-500 text-white hover:bg-red-600"
                        onClick={() => setFormData(prev => ({ ...prev, logo_url: '' }))}
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="w-24 h-24 bg-gray-100 rounded border flex items-center justify-center">
                      <Building2 className="w-12 h-12 text-gray-400" />
                    </div>
                  )}
                  <div className="flex-1">
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={handleCompanyLogoUpload}
                      disabled={uploadingLogo}
                      className="cursor-pointer"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      {uploadingLogo ? 'جاري الرفع...' : 'اختر صورة للشعار (PNG, JPG, SVG)'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                   <Label htmlFor="company_name">اسم الشركة *</Label>
                   <Input
                     id="company_name"
                     value={formData.company_name}
                     onChange={(e) => setFormData(prev => ({ ...prev, company_name: e.target.value }))}
                     placeholder="اسم الشركة"
                     required
                   />
                 </div>
                 <div className="space-y-2">
                   <Label htmlFor="company_code">رمز الشركة *</Label>
                   <Input
                     id="company_code"
                     value={formData.company_code}
                     onChange={(e) => {
                       const value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
                       setFormData(prev => ({ ...prev, company_code: value }));
                     }}
                     placeholder="مثال: ACC"
                     maxLength="5"
                   />
                   <p className="text-xs text-gray-500">أحرف انجليزية كبيرة فقط</p>
                 </div>
                 <div className="space-y-2">
                   <Label htmlFor="company_name_en">اسم الشركة (إنجليزي)</Label>
                   <Input
                     id="company_name_en"
                     value={formData.company_name_en}
                     onChange={(e) => setFormData(prev => ({ ...prev, company_name_en: e.target.value }))}
                     placeholder="Company Name"
                   />
                 </div>
                <div className="space-y-2">
                  <Label htmlFor="tax_number">الرقم الضريبي</Label>
                  <Input
                    id="tax_number"
                    value={formData.tax_number}
                    onChange={(e) => setFormData(prev => ({ ...prev, tax_number: e.target.value }))}
                    placeholder="123456789"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unified_number">الرقم الموحد</Label>
                  <Input
                    id="unified_number"
                    value={formData.unified_number}
                    onChange={(e) => setFormData(prev => ({ ...prev, unified_number: e.target.value }))}
                    placeholder="700..."
                  />
                </div>
                <div className="space-y-2 col-span-2">
                  <Label htmlFor="cr_number">رقم السجل التجاري</Label>
                  <Input
                    id="cr_number"
                    value={formData.cr_number}
                    onChange={(e) => setFormData(prev => ({ ...prev, cr_number: e.target.value }))}
                    placeholder="1234567890"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">العنوان</Label>
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                  placeholder="عنوان الشركة"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="phone">الهاتف</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="+966 50 000 0000"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">البريد الإلكتروني</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="info@company.com"
                  />
                </div>
              </div>
              <div className="space-y-3 pt-4 border-t">
                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <div>
                    <Label className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-blue-600" />
                      تفعيل الرسائل النصية (SMS)
                    </Label>
                    <p className="text-xs text-gray-500">تفعيل/تعطيل جميع الرسائل النصية لهذه الشركة</p>
                  </div>
                  <Switch
                    checked={formData.is_sms_enabled}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_sms_enabled: checked }))}
                  />
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <Label>نشط</Label>
                    <p className="text-xs text-gray-500">هل الشركة متاحة للاستخدام؟</p>
                  </div>
                  <Switch
                    checked={formData.is_active}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_active: checked }))}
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
                disabled={!formData.company_name || createMutation.isPending || updateMutation.isPending}
                className="bg-gradient-to-r from-blue-600 to-blue-700"
              >
                {createMutation.isPending || updateMutation.isPending ? 'جاري الحفظ...' : 'حفظ'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}