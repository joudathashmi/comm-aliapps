import React, { useState, useEffect, useRef, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Save, Shield, CheckSquare, Square, AlertTriangle, Users, Copy, Plus, ChevronDown } from "lucide-react";
import ScreensTabContent from "./ScreensTabContent";
import PermissionsTabsContent from "./PermissionsTabsContent";

export default function PermissionGroupEditor({ 
  group, 
  onSave, 
  onCancel,
  showWarning = false, // عرض تحذير بأن التعديل سيؤثر على جميع المستخدمين
  isNewGroup = false, // هل هي مجموعة جديدة (نسخة)
  onCreateNew // callback عند إنشاء مجموعة جديدة
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [formData, setFormData] = useState({
    group_name: '',
    description: '',
    allow_all_companies: false,
    allowed_company_ids: [],
    allow_all_request_types: false,
    allowed_request_type_ids: [],
    allow_all_accounting_docs: false,
    allowed_accounting_document_type_ids: [],
    allowed_systems: [],
    allowed_screens: [],
    allowed_tabs: [],
    allowed_user_ids_for_tasks: {
      view_tasks_created_by_user_assigned_users: [],
      view_tasks_created_by_user_personal_users: [],
      view_tasks_assigned_to_user_users: []
    },
    cw_cards_permissions: { allow_all: false, allowed_ids: [] },
    cw_types_permissions: { allow_all: false, allowed_ids: [] },
    cw_categories_permissions: { allow_all: false, allowed_ids: [] },
    cw_usages_permissions: { allow_all: false, allowed_ids: [] },
    cw_issuers_permissions: { allow_all: false, allowed_ids: [] },
    permissions: {
      can_access_notes: false
    },
    is_active: true
  });

  const [selectedSystem, setSelectedSystem] = useState('dashboard');
  const [selectedScreen, setSelectedScreen] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const skipNextGroupLoad = useRef(false);
  const initialLoadDone = useRef(false);

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list(),
  });

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: accountingDocTypes = [] } = useQuery({
    queryKey: ['accounting-document-types'],
    queryFn: () => base44.entities.AccountingDocumentType.list(),
  });

  // جلب جميع المستخدمين
  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-for-permissions'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getAllUsers');
      return response.data?.users || [];
    },
  });

  // جلب عدد المستخدمين في هذه المجموعة
  const { data: usersInGroup = [] } = useQuery({
    queryKey: ['users-in-group', group?.id],
    queryFn: async () => {
      if (!group?.id) return [];
      return allUsers.filter(u => 
        u.permission_group_ids && u.permission_group_ids.includes(group.id)
      );
    },
    enabled: !!group?.id && showWarning && allUsers.length > 0,
  });

  useEffect(() => {
    if (group) {
      // تحميل البيانات مرة واحدة فقط عند أول ظهور للـ group
      // وعدم إعادة التحميل بعد الحفظ
      if (initialLoadDone.current) {
        return;
      }
      initialLoadDone.current = true;
      const perms = group.permissions || {};

      const loadedPermissions = {
        view_all_requests: perms.view_all_requests === true,
        create_request: perms.create_request === true,
        approve_requests: perms.approve_requests === true,
        access_settings: perms.access_settings === true,
        manage_settings: perms.manage_settings === true,
        manage_users: perms.manage_users === true,
        view_reports: perms.view_reports === true,
        view_performance_report: perms.view_performance_report === true,
        manage_companies: perms.manage_companies === true,
        export_requests: perms.export_requests === true,
        view_attachment_history: perms.view_attachment_history === true,
        view_request_bank_details: perms.view_request_bank_details === true,
        bypass_requires_assigner_review: perms.bypass_requires_assigner_review === true,
        view_own_created_tasks_assigned: perms.view_own_created_tasks_assigned === true,
        requests_view: perms.requests_view === true,
        requests_search: perms.requests_search === true,
        requests_filter: perms.requests_filter === true,
        requests_view_kanban: perms.requests_view_kanban === true,
        requests_view_list: perms.requests_view_list === true,
        requests_view_table: perms.requests_view_table === true,
        requests_customize: perms.requests_customize === true,
        recurring_requests_view: perms.recurring_requests_view === true,
        recurring_requests_search: perms.recurring_requests_search === true,
        recurring_requests_create: perms.recurring_requests_create === true,
        recurring_requests_edit: perms.recurring_requests_edit === true,
        recurring_requests_pause: perms.recurring_requests_pause === true,
        recurring_requests_duplicate: perms.recurring_requests_duplicate === true,
        recurring_requests_generate: perms.recurring_requests_generate === true,
        recurring_requests_delete: perms.recurring_requests_delete === true,
        recurring_requests_export: perms.recurring_requests_export === true,
        recurring_requests_tab_templates: perms.recurring_requests_tab_templates === true,
        recurring_requests_tab_generated: perms.recurring_requests_tab_generated === true,
        recurring_requests_filter: perms.recurring_requests_filter === true,
        recurring_requests_view_table: perms.recurring_requests_view_table === true,
        recurring_requests_view_kanban: perms.recurring_requests_view_kanban === true,
        recurring_requests_view_calendar: perms.recurring_requests_view_calendar === true,
        recurring_requests_view_list: perms.recurring_requests_view_list === true,
        request_types_view: perms.request_types_view === true,
        request_types_create: perms.request_types_create === true,
        request_types_edit: perms.request_types_edit === true,
        request_types_delete: perms.request_types_delete === true,
        request_types_print: perms.request_types_print === true,
        accounting_docs_view: perms.accounting_docs_view === true,
        accounting_docs_create: perms.accounting_docs_create === true,
        accounting_docs_edit: perms.accounting_docs_edit === true,
        accounting_docs_delete: perms.accounting_docs_delete === true,
        sms_templates_view: perms.sms_templates_view === true,
        sms_templates_edit: perms.sms_templates_edit === true,
        performance_report_filter: perms.performance_report_filter === true,
        performance_report_export: perms.performance_report_export === true,
        exception_approval_level: perms.exception_approval_level === true,
        delete_others_tasks: perms.delete_others_tasks !== undefined ? (perms.delete_others_tasks === true) : (formData.permissions?.delete_others_tasks === true),
        edit_others_tasks: perms.edit_others_tasks !== undefined ? (perms.edit_others_tasks === true) : (formData.permissions?.edit_others_tasks === true),
        edit_task_checklist: perms.edit_task_checklist === true,
        view_tasks_created_by_user_assigned: perms.view_tasks_created_by_user_assigned === true,
        view_tasks_created_by_user_personal: perms.view_tasks_created_by_user_personal === true,
        view_tasks_assigned_to_user: perms.view_tasks_assigned_to_user === true,
        assign_tasks_outside_work_hours: perms.assign_tasks_outside_work_hours === true,
        view_workload_for_employees: perms.view_workload_for_employees === true,
        view_workload_task_details: perms.view_workload_task_details === true,
        dashboard_card_performance_overview: perms.dashboard_card_performance_overview === true,
        dashboard_card_requests_by_status: perms.dashboard_card_requests_by_status === true,
        dashboard_card_top_creators: perms.dashboard_card_top_creators === true,
        dashboard_card_fastest_approvers: perms.dashboard_card_fastest_approvers === true,
        dashboard_card_financial_kpis: perms.dashboard_card_financial_kpis === true,
        dashboard_card_requests_by_type: perms.dashboard_card_requests_by_type === true,
        dashboard_card_employee_performance: perms.dashboard_card_employee_performance === true,
        dashboard_card_employee_speed: perms.dashboard_card_employee_speed === true,
        dashboard_card_performance_comparison: perms.dashboard_card_performance_comparison === true,
        dashboard_card_recent_requests: perms.dashboard_card_recent_requests === true,
        can_access_notes: perms.can_access_notes === true,
        templates_view: perms.templates_view === true,
        templates_search: perms.templates_search === true,
        templates_create: perms.templates_create === true,
        templates_edit: perms.templates_edit === true,
        templates_delete: perms.templates_delete === true,
        templates_export: perms.templates_export === true,
        templates_approve: perms.templates_approve === true,
        templates_download_archived: perms.templates_download_archived === true,
        templates_categories_view: perms.templates_categories_view === true,
        templates_categories_create: perms.templates_categories_create === true,
        templates_categories_edit: perms.templates_categories_edit === true,
        templates_categories_delete: perms.templates_categories_delete === true,
        templates_categories_bulk_add: perms.templates_categories_bulk_add === true,
        templates_categories_copy: perms.templates_categories_copy === true,
        templates_categories_export: perms.templates_categories_export === true,
        card_wallet_tab_overview: perms.card_wallet_tab_overview === true,
        card_wallet_tab_cards: perms.card_wallet_tab_cards === true,
        card_wallet_tab_types: perms.card_wallet_tab_types === true,
        card_wallet_tab_categories: perms.card_wallet_tab_categories === true,
        card_wallet_tab_usages: perms.card_wallet_tab_usages === true,
        card_wallet_tab_issuers: perms.card_wallet_tab_issuers === true,
      };



      setFormData({
        group_name: group.group_name || '',
        description: group.description || '',
        allow_all_companies: group.allow_all_companies === true,
        allowed_company_ids: group.allowed_company_ids || [],
        allow_all_request_types: group.allow_all_request_types === true,
        allowed_request_type_ids: group.allowed_request_type_ids || [],
        allow_all_accounting_docs: group.allow_all_accounting_docs === true,
        allowed_accounting_document_type_ids: group.allowed_accounting_document_type_ids || [],
        allowed_systems: group.allowed_systems || [],
        allowed_screens: group.allowed_screens || [],
        allowed_user_ids_for_tasks: {
          view_tasks_created_by_user_assigned_users: [],
          view_tasks_created_by_user_personal_users: [],
          view_tasks_assigned_to_user_users: [],
          allowed_task_company_ids: [],
          allowed_task_assignee_ids: [],
          ...(group.allowed_user_ids_for_tasks || {}),
        },
        cw_cards_permissions: { allow_all: false, allowed_ids: [], ...(group.cw_cards_permissions || {}) },
        cw_types_permissions: { allow_all: false, allowed_ids: [], ...(group.cw_types_permissions || {}) },
        cw_categories_permissions: { allow_all: false, allowed_ids: [], ...(group.cw_categories_permissions || {}) },
        cw_usages_permissions: { allow_all: false, allowed_ids: [], ...(group.cw_usages_permissions || {}) },
        cw_issuers_permissions: { allow_all: false, allowed_ids: [], ...(group.cw_issuers_permissions || {}) },
        permissions: loadedPermissions,
        is_active: group.is_active !== false
      });
    }
  }, [group]);

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.PermissionGroup.update(id, data),
    onSuccess: async (response) => {
       setIsSaving(false);
       skipNextGroupLoad.current = true;

       // تحديث formData بالبيانات الحالية (البيانات التي حفظناها للتو)
       // هذا يضمن أن الصلاحيات تبقى كما حددها المستخدم
       const savedGroup = {
         ...group,
         ...formData,
         permissions: formData.permissions
       };
       // تحديث كاش قائمة المجموعات
       queryClient.setQueryData(['permission-groups'], (oldData) => {
         if (!Array.isArray(oldData)) return oldData;
         return oldData.map(g => g.id === group?.id ? savedGroup : g);
       });
       // تحديث كاش المجموعة الفردية حتى لا تظهر بيانات قديمة عند العودة للصفحة
       if (group?.id) {
         queryClient.setQueryData(['permission-group', group.id], savedGroup);
       }

       toast({
         title: "✅ تم الحفظ بنجاح",
         description: `تم حفظ جميع الصلاحيات في قاعدة البيانات${usersInGroup.length > 0 ? ` وسيؤثر على ${usersInGroup.length} مستخدم` : ''}`,
         duration: 5000, // ظهور لمدة 5 ثواني
       });

       if (onSave) onSave();
    },
    onError: (error) => {
      console.error('❌ فشل الحفظ:', error.message);
      setIsSaving(false);
      toast({
        title: "❌ خطأ",
        description: "فشل التحديث: " + error.message,
        variant: "destructive"
      });
    }
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.PermissionGroup.create(data),
    onSuccess: async () => {
      setIsSaving(false);
      await queryClient.invalidateQueries({ queryKey: ['permission-groups'] });
      toast({
        title: "✅ تم الإنشاء",
        description: "تم إنشاء مجموعة الصلاحيات الجديدة بنجاح",
      });
      if (onCreateNew) onCreateNew();
      if (onSave) onSave();
    },
    onError: (error) => {
      setIsSaving(false);
      toast({
        title: "❌ خطأ",
        description: "فشل إنشاء المجموعة: " + error.message,
        variant: "destructive"
      });
    }
  });

  // حساب عدد الصلاحيات المفعلة
  const countActivePermissions = (permissionKeys) => {
    return permissionKeys.filter(key => formData.permissions?.[key] === true).length;
  };

  // عرض عدد الصلاحيات بصيغة "الإجمالي/المفعلة"
  const getPermissionCount = (permissionKeys) => {
    const active = countActivePermissions(permissionKeys);
    const total = permissionKeys.length;
    return `${total}/${active}`;
  };

  // حساب عدد الصلاحيات للبطاقات
  const getCardPermissionCount = (screenKey) => {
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
  };

  // حساب عدد الصلاحيات لشاشة معينة (صلاحيات الشاشة + الحقول + العمليات + المدخلات + البطاقات)
  const getScreenPermissionCount = (screenKey) => {
    if (screenKey === 'requests') {
      // صلاحيات الشاشة: 9
      const screenPerms = ['requests_view', 'requests_search', 'create_request', 'export_requests',
        'requests_filter', 'requests_view_kanban', 'requests_view_list',
        'requests_view_table', 'requests_customize'];
      
      // صلاحيات الحقول: 1
      const fieldPerms = ['exception_approval_level'];
      
      // صلاحيات العمليات: 3
      const operationPerms = ['view_all_requests', 'view_attachment_history', 'view_request_bank_details'];
      
      // صلاحيات المدخلات: عدد العناصر الموجودة
      const inputTotal = companies.length + requestTypes.length + accountingDocTypes.length;
      const inputActive = (formData.allow_all_companies ? companies.length : (formData.allowed_company_ids?.length || 0)) + 
                         (formData.allow_all_request_types ? requestTypes.length : (formData.allowed_request_type_ids?.length || 0)) + 
                         (formData.allow_all_accounting_docs ? accountingDocTypes.length : (formData.allowed_accounting_document_type_ids?.length || 0));
      
      // حساب المجموع
      const allPerms = [...screenPerms, ...fieldPerms, ...operationPerms];
      const permissionsActive = countActivePermissions(allPerms) + inputActive;
      const permissionsTotal = allPerms.length + inputTotal;
      
      return `${permissionsTotal}/${permissionsActive}`;
    }
    
    if (screenKey === 'recurring_requests') {
      const perms = ['recurring_requests_view', 'recurring_requests_search', 'recurring_requests_create',
        'recurring_requests_edit', 'recurring_requests_pause', 'recurring_requests_duplicate',
        'recurring_requests_generate', 'recurring_requests_delete',
        'recurring_requests_export', 'recurring_requests_filter', 'recurring_requests_view_table',
        'recurring_requests_view_kanban', 'recurring_requests_view_calendar', 'recurring_requests_view_list',
        'recurring_requests_tab_templates', 'recurring_requests_tab_generated'];
      const active = countActivePermissions(perms);
      return `${perms.length}/${active}`;
    }
    
    if (screenKey === 'financial_approvals') {
      // صلاحيات البطاقات: 10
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
    
    if (screenKey === 'performance_reports') {
      const perms = ['view_performance_report', 'performance_report_filter', 'performance_report_export'];
      const active = countActivePermissions(perms);
      return `${perms.length}/${active}`;
    }
    
    if (screenKey === 'request_types') {
      const perms = ['request_types_view', 'request_types_create', 'request_types_edit', 'request_types_delete', 'request_types_print'];
      const active = countActivePermissions(perms);
      return `${perms.length}/${active}`;
    }
    
    if (screenKey === 'accounting_docs') {
      const perms = ['accounting_docs_view', 'accounting_docs_create', 'accounting_docs_edit', 'accounting_docs_delete'];
      const active = countActivePermissions(perms);
      return `${perms.length}/${active}`;
    }
    
    if (screenKey === 'sms_templates') {
      const perms = ['sms_templates_view', 'sms_templates_edit'];
      const active = countActivePermissions(perms);
      return `${perms.length}/${active}`;
    }
    
    if (screenKey === 'tasks') {
      const perms = ['bypass_requires_assigner_review', 'view_tasks_created_by_user_assigned', 'view_tasks_created_by_user_personal', 'view_tasks_assigned_to_user'];
      const active = countActivePermissions(perms);
      const userInputActive = (formData.allowed_user_ids_for_tasks?.view_tasks_created_by_user_assigned_users?.length || 0) +
                              (formData.allowed_user_ids_for_tasks?.view_tasks_created_by_user_personal_users?.length || 0) +
                              (formData.allowed_user_ids_for_tasks?.view_tasks_assigned_to_user_users?.length || 0);
      const userInputTotal = perms.filter(p => p.startsWith('view_tasks_')).filter(p => formData.permissions?.[p]).length;
      return `${perms.length + userInputTotal}/${active + userInputActive}`;
    }

    if (screenKey === 'recurring_tasks') {
      return '0/0';
    }

    if (screenKey === 'tasks_report') {
      return '0/0';
    }

    if (screenKey === 'tasks_settings') {
      return '0/0';
    }

    if (screenKey === 'templates_list') {
      const perms = ['templates_view', 'templates_search', 'templates_create', 'templates_edit', 'templates_delete', 'templates_export'];
      const active = countActivePermissions(perms);
      // مدخل واحد: صلاحية الاعتماد
      const inputActive = formData.permissions?.templates_approve === true ? 1 : 0;
      return `${perms.length + 1}/${active + inputActive}`;
    }

    if (screenKey === 'templates_categories') {
      const perms = ['templates_categories_view', 'templates_categories_create', 'templates_categories_edit', 'templates_categories_delete', 'templates_categories_bulk_add', 'templates_categories_copy', 'templates_categories_export'];
      const active = countActivePermissions(perms);
      return `${perms.length}/${active}`;
    }

    return '0/0';
  };

  // حساب عدد الصلاحيات لنظام معين (مجموع جميع شاشاته)
  const getSystemPermissionCount = (systemKey) => {
    if (systemKey === 'dashboard') {
      let totalActive = 0;
      let totalCount = 0;
      
      // شاشة الموافقات المالية - البطاقات
      const financialApprovalCards = [
        'dashboard_card_performance_overview', 'dashboard_card_requests_by_status',
        'dashboard_card_top_creators', 'dashboard_card_fastest_approvers',
        'dashboard_card_financial_kpis', 'dashboard_card_requests_by_type',
        'dashboard_card_employee_performance', 'dashboard_card_employee_speed',
        'dashboard_card_performance_comparison', 'dashboard_card_recent_requests'
      ];
      totalActive += countActivePermissions(financialApprovalCards);
      totalCount += financialApprovalCards.length;
      
      return `${totalCount}/${totalActive}`;
    }
    
    if (systemKey === 'approvals') {
      // جمع صلاحيات جميع الشاشات
      let totalActive = 0;
      let totalCount = 0;
      
      // شاشة الطلبات
      const requestsScreenPerms = ['requests_view', 'requests_search', 'create_request', 'export_requests',
        'requests_filter', 'requests_view_kanban', 'requests_view_list',
        'requests_view_table', 'requests_customize'];
      const requestsFieldPerms = ['exception_approval_level'];
      const requestsOperationPerms = ['view_all_requests', 'view_attachment_history', 'view_request_bank_details'];
      const requestsInputTotal = companies.length + requestTypes.length + accountingDocTypes.length;
      const requestsInputActive = 
        (formData.allow_all_companies ? companies.length : (formData.allowed_company_ids?.length || 0)) + 
        (formData.allow_all_request_types ? requestTypes.length : (formData.allowed_request_type_ids?.length || 0)) + 
        (formData.allow_all_accounting_docs ? accountingDocTypes.length : (formData.allowed_accounting_document_type_ids?.length || 0));
      
      const requestsAllPerms = [...requestsScreenPerms, ...requestsFieldPerms, ...requestsOperationPerms];
      totalActive += countActivePermissions(requestsAllPerms) + requestsInputActive;
      totalCount += requestsAllPerms.length + requestsInputTotal;
      
      // شاشة الطلبات الآلية
      const recurringPerms = ['recurring_requests_view', 'recurring_requests_search', 'recurring_requests_create',
        'recurring_requests_edit', 'recurring_requests_pause', 'recurring_requests_duplicate',
        'recurring_requests_generate', 'recurring_requests_delete',
        'recurring_requests_export', 'recurring_requests_filter', 'recurring_requests_view_table',
        'recurring_requests_view_kanban', 'recurring_requests_view_calendar', 'recurring_requests_view_list',
        'recurring_requests_tab_templates', 'recurring_requests_tab_generated'];
      totalActive += countActivePermissions(recurringPerms);
      totalCount += recurringPerms.length;
      
      // شاشة تقارير الأداء
      const performancePerms = ['view_performance_report', 'performance_report_filter', 'performance_report_export'];
      totalActive += countActivePermissions(performancePerms);
      totalCount += performancePerms.length;
      
      // شاشة أنواع الموافقات
      const requestTypesPerms = ['request_types_view', 'request_types_create', 'request_types_edit', 'request_types_delete', 'request_types_print'];
      totalActive += countActivePermissions(requestTypesPerms);
      totalCount += requestTypesPerms.length;
      
      // شاشة وثائق التقييد
      const accountingDocsPerms = ['accounting_docs_view', 'accounting_docs_create', 'accounting_docs_edit', 'accounting_docs_delete'];
      totalActive += countActivePermissions(accountingDocsPerms);
      totalCount += accountingDocsPerms.length;
      
      // شاشة نصوص الإشعارات
      const smsTemplatesPerms = ['sms_templates_view', 'sms_templates_edit'];
      totalActive += countActivePermissions(smsTemplatesPerms);
      totalCount += smsTemplatesPerms.length;
      
      return `${totalCount}/${totalActive}`;
    }
    
    if (systemKey === 'tasks') {
      const tasksPerms = ['bypass_requires_assigner_review', 'view_tasks_created_by_user_assigned', 'view_tasks_created_by_user_personal', 'view_tasks_assigned_to_user'];
      let totalActive = countActivePermissions(tasksPerms);
      let totalCount = tasksPerms.length;
      
      // إضافة عداد المستخدمين لكل صلاحية
      const userCounts = {
        assigned: formData.allowed_user_ids_for_tasks?.view_tasks_created_by_user_assigned_users?.length || 0,
        personal: formData.allowed_user_ids_for_tasks?.view_tasks_created_by_user_personal_users?.length || 0,
        assignedTo: formData.allowed_user_ids_for_tasks?.view_tasks_assigned_to_user_users?.length || 0
      };
      
      if (formData.permissions?.view_tasks_created_by_user_assigned) {
        totalActive += userCounts.assigned;
        totalCount += 1;
      }
      if (formData.permissions?.view_tasks_created_by_user_personal) {
        totalActive += userCounts.personal;
        totalCount += 1;
      }
      if (formData.permissions?.view_tasks_assigned_to_user) {
        totalActive += userCounts.assignedTo;
        totalCount += 1;
      }
      
      return `${totalCount}/${totalActive}`;
    }
    
    if (systemKey === 'card_wallet') {
      const cardWalletPerms = [
        'card_wallet_tab_overview', 'card_wallet_tab_cards', 'card_wallet_tab_types',
        'card_wallet_tab_categories', 'card_wallet_tab_usages', 'card_wallet_tab_issuers',
        'card_wallet_cards_view', 'card_wallet_cards_add', 'card_wallet_cards_edit', 'card_wallet_cards_delete', 'card_wallet_cards_export', 'card_wallet_cards_import',
        'card_wallet_types_view', 'card_wallet_types_add', 'card_wallet_types_edit', 'card_wallet_types_delete', 'card_wallet_types_export', 'card_wallet_types_import', 'card_wallet_types_bulk_add',
        'card_wallet_categories_view', 'card_wallet_categories_add', 'card_wallet_categories_edit', 'card_wallet_categories_delete', 'card_wallet_categories_export', 'card_wallet_categories_import', 'card_wallet_categories_bulk_add',
        'card_wallet_usages_view', 'card_wallet_usages_add', 'card_wallet_usages_edit', 'card_wallet_usages_delete', 'card_wallet_usages_export', 'card_wallet_usages_import', 'card_wallet_usages_bulk_add',
        'card_wallet_issuers_view', 'card_wallet_issuers_add', 'card_wallet_issuers_edit', 'card_wallet_issuers_delete', 'card_wallet_issuers_export', 'card_wallet_issuers_import', 'card_wallet_issuers_bulk_add'
      ];
      const active = countActivePermissions(cardWalletPerms);
      return `${cardWalletPerms.length}/${active}`;
    }

    if (systemKey === 'settings') {
      return '0/0';
    }

    if (systemKey === 'templates') {
      let totalActive = 0;
      let totalCount = 0;

      // شاشة النماذج والقوالب
      const templatesListPerms = ['templates_view', 'templates_search', 'templates_create', 'templates_edit', 'templates_delete', 'templates_export'];
      totalActive += countActivePermissions(templatesListPerms);
      totalCount += templatesListPerms.length;
      // مدخل صلاحية الاعتماد
      totalCount += 1;
      if (formData.permissions?.templates_approve === true) totalActive += 1;

      // شاشة التصنيفات
      const templatesCatPerms = ['templates_categories_view', 'templates_categories_create', 'templates_categories_edit', 'templates_categories_delete', 'templates_categories_bulk_add', 'templates_categories_copy', 'templates_categories_export'];
      totalActive += countActivePermissions(templatesCatPerms);
      totalCount += templatesCatPerms.length;

      return `${totalCount}/${totalActive}`;
    }

    return '0/0';
  };

  const handleSave = async () => {
    if (!formData.group_name.trim()) {
      toast({
        title: "❌ خطأ",
        description: "اسم المجموعة مطلوب",
        variant: "destructive"
      });
      return;
    }

    setIsSaving(true);

    // تحويل جميع الصلاحيات إلى boolean صريح
    const permissions = {};
    const permKeys = [
      'view_all_requests', 'create_request', 'approve_requests', 
      'access_settings', 'manage_settings', 'manage_users',
      'view_reports', 'view_performance_report', 'manage_companies',
      'export_requests', 'view_attachment_history', 'requests_view', 'requests_search',
      'requests_filter', 'requests_view_kanban',
      'requests_view_list', 'requests_view_table', 'requests_customize',
      'recurring_requests_view', 'recurring_requests_search', 'recurring_requests_create',
      'recurring_requests_edit', 'recurring_requests_pause', 'recurring_requests_duplicate',
      'recurring_requests_generate', 'recurring_requests_delete',
      'recurring_requests_export', 'recurring_requests_filter', 
      'recurring_requests_tab_templates', 'recurring_requests_tab_generated',
      'recurring_requests_view_table',
      'recurring_requests_view_kanban', 'recurring_requests_view_calendar', 'recurring_requests_view_list',
      'request_types_view', 'request_types_create', 'request_types_edit', 'request_types_delete', 'request_types_print',
      'accounting_docs_view', 'accounting_docs_create', 'accounting_docs_edit', 'accounting_docs_delete',
      'sms_templates_view', 'sms_templates_edit',
      'performance_report_filter', 'performance_report_export',
      'exception_approval_level','view_request_bank_details', 'bypass_requires_assigner_review', 'delete_others_tasks', 'edit_others_tasks', 'edit_task_checklist', 'view_own_created_tasks_assigned', 'view_tasks_created_by_user_assigned', 'view_tasks_created_by_user_personal', 'view_tasks_assigned_to_user', 'assign_tasks_outside_work_hours',
      'view_workload_for_employees', 'view_workload_task_details',
      'dashboard_card_performance_overview', 'dashboard_card_requests_by_status',
      'dashboard_card_top_creators', 'dashboard_card_fastest_approvers',
      'dashboard_card_financial_kpis', 'dashboard_card_requests_by_type',
      'dashboard_card_employee_performance', 'dashboard_card_employee_speed',
      'dashboard_card_performance_comparison', 'dashboard_card_recent_requests',
      'can_access_notes',
      'templates_view', 'templates_search', 'templates_create', 'templates_edit', 'templates_delete', 'templates_export', 'templates_approve', 'templates_download_archived',
      'templates_categories_view', 'templates_categories_create', 'templates_categories_edit', 'templates_categories_delete',
      'templates_categories_bulk_add', 'templates_categories_copy', 'templates_categories_export',
      'card_wallet_tab_overview', 'card_wallet_tab_cards', 'card_wallet_tab_types',
      'card_wallet_tab_categories', 'card_wallet_tab_usages', 'card_wallet_tab_issuers',
      'card_wallet_cards_view', 'card_wallet_cards_add', 'card_wallet_cards_edit', 'card_wallet_cards_delete', 'card_wallet_cards_export', 'card_wallet_cards_import',
      'card_wallet_types_view', 'card_wallet_types_add', 'card_wallet_types_edit', 'card_wallet_types_delete', 'card_wallet_types_export', 'card_wallet_types_import', 'card_wallet_types_bulk_add',
      'card_wallet_categories_view', 'card_wallet_categories_add', 'card_wallet_categories_edit', 'card_wallet_categories_delete', 'card_wallet_categories_export', 'card_wallet_categories_import', 'card_wallet_categories_bulk_add',
      'card_wallet_usages_view', 'card_wallet_usages_add', 'card_wallet_usages_edit', 'card_wallet_usages_delete', 'card_wallet_usages_export', 'card_wallet_usages_import', 'card_wallet_usages_bulk_add',
      'card_wallet_issuers_view', 'card_wallet_issuers_add', 'card_wallet_issuers_edit', 'card_wallet_issuers_delete', 'card_wallet_issuers_export', 'card_wallet_issuers_import', 'card_wallet_issuers_bulk_add'
    ];

    permKeys.forEach(key => {
       const value = formData.permissions?.[key];
       permissions[key] = value === true;
     });



    const cleanedData = {
      group_name: formData.group_name,
      description: formData.description,
      allow_all_companies: formData.allow_all_companies === true,
      allowed_company_ids: formData.allowed_company_ids || [],
      allow_all_request_types: formData.allow_all_request_types === true,
      allowed_request_type_ids: formData.allowed_request_type_ids || [],
      allow_all_accounting_docs: formData.allow_all_accounting_docs === true,
      allowed_accounting_document_type_ids: formData.allowed_accounting_document_type_ids || [],
      allowed_systems: formData.allowed_systems || [],
      allowed_screens: formData.allowed_screens || [],
      allowed_user_ids_for_tasks: formData.allowed_user_ids_for_tasks || {},
      cw_cards_permissions: {
        allow_all: formData.cw_cards_permissions?.allow_all === true,
        allowed_ids: formData.cw_cards_permissions?.allowed_ids || []
      },
      cw_types_permissions: {
        allow_all: formData.cw_types_permissions?.allow_all === true,
        allowed_ids: formData.cw_types_permissions?.allowed_ids || []
      },
      cw_categories_permissions: {
        allow_all: formData.cw_categories_permissions?.allow_all === true,
        allowed_ids: formData.cw_categories_permissions?.allowed_ids || []
      },
      cw_usages_permissions: {
        allow_all: formData.cw_usages_permissions?.allow_all === true,
        allowed_ids: formData.cw_usages_permissions?.allowed_ids || []
      },
      cw_issuers_permissions: {
        allow_all: formData.cw_issuers_permissions?.allow_all === true,
        allowed_ids: formData.cw_issuers_permissions?.allowed_ids || []
      },
      permissions: {
        ...permissions,
        // تأكد صريح على أن جميع الصلاحيات تُحفظ بشكل صحيح
        delete_others_tasks: formData.permissions?.delete_others_tasks === true,
        bypass_requires_assigner_review: formData.permissions?.bypass_requires_assigner_review === true,
        can_access_notes: formData.permissions?.can_access_notes === true
      },
      is_active: formData.is_active
    };



    if (isNewGroup) {
      createMutation.mutate(cleanedData);
    } else if (group?.id) {
      updateMutation.mutate({
        id: group.id,
        data: cleanedData
      });
    }
  };

  const toggleSelection = (field, id) => {
    setFormData(prev => {
      const currentList = prev[field] || [];
      const isSelected = currentList.includes(id);
      return {
        ...prev,
        [field]: isSelected
          ? currentList.filter(item => item !== id)
          : [...currentList, id]
      };
    });
  };

  const selectAll = (field, ids) => {
    setFormData(prev => ({
      ...prev,
      [field]: ids
    }));
  };

  const deselectAll = (field) => {
    setFormData(prev => ({
      ...prev,
      [field]: []
    }));
  };

  // Filter request types based on selected companies
  const filteredRequestTypes = useMemo(() => {
    const selectedCompanyIds = formData.allowed_company_ids || [];
    
    if (selectedCompanyIds.length === 0) {
      return requestTypes;
    }
    
    return requestTypes.filter(type => 
      selectedCompanyIds.includes(type.company_id)
    );
  }, [requestTypes, formData.allowed_company_ids]);

  // Filter accounting document types based on selected companies
  const filteredAccountingDocTypes = useMemo(() => {
    const selectedCompanyIds = formData.allowed_company_ids || [];
    
    if (selectedCompanyIds.length === 0) {
      return accountingDocTypes;
    }
    
    return accountingDocTypes.filter(type => 
      selectedCompanyIds.includes(type.company_id)
    );
  }, [accountingDocTypes, formData.allowed_company_ids]);

  if (!group && !isNewGroup) {
    return (
      <div className="text-center py-8 text-gray-500">
        لم يتم تحديد مجموعة صلاحيات
      </div>
    );
  }

  return (
    <div className="space-y-4 w-full" dir="rtl">
      {/* تحذير التعديل */}
      {showWarning && usersInGroup.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-800">تنبيه هام</p>
            <p className="text-sm text-amber-700 mt-1">
              أي تعديل على هذه المجموعة سيتم تطبيقه على جميع المستخدمين المنتمين لها 
              <span className="font-bold"> ({usersInGroup.length} مستخدم)</span>
            </p>
            <div className="flex flex-wrap gap-1 mt-2">
              {usersInGroup.slice(0, 5).map(u => {
                const displayName = u.display_name || u.full_name || u.email;
                const userLabel = u.employee_number 
                  ? `${u.employee_number} - ${displayName}`
                  : displayName;
                return (
                  <Badge key={u.id} variant="outline" className="text-xs bg-white">
                    {userLabel}
                  </Badge>
                );
              })}
              {usersInGroup.length > 5 && (
                <Badge variant="outline" className="text-xs bg-white">
                  +{usersInGroup.length - 5} آخرين
                </Badge>
              )}
            </div>
          </div>
          </div>
          )}

      {/* معلومات المجموعة الأساسية */}
      <Card className="border-none shadow-md">
        <CardContent className="p-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="group_name">اسم المجموعة *</Label>
              <Input
                id="group_name"
                value={formData.group_name}
                onChange={(e) => setFormData(prev => ({ ...prev, group_name: e.target.value }))}
                placeholder="مثال: مجموعة المحاسبين"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="is_active">الحالة</Label>
              <div className="flex items-center gap-3 h-10">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded"
                />
                <label htmlFor="is_active" className="text-sm cursor-pointer">
                  {formData.is_active ? 'نشطة' : 'معطلة'}
                </label>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">الوصف</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="وصف مختصر عن مجموعة الصلاحيات"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* التبويبات الخمسة */}
      <div className="space-y-3">
        <Tabs defaultValue="screens" dir="rtl">
          <TabsList className="grid w-full grid-cols-2 bg-white border rounded-lg p-1">
              <TabsTrigger value="screens" className="gap-2">
                صلاحيات مخصصة
                <Badge variant="secondary" className="mr-1">
                  {(() => {
                    // حساب مجموع صلاحيات جميع الأنظمة
                    const systems = ['dashboard', 'approvals', 'tasks', 'card_wallet', 'templates', 'settings'];
                    let totalActive = 0;
                    let totalCount = 0;
                    
                    systems.forEach(sys => {
                      const count = getSystemPermissionCount(sys);
                      const [total, active] = count.split('/').map(Number);
                      totalCount += total;
                      totalActive += active;
                    });
                    
                    return `${totalCount}/${totalActive}`;
                  })()}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="services" className="gap-2">
                صلاحيات عامة
                <Badge variant="secondary" className="mr-1">
                  {`1/${formData.permissions?.can_access_notes ? 1 : 0}`}
                </Badge>
              </TabsTrigger>
            </TabsList>

          {/* صلاحيات الشاشات */}
          <TabsContent value="screens" className="mt-3">
            <Card className="border-none shadow-md">
              <CardContent className="p-3">
              <div className="flex gap-2" dir="rtl">
                {/* قائمة الأنظمة على اليمين */}
                <div className="w-64 border rounded-lg bg-white shrink-0">
                  <div className="px-3 py-2 bg-gray-100 border-b">
                    <h3 className="font-semibold text-gray-700 text-sm">الأنظمة</h3>
                  </div>
                  <div className="p-2 space-y-1">
                    <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
                      <button
                        type="button"
                        onClick={() => { setSelectedSystem('dashboard'); setSelectedScreen(null); }}
                        className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                          selectedSystem === 'dashboard' 
                            ? 'bg-indigo-50 text-indigo-700 font-semibold' 
                            : 'hover:bg-white text-gray-700'
                        }`}
                      >
                        <span>نظرة عامة</span>
                        <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                          {getSystemPermissionCount('dashboard')}
                        </Badge>
                      </button>
                      <Switch
                        checked={(formData.allowed_systems || []).includes('dashboard')}
                        onCheckedChange={(checked) => {
                          const currentSystems = formData.allowed_systems || [];
                          if (checked) {
                            setFormData(prev => ({ ...prev, allowed_systems: [...currentSystems, 'dashboard'] }));
                          } else {
                            // عند تعطيل النظام، تعطيل جميع الشاشات والصلاحيات المرتبطة به
                            const currentScreens = formData.allowed_screens || [];
                            const dashboardScreens = ['financial_approvals', 'tasks_dashboard'];
                            
                            setFormData(prev => ({ 
                              ...prev, 
                              allowed_systems: currentSystems.filter(s => s !== 'dashboard'),
                              allowed_screens: currentScreens.filter(s => !dashboardScreens.includes(s)),
                              permissions: {
                                ...prev.permissions,
                                // تعطيل جميع صلاحيات البطاقات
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
                        onClick={() => { setSelectedSystem('approvals'); setSelectedScreen(null); }}
                        className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                          selectedSystem === 'approvals' 
                            ? 'bg-indigo-50 text-indigo-700 font-semibold' 
                            : 'hover:bg-white text-gray-700'
                        }`}
                      >
                        <span>نظام الموافقات المالية</span>
                        <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                          {getSystemPermissionCount('approvals')}
                        </Badge>
                      </button>
                      <Switch
                        checked={(formData.allowed_systems || []).includes('approvals')}
                        onCheckedChange={(checked) => {
                          const currentSystems = formData.allowed_systems || [];
                          if (checked) {
                            setFormData(prev => ({ ...prev, allowed_systems: [...currentSystems, 'approvals'] }));
                          } else {
                            // عند تعطيل النظام، تعطيل جميع الشاشات والصلاحيات المرتبطة به
                            const currentScreens = formData.allowed_screens || [];
                            const approvalsScreens = ['requests', 'recurring_requests', 'performance_reports', 'approvals_settings', 'request_types', 'accounting_docs', 'sms_templates'];

                            setFormData(prev => ({ 
                              ...prev, 
                              allowed_systems: currentSystems.filter(s => s !== 'approvals'),
                              allowed_screens: currentScreens.filter(s => !approvalsScreens.includes(s)),
                              permissions: {
                                ...prev.permissions,
                                // صلاحيات الطلبات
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
                                // صلاحيات الطلبات الآلية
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
                                recurring_requests_view_list: false,
                                // صلاحيات تقارير الأداء
                                view_performance_report: false,
                                performance_report_filter: false,
                                performance_report_export: false,
                                // صلاحيات البطاقات
                                dashboard_card_performance_overview: false,
                                dashboard_card_requests_by_status: false,
                                dashboard_card_top_creators: false,
                                dashboard_card_fastest_approvers: false,
                                dashboard_card_financial_kpis: false,
                                dashboard_card_requests_by_type: false,
                                dashboard_card_employee_performance: false,
                                dashboard_card_employee_speed: false,
                                dashboard_card_performance_comparison: false,
                                dashboard_card_recent_requests: false,
                                // صلاحيات أنواع الموافقات
                                request_types_view: false,
                                request_types_create: false,
                                request_types_edit: false,
                                request_types_delete: false,
                                request_types_print: false,
                                // صلاحيات وثائق التقييد
                                accounting_docs_view: false,
                                accounting_docs_create: false,
                                accounting_docs_edit: false,
                                accounting_docs_delete: false,
                                // صلاحيات نصوص الإشعارات
                                sms_templates_view: false,
                                sms_templates_edit: false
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
                        onClick={() => { setSelectedSystem('tasks'); setSelectedScreen(null); }}
                        className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                          selectedSystem === 'tasks' 
                            ? 'bg-indigo-50 text-indigo-700 font-semibold' 
                            : 'hover:bg-white text-gray-700'
                        }`}
                      >
                        <span>نظام إدارة المهام</span>
                        <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                          {getSystemPermissionCount('tasks')}
                        </Badge>
                      </button>
                      <Switch
                        checked={(formData.allowed_systems || []).includes('tasks')}
                        onCheckedChange={(checked) => {
                          const currentSystems = formData.allowed_systems || [];
                          if (checked) {
                            setFormData(prev => ({ ...prev, allowed_systems: [...currentSystems, 'tasks'] }));
                          } else {
                            const tasksScreens = ['tasks', 'recurring_tasks', 'tasks_report', 'tasks_settings'];
                            const currentScreens = formData.allowed_screens || [];
                            setFormData(prev => ({ 
                              ...prev, 
                              allowed_systems: currentSystems.filter(s => s !== 'tasks'),
                              allowed_screens: currentScreens.filter(s => !tasksScreens.includes(s))
                            }));
                          }
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
                      <button
                        type="button"
                        onClick={() => { setSelectedSystem('card_wallet'); setSelectedScreen(null); }}
                        className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                          selectedSystem === 'card_wallet' 
                            ? 'bg-indigo-50 text-indigo-700 font-semibold' 
                            : 'hover:bg-white text-gray-700'
                        }`}
                      >
                        <span>محفظة البطاقات</span>
                        <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                          {getSystemPermissionCount('card_wallet')}
                        </Badge>
                      </button>
                      <Switch
                        checked={(formData.allowed_systems || []).includes('card_wallet')}
                        onCheckedChange={(checked) => {
                          const currentSystems = formData.allowed_systems || [];
                          if (checked) {
                            setFormData(prev => ({ ...prev, allowed_systems: [...currentSystems, 'card_wallet'] }));
                          } else {
                            const cardWalletScreens = ['card_wallet', 'cw_overview', 'cw_cards', 'cw_types', 'cw_categories', 'cw_usages', 'cw_issuers'];
                            const currentScreens = formData.allowed_screens || [];
                            const cwPermsToReset = {};
                            ['card_wallet_tab_overview','card_wallet_tab_cards','card_wallet_tab_types','card_wallet_tab_categories','card_wallet_tab_usages','card_wallet_tab_issuers','card_wallet_cards_view','card_wallet_cards_add','card_wallet_cards_edit','card_wallet_cards_delete','card_wallet_cards_export','card_wallet_cards_import','card_wallet_types_view','card_wallet_types_add','card_wallet_types_edit','card_wallet_types_delete','card_wallet_types_export','card_wallet_types_import','card_wallet_types_bulk_add','card_wallet_categories_view','card_wallet_categories_add','card_wallet_categories_edit','card_wallet_categories_delete','card_wallet_categories_export','card_wallet_categories_import','card_wallet_categories_bulk_add','card_wallet_usages_view','card_wallet_usages_add','card_wallet_usages_edit','card_wallet_usages_delete','card_wallet_usages_export','card_wallet_usages_import','card_wallet_usages_bulk_add','card_wallet_issuers_view','card_wallet_issuers_add','card_wallet_issuers_edit','card_wallet_issuers_delete','card_wallet_issuers_export','card_wallet_issuers_import','card_wallet_issuers_bulk_add'].forEach(k => { cwPermsToReset[k] = false; });
                            setFormData(prev => ({ 
                              ...prev, 
                              allowed_systems: currentSystems.filter(s => s !== 'card_wallet'),
                              allowed_screens: currentScreens.filter(s => !cardWalletScreens.includes(s)),
                              permissions: { ...prev.permissions, ...cwPermsToReset }
                            }));
                          }
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
                      <button
                        type="button"
                        onClick={() => { setSelectedSystem('templates'); setSelectedScreen(null); }}
                        className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                          selectedSystem === 'templates' 
                            ? 'bg-indigo-50 text-indigo-700 font-semibold' 
                            : 'hover:bg-white text-gray-700'
                        }`}
                      >
                        <span>نظام النماذج المركزي</span>
                        <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                          {getSystemPermissionCount('templates')}
                        </Badge>
                      </button>
                      <Switch
                        checked={(formData.allowed_systems || []).includes('templates')}
                        onCheckedChange={(checked) => {
                          const currentSystems = formData.allowed_systems || [];
                          if (checked) {
                            setFormData(prev => ({ ...prev, allowed_systems: [...currentSystems, 'templates'] }));
                          } else {
                            const templatesScreens = ['templates_list', 'templates_categories'];
                            const currentScreens = formData.allowed_screens || [];
                            const templatesPermsToReset = {};
                            ['templates_view','templates_search','templates_create','templates_edit','templates_delete','templates_export','templates_approve','templates_categories_view','templates_categories_create','templates_categories_edit','templates_categories_delete','templates_categories_bulk_add','templates_categories_copy','templates_categories_export'].forEach(k => { templatesPermsToReset[k] = false; });
                            setFormData(prev => ({ 
                              ...prev, 
                              allowed_systems: currentSystems.filter(s => s !== 'templates'),
                              allowed_screens: currentScreens.filter(s => !templatesScreens.includes(s)),
                              permissions: { ...prev.permissions, ...templatesPermsToReset }
                            }));
                          }
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2 p-2 border rounded-lg bg-gray-50">
                       <button
                         type="button"
                         onClick={() => { setSelectedSystem('settings'); setSelectedScreen(null); }}
                         className={`flex-1 text-right px-3 py-2 rounded transition-colors text-sm flex items-center gap-2 ${
                           selectedSystem === 'settings' 
                             ? 'bg-indigo-50 text-indigo-700 font-semibold' 
                             : 'hover:bg-white text-gray-700'
                         }`}
                       >
                         <span>نظام الإعدادات</span>
                        <Badge variant="outline" className="text-xs h-4 px-1 bg-white">
                          {getSystemPermissionCount('settings')}
                        </Badge>
                      </button>
                      <Switch
                        checked={(formData.allowed_systems || []).includes('settings')}
                        onCheckedChange={(checked) => {
                          const currentSystems = formData.allowed_systems || [];
                          if (checked) {
                            setFormData(prev => ({ ...prev, allowed_systems: [...currentSystems, 'settings'] }));
                          } else {
                            setFormData(prev => ({ ...prev, allowed_systems: currentSystems.filter(s => s !== 'settings') }));
                          }
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* قائمة الشاشات في المنتصف */}
                <ScreensTabContent
                  selectedSystem={selectedSystem}
                  selectedScreen={selectedScreen}
                  setSelectedScreen={setSelectedScreen}
                  formData={formData}
                  setFormData={setFormData}
                  getSystemPermissionCount={getSystemPermissionCount}
                  getScreenPermissionCount={getScreenPermissionCount}
                />

                {/* جدول الصلاحيات على اليسار */}
                <div className="flex-1 border rounded-lg bg-white overflow-hidden">
                  {!selectedScreen && (
                    <>
                      <div className="p-2 bg-gray-100 border-b">
                        <h3 className="font-semibold text-gray-700 text-sm">
                          اختر شاشة لعرض الصلاحيات
                        </h3>
                      </div>
                      <div className="p-8 text-center text-gray-500">
                        <p>
                          {selectedSystem && !(formData.allowed_systems || []).includes(selectedSystem)
                            ? 'قم بتفعيل النظام أولاً لعرض الشاشات'
                            : 'اختر نظام وشاشة من القوائم لعرض الصلاحيات'}
                        </p>
                      </div>
                    </>
                  )}

                  {selectedScreen && !(formData.allowed_screens || []).includes(selectedScreen) && (
                    <>
                      <div className="p-2 bg-gray-100 border-b">
                        <h3 className="font-semibold text-gray-700 text-sm">صلاحيات</h3>
                      </div>
                      <div className="p-8 text-center text-gray-500">
                        <p className="font-medium text-amber-600">قم بتفعيل الشاشة أولاً لعرض الصلاحيات</p>
                      </div>
                    </>
                  )}

                  {selectedScreen && (formData.allowed_screens || []).includes(selectedScreen) && (
                    <PermissionsTabsContent
                      selectedScreen={selectedScreen}
                      formData={formData}
                      setFormData={setFormData}
                      companies={companies}
                      requestTypes={requestTypes}
                      accountingDocTypes={accountingDocTypes}
                      filteredRequestTypes={filteredRequestTypes}
                      filteredAccountingDocTypes={filteredAccountingDocTypes}
                      getPermissionCount={getPermissionCount}
                      getCardPermissionCount={getCardPermissionCount}
                      allUsers={allUsers}
                    />
                  )}
                </div>
                            </div>
                            </CardContent>
                            </Card>
                            </TabsContent>



          {/* صلاحيات عامة */}
          <TabsContent value="services" className="mt-3">
            <Card className="border-none shadow-md">
              <CardContent className="p-4">
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-gray-700 border-b pb-2">الميزات العامة</h3>
                  <div className="flex items-center justify-between p-3 border rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
                    <div>
                      <p className="text-sm font-medium text-gray-800">تفعيل ملاحظاتي</p>
                      <p className="text-xs text-gray-500 mt-0.5">السماح للمستخدم بالوصول إلى صفحة الملاحظات الشخصية</p>
                    </div>
                    <Switch
                      checked={formData.permissions?.can_access_notes === true}
                      onCheckedChange={(checked) =>
                        setFormData(prev => ({
                          ...prev,
                          permissions: { ...prev.permissions, can_access_notes: checked }
                        }))
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* زر الحفظ */}
      <div className="flex justify-end gap-3 pt-4 border-t">
        {onCancel && (
          <Button variant="outline" onClick={onCancel}>
            إلغاء
          </Button>
        )}
        <Button
          onClick={handleSave}
          disabled={updateMutation.isPending || createMutation.isPending}
          className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
        >
          {isNewGroup ? <Plus className="w-4 h-4 ml-2" /> : <Save className="w-4 h-4 ml-2" />}
          {(updateMutation.isPending || createMutation.isPending) 
            ? 'جاري الحفظ...' 
            : isNewGroup 
              ? 'إنشاء المجموعة' 
              : 'حفظ التغييرات'}
        </Button>
      </div>
    </div>
  );
}