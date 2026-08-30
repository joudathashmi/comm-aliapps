
import React, { useState, useRef } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, CheckCircle, AlertCircle, MessageSquare, Hash, Sparkles, RotateCcw, Plus, ChevronDown, ChevronUp, ToggleLeft, ToggleRight } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

export default function SMSNotificationSettings({ settings, onChange }) {
  const { toast } = useToast();
  const [copiedVar, setCopiedVar] = useState(null);
  const [isVariablesOpen, setIsVariablesOpen] = useState(false);
  const [openScenarios, setOpenScenarios] = useState({});
  const textareaRefs = useRef({});

  // Default templates with suggested text
  const defaultTemplates = {
    on_request_created: {
      template_creator_ar: "تم استلام طلبك رقم {{request_number}} بنجاح وهو قيد المراجعة. المبلغ: {{amount}} ريال.",
      template_approver_ar: "لديك طلب جديد يتطلب موافقتك. رقم الطلب: {{request_number}}، المبلغ: {{amount}} ريال، مقدم الطلب: {{creator_name}}."
    },
    on_intermediate_approval: {
      template_creator_ar: "تم اعتماد طلبك رقم {{request_number}} من المستوى {{level}} وهو الآن في مرحلة المستوى التالي.",
      template_approver_ar: "تمت الموافقة على طلب رقم {{request_number}} وبات الآن بانتظار موافقتك. المبلغ: {{amount}} ريال."
    },
    on_request_rejected: {
      template_creator_ar: "تم رفض طلبك رقم {{request_number}} من قِبل {{approver_name}}. السبب: {{comment}}.",
      template_approver_ar: "تم رفض الطلب رقم {{request_number}} من قِبل {{approver_name}}. السبب: {{comment}}."
    },
    on_final_approval: {
      template_creator_ar: "تهانينا! تم اعتماد طلبك رقم {{request_number}} بالكامل وجاهز للتنفيذ. المبلغ: {{amount}} ريال.",
      template_approver_ar: "تم اعتماد طلب رقم {{request_number}} بالكامل. المبلغ: {{amount}} ريال، مقدم الطلب: {{creator_name}}."
    },
    on_request_cancelled: {
      template_creator_ar: "تم إلغاء طلبك رقم {{request_number}}.",
      template_approver_ar: "تم إلغاء الطلب رقم {{request_number}}."
    },
    reminder_for_pending: {
      template_approver_ar: "تذكير: طلب رقم {{request_number}} ما زال بانتظار موافقتك. المبلغ: {{amount}} ريال."
    }
  };

  const notificationScenarios = [
    {
      key: "on_request_created",
      title: "عند إنشاء الطلب",
      description: "إرسال إشعار عند إنشاء طلب جديد",
      icon: MessageSquare,
      color: "from-blue-500 to-blue-600",
      bgColor: "bg-blue-50",
      borderColor: "border-blue-200",
      recipients: [
        { key: "notify_creator", label: "منشئ الطلب", templateKey: "template_creator_ar", emoji: "👤" },
        { key: "notify_first_approver", label: "المعتمد الأول", templateKey: "template_approver_ar", emoji: "✅" }
      ]
    },
    {
      key: "on_intermediate_approval",
      title: "عند الاعتماد الوسيط",
      description: "إرسال إشعار عند اعتماد مستوى وسيط",
      icon: CheckCircle,
      color: "from-green-500 to-emerald-600",
      bgColor: "bg-green-50",
      borderColor: "border-green-200",
      recipients: [
        { key: "notify_creator", label: "منشئ الطلب", templateKey: "template_creator_ar", emoji: "👤" },
        { key: "notify_next_approver", label: "المعتمد التالي", templateKey: "template_approver_ar", emoji: "⏭️" }
      ]
    },
    {
      key: "on_request_rejected",
      title: "عند رفض الطلب",
      description: "إرسال إشعار عند رفض الطلب",
      icon: AlertCircle,
      color: "from-red-500 to-rose-600",
      bgColor: "bg-red-50",
      borderColor: "border-red-200",
      recipients: [
        { key: "notify_creator", label: "منشئ الطلب", templateKey: "template_creator_ar", emoji: "👤" },
        { key: "notify_all_approvers", label: "جميع المعتمدين", templateKey: "template_approver_ar", emoji: "👥" }
      ]
    },
    {
      key: "on_final_approval",
      title: "عند الاعتماد النهائي",
      description: "إرسال إشعار عند الاعتماد الكامل",
      icon: CheckCircle,
      color: "from-emerald-500 to-teal-600",
      bgColor: "bg-emerald-50",
      borderColor: "border-emerald-200",
      recipients: [
        { key: "notify_creator", label: "منشئ الطلب", templateKey: "template_creator_ar", emoji: "🎉" },
        { key: "notify_all_approvers", label: "جميع المعتمدين", templateKey: "template_approver_ar", emoji: "👥" }
      ]
    },
    {
      key: "on_request_cancelled",
      title: "عند إلغاء الطلب",
      description: "إرسال إشعار عند إلغاء الطلب",
      icon: AlertCircle,
      color: "from-gray-500 to-gray-600",
      bgColor: "bg-gray-50",
      borderColor: "border-gray-200",
      recipients: [
        { key: "notify_creator", label: "منشئ الطلب", templateKey: "template_creator_ar", emoji: "👤" },
        { key: "notify_all_approvers", label: "جميع المعتمدين", templateKey: "template_approver_ar", emoji: "👥" }
      ]
    },
    {
      key: "reminder_for_pending",
      title: "تذكير للطلبات المعلقة",
      description: "إرسال تذكير للطلبات التي لم يتم اعتمادها",
      icon: MessageSquare,
      color: "from-amber-500 to-orange-600",
      bgColor: "bg-amber-50",
      borderColor: "border-amber-200",
      recipients: [
        { key: "notify_approver", label: "المعتمد الحالي", templateKey: "template_approver_ar", emoji: "⏰" }
      ]
    }
  ];

  const availableVariables = [
    { var: "{{request_number}}", desc: "رقم الطلب", example: "REQ-12345", icon: "🔢", color: "bg-blue-100 text-blue-700 border-blue-300" },
    { var: "{{amount}}", desc: "المبلغ", example: "5000", icon: "💰", color: "bg-green-100 text-green-700 border-green-300" },
    { var: "{{creator_name}}", desc: "اسم منشئ الطلب", example: "أحمد محمد", icon: "👤", color: "bg-purple-100 text-purple-700 border-purple-300" },
    { var: "{{approver_name}}", desc: "اسم المعتمد", example: "خالد علي", icon: "✅", color: "bg-indigo-100 text-indigo-700 border-indigo-300" },
    { var: "{{level}}", desc: "رقم المستوى", example: "2", icon: "📊", color: "bg-pink-100 text-pink-700 border-pink-300" },
    { var: "{{comment}}", desc: "التعليق/السبب", example: "يحتاج مستندات", icon: "💬", color: "bg-orange-100 text-orange-700 border-orange-300" },
    { var: "{{status}}", desc: "حالة الطلب", example: "معتمد", icon: "📋", color: "bg-teal-100 text-teal-700 border-teal-300" },
    { var: "{{company_name}}", desc: "اسم الشركة", example: "شركة الأمثل", icon: "🏢", color: "bg-cyan-100 text-cyan-700 border-cyan-300" }
  ];

  const handleToggleScenario = (scenarioKey, enabled) => {
    onChange({
      ...settings,
      [scenarioKey]: {
        ...settings[scenarioKey],
        enabled
      }
    });
  };

  const handleToggleRecipient = (scenarioKey, recipientKey, enabled) => {
    onChange({
      ...settings,
      [scenarioKey]: {
        ...settings[scenarioKey],
        [recipientKey]: enabled
      }
    });
  };

  const handleTemplateChange = (scenarioKey, templateKey, value) => {
    onChange({
      ...settings,
      [scenarioKey]: {
        ...settings[scenarioKey],
        [templateKey]: value
      }
    });
  };

  const insertVariable = (scenarioKey, templateKey, variable) => {
    const textareaId = `${scenarioKey}_${templateKey}`;
    const textarea = textareaRefs.current[textareaId];
    
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const currentValue = settings[scenarioKey]?.[templateKey] || defaultTemplates[scenarioKey]?.[templateKey] || '';
      
      const newValue = currentValue.substring(0, start) + variable + currentValue.substring(end);
      
      handleTemplateChange(scenarioKey, templateKey, newValue);
      
      setTimeout(() => {
        textarea.focus();
        const newCursorPos = start + variable.length;
        textarea.setSelectionRange(newCursorPos, newCursorPos);
      }, 0);
      
      toast({
        title: "تمت الإضافة ✅",
        description: `تم إضافة ${variable}`,
      });
    }
  };

  const loadDefaultTemplate = (scenarioKey, templateKey) => {
    const defaultValue = defaultTemplates[scenarioKey]?.[templateKey];
    if (defaultValue) {
      handleTemplateChange(scenarioKey, templateKey, defaultValue);
      toast({
        title: "تم التحميل ✅",
        description: "تم استعادة القالب الافتراضي",
      });
    }
  };

  const getCharacterCount = (text) => {
    const length = (text || '').length;
    const smsCount = Math.ceil(length / 153);
    return { length, smsCount };
  };

  const toggleScenario = (key) => {
    setOpenScenarios(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleToggleAll = (enable) => {
    const newSettings = { ...settings };
    notificationScenarios.forEach(scenario => {
      newSettings[scenario.key] = {
        ...newSettings[scenario.key],
        enabled: enable
      };
    });
    onChange(newSettings);
    
    if (enable) {
      // فتح جميع السيناريوهات عند التفعيل
      const allOpen = {};
      notificationScenarios.forEach(s => allOpen[s.key] = true);
      setOpenScenarios(allOpen);
    }
    
    toast({
      title: enable ? "تم التفعيل ✅" : "تم الإلغاء ✅",
      description: enable ? "تم تفعيل جميع السيناريوهات" : "تم إلغاء تفعيل جميع السيناريوهات",
    });
  };

  const allEnabled = notificationScenarios.every(s => settings[s.key]?.enabled);
  const anyEnabled = notificationScenarios.some(s => settings[s.key]?.enabled);

  return (
    <div className="space-y-6" dir="rtl">
      {/* Toggle All Button */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {allEnabled ? (
            <Button
              onClick={() => handleToggleAll(false)}
              className="bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 shadow-lg gap-2"
            >
              <ToggleLeft className="w-5 h-5" />
              إلغاء تفعيل الكل
            </Button>
          ) : (
            <Button
              onClick={() => handleToggleAll(true)}
              className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 shadow-lg gap-2"
            >
              <ToggleRight className="w-5 h-5" />
              تفعيل الكل
            </Button>
          )}
          {anyEnabled && !allEnabled && (
            <Badge className="bg-amber-100 text-amber-700 border border-amber-300">
              بعض السيناريوهات مفعلة
            </Badge>
          )}
        </div>
      </div>

      {/* Collapsible Variables Card */}
      <Collapsible open={isVariablesOpen} onOpenChange={setIsVariablesOpen}>
        <Card className="shadow-xl border-2 border-blue-200 bg-gradient-to-br from-blue-50 via-white to-blue-50">
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-blue-50/50 transition-colors">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-3 text-blue-900">
                  <div className="p-2 bg-blue-600 rounded-xl">
                    <Hash className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <div className="text-xl">المتغيرات الديناميكية</div>
                    <div className="text-sm font-normal text-blue-700 mt-1">
                      {isVariablesOpen ? 'اضغط للإخفاء' : 'اضغط لعرض جميع المتغيرات'}
                    </div>
                  </div>
                </CardTitle>
                {isVariablesOpen ? (
                  <ChevronUp className="w-6 h-6 text-blue-600" />
                ) : (
                  <ChevronDown className="w-6 h-6 text-blue-600" />
                )}
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="pt-0">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {availableVariables.map((v) => (
                  <button
                    key={v.var}
                    onClick={() => {
                      navigator.clipboard.writeText(v.var);
                      setCopiedVar(v.var);
                      setTimeout(() => setCopiedVar(null), 2000);
                      toast({
                        title: "تم النسخ ✅",
                        description: v.desc,
                      });
                    }}
                    className={`relative group p-3 rounded-xl border-2 transition-all hover:scale-105 hover:shadow-lg ${v.color}`}
                  >
                    <div className="text-2xl mb-2">{v.icon}</div>
                    <div className="font-mono text-xs font-bold truncate mb-1">{v.var}</div>
                    <div className="text-xs truncate">{v.desc}</div>
                    {copiedVar === v.var && (
                      <div className="absolute inset-0 bg-green-500 bg-opacity-90 rounded-xl flex items-center justify-center">
                        <CheckCircle className="w-8 h-8 text-white" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Notification Scenarios */}
      <div className="space-y-4">
        {notificationScenarios.map((scenario) => {
          const scenarioSettings = settings[scenario.key] || {};
          const Icon = scenario.icon;
          const isOpen = openScenarios[scenario.key];

          return (
            <Card key={scenario.key} className={`shadow-xl border-2 ${scenarioSettings.enabled ? scenario.borderColor : 'border-gray-200'} transition-all duration-300`}>
              <div 
                onClick={() => toggleScenario(scenario.key)}
                className={`${scenarioSettings.enabled ? scenario.bgColor : 'bg-gray-50'} border-b-2 p-6 cursor-pointer hover:opacity-90 transition-all duration-300`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1">
                    <div className={`p-3 rounded-2xl bg-gradient-to-br ${scenario.color} shadow-lg`}>
                      <Icon className="w-7 h-7 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="text-xl font-bold text-gray-900">{scenario.title}</h3>
                        {scenarioSettings.enabled && (
                          <Badge className="bg-green-100 text-green-700 border border-green-300">
                            مفعّل ✓
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-gray-600">{scenario.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <Switch
                      checked={scenarioSettings.enabled || false}
                      onCheckedChange={(checked) => {
                        handleToggleScenario(scenario.key, checked);
                        if (checked && !isOpen) {
                          setOpenScenarios(prev => ({ ...prev, [scenario.key]: true }));
                        }
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="data-[state=checked]:bg-green-500"
                    />
                    {scenarioSettings.enabled && (
                      isOpen ? (
                        <ChevronUp className="w-6 h-6 text-gray-600" />
                      ) : (
                        <ChevronDown className="w-6 h-6 text-gray-600" />
                      )
                    )}
                  </div>
                </div>
              </div>

              {scenarioSettings.enabled && isOpen && (
                <CardContent className="p-6 space-y-6">
                  {scenario.recipients.map((recipient) => (
                    <div key={recipient.key} className="bg-gradient-to-br from-gray-50 to-white p-6 rounded-2xl border-2 border-gray-200 shadow-md">
                      <div className="flex items-center justify-between mb-4 pb-4 border-b-2 border-gray-200">
                        <div className="flex items-center gap-3">
                          <div className="text-3xl">{recipient.emoji}</div>
                          <Label className="text-lg font-bold text-gray-900">{recipient.label}</Label>
                        </div>
                        <Switch
                          checked={scenarioSettings[recipient.key] !== false}
                          onCheckedChange={(checked) =>
                            handleToggleRecipient(scenario.key, recipient.key, checked)
                          }
                          className="data-[state=checked]:bg-blue-500"
                        />
                      </div>

                      {scenarioSettings[recipient.key] !== false && (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <Label className="text-sm font-bold text-gray-700">📝 نص الرسالة</Label>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => loadDefaultTemplate(scenario.key, recipient.templateKey)}
                              className="text-xs gap-2 border-2 hover:bg-blue-50 hover:border-blue-300"
                            >
                              <RotateCcw className="w-3 h-3" />
                              استعادة القالب الافتراضي
                            </Button>
                          </div>
                          
                          <div className="relative">
                            <Textarea
                              ref={(el) => textareaRefs.current[`${scenario.key}_${recipient.templateKey}`] = el}
                              value={
                                scenarioSettings[recipient.templateKey] || 
                                defaultTemplates[scenario.key]?.[recipient.templateKey] || 
                                ''
                              }
                              onChange={(e) =>
                                handleTemplateChange(scenario.key, recipient.templateKey, e.target.value)
                              }
                              rows={3}
                              className="font-arabic text-base resize-none border-2 focus:border-blue-400 rounded-xl p-4 shadow-inner"
                              placeholder="أدخل نص الرسالة..."
                            />
                          </div>

                          {/* Quick insert buttons for variables */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-gray-700">إضافة سريعة:</span>
                            {availableVariables.map((v) => (
                              <Button
                                key={v.var}
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => insertVariable(scenario.key, recipient.templateKey, v.var)}
                                className="text-xs h-8 px-3 gap-1.5 border-2 hover:scale-105 transition-transform"
                                title={v.desc}
                              >
                                <span>{v.icon}</span>
                                <span className="font-mono">{v.var.replace(/[{}]/g, '')}</span>
                              </Button>
                            ))}
                          </div>

                          {/* Character Count with SMS info */}
                          <div className="flex items-center justify-between p-3 bg-gray-100 rounded-lg border border-gray-200">
                            <div className="text-sm">
                              {(() => {
                                const text = scenarioSettings[recipient.templateKey] || defaultTemplates[scenario.key]?.[recipient.templateKey] || '';
                                const { length, smsCount } = getCharacterCount(text);
                                const isOverLimit = length > 612;
                                
                                return (
                                  <>
                                    <span className={`font-bold ${isOverLimit ? 'text-red-600' : 'text-gray-700'}`}>
                                      {length}
                                    </span>
                                    <span className="text-gray-600 mx-1">/</span>
                                    <span className="text-gray-600">612 حرف</span>
                                    <span className="mx-2">•</span>
                                    <span className={`${isOverLimit ? 'text-red-600' : 'text-blue-600'} font-semibold`}>
                                      {smsCount} رسالة SMS
                                    </span>
                                    {isOverLimit && (
                                      <span className="mr-2 text-red-600">⚠️ تجاوز الحد</span>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                            <Badge variant="outline" className="bg-white">
                              📱 SMS
                            </Badge>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Additional Settings for Reminder */}
                  {scenario.key === "reminder_for_pending" && scenarioSettings.enabled && (
                    <div className="bg-gradient-to-br from-amber-50 to-orange-50 p-6 rounded-2xl border-2 border-amber-200 shadow-md">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="text-3xl">⏰</div>
                        <Label className="text-base font-bold text-amber-900">
                          وقت إرسال التذكير
                        </Label>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="number"
                          min="1"
                          value={scenarioSettings.hours_before_reminder || 24}
                          onChange={(e) =>
                            onChange({
                              ...settings,
                              [scenario.key]: {
                                ...scenarioSettings,
                                hours_before_reminder: parseInt(e.target.value) || 24
                              }
                            })
                          }
                          className="w-24 px-4 py-3 border-2 border-amber-300 rounded-xl text-center font-bold text-lg focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
                        />
                        <span className="text-amber-900 font-semibold">ساعة</span>
                      </div>
                      <p className="text-sm text-amber-700 mt-3 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span>سيتم إرسال تذكير تلقائي للمعتمد إذا لم يتم اتخاذ قرار خلال المدة المحددة</span>
                      </p>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      {/* Help Section */}
      <Card className="shadow-xl border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-white">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-purple-600 rounded-xl">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-lg text-purple-900 mb-3">💡 نصائح مهمة</h3>
              <div className="grid md:grid-cols-2 gap-3 text-sm text-purple-800">
                <div className="flex items-start gap-2 p-3 bg-white rounded-lg border border-purple-200">
                  <span className="text-lg">✨</span>
                  <span>المتغيرات تُستبدل تلقائياً بالقيم الفعلية عند الإرسال</span>
                </div>
                <div className="flex items-start gap-2 p-3 bg-white rounded-lg border border-purple-200">
                  <span className="text-lg">🎯</span>
                  <span>استخدم أزرار "إضافة سريعة" لإدراج المتغيرات مباشرة</span>
                </div>
                <div className="flex items-start gap-2 p-3 bg-white rounded-lg border border-purple-200">
                  <span className="text-lg">📏</span>
                  <span>كل 153 حرف = رسالة SMS واحدة (الحد الأقصى 4 رسائل)</span>
                </div>
                <div className="flex items-start gap-2 p-3 bg-white rounded-lg border border-purple-200">
                  <span className="text-lg">🔧</span>
                  <span>تأكد من تفعيل SMS في إعدادات الشركة وربط مزود الخدمة</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
