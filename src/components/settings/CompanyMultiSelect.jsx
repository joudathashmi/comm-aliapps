import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckSquare, Square, Search, ChevronDown } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export default function CompanyMultiSelect({ companies, selectedIds, onChange }) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const filteredCompanies = companies.filter(company =>
    company.company_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleToggleAll = () => {
    if (selectedIds.length === filteredCompanies.length) {
      onChange([]);
    } else {
      onChange(filteredCompanies.map(c => c.id));
    }
  };

  const toggleCompany = (id) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter(sid => sid !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const selectedCount = selectedIds.length;
  const totalCount = companies.length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="w-full justify-between h-auto py-3">
          <span className="text-sm">
            {selectedCount === 0 
              ? "لم يتم اختيار أي شركة (الكل مسموح)" 
              : selectedCount === totalCount 
                ? "جميع الشركات" 
                : `${selectedCount} من ${totalCount} شركة`}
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
              className="flex items-center gap-3 p-3 hover:bg-blue-50 cursor-pointer border-b bg-blue-50"
            >
              {selectedIds.length === filteredCompanies.length ? (
                <>
                  <Square className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-semibold text-blue-700">إلغاء تحديد الكل</span>
                </>
              ) : (
                <>
                  <CheckSquare className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-semibold text-blue-700">تحديد الكل</span>
                </>
              )}
            </div>
            {filteredCompanies.map(company => (
              <div
                key={company.id}
                onClick={() => toggleCompany(company.id)}
                className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer border-b last:border-b-0"
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(company.id)}
                  onChange={() => {}}
                  className="w-4 h-4 text-blue-600 rounded pointer-events-none"
                />
                <span className="text-sm">{company.company_name}</span>
              </div>
            ))}
            {filteredCompanies.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-4">لا توجد نتائج</p>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}