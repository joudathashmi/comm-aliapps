import * as React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";

// Hook to detect mobile
function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  return isMobile;
}

export function MobileSelect({ 
  value, 
  onValueChange, 
  placeholder = "اختر...",
  children,
  disabled = false,
  className = "",
  triggerClassName = "",
  title = "اختر",
}) {
  const isMobile = useIsMobile();
  const [open, setOpen] = React.useState(false);

  // Extract options from children
  const options = React.Children.toArray(children).filter(
    child => child.type === SelectItem
  );

  const selectedOption = options.find(opt => opt.props.value === value);

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>
          <Button
            variant="outline"
            disabled={disabled}
            className={`w-full justify-between min-h-[44px] ${triggerClassName}`}
            style={{ fontSize: '14px' }}
          >
            <span className={value ? "text-gray-900 dark:text-gray-100" : "text-gray-500"}>
              {selectedOption?.props?.children || placeholder}
            </span>
          </Button>
        </DrawerTrigger>
        <DrawerContent dir="rtl">
          <DrawerHeader className="text-right">
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 pb-4 max-h-[60vh] overflow-y-auto">
            <div className="space-y-2">
              {options.map((option) => {
                const isSelected = option.props.value === value;
                return (
                  <button
                    key={option.props.value}
                    onClick={() => {
                      onValueChange(option.props.value);
                      setOpen(false);
                    }}
                    className={`w-full text-right p-4 rounded-lg transition-colors min-h-[44px] flex items-center justify-between ${
                      isSelected 
                        ? 'bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 font-medium' 
                        : 'hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300'
                    }`}
                    style={{ fontSize: '14px' }}
                  >
                    <span>{option.props.children}</span>
                    {isSelected && <Check className="w-5 h-5" />}
                  </button>
                );
              })}
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  // Desktop: use regular Select
  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger className={triggerClassName}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent align="end">
        {children}
      </SelectContent>
    </Select>
  );
}