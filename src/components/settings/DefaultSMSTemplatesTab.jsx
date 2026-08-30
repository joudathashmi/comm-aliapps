import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/use-toast";
import { Save, Info, MessageSquare, AlertCircle } from "lucide-react";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function DefaultSMSTemplatesTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [hasViewPermission, setHasViewPermission] = useState(false);
  const [hasEditPermission, setHasEditPermission] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['default-sms-templates'],
    queryFn: () => base44.entities.DefaultSMSTemplates.list(),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-for-permissions'],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke('getAllUsers');
        return response.data?.users || [];
      } catch (error) {
        return [];
      }
    },
  });

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ['permission-groups'],
    queryFn: () => base44.entities.PermissionGroup.list(),
  });

  React.useEffect(() => {
    const checkPermission = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);

        if (user.role === 'admin') {
          setHasViewPermission(true);
          return;
        }

        const currentUserData = allUsers.find(u => u.id === user.id);
        if (!currentUserData) {
          setHasViewPermission(false);
          return;
        }

        const userGroupIds = currentUserData.permission_group_ids || [];
        let canView = false;
        let canEdit = false;

        for (const groupId of userGroupIds) {
          const group = permissionGroups.find(g => g.id === groupId && g.is_active);
          if (group?.permissions?.sms_templates_view === true) canView = true;
          if (group?.permissions?.sms_templates_edit === true) canEdit = true;
        }

        setHasViewPermission(canView);
        setHasEditPermission(canEdit);
      } catch (error) {
        console.error('Error checking permission:', error);
        setHasViewPermission(false);
      }
    };

    if (allUsers.length > 0 && permissionGroups.length > 0) {
      checkPermission();
    }
  }, [allUsers, permissionGroups]);

  const defaultTemplate = templates[0] || {};
  
  const [formData, setFormData] = useState({
    template_on_request_created_to_creator: defaultTemplate.template_on_request_created_to_creator || "تم استلام طلبك رقم {{request_number}} بنجاح وهو قيد المراجعة. المبلغ: {{amount}} ريال.",
    template_to_approver_on_arrival: defaultTemplate.template_to_approver_on_arrival || "مرحباً {{approver_name}}، لديك طلب رقم {{request_number}} بمبلغ {{amount}} ريال من {{creator_name}} يحتاج موافقتك.",
    template_to_creator_on_approve: defaultTemplate.template_to_creator_on_approve || "تم اعتماد طلبك رقم {{request_number}} من المستوى {{level}} بواسطة {{approver_name}}.",
    template_to_creator_on_reject: defaultTemplate.template_to_creator_on_reject || "تم رفض طلبك رقم {{request_number}} من قبل {{approver_name}}. السبب: {{comment}}",
    template_on_return_to_creator: defaultTemplate.template_on_return_to_creator || "تم إرجاع طلبك رقم {{request_number}} للتعديل بواسطة {{approver_name}} بسبب: {{comment}}",
    template_on_return_to_approvers: defaultTemplate.template_on_return_to_approvers || "الطلب رقم {{request_number}} الذي وافقت عليه تم إرجاعه للتعديل بواسطة {{approver_name}} بسبب: {{comment}}",
    template_on_resubmission_to_creator: defaultTemplate.template_on_resubmission_to_creator || "تم إعادة إرسال طلبك رقم {{request_number}} بنجاح بعد التعديل. المبلغ: {{amount}} ريال.",
    template_on_resubmission_to_approver: defaultTemplate.template_on_resubmission_to_approver || "مرحباً {{approver_name}}، تم إعادة إرسال الطلب رقم {{request_number}} من {{creator_name}} (مبلغ: {{amount}} ريال) بعد التعديل، ويحتاج موافقتك.",
    template_on_automated_request_generated_fixed: defaultTemplate.template_on_automated_request_generated_fixed || "مرحباً {{user_name}}، تم توليد طلب آلي ثابت رقم {{request_number}} من نوع {{request_type}} بمبلغ {{amount}} ريال. الطلب جاهز للإرسال للاعتماد مباشرة.",
    template_on_automated_request_generated_variable: defaultTemplate.template_on_automated_request_generated_variable || "مرحباً {{user_name}}، تم توليد طلب آلي متغير رقم {{request_number}} من نوع {{request_type}}. يرجى مراجعة البيانات وتعبئة المبلغ والمرفقات قبل إرساله للاعتماد."
  });

  React.useEffect(() => {
    if (defaultTemplate && defaultTemplate.id) {
      setFormData({
        template_on_request_created_to_creator: defaultTemplate.template_on_request_created_to_creator || formData.template_on_request_created_to_creator,
        template_to_approver_on_arrival: defaultTemplate.template_to_approver_on_arrival || formData.template_to_approver_on_arrival,
        template_to_creator_on_approve: defaultTemplate.template_to_creator_on_approve || formData.template_to_creator_on_approve,
        template_to_creator_on_reject: defaultTemplate.template_to_creator_on_reject || formData.template_to_creator_on_reject,
        template_on_return_to_creator: defaultTemplate.template_on_return_to_creator || formData.template_on_return_to_creator,
        template_on_return_to_approvers: defaultTemplate.template_on_return_to_approvers || formData.template_on_return_to_approvers,
        template_on_resubmission_to_creator: defaultTemplate.template_on_resubmission_to_creator || formData.template_on_resubmission_to_creator,
        template_on_resubmission_to_approver: defaultTemplate.template_on_resubmission_to_approver || formData.template_on_resubmission_to_approver,
        template_on_automated_request_generated_fixed: defaultTemplate.template_on_automated_request_generated_fixed || formData.template_on_automated_request_generated_fixed,
        template_on_automated_request_generated_variable: defaultTemplate.template_on_automated_request_generated_variable || formData.template_on_automated_request_generated_variable
      });
    }
  }, [defaultTemplate]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (defaultTemplate.id) {
        return base44.entities.DefaultSMSTemplates.update(defaultTemplate.id, formData);
      } else {
        return base44.entities.DefaultSMSTemplates.create({
          template_name: "النصوص الافتراضية",
          ...formData,
          is_active: true
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['default-sms-templates'] });
      toast({ 
        title: "✓ تم الحفظ", 
        description: "تم حفظ النصوص الافتراضية بنجاح" 
      });
    },
    onError: (error) => {
      toast({ 
        title: "❌ خطأ", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // استقبال events من Layout
  React.useEffect(() => {
    const handleSearch = (e) => setSearchQuery(e.detail);

    window.addEventListener('approvalsSearch', handleSearch);

    return () => {
      window.removeEventListener('approvalsSearch', handleSearch);
    };
  }, []);

  // إرسال event للـ Layout عند mount وتحديث الأزرار
  React.useEffect(() => {
    const container = document.getElementById('approvals-settings-buttons-container');
    if (!container) return;

    if (hasEditPermission || currentUser?.role === 'admin') {
      // إنشاء زر الحفظ
      const buttonsHTML = `
        <button id="save-sms-templates-btn" class="btn-primary text-white h-10 shadow-lg inline-flex items-center justify-center px-4 py-2 rounded-lg font-medium">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ml-2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
          حفظ التغييرات
        </button>
      `;
      
      container.innerHTML = buttonsHTML;

      // إضافة event listener
      const saveBtn = document.getElementById('save-sms-templates-btn');
      if (saveBtn) {
        saveBtn.onclick = () => saveMutation.mutate();
      }
    } else {
      container.innerHTML = '';
    }

    return () => {
      container.innerHTML = '';
    };
  }, [hasEditPermission, currentUser]);

  if (isLoading) {
    return (
      <div className="space-y-6" dir="rtl">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!hasViewPermission && currentUser?.role !== 'admin') {
    return (
      <div className="text-center py-16" dir="rtl">
        <MessageSquare className="w-16 h-16 mx-auto text-gray-300 mb-4" />
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          غير مصرح بالعرض
        </h3>
        <p className="text-gray-600">
          ليس لديك صلاحية عرض نصوص الإشعارات
        </p>
      </div>
    );
  }

  const templateFields = [
    {
      key: 'template_on_request_created_to_creator',
      label: 'إشعار المنشئ عند إنشاء الطلب',
      description: 'الرسالة التي تُرسل للمنشئ عند إنشاء طلب جديد',
      variables: '{{request_number}}, {{amount}}, {{creator_name}}'
    },
    {
      key: 'template_to_approver_on_arrival',
      label: 'إشعار الوصول للمعتمد',
      description: 'الرسالة التي تُرسل للمعتمد عندما يصل إليه الطلب',
      variables: '{{approver_name}}, {{request_number}}, {{amount}}, {{creator_name}}'
    },
    {
      key: 'template_to_creator_on_approve',
      label: 'إشعار المنشئ عند الموافقة',
      description: 'الرسالة التي تُرسل للمنشئ عند اعتماد الطلب',
      variables: '{{request_number}}, {{level}}, {{approver_name}}'
    },
    {
      key: 'template_to_creator_on_reject',
      label: 'إشعار المنشئ عند الرفض',
      description: 'الرسالة التي تُرسل للمنشئ عند رفض الطلب',
      variables: '{{request_number}}, {{approver_name}}, {{comment}}'
    },
    {
      key: 'template_on_return_to_creator',
      label: 'إشعار الإرجاع للمنشئ',
      description: 'الرسالة التي تُرسل للمنشئ عند إرجاع الطلب للتعديل',
      variables: '{{request_number}}, {{approver_name}}, {{comment}}'
    },
    {
      key: 'template_on_return_to_approvers',
      label: 'إشعار الإرجاع للمعتمدين السابقين',
      description: 'الرسالة التي تُرسل للمعتمدين السابقين عند إرجاع الطلب للتعديل',
      variables: '{{request_number}}, {{approver_name}}, {{comment}}'
    },
    {
      key: 'template_on_resubmission_to_creator',
      label: 'إشعار المنشئ عند إعادة الإرسال بعد التعديل',
      description: 'الرسالة التي تُرسل للمنشئ عند إعادة إرسال الطلب بعد التعديل',
      variables: '{{request_number}}, {{amount}}, {{creator_name}}'
    },
    {
      key: 'template_on_resubmission_to_approver',
      label: 'إشعار المعتمد عند إعادة الإرسال بعد التعديل',
      description: 'الرسالة التي تُرسل للمعتمد عند إعادة إرسال الطلب بعد التعديل',
      variables: '{{approver_name}}, {{request_number}}, {{amount}}, {{creator_name}}'
    },
    {
      key: 'template_on_automated_request_generated_fixed',
      label: 'إشعار المسؤول عند توليد طلب آلي ثابت',
      description: 'الرسالة التي تُرسل للمسؤول المختار عند توليد طلب آلي من نوع "ثابت" - المبلغ والمرفقات محددة مسبقاً',
      variables: '{{user_name}}, {{request_number}}, {{request_type}}, {{amount}}, {{creator_name}}, {{template_name}}'
    },
    {
      key: 'template_on_automated_request_generated_variable',
      label: 'إشعار المسؤول عند توليد طلب آلي متغير',
      description: 'الرسالة التي تُرسل للمسؤول المختار عند توليد طلب آلي من نوع "متغير" - يحتاج إدخال يدوي',
      variables: '{{user_name}}, {{request_number}}, {{request_type}}, {{amount}}, {{creator_name}}, {{template_name}}'
    }
  ];

  return (
    <div className="space-y-6" dir="rtl">
      <Alert className="border-blue-200 bg-blue-50">
        <Info className="h-4 w-4 text-blue-600" />
        <AlertDescription className="text-blue-800">
          <strong>ملاحظة:</strong> هذه النصوص هي القوالب الافتراضية التي ستُستخدم عند إضافة مستويات اعتماد جديدة. 
          يمكنك تعديلها لكل مستوى على حدة من إعدادات نوع الطلب.
        </AlertDescription>
      </Alert>

      {templateFields.filter(field => {
        if (!searchQuery) return true;
        return field.label?.toLowerCase().includes(searchQuery.toLowerCase()) ||
               field.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
               formData[field.key]?.toLowerCase().includes(searchQuery.toLowerCase());
      }).map((field) => (
        <Card key={field.key} className="shadow-sm">
          <CardHeader className="border-b bg-gray-50">
            <CardTitle className="text-lg">{field.label}</CardTitle>
            <p className="text-sm text-gray-600 mt-1">{field.description}</p>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            {field.hasSmsToggle && (
              <div className="space-y-2">
                <Label htmlFor={field.smsToggleKey} className="text-base font-semibold flex items-center gap-2">
                  تفعيل إرسال إشعار SMS
                  <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={formData[field.smsToggleKey] === null ? "" : formData[field.smsToggleKey].toString()}
                  onValueChange={(value) => handleChange(field.smsToggleKey, value === "" ? null : value === "true")}
                  disabled={!hasEditPermission && currentUser?.role !== 'admin'}
                >
                  <SelectTrigger className={`w-full ${formData[field.smsToggleKey] === null ? 'border-amber-500 bg-amber-50' : ''}`}>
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
                {formData[field.smsToggleKey] === null && (
                  <p className="text-xs text-amber-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    يرجى اختيار حالة إرسال الإشعار قبل الحفظ
                  </p>
                )}
              </div>
            )}
            
            <div>
              <Label htmlFor={field.key}>نص الرسالة</Label>
              <Textarea
                id={field.key}
                value={formData[field.key]}
                onChange={(e) => handleChange(field.key, e.target.value)}
                rows={3}
                className="mt-2 font-arabic"
                placeholder={field.label}
                disabled={!hasEditPermission && currentUser?.role !== 'admin'}
              />
            </div>
            <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg border">
              <strong>المتغيرات المتاحة:</strong> {field.variables}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}