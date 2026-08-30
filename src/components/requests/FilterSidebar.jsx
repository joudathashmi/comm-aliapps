import React, { useState, useEffect } from "react";
import { X, Filter, Calendar, User, DollarSign, FileText, Building2, Paperclip, CheckCircle, Clock, UserCheck, ChevronsUpDown, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { getUserDisplayName } from "../utils/userHelpers";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export default function FilterSidebar({ isOpen, onClose, filters, onApplyFilters, requestTypes, companies, users, approvalSettings }) {
  const [localFilters, setLocalFilters] = useState(filters);
  const [openCreatorCombobox, setOpenCreatorCombobox] = useState(false);
  const [openApproverCombobox, setOpenApproverCombobox] = useState(false);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const statusOptions = [
    { value: "draft", label: "مسودة" },
    { value: "returned_for_edit", label: "مُعادة للتعديل" },
    { value: "pending", label: "قيد الاعتماد" },
    { value: "financially_executed", label: "بإنتظار التنفيذ المالي" },
    { value: "accounting_recorded", label: "بإنتظار التقييد المحاسبي" },
    { value: "completed", label: "مكتمل" },
    { value: "rejected", label: "مرفوض" },
    { value: "cancelled", label: "ملغي" }
  ];

  const amountOperators = [
    { value: "gt", label: "أكبر من" },
    { value: "lt", label: "أصغر من" },
    { value: "eq", label: "يساوي" },
    { value: "gte", label: "أكبر من أو يساوي" },
    { value: "lte", label: "أصغر من أو يساوي" },
    { value: "between", label: "بين" }
  ];

  const handleApply = () => {
    onApplyFilters(localFilters);
    onClose();
  };

  const handleReset = () => {
    const emptyFilters = {
      dateFrom: "",
      dateTo: "",
      creator: "",
      approverAtLevel: "",
      approverUser: "",
      statuses: [],
      amountOperator: "",
      amountValue: "",
      amountValueTo: "",
      requestType: "",
      company: "",
      hasAttachments: null,
      financiallyExecuted: null,
      accountingRecorded: null,
      overdueApprovals: false,
      assignedToMe: false
    };
    setLocalFilters(emptyFilters);
    onApplyFilters(emptyFilters);
  };

  const handleStatusToggle = (status) => {
    setLocalFilters(prev => ({
      ...prev,
      statuses: prev.statuses.includes(status)
        ? prev.statuses.filter(s => s !== status)
        : [...prev.statuses, status]
    }));
  };

  const activeFiltersCount = Object.values(localFilters).filter(v => {
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'boolean') return v;
    return v !== "" && v !== null;
  }).length;

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
      <div className="fixed left-0 top-0 h-full w-96 bg-white shadow-2xl z-50 overflow-y-auto" dir="rtl">
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6 shadow-lg z-10">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <Filter className="w-6 h-6" />
              <h2 className="text-xl font-bold">تصفية الطلبات</h2>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} className="text-white hover:bg-white/20">
              <X className="w-5 h-5" />
            </Button>
          </div>
          {activeFiltersCount > 0 && (
            <Badge className="bg-white text-blue-700">
              {activeFiltersCount} فلتر نشط
            </Badge>
          )}
        </div>

        <div className="p-6 space-y-6">
          {/* التاريخ */}
          <div className="space-y-3">
            <Label className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <Calendar className="w-4 h-4" />
              نطاق التاريخ
            </Label>
            <div className="space-y-2">
              <div>
                <Label className="text-sm text-gray-600">من تاريخ</Label>
                <Input
                  type="date"
                  value={localFilters.dateFrom}
                  onChange={(e) => setLocalFilters({ ...localFilters, dateFrom: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-sm text-gray-600">إلى تاريخ</Label>
                <Input
                  type="date"
                  value={localFilters.dateTo}
                  onChange={(e) => setLocalFilters({ ...localFilters, dateTo: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* منشئ الطلب */}
          <div className="space-y-3">
            <Label className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <User className="w-4 h-4" />
              منشئ الطلب
            </Label>
            <Popover open={openCreatorCombobox} onOpenChange={setOpenCreatorCombobox}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={openCreatorCombobox}
                  className="w-full justify-between"
                >
                  {localFilters.creator && localFilters.creator !== "all"
                    ? (() => {
                        const selectedUser = users.find((u) => u.email === localFilters.creator);
                        if (selectedUser?.employee_number) {
                          return `${selectedUser.employee_number} - ${getUserDisplayName(selectedUser)}`;
                        }
                        return getUserDisplayName(selectedUser);
                      })()
                    : "اختر المنشئ..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[350px] p-0" align="start">
                <Command>
                  <CommandInput placeholder="بحث بالرقم الوظيفي أو الاسم..." />
                  <CommandList>
                    <CommandEmpty>لا توجد نتائج</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="all"
                        onSelect={() => {
                          setLocalFilters({ ...localFilters, creator: "all" });
                          setOpenCreatorCombobox(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "ml-2 h-4 w-4",
                            localFilters.creator === "all" ? "opacity-100" : "opacity-0"
                          )}
                        />
                        الكل
                      </CommandItem>
                      {users.map((user) => (
                        <CommandItem
                          key={user.id}
                          value={`${user.employee_number || ''} ${getUserDisplayName(user)} ${user.email}`}
                          onSelect={() => {
                            setLocalFilters({ ...localFilters, creator: user.email });
                            setOpenCreatorCombobox(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "ml-2 h-4 w-4",
                              localFilters.creator === user.email ? "opacity-100" : "opacity-0"
                            )}
                          />
                          {user.employee_number ? `${user.employee_number} - ${getUserDisplayName(user)}` : getUserDisplayName(user)}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <Separator />

          {/* موظف في مستوى اعتماد */}
          <div className="space-y-3">
            <Label className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <CheckCircle className="w-4 h-4" />
              موظف في مستوى اعتماد محدد
            </Label>
            <div className="space-y-2">
              <div>
                <Label className="text-sm text-gray-600">المستوى</Label>
                <Select 
                  value={localFilters.approverAtLevel} 
                  onValueChange={(value) => setLocalFilters({ ...localFilters, approverAtLevel: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="اختر المستوى..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">الكل</SelectItem>
                    {Array.from(new Set(approvalSettings.map(s => s.level))).sort().map(level => (
                      <SelectItem key={level} value={level.toString()}>
                        المستوى {level}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {localFilters.approverAtLevel && localFilters.approverAtLevel !== "all" && (
                <div>
                  <Label className="text-sm text-gray-600">المعتمد</Label>
                  <Popover open={openApproverCombobox} onOpenChange={setOpenApproverCombobox}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={openApproverCombobox}
                        className="w-full justify-between"
                      >
                        {localFilters.approverUser && localFilters.approverUser !== "all"
                          ? (() => {
                              const selectedUser = users.find((u) => u.email === localFilters.approverUser);
                              if (selectedUser?.employee_number) {
                                return `${selectedUser.employee_number} - ${getUserDisplayName(selectedUser)}`;
                              }
                              return getUserDisplayName(selectedUser);
                            })()
                          : "اختر المعتمد..."}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[350px] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="بحث بالرقم الوظيفي أو الاسم..." />
                        <CommandList>
                          <CommandEmpty>لا توجد نتائج</CommandEmpty>
                          <CommandGroup>
                            <CommandItem
                              value="all"
                              onSelect={() => {
                                setLocalFilters({ ...localFilters, approverUser: "all" });
                                setOpenApproverCombobox(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "ml-2 h-4 w-4",
                                  localFilters.approverUser === "all" ? "opacity-100" : "opacity-0"
                                )}
                              />
                              الكل
                            </CommandItem>
                            {users.map((user) => (
                              <CommandItem
                                key={user.id}
                                value={`${user.employee_number || ''} ${getUserDisplayName(user)} ${user.email}`}
                                onSelect={() => {
                                  setLocalFilters({ ...localFilters, approverUser: user.email });
                                  setOpenApproverCombobox(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "ml-2 h-4 w-4",
                                    localFilters.approverUser === user.email ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                {user.employee_number ? `${user.employee_number} - ${getUserDisplayName(user)}` : getUserDisplayName(user)}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* الحالة */}
          <div className="space-y-3">
            <Label className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <CheckCircle className="w-4 h-4" />
              الحالة
            </Label>
            <div className="space-y-2">
              {statusOptions.map((status) => (
                <div key={status.value} className="flex items-center gap-2">
                  <Checkbox
                    id={`status-${status.value}`}
                    checked={localFilters.statuses.includes(status.value)}
                    onCheckedChange={() => handleStatusToggle(status.value)}
                  />
                  <label htmlFor={`status-${status.value}`} className="text-sm cursor-pointer">
                    {status.label}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* المبلغ */}
          <div className="space-y-3">
            <Label className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <DollarSign className="w-4 h-4" />
              المبلغ
            </Label>
            <div className="space-y-2">
              <Select 
                value={localFilters.amountOperator} 
                onValueChange={(value) => setLocalFilters({ ...localFilters, amountOperator: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="اختر العملية..." />
                </SelectTrigger>
                <SelectContent>
                  {amountOperators.map((op) => (
                    <SelectItem key={op.value} value={op.value}>
                      {op.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {localFilters.amountOperator && (
                <>
                  <Input
                    type="number"
                    placeholder="المبلغ"
                    value={localFilters.amountValue}
                    onChange={(e) => setLocalFilters({ ...localFilters, amountValue: e.target.value })}
                  />
                  {localFilters.amountOperator === "between" && (
                    <Input
                      type="number"
                      placeholder="إلى المبلغ"
                      value={localFilters.amountValueTo}
                      onChange={(e) => setLocalFilters({ ...localFilters, amountValueTo: e.target.value })}
                    />
                  )}
                </>
              )}
            </div>
          </div>

          <Separator />

          {/* نوع الطلب */}
          <div className="space-y-3">
            <Label className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <FileText className="w-4 h-4" />
              نوع الطلب
            </Label>
            <Select value={localFilters.requestType} onValueChange={(value) => setLocalFilters({ ...localFilters, requestType: value })}>
              <SelectTrigger>
                <SelectValue placeholder="اختر النوع..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">الكل</SelectItem>
                {requestTypes.filter(t => t.is_active !== false).map((type) => (
                  <SelectItem key={type.id} value={type.type_key}>
                    {type.type_name_ar}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Separator />

          {/* الشركة */}
          {companies.length > 0 && (
            <>
              <div className="space-y-3">
                <Label className="flex items-center gap-2 text-base font-semibold text-gray-900">
                  <Building2 className="w-4 h-4" />
                  الشركة
                </Label>
                <Select value={localFilters.company} onValueChange={(value) => setLocalFilters({ ...localFilters, company: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="اختر الشركة..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">الكل</SelectItem>
                    {companies.map((company) => (
                      <SelectItem key={company.id} value={company.id}>
                        {company.company_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Separator />
            </>
          )}

          {/* خيارات إضافية */}
          <div className="space-y-3">
            <Label className="text-base font-semibold text-gray-900">خيارات إضافية</Label>
            
            <div className="flex items-center gap-2">
              <Checkbox
                id="assigned-to-me"
                checked={localFilters.assignedToMe}
                onCheckedChange={(checked) => setLocalFilters({ ...localFilters, assignedToMe: checked })}
              />
              <label htmlFor="assigned-to-me" className="text-sm cursor-pointer flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-600" />
                <span className="font-medium">الطلبات المسندة لي</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="has-attachments"
                checked={localFilters.hasAttachments === true}
                onCheckedChange={(checked) => setLocalFilters({ ...localFilters, hasAttachments: checked ? true : null })}
              />
              <label htmlFor="has-attachments" className="text-sm cursor-pointer flex items-center gap-2">
                <Paperclip className="w-4 h-4" />
                يحتوي على مرفقات
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="financially-executed"
                checked={localFilters.financiallyExecuted === true}
                onCheckedChange={(checked) => setLocalFilters({ ...localFilters, financiallyExecuted: checked ? true : null })}
              />
              <label htmlFor="financially-executed" className="text-sm cursor-pointer flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                تم التنفيذ المالي
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="accounting-recorded"
                checked={localFilters.accountingRecorded === true}
                onCheckedChange={(checked) => setLocalFilters({ ...localFilters, accountingRecorded: checked ? true : null })}
              />
              <label htmlFor="accounting-recorded" className="text-sm cursor-pointer flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                تم التقييد المحاسبي
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="overdue-approvals"
                checked={localFilters.overdueApprovals}
                onCheckedChange={(checked) => setLocalFilters({ ...localFilters, overdueApprovals: checked })}
              />
              <label htmlFor="overdue-approvals" className="text-sm cursor-pointer flex items-center gap-2">
                <Clock className="w-4 h-4 text-red-500" />
                موافقات متأخرة
              </label>
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-white border-t p-4 shadow-lg">
          <div className="flex gap-3">
            <Button onClick={handleReset} variant="outline" className="flex-1">
              إعادة تعيين
            </Button>
            <Button onClick={handleApply} className="flex-1 bg-blue-600 hover:bg-blue-700">
              تطبيق الفلاتر
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}