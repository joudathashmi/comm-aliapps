import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, MessageSquare, Hash, CheckCircle, XCircle } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp } from "lucide-react";

export default function ApprovalLevelSMSSettings({ settings, onChange, levelNumber }) {
  const { toast } = useToast();
  const [openSections, setOpenSections] = useState({});
  const [isVariablesOpen, setIsVariablesOpen] = useState(false);

  const availableVariables = [
    { var: "{{approver_name}}", desc: "اسم المعتمد", example: "علي أحمد", icon: "👤" },
    { var: "{{request_number}}", desc: "رقم الطلب", example: "REQ-12345", icon: "🔢" },
    { var: "{{amount}}", desc: "المبلغ", example: "5000", icon: "💰" },
    { var: "{{creator_name}}", desc: "اسم مقدم الطلب", example: "ناصر محمد", icon: "👨" },
    { var: "{{level}}", desc: "رقم المستوى", example: "2", icon: "📊" },
    { var: "{{comment}}", desc: "السبب/التعليق", example: "مستندات غير كافية", icon: "💬" }
  ];

  const scenarios = [
    {
      key: "on_pending",
      title: "عند وصول الطلب لهذا المستوى",
      description: "يُرسل عندما يصل الطلب لهذا المستوى وينتظر الاعتماد",
      icon: Bell,
      color: "from-amber-500 to-orange-600",
      bgColor: "bg-amber-50",
      borderColor: "border-amber-200",
      recipients: [
        { key: "notify_approver", label: "المعتمد", templateKey: "template_approver_ar", icon: "✅", defaultEnabled: true },
        { key: "notify_creator", label: "منشئ الطلب", templateKey: "template_creator_ar", icon: "👤", defaultEnabled: false }
      ]
    },
    {
      key: "on_approved",
      title: "عند اعتماد الطلب من هذا المستوى",
      description: "يُرسل عندما يعتمد المعتمد الطلب في هذا المستوى",
      icon: CheckCircle,
      color: "from-green-500 to-emerald-600",
      bgColor: "bg-green-50",
      borderColor: "border-green-200",
      recipients: [
        { key: "notify_creator", label: "منشئ الطلب", templateKey: "template_creator_ar", icon: "👤", defaultEnabled: true }
      ]
    },
    {
      key: "on_rejected",
      title: "عند رفض الطلب من هذا المستوى",
      description: "يُرسل عندما يرفض المعتمد الطلب في هذا المستوى",
      icon: XCircle,
      color: "from-red-500 to-rose-600",
      bgColor: "bg-red-50",
      borderColor: "border-red-200",
      recipients: [
        { key: "notify_creator", label: "منشئ الطلب", templateKey: "template_creator_ar", icon: "👤", defaultEnabled: true }
      ]
    }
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

  const toggleSection = (key) => {
    setOpenSections(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const getCharacterCount = (text) => {
    const length = (text || '').length;
    const smsCount = Math.ceil(length / 153);
    return { length, smsCount };
  };

  return (
    <div className="space-y-4" dir="rtl">
      {/* Variables Reference */}
      <Collapsible open={isVariablesOpen} onOpenChange={setIsVariablesOpen}>
        <Card className="shadow-lg border-2 border-purple-200 bg-gradient-to-br from-purple-50 via-white to-purple-50">
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-purple-50/50 transition-colors">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-3 text-purple-900">
                  <div className="p-2 bg-purple-600 rounded-xl">
                    <Hash className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="text-lg">المتغيرات المتاحة</div>
                    <div className="text-sm font-normal text-purple-700 mt-1">
                      {isVariablesOpen ? 'اضغط للإخفاء' : 'اضغط لعرض المتغيرات'}
                    </div>
                  </div>
                </CardTitle>
                {isVariablesOpen ? (
                  <ChevronUp className="w-6 h-6 text-purple-600" />
                ) : (
                  <ChevronDown className="w-6 h-6 text-purple-600" />
                )}
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="pt-0">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {availableVariables.map((v) => (
                  <button
                    key={v.var}
                    onClick={() => {
                      navigator.clipboard.writeText(v.var);
                      toast({
                        title: "تم النسخ ✅",
                        description: v.desc,
                      });
                    }}
                    className="relative group p-3 rounded-xl border-2 transition-all hover:scale-105 hover:shadow-lg bg-purple-100 text-purple-700 border-purple-300"
                  >
                    <div className="text-2xl mb-2">{v.icon}</div>
                    <div className="font-mono text-xs font-bold truncate mb-1">{v.var}</div>
                    <div className="text-xs truncate">{v.desc}</div>
                  </button>
                ))}
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* SMS Scenarios */}
      {scenarios.map((scenario) => {
        const scenarioSettings = settings?.[scenario.key] || { enabled: scenario.recipients[0]?.defaultEnabled || false };
        const Icon = scenario.icon;
        const isOpen = openSections[scenario.key];

        return (
          <Card key={scenario.key} className={`shadow-lg border-2 ${scenarioSettings.enabled ? scenario.borderColor : 'border-gray-200'} transition-all duration-300`}>
            <div
              onClick={() => toggleSection(scenario.key)}
              className={`${scenarioSettings.enabled ? scenario.bgColor : 'bg-gray-50'} border-b-2 p-5 cursor-pointer hover:opacity-90 transition-all duration-300`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4 flex-1">
                  <div className={`p-3 rounded-2xl bg-gradient-to-br ${scenario.color} shadow-lg`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="text-lg font-bold text-gray-900">{scenario.title}</h3>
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
                        setOpenSections(prev => ({ ...prev, [scenario.key]: true }));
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
                {scenario.recipients.map((recipient) => {
                  const recipientEnabled = scenarioSettings[recipient.key] !== false;
                  const templateValue = scenarioSettings[recipient.templateKey] || '';

                  return (
                    <div key={recipient.key} className="bg-gradient-to-br from-gray-50 to-white p-5 rounded-2xl border-2 border-gray-200 shadow-md">
                      <div className="flex items-center justify-between mb-4 pb-4 border-b-2 border-gray-200">
                        <div className="flex items-center gap-3">
                          <div className="text-3xl">{recipient.icon}</div>
                          <Label className="text-lg font-bold text-gray-900">{recipient.label}</Label>
                        </div>
                        <Switch
                          checked={recipientEnabled}
                          onCheckedChange={(checked) =>
                            handleToggleRecipient(scenario.key, recipient.key, checked)
                          }
                          className="data-[state=checked]:bg-blue-500"
                        />
                      </div>

                      {recipientEnabled && (
                        <div className="space-y-4">
                          <Label className="text-sm font-bold text-gray-700">📝 نص الرسالة</Label>
                          
                          <div className="relative">
                            <Textarea
                              value={templateValue}
                              onChange={(e) =>
                                handleTemplateChange(scenario.key, recipient.templateKey, e.target.value)
                              }
                              rows={3}
                              className="font-arabic text-base resize-none border-2 focus:border-blue-400 rounded-xl p-4 shadow-inner"
                              placeholder="أدخل نص الرسالة... يمكنك استخدام المتغيرات مثل {{approver_name}} و {{request_number}}"
                            />
                          </div>

                          {/* Character Count */}
                          <div className="flex items-center justify-between p-3 bg-gray-100 rounded-lg border border-gray-200">
                            <div className="text-sm">
                              {(() => {
                                const { length, smsCount } = getCharacterCount(templateValue);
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
                              <MessageSquare className="w-3 h-3 ml-1" />
                              SMS
                            </Badge>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}