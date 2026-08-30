import React from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { ChevronDown, Star } from "lucide-react";

const quickTimeOptions = [
  { value: "now", label: "الآن" },
  { value: "1min", label: "بعد دقيقة" },
  { value: "15min", label: "بعد ربع ساعة" },
  { value: "30min", label: "بعد نص ساعة" },
  { value: "1hour", label: "بعد ساعة" },
  { value: "next-hour-start", label: "بداية الساعة التالية" },
  { value: "2hours", label: "بعد ساعتين" },
  { value: "tomorrow", label: "غداً" },
  { value: "after-tomorrow", label: "بعد غد" },
  { value: "week", label: "بعد أسبوع" },
  { value: "month", label: "بعد شهر" },
];

export default function QuickTimeButtons({
  onSelect,
  defaultOption,
  onSetDefault,
  placeholder = "سريع",
  withDefault = true,
}) {
  const [showDropdown, setShowDropdown] = React.useState(false);

  const handleContextMenu = (e, optionValue) => {
    e.preventDefault();
    e.stopPropagation();
    if (onSetDefault) {
      onSetDefault(optionValue);
    }
  };

  const handleSelect = (optionValue) => {
    if (onSelect) {
      onSelect(optionValue);
    }
    setShowDropdown(false);
  };

  const defaultOptionData = defaultOption
    ? quickTimeOptions.find((opt) => opt.value === defaultOption)
    : null;

  return (
    <div className="flex gap-1.5">
      {/* زر الخيار الافتراضي */}
      {withDefault && defaultOptionData && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handleSelect(defaultOption)}
          onContextMenu={(e) => handleContextMenu(e, defaultOption)}
          className="h-8 text-xs flex items-center gap-1 bg-amber-50 border-amber-200 hover:bg-amber-100 group relative"
          title={`${defaultOptionData.label}\nانقر بالزر الأيمن لتغيير`}
        >
          <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
          <span className="truncate max-w-[80px]">{defaultOptionData.label}</span>
        </Button>
      )}

      {/* قائمة الخيارات السريعة */}
      <DropdownMenu open={showDropdown} onOpenChange={setShowDropdown}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1"
          >
            <ChevronDown className="w-3 h-3" />
            {placeholder}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44" dir="rtl">
          {quickTimeOptions.map((option) => (
            <div key={option.value}>
              <div
                onClick={() => handleSelect(option.value)}
                onContextMenu={(e) => handleContextMenu(e, option.value)}
                className="flex items-center justify-between gap-2 px-2 py-1.5 cursor-pointer text-sm hover:bg-gray-100 rounded transition-colors"
                title="انقر لتطبيق | انقر بالزر الأيمن لجعله افتراضياً"
              >
                <span>{option.label}</span>
                {defaultOption === option.value && (
                  <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                )}
              </div>
              {option.value === "1hour" && <DropdownMenuSeparator />}
            </div>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}