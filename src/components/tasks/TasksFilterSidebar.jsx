import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X, RotateCcw } from "lucide-react";

export default function TasksFilterSidebar({
  isOpen,
  onClose,
  filters,
  onFiltersChange,
  taskStatuses = [],
  taskPriorities = [],
  users = [],
}) {
  const updateFilter = (key, value) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const resetFilters = () => {
    onFiltersChange({
      statuses: [],
      priorities: [],
      assigneeId: "all",
      assignerId: "all",
      createdDateFrom: "",
      createdDateTo: "",
      startDateFrom: "",
      startDateTo: "",
      dueDateFrom: "",
      dueDateTo: "",
      taskType: "all",
      taskClassification: "all",
      hasAttachments: "all",
    });
  };

  const activeFiltersCount = [
    filters.statuses?.length > 0,
    filters.priorities?.length > 0,
    filters.assigneeId !== "all",
    filters.assignerId !== "all",
    filters.createdDateFrom,
    filters.createdDateTo,
    filters.startDateFrom,
    filters.startDateTo,
    filters.dueDateFrom,
    filters.dueDateTo,
    filters.taskType !== "all",
    filters.taskClassification !== "all",
    filters.hasAttachments !== "all",
  ].filter(Boolean).length;

  const toggleStatus = (statusId) => {
    updateFilter("statuses", statusId === "all" ? [] : [statusId]);
  };

  const togglePriority = (priorityId) => {
    updateFilter("priorities", priorityId === "all" ? [] : [priorityId]);
  };

  const taskTypes = [
    { value: "individual", label: "فردية" },
    { value: "multi_parallel", label: "متعددة متوازية" },
    { value: "multi_sequential", label: "متعددة متسلسلة" },
  ];

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="left" className="w-[380px] overflow-y-auto" dir="rtl">
        <SheetHeader className="border-b pb-4">
          <div className="flex items-center justify-between">
            <SheetTitle className="flex items-center gap-2">
              فلترة المهام
              {activeFiltersCount > 0 && (
                <Badge className="bg-teal-500">{activeFiltersCount}</Badge>
              )}
            </SheetTitle>
          </div>
        </SheetHeader>

        <div className="space-y-6 py-6">
          {/* الحالات */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">الحالة</Label>
            <Select
              value={filters.statuses?.length > 0 ? filters.statuses[0] : "all"}
              onValueChange={(value) => toggleStatus(value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="جميع الحالات" />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">جميع الحالات</SelectItem>
                {taskStatuses.filter((s) => s.is_active).map((status) => (
                  <SelectItem key={status.id} value={status.id}>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: status.color }} />
                      {status.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* الأولوية */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">الأولوية</Label>
            <Select
              value={filters.priorities?.length > 0 ? filters.priorities[0] : "all"}
              onValueChange={(value) => togglePriority(value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="جميع الأولويات" />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">جميع الأولويات</SelectItem>
                {taskPriorities.filter((p) => p.is_active).map((priority) => (
                  <SelectItem key={priority.id} value={priority.id}>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: priority.color }} />
                      {priority.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* نوع المهمة */}
           <div className="space-y-3">
             <Label className="text-sm font-semibold">نوع المهمة</Label>
             <Select
               value={filters.taskType || "all"}
               onValueChange={(value) => updateFilter("taskType", value)}
             >
               <SelectTrigger>
                 <SelectValue placeholder="جميع الأنواع" />
               </SelectTrigger>
               <SelectContent align="end">
                 <SelectItem value="all">جميع الأنواع</SelectItem>
                 {taskTypes.map((type) => (
                   <SelectItem key={type.value} value={type.value}>
                     {type.label}
                   </SelectItem>
                 ))}
               </SelectContent>
             </Select>
           </div>

           {/* التصنيف */}
           <div className="space-y-3">
             <Label className="text-sm font-semibold">التصنيف</Label>
             <Select
               value={filters.taskClassification || "all"}
               onValueChange={(value) => updateFilter("taskClassification", value)}
             >
               <SelectTrigger>
                 <SelectValue placeholder="جميع التصنيفات" />
               </SelectTrigger>
               <SelectContent align="end">
                 <SelectItem value="all">جميع التصنيفات</SelectItem>
                 <SelectItem value="task">المهام</SelectItem>
                 <SelectItem value="meeting">الاجتماعات</SelectItem>
               </SelectContent>
             </Select>
           </div>

           {/* المسند إليه */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">المسند إليه</Label>
            <Select
              value={filters.assigneeId || "all"}
              onValueChange={(value) => updateFilter("assigneeId", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="جميع الموظفين" />
              </SelectTrigger>
              <SelectContent align="end" className="max-h-64">
                <SelectItem value="all">جميع الموظفين</SelectItem>
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.display_name || user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* منشئ المهمة */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">منشئ المهمة</Label>
            <Select
              value={filters.assignerId || "all"}
              onValueChange={(value) => updateFilter("assignerId", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="جميع المنشئين" />
              </SelectTrigger>
              <SelectContent align="end" className="max-h-64">
                <SelectItem value="all">جميع المنشئين</SelectItem>
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.display_name || user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* تاريخ الإنشاء */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">تاريخ الإنشاء</Label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-gray-500">من</Label>
                <Input
                  type="date"
                  value={filters.createdDateFrom || ""}
                  onChange={(e) =>
                    updateFilter("createdDateFrom", e.target.value)
                  }
                />
              </div>
              <div>
                <Label className="text-xs text-gray-500">إلى</Label>
                <Input
                  type="date"
                  value={filters.createdDateTo || ""}
                  onChange={(e) =>
                    updateFilter("createdDateTo", e.target.value)
                  }
                />
              </div>
            </div>
          </div>

          {/* تاريخ البداية */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">تاريخ البداية</Label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-gray-500">من</Label>
                <Input
                  type="date"
                  value={filters.startDateFrom || ""}
                  onChange={(e) =>
                    updateFilter("startDateFrom", e.target.value)
                  }
                />
              </div>
              <div>
                <Label className="text-xs text-gray-500">إلى</Label>
                <Input
                  type="date"
                  value={filters.startDateTo || ""}
                  onChange={(e) => updateFilter("startDateTo", e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* تاريخ الاستحقاق */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">تاريخ الاستحقاق</Label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-gray-500">من</Label>
                <Input
                  type="date"
                  value={filters.dueDateFrom || ""}
                  onChange={(e) => updateFilter("dueDateFrom", e.target.value)}
                />
              </div>
              <div>
                <Label className="text-xs text-gray-500">إلى</Label>
                <Input
                  type="date"
                  value={filters.dueDateTo || ""}
                  onChange={(e) => updateFilter("dueDateTo", e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* المرفقات */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">المرفقات</Label>
            <Select
              value={filters.hasAttachments || "all"}
              onValueChange={(value) => updateFilter("hasAttachments", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="الكل" />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">الكل</SelectItem>
                <SelectItem value="yes">يحتوي على مرفقات</SelectItem>
                <SelectItem value="no">بدون مرفقات</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* أزرار الأسفل */}
        <div className="border-t pt-4 flex gap-2">
          <Button
            onClick={onClose}
            className="flex-1 btn-primary hover:opacity-90"
          >
            تطبيق الفلاتر
          </Button>
          <Button
            variant="outline"
            onClick={resetFilters}
            className="flex-1 text-gray-600 hover:text-red-500 hover:border-red-300"
          >
            <RotateCcw className="w-4 h-4 ml-1" />
            إعادة تعيين
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}