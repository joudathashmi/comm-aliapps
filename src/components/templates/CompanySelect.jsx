import React from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Building2, ChevronDown, Check, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function CompanySelect({
  companies = [],
  value,
  onChange,
  placeholder = "اختر الشركة",
  disabled,
  allowAll = false,
  allLabel = "كل الشركات",
  allValue = "all",
}) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const isAll = allowAll && value === allValue;
  const selected = isAll ? null : companies.find((c) => c.id === value);
  const filtered = companies.filter((c) =>
    (c.company_name || "").toLowerCase().includes(search.trim().toLowerCase())
  );

  const Logo = ({ url, size = "w-6 h-6" }) =>
    url ? (
      <img src={url} alt="" className={`${size} rounded object-contain shrink-0`} />
    ) : (
      <span className={`${size} rounded bg-gray-100 flex items-center justify-center shrink-0`}>
        <Building2 className="w-4 h-4 text-gray-400" />
      </span>
    );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white flex items-center justify-between gap-2 focus:outline-none focus:border-blue-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
        >
          {isAll ? (
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded bg-blue-50 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4 text-blue-600" />
              </span>
              <span className="text-sm text-blue-700 font-medium truncate">{allLabel}</span>
            </span>
          ) : selected ? (
            <span className="flex items-center gap-2 min-w-0">
              <Logo url={selected.logo_url} />
              <span className="text-sm text-gray-800 truncate">{selected.company_name}</span>
            </span>
          ) : (
            <span className="text-sm text-gray-400">{placeholder}</span>
          )}
          <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        dir="rtl"
        className="p-0 min-w-[220px]"
        style={{ width: "var(--radix-popper-anchor-width)" }}
      >
        <div className="p-2 border-b border-gray-100">
          <div className="relative">
            <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث عن شركة..."
              dir="rtl"
              className="h-9 pr-8 text-right"
            />
          </div>
        </div>
        <div className="max-h-64 overflow-y-auto">
          {allowAll && !search.trim() && (
            <button
              key={allValue}
              type="button"
              onClick={() => {
                onChange({ id: allValue, company_name: allLabel });
                setOpen(false);
                setSearch("");
              }}
              className="w-full px-3 py-2 flex items-center gap-2 hover:bg-blue-50 text-right border-b border-gray-50"
            >
              <span className="w-6 h-6 rounded bg-blue-50 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4 text-blue-600" />
              </span>
              <span className="text-sm text-blue-700 font-medium flex-1 truncate">{allLabel}</span>
              {isAll && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
            </button>
          )}
          {filtered.length === 0 ? (
            <div className="py-6 text-center text-sm text-gray-400">لا توجد نتائج</div>
          ) : (
            filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onChange(c);
                  setOpen(false);
                  setSearch("");
                }}
                className="w-full px-3 py-2 flex items-center gap-2 hover:bg-gray-50 text-right border-b border-gray-50 last:border-b-0"
              >
                <Logo url={c.logo_url} />
                <span className="text-sm text-gray-800 flex-1 truncate">{c.company_name}</span>
                {c.id === value && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}