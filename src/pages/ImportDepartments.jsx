import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { ArrowRight, Upload, Download, Trash2, Plus } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { Badge } from "@/components/ui/badge";

export default function ImportDepartments() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [file, setFile] = useState(null);
  const [parsedData, setParsedData] = useState([]);
  const [editableRows, setEditableRows] = useState([]);

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-all'],
    queryFn: () => base44.entities.Company.list(),
  });

  const { data: allDepartments = [] } = useQuery({
    queryKey: ['departments-all'],
    queryFn: () => base44.entities.Department.list(),
  });

  const importMutation = useMutation({
    mutationFn: async (departments) => {
      const results = [];
      for (const dept of departments) {
        try {
          await base44.entities.Department.create(dept);
          results.push({ success: true });
        } catch (error) {
          results.push({ success: false, error: error.message });
        }
      }
      return results;
    },
    onSuccess: (results) => {
      const successCount = results.filter(r => r.success).length;
      const failCount = results.filter(r => !r.success).length;
      
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      
      toast({
        title: "اكتمل الاستيراد",
        description: `تم استيراد ${successCount} قسم بنجاح${failCount > 0 ? `، فشل ${failCount}` : ''}`,
      });
      
      navigate(createPageUrl("Settings") + "?tab=general");
      setTimeout(() => {
        const departmentsTab = document.querySelector('[value="departments"]');
        if (departmentsTab) departmentsTab.click();
      }, 100);
    },
    onError: (error) => {
      toast({
        title: "خطأ في الاستيراد",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleDownloadTemplate = () => {
    // الأعمدة بالترتيب الصحيح من اليمين لليسار
    const headers = [
      'اسم الشركة',
      'اسم القسم',
      'الاسم بالإنجليزية',
      'رمز القسم',
      'اسم القسم الأب',
      'الوصف',
      'نشط (نعم/لا)'
    ];
    
    // أمثلة مع الشركات الموجودة في النظام
    const exampleCompanies = companies.length > 0 
      ? companies.map(c => c.company_name).slice(0, 3)
      : ['شركة الأمثلة'];
    
    const exampleRows = [
      [exampleCompanies[0] || 'شركة الأمثلة', 'قسم الموارد البشرية', 'HR Department', 'HR', '', 'قسم إدارة الموارد البشرية', 'نعم'],
      [exampleCompanies[0] || 'شركة الأمثلة', 'قسم المالية', 'Finance Department', 'FIN', '', 'قسم المالية والحسابات', 'نعم'],
      [exampleCompanies[0] || 'شركة الأمثلة', 'قسم الرواتب', 'Payroll Department', 'PAY', 'قسم الموارد البشرية', 'قسم إدارة الرواتب', 'نعم'],
    ];
    
    // إنشاء CSV مع BOM و escape صحيح
    const csvRows = [
      headers.map(h => `"${h}"`).join(','),
      ...exampleRows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(','))
    ];
    
    const csvContent = csvRows.join('\r\n');
    
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'قالب_استيراد_الأقسام.csv';
    link.click();
    
    toast({
      title: "تم التحميل",
      description: "افتح الملف وأضف البيانات ثم احفظه بصيغة CSV UTF-8",
    });
  };

  const detectDelimiter = (text) => {
    const lines = text.split(/\r?\n/).filter(line => line.trim());
    if (lines.length === 0) return ',';
    
    const firstLine = lines[0];
    const semicolonCount = (firstLine.match(/;/g) || []).length;
    const commaCount = (firstLine.match(/,/g) || []).length;
    
    return semicolonCount > commaCount ? ';' : ',';
  };

  const parseCSVLine = (line, delimiter = ',') => {
    const values = [];
    let currentValue = '';
    let insideQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      const nextChar = line[i + 1];
      
      if (char === '"') {
        if (insideQuotes && nextChar === '"') {
          currentValue += '"';
          i++;
        } else {
          insideQuotes = !insideQuotes;
        }
      } else if (char === delimiter && !insideQuotes) {
        values.push(currentValue.trim());
        currentValue = '';
      } else {
        currentValue += char;
      }
    }
    
    values.push(currentValue.trim());
    return values;
  };

  const handleFileUpload = async (e) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;

    setFile(uploadedFile);
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text !== 'string') return;

      // إزالة BOM إن وجد
      const cleanText = text.replace(/^\uFEFF/, '');
      
      const lines = cleanText.split(/\r?\n/).filter(line => line.trim());
      
      if (lines.length < 2) {
        toast({
          title: "خطأ",
          description: "الملف فارغ أو لا يحتوي على بيانات",
          variant: "destructive",
        });
        return;
      }

      // اكتشاف الفاصل المستخدم
      const delimiter = detectDelimiter(cleanText);
      console.log('Delimiter detected:', delimiter);

      const headerLine = parseCSVLine(lines[0], delimiter);
      console.log('Headers detected:', headerLine);
      
      const dataLines = lines.slice(1);
      const parsed = dataLines.map((line, index) => {
        const values = parseCSVLine(line, delimiter);
        console.log(`Row ${index + 1}:`, values);
        
        // التأكد من وجود بيانات
        const hasData = values.some(v => v && v.trim().length > 0);
        if (!hasData) {
          console.log(`Skipping empty row ${index + 1}`);
          return null;
        }
        
        return {
          id: `temp-${index}`,
          company_name: values[0] || '',
          department_name_ar: values[1] || '',
          department_name_en: values[2] || '',
          department_code: values[3] || '',
          parent_department_name: values[4] || '',
          description: values[5] || '',
          is_active: values[6]?.toLowerCase() === 'نعم' || values[6]?.toLowerCase() === 'yes' || values[6] === '1',
        };
      }).filter(row => row !== null);

      if (parsed.length === 0) {
        toast({
          title: "خطأ",
          description: "لم يتم العثور على بيانات في الملف",
          variant: "destructive",
        });
        return;
      }

      setParsedData(parsed);
      setEditableRows(parsed);
      
      toast({
        title: "تم التحميل بنجاح",
        description: `تم قراءة ${parsed.length} صف من الملف`,
      });
    };
    
    reader.onerror = () => {
      toast({
        title: "خطأ في القراءة",
        description: "فشل في قراءة الملف. تأكد من صيغة الملف.",
        variant: "destructive",
      });
    };
    
    reader.readAsText(uploadedFile, 'UTF-8');
  };

  const updateRow = (id, field, value) => {
    setEditableRows(prev =>
      prev.map(row => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const deleteRow = (id) => {
    setEditableRows(prev => prev.filter(row => row.id !== id));
  };

  const addRow = () => {
    const newRow = {
      id: `temp-${Date.now()}`,
      company_name: '',
      department_name_ar: '',
      department_name_en: '',
      department_code: '',
      parent_department_name: '',
      description: '',
      is_active: true,
    };
    setEditableRows(prev => [...prev, newRow]);
  };

  const handleImport = () => {
    const departmentsToImport = editableRows.map(row => {
      const company = companies.find(c => c.company_name === row.company_name);
      if (!company) {
        throw new Error(`الشركة "${row.company_name}" غير موجودة`);
      }

      let parent_department_id = undefined;
      if (row.parent_department_name) {
        const parentDept = allDepartments.find(
          d => d.department_name_ar === row.parent_department_name && d.company_id === company.id
        );
        if (parentDept) {
          parent_department_id = parentDept.id;
        }
      }

      return {
        company_id: company.id,
        department_name_ar: row.department_name_ar,
        department_name_en: row.department_name_en || undefined,
        department_code: row.department_code || undefined,
        parent_department_id,
        description: row.description || undefined,
        is_active: row.is_active,
      };
    });

    importMutation.mutate(departmentsToImport);
  };

  return (
    <div className="p-6 md:p-8 min-h-screen bg-gray-50" dir="rtl">
      <div className="max-w-7xl mx-auto">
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
            <h1 className="text-3xl font-bold text-gray-900">استيراد الأقسام</h1>
            <p className="text-gray-600 mt-1">قم برفع ملف CSV يحتوي على بيانات الأقسام</p>
          </div>
        </div>

        <Card className="shadow-lg border-none mb-6">
          <CardHeader className="border-b bg-gradient-to-r from-blue-50 to-white">
            <CardTitle>تعليمات الاستيراد</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <Badge className="bg-blue-100 text-blue-800">1</Badge>
                <p className="text-gray-700">قم بتحميل قالب CSV أدناه</p>
              </div>
              <div className="flex items-start gap-3">
                <Badge className="bg-blue-100 text-blue-800">2</Badge>
                <div>
                  <p className="text-gray-700">املأ البيانات في الملف</p>
                  <ul className="text-sm text-gray-600 mt-2 space-y-1 mr-4">
                    <li>• يجب أن تكون أسماء الشركات موجودة مسبقاً في النظام</li>
                    <li>• اسم القسم الأب يجب أن يكون اسم قسم موجود من نفس الشركة</li>
                    <li>• القيم المقبولة في حقل "نشط": نعم، yes، 1</li>
                  </ul>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Badge className="bg-blue-100 text-blue-800">3</Badge>
                <div>
                  <p className="text-gray-700">احفظ الملف وارفعه</p>
                  <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <p className="text-sm font-bold text-amber-800 mb-2">⚠️ مهم جداً - طريقة الحفظ:</p>
                    <ol className="text-sm text-amber-700 space-y-1 mr-4">
                      <li>1. في Excel، اضغط "حفظ باسم"</li>
                      <li>2. من قائمة "نوع الملف"، اختر: <span className="font-bold">"CSV UTF-8 (Comma delimited)"</span></li>
                      <li>3. لا تحفظ كـ Excel Workbook أو CSV عادي</li>
                    </ol>
                  </div>
                </div>
              </div>
              <div className="flex gap-3 pt-4 border-t">
                <Button onClick={handleDownloadTemplate} variant="outline">
                  <Download className="w-5 h-5 ml-2" />
                  تحميل قالب CSV
                </Button>
                <div>
                  <Input
                    type="file"
                    accept=".csv"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="csv-upload"
                  />
                  <Label htmlFor="csv-upload">
                    <Button variant="outline" className="cursor-pointer" asChild>
                      <span>
                        <Upload className="w-5 h-5 ml-2" />
                        رفع ملف CSV
                      </span>
                    </Button>
                  </Label>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {editableRows.length > 0 && (
          <>
            <Card className="shadow-lg border-none">
              <CardHeader className="border-b bg-gradient-to-r from-green-50 to-white">
                <div className="flex items-center justify-between">
                  <CardTitle>معاينة البيانات</CardTitle>
                  <Button onClick={addRow} variant="outline" size="sm">
                    <Plus className="w-4 h-4 ml-2" />
                    إضافة صف
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-50">
                        <TableHead className="text-center border-l">#</TableHead>
                        <TableHead className="text-center border-l">اسم الشركة</TableHead>
                        <TableHead className="text-center border-l">اسم القسم</TableHead>
                        <TableHead className="text-center border-l">الاسم بالإنجليزية</TableHead>
                        <TableHead className="text-center border-l">رمز القسم</TableHead>
                        <TableHead className="text-center border-l">القسم الأب</TableHead>
                        <TableHead className="text-center border-l">الوصف</TableHead>
                        <TableHead className="text-center border-l">نشط</TableHead>
                        <TableHead className="text-center sticky left-0 bg-gray-50">الإجراءات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {editableRows.map((row, index) => (
                        <TableRow key={row.id}>
                          <TableCell className="text-center border-l">{index + 1}</TableCell>
                          <TableCell className="border-l">
                            <Select
                              value={row.company_name}
                              onValueChange={(val) => updateRow(row.id, 'company_name', val)}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="text-right">
                                {companies.map(c => (
                                  <SelectItem key={c.id} value={c.company_name} className="text-right">
                                    {c.company_name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="border-l">
                            <Input
                              value={row.department_name_ar}
                              onChange={(e) => updateRow(row.id, 'department_name_ar', e.target.value)}
                            />
                          </TableCell>
                          <TableCell className="border-l">
                            <Input
                              value={row.department_name_en}
                              onChange={(e) => updateRow(row.id, 'department_name_en', e.target.value)}
                            />
                          </TableCell>
                          <TableCell className="border-l">
                            <Input
                              value={row.department_code}
                              onChange={(e) => updateRow(row.id, 'department_code', e.target.value)}
                            />
                          </TableCell>
                          <TableCell className="border-l">
                            <Input
                              value={row.parent_department_name}
                              onChange={(e) => updateRow(row.id, 'parent_department_name', e.target.value)}
                            />
                          </TableCell>
                          <TableCell className="border-l">
                            <Input
                              value={row.description}
                              onChange={(e) => updateRow(row.id, 'description', e.target.value)}
                            />
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <Badge variant={row.is_active ? "default" : "secondary"}>
                              {row.is_active ? "نعم" : "لا"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center sticky left-0 bg-white">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deleteRow(row.id)}
                              className="text-red-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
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
                onClick={handleImport}
                disabled={importMutation.isPending || editableRows.length === 0}
                className="btn-primary text-white"
              >
                <Upload className="w-5 h-5 ml-2" />
                {importMutation.isPending ? 'جاري الاستيراد...' : `استيراد ${editableRows.length} قسم`}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}