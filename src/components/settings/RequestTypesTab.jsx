import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import { Plus, Trash2, Edit, Building2, MessageSquare, Search, FileText, Printer, Hash, Copy, Settings as SettingsIcon, Columns, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import RequestTypeDetails from "./RequestTypeDetails";
import BulkUpdateDigits from "./BulkUpdateDigits";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function RequestTypesTab() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t, dir, language } = useLanguage();
  const [searchTerm, setSearchTerm] = useState("");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [selectedType, setSelectedType] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [hasViewPermission, setHasViewPermission] = useState(false);
  const [hasCreatePermission, setHasCreatePermission] = useState(false);
  const [hasEditPermission, setHasEditPermission] = useState(false);
  const [hasDeletePermission, setHasDeletePermission] = useState(false);
  const [hasPrintPermission, setHasPrintPermission] = useState(false);
  const [nameLanguage, setNameLanguage] = useState(language);
  const [columnFilters, setColumnFilters] = useState({
    displayOrder: "",
    company: "",
    department: "",
    name: "",
    subtitle: "",
    fromBank: "",
    toBank: "",
    prefix: "",
    digits: "",
    description: "",
    smsProvider: "",
    smsNotification: "",
    status: ""
  });
  const [subtitleLanguage, setSubtitleLanguage] = useState(language);
  const [descriptionLanguage, setDescriptionLanguage] = useState(language);
  const [isColumnVisibilityOpen, setIsColumnVisibilityOpen] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [columnVisibility, setColumnVisibility] = useState({
    displayOrder: true,
    company: true,
    department: true,
    name: true,
    subtitle: true,
    fromBank: true,
    toBank: true,
    prefix: true,
    digits: true,
    description: true,
    smsProvider: true,
    smsNotification: true,
    status: true,
  });

  // Sync bilingual field preview with app language
  React.useEffect(() => {
    setNameLanguage(language);
    setSubtitleLanguage(language);
    setDescriptionLanguage(language);
  }, [language]);

  // حفظ إعدادات عرض الأعمدة للمستخدم
  React.useEffect(() => {
    const saveUserColumnPreferences = async () => {
      try {
        if (currentUser) {
          await base44.auth.updateMe({ 
            request_types_columns_visibility: columnVisibility 
          });
        }
      } catch (error) {
        console.error('Error saving column preferences:', error);
      }
    };
    
    // جلب الإعدادات المحفوظة للمستخدم
    if (currentUser) {
      if (currentUser.request_types_columns_visibility) {
        setColumnVisibility(currentUser.request_types_columns_visibility);
      }
    }
  }, [currentUser?.id]);

  // إرسال event للـ Layout عند mount وتحديث الأزرار
  React.useEffect(() => {
    const container = document.getElementById('approvals-settings-buttons-container');
    if (!container) return;

    const addLabel = t('request_types.add_new');
    const printLabel = t('request_types.print_policies');
    const iconMargin = dir === 'rtl' ? 'ml-2' : 'mr-2';

    // إنشاء الأزرار
    const buttonsHTML = `
      <button id="add-request-type-btn" class="btn-primary text-white h-10 shadow-lg inline-flex items-center justify-center px-4 py-2 rounded-lg font-medium">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${iconMargin}"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
        ${addLabel}
      </button>
      <button id="print-policies-btn" class="h-10 border border-blue-600 text-blue-600 hover:bg-blue-50 inline-flex items-center justify-center px-4 py-2 rounded-lg font-medium bg-white">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${iconMargin}"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
        ${printLabel}
      </button>
      <button id="column-visibility-btn" class="w-10 h-10 border inline-flex items-center justify-center rounded-lg bg-white" style="border-color: var(--primary-color);">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="stroke: var(--primary-color);"><line x1="7" y1="6" x2="7" y2="18"></line><line x1="12" y1="6" x2="12" y2="18"></line><line x1="17" y1="6" x2="17" y2="18"></line></svg>
      </button>
    `;
    
    container.innerHTML = buttonsHTML;

    // إضافة event listeners
    const addBtn = document.getElementById('add-request-type-btn');
    const printBtn = document.getElementById('print-policies-btn');
    const colVisBtn = document.getElementById('column-visibility-btn');

    if (addBtn) {
      addBtn.onclick = () => window.dispatchEvent(new Event('requestTypesAddNew'));
    }
    if (printBtn) {
      printBtn.onclick = () => window.dispatchEvent(new Event('requestTypesPrint'));
    }
    if (colVisBtn) {
      colVisBtn.onclick = (e) => {
        e.stopPropagation();
        e.preventDefault();
        setIsColumnVisibilityOpen(prev => !prev);
      };
    }

    return () => {
      container.innerHTML = '';
    };
  }, [hasCreatePermission, hasPrintPermission, currentUser, t, dir, language]);

  // استقبال events من Layout
  React.useEffect(() => {
    const handleSearch = (e) => setSearchTerm(e.detail);
    const handleAddNew = () => handleAddNewFromLayout();
    const handlePrint = () => navigate(createPageUrl("ApprovalPolicyReport"));

    window.addEventListener('approvalsSearch', handleSearch);
    window.addEventListener('requestTypesAddNew', handleAddNew);
    window.addEventListener('requestTypesPrint', handlePrint);

    return () => {
      window.removeEventListener('approvalsSearch', handleSearch);
      window.removeEventListener('requestTypesAddNew', handleAddNew);
      window.removeEventListener('requestTypesPrint', handlePrint);
    };
  }, []);

  const handleAddNewFromLayout = () => {
    setSelectedType({
      company_id: '',
      department_id: null,
      type_key: '',
      type_name_ar: '',
      type_name_en: '',
      description: '',
      icon: 'FileText',
      request_number_prefix: 'REQ',
      request_number_digits: 6,
      sms_provider_id: '',
      form_fields: [],
      attachments_config: [],
      is_active: true,
      default_currency: 'SAR'
    });
    setIsCreatingNew(true);
    setIsDialogOpen(true);
  };

  const { data: requestTypes = [], isLoading: typesLoading } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: smsProviders = [] } = useQuery({
    queryKey: ['sms-providers'],
    queryFn: () => base44.entities.SMSProvider.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list(),
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: () => base44.entities.Department.list(),
  });

  const { data: banks = [] } = useQuery({
    queryKey: ['banks'],
    queryFn: () => base44.entities.Bank.list(),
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
        let canCreate = false;
        let canEdit = false;
        let canDelete = false;
        let canPrint = false;

        for (const groupId of userGroupIds) {
          const group = permissionGroups.find(g => g.id === groupId && g.is_active);
          if (group?.permissions?.request_types_view === true) canView = true;
          if (group?.permissions?.request_types_create === true) canCreate = true;
          if (group?.permissions?.request_types_edit === true) canEdit = true;
          if (group?.permissions?.request_types_delete === true) canDelete = true;
          if (group?.permissions?.request_types_print === true) canPrint = true;
        }

        setHasViewPermission(canView);
        setHasCreatePermission(canCreate);
        setHasEditPermission(canEdit);
        setHasDeletePermission(canDelete);
        setHasPrintPermission(canPrint);
      } catch (error) {
        console.error('Error checking permission:', error);
        setHasViewPermission(false);
      }
    };

    if (allUsers.length > 0 && permissionGroups.length > 0) {
      checkPermission();
    }
  }, [allUsers, permissionGroups]);

  const deleteTypeMutation = useMutation({
    mutationFn: (id) => base44.entities.RequestType.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request-types'] });
      toast({ title: "تم بنجاح ✓", description: "تم حذف نوع الموافقة بنجاح" });
    },
    onError: (error) => {
      toast({
        title: "خطأ",
        description: "فشل حذف نوع الموافقة. قد تكون هناك طلبات مرتبطة به.",
        variant: "destructive"
      });
    },
  });

  const handleEdit = async (typeId) => {
    // إعادة جلب البيانات من API للتأكد من أنها حديثة
    await queryClient.invalidateQueries({ queryKey: ['request-types'] });
    const freshTypes = await queryClient.fetchQuery({
      queryKey: ['request-types'],
      queryFn: () => base44.entities.RequestType.list(),
    });
    
    const freshType = freshTypes.find(t => t.id === typeId);
    console.log('📖 Opening type for edit:', freshType);
    console.log('📖 Fresh department_id:', freshType?.department_id);
    
    setSelectedType(freshType);
    setIsCreatingNew(false);
    setIsDialogOpen(true);
  };

  const handleAddNew = () => {
    setSelectedType({
      company_id: '',
      department_id: null,
      type_key: '',
      type_name_ar: '',
      type_name_en: '',
      description: '',
      icon: 'FileText',
      request_number_prefix: 'REQ',
      request_number_digits: 6,
      sms_provider_id: '',
      form_fields: [],
      attachments_config: [],
      is_active: true,
      default_currency: 'SAR'
    });
    setIsCreatingNew(true);
    setIsDialogOpen(true);
  };

  const handleDelete = async (id) => {
    if (confirm('هل أنت متأكد من حذف هذا النوع؟ سيتم حذف جميع الإعدادات المرتبطة به.')) {
      await deleteTypeMutation.mutateAsync(id);
    }
  };

  const handleCopy = async (typeId) => {
    // إعادة جلب البيانات من API للتأكد من أنها حديثة
    await queryClient.invalidateQueries({ queryKey: ['request-types'] });
    const freshTypes = await queryClient.fetchQuery({
      queryKey: ['request-types'],
      queryFn: () => base44.entities.RequestType.list(),
    });
    
    const typeToCopy = freshTypes.find(t => t.id === typeId);
    
    // نسخ البيانات وإزالة الـ id وتعديل الاسم
    const copiedType = {
      ...typeToCopy,
      type_name_ar: `${typeToCopy.type_name_ar} - نسخة`,
      type_name_en: typeToCopy.type_name_en ? `${typeToCopy.type_name_en} - Copy` : '',
      type_key: `${typeToCopy.type_key}_copy_${Date.now()}`
    };
    
    delete copiedType.id;
    delete copiedType.created_date;
    delete copiedType.updated_date;
    delete copiedType.created_by;
    
    setSelectedType(copiedType);
    setIsCreatingNew(true);
    setIsDialogOpen(true);
    
    toast({ title: "تم نسخ البيانات ✓", description: "قم بتعديل البيانات ثم احفظ" });
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedType(null);
    setIsCreatingNew(false);
  };

  const handleToggleColumn = async (columnKey) => {
    const newVisibility = { ...columnVisibility, [columnKey]: !columnVisibility[columnKey] };
    setColumnVisibility(newVisibility);
    try {
      if (currentUser) {
        await base44.auth.updateMe({ 
          request_types_columns_visibility: newVisibility 
        });
      }
    } catch (error) {
      console.error('Error saving column preferences:', error);
    }
  };



  const getCompanyName = (companyId) => {
    return companies.find(c => c.id === companyId)?.company_name || '-';
  };

  const getCompanyCode = (companyId) => {
    return companies.find(c => c.id === companyId)?.company_code || 'XXX';
  };

  const getFullPrefix = (type) => {
    const companyCode = getCompanyCode(type.company_id);
    const prefix = type.request_number_prefix || 'REQ';
    return `${companyCode}-${prefix}`;
  };

  const getSMSProviderName = (providerId) => {
    const provider = smsProviders.find(p => p.id === providerId);
    return provider ? `${provider.connection_name} - ${provider.sender_name}` : '-';
  };

  const getDepartmentName = (departmentId) => {
    return departments.find(d => d.id === departmentId)?.department_name_ar || '-';
  };

  const getBankName = (bankId) => {
    if (!bankId) return '-';
    if (bankId === 'jihatu_alsarf' || bankId === 'cash_disbursement') return 'جهة الصرف';
    const bank = banks.find(b => b.id === bankId);
    return bank ? bank.bank_name_ar : '-';
  };

  const handleSort = (columnKey) => {
    let direction = 'asc';
    if (sortConfig.key === columnKey && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key: columnKey, direction });
  };

  const getSortIcon = (columnKey) => {
    if (sortConfig.key !== columnKey) {
      return <ArrowUpDown className="w-3 h-3 opacity-50" />;
    }
    return sortConfig.direction === 'asc' ? 
      <ArrowUp className="w-3 h-3" /> : 
      <ArrowDown className="w-3 h-3" />;
  };

  const filteredTypes = requestTypes.filter(type => {
    const matchesSearch = !searchTerm ||
      type.type_name_ar?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      type.type_name_en?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCompany = companyFilter === 'all' || type.company_id === companyFilter;

    // Column filters
    const matchesColumnDisplayOrder = !columnFilters.displayOrder || 
      (type.display_order ?? 0).toString().includes(columnFilters.displayOrder);
    
    const matchesColumnCompany = !columnFilters.company || 
      getCompanyName(type.company_id).toLowerCase().includes(columnFilters.company.toLowerCase());
    
    const matchesColumnDepartment = !columnFilters.department || 
      getDepartmentName(type.department_id).toLowerCase().includes(columnFilters.department.toLowerCase());
    
    const matchesColumnName = !columnFilters.name || 
      type.type_name_ar?.toLowerCase().includes(columnFilters.name.toLowerCase()) ||
      type.type_name_en?.toLowerCase().includes(columnFilters.name.toLowerCase());
    
    const matchesColumnSubtitle = !columnFilters.subtitle || 
      (type.subtitle_ar?.toLowerCase() || '').includes(columnFilters.subtitle.toLowerCase()) ||
      (type.subtitle_en?.toLowerCase() || '').includes(columnFilters.subtitle.toLowerCase());
    
    const matchesColumnFromBank = !columnFilters.fromBank || 
      getBankName(type.from_bank_id).toLowerCase().includes(columnFilters.fromBank.toLowerCase());
    
    const matchesColumnToBank = !columnFilters.toBank || 
      getBankName(type.to_bank_id).toLowerCase().includes(columnFilters.toBank.toLowerCase());
    
    const matchesColumnPrefix = !columnFilters.prefix || 
      getFullPrefix(type).includes(columnFilters.prefix.toUpperCase());
    
    const matchesColumnDigits = !columnFilters.digits || 
      (type.request_number_digits || '').toString().includes(columnFilters.digits);
    
    const matchesColumnDescription = !columnFilters.description || 
      (type.description?.toLowerCase() || '').includes(columnFilters.description.toLowerCase()) ||
      (type.description_en?.toLowerCase() || '').includes(columnFilters.description.toLowerCase());
    
    const matchesColumnSmsProvider = !columnFilters.smsProvider || 
      getSMSProviderName(type.sms_provider_id).toLowerCase().includes(columnFilters.smsProvider.toLowerCase());
    
    const matchesColumnSmsNotification = !columnFilters.smsNotification || 
      (type.sms_notification_settings?.on_automated_request_generated?.enabled === true ? 'مفعل' : 'معطل').includes(columnFilters.smsNotification);
    
    const matchesColumnStatus = !columnFilters.status || 
      (type.is_active === false ? 'معطل' : 'نشط').includes(columnFilters.status);

    return matchesSearch && matchesCompany && matchesColumnDisplayOrder && matchesColumnCompany && matchesColumnDepartment && 
           matchesColumnName && matchesColumnSubtitle && matchesColumnFromBank && matchesColumnToBank &&
           matchesColumnPrefix && matchesColumnDigits && matchesColumnDescription && matchesColumnSmsProvider && 
           matchesColumnSmsNotification && matchesColumnStatus;
  });

  // Sort filtered types
  const sortedTypes = [...filteredTypes].sort((a, b) => {
    if (!sortConfig.key) return 0;

    let aValue, bValue;

    switch (sortConfig.key) {
      case 'displayOrder':
        aValue = a.display_order ?? 0;
        bValue = b.display_order ?? 0;
        break;
      case 'company':
        aValue = getCompanyName(a.company_id);
        bValue = getCompanyName(b.company_id);
        break;
      case 'department':
        aValue = getDepartmentName(a.department_id);
        bValue = getDepartmentName(b.department_id);
        break;
      case 'name':
        aValue = nameLanguage === 'ar' ? a.type_name_ar : (a.type_name_en || '');
        bValue = nameLanguage === 'ar' ? b.type_name_ar : (b.type_name_en || '');
        break;
      case 'subtitle':
        aValue = subtitleLanguage === 'ar' ? (a.subtitle_ar || '') : (a.subtitle_en || '');
        bValue = subtitleLanguage === 'ar' ? (b.subtitle_ar || '') : (b.subtitle_en || '');
        break;
      case 'fromBank':
        aValue = getBankName(a.from_bank_id);
        bValue = getBankName(b.from_bank_id);
        break;
      case 'toBank':
        aValue = getBankName(a.to_bank_id);
        bValue = getBankName(b.to_bank_id);
        break;
      case 'prefix':
        aValue = getFullPrefix(a);
        bValue = getFullPrefix(b);
        break;
      case 'digits':
        aValue = a.request_number_digits || 0;
        bValue = b.request_number_digits || 0;
        break;
      case 'description':
        aValue = descriptionLanguage === 'ar' ? (a.description || '') : (a.description_en || '');
        bValue = descriptionLanguage === 'ar' ? (b.description || '') : (b.description_en || '');
        break;
      case 'smsProvider':
        aValue = getSMSProviderName(a.sms_provider_id);
        bValue = getSMSProviderName(b.sms_provider_id);
        break;
      case 'smsNotification':
        aValue = a.sms_notification_settings?.on_automated_request_generated?.enabled === true ? 1 : 0;
        bValue = b.sms_notification_settings?.on_automated_request_generated?.enabled === true ? 1 : 0;
        break;
      case 'status':
        aValue = a.is_active === false ? 0 : 1;
        bValue = b.is_active === false ? 0 : 1;
        break;
      default:
        return 0;
    }

    if (typeof aValue === 'string' && typeof bValue === 'string') {
      const comparison = aValue.localeCompare(bValue, 'ar');
      return sortConfig.direction === 'asc' ? comparison : -comparison;
    }

    if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
    if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
    return 0;
  });

  const activeCompanies = companies.filter(c => c.is_active !== false);

  // Count types per company
  const companyCounts = {
    all: requestTypes.length,
    ...activeCompanies.reduce((acc, company) => {
      acc[company.id] = requestTypes.filter(t => t.company_id === company.id).length;
      return acc;
    }, {})
  };

  if (!hasViewPermission && currentUser?.role !== 'admin') {
    return (
      <div className="text-center py-16" dir={dir}>
        <FileText className="w-16 h-16 mx-auto text-gray-300 mb-4" />
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          {t('request_types.unauthorized_title')}
        </h3>
        <p className="text-gray-600">
          {t('request_types.unauthorized_hint')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir={dir}>
      {/* Bulk Update Component */}
      <BulkUpdateDigits />

      {/* Company Filter Tabs - Slim Design */}
      <Card className="shadow-md border-none">
        <CardContent className="p-3">
          <Tabs value={companyFilter} onValueChange={setCompanyFilter} dir={dir}>
            <TabsList className="w-full h-auto gap-2 bg-transparent flex flex-wrap justify-start">
              <TabsTrigger 
                value="all" 
                className="data-[state=active]:bg-blue-600 data-[state=active]:text-white flex items-center gap-1.5 px-3 py-1.5 h-8 text-sm"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>{t('request_types.all_companies')}</span>
                <Badge variant="secondary" className="mr-1 bg-white/20 text-current border-0 h-5 px-1.5 text-xs">
                  {companyCounts.all}
                </Badge>
              </TabsTrigger>
              {activeCompanies.map((company) => (
                <TabsTrigger 
                  key={company.id}
                  value={company.id} 
                  className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white flex items-center gap-1.5 px-3 py-1.5 h-8 text-sm"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{company.company_name}</span>
                  <Badge variant="secondary" className="mr-1 bg-white/20 text-current border-0 h-5 px-1.5 text-xs">
                    {companyCounts[company.id] || 0}
                  </Badge>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="shadow-lg border-none overflow-hidden rounded-2xl">
        <CardContent className="p-0">
          {typesLoading ? (
            <div className="p-8 space-y-4">
              {Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-16" />)}
            </div>
          ) : filteredTypes.length === 0 ? (
            <div className="text-center py-16">
              <FileText className="w-16 h-16 mx-auto text-gray-300 mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                {searchTerm || companyFilter !== 'all' ? t('common.no_results') : t('request_types.empty_title')}
              </h3>
              <p className="text-gray-600 mb-6">
                {searchTerm || companyFilter !== 'all'
                  ? t('common.try_different_search')
                  : t('request_types.empty_hint')}
              </p>
              {!searchTerm && companyFilter === 'all' && (hasCreatePermission || currentUser?.role === 'admin') && (
                <Button onClick={handleAddNew} className="bg-gradient-to-r from-green-600 to-green-700">
                  <Plus className="w-5 h-5 ml-2" />
                  {t('request_types.add_new')}
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="table-header-bg border-b-2" style={{ backgroundColor: 'var(--table-header-color)', borderColor: 'var(--table-header-color)' }}>
                    {columnVisibility.displayOrder && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('displayOrder')}>
                      <div className="flex items-center justify-center gap-2">
                        <span>{t('request_types.display_order')}</span>
                        {getSortIcon('displayOrder')}
                      </div>
                    </TableHead>}
                    {columnVisibility.company && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('company')}>
                      <div className="flex items-center justify-center gap-2">
                        <span>{t('request_types.company')}</span>
                        {getSortIcon('company')}
                      </div>
                    </TableHead>}
                    {columnVisibility.department && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('department')}>
                      <div className="flex items-center justify-center gap-2">
                        <span>{t('request_types.department')}</span>
                        {getSortIcon('department')}
                      </div>
                    </TableHead>}
                    {columnVisibility.name && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('name')}>
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex items-center gap-2">
                          <span>{t('request_types.name')}</span>
                          {getSortIcon('name')}
                        </div>
                        <Tabs value={nameLanguage} onValueChange={setNameLanguage} dir={dir} className="w-auto">
                          <TabsList className="h-7 p-0.5 bg-white/20">
                            <TabsTrigger value="ar" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: nameLanguage === 'ar' ? 'var(--table-header-color)' : 'white' }}>{t('common.arabic')}</TabsTrigger>
                            <TabsTrigger value="en" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: nameLanguage === 'en' ? 'var(--table-header-color)' : 'white' }}>{t('common.english')}</TabsTrigger>
                          </TabsList>
                        </Tabs>
                      </div>
                    </TableHead>}
                    {columnVisibility.subtitle && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('subtitle')}>
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex items-center gap-2">
                          <span>{t('request_types.subtitle')}</span>
                          {getSortIcon('subtitle')}
                        </div>
                        <Tabs value={subtitleLanguage} onValueChange={setSubtitleLanguage} dir={dir} className="w-auto">
                          <TabsList className="h-7 p-0.5 bg-white/20">
                            <TabsTrigger value="ar" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: subtitleLanguage === 'ar' ? 'var(--table-header-color)' : 'white' }}>{t('common.arabic')}</TabsTrigger>
                            <TabsTrigger value="en" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: subtitleLanguage === 'en' ? 'var(--table-header-color)' : 'white' }}>{t('common.english')}</TabsTrigger>
                          </TabsList>
                        </Tabs>
                      </div>
                    </TableHead>}
                    {columnVisibility.fromBank && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('fromBank')}>
                      <div className="flex items-center justify-center gap-2">
                        <span>{t('request_types.from_bank')}</span>
                        {getSortIcon('fromBank')}
                      </div>
                    </TableHead>}
                    {columnVisibility.toBank && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('toBank')}>
                      <div className="flex items-center justify-center gap-2">
                        <span>{t('request_types.to_bank')}</span>
                        {getSortIcon('toBank')}
                      </div>
                    </TableHead>}
                    {columnVisibility.prefix && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('prefix')}>
                      <div className="flex items-center justify-center gap-2">
                        <span>{t('request_types.prefix')}</span>
                        {getSortIcon('prefix')}
                      </div>
                    </TableHead>}
                    {columnVisibility.digits && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('digits')}>
                      <div className="flex items-center justify-center gap-2">
                        <span>{t('request_types.digits')}</span>
                        {getSortIcon('digits')}
                      </div>
                    </TableHead>}
                    {columnVisibility.description && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('description')}>
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex items-center gap-2">
                          <span>{t('request_types.description')}</span>
                          {getSortIcon('description')}
                        </div>
                        <Tabs value={descriptionLanguage} onValueChange={setDescriptionLanguage} dir={dir} className="w-auto">
                          <TabsList className="h-7 p-0.5 bg-white/20">
                            <TabsTrigger value="ar" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: descriptionLanguage === 'ar' ? 'var(--table-header-color)' : 'white' }}>{t('common.arabic')}</TabsTrigger>
                            <TabsTrigger value="en" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: descriptionLanguage === 'en' ? 'var(--table-header-color)' : 'white' }}>{t('common.english')}</TabsTrigger>
                          </TabsList>
                        </Tabs>
                      </div>
                    </TableHead>}
                    {columnVisibility.smsProvider && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('smsProvider')}>
                      <div className="flex items-center justify-center gap-2">
                        <span>{t('request_types.sms_provider')}</span>
                        {getSortIcon('smsProvider')}
                      </div>
                    </TableHead>}
                    {columnVisibility.smsNotification && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('smsNotification')}>
                      <div className="flex items-center justify-center gap-2">
                        <span>{t('request_types.sms_notification')}</span>
                        {getSortIcon('smsNotification')}
                      </div>
                    </TableHead>}
                    {columnVisibility.status && <TableHead className="text-center font-bold border-l text-white cursor-pointer hover:bg-white/10 transition-colors" style={{ borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => handleSort('status')}>
                      <div className="flex items-center justify-center gap-2">
                        <span>{t('common.status')}</span>
                        {getSortIcon('status')}
                      </div>
                    </TableHead>}
                    <TableHead className="text-center font-bold sticky left-0 text-white" style={{ backgroundColor: 'var(--table-header-color)' }}>{t('common.actions')}</TableHead>
                  </TableRow>
                  <TableRow style={{ backgroundColor: 'color-mix(in srgb, var(--table-header-color) 15%, white)', borderColor: 'color-mix(in srgb, var(--table-header-color) 30%, white)' }} className="border-b-2">
                    {columnVisibility.displayOrder && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.displayOrder}
                        onChange={(e) => setColumnFilters({...columnFilters, displayOrder: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.company && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.company}
                        onChange={(e) => setColumnFilters({...columnFilters, company: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.department && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.department}
                        onChange={(e) => setColumnFilters({...columnFilters, department: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.name && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.name}
                        onChange={(e) => setColumnFilters({...columnFilters, name: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.subtitle && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.subtitle}
                        onChange={(e) => setColumnFilters({...columnFilters, subtitle: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.fromBank && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.fromBank}
                        onChange={(e) => setColumnFilters({...columnFilters, fromBank: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.toBank && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.toBank}
                        onChange={(e) => setColumnFilters({...columnFilters, toBank: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.prefix && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.prefix}
                        onChange={(e) => setColumnFilters({...columnFilters, prefix: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.digits && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.digits}
                        onChange={(e) => setColumnFilters({...columnFilters, digits: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.description && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.description}
                        onChange={(e) => setColumnFilters({...columnFilters, description: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.smsProvider && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.smsProvider}
                        onChange={(e) => setColumnFilters({...columnFilters, smsProvider: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.smsNotification && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.smsNotification}
                        onChange={(e) => setColumnFilters({...columnFilters, smsNotification: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    {columnVisibility.status && <TableHead className="text-center border-l border-gray-300 p-2">
                      <Input
                        placeholder={t("common.search_placeholder")}
                        value={columnFilters.status}
                        onChange={(e) => setColumnFilters({...columnFilters, status: e.target.value})}
                        className="h-8 text-sm text-center"
                      />
                    </TableHead>}
                    <TableHead className="sticky left-0 bg-blue-50 border-l border-gray-300"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedTypes.map((type, index) => (
                    <TableRow key={type.id} className={`hover:bg-teal-50 transition-colors border-b border-gray-200 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                      {columnVisibility.displayOrder && <TableCell className="text-center border-l border-gray-300 py-4">
                        <span className="font-semibold text-gray-700">{type.display_order ?? 0}</span>
                      </TableCell>}
                      {columnVisibility.company && <TableCell className="text-center border-l border-gray-300 py-4">
                        <div className="flex items-center justify-center gap-2">
                          {companies.find(c => c.id === type.company_id)?.logo_url ? (
                            <img 
                              src={companies.find(c => c.id === type.company_id).logo_url}
                              alt={getCompanyName(type.company_id)}
                              className="w-8 h-8 object-contain rounded border"
                            />
                          ) : (
                            <Building2 className="w-4 h-4 text-teal-600" />
                          )}
                          <span className="font-medium text-gray-800">{getCompanyName(type.company_id)}</span>
                        </div>
                      </TableCell>}
                      {columnVisibility.department && <TableCell className="text-center border-l border-gray-300 py-4">
                        <span className="text-gray-700">{getDepartmentName(type.department_id)}</span>
                      </TableCell>}
                      {columnVisibility.name && <TableCell className="text-center font-semibold border-l border-gray-300 py-4 text-gray-900">
                        {nameLanguage === "ar" ? type.type_name_ar : (type.type_name_en || '-')}
                      </TableCell>}
                      {columnVisibility.subtitle && <TableCell className="text-center text-gray-600 border-l border-gray-300 py-4">
                        {subtitleLanguage === "ar" ? (type.subtitle_ar || '-') : (type.subtitle_en || '-')}
                      </TableCell>}
                      {columnVisibility.fromBank && <TableCell className="text-center text-gray-600 border-l border-gray-300 py-4">{getBankName(type.from_bank_id)}</TableCell>}
                      {columnVisibility.toBank && <TableCell className="text-center text-gray-600 border-l border-gray-300 py-4">{getBankName(type.to_bank_id)}</TableCell>}
                      {columnVisibility.prefix && <TableCell className="text-center font-mono border-l border-gray-300 py-4 font-semibold text-teal-700">{getFullPrefix(type)}</TableCell>}
                      {columnVisibility.digits && <TableCell className="text-center border-l border-gray-300 py-4">{type.request_number_digits || '-'}</TableCell>}
                      {columnVisibility.description && <TableCell className="text-center text-gray-600 border-l border-gray-300 py-4 text-sm">
                        {descriptionLanguage === "ar" ? (type.description || '-') : (type.description_en || '-')}
                      </TableCell>}
                      {columnVisibility.smsProvider && <TableCell className="text-center border-l border-gray-300 py-4">
                        <div className="flex items-center justify-center gap-2 text-sm">
                          <MessageSquare className="w-4 h-4 text-teal-600" />
                          <span className="text-gray-700">{getSMSProviderName(type.sms_provider_id)}</span>
                        </div>
                      </TableCell>}
                      {columnVisibility.smsNotification && <TableCell className="text-center border-l border-gray-300 py-4">
                        <Badge className={type.sms_notification_settings?.on_automated_request_generated?.enabled === true ? 'bg-green-100 text-green-800 font-medium' : 'bg-gray-100 text-gray-800 font-medium'}>
                          {type.sms_notification_settings?.on_automated_request_generated?.enabled === true ? 'مفعل' : 'معطل'}
                        </Badge>
                      </TableCell>}
                      {columnVisibility.status && <TableCell className="text-center border-l border-gray-300 py-4">
                        <Badge className={type.is_active === false ? 'bg-red-100 text-red-800 font-medium' : 'bg-green-100 text-green-800 font-medium'}>
                          {type.is_active === false ? t('common.inactive') : t('common.active')}
                        </Badge>
                      </TableCell>}
                      <TableCell className={`sticky left-0 border-l border-gray-300 py-4 shadow-sm ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        <TooltipProvider>
                          <div className="flex items-center justify-center h-full">
                            {(hasEditPermission || currentUser?.role === 'admin') && (
                              <>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => handleEdit(type.id)}
                                      className="hover:bg-teal-50 text-teal-700 rounded-none h-10"
                                    >
                                      <Edit className="w-4 h-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>تعديل</p>
                                  </TooltipContent>
                                </Tooltip>
                                <div className="w-px h-10 bg-gray-300" />
                              </>
                            )}
                            {(hasCreatePermission || currentUser?.role === 'admin') && (
                              <>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => handleCopy(type.id)}
                                      className="hover:bg-blue-50 text-blue-700 rounded-none h-10"
                                    >
                                      <Copy className="w-4 h-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>نسخ</p>
                                  </TooltipContent>
                                </Tooltip>
                                <div className="w-px h-10 bg-gray-300" />
                              </>
                            )}
                            {(hasDeletePermission || currentUser?.role === 'admin') && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDelete(type.id)}
                                    className="hover:bg-red-50 text-red-600 rounded-none h-10"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>حذف</p>
                                </TooltipContent>
                              </Tooltip>
                            )}
                            {!hasEditPermission && !hasDeletePermission && !hasCreatePermission && currentUser?.role !== 'admin' && (
                              <span className="text-sm text-gray-400">لا توجد صلاحيات</span>
                            )}
                          </div>
                        </TooltipProvider>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Column Visibility Dialog */}
      <Dialog open={isColumnVisibilityOpen} onOpenChange={setIsColumnVisibilityOpen}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader>
            <DialogTitle>إظهار/إخفاء الأعمدة</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.displayOrder}
                onChange={() => handleToggleColumn('displayOrder')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">ترتيب العرض</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.company}
                onChange={() => handleToggleColumn('company')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">الشركة</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.department}
                onChange={() => handleToggleColumn('department')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">القسم</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.name}
                onChange={() => handleToggleColumn('name')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">الاسم</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.subtitle}
                onChange={() => handleToggleColumn('subtitle')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">العنوان الفرعي</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.fromBank}
                onChange={() => handleToggleColumn('fromBank')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">من بنك</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.toBank}
                onChange={() => handleToggleColumn('toBank')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">إلى بنك</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.prefix}
                onChange={() => handleToggleColumn('prefix')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">البادئة</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.digits}
                onChange={() => handleToggleColumn('digits')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">عدد الخانات</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.description}
                onChange={() => handleToggleColumn('description')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">الوصف</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.smsProvider}
                onChange={() => handleToggleColumn('smsProvider')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">مزود SMS</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.smsNotification}
                onChange={() => handleToggleColumn('smsNotification')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">إشعار الطلبات الآلية</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
              <input 
                type="checkbox"
                checked={columnVisibility.status}
                onChange={() => handleToggleColumn('status')}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700">الحالة</span>
            </label>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent dir="rtl" className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {isCreatingNew ? 'إضافة نوع موافقة جديد' : `تعديل: ${selectedType?.type_name_ar}`}
            </DialogTitle>
          </DialogHeader>
          {selectedType && (
            <RequestTypeDetails
              key={isDialogOpen ? selectedType.id || 'new' : 'closed'}
              type={selectedType}
              isNew={isCreatingNew}
              onClose={handleCloseDialog}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}