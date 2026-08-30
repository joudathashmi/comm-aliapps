import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRight, AlertCircle, ChevronDown } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/components/ui/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getUserDisplayName, getUserSMSName } from "../components/utils/userHelpers";

import RequestTypeSelector from "../components/newrequest/RequestTypeSelector";
import DynamicRequestForm from "../components/newrequest/DynamicRequestForm";
import ApprovalFlowPreview from "../components/newrequest/ApprovalFlowPreview";

async function sendSMS(base44, provider, phoneNumber, message) {
  try {
    console.log('📱 Sending SMS to:', phoneNumber, 'Message:', message);
    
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

    const responseText = await response.text();
    console.log('📡 SMS Response:', responseText);
    return response.ok;
  } catch (error) {
    console.error('❌ SMS Error:', error);
    return false;
  }
}

function replaceVars(template, data) {
  let result = template;
  Object.keys(data).forEach(key => {
    result = result.replace(new RegExp(`{{${key}}}`, 'g'), data[key] || '');
  });
  return result;
}

async function notifyOnArrival(base44, requestType, level, requestData, currentUser) {
  console.log('📲 === NOTIFY ON ARRIVAL CALLED ===');
  console.log('Level:', level.level);
  console.log('Notify enabled:', level.notify_approver_on_arrival);
  
  try {
    const companies = await base44.entities.Company.list();
    const company = companies.find(c => c.id === requestType.company_id);
    
    console.log('🏢 Company:', company?.company_name);
    console.log('SMS Enabled:', company?.is_sms_enabled);
    console.log('Provider ID:', requestType?.sms_provider_id);
    
    if (!company || !company.is_sms_enabled || !requestType.sms_provider_id) {
      console.log('❌ SMS not configured properly');
      return;
    }

    const providers = await base44.entities.SMSProvider.list();
    const provider = providers.find(p => p.id === requestType.sms_provider_id);
    
    console.log('📡 Provider:', provider?.connection_name);
    
    if (!provider || !provider.is_active || provider.test_mode) {
      console.log('⚠️ Provider not ready');
      return;
    }

    const { data: usersData } = await base44.functions.invoke('getAllUsers');
    const users = usersData?.users || [];
    
    // إرسال رسالة للمنشئ إذا كان مفعّلاً
    console.log('📋 SMS Settings:', requestType.sms_notification_settings);
    const smsSettings = requestType.sms_notification_settings?.on_request_created;
    console.log('🔔 On Request Created Settings:', smsSettings);
    console.log('Creator phone:', currentUser?.phone_number);
    
    if (smsSettings?.notify_creator && currentUser?.phone_number) {
      console.log('📱 Sending SMS to creator:', currentUser.email);
      const creatorMessage = replaceVars(
        smsSettings.template_creator_ar || 'تم استلام طلبك رقم {{request_number}} بنجاح وهو قيد المراجعة.',
        {
          creator_name: getUserSMSName(currentUser),
          ...requestData
        }
      );
      
      console.log('📤 Creator message:', creatorMessage);
      const success = await sendSMS(base44, provider, currentUser.phone_number, creatorMessage);
      console.log(success ? '✅ SMS sent to creator' : '❌ SMS to creator failed');
    } else {
      console.log('⚠️ Creator SMS disabled or missing phone:', {
        notify: smsSettings?.notify_creator,
        phone: !!currentUser?.phone_number
      });
    }
    
    // إرسال رسائل للمعتمدين إذا كان مفعّلاً
    // نرسل إذا كان أي من الإعدادين مفعّل (RequestType أو ApprovalSettings)
    const shouldNotifyApprover = (smsSettings?.notify_first_approver !== false) || (level.notify_approver_on_arrival !== false);
    console.log('🔔 Should notify approver:', shouldNotifyApprover);
    
    if (shouldNotifyApprover) {
      const approverIds = level.approver_user_ids || [];
      console.log('👥 Sending to approvers:', approverIds.length);
      
      for (const userId of approverIds) {
        const user = users.find(u => u.id === userId);
        if (!user?.phone_number) {
          console.log(`⚠️ No phone for user: ${userId}`);
          continue;
        }

        const message = replaceVars(
          level.sms_template_to_approver || 'لديك طلب جديد رقم {{request_number}}',
          {
            approver_name: getUserSMSName(user),
            ...requestData
          }
        );

        console.log(`📤 Sending to approver: ${user.email}`);
        const success = await sendSMS(base44, provider, user.phone_number, message);
        console.log(success ? '✅ Sent' : '❌ Failed');
      }
    }
    
    console.log('=== END NOTIFY ===');
  } catch (error) {
    console.error('❌ Error in notify:', error);
  }
}

// Generate request number based on type configuration
async function generateRequestNumber(base44, requestType) {
  // Get company code
  const companies = await base44.entities.Company.list();
  const company = companies.find(c => c.id === requestType.company_id);
  const companyCode = company?.company_code || 'XXX';
  
  const prefix = requestType.request_number_prefix || 'REQ';
  const digits = requestType.request_number_digits || 5;
  
  // Get existing requests of this type to find the next number
  const allRequests = await base44.entities.Request.list();
  const typeRequests = allRequests.filter(r => r.request_type_id === requestType.id);
  
  // Extract numbers from existing request numbers with this pattern: COMPANYCODE-PREFIX-NUMBER
  const existingNumbers = typeRequests
    .map(r => {
      if (!r.request_number) return 0;
      const match = r.request_number.match(new RegExp(`^${companyCode}-${prefix}-(\\d+)$`));
      return match ? parseInt(match[1]) : 0;
    })
    .filter(n => n > 0);
  
  // Get the next number
  const nextNumber = existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 1;
  
  // Format with leading zeros
  const formattedNumber = nextNumber.toString().padStart(digits, '0');
  
  return `${companyCode}-${prefix}-${formattedNumber}`;
}

function ApprovalFlowPreviewMobile({ requestType, approvalSettings, users, amount, currentUser, enableInvoiceUpload }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div 
      className="border border-gray-200 rounded-lg overflow-hidden bg-white"
      dir="rtl"
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
      >
        <span className="font-semibold text-gray-900">مسار الاعتماد والمشاهدين</span>
        <ChevronDown className={`w-5 h-5 text-gray-600 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>

      {expanded && (
        <div className="border-t border-gray-200">
          <Tabs defaultValue="approval" className="w-full" dir="rtl">
            <TabsList className="w-full rounded-none border-b bg-gray-50 p-0">
              <TabsTrigger value="approval" className="flex-1 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-white">
                مسار الاعتماد
              </TabsTrigger>
              <TabsTrigger value="viewers" className="flex-1 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-white">
                من يظهر له الطلب
              </TabsTrigger>
            </TabsList>

            <TabsContent value="approval" className="p-4">
              <ApprovalFlowPreview
                requestType={requestType}
                approvalSettings={approvalSettings}
                users={users}
                amount={amount}
                currentUser={currentUser}
                enableInvoiceUpload={enableInvoiceUpload}
              />
            </TabsContent>

            <TabsContent value="viewers" className="p-4">
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center flex-shrink-0 text-sm font-semibold">
                    {getUserDisplayName(currentUser)?.charAt(0) || 'م'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900">{getUserDisplayName(currentUser)}</p>
                    <p className="text-xs text-gray-600 truncate">{currentUser?.email}</p>
                  </div>
                  <span className="text-xs bg-blue-600 text-white px-2 py-1 rounded-full whitespace-nowrap">المنشئ</span>
                </div>

                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-gray-600 mb-2">المعتمدون:</p>
                  <div className="space-y-2">
                    {approvalSettings
                      .filter(s => s.request_type_id === requestType.id)
                      .filter(s => !s.amount_threshold || amount >= s.amount_threshold)
                      .sort((a, b) => a.level - b.level)
                      .map((setting) => (
                        <div key={setting.id} className="space-y-2">
                          {setting.approver_user_ids?.map((userId) => {
                            const user = users?.find(u => u.id === userId);
                            return user ? (
                              <div key={userId} className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg border border-gray-200">
                                <div className="w-7 h-7 rounded-full bg-gray-600 text-white flex items-center justify-center flex-shrink-0 text-xs font-semibold">
                                  {user.full_name?.charAt(0) || 'م'}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-gray-900">{user.full_name}</p>
                                  <p className="text-xs text-gray-500 truncate">{user.email}</p>
                                </div>
                              </div>
                            ) : null;
                          })}
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}

export default function NewRequest() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedTypeId, setSelectedTypeId] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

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

  const { data: allRequestTypes = [], isLoading } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ['permission-groups'],
    queryFn: () => base44.entities.PermissionGroup.list(),
    enabled: !!currentUser
  });

  const { data: approvalSettings = [] } = useQuery({
    queryKey: ['approval-settings'],
    queryFn: () => base44.entities.ApprovalSettings.list(),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getAllUsers');
      return response.data?.users || [];
    },
  });

  const [formAmount, setFormAmount] = useState(0);

  // Filter request types based on user permissions
  const requestTypes = React.useMemo(() => {
    let filteredTypes = [];
    
    if (!currentUser || currentUser.role === 'admin') {
      // Admins see all request types
      filteredTypes = allRequestTypes;
    } else {
      const userGroupIds = currentUser.permission_group_ids || [];
      if (userGroupIds.length === 0) {
        // No permission groups assigned - show nothing
        return [];
      }

      // Get user's permission groups
      const userGroups = permissionGroups.filter(g => 
        userGroupIds.includes(g.id) && g.is_active !== false
      );

      if (userGroups.length === 0) {
        return [];
      }

      // Check if any group has "allow all" permissions
      let allowAllCompanies = false;
      let allowAllRequestTypes = false;
      let allowedCompanyIds = [];
      let allowedRequestTypeIds = [];

      userGroups.forEach(group => {
        if (group.allow_all_companies === true) {
          allowAllCompanies = true;
        }
        if (group.allow_all_request_types === true) {
          allowAllRequestTypes = true;
        }
        
        const groupCompanyIds = group.allowed_company_ids || [];
        const groupRequestTypeIds = group.allowed_request_type_ids || [];

        allowedCompanyIds.push(...groupCompanyIds);
        allowedRequestTypeIds.push(...groupRequestTypeIds);
      });

      // Remove duplicates
      allowedCompanyIds = [...new Set(allowedCompanyIds)];
      allowedRequestTypeIds = [...new Set(allowedRequestTypeIds)];

      // Filter request types based on permissions
      filteredTypes = allRequestTypes.filter(type => {
        if (type.is_active === false) return false;
        
        // Check company permission
        const companyAllowed = allowAllCompanies || 
                              allowedCompanyIds.length === 0 || 
                              allowedCompanyIds.includes(type.company_id);
        
        // Check request type permission
        const typeAllowed = allowAllRequestTypes || 
                           allowedRequestTypeIds.length === 0 || 
                           allowedRequestTypeIds.includes(type.id);

        return companyAllowed && typeAllowed;
      });
    }
    
    // ترتيب الأنواع حسب display_order
    return filteredTypes.sort((a, b) => {
      const orderA = a.display_order ?? 0;
      const orderB = b.display_order ?? 0;
      return orderA - orderB;
    });
  }, [currentUser, allRequestTypes, permissionGroups]);

  const selectedType = requestTypes.find(t => t.id === selectedTypeId);

  const [enableInvoiceUpload, setEnableInvoiceUpload] = useState(false);

  const createRequestMutation = useMutation({
    mutationFn: async ({ data, isDraft, uploadInvoice }) => {
      console.log('🆕 Creating request', isDraft ? '(Draft)' : '(Pending)');
      console.log('📎 Upload invoice enabled:', uploadInvoice);

      const requestNumber = await generateRequestNumber(base44, selectedType);
      console.log('📄 Generated request number:', requestNumber);

      // جمع المعتمدين من جميع المستويات
      const approvalSettings = await base44.entities.ApprovalSettings.list();
      const relevantSettings = approvalSettings
        .filter(s => s.request_type_id === selectedType.id)
        .filter(s => !s.amount_threshold || data.amount >= s.amount_threshold);
      
      const { data: usersData } = await base44.functions.invoke('getAllUsers');
      const allUsersData = usersData?.users || [];
      
      // جمع بريد المنشئ + جميع المعتمدين
      const allowedViewers = [currentUser.email];
      relevantSettings.forEach(setting => {
        (setting.approver_user_ids || []).forEach(userId => {
          const user = allUsersData.find(u => u.id === userId);
          if (user && !allowedViewers.includes(user.email)) {
            allowedViewers.push(user.email);
          }
        });
      });

      const requestData = {
        request_number: requestNumber,
        request_type_id: selectedType?.id,
        request_type: selectedType?.type_key || selectedType?.type_name_ar || 'unknown',
        request_source: 'manual',
        status: isDraft ? 'draft' : 'pending',
        current_level: 0,
        amount: data.amount || 0,
        currency: data.currency || selectedType?.default_currency || 'SAR',
        creator_phone: currentUser?.phone_number || null,
        creator_name: getUserSMSName(currentUser),
        details: data,
        attachments: data.attachments || [],
        allowed_viewers: allowedViewers,
        requires_invoice_upload: uploadInvoice && selectedType.requires_invoice_upload_before_accounting ? true : false
      };
      
      const createdRequest = await base44.entities.Request.create(requestData);
      console.log('✅ Request created:', createdRequest.id);
      
      // Only send notifications and create approvals if not a draft
      if (!isDraft) {
        try {
          const approvalSettings = await base44.entities.ApprovalSettings.list();
          let relevantSettings = approvalSettings
            .filter(s => s.request_type_id === selectedType.id)
            .filter(s => !s.amount_threshold || data.amount >= s.amount_threshold)
            .sort((a, b) => a.level - b.level);

          if (relevantSettings.length > 0) {
            // إذا كان رفع الفاتورة مفعّل، أضف مستوى إضافي بين التنفيذ والتقييد
            let finalSettings = [...relevantSettings];
            
            if (uploadInvoice && selectedType.requires_invoice_upload_before_accounting) {
              const financialLevel = finalSettings.find(s => s.is_financial_execution_stage);
              const accountingLevel = finalSettings.find(s => s.is_accounting_entry_stage);
              
              if (financialLevel && accountingLevel) {
                // أنشئ مستوى رفع الفاتورة
                const invoiceUploadLevel = {
                  request_type_id: selectedType.id,
                  level: financialLevel.level + 0.5, // مستوى بينهما
                  approver_user_ids: [currentUser.id], // المنشئ هو المعتمد
                  description: 'رفع الفاتورة النهائية',
                  is_financial_execution_stage: false,
                  is_accounting_entry_stage: false,
                  notify_approver_on_arrival: true,
                  sms_template_to_approver: 'مرحباً {{approver_name}}، يرجى رفع الفاتورة النهائية للطلب رقم {{request_number}}',
                  sms_template_on_approve: 'تم رفع الفاتورة للطلب رقم {{request_number}} بنجاح',
                  sms_template_on_reject: 'تم رفض رفع الفاتورة للطلب رقم {{request_number}}',
                  sms_template_on_return_to_creator: 'تم إرجاع رفع الفاتورة للطلب رقم {{request_number}}',
                  sms_template_on_return_to_approvers: 'تم إرجاع رفع الفاتورة للطلب رقم {{request_number}}',
                  notify_creator_on_approve: false,
                  notify_creator_on_reject: false,
                  notify_creator_on_return: false,
                  notify_approvers_on_return: false,
                  time_limit_minutes: 0,
                  amount_threshold: 0
                };
                
                // أضف المستوى وأعد الترتيب (بدون إعادة ترقيم)
                finalSettings.push(invoiceUploadLevel);
                finalSettings.sort((a, b) => a.level - b.level);
              }
            }

            // Create approval records for ALL levels at creation time
            const now = new Date().toISOString();
            
            // جميع المستويات (عادية + تنفيذ مالي + رفع فاتورة + تقييد محاسبي)
            const allLevels = finalSettings;
            
            const firstLevel = allLevels.length > 0 ? allLevels[0] : null;
            
            if (!firstLevel) {
              console.warn('⚠️ No approval levels found');
              return { request: createdRequest, isDraft };
            }
            
            const { data: usersData } = await base44.functions.invoke('getAllUsers');
            const users = usersData?.users || [];
            
            console.log('📋 Creating approvals for all levels:', allLevels.map(s => `Level ${s.level}: ${s.description || (s.is_financial_execution_stage ? 'Financial' : s.is_accounting_entry_stage ? 'Accounting' : 'Normal')}`));
            
            // Create approvals for ALL levels
            for (const setting of allLevels) {
              const isFirstLevel = setting.level === firstLevel.level;
              
              console.log(`Creating approvals for level ${setting.level}, is_first: ${isFirstLevel}, approvers: ${setting.approver_user_ids?.length || 0}`);
              
              for (const approverId of setting.approver_user_ids || []) {
                const approver = users.find(u => u.id === approverId);
                if (approver) {
                  await base44.entities.Approval.create({
                    request_id: createdRequest.id,
                    request_number: requestNumber,
                    level: setting.level,
                    approver_email: approver.email,
                    status: isFirstLevel ? 'pending' : 'awaiting_arrival',
                    start_date: isFirstLevel ? now : null
                  });
                }
              }
            }

            // Send SMS notification for first level
            await notifyOnArrival(base44, selectedType, firstLevel, {
              request_number: requestNumber,
              creator_name: getUserSMSName(currentUser),
              amount: data.amount
            }, currentUser);
          }
        } catch (error) {
          console.error('❌ Error creating approvals:', error);
        }
      }
      
      return { request: createdRequest, isDraft };
    },
    onSuccess: ({ request, isDraft }) => {
      queryClient.invalidateQueries({ queryKey: ['requests'] });
      toast({ 
        title: isDraft ? "✓ تم حفظ المسودة" : "✓ تم إرسال الطلب", 
        description: isDraft ? "تم حفظ الطلب كمسودة" : "تم إرسال الطلب للاعتماد" 
      });
      navigate(createPageUrl(`RequestDetails?id=${request.id}`));
    },
  });

  const handleSubmit = (data) => {
    if (!currentUser) {
      toast({ title: "❌ خطأ", description: "جاري تحميل بيانات المستخدم، يرجى الانتظار", variant: "destructive" });
      return;
    }
    createRequestMutation.mutate({ data, isDraft: false, uploadInvoice: enableInvoiceUpload });
  };

  const handleSaveAsDraft = (data) => {
    if (!currentUser) {
      toast({ title: "❌ خطأ", description: "جاري تحميل بيانات المستخدم، يرجى الانتظار", variant: "destructive" });
      return;
    }
    createRequestMutation.mutate({ data, isDraft: true, uploadInvoice: enableInvoiceUpload });
  };

  // Expose back button handler to Layout
  React.useEffect(() => {
    const handleBackButton = () => {
      if (selectedTypeId) {
        setSelectedTypeId(null);
      } else {
        navigate(createPageUrl("Requests"));
      }
    };
    
    window.addEventListener('newRequestBackButton', handleBackButton);
    return () => window.removeEventListener('newRequestBackButton', handleBackButton);
  }, [selectedTypeId, navigate]);

  if (isLoading || !currentUser) {
    return (
      <div className="p-6 md:p-8 min-h-screen" dir="rtl">
        <div className="max-w-full mx-auto">
          <Skeleton className="h-12 w-64 mb-8" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 min-h-screen" dir="rtl">
      <div className="max-w-full mx-auto">
        {currentUser && !currentUser.phone_number && (
          <Alert className="mb-6 border-amber-300 bg-amber-50">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-amber-800">
              <strong>⚠️ تنبيه:</strong> رقم جوالك غير مسجل. لن تستلم إشعارات SMS.
            </AlertDescription>
          </Alert>
        )}

        {requestTypes.length === 0 && !selectedTypeId && (
          <Alert className="mb-6 border-red-300 bg-red-50">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">
              <strong>⚠️ تنبيه:</strong> لا توجد أنواع طلبات متاحة لك. يرجى التواصل مع الإدارة لإضافتك إلى مجموعة صلاحيات.
            </AlertDescription>
          </Alert>
        )}

        {!selectedTypeId ? (
          <RequestTypeSelector onSelectType={setSelectedTypeId} requestTypes={requestTypes} />
        ) : selectedType ? (
          <div className="flex flex-col lg:flex-row gap-6">
            {/* النموذج الرئيسي */}
            <div className="flex-1">
              <Card className="shadow-lg border-none">
                <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
                  <CardTitle className="text-xl">{selectedType.type_name_ar}</CardTitle>
                  {selectedType.description && <p className="text-sm text-gray-600 mt-2">{selectedType.description}</p>}
                  
                  {selectedType.requires_invoice_upload_before_accounting && (
                    <div className="mt-4 flex items-center justify-between p-3 bg-gradient-to-r from-amber-50 to-yellow-50 rounded-lg border-2 border-amber-200">
                      <div className="flex-1">
                        <Label htmlFor="enable_invoice_upload" className="text-sm font-semibold cursor-pointer">
                          ارفاق الفاتورة بعد تنفيذ المبلغ وقبل التقييد المحاسبي
                        </Label>
                        <p className="text-xs text-gray-600 mt-1">
                          عند التفعيل، سيتم إضافة مرحلة لرفع الفاتورة النهائية بعد التنفيذ المالي
                        </p>
                      </div>
                      <Switch
                        id="enable_invoice_upload"
                        checked={enableInvoiceUpload}
                        onCheckedChange={setEnableInvoiceUpload}
                      />
                    </div>
                  )}
                </CardHeader>
                <CardContent className="p-6">
                  <DynamicRequestForm 
                    requestType={selectedType} 
                    onSubmit={handleSubmit}
                    onSaveAsDraft={handleSaveAsDraft}
                    isLoading={createRequestMutation.isPending}
                    onAmountChange={setFormAmount}
                  />
                </CardContent>
              </Card>

              {/* موبايل - Accordion للمسار والمشاهدين */}
              <div className="lg:hidden mt-6">
                <ApprovalFlowPreviewMobile
                  requestType={selectedType}
                  approvalSettings={approvalSettings}
                  users={allUsers}
                  amount={formAmount}
                  currentUser={currentUser}
                  enableInvoiceUpload={enableInvoiceUpload}
                />
              </div>
            </div>

            {/* ديسكتوب - مسار الاعتماد المتوقع */}
            <div className="hidden lg:block w-80 shrink-0">
              <ApprovalFlowPreview
                requestType={selectedType}
                approvalSettings={approvalSettings}
                users={allUsers}
                amount={formAmount}
                currentUser={currentUser}
                enableInvoiceUpload={enableInvoiceUpload}
                permissionGroups={permissionGroups}
              />
            </div>
          </div>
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