import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ArrowDown, Bell, User, AlertCircle, Edit, CheckCircle, XCircle, Clock, Settings, DollarSign, Users, RotateCcw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import ApproversSelector from "./ApproversSelector";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";

export default function ConfigurationFlowDiagram({ 
  approvalSettings, 
  users, 
  requestType,
  onUpdateLevel, 
  onUpdateApprovers,
  onUpdateRequestType 
}) {
  const sortedSettings = [...approvalSettings].sort((a, b) => a.level - b.level);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [editingLevel, setEditingLevel] = useState(null);
  const [templateText, setTemplateText] = useState('');
  const [editLevelData, setEditLevelData] = useState(null);

  const { data: defaultTemplates = [] } = useQuery({
    queryKey: ['default-sms-templates'],
    queryFn: () => base44.entities.DefaultSMSTemplates.list(),
  });

  const defaultTemplate = defaultTemplates[0] || {};

  const getUserNames = (userIds) => {
    if (!userIds || userIds.length === 0) return 'لم يتم التحديد';
    return userIds.map(id => {
      const user = users.find(u => u.id === id);
      return getUserDisplayName(user);
    }).join(' أو ');
  };

  const handleEditTemplate = (level, type, currentTemplate) => {
    setEditingTemplate({ level, type, currentTemplate });
    setTemplateText(currentTemplate);
  };

  const handleEditCreatorTemplate = (type, currentTemplate) => {
    setEditingTemplate({ level: 'creator', type, currentTemplate });
    setTemplateText(currentTemplate);
  };

  const handleLoadDefaultTemplate = () => {
    if (editingTemplate) {
      let defaultText = '';
      
      if (editingTemplate.level === 'creator') {
        if (editingTemplate.type === 'creator_on_creation') {
          defaultText = defaultTemplate.template_on_request_created_to_creator || 'تم استلام طلبك رقم {{request_number}} بنجاح وهو قيد المراجعة. المبلغ: {{amount}} ريال.';
        } else if (editingTemplate.type === 'creator_on_resubmission') {
          defaultText = defaultTemplate.template_on_resubmission_to_creator || 'تم إعادة إرسال طلبك رقم {{request_number}} بنجاح بعد التعديل. المبلغ: {{amount}} ريال.';
        }
      } else if (editingTemplate.type === 'to_approver') {
        defaultText = defaultTemplate.template_to_approver_on_arrival || 'مرحباً {{approver_name}}، لديك طلب رقم {{request_number}} بمبلغ {{amount}} ريال من {{creator_name}} يحتاج موافقتك.';
      } else if (editingTemplate.type === 'on_approve') {
        defaultText = defaultTemplate.template_to_creator_on_approve || 'تم اعتماد طلبك رقم {{request_number}} من المستوى {{level}} بواسطة {{approver_name}}.';
      } else if (editingTemplate.type === 'on_reject') {
        defaultText = defaultTemplate.template_to_creator_on_reject || 'تم رفض طلبك رقم {{request_number}} من قبل {{approver_name}}. السبب: {{comment}}';
      } else if (editingTemplate.type === 'on_return_to_creator') {
        defaultText = defaultTemplate.template_on_return_to_creator || 'تم إرجاع طلبك رقم {{request_number}} للتعديل بواسطة {{approver_name}} بسبب: {{comment}}';
      } else if (editingTemplate.type === 'on_return_to_approvers') {
        defaultText = defaultTemplate.template_on_return_to_approvers || 'الطلب رقم {{request_number}} الذي وافقت عليه تم إرجاعه للتعديل بواسطة {{approver_name}} بسبب: {{comment}}';
      } else if (editingTemplate.type === 'on_resubmission_to_approver') {
        defaultText = defaultTemplate.template_on_resubmission_to_approver || 'مرحباً {{approver_name}}، تم إعادة إرسال الطلب رقم {{request_number}} من {{creator_name}} (مبلغ: {{amount}} ريال) بعد التعديل، ويحتاج موافقتك.';
      }
      
      setTemplateText(defaultText);
    }
  };

  const handleSaveTemplate = () => {
    if (editingTemplate) {
      if (editingTemplate.level === 'creator' && onUpdateRequestType) {
        const smsSettings = requestType.sms_notification_settings || {};
        const onCreated = smsSettings.on_request_created || {};
        
        if (editingTemplate.type === 'creator_on_creation') {
          onCreated.template_creator_ar = templateText;
        } else if (editingTemplate.type === 'creator_on_resubmission') {
          onCreated.template_creator_resubmit_ar = templateText;
        }
        
        smsSettings.on_request_created = onCreated;
        
        onUpdateRequestType({
          ...requestType,
          sms_notification_settings: smsSettings
        });
      } else if (onUpdateLevel) {
        const setting = sortedSettings.find(s => s.level === editingTemplate.level);
        if (setting) {
          const updates = { ...setting };
          if (editingTemplate.type === 'to_approver') {
            updates.sms_template_to_approver = templateText;
          } else if (editingTemplate.type === 'on_approve') {
            updates.sms_template_on_approve = templateText;
          } else if (editingTemplate.type === 'on_reject') {
            updates.sms_template_on_reject = templateText;
          } else if (editingTemplate.type === 'on_return_to_creator') {
            updates.sms_template_on_return_to_creator = templateText;
          } else if (editingTemplate.type === 'on_return_to_approvers') {
            updates.sms_template_on_return_to_approvers = templateText;
          } else if (editingTemplate.type === 'on_resubmission_to_approver') {
            updates.sms_template_on_resubmission_to_approver = templateText;
          }
          onUpdateLevel(setting.id, updates);
        }
      }
    }
    setEditingTemplate(null);
    setTemplateText('');
  };

  const handleToggleCreatorNotification = () => {
    if (onUpdateRequestType) {
      const smsSettings = requestType.sms_notification_settings || {};
      const onCreated = smsSettings.on_request_created || {};
      onCreated.notify_creator = !onCreated.notify_creator;
      smsSettings.on_request_created = onCreated;
      
      onUpdateRequestType({
        ...requestType,
        sms_notification_settings: smsSettings
      });
    }
  };

  const handleToggleNotification = (level, type) => {
    const setting = sortedSettings.find(s => s.level === level);
    if (setting && onUpdateLevel) {
      const updates = { ...setting };
      if (type === 'to_approver') {
        updates.notify_approver_on_arrival = !setting.notify_approver_on_arrival;
      } else if (type === 'on_approve') {
        updates.notify_creator_on_approve = !setting.notify_creator_on_approve;
      } else if (type === 'on_reject') {
        updates.notify_creator_on_reject = !setting.notify_creator_on_reject;
      } else if (type === 'on_return_to_creator') {
        updates.notify_creator_on_return = !setting.notify_creator_on_return;
      } else if (type === 'on_return_to_approvers') {
        updates.notify_approvers_on_return = !setting.notify_approvers_on_return;
      } else if (type === 'on_resubmission_to_approver') {
        updates.notify_approver_on_resubmission = !setting.notify_approver_on_resubmission;
      }
      onUpdateLevel(setting.id, updates);
    }
  };

  const handleToggleStage = (level, stageType) => {
    const setting = sortedSettings.find(s => s.level === level);
    if (setting && onUpdateLevel) {
      const updates = { ...setting };
      if (stageType === 'financial') {
        updates.is_financial_execution_stage = !setting.is_financial_execution_stage;
      } else if (stageType === 'accounting') {
        updates.is_accounting_entry_stage = !setting.is_accounting_entry_stage;
      }
      onUpdateLevel(setting.id, updates);
    }
  };

  const handleEditLevel = (level) => {
    const setting = sortedSettings.find(s => s.level === level);
    if (setting) {
      setEditingLevel(level);
      setEditLevelData({
        description: setting.description || '',
        amount_threshold: setting.amount_threshold || 0,
        time_limit_minutes: setting.time_limit_minutes || 0,
        approver_user_ids: setting.approver_user_ids || [],
        is_financial_execution_stage: setting.is_financial_execution_stage || false,
        is_accounting_entry_stage: setting.is_accounting_entry_stage || false,
      });
    }
  };

  const handleSaveLevel = () => {
    if (editingLevel !== null && onUpdateLevel) {
      const setting = sortedSettings.find(s => s.level === editingLevel);
      if (setting) {
        onUpdateLevel(setting.id, { ...setting, ...editLevelData });
      }
    }
    setEditingLevel(null);
    setEditLevelData(null);
  };

  const creatorNotificationEnabled = requestType?.sms_notification_settings?.on_request_created?.notify_creator || false;
  const creatorTemplate = requestType?.sms_notification_settings?.on_request_created?.template_creator_ar || 'تم استلام طلبك رقم {{request_number}} بنجاح وهو قيد المراجعة. المبلغ: {{amount}} ريال.';
  const creatorResubmitTemplate = requestType?.sms_notification_settings?.on_request_created?.template_creator_resubmit_ar || 'تم إعادة إرسال طلبك رقم {{request_number}} بنجاح بعد التعديل. المبلغ: {{amount}} ريال.';

  const hasFinancialStage = sortedSettings.some(s => s.is_financial_execution_stage);
  const hasAccountingStage = sortedSettings.some(s => s.is_accounting_entry_stage);

  return (
    <div className="space-y-4">
      {/* Creator Notification Card */}
      <Card className="border-2 border-blue-300 bg-gradient-to-br from-blue-50 to-indigo-50">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="w-5 h-5 text-blue-600" />
              إشعار المنشئ عند إنشاء أو إعادة إرسال الطلب
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge className={creatorNotificationEnabled ? "bg-green-600" : "bg-gray-400"}>
                {creatorNotificationEnabled ? "مفعّل" : "معطّل"}
              </Badge>
              <Switch 
                checked={creatorNotificationEnabled} 
                onCheckedChange={handleToggleCreatorNotification}
              />
            </div>
          </div>
        </CardHeader>
        {creatorNotificationEnabled && (
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-blue-700">عند إنشاء الطلب</Label>
              <div 
                onClick={() => handleEditCreatorTemplate('creator_on_creation', creatorTemplate)}
                className="bg-white p-3 rounded-lg border-2 border-blue-200 cursor-pointer hover:border-blue-400 transition-colors group"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-gray-700 flex-1 italic">"{creatorTemplate}"</p>
                  <Edit className="w-4 h-4 text-gray-400 group-hover:text-blue-600 transition-colors flex-shrink-0" />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-semibold text-teal-700">عند إعادة إرسال الطلب بعد التعديل</Label>
              <div 
                onClick={() => handleEditCreatorTemplate('creator_on_resubmission', creatorResubmitTemplate)}
                className="bg-white p-3 rounded-lg border-2 border-teal-200 cursor-pointer hover:border-teal-400 transition-colors group"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-gray-700 flex-1 italic">"{creatorResubmitTemplate}"</p>
                  <Edit className="w-4 h-4 text-gray-400 group-hover:text-teal-600 transition-colors flex-shrink-0" />
                </div>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Approval Levels */}
      {sortedSettings.map((setting, index) => {
        const isLastLevel = index === sortedSettings.length - 1;

        return (
          <Card key={setting.id} className="border-2 border-indigo-300 bg-gradient-to-br from-indigo-50 to-purple-50">
            <CardHeader className="pb-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center shadow-md">
                      <span className="text-white font-bold text-lg">{setting.level}</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-gray-900 text-lg">
                        {setting.description || `المستوى ${setting.level}`}
                      </h3>
                    </div>
                  </div>

                  {/* Level Info */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Approvers */}
                    <div className="bg-white rounded-lg p-3 border border-indigo-200">
                      <div className="flex items-center gap-2 mb-2">
                        <Users className="w-4 h-4 text-indigo-600" />
                        <span className="text-xs font-semibold text-gray-600">المعتمدون</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {(setting.approver_user_ids || []).map(userId => {
                          const user = users.find(u => u.id === userId);
                          return (
                            <Badge key={userId} variant="secondary" className="text-xs">
                              {getUserDisplayName(user)}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>

                    {/* Amount Threshold */}
                    {setting.amount_threshold > 0 && (
                      <div className="bg-amber-50 rounded-lg p-3 border border-amber-200">
                        <div className="flex items-center gap-2 mb-1">
                          <DollarSign className="w-4 h-4 text-amber-600" />
                          <span className="text-xs font-semibold text-gray-600">الحد الأدنى</span>
                        </div>
                        <p className="text-sm font-bold text-amber-800">
                          {setting.amount_threshold.toLocaleString('ar-SA')} ريال
                        </p>
                      </div>
                    )}

                    {/* Time Limit */}
                    {setting.time_limit_minutes > 0 && (
                      <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                        <div className="flex items-center gap-2 mb-1">
                          <Clock className="w-4 h-4 text-blue-600" />
                          <span className="text-xs font-semibold text-gray-600">الحد الزمني</span>
                        </div>
                        <p className="text-sm font-bold text-blue-800">
                          {Math.floor(setting.time_limit_minutes / 1440)}ي {Math.floor((setting.time_limit_minutes % 1440) / 60)}س
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Stages */}
                  {(setting.is_financial_execution_stage || setting.is_accounting_entry_stage) && (
                    <div className="flex gap-2 mt-3">
                      {setting.is_financial_execution_stage && (
                        <Badge className="bg-blue-600 text-white">💰 التنفيذ المالي</Badge>
                      )}
                      {setting.is_accounting_entry_stage && (
                        <Badge className="bg-purple-600 text-white">📒 التقييد المحاسبي</Badge>
                      )}
                    </div>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleEditLevel(setting.level)}
                  className="bg-white shrink-0"
                >
                  <Settings className="w-4 h-4 ml-1" />
                  تعديل
                </Button>
              </div>
            </CardHeader>

            <CardContent className="pt-0 space-y-3">
              {/* Notifications */}
                              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
                {/* On Arrival */}
                <div className={`rounded-lg p-3 border-2 ${setting.notify_approver_on_arrival ? 'bg-blue-50 border-blue-300' : 'bg-gray-50 border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Bell className={`w-4 h-4 ${setting.notify_approver_on_arrival ? 'text-blue-600' : 'text-gray-400'}`} />
                      <span className="text-xs font-semibold">إشعار الوصول</span>
                    </div>
                    <Switch
                      checked={setting.notify_approver_on_arrival}
                      onCheckedChange={() => handleToggleNotification(setting.level, 'to_approver')}
                      className="scale-75"
                    />
                  </div>
                  {setting.notify_approver_on_arrival && (
                    <button
                      onClick={() => handleEditTemplate(setting.level, 'to_approver', setting.sms_template_to_approver)}
                      className="w-full text-right text-xs text-gray-600 hover:text-blue-600 transition-colors"
                    >
                      <Edit className="w-3 h-3 inline ml-1" />
                      تعديل القالب
                    </button>
                  )}
                </div>

                {/* On Approve */}
                <div className={`rounded-lg p-3 border-2 ${setting.notify_creator_on_approve ? 'bg-green-50 border-green-300' : 'bg-gray-50 border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle className={`w-4 h-4 ${setting.notify_creator_on_approve ? 'text-green-600' : 'text-gray-400'}`} />
                      <span className="text-xs font-semibold">عند الموافقة</span>
                    </div>
                    <Switch
                      checked={setting.notify_creator_on_approve}
                      onCheckedChange={() => handleToggleNotification(setting.level, 'on_approve')}
                      className="scale-75"
                    />
                  </div>
                  {setting.notify_creator_on_approve && (
                    <button
                      onClick={() => handleEditTemplate(setting.level, 'on_approve', setting.sms_template_on_approve)}
                      className="w-full text-right text-xs text-gray-600 hover:text-green-600 transition-colors"
                    >
                      <Edit className="w-3 h-3 inline ml-1" />
                      تعديل القالب
                    </button>
                  )}
                </div>

                {/* On Reject */}
                <div className={`rounded-lg p-3 border-2 ${setting.notify_creator_on_reject ? 'bg-red-50 border-red-300' : 'bg-gray-50 border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <XCircle className={`w-4 h-4 ${setting.notify_creator_on_reject ? 'text-red-600' : 'text-gray-400'}`} />
                      <span className="text-xs font-semibold">عند الرفض</span>
                    </div>
                    <Switch
                      checked={setting.notify_creator_on_reject}
                      onCheckedChange={() => handleToggleNotification(setting.level, 'on_reject')}
                      className="scale-75"
                    />
                  </div>
                  {setting.notify_creator_on_reject && (
                    <button
                      onClick={() => handleEditTemplate(setting.level, 'on_reject', setting.sms_template_on_reject)}
                      className="w-full text-right text-xs text-gray-600 hover:text-red-600 transition-colors"
                    >
                      <Edit className="w-3 h-3 inline ml-1" />
                      تعديل القالب
                    </button>
                  )}
                </div>

                {/* On Return to Creator */}
                <div className={`rounded-lg p-3 border-2 ${setting.notify_creator_on_return ? 'bg-orange-50 border-orange-300' : 'bg-gray-50 border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <RotateCcw className={`w-4 h-4 ${setting.notify_creator_on_return ? 'text-orange-600' : 'text-gray-400'}`} />
                      <span className="text-xs font-semibold">إرجاع للمنشئ</span>
                    </div>
                    <Switch
                      checked={setting.notify_creator_on_return !== false}
                      onCheckedChange={() => handleToggleNotification(setting.level, 'on_return_to_creator')}
                      className="scale-75"
                    />
                  </div>
                  {setting.notify_creator_on_return !== false && (
                    <button
                      onClick={() => handleEditTemplate(setting.level, 'on_return_to_creator', setting.sms_template_on_return_to_creator || 'تم إرجاع طلبك رقم {{request_number}} للتعديل بواسطة {{approver_name}} بسبب: {{comment}}')}
                      className="w-full text-right text-xs text-gray-600 hover:text-orange-600 transition-colors"
                    >
                      <Edit className="w-3 h-3 inline ml-1" />
                      تعديل القالب
                    </button>
                  )}
                </div>

                {/* On Return to Previous Approvers */}
                <div className={`rounded-lg p-3 border-2 ${setting.notify_approvers_on_return ? 'bg-amber-50 border-amber-300' : 'bg-gray-50 border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Bell className={`w-4 h-4 ${setting.notify_approvers_on_return ? 'text-amber-600' : 'text-gray-400'}`} />
                      <span className="text-xs font-semibold">إرجاع للمعتمدين</span>
                    </div>
                    <Switch
                      checked={setting.notify_approvers_on_return !== false}
                      onCheckedChange={() => handleToggleNotification(setting.level, 'on_return_to_approvers')}
                      className="scale-75"
                    />
                  </div>
                  {setting.notify_approvers_on_return !== false && (
                    <button
                      onClick={() => handleEditTemplate(setting.level, 'on_return_to_approvers', setting.sms_template_on_return_to_approvers || 'الطلب رقم {{request_number}} الذي وافقت عليه تم إرجاعه للتعديل بواسطة {{approver_name}} بسبب: {{comment}}')}
                      className="w-full text-right text-xs text-gray-600 hover:text-amber-600 transition-colors"
                    >
                      <Edit className="w-3 h-3 inline ml-1" />
                      تعديل القالب
                    </button>
                  )}
                </div>

                {/* On Resubmission to Approver */}
                <div className={`rounded-lg p-3 border-2 ${setting.notify_approver_on_resubmission !== false ? 'bg-cyan-50 border-cyan-300' : 'bg-gray-50 border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Bell className={`w-4 h-4 ${setting.notify_approver_on_resubmission !== false ? 'text-cyan-600' : 'text-gray-400'}`} />
                      <span className="text-xs font-semibold">إعادة إرسال الطلب بعد التعديل للمعتمد</span>
                    </div>
                    <Switch
                      checked={setting.notify_approver_on_resubmission !== false}
                      onCheckedChange={() => handleToggleNotification(setting.level, 'on_resubmission_to_approver')}
                      className="scale-75"
                    />
                  </div>
                  {setting.notify_approver_on_resubmission !== false && (
                    <button
                      onClick={() => handleEditTemplate(setting.level, 'on_resubmission_to_approver', setting.sms_template_on_resubmission_to_approver || 'مرحباً {{approver_name}}، تم إعادة إرسال الطلب رقم {{request_number}} من {{creator_name}} (مبلغ: {{amount}} ريال) بعد التعديل، ويحتاج موافقتك.')}
                      className="w-full text-right text-xs text-gray-600 hover:text-cyan-600 transition-colors"
                    >
                      <Edit className="w-3 h-3 inline ml-1" />
                      تعديل القالب
                    </button>
                  )}
                </div>
              </div>

              {/* Flow Arrow */}
              {!isLastLevel && (
                <div className="flex justify-center py-2">
                  <ArrowDown className="w-6 h-6 text-indigo-400" />
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      {/* Final Success */}
      {sortedSettings.length > 0 && (
        <Card className="border-2 border-green-400 bg-gradient-to-br from-green-100 to-emerald-100">
          <CardContent className="p-6 text-center">
            <div className="flex items-center justify-center gap-3">
              <CheckCircle className="w-8 h-8 text-green-600" />
              <div>
                <h3 className="font-bold text-xl text-green-900">اكتمال الاعتماد</h3>
                <p className="text-sm text-green-700">الطلب جاهز للتنفيذ المالي والتقييد المحاسبي</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {sortedSettings.length === 0 && (
        <Card className="border-2 border-dashed border-gray-300">
          <CardContent className="p-12 text-center">
            <AlertCircle className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <h3 className="font-bold text-gray-900 mb-2 text-lg">لا توجد مستويات اعتماد</h3>
            <p className="text-sm text-gray-600">اضغط على "إضافة مستوى" أعلاه لإنشاء أول مستوى اعتماد</p>
          </CardContent>
        </Card>
      )}

      {/* Template Editor Dialog */}
      <Dialog open={editingTemplate !== null} onOpenChange={(open) => !open && setEditingTemplate(null)}>
        <DialogContent dir="rtl" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>تعديل قالب الرسالة</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between mb-2">
                <Label>نص الرسالة</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleLoadDefaultTemplate}
                  className="text-xs"
                >
                  القالب الافتراضي
                </Button>
              </div>
              <Textarea
                value={templateText}
                onChange={(e) => setTemplateText(e.target.value)}
                rows={4}
                placeholder="اكتب نص الرسالة هنا..."
              />
            </div>
            <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
              <p className="text-sm font-semibold mb-2">المتغيرات المتاحة:</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white rounded px-2 py-1">{'{{approver_name}}'} - اسم المعتمد</div>
                <div className="bg-white rounded px-2 py-1">{'{{request_number}}'} - رقم الطلب</div>
                <div className="bg-white rounded px-2 py-1">{'{{amount}}'} - المبلغ</div>
                <div className="bg-white rounded px-2 py-1">{'{{creator_name}}'} - اسم المنشئ</div>
                <div className="bg-white rounded px-2 py-1">{'{{level}}'} - رقم المستوى</div>
                <div className="bg-white rounded px-2 py-1">{'{{comment}}'} - سبب الرفض</div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingTemplate(null)}>إلغاء</Button>
            <Button onClick={handleSaveTemplate}>حفظ التغييرات</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Level Editor Dialog */}
      <Dialog open={editingLevel !== null} onOpenChange={(open) => !open && setEditingLevel(null)}>
        <DialogContent dir="rtl" className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="w-5 h-5" />
              تعديل المستوى {editingLevel}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-4 space-y-6">
            {/* Approvers */}
            <div className="space-y-2">
              <Label className="text-base font-bold">المعتمدون *</Label>
              <ApproversSelector
                users={users}
                selectedApproverIds={editLevelData?.approver_user_ids || []}
                onSelectionChange={(ids) => setEditLevelData(prev => ({ ...prev, approver_user_ids: ids }))}
              />
            </div>

            {/* Basic Info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>الوصف</Label>
                <Input 
                  value={editLevelData?.description || ''} 
                  onChange={(e) => setEditLevelData(prev => ({ ...prev, description: e.target.value }))} 
                  placeholder="مثال: موافقة مدير القسم" 
                />
              </div>
              <div className="space-y-2">
                <Label>الحد الأدنى للمبلغ (ريال)</Label>
                <Input 
                  type="number" 
                  min="0" 
                  step="0.01" 
                  value={editLevelData?.amount_threshold || 0} 
                  onChange={(e) => setEditLevelData(prev => ({ ...prev, amount_threshold: parseFloat(e.target.value) || 0 }))} 
                />
              </div>
            </div>

            {/* Time Limit */}
            <div className="space-y-2">
              <Label>الحد الزمني (بالدقائق)</Label>
              <Input 
                type="number" 
                min="0" 
                value={editLevelData?.time_limit_minutes || 0} 
                onChange={(e) => setEditLevelData(prev => ({ ...prev, time_limit_minutes: parseInt(e.target.value) || 0 }))} 
                placeholder="0 = بدون حد | 1440 = يوم"
              />
              {editLevelData?.time_limit_minutes > 0 && (
                <p className="text-xs text-blue-600">
                  = {Math.floor(editLevelData.time_limit_minutes / 1440)} يوم و {Math.floor((editLevelData.time_limit_minutes % 1440) / 60)} ساعة
                </p>
              )}
            </div>

            {/* Stages */}
            <div className="space-y-3">
              <Label className="text-base font-bold">المراحل التنفيذية</Label>
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border">
                <Label>مرحلة التنفيذ المالي</Label>
                <Switch
                  checked={editLevelData?.is_financial_execution_stage || false}
                  onCheckedChange={(checked) => setEditLevelData(prev => ({ ...prev, is_financial_execution_stage: checked }))}
                  disabled={!editLevelData?.is_financial_execution_stage && hasFinancialStage}
                />
              </div>
              <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg border">
                <Label>مرحلة التقييد المحاسبي</Label>
                <Switch
                  checked={editLevelData?.is_accounting_entry_stage || false}
                  onCheckedChange={(checked) => setEditLevelData(prev => ({ ...prev, is_accounting_entry_stage: checked }))}
                  disabled={!editLevelData?.is_accounting_entry_stage && hasAccountingStage}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingLevel(null)}>إلغاء</Button>
            <Button 
              onClick={handleSaveLevel}
              disabled={!editLevelData?.approver_user_ids?.length}
            >
              حفظ التغييرات
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}