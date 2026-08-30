import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Download, Upload, Pencil, Trash2, Building2, ArrowUpDown } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";

export default function BanksTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { language, dir, t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCompany, setSelectedCompany] = useState("all");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [bankToDelete, setBankToDelete] = useState(null);
  const [bankNameLanguage, setBankNameLanguage] = useState(language);
  const [sortColumn, setSortColumn] = useState("created_date");
  const [sortDirection, setSortDirection] = useState("asc");

  React.useEffect(() => {
    setBankNameLanguage(language);
  }, [language]);

  const { data: banks = [], isLoading: banksLoading } = useQuery({
    queryKey: ['banks'],
    queryFn: () => base44.entities.Bank.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-for-banks'],
    queryFn: () => base44.entities.Company.list(),
  });

  const deleteMutation = useMutation({
    mutationFn: (bankId) => base44.entities.Bank.delete(bankId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['banks'] });
      toast({ title: "تم الحذف ✓", description: "تم حذف البنك بنجاح" });
      setDeleteDialogOpen(false);
      setBankToDelete(null);
    },
    onError: (error) => {
      toast({ 
        title: "خطأ", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const getCompanyName = (companyId) => {
    const company = companies.find(c => c.id === companyId);
    return company?.company_name || "";
  };

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  };

  const filteredBanks = useMemo(() => {
    const filtered = banks.filter(bank => {
      const matchesSearch = !searchTerm || 
        bank.bank_name_ar?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bank.bank_name_en?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bank.account_number?.includes(searchTerm) ||
        bank.iban?.includes(searchTerm);
      
      const matchesCompany = selectedCompany === "all" || bank.company_id === selectedCompany;
      
      return matchesSearch && matchesCompany;
    });

    return filtered.sort((a, b) => {
      let aValue, bValue;
      
      switch(sortColumn) {
        case "company":
          aValue = getCompanyName(a.company_id);
          bValue = getCompanyName(b.company_id);
          break;
        case "bank_name":
          aValue = a.bank_name_ar || "";
          bValue = b.bank_name_ar || "";
          break;
        case "usage_cases":
          aValue = a.usage_cases || "";
          bValue = b.usage_cases || "";
          break;
        case "account_number":
          aValue = a.account_number || "";
          bValue = b.account_number || "";
          break;
        case "iban":
          aValue = a.iban || "";
          bValue = b.iban || "";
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
  }, [banks, searchTerm, selectedCompany, sortColumn, sortDirection, companies]);

  const handleExport = async () => {
    try {
      const response = await base44.functions.invoke('exportBanks');
      const blob = new Blob([response.data], {
        type: 'text/csv; charset=utf-8',
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `البنوك_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (error) {
      toast({ 
        title: "خطأ في التصدير", 
        description: error.message,
        variant: "destructive" 
      });
    }
  };

  const handleOpenDeleteDialog = (bank) => {
    setBankToDelete(bank);
    setDeleteDialogOpen(true);
  };

  const handleDelete = () => {
    if (bankToDelete) {
      deleteMutation.mutate(bankToDelete.id);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <Card>
        <CardHeader className="border-b">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              إدارة البنوك
            </CardTitle>
            <div className="flex gap-2">
              <Link to={createPageUrl("ImportBanks")}>
                <Button variant="outline" className="gap-2">
                  <Upload className="w-4 h-4" />
                  استيراد
                </Button>
              </Link>
              <Button onClick={handleExport} variant="outline" className="gap-2">
                <Download className="w-4 h-4" />
                تصدير
              </Button>
              <Link to={createPageUrl("NewBank")}>
                <Button className="btn-primary gap-2 text-white">
                  <Plus className="w-4 h-4" />
                  إضافة بنك
                </Button>
              </Link>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <div className="flex gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <Input
                placeholder="بحث باسم البنك أو رقم الحساب أو الآيبان..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pr-10"
              />
            </div>
            <Select value={selectedCompany} onValueChange={setSelectedCompany}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="جميع الشركات" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع الشركات</SelectItem>
                {companies.map((company) => (
                  <SelectItem key={company.id} value={company.id}>
                    {company.company_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {banksLoading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600 mx-auto"></div>
            </div>
          ) : filteredBanks.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Building2 className="w-16 h-16 mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-medium">لا توجد بنوك</p>
              <p className="text-sm">قم بإضافة بنك جديد للبدء</p>
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="table-header-bg" style={{ backgroundColor: 'var(--table-header-color)', color: 'var(--table-header-text-color)' }}>
                    <TableHead 
                      className="text-center border-l font-bold w-16"
                      style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
                    >
                      م
                    </TableHead>
                    <TableHead 
                      className="text-center border-l font-bold cursor-pointer transition-colors" 
                      style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
                      onClick={() => handleSort("company")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        الشركة
                        <ArrowUpDown className="w-4 h-4" />
                      </div>
                    </TableHead>
                    <TableHead 
                      className="text-center border-l font-bold cursor-pointer transition-colors" 
                      style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
                      onClick={() => handleSort("bank_name")}
                    >
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex items-center gap-1">
                          <span>اسم البنك</span>
                          <ArrowUpDown className="w-4 h-4" />
                        </div>
                        <Tabs value={bankNameLanguage} onValueChange={setBankNameLanguage} dir={dir} className="w-auto">
                          <TabsList className="h-7 p-0.5 bg-white/20">
                            <TabsTrigger value="ar" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: bankNameLanguage === 'ar' ? 'var(--table-header-color)' : 'white' }}>{t('common.arabic')}</TabsTrigger>
                            <TabsTrigger value="en" className="text-xs h-6 px-3 data-[state=active]:bg-white" style={{ color: bankNameLanguage === 'en' ? 'var(--table-header-color)' : 'white' }}>{t('common.english')}</TabsTrigger>
                          </TabsList>
                        </Tabs>
                      </div>
                    </TableHead>
                    <TableHead 
                      className="text-center border-l font-bold cursor-pointer transition-colors" 
                      style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
                      onClick={() => handleSort("usage_cases")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        حالات الاستخدام
                        <ArrowUpDown className="w-4 h-4" />
                      </div>
                    </TableHead>
                    <TableHead 
                      className="text-center border-l font-bold cursor-pointer transition-colors" 
                      style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
                      onClick={() => handleSort("account_number")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        رقم الحساب
                        <ArrowUpDown className="w-4 h-4" />
                      </div>
                    </TableHead>
                    <TableHead 
                      className="text-center border-l font-bold cursor-pointer transition-colors" 
                      style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
                      onClick={() => handleSort("iban")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        الآيبان
                        <ArrowUpDown className="w-4 h-4" />
                      </div>
                    </TableHead>
                    <TableHead 
                      className="text-center border-l font-bold cursor-pointer transition-colors" 
                      style={{ color: 'var(--table-header-text-color)', borderColor: 'rgba(255,255,255,0.3)' }}
                      onClick={() => handleSort("is_active")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        الحالة
                        <ArrowUpDown className="w-4 h-4" />
                      </div>
                    </TableHead>
                    <TableHead className="text-center sticky left-0 font-bold" style={{ backgroundColor: 'var(--table-header-color)', color: 'var(--table-header-text-color)' }}>الإجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBanks.map((bank, index) => {
                    const company = companies.find(c => c.id === bank.company_id);
                    return (
                      <TableRow key={bank.id}>
                        <TableCell className="text-center border-l font-medium text-gray-600">
                          {index + 1}
                        </TableCell>
                        <TableCell className="text-center border-l">
                          {company?.company_name || '-'}
                        </TableCell>
                        <TableCell className="text-center border-l font-medium">
                          {bankNameLanguage === "ar" ? (bank.bank_name_ar || '-') : (bank.bank_name_en || '-')}
                        </TableCell>
                        <TableCell className="text-center border-l">
                          {bank.usage_cases || '-'}
                        </TableCell>
                        <TableCell className="text-center border-l font-mono">
                          {bank.account_number || '-'}
                        </TableCell>
                        <TableCell className="text-center border-l font-mono">
                          {bank.iban || '-'}
                        </TableCell>
                        <TableCell className="text-center border-l">
                          <Badge className={bank.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                            {bank.is_active ? 'نشط' : 'غير نشط'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center sticky left-0 bg-white">
                          <div className="flex justify-center gap-2">
                            <Link to={createPageUrl("EditBank") + `?id=${bank.id}`}>
                              <Button variant="ghost" size="icon" className="hover:bg-blue-50">
                                <Pencil className="w-4 h-4 text-blue-600" />
                              </Button>
                            </Link>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenDeleteDialog(bank)}
                              className="hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>حذف البنك</DialogTitle>
            <DialogDescription>
              هل أنت متأكد من حذف البنك "{bankToDelete?.bank_name_ar}"؟ هذا الإجراء لا يمكن التراجع عنه.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              variant="destructive"
            >
              {deleteMutation.isPending ? 'جاري الحذف...' : 'تأكيد الحذف'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}