import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Pencil, Trash2, FileText, Search } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

export default function AccountingDocumentTypesTab() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState("all");
  const [currentUser, setCurrentUser] = useState(null);
  const [hasViewPermission, setHasViewPermission] = useState(false);
  const [hasCreatePermission, setHasCreatePermission] = useState(false);
  const [hasEditPermission, setHasEditPermission] = useState(false);
  const [hasDeletePermission, setHasDeletePermission] = useState(false);
  const [formData, setFormData] = useState({
    company_id: "",
    type_name: "",
    description: "",
    is_active: true
  });

  // إرسال event للـ Layout عند mount وتحديث الأزرار
  React.useEffect(() => {
    const container = document.getElementById('approvals-settings-buttons-container');
    if (!container) return;

    // إنشاء الأزرار
    const buttonsHTML = `
      <button id="add-accounting-doc-btn" class="btn-primary text-white h-10 shadow-lg inline-flex items-center justify-center px-4 py-2 rounded-lg font-medium">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ml-2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
        إضافة نوع وثيقة جديد
      </button>
    `;
    
    container.innerHTML = buttonsHTML;

    // إضافة event listener
    const addBtn = document.getElementById('add-accounting-doc-btn');
    if (addBtn) {
      addBtn.onclick = () => handleOpenDialog();
    }

    return () => {
      container.innerHTML = '';
    };
  }, [hasCreatePermission, currentUser]);

  // استقبال events من Layout
  React.useEffect(() => {
    const handleSearch = (e) => setSearchQuery(e.detail);

    window.addEventListener('approvalsSearch', handleSearch);

    return () => {
      window.removeEventListener('approvalsSearch', handleSearch);
    };
  }, []);

  const { data: documentTypes = [], isLoading } = useQuery({
    queryKey: ['accounting-document-types'],
    queryFn: () => base44.entities.AccountingDocumentType.list('-created_date'),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list(),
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

        for (const groupId of userGroupIds) {
          const group = permissionGroups.find(g => g.id === groupId && g.is_active);
          if (group?.permissions?.accounting_docs_view === true) canView = true;
          if (group?.permissions?.accounting_docs_create === true) canCreate = true;
          if (group?.permissions?.accounting_docs_edit === true) canEdit = true;
          if (group?.permissions?.accounting_docs_delete === true) canDelete = true;
        }

        setHasViewPermission(canView);
        setHasCreatePermission(canCreate);
        setHasEditPermission(canEdit);
        setHasDeletePermission(canDelete);
      } catch (error) {
        console.error('Error checking permission:', error);
        setHasViewPermission(false);
      }
    };

    if (allUsers.length > 0 && permissionGroups.length > 0) {
      checkPermission();
    }
  }, [allUsers, permissionGroups]);

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.AccountingDocumentType.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounting-document-types'] });
      toast({ title: "تم الإضافة ✓", description: "تم إضافة نوع الوثيقة بنجاح" });
      handleCloseDialog();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.AccountingDocumentType.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounting-document-types'] });
      toast({ title: "تم التحديث ✓", description: "تم تحديث نوع الوثيقة بنجاح" });
      handleCloseDialog();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.AccountingDocumentType.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounting-document-types'] });
      toast({ title: "تم الحذف ✓", description: "تم حذف نوع الوثيقة بنجاح" });
    },
  });

  const handleOpenDialog = (type = null) => {
    if (type) {
      setEditingType(type);
      setFormData({
        company_id: type.company_id || "",
        type_name: type.type_name,
        description: type.description || "",
        is_active: type.is_active !== false
      });
    } else {
      setEditingType(null);
      setFormData({
        company_id: selectedCompanyFilter !== 'all' ? selectedCompanyFilter : "",
        type_name: "",
        description: "",
        is_active: true
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingType(null);
    setFormData({
      company_id: "",
      type_name: "",
      description: "",
      is_active: true
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.company_id) {
      toast({ title: "خطأ", description: "يرجى اختيار الشركة", variant: "destructive" });
      return;
    }
    if (!formData.type_name.trim()) {
      toast({ title: "خطأ", description: "يرجى إدخال اسم نوع الوثيقة", variant: "destructive" });
      return;
    }

    if (editingType) {
      updateMutation.mutate({ id: editingType.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id) => {
    if (confirm("هل أنت متأكد من حذف هذا النوع؟")) {
      deleteMutation.mutate(id);
    }
  };

  const getCompanyName = (companyId) => {
    const company = companies.find(c => c.id === companyId);
    return company?.company_name || companyId;
  };

  // Filter document types based on search and company
  const filteredDocumentTypes = documentTypes.filter(type => {
    const matchesSearch = searchQuery === "" || 
      type.type_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      type.description?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCompany = selectedCompanyFilter === "all" || type.company_id === selectedCompanyFilter;
    
    return matchesSearch && matchesCompany;
  });

  // Count types per company
  const getCompanyTypeCount = (companyId) => {
    return documentTypes.filter(type => type.company_id === companyId).length;
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (!hasViewPermission && currentUser?.role !== 'admin') {
    return (
      <div className="text-center py-16" dir="rtl">
        <FileText className="w-16 h-16 mx-auto text-gray-300 mb-4" />
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          غير مصرح بالعرض
        </h3>
        <p className="text-gray-600">
          ليس لديك صلاحية عرض وثائق التقييد المحاسبي
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      <Card className="shadow-lg border-none">
        <CardContent className="p-6">

          {/* Company Filter Tabs */}
          <Tabs value={selectedCompanyFilter} onValueChange={setSelectedCompanyFilter} dir="rtl">
            <TabsList className="bg-gray-100 mb-6 flex-wrap h-auto">
              <TabsTrigger
                value="all"
                className="data-[state=active]:bg-white data-[state=active]:text-purple-600"
              >
                جميع الشركات ({documentTypes.length})
              </TabsTrigger>
              {companies.map((company) => (
                <TabsTrigger
                  key={company.id}
                  value={company.id}
                  className="data-[state=active]:bg-white data-[state=active]:text-purple-600"
                >
                  {company.company_name} ({getCompanyTypeCount(company.id)})
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value={selectedCompanyFilter} className="mt-0">
              {filteredDocumentTypes.length === 0 ? (
                <div className="text-center py-12">
                  <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-600 mb-4">
                    {searchQuery 
                      ? 'لا توجد نتائج تطابق بحثك' 
                      : selectedCompanyFilter === 'all'
                      ? 'لا توجد أنواع وثائق محاسبية'
                      : 'لا توجد أنواع وثائق لهذه الشركة'
                    }
                  </p>
                  {(hasCreatePermission || currentUser?.role === 'admin') && (
                    <Button onClick={() => handleOpenDialog()} variant="outline">
                      <Plus className="w-5 h-5 ml-2" />
                      إضافة نوع جديد
                    </Button>
                  )}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-right border-l">الشركة</TableHead>
                      <TableHead className="text-right border-l">اسم النوع</TableHead>
                      <TableHead className="text-right border-l">الوصف</TableHead>
                      <TableHead className="text-right border-l">الحالة</TableHead>
                      <TableHead className="text-right">الإجراءات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDocumentTypes.map((type) => (
                      <TableRow key={type.id}>
                        <TableCell className="border-l">
                          <Badge variant="outline" className="bg-blue-50 text-blue-700">
                            {getCompanyName(type.company_id)}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-semibold border-l">{type.type_name}</TableCell>
                        <TableCell className="text-gray-600 border-l">{type.description || '-'}</TableCell>
                        <TableCell className="border-l">
                          <Badge className={type.is_active !== false ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                            {type.is_active !== false ? "نشط" : "غير نشط"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2 justify-center">
                            {(hasEditPermission || currentUser?.role === 'admin') && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleOpenDialog(type)}
                                className="hover:bg-blue-50 hover:text-blue-600"
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                            )}
                            {(hasDeletePermission || currentUser?.role === 'admin') && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDelete(type.id)}
                                className="hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                            {!hasEditPermission && !hasDeletePermission && currentUser?.role !== 'admin' && (
                              <span className="text-sm text-gray-400">لا توجد صلاحيات</span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>{editingType ? "تعديل نوع الوثيقة" : "إضافة نوع وثيقة جديد"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="company_id">الشركة *</Label>
                <Select
                  value={formData.company_id}
                  onValueChange={(value) => setFormData({ ...formData, company_id: value })}
                >
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="اختر الشركة..." />
                  </SelectTrigger>
                  <SelectContent>
                    {companies.map((company) => (
                      <SelectItem key={company.id} value={company.id}>
                        {company.company_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="type_name">اسم النوع *</Label>
                <Input
                  id="type_name"
                  value={formData.type_name}
                  onChange={(e) => setFormData({ ...formData, type_name: e.target.value })}
                  placeholder="مثال: سند صرف، سند قبض، قيد يومية"
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="description">الوصف (اختياري)</Label>
                <Input
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="وصف النوع..."
                  className="mt-2"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4"
                />
                <Label htmlFor="is_active" className="cursor-pointer">نشط</Label>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                إلغاء
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="btn-primary hover:opacity-90"
              >
                {createMutation.isPending || updateMutation.isPending ? 'جاري الحفظ...' : editingType ? 'تحديث' : 'إضافة'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}