import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Edit, Trash2, Plus, Shield, Copy } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function PermissionGroupsTab() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [searchFilters, setSearchFilters] = useState({
    group_name: '',
    allowed_systems: '',
    allowed_companies: '',
    is_active: 'all',
  });

  const { data: groups = [], isLoading } = useQuery({
    queryKey: ['permission-groups'],
    queryFn: () => base44.entities.PermissionGroup.list(),
  });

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

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.PermissionGroup.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permission-groups'] });
      toast({
        title: "✅ تم الحذف",
        description: "تم حذف مجموعة الصلاحيات بنجاح",
      });
    },
    onError: (error) => {
      toast({
        title: "❌ خطأ",
        description: "فشل الحذف: " + error.message,
        variant: "destructive"
      });
    }
  });

  const handleAdd = () => {
    navigate(createPageUrl("EditPermissionGroup") + "?new=true");
  };

  const handleEdit = (group) => {
    navigate(createPageUrl("EditPermissionGroup") + `?id=${group.id}`);
  };

  const handleCopy = (group) => {
    navigate(createPageUrl("EditPermissionGroup") + `?copyFrom=${group.id}`);
  };

  const handleDelete = (group) => {
    if (confirm(`هل أنت متأكد من حذف مجموعة "${group.group_name}"؟`)) {
      deleteMutation.mutate(group.id);
    }
  };

  const getCompanyName = (id) => {
    const company = companies.find(c => c.id === id);
    return company?.company_name || id;
  };

  const getRequestTypeName = (id) => {
    const type = requestTypes.find(t => t.id === id);
    return type?.type_name_ar || id;
  };

  const getAccountingDocTypeName = (id) => {
    const type = accountingDocTypes.find(t => t.id === id);
    const company = companies.find(c => c.id === type?.company_id);
    const companyName = company?.company_name || '';
    return companyName ? `${type?.type_name || id} (${companyName})` : (type?.type_name || id);
  };

  const filteredGroups = groups.filter(group => {
    if (searchFilters.group_name && !group.group_name?.toLowerCase().includes(searchFilters.group_name.toLowerCase())) return false;
    if (searchFilters.allowed_systems) {
      const systems = (group.allowed_systems || ['approvals']).join(' ');
      if (!systems.toLowerCase().includes(searchFilters.allowed_systems.toLowerCase())) return false;
    }
    if (searchFilters.allowed_companies) {
      const companyNames = (group.allowed_company_ids || []).map(id => getCompanyName(id)).join(' ');
      if (!companyNames.toLowerCase().includes(searchFilters.allowed_companies.toLowerCase())) return false;
    }
    if (searchFilters.is_active !== 'all') {
      const isActive = group.is_active !== false;
      if (searchFilters.is_active === 'active' && !isActive) return false;
      if (searchFilters.is_active === 'inactive' && isActive) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6" dir="rtl">
      <Card className="shadow-lg border-none">
        <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                مجموعات الصلاحيات
              </CardTitle>
              <CardDescription>
                إدارة مجموعات الصلاحيات وتحديد الشركات وأنواع الطلبات المسموح بها
              </CardDescription>
            </div>
            <Button
              onClick={handleAdd}
              className="bg-gradient-to-r from-blue-600 to-blue-700"
            >
              <Plus className="w-4 h-4 ml-2" />
              إضافة مجموعة
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="text-center font-semibold border-l">اسم المجموعة</TableHead>
                  <TableHead className="text-center font-semibold border-l">الأنظمة المسموح بها</TableHead>
                  <TableHead className="text-center font-semibold border-l">الشركات المسموح بها</TableHead>
                  <TableHead className="text-center font-semibold border-l">الحالة</TableHead>
                  <TableHead className="text-center font-semibold">إجراءات</TableHead>
                </TableRow>
                <TableRow className="bg-white">
                  <TableHead className="text-center border-l p-2">
                    <Input
                      placeholder="بحث..."
                      value={searchFilters.group_name}
                      onChange={(e) => setSearchFilters({...searchFilters, group_name: e.target.value})}
                      className="h-8 text-sm text-center"
                    />
                  </TableHead>
                  <TableHead className="text-center border-l p-2">
                    <Input
                      placeholder="بحث..."
                      value={searchFilters.allowed_systems}
                      onChange={(e) => setSearchFilters({...searchFilters, allowed_systems: e.target.value})}
                      className="h-8 text-sm text-center"
                    />
                  </TableHead>
                  <TableHead className="text-center border-l p-2">
                    <Input
                      placeholder="بحث..."
                      value={searchFilters.allowed_companies}
                      onChange={(e) => setSearchFilters({...searchFilters, allowed_companies: e.target.value})}
                      className="h-8 text-sm text-center"
                    />
                  </TableHead>
                  <TableHead className="text-center border-l p-2">
                    <Select
                      value={searchFilters.is_active}
                      onValueChange={(v) => setSearchFilters({...searchFilters, is_active: v})}
                      dir="rtl"
                    >
                      <SelectTrigger className="h-8 text-sm text-center">
                        <SelectValue placeholder="الكل" />
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="all">الكل</SelectItem>
                        <SelectItem value="active">نشط</SelectItem>
                        <SelectItem value="inactive">معطل</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableHead>
                  <TableHead className="text-center p-2"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      جاري التحميل...
                    </TableCell>
                  </TableRow>
                ) : filteredGroups.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                      لا توجد مجموعات صلاحيات. قم بإضافة مجموعة جديدة للبدء.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredGroups.map((group) => (
                    <TableRow key={group.id}>
                      <TableCell className="text-center border-l">
                        <span className="font-semibold text-gray-900">{group.group_name}</span>
                      </TableCell>
                      <TableCell className="text-center border-l">
                        <div className="flex flex-wrap gap-1 justify-center">
                          {(group.allowed_systems || []).includes('dashboard') && (
                            <Badge className="bg-purple-100 text-purple-800 text-xs">نظرة عامة</Badge>
                          )}
                          {(group.allowed_systems || ['approvals']).includes('approvals') && (
                            <Badge className="bg-blue-100 text-blue-800 text-xs">الموافقات</Badge>
                          )}
                          {(group.allowed_systems || []).includes('tasks') && (
                            <Badge className="bg-green-100 text-green-800 text-xs">المهام</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center border-l">
                        {(group.allowed_company_ids || []).length === 0 ? (
                          <span className="text-gray-400 text-sm">الكل</span>
                        ) : (
                          <div className="flex flex-wrap gap-1 justify-center">
                            {(group.allowed_company_ids || []).slice(0, 2).map(id => (
                              <Badge key={id} variant="outline" className="text-xs">
                                {getCompanyName(id)}
                              </Badge>
                            ))}
                            {(group.allowed_company_ids || []).length > 2 && (
                              <Badge variant="outline" className="text-xs">
                                +{(group.allowed_company_ids || []).length - 2}
                              </Badge>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-center border-l">
                        <Badge className={group.is_active !== false ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                          {group.is_active !== false ? 'نشط' : 'معطل'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(group)}
                            className="hover:bg-blue-50"
                            title="تعديل"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopy(group)}
                            className="hover:bg-green-50 text-green-600"
                            title="نسخ"
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(group)}
                            className="hover:bg-red-50 text-red-600"
                            title="حذف"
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
        </CardContent>
      </Card>

    </div>
  );
}