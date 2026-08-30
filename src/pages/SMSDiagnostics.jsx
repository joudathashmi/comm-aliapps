import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  CheckCircle, 
  XCircle, 
  AlertCircle, 
  MessageSquare, 
  Building2, 
  FileText, 
  User, 
  Phone,
  Shield,
  RefreshCw
} from "lucide-react";

export default function SMSDiagnostics() {
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(false);

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list(),
  });

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: smsProviders = [] } = useQuery({
    queryKey: ['sms-providers'],
    queryFn: () => base44.entities.SMSProvider.list(),
  });

  const { data: approvalSettings = [] } = useQuery({
    queryKey: ['approval-settings'],
    queryFn: () => base44.entities.ApprovalSettings.list(),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
  });

  const runDiagnostics = async (requestTypeId) => {
    setTesting(true);
    const results = {
      requestType: null,
      company: null,
      smsProvider: null,
      approvalSettings: [],
      smsSettings: {},
      issues: [],
      warnings: [],
      success: []
    };

    try {
      // 1. Check Request Type
      const requestType = requestTypes.find(t => t.id === requestTypeId);
      results.requestType = requestType;

      if (!requestType) {
        results.issues.push("❌ نوع الطلب غير موجود");
        setTestResult(results);
        setTesting(false);
        return;
      }
      results.success.push("✅ نوع الطلب موجود: " + requestType.type_name_ar);

      // 2. Check Company
      const company = companies.find(c => c.id === requestType.company_id);
      results.company = company;

      if (!company) {
        results.issues.push("❌ الشركة المرتبطة غير موجودة");
      } else {
        results.success.push("✅ الشركة موجودة: " + company.company_name);
        
        if (company.is_sms_enabled === false) {
          results.issues.push("❌ SMS معطل على مستوى الشركة");
        } else {
          results.success.push("✅ SMS مفعّل على مستوى الشركة");
        }
      }

      // 3. Check SMS Provider
      if (!requestType.sms_provider_id) {
        results.issues.push("❌ لم يتم اختيار مزود SMS لهذا النوع");
      } else {
        const provider = smsProviders.find(p => p.id === requestType.sms_provider_id);
        results.smsProvider = provider;

        if (!provider) {
          results.issues.push("❌ مزود SMS غير موجود");
        } else {
          results.success.push("✅ مزود SMS موجود: " + provider.connection_name);

          if (!provider.is_active) {
            results.issues.push("❌ مزود SMS غير نشط");
          } else {
            results.success.push("✅ مزود SMS نشط");
          }

          if (provider.test_mode) {
            results.warnings.push("⚠️ مزود SMS في وضع الاختبار - الرسائل لن ترسل فعلياً");
          } else {
            results.success.push("✅ مزود SMS في الوضع الفعلي");
          }
        }
      }

      // 4. Check SMS Settings
      results.smsSettings = requestType.sms_notification_settings || {};

      const scenarios = [
        { key: 'on_request_created', label: 'عند إنشاء الطلب' },
        { key: 'on_intermediate_approval', label: 'عند الاعتماد الوسيط' },
        { key: 'on_final_approval', label: 'عند الاعتماد النهائي' },
        { key: 'on_request_rejected', label: 'عند رفض الطلب' }
      ];

      let anyEnabled = false;
      scenarios.forEach(scenario => {
        const settings = results.smsSettings[scenario.key];
        if (settings?.enabled) {
          anyEnabled = true;
          results.success.push(`✅ ${scenario.label}: مفعّل`);

          // Check templates
          if (!settings.template_creator_ar && !settings.template_approver_ar) {
            results.warnings.push(`⚠️ ${scenario.label}: لا توجد قوالب نصية`);
          }
        } else {
          results.warnings.push(`⚠️ ${scenario.label}: غير مفعّل`);
        }
      });

      if (!anyEnabled) {
        results.issues.push("❌ جميع سيناريوهات الإشعارات معطلة");
      }

      // 5. Check Approval Settings
      const relevantApprovals = approvalSettings.filter(s => s.request_type === requestType.type_key);
      results.approvalSettings = relevantApprovals;

      if (relevantApprovals.length === 0) {
        results.warnings.push("⚠️ لا توجد مستويات اعتماد محددة");
      } else {
        results.success.push(`✅ ${relevantApprovals.length} مستوى اعتماد محدد`);

        // Check if approvers have phone numbers
        relevantApprovals.forEach(setting => {
          const approverIds = setting.approver_user_ids || 
                             (setting.approver_user_id ? [setting.approver_user_id] : []);
          
          approverIds.forEach(approverId => {
            const user = users.find(u => u.id === approverId);
            if (user) {
              if (!user.phone_number) {
                results.warnings.push(`⚠️ المعتمد ${user.full_name} ليس لديه رقم جوال`);
              }
            } else {
              results.warnings.push(`⚠️ معتمد غير موجود: ${approverId}`);
            }
          });
        });
      }

      setTestResult(results);
    } catch (error) {
      console.error('Diagnostics error:', error);
      results.issues.push("❌ خطأ في التشخيص: " + error.message);
      setTestResult(results);
    }

    setTesting(false);
  };

  return (
    <div className="p-6 md:p-8 min-h-screen" dir="rtl">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
            🔍 تشخيص إشعارات SMS
          </h1>
          <p className="text-gray-600">
            تحقق من إعدادات إشعارات SMS لكل نوع موافقة
          </p>
        </div>

        {/* Request Types List */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {requestTypes.map((type) => {
            const company = companies.find(c => c.id === type.company_id);
            const provider = smsProviders.find(p => p.id === type.sms_provider_id);
            const hasSettings = type.sms_notification_settings;
            const anyEnabled = hasSettings && Object.values(type.sms_notification_settings).some(s => s?.enabled);

            return (
              <Card key={type.id} className="shadow-lg hover:shadow-xl transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg mb-2">{type.type_name_ar}</CardTitle>
                      <div className="space-y-1 text-sm text-gray-600">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4" />
                          <span>{company?.company_name || 'غير محدد'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MessageSquare className="w-4 h-4" />
                          <span>{provider?.connection_name || 'لا يوجد مزود'}</span>
                        </div>
                      </div>
                    </div>
                    {anyEnabled ? (
                      <Badge className="bg-green-100 text-green-800">
                        <CheckCircle className="w-3 h-3 ml-1" />
                        مفعّل
                      </Badge>
                    ) : (
                      <Badge className="bg-gray-100 text-gray-800">
                        <XCircle className="w-3 h-3 ml-1" />
                        معطل
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <Button
                    onClick={() => runDiagnostics(type.id)}
                    disabled={testing}
                    className="w-full bg-gradient-to-r from-blue-600 to-blue-700"
                    size="sm"
                  >
                    {testing ? (
                      <>
                        <RefreshCw className="w-4 h-4 ml-2 animate-spin" />
                        جاري الفحص...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4 ml-2" />
                        فحص الإعدادات
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Diagnostics Results */}
        {testResult && (
          <div className="space-y-6">
            <Card className="shadow-xl border-2 border-blue-200">
              <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b-2">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <FileText className="w-6 h-6 text-blue-600" />
                  نتائج الفحص: {testResult.requestType?.type_name_ar}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                {/* Critical Issues */}
                {testResult.issues.length > 0 && (
                  <Alert className="border-red-300 bg-red-50">
                    <AlertCircle className="h-5 w-5 text-red-600" />
                    <AlertDescription>
                      <div className="font-bold text-red-900 mb-2">🚨 مشاكل حرجة ({testResult.issues.length})</div>
                      <ul className="space-y-1 text-red-800">
                        {testResult.issues.map((issue, idx) => (
                          <li key={idx}>{issue}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}

                {/* Warnings */}
                {testResult.warnings.length > 0 && (
                  <Alert className="border-amber-300 bg-amber-50">
                    <AlertCircle className="h-5 w-5 text-amber-600" />
                    <AlertDescription>
                      <div className="font-bold text-amber-900 mb-2">⚠️ تحذيرات ({testResult.warnings.length})</div>
                      <ul className="space-y-1 text-amber-800">
                        {testResult.warnings.map((warning, idx) => (
                          <li key={idx}>{warning}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}

                {/* Success */}
                {testResult.success.length > 0 && (
                  <Alert className="border-green-300 bg-green-50">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                    <AlertDescription>
                      <div className="font-bold text-green-900 mb-2">✅ نجح ({testResult.success.length})</div>
                      <ul className="space-y-1 text-green-800">
                        {testResult.success.map((success, idx) => (
                          <li key={idx}>{success}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}

                {/* Detailed SMS Settings */}
                <Card className="border-2 border-purple-200">
                  <CardHeader className="bg-purple-50 border-b">
                    <CardTitle className="text-lg">📲 تفاصيل إعدادات SMS</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4">
                    <div className="space-y-3">
                      {Object.entries(testResult.smsSettings).map(([key, settings]) => {
                        const scenarioLabels = {
                          on_request_created: 'عند إنشاء الطلب',
                          on_intermediate_approval: 'عند الاعتماد الوسيط',
                          on_final_approval: 'عند الاعتماد النهائي',
                          on_request_rejected: 'عند رفض الطلب',
                          on_request_cancelled: 'عند إلغاء الطلب',
                          reminder_for_pending: 'تذكير للمعلقات'
                        };

                        return (
                          <div key={key} className="p-3 bg-gray-50 rounded-lg border">
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-semibold">{scenarioLabels[key] || key}</span>
                              {settings?.enabled ? (
                                <Badge className="bg-green-100 text-green-800">مفعّل</Badge>
                              ) : (
                                <Badge className="bg-gray-200 text-gray-600">معطل</Badge>
                              )}
                            </div>
                            {settings?.enabled && (
                              <div className="text-sm text-gray-600 space-y-1">
                                {settings.notify_creator && <div>• إشعار منشئ الطلب</div>}
                                {settings.notify_first_approver && <div>• إشعار المعتمد الأول</div>}
                                {settings.notify_next_approver && <div>• إشعار المعتمد التالي</div>}
                                {settings.notify_all_approvers && <div>• إشعار جميع المعتمدين</div>}
                                {settings.template_creator_ar && (
                                  <div className="mt-2 p-2 bg-white rounded border text-xs">
                                    <strong>قالب منشئ الطلب:</strong> {settings.template_creator_ar.substring(0, 100)}...
                                  </div>
                                )}
                                {settings.template_approver_ar && (
                                  <div className="mt-2 p-2 bg-white rounded border text-xs">
                                    <strong>قالب المعتمد:</strong> {settings.template_approver_ar.substring(0, 100)}...
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                {/* Approval Levels */}
                {testResult.approvalSettings.length > 0 && (
                  <Card className="border-2 border-indigo-200">
                    <CardHeader className="bg-indigo-50 border-b">
                      <CardTitle className="text-lg">🛡️ مستويات الاعتماد ({testResult.approvalSettings.length})</CardTitle>
                    </CardHeader>
                    <CardContent className="p-4">
                      <div className="space-y-2">
                        {testResult.approvalSettings.sort((a, b) => a.level - b.level).map((setting) => {
                          const approverIds = setting.approver_user_ids || 
                                             (setting.approver_user_id ? [setting.approver_user_id] : []);
                          
                          return (
                            <div key={setting.id} className="p-3 bg-gray-50 rounded-lg border">
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-2">
                                    <Badge className="bg-blue-100 text-blue-800">المستوى {setting.level}</Badge>
                                    {setting.description && (
                                      <span className="text-sm text-gray-600">{setting.description}</span>
                                    )}
                                  </div>
                                  <div className="space-y-1 text-sm">
                                    {approverIds.map(approverId => {
                                      const user = users.find(u => u.id === approverId);
                                      return (
                                        <div key={approverId} className="flex items-center gap-2">
                                          <User className="w-4 h-4 text-gray-500" />
                                          <span>{user?.full_name || 'غير موجود'}</span>
                                          {user?.phone_number ? (
                                            <Badge className="bg-green-100 text-green-700 text-xs">
                                              <Phone className="w-3 h-3 ml-1" />
                                              {user.phone_number}
                                            </Badge>
                                          ) : (
                                            <Badge variant="outline" className="bg-red-50 text-red-600 text-xs">
                                              بدون جوال
                                            </Badge>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}