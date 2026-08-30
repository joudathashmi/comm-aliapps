import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRight, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "../components/utils/userHelpers";

import DynamicRequestForm from "../components/newrequest/DynamicRequestForm";

function replaceVars(template, data) {
  let result = template;
  Object.keys(data).forEach(key => {
    result = result.replace(new RegExp(`{{${key}}}`, 'g'), data[key] || '');
  });
  return result;
}

async function sendSMS(base44, provider, phoneNumber, message) {
  try {
    const response = await fetch('https://api.oursms.com/api-a/msgs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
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
    return response.ok;
  } catch (error) {
    console.error('SMS Error:', error);
    return false;
  }
}

async function notify(base44, requestType, level, requestData, eventType, currentUser, allUsers) {
  try {
    const companies = await base44.entities.Company.list();
    const company = companies.find(c => c.id === requestType.company_id);
    if (!company || !company.is_sms_enabled || !requestType.sms_provider_id) return;

    const providers = await base44.entities.SMSProvider.list();
    const provider = providers.find(p => p.id === requestType.sms_provider_id);
    if (!provider || !provider.is_active || provider.test_mode) return;
    
    if (eventType === 'on_arrival' && level.notify_approver_on_arrival) {
      const approverIds = level.approver_user_ids || [];
      for (const userId of approverIds) {
        const user = allUsers.find(u => u.id === userId);
        if (!user?.phone_number) continue;
        const message = replaceVars(level.sms_template_to_approver, {
          approver_name: user.display_name || user.full_name || user.email,
          ...requestData
        });
        await sendSMS(base44, provider, user.phone_number, message);
      }
    }
  } catch (error) {
    console.error('❌ Notification error (non-critical):', error);
  }
}

export default function EditRequest() {
  console.log('🚀 EditRequest Component Loaded');
  
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState(null);

  const urlParams = new URLSearchParams(window.location.search);
  const requestId = urlParams.get("id");
  const [automatedRequest, setAutomatedRequest] = useState(null);
  
  console.log('📋 Request ID from URL:', requestId);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const authUser = await base44.auth.me();
        setCurrentUser(authUser);
      } catch (error) {
        console.error('❌ Error loading user:', error);
      }
    };
    loadUser();
  }, []);

  const { data: request, isLoading: requestLoading } = useQuery({
    queryKey: ['request', requestId],
    queryFn: () => base44.entities.Request.filter({ id: requestId }).then(r => {
      console.log('📦 Request Data Loaded:', r[0]);
      return r[0];
    }),
    enabled: !!requestId,
  });
  
  console.log('🔄 Request Status:', request?.status);
  console.log('👤 Current User:', currentUser?.email);

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: approvalSettings = [] } = useQuery({
    queryKey: ['approval-settings', request?.request_type_id],
    queryFn: async () => {
      const all = await base44.entities.ApprovalSettings.list();
      return all.filter(s => s.request_type_id === request.request_type_id).sort((a, b) => a.level - b.level);
    },
    enabled: !!request?.request_type_id,
  });

  const { data: users = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke('getAllUsers');
        return response.data?.users || [];
      } catch (error) {
        console.error('Error fetching users:', error);
        return [];
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  const requestType = requestTypes.find(t => t.id === request?.request_type_id);

  const relevantSettings = approvalSettings.filter(s => 
    !s.amount_threshold || (request?.amount >= s.amount_threshold)
  );

  useEffect(() => {
    const loadAutomatedRequest = async () => {
      if (request?.automated_request_id) {
        const autoReq = await base44.entities.AutomatedRequest.filter({ id: request.automated_request_id }).then(r => r[0]);
        setAutomatedRequest(autoReq);
      }
    };
    if (request) {
      loadAutomatedRequest();
    }
  }, [request]);

  const updateAndSubmitMutation = useMutation({
    mutationFn: async ({ data, shouldSubmit }) => {
      const isReturnedFromAutomated = request.status === 'returned_for_edit' && request.request_source === 'automated';
      
      // تحديد الحالة - إذا كان الطلب آلي نبقيه كذلك، وإلا نحفظه كمسودة
      const newStatus = shouldSubmit ? 'pending' : (request.status === 'automated_generated' ? 'automated_generated' : 'draft');

            // جمع المعتمدين من جميع المستويات عند الإرسال
            let allowedViewers = request.allowed_viewers || [];
            if (shouldSubmit) {
              const { data: usersData } = await base44.functions.invoke('getAllUsers');
              const allUsersData = usersData?.users || [];

              // جمع بريد المنشئ + جميع المعتمدين
              allowedViewers = [currentUser.email];
              relevantSettings.forEach(setting => {
                (setting.approver_user_ids || []).forEach(userId => {
                  const user = allUsersData.find(u => u.id === userId);
                  if (user && !allowedViewers.includes(user.email)) {
                    allowedViewers.push(user.email);
                  }
                });
              });
            }

            // إعداد البيانات الأساسية للتحديث
            const updateData = {
              amount: data.amount,
              currency: data.currency,
              details: data,
              attachments: data.attachments,
              status: newStatus,
              allowed_viewers: allowedViewers
            };

      // للطلبات الآلية المتغيرة: تحديث منشئ الطلب وتاريخ الإرسال عند الإرسال
      // سواء كان طلب آلي يحتاج تأكيد أو معاد للتعديل من طلب آلي
      const isAutomatedSource = request.request_source === 'automated';
      const needsCreatorUpdate = (request.status === 'automated_generated' || isReturnedFromAutomated) && shouldSubmit;
      
      if (needsCreatorUpdate && isAutomatedSource) {
        const now = new Date().toISOString();
        updateData.created_by = currentUser.email;
        updateData.creator_name = getUserDisplayName(currentUser);
        updateData.creator_phone = currentUser.phone_number;
        updateData.submitted_date = now; // تاريخ الإرسال الفعلي للاعتماد
      }
      // حفظ التعديلات
      await base44.entities.Request.update(requestId, updateData);

      // إذا كان shouldSubmit = true، نقوم بإرسال الطلب للاعتماد
      if (shouldSubmit) {
        const now = new Date().toISOString();

        // التحقق من الموافقات الملغاة قبل أي شيء
        const allApprovals = await base44.entities.Approval.filter({ request_id: requestId });
        const isResubmission = allApprovals.some(a => a.status === 'cancelled');

        console.log('📲 === EDIT REQUEST SUBMIT ===');
        console.log('Request Status:', request.status);
        console.log('Has Cancelled Approvals:', isResubmission);

        // إنشاء موافقات لجميع المستويات
        // تحديد المستوى الأول الحقيقي (أقل رقم مستوى وليس مستوى التنفيذ/التقييد)
        const normalLevels = relevantSettings.filter(s => !s.is_financial_execution_stage && !s.is_accounting_entry_stage);
        const firstLevelSetting = normalLevels.length > 0 ? normalLevels[0] : relevantSettings[0];
        
        if (firstLevelSetting) {
          for (const setting of relevantSettings) {
            const isFirstLevel = setting.level === firstLevelSetting.level;
            
            for (const approverId of setting.approver_user_ids || []) {
              const approver = users.find(u => u.id === approverId);
              if (approver) {
                await base44.entities.Approval.create({
                  request_id: requestId,
                  request_number: request.request_number,
                  level: setting.level,
                  approver_email: approver.email,
                  status: isFirstLevel ? 'pending' : 'awaiting_arrival',
                  start_date: isFirstLevel ? now : null
                });
              }
            }
          }

          // إرسال الإشعارات
          if (requestType) {
            const companies = await base44.entities.Company.list();
            const company = companies.find(c => c.id === requestType.company_id);

            console.log('Company SMS:', company?.is_sms_enabled);
            console.log('Provider ID:', requestType.sms_provider_id);

            if (company?.is_sms_enabled && requestType.sms_provider_id) {
              const providers = await base44.entities.SMSProvider.list();
              const provider = providers.find(p => p.id === requestType.sms_provider_id);

              console.log('Provider Active:', provider?.is_active);

              if (provider?.is_active && !provider.test_mode) {
                console.log('📤 Sending notifications...');
                console.log('Is Resubmission:', isResubmission);

                // إشعار المنشئ
                if (currentUser?.phone_number) {
                  let creatorTemplate = null;

                  if (isResubmission) {
                    // استخدام قالب إعادة الإرسال من ApprovalSettings
                    if (firstLevelSetting.notify_creator_on_resubmission !== false) {
                      creatorTemplate = firstLevelSetting.sms_template_on_resubmission_to_creator || 
                        'تم إعادة إرسال طلبك رقم {{request_number}} بنجاح بعد التعديل. المبلغ: {{amount}} ريال.';
                    }
                  } else {
                    // استخدام قالب الإنشاء من RequestType
                    const smsSettings = requestType.sms_notification_settings?.on_request_created;
                    if (smsSettings?.notify_creator) {
                      creatorTemplate = smsSettings.template_creator_ar || 
                        'تم استلام طلبك رقم {{request_number}} بنجاح وهو قيد المراجعة. المبلغ: {{amount}} ريال.';
                    }
                  }

                  if (creatorTemplate) {
                    const message = replaceVars(creatorTemplate, {
                      request_number: request.request_number,
                      amount: data.amount,
                      creator_name: request.creator_name || getUserDisplayName(currentUser)
                    });
                    console.log('📤 Sending to creator:', currentUser.phone_number);
                    console.log('Message:', message);
                    const success = await sendSMS(base44, provider, currentUser.phone_number, message);
                    console.log(success ? '✅ Sent' : '❌ Failed');
                  }
                }

                // إشعار المعتمدين
                const shouldNotifyApprover = isResubmission 
                  ? (firstLevelSetting.notify_approver_on_resubmission !== false)
                  : (firstLevelSetting.notify_approver_on_arrival !== false);

                console.log('Should Notify Approvers:', shouldNotifyApprover);

                if (shouldNotifyApprover) {
                  for (const userId of firstLevelSetting.approver_user_ids || []) {
                    const user = users.find(u => u.id === userId);
                    console.log('Approver:', user?.email, 'Phone:', user?.phone_number);
                    if (user?.phone_number) {
                      const approverTemplate = isResubmission
                        ? (firstLevelSetting.sms_template_on_resubmission_to_approver || 'مرحباً {{approver_name}}، تم إعادة إرسال الطلب رقم {{request_number}} من {{creator_name}} (مبلغ: {{amount}} ريال) بعد التعديل، ويحتاج موافقتك.')
                        : (firstLevelSetting.sms_template_to_approver || 'مرحباً {{approver_name}}، لديك طلب رقم {{request_number}} بمبلغ {{amount}} ريال من {{creator_name}} يحتاج موافقتك.');

                      const message = replaceVars(approverTemplate, {
                        approver_name: getUserDisplayName(user),
                        request_number: request.request_number,
                        amount: data.amount,
                        creator_name: request.creator_name || getUserDisplayName(currentUser)
                      });
                      console.log('Message:', message);
                      const success = await sendSMS(base44, provider, user.phone_number, message);
                      console.log(success ? '✅ Sent' : '❌ Failed');
                    }
                  }
                }
              }
            }
            console.log('=== END EDIT REQUEST SUBMIT ===');
          }
        }
      }
      
      // إرجاع shouldSubmit للاستخدام في onSuccess
      return { shouldSubmit };
    },
    onSuccess: async (result, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['requests'] });
      await queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      await queryClient.invalidateQueries({ queryKey: ['approvals', requestId] });
      
      const shouldSubmit = variables.shouldSubmit;
      
      const isAutomated = request.status === 'automated_generated';
      toast({ 
        title: shouldSubmit ? "✓ تم إرسال الطلب للاعتماد" : "✓ تم حفظ التعديلات", 
        description: shouldSubmit 
          ? "تم إرسال الطلب للاعتماد بنجاح" 
          : (isAutomated ? "تم حفظ الطلب الآلي بنجاح" : "تم حفظ التعديلات كمسودة")
      });
      navigate(createPageUrl(`RequestDetails?id=${requestId}`));
    },
    onError: (error) => {
      toast({ 
        title: "❌ خطأ", 
        description: error.message || "حدث خطأ أثناء حفظ الطلب",
        variant: "destructive" 
      });
    }
  });

  const handleSubmit = (data) => {
    if (!currentUser) {
      toast({ title: "❌ خطأ", description: "جاري تحميل بيانات المستخدم، يرجى الانتظار", variant: "destructive" });
      return;
    }
    updateAndSubmitMutation.mutate({ data, shouldSubmit: true });
  };

  const handleSaveAsDraft = (data) => {
    if (!currentUser) {
      toast({ title: "❌ خطأ", description: "جاري تحميل بيانات المستخدم، يرجى الانتظار", variant: "destructive" });
      return;
    }
    updateAndSubmitMutation.mutate({ data, shouldSubmit: false });
  };

  if (requestLoading) {
    return (
      <div className="p-6 md:p-8 min-h-screen" dir="rtl">
        <div className="max-w-4xl mx-auto">
          <Skeleton className="h-12 w-64 mb-6" />
          <Card className="shadow-lg border-none">
            <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
              <Skeleton className="h-6 w-48" />
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-32 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="p-6 md:p-8 min-h-screen" dir="rtl">
        <div className="max-w-4xl mx-auto">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription><strong>خطأ:</strong> الطلب غير موجود.</AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  if (request.status !== 'draft' && request.status !== 'returned_for_edit' && request.status !== 'automated_generated') {
    return (
      <div className="p-6 md:p-8 min-h-screen" dir="rtl">
        <div className="max-w-4xl mx-auto">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription><strong>خطأ:</strong> لا يمكن تعديل طلب تم إرساله للاعتماد.</AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  // التحقق من صلاحية التعديل
  const isCreator = currentUser && request.created_by === currentUser.email;
  const isAllowedViewer = currentUser && request?.allowed_viewers?.includes(currentUser.email);
  const isAutomatedGenerated = request.status === 'automated_generated';
  const isReturnedForEdit = request.status === 'returned_for_edit';
  const isReturnedFromAutomated = isReturnedForEdit && request.request_source === 'automated';
  
  // التحقق من أن المستخدم موجود في قائمة المسؤولين عن التأكيد
  const isAssignedConfirmer = currentUser && automatedRequest?.assigned_user_ids?.includes(currentUser.id);
  
  // يمكن التعديل إذا: 
  // 1. منشئ الطلب اليدوي
  // 2. للطلبات الآلية: فقط المستخدمون في قائمة assigned_user_ids
  const canEdit = ((isCreator || isReturnedForEdit) && request.request_source !== 'automated') || 
                   (isAutomatedGenerated && isAssignedConfirmer) || 
                   (isReturnedFromAutomated && isAssignedConfirmer);
  
  // Debug logging
  console.log('🔍 Edit Permission Check:', {
    currentUser: currentUser?.email,
    requestCreator: request.created_by,
    requestStatus: request.status,
    allowedViewers: request.allowed_viewers,
    isCreator,
    isAllowedViewer,
    isAutomatedGenerated,
    canEdit
  });
  
  if (currentUser && !canEdit) {
    return (
      <div className="p-6 md:p-8 min-h-screen" dir="rtl">
        <div className="max-w-4xl mx-auto">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>خطأ:</strong> ليس لديك صلاحية لتعديل هذا الطلب.
              <div className="mt-2 text-xs bg-red-50 p-2 rounded">
                <p>البريد الإلكتروني: {currentUser.email}</p>
                <p>المشاهدون المسموح: {request.allowed_viewers?.join(', ') || 'لا يوجد'}</p>
              </div>
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 min-h-screen" dir="rtl">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" onClick={() => navigate(createPageUrl(`RequestDetails?id=${requestId}`))} className="hover:bg-gray-100">
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">تعديل الطلب</h1>
            <p className="text-gray-600">طلب رقم: {request.request_number}</p>
          </div>
        </div>

        {requestType ? (
          <Card className="shadow-lg border-none">
            <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
              <CardTitle className="text-xl">{requestType.type_name_ar}</CardTitle>
              {requestType.description && <p className="text-sm text-gray-600 mt-2">{requestType.description}</p>}
            </CardHeader>
            <CardContent className="p-6">
              <DynamicRequestForm 
                key={`form-${requestId}-${request.attachments?.length || 0}`}
                requestType={requestType} 
                onSubmit={handleSubmit}
                onSaveAsDraft={handleSaveAsDraft}
                isLoading={updateAndSubmitMutation.isPending}
                initialData={{ ...request.details, amount: request.amount }}
                initialAttachments={request.details?.attachments || request.attachments || []}
              />
            </CardContent>
          </Card>
        ) : (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription><strong>خطأ:</strong> لم يتم العثور على نوع الطلب.</AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  );
}