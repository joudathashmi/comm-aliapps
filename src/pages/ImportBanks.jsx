import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ArrowRight, Upload, FileSpreadsheet, Download, AlertCircle, Edit, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useToast } from "@/components/ui/use-toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

export default function ImportBanks() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [file, setFile] = useState(null);
  const [importResults, setImportResults] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [fileUrl, setFileUrl] = useState(null);

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list(),
    initialData: [],
  });

  const parseFileMutation = useMutation({
    mutationFn: async (file) => {
      const uploadResponse = await base44.integrations.Core.UploadFile({ file });
      const fileUrl = uploadResponse?.file_url;
      
      if (!fileUrl) {
        throw new Error("فشل رفع الملف");
      }

      const response = await base44.functions.invoke('parseBanksFile', { file_url: fileUrl });
      return { data: response.data, fileUrl };
    },
    onSuccess: ({ data, fileUrl }) => {
      setPreviewData(data);
      setFileUrl(fileUrl);
      toast({ 
        title: "تم تحميل الملف ✓", 
        description: `تم قراءة ${data.length} صف من الملف` 
      });
    },
    onError: (error) => {
      toast({ 
        title: "خطأ في قراءة الملف", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const importMutation = useMutation({
    mutationFn: async () => {
      const response = await base44.functions.invoke('bulkImportBanks', { 
        file_url: fileUrl,
        preview_data: previewData 
      });
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['banks'] });
      setImportResults(data);
      setPreviewData(null);
      toast({ 
        title: "تم الاستيراد ✓", 
        description: `تم استيراد ${data.success_count} بنك بنجاح` 
      });
    },
    onError: (error) => {
      toast({ 
        title: "خطأ في الاستيراد", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setImportResults(null);
      setPreviewData(null);
      parseFileMutation.mutate(selectedFile);
    }
  };

  const handleImport = () => {
    if (previewData && previewData.length > 0) {
      importMutation.mutate();
    }
  };

  const handleEditRow = (index, field, value) => {
    const updatedData = [...previewData];
    updatedData[index][field] = value;
    setPreviewData(updatedData);
  };

  const handleDeleteRow = (index) => {
    const updatedData = previewData.filter((_, i) => i !== index);
    setPreviewData(updatedData);
    toast({ 
      title: "تم الحذف", 
      description: "تم حذف الصف من المعاينة" 
    });
  };

  const handleDownloadTemplate = async () => {
    try {
      const response = await base44.functions.invoke('generateBanksTemplate');
      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'قالب_البنوك.csv';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (error) {
      toast({ 
        title: "خطأ", 
        description: error.message,
        variant: "destructive" 
      });
    }
  };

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
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">استيراد البنوك</h1>
            <p className="text-gray-600 text-sm mt-1">استيراد بيانات البنوك من ملف CSV أو Excel</p>
          </div>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b bg-gradient-to-r from-teal-50 to-white">
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-teal-600" />
                تحميل ملف الاستيراد
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <strong>تعليمات الاستيراد:</strong>
                  <ul className="list-disc list-inside mt-2 mr-4 space-y-1">
                    <li>قم بتحميل قالب CSV أولاً</li>
                    <li>أدخل بيانات البنوك في القالب</li>
                    <li>تأكد من صحة معرفات الشركات</li>
                    <li>رفع الملف المعبأ للاستيراد</li>
                  </ul>
                </AlertDescription>
              </Alert>

              <div>
                <Button
                  onClick={handleDownloadTemplate}
                  variant="outline"
                  className="w-full gap-2"
                >
                  <Download className="w-4 h-4" />
                  تحميل قالب CSV
                </Button>
              </div>

              <div>
                <Label htmlFor="file">اختر ملف CSV أو Excel</Label>
                <Input
                  id="file"
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileChange}
                  className="mt-2"
                />
                {file && (
                  <p className="text-sm text-gray-600 mt-2">
                    الملف المختار: {file.name}
                  </p>
                )}
              </div>

            </CardContent>
          </Card>

          {parseFileMutation.isPending && (
            <Card>
              <CardHeader className="border-b">
                <CardTitle>جاري قراءة الملف...</CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              </CardContent>
            </Card>
          )}

          {previewData && previewData.length > 0 && (
            <Card>
              <CardHeader className="border-b bg-gradient-to-r from-blue-50 to-white">
                <CardTitle className="flex items-center justify-between">
                  <span>معاينة البيانات ({previewData.length} صف)</span>
                  <Button
                    onClick={handleImport}
                    disabled={importMutation.isPending}
                    className="btn-primary text-white gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    {importMutation.isPending ? 'جاري الاستيراد...' : 'تأكيد الاستيراد'}
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <Alert className="mb-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    راجع البيانات أدناه وقم بالتعديل إذا لزم الأمر قبل تأكيد الاستيراد
                  </AlertDescription>
                </Alert>
                
                <div className="overflow-x-auto border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow className="table-header">
                        <TableHead className="text-center border-l font-semibold">م</TableHead>
                        <TableHead className="text-center border-l font-semibold">الشركة</TableHead>
                        <TableHead className="text-center border-l font-semibold">اسم البنك (عربي)</TableHead>
                        <TableHead className="text-center border-l font-semibold">اسم البنك (إنجليزي)</TableHead>
                        <TableHead className="text-center border-l font-semibold">حالات الاستخدام</TableHead>
                        <TableHead className="text-center border-l font-semibold">رقم الحساب</TableHead>
                        <TableHead className="text-center border-l font-semibold">الآيبان</TableHead>
                        <TableHead className="text-center border-l font-semibold">نشط</TableHead>
                        <TableHead className="text-center font-semibold sticky left-0 bg-white">الإجراءات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previewData.map((row, index) => (
                        <TableRow key={index} className="hover:bg-gray-50">
                          <TableCell className="text-center border-l">{index + 1}</TableCell>
                          <TableCell className="text-center border-l">
                            <Input
                              value={row['الشركة'] || ''}
                              onChange={(e) => handleEditRow(index, 'الشركة', e.target.value)}
                              className="text-center"
                            />
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <Input
                              value={row['اسم البنك (عربي)'] || ''}
                              onChange={(e) => handleEditRow(index, 'اسم البنك (عربي)', e.target.value)}
                              className="text-center"
                            />
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <Input
                              value={row['اسم البنك (إنجليزي)'] || ''}
                              onChange={(e) => handleEditRow(index, 'اسم البنك (إنجليزي)', e.target.value)}
                              className="text-center"
                            />
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <Input
                              value={row['حالات الاستخدام'] || ''}
                              onChange={(e) => handleEditRow(index, 'حالات الاستخدام', e.target.value)}
                              className="text-center"
                            />
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <Input
                              value={row['رقم الحساب'] || ''}
                              onChange={(e) => handleEditRow(index, 'رقم الحساب', e.target.value)}
                              className="text-center"
                            />
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <Input
                              value={row['الآيبان'] || ''}
                              onChange={(e) => handleEditRow(index, 'الآيبان', e.target.value)}
                              className="text-center"
                            />
                          </TableCell>
                          <TableCell className="text-center border-l">
                            <Input
                              value={row['نشط'] || ''}
                              onChange={(e) => handleEditRow(index, 'نشط', e.target.value)}
                              className="text-center"
                            />
                          </TableCell>
                          <TableCell className="text-center sticky left-0 bg-white">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteRow(index)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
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
          )}

          {importResults && (
            <Card>
              <CardHeader className="border-b">
                <CardTitle>نتائج الاستيراد</CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                      <p className="text-sm text-gray-600">تم بنجاح</p>
                      <p className="text-2xl font-bold text-green-700">{importResults.success_count}</p>
                    </div>
                    <div className="p-4 bg-red-50 rounded-lg border border-red-200">
                      <p className="text-sm text-gray-600">فشل</p>
                      <p className="text-2xl font-bold text-red-700">{importResults.error_count}</p>
                    </div>
                  </div>

                  {importResults.errors && importResults.errors.length > 0 && (
                    <div>
                      <h3 className="font-semibold mb-2 text-red-700">الأخطاء:</h3>
                      <div className="space-y-1 max-h-64 overflow-y-auto">
                        {importResults.errors.map((error, index) => (
                          <p key={index} className="text-sm text-red-600 bg-red-50 p-2 rounded">
                            {error}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                  <Button
                    onClick={() => navigate(createPageUrl("Settings") + "?tab=banks")}
                    className="w-full btn-primary text-white"
                  >
                    العودة إلى البنوك
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}