import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowRight, Save } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function EditDepartment() {
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const urlParams = new URLSearchParams(window.location.search);
  const departmentId = urlParams.get("id");

  const [companyId, setCompanyId] = useState("");
  const [departmentNameAr, setDepartmentNameAr] = useState("");
  const [departmentNameEn, setDepartmentNameEn] = useState("");
  const [departmentCode, setDepartmentCode] = useState("");
  const [parentDepartmentId, setParentDepartmentId] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  const { data: department, isLoading } = useQuery({
    queryKey: ['department', departmentId],
    queryFn: () => base44.entities.Department.filter({ id: departmentId }).then(r => r[0]),
    enabled: !!departmentId,
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-all'],
    queryFn: () => base44.entities.Company.list(),
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments-all'],
    queryFn: () => base44.entities.Department.list(),
  });

  React.useEffect(() => {
    if (department) {
      setCompanyId(department.company_id || "");
      setDepartmentNameAr(department.department_name_ar || "");
      setDepartmentNameEn(department.department_name_en || "");
      setDepartmentCode(department.department_code || "");
      setParentDepartmentId(department.parent_department_id || "");
      setDescription(department.description || "");
      setIsActive(department.is_active !== false);
    }
  }, [department]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!companyId) throw new Error("الشركة مطلوبة");
      if (!departmentNameAr.trim()) throw new Error("اسم القسم مطلوب");

      await base44.entities.Department.update(departmentId, {
        company_id: companyId,
        department_name_ar: departmentNameAr,
        department_name_en: departmentNameEn,
        department_code: departmentCode,
        parent_department_id: parentDepartmentId || undefined,
        description: description,
        is_active: isActive
      });
    },
    onSuccess: () => {
      toast({ title: "تم الحفظ ✓", description: "تم تحديث القسم بنجاح" });
      navigate(createPageUrl("Settings") + "?tab=general");
      setTimeout(() => {
        const departmentsTab = document.querySelector('[value="departments"]');
        if (departmentsTab) departmentsTab.click();
      }, 100);
    },
    onError: (error) => {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    }
  });

  const filteredDepartments = companyId 
    ? departments.filter(d => d.company_id === companyId && d.id !== departmentId)
    : [];

  if (isLoading) {
    return (
      <div className="p-6 md:p-8" dir="rtl">
        <Skeleton className="h-12 w-64 mb-6" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!department) {
    return (
      <div className="p-6 text-center" dir="rtl">
        <p className="text-gray-600">القسم غير موجود</p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 min-h-screen bg-gray-50" dir="rtl">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" onClick={() => {
            navigate(createPageUrl("Settings") + "?tab=general");
            setTimeout(() => {
              const departmentsTab = document.querySelector('[value="departments"]');
              if (departmentsTab) departmentsTab.click();
            }, 100);
          }}>
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">تعديل القسم</h1>
            <p className="text-gray-600 mt-1">{department.department_name_ar}</p>
          </div>
        </div>

        <Card className="shadow-lg border-none">
          <CardHeader className="border-b bg-gradient-to-r from-blue-50 to-white">
            <CardTitle>معلومات القسم</CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div>
              <Label>الشركة *</Label>
              <Select value={companyId} onValueChange={setCompanyId}>
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="اختر الشركة..." />
                </SelectTrigger>
                <SelectContent className="text-right">
                  {companies.map(company => (
                    <SelectItem key={company.id} value={company.id} className="text-right">
                      {company.company_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>اسم القسم *</Label>
              <Input
                value={departmentNameAr}
                onChange={(e) => setDepartmentNameAr(e.target.value)}
                placeholder="مثال: قسم الموارد البشرية"
                className="mt-2"
              />
            </div>

            <div>
              <Label>الاسم بالإنجليزية</Label>
              <Input
                value={departmentNameEn}
                onChange={(e) => setDepartmentNameEn(e.target.value)}
                placeholder="Example: HR Department"
                className="mt-2"
              />
            </div>

            <div>
              <Label>رمز القسم</Label>
              <Input
                value={departmentCode}
                onChange={(e) => setDepartmentCode(e.target.value)}
                placeholder="مثال: HR"
                className="mt-2"
              />
            </div>

            <div>
              <Label>القسم الأب</Label>
              <Select value={parentDepartmentId} onValueChange={setParentDepartmentId}>
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="اختر القسم الأب (اختياري)..." />
                </SelectTrigger>
                <SelectContent className="text-right">
                  <SelectItem value={null} className="text-right">بدون قسم أب</SelectItem>
                  {filteredDepartments.map(dept => (
                    <SelectItem key={dept.id} value={dept.id} className="text-right">
                      {dept.department_name_ar}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>الوصف</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="وصف القسم..."
                className="mt-2"
                rows={4}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label>حالة القسم</Label>
              <Switch
                checked={isActive}
                onCheckedChange={setIsActive}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end mt-6">
          <Button
            variant="outline"
            onClick={() => {
              navigate(createPageUrl("Settings") + "?tab=general");
              setTimeout(() => {
                const departmentsTab = document.querySelector('[value="departments"]');
                if (departmentsTab) departmentsTab.click();
              }, 100);
            }}
          >
            إلغاء
          </Button>
          <Button
            onClick={() => updateMutation.mutate()}
            disabled={updateMutation.isPending}
            className="btn-primary text-white"
          >
            <Save className="w-5 h-5 ml-2" />
            {updateMutation.isPending ? 'جاري الحفظ...' : 'حفظ التعديلات'}
          </Button>
        </div>
      </div>
    </div>
  );
}