import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import { Save, Hash, Navigation, Clock, ListChecks, BarChart2, MessageSquare, Trophy, Plus, Trash2, GripVertical, Star, Settings } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const TABS = [
  { key: "general",      label: "عام",                    icon: Settings },
  { key: "numbering",    label: "ترقيم المهام",           icon: Hash },
  { key: "redirect",     label: "التوجيه بعد الحفظ",      icon: Navigation },
  { key: "due_date",     label: "عداد الاستحقاق الذكي",   icon: Clock },
  { key: "required",     label: "الحقول الإجبارية",       icon: ListChecks },
  { key: "workload",     label: "إعدادات ضغط العمل",      icon: BarChart2 },
  { key: "completion_rating", label: "تقييم مدة الإنجاز", icon: Trophy },
  { key: "quality_rating",   label: "تقييم جودة الإنجاز", icon: Star },
  { key: "sms_template",     label: "نصوص الإشعارات",     icon: MessageSquare },
];

const DEFAULT_RATING_LEVELS = [
  { label: "ممتاز", min_percentage: 100, color: "#16a34a", icon: "⚡" },
  { label: "جيد",   min_percentage: 80,  color: "#2563eb", icon: "✅" },
  { label: "مقبول", min_percentage: 50,  color: "#ea580c", icon: "⚠️" },
  { label: "ضعيف",  min_percentage: 0,   color: "#dc2626", icon: "🔴" },
];

const availableFields = [
  { key: "description",         label: "الوصف" },
  { key: "task_type",           label: "نوع المهمة" },
  { key: "status_id",           label: "الحالة" },
  { key: "priority_id",         label: "الأولوية" },
  { key: "assignee_ids",        label: "المسند إليهم" },
  { key: "start_date",          label: "تاريخ البداية" },
  { key: "due_date",            label: "تاريخ الاستحقاق" },
  { key: "estimated_hours",     label: "الساعات المقدرة" },
  { key: "progress_percentage", label: "نسبة الإنجاز" },
  { key: "location",            label: "الموقع" },
  { key: "link",                label: "الرابط" },
  { key: "tags",                label: "الوسوم" },
  { key: "attachments",         label: "المرفقات" },
];

export default function TaskGeneralTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("general");

  const [formData, setFormData] = useState({
    task_number_prefix: "T",
    task_number_digits: 5,
    meeting_number_prefix: "M",
    meeting_number_digits: 5,
    redirect_after_create: "task_details",
    redirect_after_edit: "task_details",
    allow_past_start_date: false,
    due_date_green_threshold: 66,
    due_date_orange_threshold: 33,
    due_date_green_color: "#16a34a",
    due_date_orange_color: "#ea580c",
    due_date_red_color: "#dc2626",
    required_fields: [],
    workload_low_threshold: 50,
    workload_high_threshold: 80,
    task_sms_template: "مرحباً {{assignee_name}}، تم إسناد مهمة جديدة إليك.\nرقم المهمة: {{task_number}}\nالعنوان: {{task_title}}",
    completion_rating_levels: DEFAULT_RATING_LEVELS,
    quality_rating_enabled: false,
    quality_rating_required: false,
    quality_rating_levels: [
      { label: "ممتاز",    value: 5, color: "#16a34a", icon: "⭐⭐⭐⭐⭐" },
      { label: "جيد جداً", value: 4, color: "#2563eb", icon: "⭐⭐⭐⭐" },
      { label: "جيد",      value: 3, color: "#0891b2", icon: "⭐⭐⭐" },
      { label: "مقبول",    value: 2, color: "#ea580c", icon: "⭐⭐" },
      { label: "ضعيف",     value: 1, color: "#dc2626", icon: "⭐" },
    ],
  });

  const { data: settings, isLoading } = useQuery({
    queryKey: ["task-settings"],
    queryFn: async () => {
      const data = await base44.entities.TaskSettings.list();
      if (data.length > 0) {
        setFormData({
          task_number_prefix: data[0].task_number_prefix || "T",
          task_number_digits: data[0].task_number_digits || 5,
          meeting_number_prefix: data[0].meeting_number_prefix || "M",
          meeting_number_digits: data[0].meeting_number_digits || 5,
          redirect_after_create: data[0].redirect_after_create || "task_details",
          redirect_after_edit: data[0].redirect_after_edit || "task_details",
          allow_past_start_date: data[0].allow_past_start_date ?? false,
          due_date_green_threshold: data[0].due_date_green_threshold || 66,
          due_date_orange_threshold: data[0].due_date_orange_threshold || 33,
          due_date_green_color: data[0].due_date_green_color || "#16a34a",
          due_date_orange_color: data[0].due_date_orange_color || "#ea580c",
          due_date_red_color: data[0].due_date_red_color || "#dc2626",
          required_fields: data[0].required_fields || [],
          workload_low_threshold: data[0].workload_low_threshold ?? 50,
          workload_high_threshold: data[0].workload_high_threshold ?? 80,
          task_sms_template: data[0].task_sms_template || "مرحباً {{assignee_name}}، تم إسناد مهمة جديدة إليك.\nرقم المهمة: {{task_number}}\nالعنوان: {{task_title}}",
          completion_rating_levels: data[0].completion_rating_levels || DEFAULT_RATING_LEVELS,
          quality_rating_enabled: data[0].quality_rating_enabled ?? false,
          quality_rating_required: data[0].quality_rating_required ?? false,
          quality_rating_levels: data[0].quality_rating_levels || [
            { label: "ممتاز",    value: 5, color: "#16a34a", icon: "⭐⭐⭐⭐⭐" },
            { label: "جيد جداً", value: 4, color: "#2563eb", icon: "⭐⭐⭐⭐" },
            { label: "جيد",      value: 3, color: "#0891b2", icon: "⭐⭐⭐" },
            { label: "مقبول",    value: 2, color: "#ea580c", icon: "⭐⭐" },
            { label: "ضعيف",     value: 1, color: "#dc2626", icon: "⭐" },
          ],
        });
        return data[0];
      }
      return null;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      if (settings?.id) {
        return await base44.entities.TaskSettings.update(settings.id, data);
      } else {
        return await base44.entities.TaskSettings.create(data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task-settings"] });
      toast({ title: "✓ تم حفظ الإعدادات بنجاح" });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.task_number_prefix) {
      toast({ title: "❌ يرجى إدخال البادئة", variant: "destructive" });
      return;
    }
    saveMutation.mutate(formData);
  };

  const update = (field, value) => setFormData((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h2 className="text-xl font-bold text-gray-900">الإعدادات العامة للمهام</h2>
        <p className="text-gray-500 text-sm">تكوين الإعدادات العامة لنظام المهام</p>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1 border-b border-gray-200">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors border-b-2 -mb-px ${
              activeTab === key
                ? "border-teal-600 text-teal-700 bg-teal-50"
                : "border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        <Card className="shadow-lg border-none">
          <CardContent className="p-6 space-y-6">

            {/* عام */}
            {activeTab === "general" && (
              <div className="space-y-6">
                <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <Settings className="w-5 h-5 text-teal-600" />
                  الإعدادات العامة
                </h3>

                {/* السماح بتاريخ بداية في الماضي */}
                <div className="bg-white border border-gray-200 rounded-xl p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-800">السماح بتاريخ بداية في الماضي</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {formData.allow_past_start_date
                          ? "مفعّل — يمكن اختيار تاريخ بداية قبل الوقت الحالي عند إنشاء مهمة جديدة"
                          : "معطّل — لا يُسمح بتاريخ بداية قبل الوقت الحالي عند إنشاء مهمة جديدة"}
                      </p>
                    </div>
                    <Switch
                      checked={formData.allow_past_start_date}
                      onCheckedChange={(val) => update("allow_past_start_date", val)}
                      style={{ backgroundColor: formData.allow_past_start_date ? '#0d9488' : '#d1d5db' }}
                    />
                  </div>
                  <div className="mt-3 bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-xs text-blue-800">
                      <strong>ملاحظة:</strong> هذا الإعداد يؤثر فقط عند <strong>إنشاء مهمة جديدة</strong>. عند التعديل، يُسمح دائماً بأي تاريخ.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ترقيم المهام */}
            {activeTab === "numbering" && (
              <div className="space-y-6">
                <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <Hash className="w-5 h-5 text-teal-600" />
                  إعدادات ترقيم المهام
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label className="text-sm font-medium">البادئة (Prefix)</Label>
                    <Input
                      value={formData.task_number_prefix}
                      onChange={(e) => update("task_number_prefix", e.target.value)}
                      placeholder="مثال: T أو TASK"
                      className="mt-2"
                      maxLength={10}
                    />
                    <p className="text-xs text-gray-500 mt-1">البادئة التي ستظهر في بداية رقم المهمة (مثل: T-00001)</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">عدد الأرقام</Label>
                    <Input
                      type="number"
                      value={formData.task_number_digits}
                      onChange={(e) => update("task_number_digits", parseInt(e.target.value) || 5)}
                      min="3"
                      max="10"
                      className="mt-2"
                    />
                    <p className="text-xs text-gray-500 mt-1">عدد الأرقام في رقم المهمة (من 3 إلى 10 أرقام)</p>
                  </div>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm font-medium text-blue-900 mb-2">معاينة الترقيم:</p>
                  <p className="text-lg font-mono text-blue-700">
                    {formData.task_number_prefix}-{String(1).padStart(formData.task_number_digits, "0")}
                  </p>
                  <p className="text-xs text-blue-600 mt-2">
                    مثال: {formData.task_number_prefix}-{String(123).padStart(formData.task_number_digits, "0")}
                  </p>
                </div>

                {/* ترقيم الاجتماعات */}
                <div className="border-t border-gray-200 pt-6">
                  <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2 mb-4">
                    <Hash className="w-4 h-4 text-purple-600" />
                    إعدادات ترقيم الاجتماعات
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <Label className="text-sm font-medium">البادئة (Prefix)</Label>
                      <Input
                        value={formData.meeting_number_prefix}
                        onChange={(e) => update("meeting_number_prefix", e.target.value)}
                        placeholder="مثال: M أو MTG"
                        className="mt-2"
                        maxLength={10}
                      />
                      <p className="text-xs text-gray-500 mt-1">البادئة التي ستظهر في بداية رقم الاجتماع (مثل: M-00001)</p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium">عدد الأرقام</Label>
                      <Input
                        type="number"
                        value={formData.meeting_number_digits}
                        onChange={(e) => update("meeting_number_digits", parseInt(e.target.value) || 5)}
                        min="3"
                        max="10"
                        className="mt-2"
                      />
                      <p className="text-xs text-gray-500 mt-1">عدد الأرقام في رقم الاجتماع (من 3 إلى 10 أرقام)</p>
                    </div>
                  </div>
                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mt-4">
                    <p className="text-sm font-medium text-purple-900 mb-2">معاينة ترقيم الاجتماعات:</p>
                    <p className="text-lg font-mono text-purple-700">
                      {formData.meeting_number_prefix}-{String(1).padStart(formData.meeting_number_digits, "0")}
                    </p>
                    <p className="text-xs text-purple-600 mt-2">
                      مثال: {formData.meeting_number_prefix}-{String(123).padStart(formData.meeting_number_digits, "0")}
                    </p>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mt-3">
                    <p className="text-xs text-amber-800">
                      <strong>ملاحظة:</strong> عند إنشاء سجل بتصنيف <strong>"اجتماع"</strong> سيأخذ ترقيم الاجتماعات المستقل، بينما تصنيف <strong>"مهمة"</strong> يأخذ ترقيم المهام.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* التوجيه بعد الحفظ */}
            {activeTab === "redirect" && (
              <div className="space-y-6">
                <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <Navigation className="w-5 h-5 text-teal-600" />
                  إعدادات التوجيه بعد الحفظ
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label className="text-sm font-medium">بعد إنشاء مهمة جديدة</Label>
                    <Select
                      value={formData.redirect_after_create}
                      onValueChange={(value) => update("redirect_after_create", value)}
                    >
                      <SelectTrigger className="mt-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="task_details">البقاء في صفحة المهمة</SelectItem>
                        <SelectItem value="task_list">العودة إلى قائمة المهام</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-gray-500 mt-1">يحدد إلى أين سيتم التوجيه بعد إنشاء مهمة جديدة</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">بعد تعديل مهمة</Label>
                    <Select
                      value={formData.redirect_after_edit}
                      onValueChange={(value) => update("redirect_after_edit", value)}
                    >
                      <SelectTrigger className="mt-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="task_details">البقاء في صفحة المهمة</SelectItem>
                        <SelectItem value="task_list">العودة إلى قائمة المهام</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-gray-500 mt-1">يحدد إلى أين سيتم التوجيه بعد تعديل مهمة موجودة</p>
                  </div>
                </div>

              </div>
            )}

            {/* عداد الاستحقاق الذكي */}
            {activeTab === "due_date" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-teal-600" />
                    إعدادات عداد الاستحقاق الذكي
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">تحكم في ألوان ونسب العرض لحالة تاريخ الاستحقاق</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label className="text-sm font-medium">نسبة اللون الأخضر (%)</Label>
                    <Input
                      type="number"
                      value={formData.due_date_green_threshold}
                      onChange={(e) => update("due_date_green_threshold", parseInt(e.target.value) || 66)}
                      min="0" max="100" className="mt-2"
                    />
                    <p className="text-xs text-gray-500 mt-1">عندما يكون الوقت المتبقي أكثر من هذه النسبة (افتراضي: 66%)</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">لون الحالة الآمنة</Label>
                    <div className="flex gap-2 mt-2">
                      <Input type="color" value={formData.due_date_green_color}
                        onChange={(e) => update("due_date_green_color", e.target.value)}
                        className="w-16 h-10 p-1 cursor-pointer" />
                      <Input type="text" value={formData.due_date_green_color}
                        onChange={(e) => update("due_date_green_color", e.target.value)}
                        className="flex-1" placeholder="#16a34a" />
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">نسبة اللون البرتقالي (%)</Label>
                    <Input
                      type="number"
                      value={formData.due_date_orange_threshold}
                      onChange={(e) => update("due_date_orange_threshold", parseInt(e.target.value) || 33)}
                      min="0" max="100" className="mt-2"
                    />
                    <p className="text-xs text-gray-500 mt-1">عندما يكون الوقت المتبقي بين هذه النسبة والنسبة الخضراء (افتراضي: 33%)</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">لون الحالة التحذيرية</Label>
                    <div className="flex gap-2 mt-2">
                      <Input type="color" value={formData.due_date_orange_color}
                        onChange={(e) => update("due_date_orange_color", e.target.value)}
                        className="w-16 h-10 p-1 cursor-pointer" />
                      <Input type="text" value={formData.due_date_orange_color}
                        onChange={(e) => update("due_date_orange_color", e.target.value)}
                        className="flex-1" placeholder="#ea580c" />
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <Label className="text-sm font-medium">لون الحالة الحرجة/المتأخرة</Label>
                    <div className="flex gap-2 mt-2">
                      <Input type="color" value={formData.due_date_red_color}
                        onChange={(e) => update("due_date_red_color", e.target.value)}
                        className="w-16 h-10 p-1 cursor-pointer" />
                      <Input type="text" value={formData.due_date_red_color}
                        onChange={(e) => update("due_date_red_color", e.target.value)}
                        className="flex-1" placeholder="#dc2626" />
                    </div>
                    <p className="text-xs text-gray-500 mt-1">للمهام المتأخرة أو التي يقل الوقت المتبقي لها عن النسبة التحذيرية</p>
                  </div>
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-sm font-medium text-gray-900 mb-3">معاينة الألوان:</p>
                  <div className="flex gap-4 flex-wrap">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded border-2"
                        style={{ backgroundColor: formData.due_date_green_color, borderColor: formData.due_date_green_color }}></div>
                      <span className="text-sm text-gray-700">حالة آمنة ({formData.due_date_green_threshold}%+)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded border-2"
                        style={{ backgroundColor: formData.due_date_orange_color, borderColor: formData.due_date_orange_color }}></div>
                      <span className="text-sm text-gray-700">حالة تحذيرية ({formData.due_date_orange_threshold}%-{formData.due_date_green_threshold}%)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded border-2"
                        style={{ backgroundColor: formData.due_date_red_color, borderColor: formData.due_date_red_color }}></div>
                      <span className="text-sm text-gray-700">حالة حرجة (&lt;{formData.due_date_orange_threshold}%) أو متأخر</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* الحقول الإجبارية */}
            {activeTab === "required" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                      <ListChecks className="w-5 h-5 text-teal-600" />
                      الحقول الإجبارية
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">حدد الحقول التي يجب ملؤها عند إنشاء أو تعديل المهام</p>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm"
                      onClick={() => update("required_fields", availableFields.map(f => f.key))}
                      className="text-teal-600 hover:text-teal-700">
                      تحديد الكل
                    </Button>
                    <Button type="button" variant="outline" size="sm"
                      onClick={() => update("required_fields", [])}
                      className="text-red-600 hover:text-red-700">
                      إلغاء التحديد
                    </Button>
                  </div>
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {availableFields.map((field) => (
                      <div key={field.key} className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          id={`field-${field.key}`}
                          checked={formData.required_fields.includes(field.key)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              update("required_fields", [...formData.required_fields, field.key]);
                            } else {
                              update("required_fields", formData.required_fields.filter(f => f !== field.key));
                            }
                          }}
                          className="w-5 h-5 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                        />
                        <label htmlFor={`field-${field.key}`} className="text-sm font-medium text-gray-700 cursor-pointer">
                          {field.label}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-sm text-blue-800">
                    <strong>ملاحظة:</strong> الحقول المحددة ستكون إجبارية عند إنشاء أو تعديل المهام.
                  </p>
                </div>
              </div>
            )}

            {/* إعدادات ضغط العمل */}
            {activeTab === "workload" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                    <BarChart2 className="w-5 h-5 text-teal-600" />
                    إعدادات ضغط العمل
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">تحديد نسب الساعات المستخدمة من إجمالي ساعات الدوام لتصنيف مستوى ضغط العمل</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label className="text-sm font-medium">حد الضغط الخفيف / المتوسط (%)</Label>
                    <Input
                      type="number"
                      value={formData.workload_low_threshold}
                      onChange={(e) => update("workload_low_threshold", parseInt(e.target.value) || 50)}
                      min="0" max="100" className="mt-2"
                    />
                    <p className="text-xs text-gray-500 mt-1">أقل من هذه النسبة = خفيف، أكثر منها = متوسط (افتراضي: 50%)</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">حد الضغط المتوسط / المرتفع (%)</Label>
                    <Input
                      type="number"
                      value={formData.workload_high_threshold}
                      onChange={(e) => update("workload_high_threshold", parseInt(e.target.value) || 80)}
                      min="0" max="100" className="mt-2"
                    />
                    <p className="text-xs text-gray-500 mt-1">أكثر من هذه النسبة = مرتفع (افتراضي: 80%)</p>
                  </div>
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-sm font-medium text-gray-900 mb-3">معاينة التصنيف:</p>
                  <div className="flex flex-wrap gap-4">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full bg-green-500"></div>
                      <span className="text-sm text-gray-700">خفيف: أقل من {formData.workload_low_threshold}% من ساعات الدوام</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full bg-yellow-500"></div>
                      <span className="text-sm text-gray-700">متوسط: {formData.workload_low_threshold}% - {formData.workload_high_threshold}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full bg-red-500"></div>
                      <span className="text-sm text-gray-700">مرتفع: أكثر من {formData.workload_high_threshold}%</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* تقييم مدة الإنجاز */}
            {activeTab === "completion_rating" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-teal-600" />
                    إعدادات تقييم مدة الإنجاز
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">
                    يُحسب التقييم بالمعادلة: <strong>(الساعات المقدرة ÷ الساعات الفعلية) × 100</strong> — كلما ارتفعت النسبة كان الأداء أفضل
                  </p>
                </div>

                {/* جدول المستويات مع السحب والإفلات */}
                <div className="border border-gray-200 rounded-xl overflow-hidden">
                  <table className="w-full text-sm" dir="rtl">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200">
                        <th className="px-2 py-3 text-center font-semibold text-gray-700 border-l border-gray-200 w-10">ترتيب</th>
                        <th className="px-4 py-3 text-right font-semibold text-gray-700 border-l border-gray-200">المسمى</th>
                        <th className="px-4 py-3 text-center font-semibold text-gray-700 border-l border-gray-200">الحد الأدنى للنسبة %</th>
                        <th className="px-4 py-3 text-center font-semibold text-gray-700 border-l border-gray-200">اللون</th>
                        <th className="px-4 py-3 text-center font-semibold text-gray-700 border-l border-gray-200">الأيقونة</th>
                        <th className="px-4 py-3 text-center font-semibold text-gray-700">حذف</th>
                      </tr>
                    </thead>
                    <DragDropContext onDragEnd={(result) => {
                      if (!result.destination) return;
                      const items = Array.from(formData.completion_rating_levels);
                      const [moved] = items.splice(result.source.index, 1);
                      items.splice(result.destination.index, 0, moved);
                      update("completion_rating_levels", items);
                    }}>
                      <Droppable droppableId="rating-levels">
                        {(provided) => (
                          <tbody ref={provided.innerRef} {...provided.droppableProps}>
                            {(formData.completion_rating_levels || []).map((level, idx) => (
                              <Draggable key={idx} draggableId={`level-${idx}`} index={idx}>
                                {(provided, snapshot) => (
                                  <tr
                                    ref={provided.innerRef}
                                    {...provided.draggableProps}
                                    className={`border-b border-gray-100 ${snapshot.isDragging ? "bg-teal-50 shadow-lg" : "hover:bg-gray-50"}`}
                                  >
                                    <td className="px-2 py-3 text-center border-l border-gray-200">
                                      <div {...provided.dragHandleProps} className="flex items-center justify-center cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600">
                                        <GripVertical className="w-5 h-5" />
                                      </div>
                                    </td>
                                    <td className="px-4 py-3 border-l border-gray-200">
                                      <Input
                                        value={level.label}
                                        onChange={(e) => {
                                          const updated = [...formData.completion_rating_levels];
                                          updated[idx] = { ...updated[idx], label: e.target.value };
                                          update("completion_rating_levels", updated);
                                        }}
                                        className="h-8 text-sm"
                                      />
                                    </td>
                                    <td className="px-4 py-3 border-l border-gray-200">
                                      <Input
                                        type="number"
                                        min="0"
                                        max="999"
                                        value={level.min_percentage}
                                        onChange={(e) => {
                                          const updated = [...formData.completion_rating_levels];
                                          updated[idx] = { ...updated[idx], min_percentage: parseInt(e.target.value) || 0 };
                                          update("completion_rating_levels", updated);
                                        }}
                                        className="h-8 text-sm text-center"
                                      />
                                    </td>
                                    <td className="px-4 py-3 border-l border-gray-200">
                                      <div className="flex items-center gap-2 justify-center">
                                        <input
                                          type="color"
                                          value={level.color}
                                          onChange={(e) => {
                                            const updated = [...formData.completion_rating_levels];
                                            updated[idx] = { ...updated[idx], color: e.target.value };
                                            update("completion_rating_levels", updated);
                                          }}
                                          className="w-10 h-8 p-1 rounded cursor-pointer border border-gray-200"
                                        />
                                        <Input
                                          value={level.color}
                                          onChange={(e) => {
                                            const updated = [...formData.completion_rating_levels];
                                            updated[idx] = { ...updated[idx], color: e.target.value };
                                            update("completion_rating_levels", updated);
                                          }}
                                          className="h-8 text-xs w-24"
                                          placeholder="#16a34a"
                                        />
                                      </div>
                                    </td>
                                    <td className="px-4 py-3 border-l border-gray-200">
                                      <Input
                                        value={level.icon}
                                        onChange={(e) => {
                                          const updated = [...formData.completion_rating_levels];
                                          updated[idx] = { ...updated[idx], icon: e.target.value };
                                          update("completion_rating_levels", updated);
                                        }}
                                        className="h-8 text-sm text-center w-16 mx-auto"
                                        maxLength={4}
                                      />
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = formData.completion_rating_levels.filter((_, i) => i !== idx);
                                          update("completion_rating_levels", updated);
                                        }}
                                        className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </td>
                                  </tr>
                                )}
                              </Draggable>
                            ))}
                            {provided.placeholder}
                          </tbody>
                        )}
                      </Droppable>
                    </DragDropContext>
                  </table>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const updated = [...(formData.completion_rating_levels || []), { label: "مستوى جديد", min_percentage: 0, color: "#6b7280", icon: "📌" }];
                    update("completion_rating_levels", updated);
                  }}
                  className="flex items-center gap-2 px-4 py-2 border border-dashed border-teal-400 text-teal-600 rounded-lg hover:bg-teal-50 text-sm"
                >
                  <Plus className="w-4 h-4" />
                  إضافة مستوى جديد
                </button>

                {/* معاينة */}
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                  <p className="text-sm font-semibold text-gray-700 mb-3">معاينة التقييمات:</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {(formData.completion_rating_levels || [])
                      .slice()
                      .sort((a, b) => b.min_percentage - a.min_percentage)
                      .map((level, idx) => (
                        <div key={idx} className="rounded-lg p-3 text-center border-2"
                          style={{ backgroundColor: level.color + "15", borderColor: level.color }}>
                          <div className="text-2xl mb-1">{level.icon}</div>
                          <div className="font-bold text-sm" style={{ color: level.color }}>{level.label}</div>
                          <div className="text-xs text-gray-500 mt-1">من {level.min_percentage}%</div>
                        </div>
                      ))}
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-sm text-blue-800">
                    <strong>ملاحظة:</strong> المستويات مرتبة تنازلياً تلقائياً. المستوى الذي تنطبق عليه النسبة الأعلى هو الذي يُطبق.
                  </p>
                </div>
              </div>
            )}

            {/* تقييم جودة الإنجاز */}
            {activeTab === "quality_rating" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                    <Star className="w-5 h-5 text-teal-600" />
                    إعدادات تقييم جودة الإنجاز
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">تقييم يدوي من منشئ المهمة بعد اكتمالها — يقيس جودة التنفيذ بشكل موضوعي</p>
                </div>

                {/* تفعيل / تعطيل */}
                <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-5">
                  {/* تفعيل الخاصية */}
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-800">تفعيل تقييم جودة الإنجاز</p>
                      <p className="text-xs text-gray-500 mt-0.5">عند التفعيل يظهر خيار التقييم لمنشئ المهمة بعد اكتمالها</p>
                    </div>
                    <Switch
                      checked={formData.quality_rating_enabled}
                      onCheckedChange={(val) => update("quality_rating_enabled", val)}
                      style={{ backgroundColor: formData.quality_rating_enabled ? '#0d9488' : '#d1d5db' }}
                    />
                  </div>

                  {/* إجباري / اختياري — يظهر فقط عند التفعيل */}
                  {formData.quality_rating_enabled && (
                    <div className="border-t border-gray-100 pt-5 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-gray-800">التقييم إجباري</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {formData.quality_rating_required
                            ? "لا يمكن إغلاق المهمة بدون تقييم الجودة"
                            : "التقييم اختياري — يمكن إغلاق المهمة بدونه"}
                        </p>
                      </div>
                      <Switch
                        checked={formData.quality_rating_required}
                        onCheckedChange={(val) => update("quality_rating_required", val)}
                        style={{ backgroundColor: formData.quality_rating_required ? '#f97316' : '#d1d5db' }}
                      />
                    </div>
                  )}
                </div>

                {/* مستويات الجودة — تظهر فقط عند التفعيل */}
                {formData.quality_rating_enabled && (
                  <>
                    <div className="border border-gray-200 rounded-xl overflow-hidden">
                      <table className="w-full text-sm" dir="rtl">
                        <thead>
                          <tr className="bg-gray-50 border-b border-gray-200">
                            <th className="px-2 py-3 text-center font-semibold text-gray-700 border-l border-gray-200 w-10">ترتيب</th>
                            <th className="px-4 py-3 text-right font-semibold text-gray-700 border-l border-gray-200">المسمى</th>
                            <th className="px-4 py-3 text-center font-semibold text-gray-700 border-l border-gray-200">القيمة</th>
                            <th className="px-4 py-3 text-center font-semibold text-gray-700 border-l border-gray-200">اللون</th>
                            <th className="px-4 py-3 text-center font-semibold text-gray-700 border-l border-gray-200">الأيقونة</th>
                            <th className="px-4 py-3 text-center font-semibold text-gray-700 border-l border-gray-200">السبب إجباري</th>
                            <th className="px-4 py-3 text-center font-semibold text-gray-700">حذف</th>
                          </tr>
                        </thead>
                        <DragDropContext onDragEnd={(result) => {
                          if (!result.destination) return;
                          const items = Array.from(formData.quality_rating_levels);
                          const [moved] = items.splice(result.source.index, 1);
                          items.splice(result.destination.index, 0, moved);
                          update("quality_rating_levels", items);
                        }}>
                          <Droppable droppableId="quality-levels">
                            {(provided) => (
                              <tbody ref={provided.innerRef} {...provided.droppableProps}>
                                {(formData.quality_rating_levels || []).map((level, idx) => (
                                  <Draggable key={idx} draggableId={`qlevel-${idx}`} index={idx}>
                                    {(provided, snapshot) => (
                                      <tr
                                        ref={provided.innerRef}
                                        {...provided.draggableProps}
                                        className={`border-b border-gray-100 ${snapshot.isDragging ? "bg-teal-50 shadow-lg" : "hover:bg-gray-50"}`}
                                      >
                                        <td className="px-2 py-3 text-center border-l border-gray-200">
                                          <div {...provided.dragHandleProps} className="flex items-center justify-center cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600">
                                            <GripVertical className="w-5 h-5" />
                                          </div>
                                        </td>
                                        <td className="px-4 py-3 border-l border-gray-200">
                                          <Input value={level.label} onChange={(e) => {
                                            const updated = [...formData.quality_rating_levels];
                                            updated[idx] = { ...updated[idx], label: e.target.value };
                                            update("quality_rating_levels", updated);
                                          }} className="h-8 text-sm" />
                                        </td>
                                        <td className="px-4 py-3 border-l border-gray-200">
                                          <Input type="number" min="1" max="100" value={level.value} onChange={(e) => {
                                            const updated = [...formData.quality_rating_levels];
                                            updated[idx] = { ...updated[idx], value: parseInt(e.target.value) || 1 };
                                            update("quality_rating_levels", updated);
                                          }} className="h-8 text-sm text-center" />
                                        </td>
                                        <td className="px-4 py-3 border-l border-gray-200">
                                          <div className="flex items-center gap-2 justify-center">
                                            <input type="color" value={level.color} onChange={(e) => {
                                              const updated = [...formData.quality_rating_levels];
                                              updated[idx] = { ...updated[idx], color: e.target.value };
                                              update("quality_rating_levels", updated);
                                            }} className="w-10 h-8 p-1 rounded cursor-pointer border border-gray-200" />
                                            <Input value={level.color} onChange={(e) => {
                                              const updated = [...formData.quality_rating_levels];
                                              updated[idx] = { ...updated[idx], color: e.target.value };
                                              update("quality_rating_levels", updated);
                                            }} className="h-8 text-xs w-24" placeholder="#16a34a" />
                                          </div>
                                        </td>
                                        <td className="px-4 py-3 border-l border-gray-200">
                                          <Input value={level.icon} onChange={(e) => {
                                            const updated = [...formData.quality_rating_levels];
                                            updated[idx] = { ...updated[idx], icon: e.target.value };
                                            update("quality_rating_levels", updated);
                                          }} className="h-8 text-sm text-center w-20 mx-auto" />
                                        </td>
                                        <td className="px-4 py-3 text-center border-l border-gray-200">
                                          <Switch
                                            checked={level.require_reason || false}
                                            onCheckedChange={(val) => {
                                              const updated = [...formData.quality_rating_levels];
                                              updated[idx] = { ...updated[idx], require_reason: val };
                                              update("quality_rating_levels", updated);
                                            }}
                                            style={{ backgroundColor: level.require_reason ? '#f97316' : '#d1d5db' }}
                                          />
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                          <button type="button" onClick={() => {
                                            update("quality_rating_levels", formData.quality_rating_levels.filter((_, i) => i !== idx));
                                          }} className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50">
                                            <Trash2 className="w-4 h-4" />
                                          </button>
                                        </td>
                                      </tr>
                                    )}
                                  </Draggable>
                                ))}
                                {provided.placeholder}
                              </tbody>
                            )}
                          </Droppable>
                        </DragDropContext>
                      </table>
                    </div>

                    <button type="button"
                      onClick={() => update("quality_rating_levels", [...(formData.quality_rating_levels || []), { label: "مستوى جديد", value: 1, color: "#6b7280", icon: "⭐" }])}
                      className="flex items-center gap-2 px-4 py-2 border border-dashed border-teal-400 text-teal-600 rounded-lg hover:bg-teal-50 text-sm"
                    >
                      <Plus className="w-4 h-4" />
                      إضافة مستوى جديد
                    </button>

                    {/* معاينة */}
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                      <p className="text-sm font-semibold text-gray-700 mb-3">معاينة المستويات:</p>
                      <div className="flex flex-wrap gap-3">
                        {(formData.quality_rating_levels || []).map((level, idx) => (
                          <div key={idx} className="rounded-lg px-4 py-2 border-2 text-center min-w-[80px]"
                            style={{ backgroundColor: level.color + "15", borderColor: level.color }}>
                            <div className="text-lg">{level.icon}</div>
                            <div className="text-xs font-bold mt-1" style={{ color: level.color }}>{level.label}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* نصوص الإشعارات */}
            {activeTab === "sms_template" && (
              <div className="space-y-4">
                {/* كارد نص رسالة الإسناد */}
                <div className="border border-gray-200 rounded-xl bg-white shadow-sm overflow-hidden">
                  {/* رأس الكارد */}
                  <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-start justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900">إشعار إسناد المهمة</h3>
                      <p className="text-xs text-gray-500 mt-0.5">الرسالة التي تُرسل للمستخدم عند إسناد مهمة إليه</p>
                    </div>
                    <MessageSquare className="w-5 h-5 text-teal-500 mt-0.5" />
                  </div>

                  {/* محتوى الكارد */}
                  <div className="px-6 py-5 space-y-4">
                    {/* حقل النص */}
                    <div>
                      <Label className="text-xs font-medium text-gray-600 mb-1 block">نص الرسالة</Label>
                      <Textarea
                        value={formData.task_sms_template}
                        onChange={(e) => update("task_sms_template", e.target.value)}
                        rows={4}
                        className="text-sm font-mono resize-none border-gray-200 focus:border-teal-400"
                        placeholder="أدخل نص الرسالة..."
                        dir="rtl"
                      />
                    </div>

                    {/* المتغيرات المتاحة */}
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                      <p className="text-xs font-semibold text-gray-700 mb-2">المتغيرات المتاحة:</p>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { var: "{{assignee_name}}", desc: "اسم المُسند إليه" },
                          { var: "{{task_number}}", desc: "رقم المهمة" },
                          { var: "{{task_title}}", desc: "عنوان المهمة" },
                        ].map(({ var: v, desc }) => (
                          <button
                            key={v}
                            type="button"
                            title={`انقر للنسخ - ${desc}`}
                            onClick={() => {
                              update("task_sms_template", formData.task_sms_template + v);
                            }}
                            className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-md px-3 py-1.5 hover:border-teal-400 hover:bg-teal-50 transition-colors cursor-pointer"
                          >
                            <code className="text-xs font-mono text-teal-700">{v}</code>
                            <span className="text-xs text-gray-500">{desc}</span>
                          </button>
                        ))}
                      </div>
                      <p className="text-xs text-gray-400 mt-2">انقر على أي متغير لإضافته إلى نص الرسالة</p>
                    </div>

                    {/* معاينة الرسالة */}
                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      <div className="px-3 py-2 bg-gray-50 border-b border-gray-200">
                        <p className="text-xs font-semibold text-gray-600">معاينة الرسالة:</p>
                      </div>
                      <div className="px-4 py-3 bg-white">
                        <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                          {formData.task_sms_template
                            .replace(/\{\{assignee_name\}\}/g, "محمد أحمد")
                            .replace(/\{\{task_number\}\}/g, "T-00123")
                            .replace(/\{\{task_title\}\}/g, "مراجعة التقرير الشهري")}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

          </CardContent>
        </Card>

        <div className="flex justify-end pt-4">
          <Button
            type="submit"
            disabled={saveMutation.isPending || isLoading}
            className="bg-teal-600 hover:bg-teal-700"
          >
            <Save className="w-4 h-4 ml-2" />
            {saveMutation.isPending ? "جاري الحفظ..." : "حفظ الإعدادات"}
          </Button>
        </div>
      </form>
    </div>
  );
}