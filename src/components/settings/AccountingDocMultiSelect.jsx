import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckSquare, Square, Search, ChevronDown } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export default function AccountingDocMultiSelect({ accountingDocTypes, companies, selectedIds, onChange }) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const filteredTypes = accountingDocTypes.filter(type => {
    const company = companies.find(c => c.id === type.company_id);
    const displayLabel = company ? `${type.type_name} (${company.company_name})` : type.type_name;
    return displayLabel.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const handleToggleAll = () => {
    if (selectedIds.length === filteredTypes.length) {
      onChange([]);
    } else {
      onChange(filteredTypes.map(t => t.id));
    }
  };

  const toggleType = (id) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter(sid => sid !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const selectedCount = selectedIds.length;
  const totalCount = accountingDocTypes.length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="w-full justify-between h-auto py-3">
          <span className="text-sm">
            {selectedCount === 0 
              ? "لم يتم اختيار أي نوع (الكل مسموح)" 
              : selectedCount === totalCount 
                ? "جميع الأنواع" 
                : `${selectedCount} من ${totalCount} نوع`}
          </span>
          <ChevronDown className="w-4 h-4 mr-2" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-3" align="start" dir="rtl">
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="بحث..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pr-10"
            />
          </div>

          <div className="max-h-60 overflow-y-auto border rounded-lg">
            <div
              onClick={handleToggleAll}
              className="flex items-center gap-3 p-3 hover:bg-purple-50 cursor-pointer border-b bg-purple-50"
            >
              {selectedIds.length === filteredTypes.length ? (
                <>
                  <Square className="w-4 h-4 text-purple-600" />
                  <span className="text-sm font-semibold text-purple-700">إلغاء تحديد الكل</span>
                </>
              ) : (
                <>
                  <CheckSquare className="w-4 h-4 text-purple-600" />
                  <span className="text-sm font-semibold text-purple-700">تحديد الكل</span>
                </>
              )}
            </div>
            {filteredTypes.map(type => {
              const company = companies.find(c => c.id === type.company_id);
              const displayLabel = company ? `${type.type_name} (${company.company_name})` : type.type_name;
              
              return (
                <div
                  key={type.id}
                  onClick={() => toggleType(type.id)}
                  className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer border-b last:border-b-0"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(type.id)}
                    onChange={() => {}}
                    className="w-4 h-4 text-purple-600 rounded pointer-events-none"
                  />
                  <span className="text-sm">{displayLabel}</span>
                </div>
              );
            })}
            {filteredTypes.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-4">لا توجد نتائج</p>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}