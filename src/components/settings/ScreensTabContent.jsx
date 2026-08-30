import React from "react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useToast } from "@/components/ui/use-toast";

export default function ScreensTabContent({
  selectedSystem,
  selectedScreen,
  setSelectedScreen,
  formData,
  setFormData,
  getSystemPermissionCount,
  getScreenPermissionCount
}) {
  const { toast } = useToast();

  return (
    <div className="w-64 border rounded-lg bg-white shrink-0">
      <div className="px-3 py-2 bg-gray-100 border-b">
        <h3 className="font-semibold text-gray-700 text-sm">الشاشات</h3>
      </div>
      <div className="p-2 space-y-1">
        {selectedSystem === 'dashboard' && (formData.allowed_systems || []).includes('dashboard') && (
          <>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('financial_approvals')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'financial_approvals' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>الموافقات المالية</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  {getScreenPermissionCount('financial_approvals')}
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('financial_approvals')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'financial_approvals'] }));
                  } else {
                    setFormData(prev => ({ 
                      ...prev, 
                      allowed_screens: currentScreens.filter(s => s !== 'financial_approvals'),
                      permissions: {
                        ...prev.permissions,
                        dashboard_card_performance_overview: false,
                        dashboard_card_requests_by_status: false,
                        dashboard_card_top_creators: false,
                        dashboard_card_fastest_approvers: false,
                        dashboard_card_financial_kpis: false,
                        dashboard_card_requests_by_type: false,
                        dashboard_card_employee_performance: false,
                        dashboard_card_employee_speed: false,
                        dashboard_card_performance_comparison: false,
                        dashboard_card_recent_requests: false
                      }
                    }));
                  }
                }}
              />
            </div>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('tasks_dashboard')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'tasks_dashboard' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>المهام</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  0/0
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('tasks_dashboard')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'tasks_dashboard'] }));
                  } else {
                    setFormData(prev => ({ ...prev, allowed_screens: currentScreens.filter(s => s !== 'tasks_dashboard') }));
                  }
                }}
              />
            </div>
          </>
        )}

        {selectedSystem === 'approvals' && (formData.allowed_systems || []).includes('approvals') && (
          <>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('requests')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'requests' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>الطلبات</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  {getScreenPermissionCount('requests')}
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('requests')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'requests'] }));
                  } else {
                    setFormData(prev => ({ 
                      ...prev, 
                      allowed_screens: currentScreens.filter(s => s !== 'requests'),
                      permissions: {
                        ...prev.permissions,
                        requests_view: false,
                        requests_search: false,
                        create_request: false,
                        export_requests: false,
                        requests_filter: false,
                        requests_view_kanban: false,
                        requests_view_list: false,
                        requests_view_table: false,
                        requests_customize: false,
                        exception_approval_level: false,
                        view_all_requests: false,
                        view_attachment_history: false,
                        view_request_bank_details: false
                      },
                      allowed_company_ids: [],
                      allowed_request_type_ids: [],
                      allowed_accounting_document_type_ids: []
                    }));
                  }
                }}
              />
            </div>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('recurring_requests')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'recurring_requests' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>الطلبات الآلية</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  {getScreenPermissionCount('recurring_requests')}
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('recurring_requests')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'recurring_requests'] }));
                  } else {
                    setFormData(prev => ({ 
                      ...prev, 
                      allowed_screens: currentScreens.filter(s => s !== 'recurring_requests'),
                      permissions: {
                       ...prev.permissions,
                       recurring_requests_view: false,
                       recurring_requests_search: false,
                       recurring_requests_create: false,
                       recurring_requests_edit: false,
                       recurring_requests_pause: false,
                       recurring_requests_duplicate: false,
                       recurring_requests_generate: false,
                       recurring_requests_delete: false,
                       recurring_requests_export: false,
                       recurring_requests_tab_templates: false,
                       recurring_requests_tab_generated: false,
                       recurring_requests_filter: false,
                       recurring_requests_view_table: false,
                       recurring_requests_view_kanban: false,
                       recurring_requests_view_calendar: false,
                       recurring_requests_view_list: false
                      }
                    }));
                  }
                }}
              />
            </div>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('performance_reports')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'performance_reports' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>تقارير الأداء</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  {getScreenPermissionCount('performance_reports')}
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('performance_reports')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'performance_reports'] }));
                  } else {
                    setFormData(prev => ({ 
                      ...prev, 
                      allowed_screens: currentScreens.filter(s => s !== 'performance_reports'),
                      permissions: {
                        ...prev.permissions,
                        view_performance_report: false,
                        performance_report_filter: false,
                        performance_report_export: false
                      }
                    }));
                  }
                }}
              />
            </div>
            <Collapsible>
              <div className="space-y-1">
                <CollapsibleTrigger asChild>
                  <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
                    <button
                      type="button"
                      onClick={() => setSelectedScreen('approvals_settings')}
                      className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                        selectedScreen === 'approvals_settings' || 
                        selectedScreen === 'request_types' || 
                        selectedScreen === 'accounting_docs' || 
                        selectedScreen === 'sms_templates'
                          ? 'bg-teal-50 text-teal-700 font-semibold' 
                          : 'hover:bg-white text-gray-700'
                      }`}
                    >
                      <ChevronDown className="w-4 h-4" />
                      إعدادات الموافقات
                    </button>
                    <Switch
                      checked={(formData.allowed_screens || []).includes('approvals_settings')}
                      onCheckedChange={(checked) => {
                        const currentScreens = formData.allowed_screens || [];
                        
                        if (checked) {
                          setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'approvals_settings'] }));
                        } else {
                          const childScreens = ['request_types', 'accounting_docs', 'sms_templates'];
                          
                          setFormData(prev => ({ 
                            ...prev, 
                            allowed_screens: currentScreens.filter(s => s !== 'approvals_settings' && !childScreens.includes(s)),
                            permissions: {
                              ...prev.permissions,
                              request_types_view: false,
                              request_types_create: false,
                              request_types_edit: false,
                              request_types_delete: false,
                              request_types_print: false,
                              accounting_docs_view: false,
                              accounting_docs_create: false,
                              accounting_docs_edit: false,
                              accounting_docs_delete: false,
                              sms_templates_view: false,
                              sms_templates_edit: false
                            }
                          }));
                        }
                      }}
                    />
                  </div>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="mr-4 space-y-1 mt-1">
                    <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
                      <button
                        type="button"
                        onClick={() => setSelectedScreen('request_types')}
                        className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                          selectedScreen === 'request_types' 
                            ? 'bg-teal-50 text-teal-700 font-semibold' 
                            : 'hover:bg-white text-gray-700'
                        }`}
                      >
                        <span>أنواع الموافقات</span>
                        <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                          {getScreenPermissionCount('request_types')}
                        </Badge>
                      </button>
                      <Switch
                       checked={(formData.allowed_screens || []).includes('request_types')}
                       onCheckedChange={(checked) => {
                         if (checked && !(formData.allowed_screens || []).includes('approvals_settings')) {
                           toast({
                             title: "❌ خطأ",
                             description: "يجب تفعيل شاشة 'إعدادات الموافقات' أولاً قبل تفعيل أنواع الموافقات",
                             variant: "destructive"
                           });
                           return;
                         }

                         const currentScreens = formData.allowed_screens || [];
                         if (checked) {
                           setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'request_types'] }));
                         } else {
                           setFormData(prev => ({ 
                             ...prev, 
                             allowed_screens: currentScreens.filter(s => s !== 'request_types'),
                             permissions: {
                               ...prev.permissions,
                               request_types_view: false,
                               request_types_create: false,
                               request_types_edit: false,
                               request_types_delete: false,
                               request_types_print: false
                             }
                           }));
                         }
                       }}
                      />
                    </div>
                    <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
                      <button
                        type="button"
                        onClick={() => setSelectedScreen('accounting_docs')}
                        className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                          selectedScreen === 'accounting_docs' 
                            ? 'bg-teal-50 text-teal-700 font-semibold' 
                            : 'hover:bg-white text-gray-700'
                        }`}
                      >
                        <span>وثائق التقييد</span>
                        <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                          {getScreenPermissionCount('accounting_docs')}
                        </Badge>
                      </button>
                      <Switch
                       checked={(formData.allowed_screens || []).includes('accounting_docs')}
                       onCheckedChange={(checked) => {
                         if (checked && !(formData.allowed_screens || []).includes('approvals_settings')) {
                           toast({
                             title: "❌ خطأ",
                             description: "يجب تفعيل شاشة 'إعدادات الموافقات' أولاً قبل تفعيل وثائق التقييد",
                             variant: "destructive"
                           });
                           return;
                         }

                         const currentScreens = formData.allowed_screens || [];
                         if (checked) {
                           setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'accounting_docs'] }));
                         } else {
                           setFormData(prev => ({ 
                             ...prev, 
                             allowed_screens: currentScreens.filter(s => s !== 'accounting_docs'),
                             permissions: {
                               ...prev.permissions,
                               accounting_docs_view: false,
                               accounting_docs_create: false,
                               accounting_docs_edit: false,
                               accounting_docs_delete: false
                             }
                           }));
                         }
                       }}
                      />
                    </div>
                    <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
                      <button
                        type="button"
                        onClick={() => setSelectedScreen('sms_templates')}
                        className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                          selectedScreen === 'sms_templates' 
                            ? 'bg-teal-50 text-teal-700 font-semibold' 
                            : 'hover:bg-white text-gray-700'
                        }`}
                      >
                        <span>نصوص الإشعارات</span>
                        <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                          {getScreenPermissionCount('sms_templates')}
                        </Badge>
                      </button>
                      <Switch
                       checked={(formData.allowed_screens || []).includes('sms_templates')}
                       onCheckedChange={(checked) => {
                         if (checked && !(formData.allowed_screens || []).includes('approvals_settings')) {
                           toast({
                             title: "❌ خطأ",
                             description: "يجب تفعيل شاشة 'إعدادات الموافقات' أولاً قبل تفعيل نصوص الإشعارات",
                             variant: "destructive"
                           });
                           return;
                         }

                         const currentScreens = formData.allowed_screens || [];
                         if (checked) {
                           setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'sms_templates'] }));
                         } else {
                           setFormData(prev => ({ 
                             ...prev, 
                             allowed_screens: currentScreens.filter(s => s !== 'sms_templates'),
                             permissions: {
                               ...prev.permissions,
                               sms_templates_view: false,
                               sms_templates_edit: false
                             }
                           }));
                         }
                       }}
                      />
                    </div>
                  </div>
                </CollapsibleContent>
              </div>
            </Collapsible>
          </>
        )}

        {selectedSystem === 'tasks' && (formData.allowed_systems || []).includes('tasks') && (
          <>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('tasks')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'tasks' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>المهام</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  {getScreenPermissionCount('tasks')}
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('tasks')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'tasks'] }));
                  } else {
                    setFormData(prev => ({ 
                      ...prev, 
                      allowed_screens: currentScreens.filter(s => s !== 'tasks'),
                      allowed_user_ids_for_tasks: [],
                      permissions: {
                        ...prev.permissions,
                        bypass_requires_assigner_review: false,
                        view_tasks_for_specific_users: false
                      }
                    }));
                  }
                }}
              />
            </div>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('recurring_tasks')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'recurring_tasks' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>المهام الآلية</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  {getScreenPermissionCount('recurring_tasks')}
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('recurring_tasks')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'recurring_tasks'] }));
                  } else {
                    setFormData(prev => ({ ...prev, allowed_screens: currentScreens.filter(s => s !== 'recurring_tasks') }));
                  }
                }}
              />
            </div>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('tasks_report')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'tasks_report' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>تقرير المهام</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  0/0
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('tasks_report')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'tasks_report'] }));
                  } else {
                    setFormData(prev => ({ ...prev, allowed_screens: currentScreens.filter(s => s !== 'tasks_report') }));
                  }
                }}
              />
            </div>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('tasks_settings')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'tasks_settings' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>إعدادات المهام</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  0/0
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('tasks_settings')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'tasks_settings'] }));
                  } else {
                    setFormData(prev => ({ ...prev, allowed_screens: currentScreens.filter(s => s !== 'tasks_settings') }));
                  }
                }}
              />
            </div>
          </>
        )}

        {selectedSystem === 'card_wallet' && (formData.allowed_systems || []).includes('card_wallet') && (
          <>
            {[
              { key: 'cw_overview', label: 'نظرة عامة', perms: [] },
              { key: 'cw_cards', label: 'البطاقات', perms: ['card_wallet_cards_view','card_wallet_cards_add','card_wallet_cards_edit','card_wallet_cards_delete','card_wallet_cards_export','card_wallet_cards_import'] },
              { key: 'cw_types', label: 'أنواع البطاقات', perms: ['card_wallet_types_view','card_wallet_types_add','card_wallet_types_edit','card_wallet_types_delete','card_wallet_types_export','card_wallet_types_import','card_wallet_types_bulk_add'] },
              { key: 'cw_categories', label: 'تصنيفات البطاقات', perms: ['card_wallet_categories_view','card_wallet_categories_add','card_wallet_categories_edit','card_wallet_categories_delete','card_wallet_categories_export','card_wallet_categories_import','card_wallet_categories_bulk_add'] },
              { key: 'cw_usages', label: 'استخدامات البطاقات', perms: ['card_wallet_usages_view','card_wallet_usages_add','card_wallet_usages_edit','card_wallet_usages_delete','card_wallet_usages_export','card_wallet_usages_import','card_wallet_usages_bulk_add'] },
              { key: 'cw_issuers', label: 'الجهات المصدرة / البنوك', perms: ['card_wallet_issuers_view','card_wallet_issuers_add','card_wallet_issuers_edit','card_wallet_issuers_delete','card_wallet_issuers_export','card_wallet_issuers_import','card_wallet_issuers_bulk_add'] },
            ].map(({ key, label, perms }) => {
              const active = perms.filter(p => formData.permissions?.[p] === true).length;
              return (
                <div key={key} className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
                  <button
                    type="button"
                    onClick={() => setSelectedScreen(key)}
                    className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                      selectedScreen === key
                        ? 'bg-teal-50 text-teal-700 font-semibold'
                        : 'hover:bg-white text-gray-700'
                    }`}
                  >
                    <span>{label}</span>
                    <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                      {perms.length}/{active}
                    </Badge>
                  </button>
                  <Switch
                    checked={(formData.allowed_screens || []).includes(key)}
                    onCheckedChange={(checked) => {
                      const currentScreens = formData.allowed_screens || [];
                      if (checked) {
                        setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, key] }));
                      } else {
                        const resetPerms = {};
                        perms.forEach(p => { resetPerms[p] = false; });
                        setFormData(prev => ({
                          ...prev,
                          allowed_screens: currentScreens.filter(s => s !== key),
                          permissions: { ...prev.permissions, ...resetPerms }
                        }));
                      }
                    }}
                  />
                </div>
              );
            })}
          </>
        )}

        {selectedSystem === 'templates' && (formData.allowed_systems || []).includes('templates') && (
          <>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('templates_list')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'templates_list' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>النماذج والقوالب</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  {getScreenPermissionCount('templates_list')}
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('templates_list')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'templates_list'] }));
                  } else {
                    setFormData(prev => ({ 
                      ...prev, 
                      allowed_screens: currentScreens.filter(s => s !== 'templates_list'),
                      permissions: {
                        ...prev.permissions,
                        templates_view: false,
                        templates_search: false,
                        templates_create: false,
                        templates_edit: false,
                        templates_delete: false,
                        templates_export: false,
                        templates_approve: false
                      }
                    }));
                  }
                }}
              />
            </div>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('templates_categories')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'templates_categories' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>التصنيفات</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  {getScreenPermissionCount('templates_categories')}
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('templates_categories')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'templates_categories'] }));
                  } else {
                    setFormData(prev => ({ 
                      ...prev, 
                      allowed_screens: currentScreens.filter(s => s !== 'templates_categories'),
                      permissions: {
                        ...prev.permissions,
                        templates_categories_view: false,
                        templates_categories_create: false,
                        templates_categories_edit: false,
                        templates_categories_delete: false
                      }
                    }));
                  }
                }}
              />
            </div>
          </>
        )}

        {selectedSystem === 'settings' && (formData.allowed_systems || []).includes('settings') && (
          <>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('general_settings')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'general_settings' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>الإعدادات العامة</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  0/0
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('general_settings')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'general_settings'] }));
                  } else {
                    setFormData(prev => ({ ...prev, allowed_screens: currentScreens.filter(s => s !== 'general_settings') }));
                  }
                }}
              />
            </div>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('email_settings')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'email_settings' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>إعدادات البريد الإلكتروني</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  0/0
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('email_settings')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'email_settings'] }));
                  } else {
                    setFormData(prev => ({ ...prev, allowed_screens: currentScreens.filter(s => s !== 'email_settings') }));
                  }
                }}
              />
            </div>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('sms_settings')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'sms_settings' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>إعدادات الرسائل النصية</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  0/0
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('sms_settings')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'sms_settings'] }));
                  } else {
                    setFormData(prev => ({ ...prev, allowed_screens: currentScreens.filter(s => s !== 'sms_settings') }));
                  }
                }}
              />
            </div>
            <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
              <button
                type="button"
                onClick={() => setSelectedScreen('users_permissions')}
                className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                  selectedScreen === 'users_permissions' 
                    ? 'bg-teal-50 text-teal-700 font-semibold' 
                    : 'hover:bg-white text-gray-700'
                }`}
              >
                <span>المستخدمين والصلاحيات</span>
                <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                  0/0
                </Badge>
              </button>
              <Switch
                checked={(formData.allowed_screens || []).includes('users_permissions')}
                onCheckedChange={(checked) => {
                  const currentScreens = formData.allowed_screens || [];
                  if (checked) {
                    setFormData(prev => ({ ...prev, allowed_screens: [...currentScreens, 'users_permissions'] }));
                  } else {
                    setFormData(prev => ({ ...prev, allowed_screens: currentScreens.filter(s => s !== 'users_permissions') }));
                  }
                }}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}