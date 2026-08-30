import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { X, Filter, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function ReportFilterSidebar({ 
  isOpen, 
  onClose, 
  filters, 
  onApplyFilters,
  users = [],
  requestTypes = [],
  companies = []
}) {
  const [localFilters, setLocalFilters] = useState(filters);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const handleApply = () => {
    onApplyFilters(localFilters);
    onClose();
  };

  const handleReset = () => {
    const resetFilters = {
      dateFrom: "",
      dateTo: "",
      selectedUsers: [],
      statuses: [],
      timeStatuses: [],
      requestTypes: [],
      companies: [],
      requestSources: [],
      levels: [],
      amountFrom: "",
      amountTo: "",
      onlyDelayed: false,
      considerWorkingHours: true
    };
    setLocalFilters(resetFilters);
    onApplyFilters(resetFilters);
  };

  const toggleStatus = (status) => {
    setLocalFilters(prev => ({
      ...prev,
      statuses: prev.statuses.includes(status)
        ? prev.statuses.filter(s => s !== status)
        : [...prev.statuses, status]
    }));
  };

  const toggleUser = (userId) => {
    setLocalFilters(prev => ({
      ...prev,
      selectedUsers: prev.selectedUsers.includes(userId)
        ? prev.selectedUsers.filter(id => id !== userId)
        : [...prev.selectedUsers, userId]
    }));
  };

  const toggleRequestType = (typeId) => {
    setLocalFilters(prev => ({
      ...prev,
      requestTypes: prev.requestTypes.includes(typeId)
        ? prev.requestTypes.filter(id => id !== typeId)
        : [...prev.requestTypes, typeId]
    }));
  };

  const toggleCompany = (companyId) => {
    setLocalFilters(prev => ({
      ...prev,
      companies: prev.companies.includes(companyId)
        ? prev.companies.filter(id => id !== companyId)
        : [...prev.companies, companyId]
    }));
  };

  const toggleTimeStatus = (timeStatus) => {
    setLocalFilters(prev => ({
      ...prev,
      timeStatuses: prev.timeStatuses?.includes(timeStatus)
        ? prev.timeStatuses.filter(s => s !== timeStatus)
        : [...(prev.timeStatuses || []), timeStatus]
    }));
  };

  const toggleRequestSource = (source) => {
    setLocalFilters(prev => ({
      ...prev,
      requestSources: prev.requestSources?.includes(source)
        ? prev.requestSources.filter(s => s !== source)
        : [...(prev.requestSources || []), source]
    }));
  };

  const toggleLevel = (level) => {
    setLocalFilters(prev => ({
      ...prev,
      levels: prev.levels?.includes(level)
        ? prev.levels.filter(l => l !== level)
        : [...(prev.levels || []), level]
    }));
  };

  const statusOptions = [
    { value: 'pending', label: 'قيد الانتظار', color: 'bg-amber-100 text-amber-800' },
    { value: 'awaiting_arrival', label: 'بإنتظار الوصول', color: 'bg-gray-100 text-gray-800' },
    { value: 'approved', label: 'معتمد', color: 'bg-green-100 text-green-800' },
    { value: 'rejected', label: 'مرفوض', color: 'bg-red-100 text-red-800' }
  ];

  const timeStatusOptions = [
    { value: 'in_progress', label: 'جاري', color: 'bg-gray-100 text-gray-800' },
    { value: 'on_time', label: 'في الوقت', color: 'bg-green-100 text-green-800' },
    { value: 'delayed', label: 'متأخر', color: 'bg-red-100 text-red-800' },
    { value: 'delayed_exception', label: 'متأخر مستثنى', color: 'bg-orange-100 text-orange-800' }
  ];

  return (
    <>
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40"
          onClick={onClose}
        />
      )}
      
      <div 
        className={`fixed left-0 top-0 h-full w-96 bg-white shadow-2xl z-50 transform transition-transform duration-300 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        dir="rtl"
      >
        <div className="h-full flex flex-col">
          <div className="p-6 border-b bg-gradient-to-r from-blue-50 to-white">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-blue-600" />
                <h2 className="text-xl font-bold text-gray-900">تصفية متقدمة</h2>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
            <p className="text-sm text-gray-600">اختر معايير التصفية للتقرير</p>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Date Range */}
            <div className="space-y-3">
              <Label className="text-base font-semibold text-gray-900">نطاق التاريخ</Label>
              <div className="grid gap-3">
                <div>
                  <Label className="text-sm text-gray-600">من تاريخ</Label>
                  <Input
                    type="date"
                    value={localFilters.dateFrom}
                    onChange={(e) => setLocalFilters(prev => ({ ...prev, dateFrom: e.target.value }))}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm text-gray-600">إلى تاريخ</Label>
                  <Input
                    type="date"
                    value={localFilters.dateTo}
                    onChange={(e) => setLocalFilters(prev => ({ ...prev, dateTo: e.target.value }))}
                    className="mt-1"
                  />
                </div>
              </div>
            </div>

            {/* Users */}
            <div className="space-y-3">
              <Label className="text-base font-semibold text-gray-900">
                المعتمدون ({localFilters.selectedUsers.length})
              </Label>
              <div className="max-h-48 overflow-y-auto border rounded-lg p-3 space-y-2 bg-gray-50">
                {users.map(user => (
                  <div key={user.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`user_${user.id}`}
                      checked={localFilters.selectedUsers.includes(user.id)}
                      onChange={() => toggleUser(user.id)}
                      className="w-4 h-4 text-blue-600 rounded"
                    />
                    <label htmlFor={`user_${user.id}`} className="text-sm cursor-pointer flex-1">
                      {user.display_name || user.full_name || user.email}
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {/* Status */}
            <div className="space-y-3">
              <Label className="text-base font-semibold text-gray-900">
                حالة الاعتماد ({localFilters.statuses.length})
              </Label>
              <div className="space-y-2">
                {statusOptions.map(status => (
                  <div key={status.value} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`status_${status.value}`}
                      checked={localFilters.statuses.includes(status.value)}
                      onChange={() => toggleStatus(status.value)}
                      className="w-4 h-4 text-blue-600 rounded"
                    />
                    <label htmlFor={`status_${status.value}`} className="cursor-pointer flex-1">
                      <Badge className={status.color}>{status.label}</Badge>
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {/* Time Status */}
            <div className="space-y-3">
              <Label className="text-base font-semibold text-gray-900">
                الحالة الزمنية ({(localFilters.timeStatuses || []).length})
              </Label>
              <div className="space-y-2">
                {timeStatusOptions.map(timeStatus => (
                  <div key={timeStatus.value} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`time_status_${timeStatus.value}`}
                      checked={(localFilters.timeStatuses || []).includes(timeStatus.value)}
                      onChange={() => toggleTimeStatus(timeStatus.value)}
                      className="w-4 h-4 text-blue-600 rounded"
                    />
                    <label htmlFor={`time_status_${timeStatus.value}`} className="cursor-pointer flex-1">
                      <Badge className={timeStatus.color}>{timeStatus.label}</Badge>
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {/* Request Types */}
            {requestTypes.length > 0 && (
              <div className="space-y-3">
                <Label className="text-base font-semibold text-gray-900">
                  أنواع الطلبات ({localFilters.requestTypes.length})
                </Label>
                <div className="max-h-48 overflow-y-auto border rounded-lg p-3 space-y-2 bg-gray-50">
                  {requestTypes.map(type => (
                    <div key={type.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`type_${type.id}`}
                        checked={localFilters.requestTypes.includes(type.id)}
                        onChange={() => toggleRequestType(type.id)}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <label htmlFor={`type_${type.id}`} className="text-sm cursor-pointer flex-1">
                        {type.type_name_ar}
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Companies */}
            {companies.length > 0 && (
              <div className="space-y-3">
                <Label className="text-base font-semibold text-gray-900">
                  الشركات ({localFilters.companies.length})
                </Label>
                <div className="max-h-48 overflow-y-auto border rounded-lg p-3 space-y-2 bg-gray-50">
                  {companies.map(company => (
                    <div key={company.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`company_${company.id}`}
                        checked={localFilters.companies.includes(company.id)}
                        onChange={() => toggleCompany(company.id)}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <label htmlFor={`company_${company.id}`} className="text-sm cursor-pointer flex-1">
                        {company.company_name}
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Request Source */}
            <div className="space-y-3">
              <Label className="text-base font-semibold text-gray-900">
                مصدر الطلب ({(localFilters.requestSources || []).length})
              </Label>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="source_manual"
                    checked={(localFilters.requestSources || []).includes('manual')}
                    onChange={() => toggleRequestSource('manual')}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <label htmlFor="source_manual" className="cursor-pointer flex-1">
                    <Badge className="bg-gray-100 text-gray-800">✍️ يدوي</Badge>
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="source_automated"
                    checked={(localFilters.requestSources || []).includes('automated')}
                    onChange={() => toggleRequestSource('automated')}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <label htmlFor="source_automated" className="cursor-pointer flex-1">
                    <Badge className="bg-blue-100 text-blue-800">🔄 آلي</Badge>
                  </label>
                </div>
              </div>
            </div>

            {/* Levels */}
            <div className="space-y-3">
              <Label className="text-base font-semibold text-gray-900">
                المستوى ({(localFilters.levels || []).length})
              </Label>
              <div className="max-h-48 overflow-y-auto border rounded-lg p-3 space-y-2 bg-gray-50">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="level_confirmation"
                    checked={(localFilters.levels || []).includes('confirmation')}
                    onChange={() => toggleLevel('confirmation')}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <label htmlFor="level_confirmation" className="text-sm cursor-pointer flex-1">
                    <Badge className="bg-purple-100 text-purple-800">مرحلة التأكيد</Badge>
                  </label>
                </div>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(level => (
                  <div key={level} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`level_${level}`}
                      checked={(localFilters.levels || []).includes(level)}
                      onChange={() => toggleLevel(level)}
                      className="w-4 h-4 text-blue-600 rounded"
                    />
                    <label htmlFor={`level_${level}`} className="text-sm cursor-pointer flex-1">
                      المستوى {level}
                    </label>
                  </div>
                ))}
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="level_invoice"
                    checked={(localFilters.levels || []).includes('invoice_upload')}
                    onChange={() => toggleLevel('invoice_upload')}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <label htmlFor="level_invoice" className="text-sm cursor-pointer flex-1">
                    <Badge className="bg-teal-100 text-teal-800">رفع الفاتورة النهائية</Badge>
                  </label>
                </div>
              </div>
            </div>

            {/* Amount Range */}
            <div className="space-y-3">
              <Label className="text-base font-semibold text-gray-900">نطاق المبلغ</Label>
              <div className="grid gap-3">
                <div>
                  <Label className="text-sm text-gray-600">من مبلغ</Label>
                  <Input
                    type="number"
                    value={localFilters.amountFrom}
                    onChange={(e) => setLocalFilters(prev => ({ ...prev, amountFrom: e.target.value }))}
                    placeholder="0"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm text-gray-600">إلى مبلغ</Label>
                  <Input
                    type="number"
                    value={localFilters.amountTo}
                    onChange={(e) => setLocalFilters(prev => ({ ...prev, amountTo: e.target.value }))}
                    placeholder="999999"
                    className="mt-1"
                  />
                </div>
              </div>
            </div>

            {/* Consider Working Hours */}
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <input
                  type="checkbox"
                  id="consider_working_hours"
                  checked={localFilters.considerWorkingHours !== false}
                  onChange={(e) => setLocalFilters(prev => ({ ...prev, considerWorkingHours: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded"
                />
                <label htmlFor="consider_working_hours" className="text-sm cursor-pointer flex-1">
                  <div className="flex items-center gap-2 font-medium">
                    <Clock className="w-4 h-4 text-blue-600" />
                    احتساب أوقات العمل فقط
                  </div>
                  <p className="text-xs text-gray-600 mt-1">
                    حساب التأخير ضمن ساعات الدوام الرسمية للموظف
                  </p>
                </label>
              </div>
            </div>
          </div>

          <div className="p-6 border-t bg-gray-50 space-y-3">
            <Button
              onClick={handleApply}
              className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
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
      </div>
    </>
  );
}