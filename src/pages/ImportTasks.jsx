import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { 
  Upload, 
  Download, 
  FileSpreadsheet, 
  X, 
  AlertTriangle, 
  CheckCircle2,
  ArrowRight,
  Trash2,
  Plus,
  Copy,
  ChevronDown,
  ChevronUp,
  Check,
} from "lucide-react";
import AssigneeDialog from "../components/tasks/AssigneeDialog";

const FIELD_MAPPING = {
  'العنوان': 'title',
  'الوصف': 'description',
  'نوع المهمة': 'task_type',
  'الحالة': 'status_id',
  'الأولوية': 'priority_id',
  'المسند إليهم (افصل بفاصلة)': 'assignee_ids',
  'تاريخ البداية': 'start_date',
  'تاريخ الاستحقاق': 'due_date',
  'الساعات المقدرة': 'estimated_hours',
  'نسبة الإنجاز': 'progress_percentage',
  'الموقع': 'location',
  'الرابط': 'link',
  'الوسوم (افصل بفاصلة)': 'tags',
};

const TASK_TYPE_OPTIONS = [
  { value: 'individual', label: 'فردية' },
  { value: 'multi_parallel', label: 'متعددة متوازية' },
  { value: 'multi_sequential', label: 'متعددة متسلسلة' },
];

export default function ImportTasks() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [file, setFile] = useState(null);
  const [parsedData, setParsedData] = useState(null);
  const [editableRows, setEditableRows] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [priorities, setPriorities] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [taskSettings, setTaskSettings] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [isColumnOrderOpen, setIsColumnOrderOpen] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [showAssigneeDialog, setShowAssigneeDialog] = useState(false);
  const [currentEditingRowId, setCurrentEditingRowId] = useState(null);

  React.useEffect(() => {
    const loadData = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
      const settings = await base44.entities.TaskSettings.list();
      setTaskSettings(settings?.[0] || null);
      
      // جلب الحالات والأولويات والمستخدمين
      const [statusesData, prioritiesData, usersResponse] = await Promise.all([
        base44.entities.TaskStatus.filter({ is_active: true }),
        base44.entities.TaskPriority.filter({ is_active: true }),
        base44.functions.invoke('getAllUsers')
      ]);
      
      setStatuses(statusesData.sort((a, b) => a.order - b.order));
      setPriorities(prioritiesData.sort((a, b) => a.order - b.order));
      setAllUsers(usersResponse.data?.users || []);
    };
    loadData();
  }, []);

  const handleDownloadTemplate = async () => {
    try {
      // إنشاء CSV مباشرة في الفرونت إند
      const headers = [
        'العنوان',
        'الوصف',
        'نوع المهمة',
        'الحالة',
        'الأولوية',
        'المسند إليهم (افصل بفاصلة)',
        'تاريخ البداية',
        'تاريخ الاستحقاق',
        'الساعات المقدرة',
        'نسبة الإنجاز',
        'الموقع',
        'الرابط',
        'الوسوم (افصل بفاصلة)',
      ];

      const demoRow = [
        'مهمة تجريبية - يمكنك حذف هذا الصف',
        'هذا وصف تجريبي للمهمة',
        'individual',
        statuses[0]?.name || '',
        priorities[0]?.name || '',
        'user1@example.com, user2@example.com',
        '2025/01/15 - 09:00:00 ص',
        '2025/01/20 - 05:00:00 م',
        '8',
        '0',
        'المكتب الرئيسي',
        'https://example.com',
        'عاجل, مهم',
      ];

      // تحويل إلى CSV
      const csvContent = [
        headers.join(','),
        demoRow.map(cell => `"${cell}"`).join(','),
        '', // صف فارغ
        '# ملاحظات:',
        '# أنواع المهام: individual (فردية), multi_parallel (متعددة متوازية), multi_sequential (متعددة متسلسلة)',
        `# الحالات المتاحة: ${statuses.map(s => s.name).join(', ')}`,
        `# الأولويات المتاحة: ${priorities.map(p => p.name).join(', ')}`,
        '# المسند إليهم: استخدم البريد الإلكتروني وافصل بفاصلة. اتركه فارغاً لمهمة شخصية',
        '# تنسيق التاريخ: 2025/01/15 - 09:00:00 ص',
        '# الوسوم: افصل بين الوسوم بفاصلة',
      ].join('\n');

      // تنزيل الملف
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'قالب_استيراد_المهام.csv';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      toast({ title: "✓ تم تنزيل القالب بنجاح" });
    } catch (error) {
      console.error('Error downloading template:', error);
      toast({ title: "خطأ في تنزيل القالب: " + error.message, variant: "destructive" });
    }
  };

  const handleFileUpload = async (e) => {
    const uploadedFile = e.target.files[0];
    if (!uploadedFile) return;

    setFile(uploadedFile);
    setIsUploading(true);

    try {
      // قراءة الملف كنص
      const text = await uploadedFile.text();
      
      // تحليل CSV
      const lines = text.split('\n').filter(line => line.trim() && !line.startsWith('#'));
      
      if (lines.length < 2) {
        throw new Error('الملف فارغ أو لا يحتوي على بيانات');
      }

      // استخراج الهيدر والصفوف
      const headers = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim());
      const rows = lines.slice(1).map(line => {
        const values = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            values.push(current.replace(/^"|"$/g, '').trim());
            current = '';
          } else {
            current += char;
          }
        }
        values.push(current.replace(/^"|"$/g, '').trim());
        return values;
      }).filter(row => row.some(cell => cell));

      const result = {
        headers,
        rows,
        statuses,
        priorities,
      };

      setParsedData(result);

      // تحويل الصفوف إلى كائنات قابلة للتعديل
      const editRows = rows.map((row, idx) => {
        const rowData = {};
        headers.forEach((header, colIdx) => {
          const fieldKey = FIELD_MAPPING[header];
          if (fieldKey) {
            let value = row[colIdx] || '';

            // معالجة الحالة - البحث بالاسم
            if (fieldKey === 'status_id' && value) {
              const status = statuses.find(s => s.name === value);
              rowData[fieldKey] = status ? status.id : statuses[0]?.id || '';
            }
            // معالجة الأولوية - البحث بالاسم
            else if (fieldKey === 'priority_id' && value) {
              const priority = priorities.find(p => p.name === value);
              rowData[fieldKey] = priority ? priority.id : priorities[0]?.id || '';
            }
            // معالجة المسند إليهم - تحويل الإيميلات إلى IDs
            else if (fieldKey === 'assignee_ids' && value) {
              const emails = value.split(',').map(e => e.trim()).filter(e => e);
              const userIds = emails.map(email => {
                const user = allUsers.find(u => u.email === email);
                return user?.id;
              }).filter(id => id);
              rowData[fieldKey] = userIds;
            }
            else {
              rowData[fieldKey] = value;
            }
          }
        });

        // التأكد من وجود قيم افتراضية للحالة والأولوية
        if (!rowData.status_id && statuses.length > 0) {
          rowData.status_id = statuses[0].id;
        }
        if (!rowData.priority_id && priorities.length > 0) {
          rowData.priority_id = priorities[0].id;
        }

        return { ...rowData, _id: idx };
      });

      setEditableRows(editRows);
      toast({ title: "✓ تم تحليل الملف بنجاح" });
    } catch (error) {
      console.error('Error parsing file:', error);
      toast({ title: error.message, variant: "destructive" });
    }

    setIsUploading(false);
  };

  const updateCell = (rowId, field, value) => {
    setEditableRows(prev =>
      prev.map(row => (row._id === rowId ? { ...row, [field]: value } : row))
    );
  };

  const duplicateRow = (rowId) => {
    const rowToDuplicate = editableRows.find(r => r._id === rowId);
    if (!rowToDuplicate) return;
    
    const newRow = { ...rowToDuplicate, _id: Date.now() };
    setEditableRows(prev => [...prev, newRow]);
    toast({ title: "✓ تم نسخ الصف" });
  };

  const deleteRow = (rowId) => {
    setEditableRows(prev => prev.filter(r => r._id !== rowId));
    toast({ title: "✓ تم حذف الصف" });
  };

  const addEmptyRow = () => {
    const newRow = {
      _id: Date.now(),
      title: '',
      description: '',
      task_type: 'individual',
      status_id: statuses[0]?.id || '',
      priority_id: priorities[0]?.id || '',
      assignee_ids: [],
      start_date: '',
      due_date: '',
      estimated_hours: 0,
      progress_percentage: 0,
      location: '',
      link: '',
      tags: '',
    };
    setEditableRows(prev => [...prev, newRow]);
  };

  const validateRow = (row) => {
    const requiredFields = taskSettings?.required_fields || [];
    const errors = [];

    requiredFields.forEach(field => {
      if (!row[field] || (Array.isArray(row[field]) && row[field].length === 0)) {
        errors.push(field);
      }
    });

    return errors;
  };

  const parseArabicDate = (dateStr) => {
    if (!dateStr) return null;
    
    try {
      // إذا كان التاريخ بالصيغة العربية مثل: 2025/01/15 - 09:00:00 ص
      if (dateStr.includes(' - ') && (dateStr.includes('ص') || dateStr.includes('م'))) {
        const [datePart, timePart] = dateStr.split(' - ');
        const [timeStr, period] = timePart.split(' ');
        const [hours, minutes, seconds] = timeStr.split(':').map(Number);
        const [year, month, day] = datePart.split('/').map(Number);
        
        let hour24 = hours;
        if (period === 'م' && hours !== 12) hour24 += 12;
        if (period === 'ص' && hours === 12) hour24 = 0;
        
        const date = new Date(year, month - 1, day, hour24, minutes, seconds);
        return date.toISOString();
      }
      
      // محاولة تحليل التاريخ بشكل عادي
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) {
        throw new Error('تاريخ غير صالح');
      }
      return date.toISOString();
    } catch (error) {
      return null;
    }
  };

  const handleImport = async () => {
    if (editableRows.length === 0) {
      toast({ title: "لا توجد بيانات للاستيراد", variant: "destructive" });
      return;
    }

    // التحقق من الحقول الإجبارية
    const rowsWithErrors = [];
    editableRows.forEach((row, idx) => {
      const errors = validateRow(row);
      if (errors.length > 0) {
        rowsWithErrors.push({ row: idx + 1, errors });
      }
    });

    if (rowsWithErrors.length > 0) {
      toast({
        title: "يوجد أخطاء في البيانات",
        description: `${rowsWithErrors.length} صف يحتوي على حقول إجبارية مفقودة`,
        variant: "destructive",
      });
      return;
    }

    setIsImporting(true);

      try {
        const tasksToCreate = editableRows.map((row, idx) => {
          const startDate = row.start_date ? parseArabicDate(row.start_date) : '';
          const dueDate = row.due_date ? parseArabicDate(row.due_date) : '';

          if (row.start_date && !startDate) {
            throw new Error(`تاريخ البداية في الصف ${idx + 1} غير صالح. استخدم التنسيق: 2025/01/15 - 09:00:00 ص`);
          }
          if (row.due_date && !dueDate) {
            throw new Error(`تاريخ الاستحقاق في الصف ${idx + 1} غير صالح. استخدم التنسيق: 2025/01/20 - 05:00:00 م`);
          }

          const taskData = {
            title: row.title || '',
            description: row.description || '',
            task_type: row.task_type || 'individual',
            status_id: row.status_id,
            priority_id: row.priority_id,
            assigner_id: currentUser?.id,
            start_date: startDate,
            due_date: dueDate,
            estimated_hours: parseInt(row.estimated_hours) || 0,
            progress_percentage: parseInt(row.progress_percentage) || 0,
            location: row.location || '',
            link: row.link || '',
            tags: row.tags ? row.tags.split(',').map(t => t.trim()).filter(t => t) : [],
          };

          // إضافة المسند إليهم فقط إذا كان موجوداً
          if (row.assignee_ids && Array.isArray(row.assignee_ids) && row.assignee_ids.length > 0) {
            taskData.assignee_ids = row.assignee_ids;
          }

          return taskData;
        });

        const response = await base44.functions.invoke('bulkImportTasks', { tasks: tasksToCreate });

        if (response.data?.success) {
          toast({ 
            title: "✓ تم استيراد المهام بنجاح",
            description: `تم استيراد ${response.data.count} مهمة بأرقام متسلسلة`
          });
        } else {
          throw new Error(response.data?.error || 'فشل الاستيراد');
        }

      navigate(createPageUrl("TasksList"));
    } catch (error) {
      console.error('Error importing tasks:', error);
      const errorMessage = error?.response?.data?.message || error?.message || 'حدث خطأ غير معروف';
      toast({ 
        title: "خطأ في الاستيراد", 
        description: errorMessage,
        variant: "destructive" 
      });
    }

    setIsImporting(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6" dir="rtl">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(createPageUrl("TasksList"))}
            >
              <X className="w-5 h-5" />
            </Button>
            <h1 className="text-2xl font-bold text-gray-900">استيراد المهام</h1>
          </div>
        </div>

        {/* Instructions */}
        {!parsedData && (
          <>
            <Card className="p-6 mb-6 bg-blue-50 border-blue-200">
              <div className="flex items-start gap-4">
                <FileSpreadsheet className="w-6 h-6 text-blue-600 shrink-0" />
                <div>
                  <h3 className="font-semibold text-blue-900 mb-2">خطوات الاستيراد:</h3>
                  <ol className="list-decimal list-inside space-y-1 text-sm text-blue-800">
                    <li>قم بتنزيل قالب CSV الجاهز</li>
                    <li>افتح الملف في Excel أو Google Sheets</li>
                    <li>املأ القالب ببيانات المهام الخاصة بك</li>
                    <li>احفظ الملف بصيغة CSV</li>
                    <li>ارفع الملف المعبأ</li>
                    <li>راجع البيانات وعدّلها إن لزم الأمر</li>
                    <li>انقر على "استيراد المهام"</li>
                  </ol>
                </div>
              </div>
            </Card>

            <Card className="p-6 mb-6 bg-gradient-to-br from-teal-50 to-teal-100 border-teal-200">
              <Collapsible open={isColumnOrderOpen} onOpenChange={setIsColumnOrderOpen}>
                <CollapsibleTrigger className="w-full">
                  <div className="flex items-center justify-between gap-4 cursor-pointer hover:opacity-80 transition-opacity">
                    <div className="flex items-center gap-4">
                      <FileSpreadsheet className="w-6 h-6 text-teal-700 shrink-0" />
                      <h3 className="font-semibold text-teal-900 text-right">ترتيب الأعمدة الصحيح (من اليمين إلى اليسار)</h3>
                    </div>
                    {isColumnOrderOpen ? (
                      <ChevronUp className="w-5 h-5 text-teal-700" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-teal-700" />
                    )}
                  </div>
                </CollapsibleTrigger>

                <CollapsibleContent className="mt-4">
                  <div className="space-y-4">
                    {/* أمثلة على أنواع المهام */}
                    <Collapsible>
                      <CollapsibleTrigger className="w-full">
                        <div className="bg-purple-50 border border-purple-200 rounded-lg px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-purple-100 transition-colors">
                          <span className="font-semibold text-purple-900">أمثلة على أنواع المهام</span>
                          <ChevronDown className="w-5 h-5 text-purple-700" />
                        </div>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="mt-2">
                        <div className="bg-white rounded-lg shadow-sm overflow-x-auto">
                          <table className="w-full border-collapse text-sm" dir="rtl">
                            <thead>
                              <tr className="bg-purple-100">
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[150px]">العنوان</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[200px]">الوصف</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[150px]">نوع المهمة</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[120px]">الحالة</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[120px]">الأولوية</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[180px]">تاريخ البداية</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[180px]">تاريخ الاستحقاق</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[120px]">الساعات المقدرة</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[120px]">نسبة الإنجاز</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[150px]">الموقع</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[180px]">الرابط</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[150px]">الوسوم</th>
                              </tr>
                            </thead>
                            <tbody>
                              {TASK_TYPE_OPTIONS.map((taskType, idx) => (
                                <tr key={`tasktype-${idx}`} className="bg-purple-50/30 hover:bg-purple-100/50 transition-colors">
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">مهمة {taskType.label}</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">وصف المهمة</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center">
                                    <div className="flex items-center justify-center gap-2">
                                      <span className="px-2 py-1 bg-purple-200 text-purple-900 rounded font-semibold">{taskType.value}</span>
                                      <span className="text-gray-600">({taskType.label})</span>
                                    </div>
                                  </td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">{statuses[0]?.name || ''}</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">{priorities[0]?.name || ''}</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">2025/01/15 - 09:00:00 ص</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">2025/01/20 - 05:00:00 م</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">8</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">0</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">المكتب</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">https://example.com</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">عاجل</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>

                    {/* أمثلة على الحالات المتاحة */}
                    <Collapsible>
                      <CollapsibleTrigger className="w-full">
                        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-blue-100 transition-colors">
                          <span className="font-semibold text-blue-900">أمثلة على الحالات المتاحة</span>
                          <ChevronDown className="w-5 h-5 text-blue-700" />
                        </div>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="mt-2">
                        <div className="bg-white rounded-lg shadow-sm overflow-x-auto">
                          <table className="w-full border-collapse text-sm" dir="rtl">
                            <thead>
                              <tr className="bg-blue-100">
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[150px]">العنوان</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[200px]">الوصف</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[150px]">نوع المهمة</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[120px]">الحالة</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[120px]">الأولوية</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[180px]">تاريخ البداية</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[180px]">تاريخ الاستحقاق</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[120px]">الساعات المقدرة</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[120px]">نسبة الإنجاز</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[150px]">الموقع</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[180px]">الرابط</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[150px]">الوسوم</th>
                              </tr>
                            </thead>
                            <tbody>
                              {statuses.map((status) => (
                                <tr key={`status-${status.id}`} className="bg-blue-50/30 hover:bg-blue-100/50 transition-colors">
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">مهمة بحالة {status.name}</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">وصف المهمة</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">فردية</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center">
                                    <div className="flex items-center justify-center gap-2">
                                      <div 
                                        className="w-4 h-4 rounded-full border border-gray-300" 
                                        style={{ backgroundColor: status.color }}
                                      />
                                      <span className="font-semibold" style={{ color: status.color }}>{status.name}</span>
                                    </div>
                                  </td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">{priorities[0]?.name || ''}</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">2025/01/15 - 09:00:00 ص</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">2025/01/20 - 05:00:00 م</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">8</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">0</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">المكتب</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">https://example.com</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">عاجل</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>

                    {/* أمثلة على الأولويات المتاحة */}
                    <Collapsible>
                      <CollapsibleTrigger className="w-full">
                        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-amber-100 transition-colors">
                          <span className="font-semibold text-amber-900">أمثلة على الأولويات المتاحة</span>
                          <ChevronDown className="w-5 h-5 text-amber-700" />
                        </div>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="mt-2">
                        <div className="bg-white rounded-lg shadow-sm overflow-x-auto">
                          <table className="w-full border-collapse text-sm" dir="rtl">
                            <thead>
                              <tr className="bg-amber-100">
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[150px]">العنوان</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[200px]">الوصف</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[150px]">نوع المهمة</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[120px]">الحالة</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[120px]">الأولوية</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[180px]">تاريخ البداية</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[180px]">تاريخ الاستحقاق</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[120px]">الساعات المقدرة</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[120px]">نسبة الإنجاز</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[150px]">الموقع</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[180px]">الرابط</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[150px]">الوسوم</th>
                              </tr>
                            </thead>
                            <tbody>
                              {priorities.map((priority) => (
                                <tr key={`priority-${priority.id}`} className="bg-amber-50/30 hover:bg-amber-100/50 transition-colors">
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">مهمة بأولوية {priority.name}</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">وصف المهمة</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">فردية</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">{statuses[0]?.name || ''}</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center">
                                    <div className="flex items-center justify-center gap-2">
                                      <div 
                                        className="w-4 h-4 rounded-full border border-gray-300" 
                                        style={{ backgroundColor: priority.color }}
                                      />
                                      <span className="font-semibold" style={{ color: priority.color }}>{priority.name}</span>
                                    </div>
                                  </td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">2025/01/15 - 09:00:00 ص</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">2025/01/20 - 05:00:00 م</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">8</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">0</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">المكتب</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">https://example.com</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">عاجل</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  </div>

                  <div className="mt-4 space-y-2 text-xs text-teal-800 bg-white rounded-lg p-3">
                    <p><strong>ملاحظات مهمة:</strong></p>
                    <ul className="list-disc list-inside space-y-1 mr-2">
                      <li>يجب أن تكون الأعمدة بنفس الترتيب المذكور أعلاه (من اليمين لليسار)</li>
                      <li><strong>أنواع المهام:</strong> استخدم القيمة بالإنجليزية (individual, multi_parallel, multi_sequential)</li>
                      <li><strong>الحالات المتاحة:</strong> استخدم الاسم بالعربي كما هو موضح بالألوان أعلاه</li>
                      <li><strong>الأولويات المتاحة:</strong> استخدم الاسم بالعربي كما هو موضح بالألوان أعلاه</li>
                      <li><strong>المسند إليهم:</strong> استخدم البريد الإلكتروني وافصل بفاصلة (مثال: user1@example.com, user2@example.com) - اتركه فارغاً للمهام الشخصية</li>
                      <li><strong>تنسيق التاريخ:</strong> 2025/01/15 - 09:00:00 ص</li>
                    </ul>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          </>
        )}

        {/* Actions */}
        <div className="flex gap-4 mb-6">
          <Button
            onClick={handleDownloadTemplate}
            variant="outline"
            className="flex-1 h-24 text-lg border-2 border-teal-200 hover:bg-teal-50"
          >
            <Download className="w-6 h-6 ml-3" />
            تنزيل قالب CSV
          </Button>

          <label className="flex-1">
            <div className="h-24 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-gray-100 transition-colors">
              <Upload className="w-6 h-6 text-gray-500 mb-2" />
              <span className="text-lg font-medium text-gray-700">رفع ملف CSV</span>
              {file && <span className="text-xs text-gray-500 mt-1">{file.name}</span>}
            </div>
            <input
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              className="hidden"
              disabled={isUploading}
            />
          </label>
        </div>

        {isUploading && (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600 mx-auto mb-4"></div>
            <p className="text-gray-600">جاري تحليل الملف...</p>
          </div>
        )}

        {/* Data Table */}
        {parsedData && editableRows.length > 0 && (
          <>
            {/* Column Order Reference */}
            <Card className="p-6 mb-6 bg-gradient-to-br from-teal-50 to-teal-100 border-teal-200">
              <Collapsible open={isColumnOrderOpen} onOpenChange={setIsColumnOrderOpen}>
                <CollapsibleTrigger className="w-full">
                  <div className="flex items-center justify-between gap-4 cursor-pointer hover:opacity-80 transition-opacity">
                    <div className="flex items-center gap-4">
                      <FileSpreadsheet className="w-6 h-6 text-teal-700 shrink-0" />
                      <h3 className="font-semibold text-teal-900 text-right">ترتيب الأعمدة الصحيح (من اليمين إلى اليسار)</h3>
                    </div>
                    {isColumnOrderOpen ? (
                      <ChevronUp className="w-5 h-5 text-teal-700" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-teal-700" />
                    )}
                  </div>
                </CollapsibleTrigger>

                <CollapsibleContent className="mt-4">
                  <div className="space-y-4">
                    {/* أمثلة على أنواع المهام */}
                    <Collapsible>
                      <CollapsibleTrigger className="w-full">
                        <div className="bg-purple-50 border border-purple-200 rounded-lg px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-purple-100 transition-colors">
                          <span className="font-semibold text-purple-900">أمثلة على أنواع المهام</span>
                          <ChevronDown className="w-5 h-5 text-purple-700" />
                        </div>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="mt-2">
                        <div className="bg-white rounded-lg shadow-sm overflow-x-auto">
                          <table className="w-full border-collapse text-sm" dir="rtl">
                            <thead>
                              <tr className="bg-purple-100">
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[150px]">العنوان</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[200px]">الوصف</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[150px]">نوع المهمة</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[120px]">الحالة</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[120px]">الأولوية</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[180px]">تاريخ البداية</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[180px]">تاريخ الاستحقاق</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[120px]">الساعات المقدرة</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[120px]">نسبة الإنجاز</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[150px]">الموقع</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[180px]">الرابط</th>
                                <th className="border border-purple-300 px-3 py-2 text-center font-semibold text-purple-900 min-w-[150px]">الوسوم</th>
                              </tr>
                            </thead>
                            <tbody>
                              {TASK_TYPE_OPTIONS.map((taskType, idx) => (
                                <tr key={`tasktype-${idx}`} className="bg-purple-50/30 hover:bg-purple-100/50 transition-colors">
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">مهمة {taskType.label}</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">وصف المهمة</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center">
                                    <div className="flex items-center justify-center gap-2">
                                      <span className="px-2 py-1 bg-purple-200 text-purple-900 rounded font-semibold">{taskType.value}</span>
                                      <span className="text-gray-600">({taskType.label})</span>
                                    </div>
                                  </td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">{statuses[0]?.name || ''}</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">{priorities[0]?.name || ''}</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">2025/01/15 - 09:00:00 ص</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">2025/01/20 - 05:00:00 م</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">8</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">0</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">المكتب</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">https://example.com</td>
                                  <td className="border border-purple-200 px-3 py-2 text-center text-gray-700">عاجل</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>

                    {/* أمثلة على الحالات المتاحة */}
                    <Collapsible>
                      <CollapsibleTrigger className="w-full">
                        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-blue-100 transition-colors">
                          <span className="font-semibold text-blue-900">أمثلة على الحالات المتاحة</span>
                          <ChevronDown className="w-5 h-5 text-blue-700" />
                        </div>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="mt-2">
                        <div className="bg-white rounded-lg shadow-sm overflow-x-auto">
                          <table className="w-full border-collapse text-sm" dir="rtl">
                            <thead>
                              <tr className="bg-blue-100">
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[150px]">العنوان</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[200px]">الوصف</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[150px]">نوع المهمة</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[120px]">الحالة</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[120px]">الأولوية</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[180px]">تاريخ البداية</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[180px]">تاريخ الاستحقاق</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[120px]">الساعات المقدرة</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[120px]">نسبة الإنجاز</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[150px]">الموقع</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[180px]">الرابط</th>
                                <th className="border border-blue-300 px-3 py-2 text-center font-semibold text-blue-900 min-w-[150px]">الوسوم</th>
                              </tr>
                            </thead>
                            <tbody>
                              {statuses.map((status) => (
                                <tr key={`status-${status.id}`} className="bg-blue-50/30 hover:bg-blue-100/50 transition-colors">
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">مهمة بحالة {status.name}</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">وصف المهمة</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">فردية</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center">
                                    <div className="flex items-center justify-center gap-2">
                                      <div 
                                        className="w-4 h-4 rounded-full border border-gray-300" 
                                        style={{ backgroundColor: status.color }}
                                      />
                                      <span className="font-semibold" style={{ color: status.color }}>{status.name}</span>
                                    </div>
                                  </td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">{priorities[0]?.name || ''}</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">2025/01/15 - 09:00:00 ص</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">2025/01/20 - 05:00:00 م</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">8</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">0</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">المكتب</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">https://example.com</td>
                                  <td className="border border-blue-200 px-3 py-2 text-center text-gray-700">عاجل</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>

                    {/* أمثلة على الأولويات المتاحة */}
                    <Collapsible>
                      <CollapsibleTrigger className="w-full">
                        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-amber-100 transition-colors">
                          <span className="font-semibold text-amber-900">أمثلة على الأولويات المتاحة</span>
                          <ChevronDown className="w-5 h-5 text-amber-700" />
                        </div>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="mt-2">
                        <div className="bg-white rounded-lg shadow-sm overflow-x-auto">
                          <table className="w-full border-collapse text-sm" dir="rtl">
                            <thead>
                              <tr className="bg-amber-100">
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[150px]">العنوان</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[200px]">الوصف</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[150px]">نوع المهمة</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[120px]">الحالة</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[120px]">الأولوية</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[180px]">تاريخ البداية</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[180px]">تاريخ الاستحقاق</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[120px]">الساعات المقدرة</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[120px]">نسبة الإنجاز</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[150px]">الموقع</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[180px]">الرابط</th>
                                <th className="border border-amber-300 px-3 py-2 text-center font-semibold text-amber-900 min-w-[150px]">الوسوم</th>
                              </tr>
                            </thead>
                            <tbody>
                              {priorities.map((priority) => (
                                <tr key={`priority-${priority.id}`} className="bg-amber-50/30 hover:bg-amber-100/50 transition-colors">
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">مهمة بأولوية {priority.name}</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">وصف المهمة</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">فردية</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">{statuses[0]?.name || ''}</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center">
                                    <div className="flex items-center justify-center gap-2">
                                      <div 
                                        className="w-4 h-4 rounded-full border border-gray-300" 
                                        style={{ backgroundColor: priority.color }}
                                      />
                                      <span className="font-semibold" style={{ color: priority.color }}>{priority.name}</span>
                                    </div>
                                  </td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">2025/01/15 - 09:00:00 ص</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">2025/01/20 - 05:00:00 م</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">8</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">0</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">المكتب</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">https://example.com</td>
                                  <td className="border border-amber-200 px-3 py-2 text-center text-gray-700">عاجل</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  </div>

                  <div className="mt-4 space-y-2 text-xs text-teal-800 bg-white rounded-lg p-3">
                    <p><strong>ملاحظات مهمة:</strong></p>
                    <ul className="list-disc list-inside space-y-1 mr-2">
                      <li>يجب أن تكون الأعمدة بنفس الترتيب المذكور أعلاه (من اليمين لليسار)</li>
                      <li><strong>أنواع المهام:</strong> استخدم القيمة بالإنجليزية (individual, multi_parallel, multi_sequential)</li>
                      <li><strong>الحالات المتاحة:</strong> استخدم الاسم بالعربي كما هو موضح بالألوان أعلاه</li>
                      <li><strong>الأولويات المتاحة:</strong> استخدم الاسم بالعربي كما هو موضح بالألوان أعلاه</li>
                      <li><strong>تنسيق التاريخ:</strong> 2025/01/15 - 09:00:00 ص</li>
                    </ul>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </Card>

            <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">مراجعة البيانات ({editableRows.length} صف)</h3>
              <div className="flex gap-2">
                <Button onClick={addEmptyRow} variant="outline" size="sm">
                  <Plus className="w-4 h-4 ml-2" />
                  إضافة صف
                </Button>
                <Button 
                  onClick={handleImport} 
                  disabled={isImporting}
                  className="bg-teal-600 hover:bg-teal-700"
                >
                  {isImporting ? "جاري الاستيراد..." : "استيراد المهام"}
                  <ArrowRight className="w-4 h-4 mr-2" />
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto border rounded-lg">
              <table className="w-full text-sm" dir="rtl">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">العنوان</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">الوصف</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">نوع المهمة</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">الحالة</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">الأولوية</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">المسند إليهم</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">تاريخ البداية</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">تاريخ الاستحقاق</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">الساعات المقدرة</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">نسبة الإنجاز</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">الموقع</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">الرابط</th>
                    <th className="px-3 py-3 text-center border-l font-semibold text-gray-700">الوسوم</th>
                    <th className="px-3 py-3 text-center font-semibold text-gray-700 sticky left-0 bg-gray-50 z-10">الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {editableRows.map((row) => {
                    const errors = validateRow(row);
                    const hasErrors = errors.length > 0;

                    return (
                      <tr key={row._id} className={`border-t hover:bg-gray-50 ${hasErrors ? 'bg-red-50' : ''}`}>
                        <td className="px-2 py-2 border-l">
                          <Input
                            value={row.title || ''}
                            onChange={(e) => updateCell(row._id, 'title', e.target.value)}
                            className="text-center min-w-[200px]"
                            placeholder="عنوان المهمة"
                          />
                        </td>
                        <td className="px-2 py-2 border-l">
                          <Input
                            value={row.description || ''}
                            onChange={(e) => updateCell(row._id, 'description', e.target.value)}
                            className="text-center min-w-[250px]"
                            placeholder="الوصف"
                          />
                        </td>
                        <td className="px-2 py-2 border-l">
                          <Select
                            value={row.task_type || 'individual'}
                            onValueChange={(val) => updateCell(row._id, 'task_type', val)}
                          >
                            <SelectTrigger className="min-w-[150px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent align="end">
                              {TASK_TYPE_OPTIONS.map(opt => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="px-2 py-2 border-l">
                          <Select
                            value={row.status_id}
                            onValueChange={(val) => updateCell(row._id, 'status_id', val)}
                          >
                            <SelectTrigger className="min-w-[150px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent align="end">
                              {statuses.map(status => (
                                <SelectItem key={status.id} value={status.id}>
                                  {status.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="px-2 py-2 border-l">
                          <Select
                            value={row.priority_id}
                            onValueChange={(val) => updateCell(row._id, 'priority_id', val)}
                          >
                            <SelectTrigger className="min-w-[150px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent align="end">
                              {priorities.map(priority => (
                                <SelectItem key={priority.id} value={priority.id}>
                                  {priority.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="px-2 py-2 border-l">
                          <div className="space-y-1">
                            <Button
                              variant="outline"
                              className="w-full min-w-[200px] justify-between text-right"
                              onClick={() => {
                                console.log('Opening dialog for row:', row._id, 'assignee_ids:', row.assignee_ids);
                                setCurrentEditingRowId(row._id);
                                setShowAssigneeDialog(true);
                              }}
                            >
                              <span className="text-right flex-1">
                                {(() => {
                                  console.log('Rendering assignees for row:', row._id, 'assignee_ids:', row.assignee_ids);
                                  if (row.assignee_ids && row.assignee_ids.length > 0) {
                                    const names = row.assignee_ids.map(userId => {
                                      const user = allUsers.find(u => u.id === userId);
                                      console.log('Found user for id:', userId, user);
                                      return user?.display_name || user?.full_name || user?.email || userId;
                                    });
                                    console.log('Names:', names);
                                    return names.slice(0, 2).join(', ') + (row.assignee_ids.length > 2 ? ` +${row.assignee_ids.length - 2}` : '');
                                  }
                                  return 'مهمة شخصية';
                                })()}
                              </span>
                              <ChevronDown className="w-4 h-4 mr-2" />
                            </Button>
                          </div>
                        </td>
                        <td className="px-2 py-2 border-l">
                          <Input
                            type="datetime-local"
                            value={(() => {
                              if (!row.start_date) return '';
                              try {
                                const date = new Date(row.start_date);
                                return isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 16);
                              } catch {
                                return '';
                              }
                            })()}
                            onChange={(e) => updateCell(row._id, 'start_date', e.target.value)}
                            className="text-center min-w-[180px]"
                          />
                        </td>
                        <td className="px-2 py-2 border-l">
                          <Input
                            type="datetime-local"
                            value={(() => {
                              if (!row.due_date) return '';
                              try {
                                const date = new Date(row.due_date);
                                return isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 16);
                              } catch {
                                return '';
                              }
                            })()}
                            onChange={(e) => updateCell(row._id, 'due_date', e.target.value)}
                            className="text-center min-w-[180px]"
                          />
                        </td>
                        <td className="px-2 py-2 border-l">
                          <Input
                            type="number"
                            value={row.estimated_hours || 0}
                            onChange={(e) => updateCell(row._id, 'estimated_hours', e.target.value)}
                            className="text-center min-w-[100px]"
                            min="0"
                          />
                        </td>
                        <td className="px-2 py-2 border-l">
                          <Input
                            type="number"
                            value={row.progress_percentage || 0}
                            onChange={(e) => updateCell(row._id, 'progress_percentage', e.target.value)}
                            className="text-center min-w-[100px]"
                            min="0"
                            max="100"
                          />
                        </td>
                        <td className="px-2 py-2 border-l">
                          <Input
                            value={row.location || ''}
                            onChange={(e) => updateCell(row._id, 'location', e.target.value)}
                            className="text-center min-w-[150px]"
                            placeholder="الموقع"
                          />
                        </td>
                        <td className="px-2 py-2 border-l">
                          <Input
                            value={row.link || ''}
                            onChange={(e) => updateCell(row._id, 'link', e.target.value)}
                            className="text-center min-w-[200px]"
                            placeholder="الرابط"
                          />
                        </td>
                        <td className="px-2 py-2 border-l">
                          <Input
                            value={row.tags || ''}
                            onChange={(e) => updateCell(row._id, 'tags', e.target.value)}
                            className="text-center min-w-[150px]"
                            placeholder="وسم1, وسم2"
                          />
                        </td>
                        <td className="px-2 py-2 text-center sticky left-0 bg-white">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => duplicateRow(row._id)}
                              title="نسخ الصف"
                            >
                              <Copy className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => deleteRow(row._id)}
                              className="text-red-600 hover:bg-red-50"
                              title="حذف الصف"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                        </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Validation Summary */}
            {editableRows.some(row => validateRow(row).length > 0) && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-red-900 mb-2">يوجد صفوف تحتوي على حقول إجبارية مفقودة</p>
                    <div className="space-y-2">
                      {editableRows.map((row, idx) => {
                        const errors = validateRow(row);
                        if (errors.length === 0) return null;
                        return (
                          <div key={row._id} className="text-sm text-red-700 bg-white p-2 rounded border border-red-300">
                            <span className="font-semibold">الصف {idx + 1}:</span> الحقول المفقودة: {errors.map(field => {
                              const fieldLabels = {
                                'title': 'العنوان',
                                'description': 'الوصف',
                                'task_type': 'نوع المهمة',
                                'status_id': 'الحالة',
                                'priority_id': 'الأولوية',
                                'start_date': 'تاريخ البداية',
                                'due_date': 'تاريخ الاستحقاق',
                                'estimated_hours': 'الساعات المقدرة',
                                'progress_percentage': 'نسبة الإنجاز',
                                'location': 'الموقع',
                                'link': 'الرابط',
                                'tags': 'الوسوم',
                              };
                              return fieldLabels[field] || field;
                            }).join(', ')}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
              )}
              </Card>
              </>
              )}

      {/* Assignee Selection Dialog */}
      <AssigneeDialog
        open={showAssigneeDialog}
        onClose={() => {
          setShowAssigneeDialog(false);
          setCurrentEditingRowId(null);
        }}
        currentAssignees={editableRows.find(r => r._id === currentEditingRowId)?.assignee_ids || []}
        allUsers={allUsers}
        onSave={(selectedIds) => {
          console.log('onSave called with:', selectedIds, 'for row:', currentEditingRowId);
          if (currentEditingRowId !== null) {
            const rowId = currentEditingRowId;
            console.log('About to update row:', rowId);

            setEditableRows(prev => {
              console.log('Current rows before update:', prev);
              const updated = prev.map(r => {
                if (r._id === rowId) {
                  console.log('Found matching row, updating assignee_ids from', r.assignee_ids, 'to', selectedIds);
                  return { ...r, assignee_ids: selectedIds };
                }
                return r;
              });
              console.log('Updated rows:', updated);
              return updated;
            });

            toast({ title: "✓ تم تحديث المسند إليهم" });
          }
          setShowAssigneeDialog(false);
          setCurrentEditingRowId(null);
        }}
      />
      </div>
    </div>
  );
}