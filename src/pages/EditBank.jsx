import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ArrowRight, Building2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useToast } from "@/components/ui/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

export default function EditBank() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const bankId = urlParams.get("id");

  const [language, setLanguage] = useState("ar");
  const [companyId, setCompanyId] = useState("");
  const [bankNameAr, setBankNameAr] = useState("");
  const [bankNameEn, setBankNameEn] = useState("");
  const [usageCases, setUsageCases] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [iban, setIban] = useState("");
  const [isActive, setIsActive] = useState(true);

  const { data: bank, isLoading } = useQuery({
    queryKey: ['bank', bankId],
    queryFn: async () => {
      const banks = await base44.entities.Bank.filter({ id: bankId });
      return banks[0];
    },
    enabled: !!bankId,
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-for-banks'],
    queryFn: () => base44.entities.Company.list(),
  });

  React.useEffect(() => {
    if (bank) {
      setCompanyId(bank.company_id || "");
      setBankNameAr(bank.bank_name_ar || "");
      setBankNameEn(bank.bank_name_en || "");
      setUsageCases(bank.usage_cases || "");
      setAccountNumber(bank.account_number || "");
      setIban(bank.iban || "");
      setIsActive(bank.is_active !== false);
    }
  }, [bank]);

  const updateMutation = useMutation({
    mutationFn: async (bankData) => {
      if (!bankData.company_id) {
        throw new Error("يجب اختيار الشركة");
      }
      if (!bankData.bank_name_ar) {
        throw new Error("يجب إدخال اسم البنك بالعربية");
      }
      if (!bankData.account_number) {
        throw new Error("يجب إدخال رقم حساب البنك");
      }
      
      return base44.entities.Bank.update(bankId, bankData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['banks'] });
      queryClient.invalidateQueries({ queryKey: ['bank', bankId] });
      toast({ 
        title: "تم التحديث ✓", 
        description: "تم تحديث بيانات البنك بنجاح" 
      });
      navigate(createPageUrl("Settings") + "?tab=banks");
    },
    onError: (error) => {
      toast({ 
        title: "خطأ", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    
    updateMutation.mutate({
      company_id: companyId,
      bank_name_ar: bankNameAr,
      bank_name_en: bankNameEn,
      usage_cases: usageCases,
      account_number: accountNumber,
      iban: iban,
      is_active: isActive
    });
  };

  if (isLoading) {
    return (
      <div className="p-6 md:p-8 min-h-screen bg-gray-50" dir="rtl">
        <div className="max-w-4xl mx-auto space-y-6">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (!bank) {
    return (
      <div className="p-6 md:p-8 text-center" dir="rtl">
        <div className="max-w-md mx-auto bg-white rounded-xl shadow-lg p-8">
          <p className="text-gray-600 text-lg">البنك غير موجود</p>
          <Button 
            onClick={() => navigate(createPageUrl("Settings") + "?tab=banks")} 
            className="mt-4 bg-blue-600 hover:bg-blue-700"
          >
            العودة للبنوك
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 min-h-screen bg-gray-50" dir="rtl">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button 
            variant="ghost" 
            onClick={() => navigate(createPageUrl("Settings") + "?tab=banks")}
            className="hover:bg-gray-100"
          >
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">تعديل البنك</h1>
            <p className="text-gray-600 text-sm mt-1">{bank.bank_name_ar}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <Card>
            <CardHeader className="border-b bg-gradient-to-r from-teal-50 to-white">
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-teal-600" />
                بيانات البنك
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div>
                <Label htmlFor="company">
                  الشركة <span className="text-red-500">*</span>
                </Label>
                <Select value={companyId} onValueChange={setCompanyId}>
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
                <Label className="mb-2 block">
                  اسم البنك <span className="text-red-500">*</span>
                </Label>
                <Tabs value={language} onValueChange={setLanguage} className="w-full" dir="rtl">
                  <TabsList className="grid w-full grid-cols-2 mb-2" dir="rtl">
                    <TabsTrigger value="ar">عربي</TabsTrigger>
                    <TabsTrigger value="en">English</TabsTrigger>
                  </TabsList>
                  <TabsContent value="ar">
                    <Input
                      value={bankNameAr}
                      onChange={(e) => setBankNameAr(e.target.value)}
                      placeholder="مثال: البنك الأهلي السعودي"
                      required
                    />
                  </TabsContent>
                  <TabsContent value="en">
                    <Input
                      value={bankNameEn}
                      onChange={(e) => setBankNameEn(e.target.value)}
                      placeholder="Example: Al Ahli Bank"
                      dir="ltr"
                    />
                  </TabsContent>
                </Tabs>
              </div>

              <div>
                <Label htmlFor="usage_cases">حالات الاستخدام</Label>
                <Textarea
                  id="usage_cases"
                  value={usageCases}
                  onChange={(e) => setUsageCases(e.target.value)}
                  placeholder="مثال: حساب الرواتب، حساب المصروفات التشغيلية..."
                  className="mt-2"
                  rows={3}
                />
              </div>

              <div>
                <Label htmlFor="account_number">
                  رقم حساب البنك <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="account_number"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="مثال: 1234567890"
                  className="mt-2 font-mono"
                  required
                />
              </div>

              <div>
                <Label htmlFor="iban">الآيبان البنكي</Label>
                <Input
                  id="iban"
                  value={iban}
                  onChange={(e) => setIban(e.target.value)}
                  placeholder="مثال: SA0380000000608010167519"
                  className="mt-2 font-mono"
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <Label htmlFor="is_active" className="font-medium">تفعيل البنك</Label>
                  <p className="text-sm text-gray-600">البنك سيكون متاحاً للاستخدام</p>
                </div>
                <Switch
                  id="is_active"
                  checked={isActive}
                  onCheckedChange={setIsActive}
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="btn-primary text-white"
                >
                  {updateMutation.isPending ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate(createPageUrl("Settings") + "?tab=banks")}
                >
                  إلغاء
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      </div>
    </div>
  );
}