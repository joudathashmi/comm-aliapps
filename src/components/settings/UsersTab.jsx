import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
import { Edit, User, CheckCircle } from "lucide-react";

export default function UsersTab() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [activeStatusFilter, setActiveStatusFilter] = useState('active');
  const [searchFilters, setSearchFilters] = useState({
    employee_number: '',
    display_name: '',
    email: '',
    phone_number: '',
    companies: '',
    permission_groups: '',
    job_title: '',
    role: '',
  });

  const { data: authUser } = useQuery({
    queryKey: ['auth-user'],
    queryFn: () => base44.auth.me(),
  });

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
  });

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ['permission-groups'],
    queryFn: () => base44.entities.PermissionGroup.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-for-users'],
    queryFn: () => base44.entities.Company.list(),
  });

  const toggleUserStatusMutation = useMutation({
    mutationFn: ({ id, is_active }) => base44.entities.User.update(id, { is_active }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast({
        title: "✅ تم التحديث",
        description: "تم تحديث حالة المستخدم بنجاح",
      });
    },
    onError: (error) => {
      toast({
        title: "❌ خطأ",
        description: "فشل تحديث الحالة: " + error.message,
        variant: "destructive"
      });
    }
  });

  const approveUserMutation = useMutation({
    mutationFn: ({ id }) => base44.entities.User.update(id, { admin_approved: true, is_active: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast({
        title: "✅ تمت الموافقة",
        description: "تم الموافقة على المستخدم وتفعيل حسابه",
      });
    },
    onError: (error) => {
      toast({
        title: "❌ خطأ",
        description: "فشل الموافقة على المستخدم: " + error.message,
        variant: "destructive"
      });
    }
  });

  const handleEditUser = (user) => {
    navigate(createPageUrl("EditUser") + "?id=" + user.id);
  };

  const handleToggleStatus = (user) => {
    const newStatus = user.is_active === false ? true : false;
    toggleUserStatusMutation.mutate({
      id: user.id,
      is_active: newStatus
    });
  };

  const handleApproveUser = (user) => {
    approveUserMutation.mutate({
      id: user.id
    });
  };

  const getGroupNames = (groupIds) => {
    if (!groupIds || groupIds.length === 0) return '-';
    return groupIds
      .map(id => {
        const group = permissionGroups.find(g => g.id === id);
        return group?.group_name || id;
      })
      .join('، ');
  };

  const getCompanyNames = (companyIds) => {
    if (!companyIds || companyIds.length === 0) return '-';
    return companyIds
      .map(id => {
        const company = companies.find(c => c.id === id);
        return company?.company_name || id;
      })
      .join('، ');
  };

  const filteredUsers = users.filter(user => {
    // فلتر حالة النشاط
    if (activeStatusFilter === 'active' && user.is_active === false) return false;
    if (activeStatusFilter === 'inactive' && user.is_active !== false) return false;
    
    if (searchFilters.employee_number && !user.employee_number?.toLowerCase().includes(searchFilters.employee_number.toLowerCase())) return false;
    if (searchFilters.display_name && !(user.display_name || user.full_name || '').toLowerCase().includes(searchFilters.display_name.toLowerCase())) return false;
    if (searchFilters.email && !user.email?.toLowerCase().includes(searchFilters.email.toLowerCase())) return false;
    if (searchFilters.phone_number && !user.phone_number?.includes(searchFilters.phone_number)) return false;
    if (searchFilters.companies) {
      const companyNames = getCompanyNames(user.company_ids).toLowerCase();
      if (!companyNames.includes(searchFilters.companies.toLowerCase())) return false;
    }
    if (searchFilters.permission_groups) {
      const groupNames = getGroupNames(user.permission_group_ids).toLowerCase();
      if (!groupNames.includes(searchFilters.permission_groups.toLowerCase())) return false;
    }
    if (searchFilters.job_title && !user.job_title?.toLowerCase().includes(searchFilters.job_title.toLowerCase())) return false;
    if (searchFilters.role) {
      const roleText = user.role === 'admin' ? 'مسؤول' : 'مستخدم';
      if (!roleText.includes(searchFilters.role)) return false;
    }
    return true;
  });

  const sortedUsers = [...filteredUsers].sort((a, b) => {
    if (a.admin_approved !== true && b.admin_approved === true) return -1;
    if (a.admin_approved === true && b.admin_approved !== true) return 1;
    if (a.role === 'admin' && b.role !== 'admin') return -1;
    if (a.role !== 'admin' && b.role === 'admin') return 1;
    return (a.full_name || '').localeCompare(b.full_name || '');
  });

  const isAdmin = authUser?.role === 'admin';
  const pendingUsers = users.filter(u => u.admin_approved !== true);

  return (
    <div className="space-y-6" dir="rtl">
      {isAdmin && pendingUsers.length > 0 && (
        <Card className="border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="text-amber-900 flex items-center gap-2">
              <CheckCircle className="w-5 h-5" />
              طلبات انتظار الموافقة ({pendingUsers.length})
            </CardTitle>
            <CardDescription className="text-amber-700">
              يوجد مستخدمون جدد بحاجة إلى موافقتك للوصول إلى النظام
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <Card className="shadow-lg border-none">
        <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <User className="w-5 h-5" />
                المستخدمون
              </CardTitle>
              <CardDescription>
                {isAdmin ? 'يمكنك تعديل بيانات المستخدمين وتفعيلهم أو تعطيلهم (للمسؤولين فقط)' : 'عرض قائمة المستخدمين'}
              </CardDescription>
            </div>
            <div className="flex gap-1 border rounded-lg p-1 bg-gray-100">
              <Button
                variant={activeStatusFilter === 'all' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveStatusFilter('all')}
                className={activeStatusFilter === 'all' ? 'bg-teal-600 hover:bg-teal-700 text-white' : ''}
              >
                الكل
              </Button>
              <Button
                variant={activeStatusFilter === 'active' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveStatusFilter('active')}
                className={activeStatusFilter === 'active' ? 'bg-green-600 hover:bg-green-700 text-white' : ''}
              >
                نشط
              </Button>
              <Button
                variant={activeStatusFilter === 'inactive' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveStatusFilter('inactive')}
                className={activeStatusFilter === 'inactive' ? 'bg-red-600 hover:bg-red-700 text-white' : ''}
              >
                غير نشط
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="text-center font-semibold border-l">الرقم الوظيفي</TableHead>
                <TableHead className="text-center font-semibold border-l">الصورة</TableHead>
                <TableHead className="text-center font-semibold border-l">اسم العرض</TableHead>
                  <TableHead className="text-center font-semibold border-l">البريد الإلكتروني</TableHead>
                  <TableHead className="text-center font-semibold border-l">رقم الجوال</TableHead>
                  <TableHead className="text-center font-semibold border-l">الشركات</TableHead>
                  <TableHead className="text-center font-semibold border-l">مجموعات الصلاحيات</TableHead>
                  <TableHead className="text-center font-semibold border-l">المسمى الوظيفي</TableHead>
                  <TableHead className="text-center font-semibold border-l">الدور</TableHead>
                  <TableHead className="text-center font-semibold border-l">الحالة</TableHead>
                  <TableHead className="text-center font-semibold border-l">الموافقة</TableHead>
                  {isAdmin && <TableHead className="text-center font-semibold">إجراءات</TableHead>}
                </TableRow>
                <TableRow className="bg-white">
                  <TableHead className="text-center border-l p-2">
                    <Input
                      placeholder="بحث..."
                      value={searchFilters.employee_number}
                      onChange={(e) => setSearchFilters({...searchFilters, employee_number: e.target.value})}
                      className="h-8 text-sm text-center"
                    />
                  </TableHead>
                  <TableHead className="text-center border-l p-2"></TableHead>
                  <TableHead className="text-center border-l p-2">
                    <Input
                      placeholder="بحث..."
                      value={searchFilters.display_name}
                      onChange={(e) => setSearchFilters({...searchFilters, display_name: e.target.value})}
                      className="h-8 text-sm text-center"
                    />
                  </TableHead>
                  <TableHead className="text-center border-l p-2">
                    <Input
                      placeholder="بحث..."
                      value={searchFilters.email}
                      onChange={(e) => setSearchFilters({...searchFilters, email: e.target.value})}
                      className="h-8 text-sm text-center"
                    />
                  </TableHead>
                  <TableHead className="text-center border-l p-2">
                    <Input
                      placeholder="بحث..."
                      value={searchFilters.phone_number}
                      onChange={(e) => setSearchFilters({...searchFilters, phone_number: e.target.value})}
                      className="h-8 text-sm text-center"
                    />
                  </TableHead>
                  <TableHead className="text-center border-l p-2">
                    <Input
                      placeholder="بحث..."
                      value={searchFilters.companies}
                      onChange={(e) => setSearchFilters({...searchFilters, companies: e.target.value})}
                      className="h-8 text-sm text-center"
                    />
                  </TableHead>
                  <TableHead className="text-center border-l p-2">
                    <Input
                      placeholder="بحث..."
                      value={searchFilters.permission_groups}
                      onChange={(e) => setSearchFilters({...searchFilters, permission_groups: e.target.value})}
                      className="h-8 text-sm text-center"
                    />
                  </TableHead>
                  <TableHead className="text-center border-l p-2">
                    <Input
                      placeholder="بحث..."
                      value={searchFilters.job_title}
                      onChange={(e) => setSearchFilters({...searchFilters, job_title: e.target.value})}
                      className="h-8 text-sm text-center"
                    />
                  </TableHead>
                  <TableHead className="text-center border-l p-2">
                    <Input
                      placeholder="بحث..."
                      value={searchFilters.role}
                      onChange={(e) => setSearchFilters({...searchFilters, role: e.target.value})}
                      className="h-8 text-sm text-center"
                    />
                  </TableHead>
                  <TableHead className="text-center border-l p-2"></TableHead>
                  <TableHead className="text-center border-l p-2"></TableHead>
                  {isAdmin && <TableHead className="text-center p-2"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={isAdmin ? 12 : 11} className="text-center py-8">
                      جاري التحميل...
                    </TableCell>
                  </TableRow>
                ) : sortedUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isAdmin ? 12 : 11} className="text-center py-8 text-gray-500">
                      لا يوجد مستخدمون
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedUsers.map((user) => (
                    <TableRow 
                      key={user.id} 
                      className={`${user.email === authUser?.email ? 'bg-blue-50' : ''} ${user.is_active === false ? 'opacity-60' : ''} ${user.admin_approved !== true ? 'bg-amber-50' : ''}`}
                    >
                      <TableCell className="text-center border-l">
                        {user.employee_number ? (
                          <Badge className="bg-indigo-100 text-indigo-800 font-mono">
                            {user.employee_number}
                          </Badge>
                        ) : (
                          <span className="text-gray-400 text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center border-l">
                        {user.profile_image ? (
                          <img
                            src={user.profile_image}
                            alt={user.display_name || user.full_name}
                            className="w-10 h-10 rounded-full object-cover mx-auto border-2 border-gray-200"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center mx-auto text-white font-bold text-sm">
                            {(user.display_name || user.full_name || "؟").charAt(0)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-center border-l">
                        <div className="flex items-center justify-center gap-2">
                          <span className="font-bold text-gray-900">
                            {user.display_name || user.full_name}
                          </span>
                          {user.email === authUser?.email && (
                            <Badge variant="outline" className="bg-blue-100 text-blue-700 text-xs">
                              أنت
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center text-sm border-l">{user.email}</TableCell>
                      <TableCell className="text-center border-l">
                        {user.phone_number ? (
                          <span className="font-mono text-sm">{user.phone_number}</span>
                        ) : (
                          <Badge variant="outline" className="bg-red-50 text-red-600">
                            غير محدد
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center text-sm border-l">
                        {getCompanyNames(user.company_ids)}
                      </TableCell>
                      <TableCell className="text-center text-sm border-l">
                        {getGroupNames(user.permission_group_ids)}
                      </TableCell>
                      <TableCell className="text-center text-sm border-l">{user.job_title || '-'}</TableCell>
                      <TableCell className="text-center border-l">
                        <Badge className={user.role === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-800'}>
                          {user.role === 'admin' ? 'مسؤول' : 'مستخدم'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center border-l">
                        {isAdmin ? (
                          <Switch
                            checked={user.is_active !== false}
                            onCheckedChange={() => handleToggleStatus(user)}
                            disabled={toggleUserStatusMutation.isPending}
                          />
                        ) : (
                          <Badge className={user.is_active !== false ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                            {user.is_active !== false ? 'نشط' : 'معطل'}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center border-l">
                        {user.admin_approved === true ? (
                          <Badge className="bg-green-100 text-green-800">
                            تمت الموافقة
                          </Badge>
                        ) : (
                          isAdmin ? (
                            <Button
                              size="sm"
                              onClick={() => handleApproveUser(user)}
                              disabled={approveUserMutation.isPending}
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              <CheckCircle className="w-4 h-4 mr-1" />
                              موافقة
                            </Button>
                          ) : (
                            <Badge className="bg-amber-100 text-amber-800">
                              بانتظار الموافقة
                            </Badge>
                          )
                        )}
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditUser(user)}
                            className="hover:bg-blue-50"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      )}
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