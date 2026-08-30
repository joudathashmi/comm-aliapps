import React, { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Building2, Check, ChevronDown } from "lucide-react";

// قائمة منسدلة لاختيار الشركة مع عرض الشعار بجوار الاسم
export default function CompanyLogoSelect({ companies, value, onChange, placeholder = "كل الشركات", allLabel = "كل الشركات" }) {
  const [open, setOpen] = useState(false);
  const selected = companies.find((c) => c.id === value);

  const renderLogo = (c, size = "w-7 h-7") => {
    if (c?.logo_url) {
      return (
        <img
          src={c.logo_url}
          alt={c.company_name || c.name}
          className={`${size} rounded object-contain border border-gray-200 bg-white shrink-0`}
        />
      );
    }
    return (
      <div className={`${size} rounded bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0`}>
        <Building2 className="w-4 h-4 text-gray-400" />
      </div>
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          dir="rtl" className="h-10 px-3 border border-gray-200 rounded-md text-sm bg-white hover:bg-gray-50 focus:outline-none focus:border-blue-400 flex items-center gap-2 min-w-[180px] justify-between"
        >
          <span className="flex items-center gap-2 min-w-0">
            {value === "all" || !selected ? (
              <div className="w-7 h-7 rounded bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4 text-gray-400" />
              </div>
            ) : (
              renderLogo(selected)
            )}
            <span className="truncate">{value === "all" || !selected ? allLabel : (selected.company_name || selected.name)}</span>
          </span>
          <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" dir="rtl" className="p-1 w-[260px] max-h-80 overflow-y-auto" sideOffset={4}>
        {/* خيار "كل الشركات" */}
        <button
          type="button"
          onClick={() => { onChange("all"); setOpen(false); }}
          className={`w-full flex items-center gap-2 px-2 py-2 rounded-md text-sm hover:bg-gray-50 ${value === "all" ? "bg-blue-50" : ""}`}
        >
          <div className="w-7 h-7 rounded bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4 text-gray-400" />
          </div>
          <span className="flex-1 text-right">{allLabel}</span>
          {value === "all" && <Check className="w-4 h-4 text-blue-600" />}
        </button>

        {companies.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => { onChange(c.id); setOpen(false); }}
            className={`w-full flex items-center gap-2 px-2 py-2 rounded-md text-sm hover:bg-gray-50 ${value === c.id ? "bg-blue-50" : ""}`}
          >
            {renderLogo(c)}
            <span className="flex-1 text-right truncate">{c.company_name || c.name}</span>
            {value === c.id && <Check className="w-4 h-4 text-blue-600" />}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}