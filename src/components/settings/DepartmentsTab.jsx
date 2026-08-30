import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Pencil, Trash2, Plus, Search, Upload, Download, ArrowUpDown } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function DepartmentsTab() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { language, dir, t } = useLanguage();
  
  const [searchTerm, setSearchTerm] = useState("");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [departmentToDelete, setDepartmentToDelete] = useState(null);
  const [sortColumn, setSortColumn] = useState("created_date");
  const [sortDirection, setSortDirection] = useState("asc");
  const [deptNameLanguage, setDeptNameLanguage] = useState(language);

  React.useEffect(() => {
    setDeptNameLanguage(language);
  }, [language]);

  const { data: departments = [], isLoading } = useQuery({
    queryKey: ['departments'],
    queryFn: () => base44.entities.Department.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Department.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast({ title: "تم الحذف ✓", description: "تم حذف القسم بنجاح" });
      setDeleteDialogOpen(false);
    },
    onError: (error) => {
      toast({ 
        title: "خطأ", 
        description: error.message || "فشل حذف القسم", 
        variant: "destructive" 
      });
    }
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }) => base44.entities.Department.update(id, { is_active: isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast({ title: "✓ تم التحديث", description: "تم تحديث حالة القسم بنجاح" });
    },
    onError: (error) => {
      toast({ 
        title: "خطأ", 
        description: error.message || "فشل تحديث الحالة", 
        variant: "destructive" 
      });
    }
  });

  const getCompanyName = (companyId) => {
    const company = companies.find(c => c.id === companyId);
    return company?.company_name || "-";
  };

  const getParentDepartmentName = (parentId) => {
    if (!parentId) return "-";
    const parent = departments.find(d => d.id === parentId);
    return parent?.department_name_ar || "-";
  };

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  };

  const filteredDepartments = departments
    .filter(dept => {
      const matchesSearch = 
        dept.department_name_ar?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        dept.department_name_en?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        dept.department_code?.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesCompany = companyFilter === "all" || dept.company_id === companyFilter;
      
      return matchesSearch && matchesCompany;
    })
    .sort((a, b) => {
      let aValue, bValue;
      
      switch(sortColumn) {
        case "company":
          aValue = getCompanyName(a.company_id);
          bValue = getCompanyName(b.company_id);
          break;
        case "department_name_ar":
          aValue = a.department_name_ar || "";
          bValue = b.department_name_ar || "";
          break;
        case "department_name_en":
          aValue = a.department_name_en || "";
          bValue = b.department_name_en || "";
          break;
        case "department_code":
          aValue = a.department_code || "";
          bValue = b.department_code || "";
          break;
        case "parent":
          aValue = getParentDepartmentName(a.parent_department_id);
          bValue = getParentDepartmentName(b.parent_department_id);
          break;
        case "is_active":
          aValue = a.is_active ? 1 : 0;
          bValue = b.is_active ? 1 : 0;
          break;
        case "created_date":
        default:
          aValue = new Date(a.created_date);
          bValue = new Date(b.created_date);
          break;
      }
      
      if (sortDirection === "asc") {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });

  const handleExport = () => {
    const headers = ['م', 'الشركة', 'اسم القسم', 'الاسم بالإنجليزية', 'رمز القسم', 'القسم الأب', 'الوصف', 'الحالة'];
    
    const rows = filteredDepartments.map((dept, index) => [
      (index + 1).toString(),
      getCompanyName(dept.company_id),
      dept.department_name_ar || '',
      dept.department_name_en || '',
      dept.department_code || '',
      getParentDepartmentName(dept.parent_department_id),
      dept.description || '',
      dept.is_active ? 'نشط' : 'غير نشط'
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(','))
    ].join('\r\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `الأقسام_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();

    toast({
      title: "تم التصدير",
      description: `تم تصدير ${filteredDepartments.length} قسم بنجاح`,
    });
  };

  const handleDelete = (department) => {
    setDepartmentToDelete(department);
    setDeleteDialogOpen(true);
  };

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <Input
              placeholder="بحث عن قسم..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pr-10"
            />
          </div>
          <Select value={companyFilter} onValueChange={setCompanyFilter}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="جميع الشركات" />
            </SelectTrigger>
            <SelectContent className="text-right">
              <SelectItem value="all" className="text-right">جميع الشركات</SelectItem>
              {companies.map(company => (
                <SelectItem key={company.id} value={company.id} className="text-right">
                  {company.company_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={handleExport}
            variant="outline"
          >
            <Download className="w-5 h-5 ml-2" />
            تصدير
          </Button>
          <Button
            onClick={() => navigate(createPageUrl("ImportDepartments"))}
            variant="outline"
          >
            <Upload className="w-5 h-5 ml-2" />
            استيراد
          </Button>
          <Button
            onClick={() => navigate(createPageUrl("NewDepartment"))}
            className="btn-primary text-white"
          >
            <Plus className="w-5 h-5 ml-2" />
            إضافة قسم
          </Button>
        </div>
      </div>

      <div className="border rounded-lg overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow style={{ backgroundColor: 'var(--table-header-color)', color: 'var(--table-header-text-color)' }}>
              <TableHead 
                className="text-center border-l w-16 cursor-pointer font-bold transition-colors"
                onClick={() => handleSort("created_date")}
                style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
              >
                <div className="flex items-center justify-center gap-1">
                  م
                  <ArrowUpDown className="w-4 h-4" />
                </div>
              </TableHead>
              <TableHead 
                className="text-center border-l cursor-pointer font-bold transition-colors"
                onClick={() => handleSort("company")}
                style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
              >
                <div className="flex items-center justify-center gap-1">
                  الشركة
                  <ArrowUpDown className="w-4 h-4" />
                </div>
              </TableHead>
              <TableHead 
                className="text-center border-l font-bold"
                style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
              >
                <div className="flex flex-col items-center gap-2">
                  <span>اسم القسم</span>
                  <Tabs value={deptNameLanguage} onValueChange={setDeptNameLanguage} dir={dir} className="w-auto">
                    <TabsList className="h-7 p-0.5 bg-white/20">
                      <TabsTrigger value="ar" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: deptNameLanguage === 'ar' ? 'var(--table-header-color)' : 'white' }}>{t('common.arabic')}</TabsTrigger>
                      <TabsTrigger value="en" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: deptNameLanguage === 'en' ? 'var(--table-header-color)' : 'white' }}>{t('common.english')}</TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
              </TableHead>
              <TableHead 
                className="text-center border-l cursor-pointer font-bold transition-colors"
                onClick={() => handleSort("department_code")}
                style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
              >
                <div className="flex items-center justify-center gap-1">
                  رمز القسم
                  <ArrowUpDown className="w-4 h-4" />
                </div>
              </TableHead>
              <TableHead 
                className="text-center border-l cursor-pointer font-bold transition-colors"
                onClick={() => handleSort("parent")}
                style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
              >
                <div className="flex items-center justify-center gap-1">
                  القسم الأب
                  <ArrowUpDown className="w-4 h-4" />
                </div>
              </TableHead>
              <TableHead className="text-center border-l font-bold" style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}>الوصف</TableHead>
              <TableHead 
                className="text-center border-l cursor-pointer font-bold transition-colors"
                onClick={() => handleSort("is_active")}
                style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
              >
                <div className="flex items-center justify-center gap-1">
                  الحالة
                  <ArrowUpDown className="w-4 h-4" />
                </div>
              </TableHead>
              <TableHead className="text-center sticky left-0 z-10 font-bold" style={{ backgroundColor: 'var(--table-header-color)', color: 'var(--table-header-text-color)' }}>الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                  جاري التحميل...
                </TableCell>
              </TableRow>
            ) : filteredDepartments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                  لا توجد أقسام
                </TableCell>
              </TableRow>
            ) : (
              filteredDepartments.map((dept, index) => (
                <TableRow key={dept.id} className="hover:bg-gray-50">
                  <TableCell className="text-center border-l font-medium text-gray-600">{index + 1}</TableCell>
                  <TableCell className="text-center border-l">{getCompanyName(dept.company_id)}</TableCell>
                  <TableCell className="text-center border-l font-medium">
                    {deptNameLanguage === "ar" ? dept.department_name_ar : (dept.department_name_en || "-")}
                  </TableCell>
                  <TableCell className="text-center border-l">{dept.department_code || "-"}</TableCell>
                  <TableCell className="text-center border-l">{getParentDepartmentName(dept.parent_department_id)}</TableCell>
                  <TableCell className="text-center border-l">
                    <div className="max-w-xs mx-auto truncate" title={dept.description}>
                      {dept.description || "-"}
                    </div>
                  </TableCell>
                  <TableCell className="text-center border-l">
                   <div className="flex items-center justify-center">
                     <Switch
                       checked={dept.is_active}
                       onCheckedChange={(checked) => toggleActiveMutation.mutate({ id: dept.id, isActive: checked })}
                     />
                   </div>
                  </TableCell>
                  <TableCell className="text-center sticky left-0 bg-white">
                   <div className="flex items-center justify-center gap-2">
                     <Button
                       variant="ghost"
                       size="icon"
                       onClick={() => navigate(createPageUrl("EditDepartment") + `?id=${dept.id}`)}
                       className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                     >
                       <Pencil className="w-4 h-4" />
                     </Button>
                     <Button
                       variant="ghost"
                       size="icon"
                       onClick={() => handleDelete(dept)}
                       className="text-red-600 hover:text-red-700 hover:bg-red-50"
                     >
                       <Trash2 className="w-4 h-4" />
                     </Button>
                   </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد الحذف</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف القسم "{departmentToDelete?.department_name_ar}"؟ لا يمكن التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteMutation.mutate(departmentToDelete?.id)}
              className="bg-red-600 hover:bg-red-700"
            >
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}