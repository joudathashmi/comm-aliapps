import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { X } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export default function RecurringFilterSidebar({ 
  isOpen, 
  onClose, 
  filters,
  onFiltersChange,
  requestTypes = [],
  companies = []
}) {
  const [localFilters, setLocalFilters] = useState(filters);

  const handleApply = () => {
    onFiltersChange(localFilters);
    onClose();
  };

  const handleReset = () => {
    const resetFilters = {
      status: "all",
      type: "all",
      recurrencePattern: "all",
      templateType: "all",
      company: "all"
    };
    setLocalFilters(resetFilters);
    onFiltersChange(resetFilters);
  };

  const activeFiltersCount = Object.values(localFilters).filter(v => v !== "all").length;

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 z-40"
        onClick={onClose}
      />

      {/* Sidebar */}
      <div className="fixed top-0 left-0 h-full w-80 bg-white shadow-2xl z-50 flex flex-col" dir="rtl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-lg">تصفية القوالب</h3>
            {activeFiltersCount > 0 && (
              <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                {activeFiltersCount}
              </Badge>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Filters */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* نوع القالب */}
          <div className="space-y-2">
            <Label>نوع الطلب</Label>
            <Select 
              value={localFilters.templateType} 
              onValueChange={(value) => setLocalFilters({...localFilters, templateType: value})}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع الأنواع</SelectItem>
                <SelectItem value="fixed">ثابت</SelectItem>
                <SelectItem value="variable">متغير</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* الحالة */}
          <div className="space-y-2">
            <Label>الحالة</Label>
            <Select 
              value={localFilters.status} 
              onValueChange={(value) => setLocalFilters({...localFilters, status: value})}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع الحالات</SelectItem>
                <SelectItem value="active">نشط</SelectItem>
                <SelectItem value="inactive">متوقف</SelectItem>
                <SelectItem value="completed">مكتمل</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* نوع الطلب */}
          <div className="space-y-2">
            <Label>نوع الطلب</Label>
            <Select 
              value={localFilters.type} 
              onValueChange={(value) => setLocalFilters({...localFilters, type: value})}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع الأنواع</SelectItem>
                {requestTypes.map(type => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.type_name_ar}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* نمط التكرار */}
          <div className="space-y-2">
            <Label>نمط التكرار</Label>
            <Select 
              value={localFilters.recurrencePattern} 
              onValueChange={(value) => setLocalFilters({...localFilters, recurrencePattern: value})}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع الأنماط</SelectItem>
                <SelectItem value="minutely">دقائقي</SelectItem>
                <SelectItem value="hourly">ساعي</SelectItem>
                <SelectItem value="daily">يومي</SelectItem>
                <SelectItem value="weekly">أسبوعي</SelectItem>
                <SelectItem value="monthly">شهري</SelectItem>
                <SelectItem value="yearly">سنوي</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* الشركة */}
          <div className="space-y-2">
            <Label>الشركة</Label>
            <Select 
              value={localFilters.company} 
              onValueChange={(value) => setLocalFilters({...localFilters, company: value})}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع الشركات</SelectItem>
                {companies.map(company => (
                  <SelectItem key={company.id} value={company.id}>
                    {company.company_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t bg-gray-50 space-y-2">
          <Button
            onClick={handleApply}
            className="w-full btn-primary text-white"
          >
            تطبيق التصفية
          </Button>
          <Button
            onClick={handleReset}
            variant="outline"
            className="w-full"
          >
            إعادة تعيين
          </Button>
        </div>
      </div>
    </>
  );
}