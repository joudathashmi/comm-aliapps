import React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import TasksOperationPermissions from "./TasksOperationPermissions";
import RequestsInputPermissions from "./RequestsInputPermissions";
import TasksInputPermissions from "./TasksInputPermissions";
import CardWalletInputPermissions from "./CardWalletInputPermissions";

// صلاحيات شاشات محفظة البطاقات الفرعية
const CW_SCREEN_PERMS = {
  cw_overview: [],
  cw_cards: [
    { key: 'card_wallet_cards_view', label: 'عرض' },
    { key: 'card_wallet_cards_add', label: 'إضافة' },
    { key: 'card_wallet_cards_edit', label: 'تعديل' },
    { key: 'card_wallet_cards_delete', label: 'حذف' },
    { key: 'card_wallet_cards_export', label: 'تصدير' },
    { key: 'card_wallet_cards_import', label: 'استيراد' },
  ],
  cw_types: [
    { key: 'card_wallet_types_view', label: 'عرض' },
    { key: 'card_wallet_types_add', label: 'إضافة' },
    { key: 'card_wallet_types_edit', label: 'تعديل' },
    { key: 'card_wallet_types_delete', label: 'حذف' },
    { key: 'card_wallet_types_export', label: 'تصدير' },
    { key: 'card_wallet_types_import', label: 'استيراد' },
    { key: 'card_wallet_types_bulk_add', label: 'إضافة دفعة' },
  ],
  cw_categories: [
    { key: 'card_wallet_categories_view', label: 'عرض' },
    { key: 'card_wallet_categories_add', label: 'إضافة' },
    { key: 'card_wallet_categories_edit', label: 'تعديل' },
    { key: 'card_wallet_categories_delete', label: 'حذف' },
    { key: 'card_wallet_categories_export', label: 'تصدير' },
    { key: 'card_wallet_categories_import', label: 'استيراد' },
    { key: 'card_wallet_categories_bulk_add', label: 'إضافة دفعة' },
  ],
  cw_usages: [
    { key: 'card_wallet_usages_view', label: 'عرض' },
    { key: 'card_wallet_usages_add', label: 'إضافة' },
    { key: 'card_wallet_usages_edit', label: 'تعديل' },
    { key: 'card_wallet_usages_delete', label: 'حذف' },
    { key: 'card_wallet_usages_export', label: 'تصدير' },
    { key: 'card_wallet_usages_import', label: 'استيراد' },
    { key: 'card_wallet_usages_bulk_add', label: 'إضافة دفعة' },
  ],
  cw_issuers: [
    { key: 'card_wallet_issuers_view', label: 'عرض' },
    { key: 'card_wallet_issuers_add', label: 'إضافة' },
    { key: 'card_wallet_issuers_edit', label: 'تعديل' },
    { key: 'card_wallet_issuers_delete', label: 'حذف' },
    { key: 'card_wallet_issuers_export', label: 'تصدير' },
    { key: 'card_wallet_issuers_import', label: 'استيراد' },
    { key: 'card_wallet_issuers_bulk_add', label: 'إضافة دفعة' },
  ],
};

export default function PermissionsTabsContent({
  selectedScreen,
  formData,
  setFormData,
  companies,
  requestTypes,
  accountingDocTypes,
  filteredRequestTypes,
  filteredAccountingDocTypes,
  getPermissionCount,
  getCardPermissionCount,
  allUsers
}) {
  const countActivePermissions = React.useCallback((permissionKeys) => {
    return permissionKeys.filter(key => formData.permissions?.[key] === true).length;
  }, [formData.permissions]);

  const getPermissionCountLocal = React.useCallback((permissionKeys) => {
    const active = countActivePermissions(permissionKeys);
    const total = permissionKeys.length;
    return `${total}/${active}`;
  }, [countActivePermissions]);

  const getCardPermissionCountLocal = React.useCallback((screenKey) => {
    if (screenKey === 'financial_approvals') {
      const cardPerms = [
        'dashboard_card_performance_overview', 'dashboard_card_requests_by_status',
        'dashboard_card_top_creators', 'dashboard_card_fastest_approvers',
        'dashboard_card_financial_kpis', 'dashboard_card_requests_by_type',
        'dashboard_card_employee_performance', 'dashboard_card_employee_speed',
        'dashboard_card_performance_comparison', 'dashboard_card_recent_requests'
      ];
      const active = countActivePermissions(cardPerms);
      return `${cardPerms.length}/${active}`;
    }
    return '0/0';
  }, [countActivePermissions]);

  const isCwScreen = ['cw_overview','cw_cards','cw_types','cw_categories','cw_usages','cw_issuers'].includes(selectedScreen);

  // حساب عدادات التبويبات
  const screenPermissionCount = React.useMemo(() => {
    if (selectedScreen === 'requests') {
      return getPermissionCountLocal([
        'requests_view', 'requests_search', 'create_request', 'export_requests',
        'requests_filter', 'requests_view_kanban', 'requests_view_list',
        'requests_view_table', 'requests_customize'
      ]);
    } else if (selectedScreen === 'recurring_requests') {
      return getPermissionCountLocal([
        'recurring_requests_view', 'recurring_requests_search', 'recurring_requests_create',
        'recurring_requests_edit', 'recurring_requests_pause', 'recurring_requests_duplicate',
        'recurring_requests_generate', 'recurring_requests_delete',
        'recurring_requests_export', 'recurring_requests_filter', 'recurring_requests_view_table',
        'recurring_requests_view_kanban', 'recurring_requests_view_calendar', 'recurring_requests_view_list'
      ]);
    } else if (selectedScreen === 'performance_reports') {
      return getPermissionCountLocal(['view_performance_report', 'performance_report_filter', 'performance_report_export']);
    } else if (selectedScreen === 'request_types') {
      return getPermissionCountLocal(['request_types_view', 'request_types_create', 'request_types_edit', 'request_types_delete', 'request_types_print']);
    } else if (selectedScreen === 'accounting_docs') {
      return getPermissionCountLocal(['accounting_docs_view', 'accounting_docs_create', 'accounting_docs_edit', 'accounting_docs_delete']);
    } else if (selectedScreen === 'sms_templates') {
      return getPermissionCountLocal(['sms_templates_view', 'sms_templates_edit']);
    } else if (selectedScreen === 'templates_list') {
      return getPermissionCountLocal(['templates_view', 'templates_create', 'templates_delete', 'templates_export']);
    } else if (selectedScreen === 'templates_categories') {
      return getPermissionCountLocal(['templates_categories_view', 'templates_categories_create', 'templates_categories_edit', 'templates_categories_delete', 'templates_categories_bulk_add', 'templates_categories_copy', 'templates_categories_export']);
    } else if (isCwScreen && CW_SCREEN_PERMS[selectedScreen]) {
      return getPermissionCountLocal(CW_SCREEN_PERMS[selectedScreen].map(p => p.key));
    }
    return '0/0';
  }, [selectedScreen, formData.permissions, getPermissionCountLocal, isCwScreen]);

  const fieldPermissionCount = React.useMemo(() => {
    return selectedScreen === 'requests' ? getPermissionCountLocal(['exception_approval_level']) : '0/0';
  }, [selectedScreen, formData.permissions, getPermissionCountLocal]);

  const operationPermissionCount = React.useMemo(() => {
    if (selectedScreen === 'requests') {
      return getPermissionCountLocal(['view_all_requests', 'view_attachment_history', 'view_request_bank_details']);
    } else if (selectedScreen === 'tasks') {
      return getPermissionCountLocal(['bypass_requires_assigner_review', 'delete_others_tasks', 'edit_others_tasks', 'edit_task_checklist', 'view_own_created_tasks_assigned']);
    } else if (selectedScreen === 'templates_list') {
      return getPermissionCountLocal(['templates_download_archived']);
    }
    return '0/0';
  }, [selectedScreen, formData.permissions, getPermissionCountLocal]);

  const cardPermissionCountMemo = React.useMemo(() => {
    return getCardPermissionCountLocal(selectedScreen);
  }, [selectedScreen, formData.permissions, getCardPermissionCountLocal]);

  const inputPermissionCountMemo = React.useMemo(() => {
    if (selectedScreen === 'requests') {
      return `${companies.length + requestTypes.length + accountingDocTypes.length}/${
        (formData.allow_all_companies ? companies.length : (formData.allowed_company_ids?.length || 0)) +
        (formData.allow_all_request_types ? requestTypes.length : (formData.allowed_request_type_ids?.length || 0)) +
        (formData.allow_all_accounting_docs ? accountingDocTypes.length : (formData.allowed_accounting_document_type_ids?.length || 0))
      }`;
    } else if (selectedScreen === 'cw_cards') {
      const p = formData.cw_cards_permissions || {};
      return `1/${p.allow_all ? 1 : (p.allowed_ids?.length > 0 ? 1 : 0)}`;
    } else if (selectedScreen === 'cw_types') {
      const p = formData.cw_types_permissions || {};
      return `1/${p.allow_all ? 1 : (p.allowed_ids?.length > 0 ? 1 : 0)}`;
    } else if (selectedScreen === 'cw_categories') {
      const p = formData.cw_categories_permissions || {};
      return `1/${p.allow_all ? 1 : (p.allowed_ids?.length > 0 ? 1 : 0)}`;
    } else if (selectedScreen === 'cw_usages') {
      const p = formData.cw_usages_permissions || {};
      return `1/${p.allow_all ? 1 : (p.allowed_ids?.length > 0 ? 1 : 0)}`;
    } else if (selectedScreen === 'cw_issuers') {
      const p = formData.cw_issuers_permissions || {};
      return `1/${p.allow_all ? 1 : (p.allowed_ids?.length > 0 ? 1 : 0)}`;
    } else if (selectedScreen === 'templates_list') {
      return `1/${formData.permissions?.templates_approve === true ? 1 : 0}`;
    }
    return '0/0';
  }, [selectedScreen, formData, companies, requestTypes, accountingDocTypes]);

  if (!selectedScreen) return null;
  if (!(formData.allowed_screens || []).includes(selectedScreen)) return null;

  return (
    <Tabs defaultValue="screen-permissions" dir="rtl" className="w-full">
      <div className="p-2 bg-gray-100 border-b flex items-center justify-between">
        <TabsList className="grid grid-cols-5 h-8 p-0.5 bg-gray-200 rounded-md">
          <TabsTrigger value="screen-permissions" className="text-xs px-3 py-1 data-[state=active]:bg-blue-600 data-[state=active]:text-white gap-1">
            صلاحيات الشاشة
            <Badge variant="secondary" className="text-xs h-4 px-1">{screenPermissionCount}</Badge>
          </TabsTrigger>
          <TabsTrigger value="card-permissions" className="text-xs px-3 py-1 data-[state=active]:bg-blue-600 data-[state=active]:text-white gap-1">
            صلاحية البطاقات
            <Badge variant="secondary" className="text-xs h-4 px-1">{cardPermissionCountMemo}</Badge>
          </TabsTrigger>
          <TabsTrigger value="field-permissions" className="text-xs px-3 py-1 data-[state=active]:bg-blue-600 data-[state=active]:text-white gap-1">
            صلاحيات الحقول
            <Badge variant="secondary" className="text-xs h-4 px-1">{fieldPermissionCount}</Badge>
          </TabsTrigger>
          <TabsTrigger value="operation-permissions" className="text-xs px-3 py-1 data-[state=active]:bg-blue-600 data-[state=active]:text-white gap-1">
            صلاحيات العمليات
            <Badge variant="secondary" className="text-xs h-4 px-1">{operationPermissionCount}</Badge>
          </TabsTrigger>
          <TabsTrigger value="input-permissions" className="text-xs px-3 py-1 data-[state=active]:bg-blue-600 data-[state=active]:text-white gap-1">
            صلاحيات المدخلات
            <Badge variant="secondary" className="text-xs h-4 px-1">{inputPermissionCountMemo}</Badge>
          </TabsTrigger>
        </TabsList>
      </div>

      {/* صلاحيات الشاشة */}
      <TabsContent value="screen-permissions">
        {/* شاشات محفظة البطاقات الفرعية */}
        {isCwScreen && CW_SCREEN_PERMS[selectedScreen] && CW_SCREEN_PERMS[selectedScreen].length > 0 && (
          <div className="p-2">
            <div className="overflow-x-auto">
              <table className="w-full border border-gray-300 bg-white" dir="rtl">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">تحديد الكل</th>
                    {CW_SCREEN_PERMS[selectedScreen].map((p, idx, arr) => (
                      <th key={p.key} className={`px-3 py-2 text-center font-semibold text-gray-700 ${idx < arr.length - 1 ? 'border-l border-gray-300' : ''}`}>
                        {p.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-gray-300">
                    <td className="px-3 py-3 text-center border-l border-gray-300">
                      <input
                        type="checkbox"
                        checked={CW_SCREEN_PERMS[selectedScreen].every(p => formData.permissions?.[p.key] === true)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          const updates = {};
                          CW_SCREEN_PERMS[selectedScreen].forEach(p => { updates[p.key] = checked; });
                          setFormData(prev => ({ ...prev, permissions: { ...prev.permissions, ...updates } }));
                        }}
                        className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                      />
                    </td>
                    {CW_SCREEN_PERMS[selectedScreen].map((p, idx, arr) => (
                      <td key={p.key} className={`px-3 py-3 text-center ${idx < arr.length - 1 ? 'border-l border-gray-300' : ''}`}>
                        <input
                          type="checkbox"
                          checked={formData.permissions?.[p.key] === true}
                          onChange={(e) => setFormData(prev => ({
                            ...prev,
                            permissions: { ...prev.permissions, [p.key]: e.target.checked }
                          }))}
                          className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                        />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
        {isCwScreen && CW_SCREEN_PERMS[selectedScreen]?.length === 0 && (
          <div className="p-8 text-center text-gray-400">
            <p className="text-sm">لا توجد صلاحيات إضافية لهذه الشاشة</p>
          </div>
        )}
        {/* صلاحيات شاشة الطلبات */}
        {selectedScreen === 'requests' && (
          <div className="p-2">
            <div className="overflow-x-auto">
              <table className="w-full border border-gray-300 bg-white" dir="rtl">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">تحديد الكل</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">عرض</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">بحث</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">إضافة</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">تصدير</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">تصفية</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">كانبان</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">قائمة</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">جدول</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700">تخصيص</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-gray-300">
                    <td className="px-3 py-3 text-center border-l border-gray-300">
                      <input
                        type="checkbox"
                        checked={['requests_view','requests_search','create_request','export_requests','requests_filter','requests_view_kanban','requests_view_list','requests_view_table','requests_customize'].every(p => formData.permissions?.[p] === true)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFormData(prev => ({ ...prev, permissions: { ...prev.permissions, requests_view: checked, requests_search: checked, create_request: checked, export_requests: checked, requests_filter: checked, requests_view_kanban: checked, requests_view_list: checked, requests_view_table: checked, requests_customize: checked } }));
                        }}
                        className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                      />
                    </td>
                    {['requests_view', 'requests_search', 'create_request', 'export_requests', 'requests_filter', 'requests_view_kanban', 'requests_view_list', 'requests_view_table', 'requests_customize'].map((perm, idx, arr) => (
                      <td key={perm} className={`px-3 py-3 text-center ${idx < arr.length - 1 ? 'border-l border-gray-300' : ''}`}>
                        <input
                          type="checkbox"
                          checked={formData.permissions?.[perm] === true}
                          onChange={(e) => setFormData(prev => ({ ...prev, permissions: { ...prev.permissions, [perm]: e.target.checked } }))}
                          className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                        />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
        {selectedScreen === 'templates_list' && (
          <div className="p-2">
            <div className="overflow-x-auto">
              <table className="w-full border border-gray-300 bg-white" dir="rtl">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">تحديد الكل</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">عرض</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">إضافة</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">حذف</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700">تصدير</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-gray-300">
                    <td className="px-3 py-3 text-center border-l border-gray-300">
                      <input
                        type="checkbox"
                        checked={['templates_view','templates_create','templates_delete','templates_export'].every(p => formData.permissions?.[p] === true)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFormData(prev => ({ ...prev, permissions: { ...prev.permissions, templates_view: checked, templates_create: checked, templates_delete: checked, templates_export: checked } }));
                        }}
                        className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                      />
                    </td>
                    {['templates_view', 'templates_create', 'templates_delete', 'templates_export'].map((perm, idx, arr) => (
                      <td key={perm} className={`px-3 py-3 text-center ${idx < arr.length - 1 ? 'border-l border-gray-300' : ''}`}>
                        <input
                          type="checkbox"
                          checked={formData.permissions?.[perm] === true}
                          onChange={(e) => setFormData(prev => ({ ...prev, permissions: { ...prev.permissions, [perm]: e.target.checked } }))}
                          className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                        />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
        {selectedScreen === 'templates_categories' && (
          <div className="p-2">
            <div className="overflow-x-auto">
              <table className="w-full border border-gray-300 bg-white" dir="rtl">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">تحديد الكل</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">عرض</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">إضافة</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">تعديل</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">حذف</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">إضافة دفعة</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">نسخ لشركة</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700">تصدير</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-gray-300">
                    <td className="px-3 py-3 text-center border-l border-gray-300">
                      <input
                        type="checkbox"
                        checked={['templates_categories_view','templates_categories_create','templates_categories_edit','templates_categories_delete','templates_categories_bulk_add','templates_categories_copy','templates_categories_export'].every(p => formData.permissions?.[p] === true)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFormData(prev => ({ ...prev, permissions: { ...prev.permissions, templates_categories_view: checked, templates_categories_create: checked, templates_categories_edit: checked, templates_categories_delete: checked, templates_categories_bulk_add: checked, templates_categories_copy: checked, templates_categories_export: checked } }));
                        }}
                        className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                      />
                    </td>
                    {['templates_categories_view', 'templates_categories_create', 'templates_categories_edit', 'templates_categories_delete', 'templates_categories_bulk_add', 'templates_categories_copy', 'templates_categories_export'].map((perm, idx, arr) => (
                      <td key={perm} className={`px-3 py-3 text-center ${idx < arr.length - 1 ? 'border-l border-gray-300' : ''}`}>
                        <input
                          type="checkbox"
                          checked={formData.permissions?.[perm] === true}
                          onChange={(e) => setFormData(prev => ({ ...prev, permissions: { ...prev.permissions, [perm]: e.target.checked } }))}
                          className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                        />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
        {!isCwScreen && !['requests', 'templates_list', 'templates_categories'].includes(selectedScreen) && (
          <div className="p-8 text-center text-gray-400">
            <p className="text-sm">لا توجد صلاحيات شاشة إضافية لهذه الشاشة</p>
          </div>
        )}
      </TabsContent>

      {/* صلاحية البطاقات */}
      <TabsContent value="card-permissions">
        <div className="p-8 text-center text-gray-500">
          <p className="text-sm">لا توجد صلاحيات بطاقات لهذه الشاشة</p>
        </div>
      </TabsContent>

      {/* صلاحيات الحقول */}
      <TabsContent value="field-permissions">
        {selectedScreen === 'requests' ? (
          <div className="p-2">
            <div className="overflow-x-auto">
              <table className="w-full border border-gray-300 bg-white" dir="rtl">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">الصلاحية</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700">تفعيل</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-gray-300">
                    <td className="px-3 py-3 text-right border-l border-gray-300">
                      <p className="font-medium text-gray-900">استثناء مستوى اعتماد من حساب التأخير</p>
                      <p className="text-xs text-gray-500 mt-1">السماح للمستخدمين في هذه المجموعة بتعيين استثناء لمستوى اعتماد معين</p>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <input type="checkbox" checked={formData.permissions?.exception_approval_level === true}
                        onChange={(e) => setFormData(prev => ({ ...prev, permissions: { ...prev.permissions, exception_approval_level: e.target.checked } }))}
                        className="w-4 h-4 text-indigo-600 rounded cursor-pointer" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-gray-400"><p className="text-sm">لا توجد صلاحيات حقول لهذه الشاشة</p></div>
        )}
      </TabsContent>

      {/* صلاحيات العمليات */}
      <TabsContent value="operation-permissions">
        {selectedScreen === 'requests' && (
          <div className="p-2">
            <div className="overflow-x-auto">
              <table className="w-full border border-gray-300 bg-white" dir="rtl">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">الصلاحية</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700">تفعيل</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { key: 'view_all_requests', label: 'عرض جميع الطلبات حتى لو لم يكن منشئ أو ضمن مستويات الاعتماد', desc: 'السماح للمستخدمين برؤية جميع الطلبات في النظام' },
                    { key: 'view_attachment_history', label: 'عرض سجل مشاهدات المرفقات', desc: 'السماح للمستخدمين بمشاهدة سجل من قام بفتح أو تحميل المرفقات' },
                    { key: 'view_request_bank_details', label: 'عرض تفاصيل البنوك (من/إلى)', desc: 'إظهار معلومات الحسابات البنكية في صفحة تفاصيل الطلب' },
                  ].map((item, idx, arr) => (
                    <tr key={item.key} className="border-t border-gray-300">
                      <td className="px-3 py-3 text-right border-l border-gray-300">
                        <p className="font-medium text-gray-900">{item.label}</p>
                        <p className="text-xs text-gray-500 mt-1">{item.desc}</p>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <input type="checkbox" checked={formData.permissions?.[item.key] === true}
                          onChange={(e) => setFormData(prev => ({ ...prev, permissions: { ...prev.permissions, [item.key]: e.target.checked } }))}
                          className="w-4 h-4 text-indigo-600 rounded cursor-pointer" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {selectedScreen === 'tasks' && (
          <TasksOperationPermissions formData={formData} setFormData={setFormData} />
        )}
        {selectedScreen === 'templates_list' && (
          <div className="p-2">
            <div className="overflow-x-auto">
              <table className="w-full border border-gray-300 bg-white" dir="rtl">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">الصلاحية</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700">تفعيل</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-gray-300">
                    <td className="px-3 py-3 text-right border-l border-gray-300">
                      <p className="font-medium text-gray-900">تنزيل النماذج/الإصدارات المؤرشفة</p>
                      <p className="text-xs text-gray-500 mt-1">السماح للمستخدمين في هذه المجموعة بتنزيل النماذج والإصدارات المؤرشفة للاطلاع عليها</p>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={formData.permissions?.templates_download_archived === true}
                        onChange={(e) => setFormData(prev => ({ ...prev, permissions: { ...prev.permissions, templates_download_archived: e.target.checked } }))}
                        className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
        {selectedScreen !== 'requests' && selectedScreen !== 'tasks' && selectedScreen !== 'templates_list' && (
          <div className="p-8 text-center text-gray-400"><p className="text-sm">لا توجد صلاحيات عمليات لهذه الشاشة</p></div>
        )}
      </TabsContent>

      {/* صلاحيات المدخلات */}
      <TabsContent value="input-permissions">
        {selectedScreen === 'requests' && (
          <RequestsInputPermissions
            formData={formData}
            setFormData={setFormData}
            companies={companies}
            requestTypes={requestTypes}
            accountingDocTypes={accountingDocTypes}
            filteredRequestTypes={filteredRequestTypes}
            filteredAccountingDocTypes={filteredAccountingDocTypes}
          />
        )}
        {selectedScreen === 'tasks' && (
          <TasksInputPermissions formData={formData} setFormData={setFormData} />
        )}
        {isCwScreen && (
          <CardWalletInputPermissions formData={formData} setFormData={setFormData} selectedScreen={selectedScreen} />
        )}
        {selectedScreen === 'templates_list' && (
          <div className="p-2">
            <div className="overflow-x-auto">
              <table className="w-full border border-gray-300 bg-white" dir="rtl">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">الصلاحية</th>
                    <th className="px-3 py-2 text-center font-semibold text-gray-700">تفعيل</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-gray-300">
                    <td className="px-3 py-3 text-right border-l border-gray-300">
                      <p className="font-medium text-gray-900">اعتماد النماذج</p>
                      <p className="text-xs text-gray-500 mt-1">السماح للمستخدمين في هذه المجموعة باعتماد النماذج المرفوعة للمراجعة أو رفضها</p>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={formData.permissions?.templates_approve === true}
                        onChange={(e) => setFormData(prev => ({ ...prev, permissions: { ...prev.permissions, templates_approve: e.target.checked } }))}
                        className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
        {!['requests','tasks', 'templates_list'].includes(selectedScreen) && !isCwScreen && (
          <div className="p-8 text-center text-gray-400"><p className="text-sm">لا توجد صلاحيات مدخلات لهذه الشاشة</p></div>
        )}
      </TabsContent>
    </Tabs>
  );
}