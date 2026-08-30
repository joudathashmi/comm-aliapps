import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Switch } from "@/components/ui/switch";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Shield, MessageSquare, Building2, FileEdit, Bell, AlertCircle, Hash, AlertTriangle, Clock, Upload, FileText, DollarSign, CreditCard, Banknote, Receipt, Wallet, TrendingUp, Calculator, ShoppingCart, Package, Truck, Users, UserCheck, ClipboardList, FileCheck, FolderOpen, Archive } from "lucide-react";
import FormBuilder from "./FormBuilder";
import ConfigurationFlowDiagram from "./ConfigurationFlowDiagram";
import ApproversSelector from "./ApproversSelector";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function RequestTypeDetails({ type, isNew = false, onClose }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("info");
  const [showAddLevelDialog, setShowAddLevelDialog] = useState(false);
  const [prefixError, setPrefixError] = useState(null);
  const [newLevelData, setNewLevelData] = useState({
    request_type_id: type.id,
    approver_user_ids: [],
    amount_threshold: 0,
    time_limit_minutes: 0,
    description: '',
    is_financial_execution_stage: false,
    is_accounting_entry_stage: false,
    notify_approver_on_arrival: true,
    notify_creator_on_approve: false,
    notify_creator_on_reject: true,
    notify_creator_on_return: true,
    notify_approvers_on_return: true,
    sms_template_to_approver: "مرحباً {{approver_name}}، لديك طلب رقم {{request_number}} بمبلغ {{amount}} ريال من {{creator_name}} يحتاج موافقتك.",
    sms_template_on_approve: "تم اعتماد طلبك رقم {{request_number}} من المستوى {{level}} بواسطة {{approver_name}}.",
    sms_template_on_reject: "تم رفض طلبك رقم {{request_number}} من قبل {{approver_name}}. السبب: {{comment}}",
    sms_template_on_return_to_creator: "تم إرجاع طلبك رقم {{request_number}} للتعديل بواسطة {{approver_name}} بسبب: {{comment}}",
    sms_template_on_return_to_approvers: "الطلب رقم {{request_number}} الذي وافقت عليه تم إرجاعه للتعديل بواسطة {{approver_name}} بسبب: {{comment}}"
  });

  const { data: smsProviders = [] } = useQuery({
    queryKey: ['sms-providers'],
    queryFn: () => base44.entities.SMSProvider.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list(),
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: () => base44.entities.Department.list(),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
  });

  const { data: allRequestTypes = [] } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: approvalSettings = [], isLoading: settingsLoading, refetch: refetchSettings } = useQuery({
    queryKey: ['approval-settings', type.id],
    queryFn: async () => {
      if (isNew) return [];
      const all = await base44.entities.ApprovalSettings.list();
      const filtered = all.filter(s => s.request_type_id === type.id);
      return filtered.sort((a, b) => a.level - b.level);
    },
    enabled: !isNew,
  });

  const { data: defaultTemplates = [] } = useQuery({
    queryKey: ['default-sms-templates'],
    queryFn: () => base44.entities.DefaultSMSTemplates.list(),
  });

  const { data: banks = [] } = useQuery({
    queryKey: ['banks'],
    queryFn: () => base44.entities.Bank.list(),
  });

  const [typeFormData, setTypeFormData] = useState({
    company_id: type.company_id || '',
    department_id: type.department_id ?? null,
    type_name_ar: type.type_name_ar || '',
    subtitle_ar: type.subtitle_ar || '',
    subtitle_en: type.subtitle_en || '',
    type_name_en: type.type_name_en || '',
    description: type.description || '',
    description_en: type.description_en || '',
    from_bank_id: type.from_bank_id || '',
    to_bank_id: type.to_bank_id || '',
    icon: type.icon || 'FileText',
    display_order: type.display_order ?? 0,
    request_number_prefix: type.request_number_prefix || 'REQ',
    request_number_digits: type.request_number_digits || 6,
    sms_provider_id: type.sms_provider_id || '',
    automated_confirmation_time_limit_minutes: type.automated_confirmation_time_limit_minutes || 0,
    requires_invoice_upload_before_accounting: type.requires_invoice_upload_before_accounting || false,
    invoice_upload_time_limit_minutes: type.invoice_upload_time_limit_minutes || 0,
    form_fields: type.form_fields || [],
    attachments_config: type.attachments_config || [],
    is_active: type.is_active !== false,
    default_currency: type.default_currency || 'SAR',
    sms_notification_settings: type.sms_notification_settings || {}
  });

  // تحديث typeFormData عندما يتغير type
  useEffect(() => {
    console.log('🔄 Component mounted/updated with type:', type);
    console.log('🔍 from_bank_id:', type.from_bank_id);
    console.log('🔍 to_bank_id:', type.to_bank_id);
    
    const cleanDepartmentId = type.department_id === undefined || type.department_id === "" ? null : type.department_id;
    
    const newFormData = {
      company_id: type.company_id || '',
      department_id: cleanDepartmentId,
      type_name_ar: type.type_name_ar || '',
      subtitle_ar: type.subtitle_ar || '',
      subtitle_en: type.subtitle_en || '',
      type_name_en: type.type_name_en || '',
      description: type.description || '',
      description_en: type.description_en || '',
      from_bank_id: type.from_bank_id === undefined || type.from_bank_id === null ? '' : type.from_bank_id,
      to_bank_id: type.to_bank_id === undefined || type.to_bank_id === null ? '' : type.to_bank_id,
      icon: type.icon || 'FileText',
      display_order: type.display_order ?? 0,
      request_number_prefix: type.request_number_prefix || 'REQ',
      request_number_digits: type.request_number_digits || 6,
      sms_provider_id: type.sms_provider_id || '',
      automated_confirmation_time_limit_minutes: type.automated_confirmation_time_limit_minutes || 0,
      requires_invoice_upload_before_accounting: type.requires_invoice_upload_before_accounting || false,
      invoice_upload_time_limit_minutes: type.invoice_upload_time_limit_minutes || 0,
      form_fields: type.form_fields || [],
      attachments_config: type.attachments_config || [],
      is_active: type.is_active !== false,
      default_currency: type.default_currency || 'SAR',
      sms_notification_settings: type.sms_notification_settings || {}
    };
    console.log('📝 Setting form data - from_bank_id:', newFormData.from_bank_id, 'to_bank_id:', newFormData.to_bank_id);
    setTypeFormData(newFormData);
  }, [type]);

  useEffect(() => {
    if (!typeFormData.request_number_prefix || !typeFormData.company_id) {
      setPrefixError(null);
      return;
    }

    const trimmedPrefix = typeFormData.request_number_prefix.trim().toUpperCase();
    const duplicate = allRequestTypes.find(t => 
      t.id !== type.id && 
      t.company_id === typeFormData.company_id &&
      t.request_number_prefix?.toUpperCase() === trimmedPrefix
    );

    if (duplicate) {
      setPrefixError(`البادئة "${trimmedPrefix}" مستخدمة بالفعل في "${duplicate.type_name_ar}" لنفس الشركة`);
    } else {
      setPrefixError(null);
    }
  }, [typeFormData.request_number_prefix, typeFormData.company_id, allRequestTypes, type.id]);

  const createTypeMutation = useMutation({
    mutationFn: (data) => {
      const autoKey = data.type_name_ar
        .replace(/\s+/g, '_')
        .replace(/[^\w\u0600-\u06FF_]/g, '')
        .toLowerCase();
      
      const cleanData = {
        ...data,
        type_key: autoKey,
        department_id: data.department_id === null || data.department_id === undefined ? null : data.department_id
      };
      
      console.log('🚀 Creating with:', cleanData);
      return base44.entities.RequestType.create(cleanData);
    },
    onSuccess: (result) => {
      console.log('✅ Created successfully:', result);
      queryClient.invalidateQueries({ queryKey: ['request-types'] });
      toast({ title: "تم بنجاح ✓", description: "تم إنشاء نوع الموافقة بنجاح" });
      onClose();
    },
  });

  const updateTypeMutation = useMutation({
    mutationFn: (data) => {
      const cleanData = {
        ...data,
        department_id: data.department_id ?? null
      };

      console.log('🚀 Mutation - Updating with:', cleanData);
      console.log('🔍 Mutation - Department ID:', cleanData.department_id);
      return base44.entities.RequestType.update(type.id, cleanData);
    },
    onSuccess: async (result) => {
      console.log('✅ Update API Response:', result);
      console.log('✅ Response from_bank_id:', result?.from_bank_id);
      console.log('✅ Response to_bank_id:', result?.to_bank_id);
      
      // انتظر قليلاً للتأكد من أن التحديث تم في قاعدة البيانات
      await new Promise(resolve => setTimeout(resolve, 500));
      
      await queryClient.invalidateQueries({ queryKey: ['request-types'] });
      
      toast({ title: "تم بنجاح ✓", description: "تم حفظ التغييرات بنجاح" });
      onClose();
    },
  });

  const createLevelMutation = useMutation({
    mutationFn: (data) => base44.entities.ApprovalSettings.create(data),
    onSuccess: async () => {
      await refetchSettings();
      queryClient.invalidateQueries({ queryKey: ['approval-settings'] });
      toast({ title: "تم بنجاح ✓", description: "تم إضافة مستوى الاعتماد بنجاح" });
      setShowAddLevelDialog(false);
      resetNewLevelForm();
    },
  });

  const updateLevelMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.ApprovalSettings.update(id, data),
    onSuccess: async () => {
      await refetchSettings();
      queryClient.invalidateQueries({ queryKey: ['approval-settings'] });
      toast({ title: "تم بنجاح ✓", description: "تم تحديث المستوى بنجاح" });
    },
  });

  const resetNewLevelForm = () => {
    const defaultTemplate = defaultTemplates[0] || {};
    
    setNewLevelData({
      request_type_id: type.id,
      approver_user_ids: [],
      amount_threshold: 0,
      time_limit_minutes: 0,
      description: '',
      is_financial_execution_stage: false,
      is_accounting_entry_stage: false,
      notify_approver_on_arrival: true,
      notify_creator_on_approve: false,
      notify_creator_on_reject: true,
      notify_creator_on_return: true,
      notify_approvers_on_return: true,
      sms_template_to_approver: defaultTemplate.template_to_approver_on_arrival || "مرحباً {{approver_name}}، لديك طلب رقم {{request_number}} بمبلغ {{amount}} ريال من {{creator_name}} يحتاج موافقتك.",
      sms_template_on_approve: defaultTemplate.template_to_creator_on_approve || "تم اعتماد طلبك رقم {{request_number}} من المستوى {{level}} بواسطة {{approver_name}}.",
      sms_template_on_reject: defaultTemplate.template_to_creator_on_reject || "تم رفض طلبك رقم {{request_number}} من قبل {{approver_name}}. السبب: {{comment}}",
      sms_template_on_return_to_creator: defaultTemplate.template_on_return_to_creator || "تم إرجاع طلبك رقم {{request_number}} للتعديل بواسطة {{approver_name}} بسبب: {{comment}}",
      sms_template_on_return_to_approvers: defaultTemplate.template_on_return_to_approvers || "الطلب رقم {{request_number}} الذي وافقت عليه تم إرجاعه للتعديل بواسطة {{approver_name}} بسبب: {{comment}}"
    });
  };

  const handleSaveType = async () => {
    if (prefixError) {
      toast({ 
        title: "خطأ في البادئة", 
        description: prefixError, 
        variant: "destructive" 
      });
      return;
    }

    // التحقق من اختيار حالة SMS للطلبات الآلية في تبويب إعدادات الطلبات الآلية
    if (activeTab === "automated-settings") {
      if (typeFormData.sms_notification_settings?.on_automated_request_generated?.enabled === undefined || 
          typeFormData.sms_notification_settings?.on_automated_request_generated?.enabled === null) {
        toast({ 
          title: "يجب التحديد", 
          description: "يرجى اختيار حالة إرسال إشعار SMS (مفعل أو غير مفعل)", 
          variant: "destructive" 
        });
        return;
      }
    }

    console.log('💾 === SAVING REQUEST TYPE ===');
    console.log('🔍 typeFormData.from_bank_id:', typeFormData.from_bank_id);
    console.log('🔍 typeFormData.to_bank_id:', typeFormData.to_bank_id);

    const finalDepartmentId = typeFormData.department_id === "none" || typeFormData.department_id === "" || typeFormData.department_id === undefined 
      ? null 
      : typeFormData.department_id;

    const dataToSave = {
      company_id: typeFormData.company_id,
      department_id: finalDepartmentId,
      type_name_ar: typeFormData.type_name_ar,
      subtitle_ar: typeFormData.subtitle_ar,
      subtitle_en: typeFormData.subtitle_en,
      type_name_en: typeFormData.type_name_en,
      description: typeFormData.description,
      description_en: typeFormData.description_en,
      from_bank_id: typeFormData.from_bank_id === "" ? null : typeFormData.from_bank_id,
      to_bank_id: typeFormData.to_bank_id === "" ? null : typeFormData.to_bank_id,
      icon: typeFormData.icon,
      display_order: typeFormData.display_order ?? 0,
      request_number_prefix: typeFormData.request_number_prefix,
      request_number_digits: typeFormData.request_number_digits,
      sms_provider_id: typeFormData.sms_provider_id || null,
      automated_confirmation_time_limit_minutes: typeFormData.automated_confirmation_time_limit_minutes || 0,
      requires_invoice_upload_before_accounting: typeFormData.requires_invoice_upload_before_accounting || false,
      invoice_upload_time_limit_minutes: typeFormData.invoice_upload_time_limit_minutes || 0,
      form_fields: typeFormData.form_fields,
      attachments_config: typeFormData.attachments_config,
      is_active: typeFormData.is_active,
      default_currency: typeFormData.default_currency,
      sms_notification_settings: typeFormData.sms_notification_settings
    };

    console.log('🔍 Before save - from_bank_id state:', typeFormData.from_bank_id);
    console.log('🔍 Before save - to_bank_id state:', typeFormData.to_bank_id);
    console.log('📤 Sending from_bank_id:', dataToSave.from_bank_id);
    console.log('📤 Sending to_bank_id:', dataToSave.to_bank_id);

    if (isNew) {
      const result = await createTypeMutation.mutateAsync(dataToSave);
      console.log('✅ Create API response:', result);
    } else {
      console.log('🚀 About to call update mutation for type ID:', type.id);
      const result = await updateTypeMutation.mutateAsync(dataToSave);
      console.log('✅ Update API response:', result);
      console.log('✅ Update API response department_id:', result?.department_id);
    }
  };

  const handleAddNewLevel = async (e) => {
    e.preventDefault();
    
    if (newLevelData.approver_user_ids.length === 0) {
      toast({ title: "خطأ", description: "يجب اختيار معتمد واحد على الأقل", variant: "destructive" });
      return;
    }

    if (newLevelData.is_financial_execution_stage) {
      const hasFinancialStage = approvalSettings.some(s => s.is_financial_execution_stage);
      if (hasFinancialStage) {
        toast({ 
          title: "خطأ", 
          description: "تم تحديد مرحلة التنفيذ المالي مسبقاً في مستوى آخر", 
          variant: "destructive" 
        });
        return;
      }
    }

    if (newLevelData.is_accounting_entry_stage) {
      const hasAccountingStage = approvalSettings.some(s => s.is_accounting_entry_stage);
      if (hasAccountingStage) {
        toast({ 
          title: "خطأ", 
          description: "تم تحديد مرحلة التقييد المحاسبي مسبقاً في مستوى آخر", 
          variant: "destructive" 
        });
        return;
      }
    }

    const maxLevel = approvalSettings.length > 0 ? Math.max(...approvalSettings.map(s => s.level)) : 0;
    const nextLevel = maxLevel + 1;
    
    await createLevelMutation.mutateAsync({
      ...newLevelData,
      level: nextLevel
    });
  };

  const handleUpdateLevelFromDiagram = async (levelId, updates) => {
    if (updates.is_financial_execution_stage) {
      const hasFinancialStage = approvalSettings.some(s => s.id !== levelId && s.is_financial_execution_stage);
      if (hasFinancialStage) {
        toast({ 
          title: "خطأ", 
          description: "تم تحديد مرحلة التنفيذ المالي مسبقاً في مستوى آخر", 
          variant: "destructive" 
        });
        return;
      }
    }

    if (updates.is_accounting_entry_stage) {
      const hasAccountingStage = approvalSettings.some(s => s.id !== levelId && s.is_accounting_entry_stage);
      if (hasAccountingStage) {
        toast({ 
          title: "خطأ", 
          description: "تم تحديد مرحلة التقييد المحاسبي مسبقاً في مستوى آخر", 
          variant: "destructive" 
        });
        return;
      }
    }

    await updateLevelMutation.mutateAsync({
      id: levelId,
      data: updates
    });
  };

  const handleUpdateApproversFromDiagram = async (levelId, approverIds) => {
    const setting = approvalSettings.find(s => s.id === levelId);
    if (setting) {
      await updateLevelMutation.mutateAsync({
        id: levelId,
        data: { ...setting, approver_user_ids: approverIds }
      });
    }
  };

  const handleUpdateRequestTypeFromDiagram = async (updatedType) => {
    await updateTypeMutation.mutateAsync(updatedType);
    setTypeFormData(updatedType);
  };

  const handleApproverSelectionChange = useCallback((ids) => {
    setNewLevelData(prev => ({ ...prev, approver_user_ids: ids }));
  }, []);

  const filteredSMSProviders = typeFormData.company_id
    ? smsProviders.filter(p => p.company_id === typeFormData.company_id && p.is_active !== false)
    : [];

  // Debugging SMS providers
  React.useEffect(() => {
    console.log('🔍 SMS Providers Debug:');
    console.log('Selected Company ID:', typeFormData.company_id);
    console.log('All SMS Providers:', smsProviders);
    console.log('Filtered SMS Providers:', filteredSMSProviders);
    console.log('Total filtered:', filteredSMSProviders.length);
  }, [typeFormData.company_id, smsProviders, filteredSMSProviders]);

  const getCompanyName = (companyId) => companies.find(c => c.id === companyId)?.company_name || '-';
  const activeCompanies = companies.filter(c => c.is_active !== false);

  const filteredDepartments = typeFormData.company_id
    ? departments
        .filter(d => d.company_id === typeFormData.company_id && d.is_active !== false)
        .sort((a, b) => new Date(a.created_date) - new Date(b.created_date))
    : [];

  const previewRequestNumber = () => {
    const company = companies.find(c => c.id === typeFormData.company_id);
    const companyCode = company?.company_code || 'XXX';
    const prefix = typeFormData.request_number_prefix || 'REQ';
    const digits = typeFormData.request_number_digits || 6;
    const example = '1'.padStart(digits, '0');
    return `${companyCode}-${prefix}-${example}`;
  };

  const iconOptions = [
    { value: 'FileText', label: 'ملف نصي', Icon: FileText },
    { value: 'DollarSign', label: 'رمز العملة', Icon: DollarSign },
    { value: 'CreditCard', label: 'بطاقة ائتمان', Icon: CreditCard },
    { value: 'Banknote', label: 'ورقة نقدية', Icon: Banknote },
    { value: 'Receipt', label: 'إيصال', Icon: Receipt },
    { value: 'Wallet', label: 'محفظة', Icon: Wallet },
    { value: 'TrendingUp', label: 'سهم صاعد', Icon: TrendingUp },
    { value: 'Calculator', label: 'آلة حاسبة', Icon: Calculator },
    { value: 'ShoppingCart', label: 'عربة تسوق', Icon: ShoppingCart },
    { value: 'Package', label: 'طرد', Icon: Package },
    { value: 'Truck', label: 'شاحنة', Icon: Truck },
    { value: 'Users', label: 'مستخدمون', Icon: Users },
    { value: 'UserCheck', label: 'موافقة مستخدم', Icon: UserCheck },
    { value: 'ClipboardList', label: 'قائمة', Icon: ClipboardList },
    { value: 'FileCheck', label: 'ملف موافق', Icon: FileCheck },
    { value: 'FolderOpen', label: 'مجلد مفتوح', Icon: FolderOpen },
    { value: 'Archive', label: 'أرشيف', Icon: Archive },
  ];

  const getCurrentIcon = () => {
    const option = iconOptions.find(opt => opt.value === typeFormData.icon);
    return option || iconOptions[0];
  };

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full" dir="rtl">
      <TabsList className="grid w-full grid-cols-5 mb-6">
        <TabsTrigger value="info" className="text-base">معلومات النوع</TabsTrigger>
        <TabsTrigger value="form" className="text-base" disabled={isNew}>
          <FileEdit className="w-4 h-4 ml-2" />
          تصميم النموذج
        </TabsTrigger>
        <TabsTrigger value="levels" className="text-base" disabled={isNew}>
          <Shield className="w-4 h-4 ml-2" />
          مستويات الاعتماد
        </TabsTrigger>
        <TabsTrigger value="quotation-invoice" className="text-base" disabled={isNew}>
          <Upload className="w-4 h-4 ml-2" />
          عرض السعر والفاتورة
        </TabsTrigger>
        <TabsTrigger value="automated-settings" className="text-base" disabled={isNew}>
          <Bell className="w-4 h-4 ml-2" />
          إعدادات الطلبات الآلية
        </TabsTrigger>
      </TabsList>

      <TabsContent value="info">
        <div className="space-y-4 max-h-[calc(100vh-250px)] overflow-y-auto">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="company_id">الشركة *</Label>
              {isNew ? (
                <Select value={typeFormData.company_id} onValueChange={(value) => setTypeFormData(prev => ({ ...prev, company_id: value, department_id: '', sms_provider_id: '' }))}>
                  <SelectTrigger><SelectValue placeholder="اختر الشركة" /></SelectTrigger>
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
              ) : (
                <div className="p-3 bg-gray-50 rounded-lg flex items-center gap-2 text-gray-700">
                  <Building2 className="w-4 h-4" />
                  <span className="font-medium">{getCompanyName(type.company_id)}</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="department_id">القسم</Label>
              <Select 
                value={typeFormData.department_id === null ? "none" : (typeFormData.department_id || "none")}
                onValueChange={(value) => {
                  const newValue = value === "none" ? null : value;
                  setTypeFormData(prev => ({ ...prev, department_id: newValue }));
                }}
                disabled={!typeFormData.company_id}
              >
                <SelectTrigger><SelectValue placeholder={typeFormData.company_id ? "اختر القسم" : "اختر الشركة أولاً"} /></SelectTrigger>
                <SelectContent className="z-[100]" position="popper" sideOffset={5}>
                  <SelectItem value="none">بدون قسم</SelectItem>
                  {filteredDepartments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.department_name_ar}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>الاسم *</Label>
              <Tabs defaultValue="ar" dir="rtl">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="ar">عربي</TabsTrigger>
                  <TabsTrigger value="en">English</TabsTrigger>
                </TabsList>
                <TabsContent value="ar">
                  <Input 
                    value={typeFormData.type_name_ar} 
                    onChange={(e) => setTypeFormData(prev => ({ ...prev, type_name_ar: e.target.value }))} 
                    placeholder="اسم نوع الموافقة بالعربية"
                    required 
                    dir="rtl"
                  />
                </TabsContent>
                <TabsContent value="en">
                  <Input 
                    value={typeFormData.type_name_en} 
                    onChange={(e) => setTypeFormData(prev => ({ ...prev, type_name_en: e.target.value }))} 
                    placeholder="Request Type Name in English"
                    dir="ltr"
                  />
                </TabsContent>
              </Tabs>
            </div>
            <div className="space-y-2">
              <Label>العنوان الفرعي</Label>
              <Tabs defaultValue="ar" dir="rtl">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="ar">عربي</TabsTrigger>
                  <TabsTrigger value="en">English</TabsTrigger>
                </TabsList>
                <TabsContent value="ar">
                  <Input 
                    value={typeFormData.subtitle_ar} 
                    onChange={(e) => setTypeFormData(prev => ({ ...prev, subtitle_ar: e.target.value }))} 
                    placeholder="عنوان فرعي بالعربية (اختياري)"
                    dir="rtl"
                  />
                </TabsContent>
                <TabsContent value="en">
                  <Input 
                    value={typeFormData.subtitle_en || ''} 
                    onChange={(e) => setTypeFormData(prev => ({ ...prev, subtitle_en: e.target.value }))} 
                    placeholder="Subtitle in English (optional)"
                    dir="ltr"
                  />
                </TabsContent>
              </Tabs>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="from_bank_id">من حساب بنكي</Label>
              <Select 
                value={typeFormData.from_bank_id === null || typeFormData.from_bank_id === "" ? "none" : typeFormData.from_bank_id} 
                onValueChange={(value) => setTypeFormData(prev => ({ ...prev, from_bank_id: value === "none" ? "" : value }))}
                disabled={!typeFormData.company_id}
              >
                <SelectTrigger><SelectValue placeholder={typeFormData.company_id ? "اختر البنك" : "اختر الشركة أولاً"} /></SelectTrigger>
                <SelectContent>
                   <SelectItem value="none">بدون تحديد</SelectItem>
                   {banks
                     .filter(b => b.company_id === typeFormData.company_id && b.is_active !== false)
                     .sort((a, b) => new Date(a.created_date) - new Date(b.created_date))
                     .map((bank) => (
                       <SelectItem key={bank.id} value={bank.id}>
                         {bank.bank_name_ar}
                       </SelectItem>
                     ))}
                   <SelectItem value="jihatu_alsarf">جهة الصرف</SelectItem>
                 </SelectContent>
                </Select>
                </div>

                <div className="space-y-2">
                <Label htmlFor="to_bank_id">إلى حساب بنكي</Label>
                <Select 
                 value={typeFormData.to_bank_id === null || typeFormData.to_bank_id === "" ? "none" : typeFormData.to_bank_id} 
                 onValueChange={(value) => setTypeFormData(prev => ({ ...prev, to_bank_id: value === "none" ? "" : value }))}
                 disabled={!typeFormData.company_id}
                >
                 <SelectTrigger><SelectValue placeholder={typeFormData.company_id ? "اختر البنك" : "اختر الشركة أولاً"} /></SelectTrigger>
                 <SelectContent>
                   <SelectItem value="none">بدون تحديد</SelectItem>
                   {banks
                     .filter(b => b.company_id === typeFormData.company_id && b.is_active !== false)
                     .sort((a, b) => new Date(a.created_date) - new Date(b.created_date))
                     .map((bank) => (
                       <SelectItem key={bank.id} value={bank.id}>
                         {bank.bank_name_ar}
                       </SelectItem>
                     ))}
                   <SelectItem value="jihatu_alsarf">جهة الصرف</SelectItem>
                 </SelectContent>
              </Select>
            </div>
          </div>

          <Card className={`border-2 ${prefixError ? 'border-red-300 bg-red-50' : 'border-indigo-200 bg-gradient-to-br from-indigo-50 to-blue-50'}`}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Hash className="w-4 h-4 text-indigo-600" />
                تنسيق رقم الطلب
              </CardTitle>
              <CardDescription className="text-xs">
                حدد كيف سيتم توليد أرقام الطلبات لهذا النوع
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {prefixError && (
                <Alert className="border-red-400 bg-red-50">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <AlertDescription className="text-red-800 font-semibold">
                    {prefixError}
                  </AlertDescription>
                </Alert>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="request_number_prefix" className="text-sm">
                    البادئة (Prefix) *
                  </Label>
                  <Input 
                    id="request_number_prefix" 
                    value={typeFormData.request_number_prefix} 
                    onChange={(e) => setTypeFormData(prev => ({ ...prev, request_number_prefix: e.target.value.toUpperCase() }))} 
                    placeholder="REQ"
                    maxLength={10}
                    className={`font-mono ${prefixError ? 'border-red-500 focus:border-red-500' : ''}`}
                  />
                  <p className="text-xs text-gray-600">مثال: REQ, INV, PO, PAY (يجب أن تكون فريدة داخل الشركة)</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="request_number_digits" className="text-sm">
                    عدد الخانات
                  </Label>
                  <Input 
                    id="request_number_digits" 
                    type="number"
                    min={3}
                    max={10}
                    value={typeFormData.request_number_digits} 
                    onChange={(e) => setTypeFormData(prev => ({ ...prev, request_number_digits: parseInt(e.target.value) || 6 }))} 
                    className="font-mono"
                  />
                  <p className="text-xs text-gray-600">من 3 إلى 10 خانات</p>
                </div>
              </div>

              <div className="bg-white rounded-lg p-4 border-2 border-indigo-300">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">معاينة شكل الرقم:</span>
                  <Badge className="bg-indigo-600 text-white font-mono text-base px-4 py-1">
                    {previewRequestNumber()}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-2">
            <Label htmlFor="sms_provider_id">اسم المرسل للإشعارات</Label>
            <Select value={typeFormData.sms_provider_id} onValueChange={(value) => setTypeFormData(prev => ({ ...prev, sms_provider_id: value }))} disabled={!typeFormData.company_id}>
              <SelectTrigger><SelectValue placeholder={typeFormData.company_id ? "اختر اسم المرسل" : "اختر الشركة أولاً"} /></SelectTrigger>
              <SelectContent>
                <SelectItem value={null}>بدون إشعارات SMS</SelectItem>
                {filteredSMSProviders.map((provider) => (
                  <SelectItem key={provider.id} value={provider.id}>
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4" />
                      {provider.connection_name} - {provider.sender_name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="icon">الأيقونة</Label>
              <Select 
                value={typeFormData.icon || "FileText"} 
                onValueChange={(value) => setTypeFormData(prev => ({ ...prev, icon: value }))}
              >
                <SelectTrigger>
                  <SelectValue>
                    <div className="flex items-center gap-2">
                      {React.createElement(getCurrentIcon().Icon, { className: "w-4 h-4" })}
                      <span>{getCurrentIcon().label}</span>
                    </div>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {iconOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      <div className="flex items-center gap-2">
                        <option.Icon className="w-4 h-4" />
                        <span>{option.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="display_order">ترتيب العرض</Label>
              <Input
                id="display_order"
                type="number"
                value={typeFormData.display_order ?? 0}
                onChange={(e) =>
                  setTypeFormData(prev => ({ ...prev, display_order: parseFloat(e.target.value) || 0 }))
                }
                placeholder="0"
                className="text-right"
              />
              <p className="text-xs text-gray-500">الأقل يظهر أولاً</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label>الوصف</Label>
            <Tabs defaultValue="ar" dir="rtl">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="ar">عربي</TabsTrigger>
                <TabsTrigger value="en">English</TabsTrigger>
              </TabsList>
              <TabsContent value="ar">
                <Textarea 
                  value={typeFormData.description} 
                  onChange={(e) => setTypeFormData(prev => ({ ...prev, description: e.target.value }))} 
                  placeholder="وصف نوع الموافقة بالعربية"
                  rows={3}
                  dir="rtl"
                />
              </TabsContent>
              <TabsContent value="en">
                <Textarea 
                  value={typeFormData.description_en || ''} 
                  onChange={(e) => setTypeFormData(prev => ({ ...prev, description_en: e.target.value }))} 
                  placeholder="Request Type Description in English"
                  rows={3}
                  dir="ltr"
                />
              </TabsContent>
            </Tabs>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
            <Button 
              onClick={handleSaveType} 
              disabled={!typeFormData.company_id || !typeFormData.type_name_ar || !!prefixError || updateTypeMutation.isPending || createTypeMutation.isPending} 
              className="bg-gradient-to-r from-blue-600 to-blue-700"
            >
              {updateTypeMutation.isPending || createTypeMutation.isPending ? 'جاري الحفظ...' : (isNew ? 'إنشاء' : 'حفظ التغييرات')}
            </Button>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="form">
        <FormBuilder fields={typeFormData.form_fields} onChange={(fields) => setTypeFormData(prev => ({ ...prev, form_fields: fields }))} attachments={typeFormData.attachments_config} onAttachmentsChange={(attachments) => setTypeFormData(prev => ({ ...prev, attachments_config: attachments }))} />
        <div className="flex justify-end gap-2 pt-6 mt-6 border-t">
          <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
          <Button onClick={handleSaveType} disabled={updateTypeMutation.isPending} className="bg-gradient-to-r from-blue-600 to-blue-700">
            {updateTypeMutation.isPending ? 'جاري الحفظ...' : 'حفظ النموذج'}
          </Button>
        </div>
      </TabsContent>

      <TabsContent value="levels">
        <div className="space-y-6">
          <Alert className="border-green-300 bg-green-50">
            <Bell className="h-5 w-5 text-green-600" />
            <AlertDescription>
              <div className="font-bold text-green-900 mb-2">✨ تهيئة تفاعلية</div>
              <div className="text-sm text-green-800">
                انقر على أي عنصر في الرسم البياني أدناه لتعديله مباشرة - بدون فتح نوافذ معقدة!
              </div>
            </AlertDescription>
          </Alert>

          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-semibold">مسار الاعتماد التفاعلي</h3>
              <p className="text-sm text-gray-600">اضغط على العناصر للتعديل مباشرة</p>
            </div>
            <Button onClick={() => { resetNewLevelForm(); setShowAddLevelDialog(true); }} className="bg-gradient-to-r from-green-600 to-green-700">
              <Plus className="w-4 h-4 ml-2" />
              إضافة مستوى
            </Button>
          </div>

          {settingsLoading ? (
            <div className="text-center py-12 text-gray-500"><p>جاري التحميل...</p></div>
          ) : approvalSettings.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl border-2 border-dashed border-gray-300">
              <Shield className="w-16 h-16 mx-auto mb-4 text-gray-300" />
              <h3 className="font-bold text-gray-900 mb-2 text-lg">
                لم يتم إضافة مستويات اعتماد بعد
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                ابدأ بإضافة مستوى اعتماد لرؤية مسار العمل التفاعلي
              </p>
              <Button onClick={() => { resetNewLevelForm(); setShowAddLevelDialog(true); }} className="bg-gradient-to-r from-green-600 to-green-700">
                <Plus className="w-4 h-4 ml-2" />
                إضافة مستوى الآن
              </Button>
            </div>
          ) : (
            <ConfigurationFlowDiagram 
              approvalSettings={approvalSettings}
              users={users}
              requestType={typeFormData}
              onUpdateLevel={handleUpdateLevelFromDiagram}
              onUpdateApprovers={handleUpdateApproversFromDiagram}
              onUpdateRequestType={handleUpdateRequestTypeFromDiagram}
            />
          )}
        </div>
      </TabsContent>

      <TabsContent value="quotation-invoice">
        <div className="space-y-6 max-h-[calc(100vh-250px)] overflow-y-auto">
          <Alert className="border-purple-300 bg-purple-50">
            <Upload className="h-5 w-5 text-purple-600" />
            <AlertDescription>
              <div className="font-bold text-purple-900 mb-2">📄 إعدادات عرض السعر والفاتورة</div>
              <div className="text-sm text-purple-800">
                تحكم في متطلبات رفع الفاتورة النهائية بعد التنفيذ المالي
              </div>
            </AlertDescription>
          </Alert>

          <Card className="border-2 border-purple-200 bg-gradient-to-r from-purple-50 to-pink-50">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <CardTitle className="text-base font-semibold">
                    ارفاق الفاتورة (في حالة وجود عرض سعر أولاً)
                  </CardTitle>
                  <CardDescription className="text-xs mt-1">
                    يتطلب رفع الفاتورة النهائية بعد التنفيذ المالي وقبل التقييد المحاسبي
                  </CardDescription>
                </div>
                <Switch
                  id="requires_invoice_upload"
                  checked={typeFormData.requires_invoice_upload_before_accounting}
                  onCheckedChange={(checked) => setTypeFormData(prev => ({ ...prev, requires_invoice_upload_before_accounting: checked }))}
                />
              </div>
            </CardHeader>
            
            {typeFormData.requires_invoice_upload_before_accounting && (
              <CardContent>
                <div className="space-y-2">
                  <Label htmlFor="invoice_upload_time_limit" className="text-sm font-semibold flex items-center gap-2">
                    <Clock className="w-4 h-4 text-purple-600" />
                    الحد الزمني لرفع الفاتورة
                  </Label>
                  <Input 
                    id="invoice_upload_time_limit" 
                    type="number" 
                    min="0" 
                    value={typeFormData.invoice_upload_time_limit_minutes || 0} 
                    onChange={(e) => setTypeFormData(prev => ({ ...prev, invoice_upload_time_limit_minutes: parseInt(e.target.value) || 0 }))} 
                    placeholder="مثال: 1440 (يوم واحد)"
                    className="font-mono"
                  />
                  <p className="text-xs text-gray-600">
                    0 = بدون حد زمني | 60 = ساعة | 1440 = يوم | 2880 = يومين
                  </p>
                  {(typeFormData.invoice_upload_time_limit_minutes || 0) > 0 && (
                    <div className="bg-white rounded p-2 border border-purple-300 mt-2">
                      <p className="text-xs text-purple-800">
                        ⏱️ المدة المحددة: <strong>{Math.floor((typeFormData.invoice_upload_time_limit_minutes || 0) / 1440)} يوم {Math.floor(((typeFormData.invoice_upload_time_limit_minutes || 0) % 1440) / 60)} ساعة</strong>
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            )}
          </Card>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
            <Button onClick={handleSaveType} disabled={updateTypeMutation.isPending} className="bg-gradient-to-r from-blue-600 to-blue-700">
              {updateTypeMutation.isPending ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
            </Button>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="automated-settings">
        <div className="space-y-6">
          <Alert className="border-blue-300 bg-blue-50">
            <Bell className="h-5 w-5 text-blue-600" />
            <AlertDescription>
              <div className="font-bold text-blue-900 mb-2">📱 إعدادات الطلبات الآلية</div>
              <div className="text-sm text-blue-800">
                حدد الحد الزمني لتأكيد الطلبات الآلية وإعدادات الإشعارات
              </div>
            </AlertDescription>
          </Alert>

          <Card className="border-2 border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-4 h-4 text-orange-600" />
                الحد الزمني لتأكيد الطلب الآلي
              </CardTitle>
              <CardDescription className="text-xs">
                المدة المسموح بها للمسؤول لتأكيد الطلب الآلي وإرساله للاعتماد (بالدقائق)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Label htmlFor="automated_confirmation_time_limit">المدة بالدقائق</Label>
                <Input 
                  id="automated_confirmation_time_limit" 
                  type="number" 
                  min="0" 
                  value={typeFormData.automated_confirmation_time_limit_minutes || 0} 
                  onChange={(e) => setTypeFormData(prev => ({ ...prev, automated_confirmation_time_limit_minutes: parseInt(e.target.value) || 0 }))} 
                  placeholder="مثال: 1440 (يوم واحد)"
                  className="font-mono"
                />
                <p className="text-xs text-gray-600">
                  0 = بدون حد زمني | 60 = ساعة | 1440 = يوم | 2880 = يومين
                </p>
                {(typeFormData.automated_confirmation_time_limit_minutes || 0) > 0 && (
                  <div className="bg-white rounded p-2 border border-orange-300 mt-2">
                    <p className="text-xs text-orange-800">
                      ⏱️ المدة المحددة: <strong>{Math.floor((typeFormData.automated_confirmation_time_limit_minutes || 0) / 1440)} يوم {Math.floor(((typeFormData.automated_confirmation_time_limit_minutes || 0) % 1440) / 60)} ساعة</strong>
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-indigo-200">
            <CardHeader>
              <CardTitle className="text-base">إعدادات الإشعار عند توليد طلب آلي</CardTitle>
              <CardDescription className="text-xs">
                يتم إرسال إشعار للمسؤول المختار من قائمة "المسؤولون عن التأكيد" في القالب الآلي
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border-2 border-green-300 space-y-3">
                <div>
                  <Label htmlFor="enable_automated_sms" className="text-base font-semibold flex items-center gap-2">
                    تفعيل إرسال إشعار SMS
                    <span className="text-red-500">*</span>
                  </Label>
                  <p className="text-xs text-gray-600 mt-1">
                    عند التوليد التلقائي، سيصل إشعار للمسؤول المختار
                  </p>
                </div>
                <Select
                  value={
                    typeFormData.sms_notification_settings?.on_automated_request_generated?.enabled === undefined || 
                    typeFormData.sms_notification_settings?.on_automated_request_generated?.enabled === null
                      ? "" 
                      : typeFormData.sms_notification_settings.on_automated_request_generated.enabled.toString()
                  }
                  onValueChange={(value) => {
                    setTypeFormData(prev => ({
                      ...prev,
                      sms_notification_settings: {
                        ...prev.sms_notification_settings,
                        on_automated_request_generated: {
                          ...prev.sms_notification_settings?.on_automated_request_generated,
                          enabled: value === "" ? null : value === "true",
                          notify_assigned_users: true
                        }
                      }
                    }));
                  }}
                >
                  <SelectTrigger className={`w-full ${
                    typeFormData.sms_notification_settings?.on_automated_request_generated?.enabled === undefined || 
                    typeFormData.sms_notification_settings?.on_automated_request_generated?.enabled === null
                      ? 'border-amber-500 bg-amber-50' 
                      : ''
                  }`}>
                    <SelectValue placeholder="يجب التحديد - اختر حالة الإرسال" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={null}>
                      <span className="flex items-center gap-2 text-amber-600">
                        <AlertCircle className="w-4 h-4" />
                        يجب التحديد
                      </span>
                    </SelectItem>
                    <SelectItem value="true">
                      <span className="text-green-600 font-semibold">✓ مفعل</span>
                    </SelectItem>
                    <SelectItem value="false">
                      <span className="text-red-600 font-semibold">✕ غير مفعل</span>
                    </SelectItem>
                  </SelectContent>
                </Select>
                {(typeFormData.sms_notification_settings?.on_automated_request_generated?.enabled === undefined || 
                  typeFormData.sms_notification_settings?.on_automated_request_generated?.enabled === null) && (
                  <p className="text-xs text-amber-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    يرجى اختيار حالة إرسال الإشعار قبل الحفظ
                  </p>
                )}
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="automated_sms_template_fixed" className="text-sm font-semibold">نص الإشعار للطلبات الآلية الثابتة</Label>
                  <p className="text-xs text-gray-600">يُرسل عند توليد طلب آلي من نوع "ثابت" - المبلغ والمرفقات محددة مسبقاً</p>
                  <Textarea
                    id="automated_sms_template_fixed"
                    value={
                      typeFormData.sms_notification_settings?.on_automated_request_generated?.template_fixed_ar || 
                      defaultTemplates[0]?.template_on_automated_request_generated_fixed || 
                      "مرحباً {{user_name}}، تم توليد طلب آلي ثابت رقم {{request_number}} من نوع {{request_type}} بمبلغ {{amount}} ريال. الطلب جاهز للإرسال للاعتماد مباشرة."
                    }
                    onChange={(e) => {
                      setTypeFormData(prev => ({
                        ...prev,
                        sms_notification_settings: {
                          ...prev.sms_notification_settings,
                          on_automated_request_generated: {
                            ...prev.sms_notification_settings?.on_automated_request_generated,
                            enabled: prev.sms_notification_settings?.on_automated_request_generated?.enabled || false,
                            notify_assigned_users: true,
                            template_fixed_ar: e.target.value
                          }
                        }
                      }));
                    }}
                    rows={3}
                    className="font-medium"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="automated_sms_template_variable" className="text-sm font-semibold">نص الإشعار للطلبات الآلية المتغيرة</Label>
                  <p className="text-xs text-gray-600">يُرسل عند توليد طلب آلي من نوع "متغير" - يحتاج إدخال يدوي للمبلغ والمرفقات</p>
                  <Textarea
                    id="automated_sms_template_variable"
                    value={
                      typeFormData.sms_notification_settings?.on_automated_request_generated?.template_variable_ar || 
                      defaultTemplates[0]?.template_on_automated_request_generated_variable || 
                      "مرحباً {{user_name}}، تم توليد طلب آلي متغير رقم {{request_number}} من نوع {{request_type}}. يرجى مراجعة البيانات وتعبئة المبلغ والمرفقات قبل إرساله للاعتماد."
                    }
                    onChange={(e) => {
                      setTypeFormData(prev => ({
                        ...prev,
                        sms_notification_settings: {
                          ...prev.sms_notification_settings,
                          on_automated_request_generated: {
                            ...prev.sms_notification_settings?.on_automated_request_generated,
                            enabled: prev.sms_notification_settings?.on_automated_request_generated?.enabled || false,
                            notify_assigned_users: true,
                            template_variable_ar: e.target.value
                          }
                        }
                      }));
                    }}
                    rows={3}
                    className="font-medium"
                  />
                </div>
              </div>

              <Card className="bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">المتغيرات المتاحة</CardTitle>
                  <CardDescription className="text-xs">
                    يمكنك استخدام هذه المتغيرات في نص الإشعار
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <Badge variant="outline" className="justify-start">
                      {'{{user_name}}'} - اسم المسؤول
                    </Badge>
                    <Badge variant="outline" className="justify-start">
                      {'{{request_number}}'} - رقم الطلب
                    </Badge>
                    <Badge variant="outline" className="justify-start">
                      {'{{request_type}}'} - نوع الطلب
                    </Badge>
                    <Badge variant="outline" className="justify-start">
                      {'{{amount}}'} - المبلغ
                    </Badge>
                    <Badge variant="outline" className="justify-start">
                      {'{{creator_name}}'} - منشئ القالب
                    </Badge>
                    <Badge variant="outline" className="justify-start">
                      {'{{template_name}}'} - اسم القالب
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
            <Button onClick={handleSaveType} disabled={updateTypeMutation.isPending} className="bg-gradient-to-r from-blue-600 to-blue-700">
              {updateTypeMutation.isPending ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
            </Button>
          </div>
        </div>
      </TabsContent>

      <Dialog open={showAddLevelDialog} onOpenChange={setShowAddLevelDialog}>
        <DialogContent dir="rtl" className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              إضافة مستوى اعتماد جديد
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddNewLevel} className="flex flex-col flex-1 overflow-hidden">
            <div className="space-y-4 py-4 overflow-y-auto flex-1">
              <Alert className="border-blue-300 bg-blue-50">
                <AlertCircle className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-800 text-sm">
                  بعد الإضافة، يمكنك تعديل كل الإعدادات (الإشعارات، القوالب) مباشرة من الرسم البياني
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Label className="text-base font-bold">اختيار المعتمدين *</Label>
                <ApproversSelector
                  users={users}
                  selectedApproverIds={newLevelData.approver_user_ids}
                  onSelectionChange={handleApproverSelectionChange}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="level_description">الوصف</Label>
                  <Input 
                    id="level_description" 
                    value={newLevelData.description} 
                    onChange={(e) => setNewLevelData(prev => ({ ...prev, description: e.target.value }))} 
                    placeholder="مثال: موافقة مدير القسم" 
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="amount_threshold">الحد الأدنى للمبلغ (ريال)</Label>
                  <Input 
                    id="amount_threshold" 
                    type="number" 
                    min="0" 
                    step="0.01" 
                    value={newLevelData.amount_threshold} 
                    onChange={(e) => setNewLevelData(prev => ({ ...prev, amount_threshold: parseFloat(e.target.value) || 0 }))} 
                    placeholder="0 = جميع المبالغ" 
                  />
                </div>
              </div>

              <Card className="border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600" />
                    الحد الزمني للاعتماد
                  </CardTitle>
                  <CardDescription className="text-xs">
                    حدد المدة المتوقعة لإتمام هذا المستوى (اختياري)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Label htmlFor="time_limit_minutes">المدة بالدقائق</Label>
                    <Input 
                      id="time_limit_minutes" 
                      type="number" 
                      min="0" 
                      value={newLevelData.time_limit_minutes} 
                      onChange={(e) => setNewLevelData(prev => ({ ...prev, time_limit_minutes: parseInt(e.target.value) || 0 }))} 
                      placeholder="مثال: 1440 (يوم واحد)"
                      className="font-mono"
                    />
                    <p className="text-xs text-gray-600">
                      0 = بدون حد زمني | 60 = ساعة | 1440 = يوم | 2880 = يومين
                    </p>
                    {newLevelData.time_limit_minutes > 0 && (
                      <div className="bg-white rounded p-2 border border-amber-300 mt-2">
                        <p className="text-xs text-amber-800">
                          ⏱️ المدة المحددة: <strong>{Math.floor(newLevelData.time_limit_minutes / 1440)} يوم {Math.floor((newLevelData.time_limit_minutes % 1440) / 60)} ساعة</strong>
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-pink-50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">المراحل التنفيذية</CardTitle>
                  <CardDescription className="text-xs">
                    يمكن تفعيل مرحلة واحدة فقط من كل نوع في جميع المستويات
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-white rounded-lg border">
                    <div className="flex-1">
                      <Label htmlFor="is_financial_execution_stage" className="text-sm font-semibold cursor-pointer">
                        مرحلة التنفيذ المالي
                      </Label>
                      <p className="text-xs text-gray-600 mt-1">
                        سيظهر زر "تم التنفيذ المالي" للمعتمدين في هذا المستوى
                      </p>
                    </div>
                    <Switch
                      id="is_financial_execution_stage"
                      checked={newLevelData.is_financial_execution_stage}
                      onCheckedChange={(checked) => setNewLevelData(prev => ({ ...prev, is_financial_execution_stage: checked }))}
                      disabled={approvalSettings.some(s => s.is_financial_execution_stage)}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 bg-white rounded-lg border">
                    <div className="flex-1">
                      <Label htmlFor="is_accounting_entry_stage" className="text-sm font-semibold cursor-pointer">
                        مرحلة التقييد المحاسبي
                      </Label>
                      <p className="text-xs text-gray-600 mt-1">
                        سيظهر زر "تم التقييد المحاسبي" مع حقل رقم السند
                      </p>
                    </div>
                    <Switch
                      id="is_accounting_entry_stage"
                      checked={newLevelData.is_accounting_entry_stage}
                      onCheckedChange={(checked) => setNewLevelData(prev => ({ ...prev, is_accounting_entry_stage: checked }))}
                      disabled={approvalSettings.some(s => s.is_accounting_entry_stage)}
                    />
                  </div>

                  {approvalSettings.some(s => s.is_financial_execution_stage) && (
                    <Alert className="border-amber-300 bg-amber-50">
                      <AlertCircle className="h-4 w-4 text-amber-600" />
                      <AlertDescription className="text-amber-800 text-xs">
                        مرحلة التنفيذ المالي محددة مسبقاً في مستوى آخر
                      </AlertDescription>
                    </Alert>
                  )}

                  {approvalSettings.some(s => s.is_accounting_entry_stage) && (
                    <Alert className="border-amber-300 bg-amber-50">
                      <AlertCircle className="h-4 w-4 text-amber-600" />
                      <AlertDescription className="text-amber-800 text-xs">
                        مرحلة التقييد المحاسبي محددة مسبقاً في مستوى آخر
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>
            </div>
            
            <DialogFooter className="gap-2 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => setShowAddLevelDialog(false)}>
                إلغاء
              </Button>
              <Button 
                type="submit" 
                disabled={newLevelData.approver_user_ids.length === 0 || createLevelMutation.isPending} 
                className="bg-gradient-to-r from-blue-600 to-blue-700"
              >
                {createLevelMutation.isPending ? 'جاري الإضافة...' : 'إضافة المستوى'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Tabs>
  );
}