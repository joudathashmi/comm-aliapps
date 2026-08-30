import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Plus,
  Filter,
  Settings2,
  MoreVertical,
  CheckSquare,
  Zap,
  Check,
} from "lucide-react";

export default function MobileTasksControls({
  canCreateTask = false,
  onOpenCustomize = () => {},
  onToggleFocusMode = () => {},
  onToggleSubtasks = () => {},
  focusModeActive = false,
  subtasksVisible = false,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const currentFilter = new URLSearchParams(location.search).get("myTasksFilter");

  const handleFilterChange = (filter) => {
    const params = new URLSearchParams(location.search);
    if (currentFilter === filter) {
      params.delete("myTasksFilter");
    } else {
      params.set("myTasksFilter", filter);
    }
    navigate(`${location.pathname}?${params.toString()}`, { replace: false });
  };

  return (
    <div className="lg:hidden bg-white border-b border-gray-200 px-3 py-2 space-y-2" dir="rtl">
      {/* Row 2: Quick Filters */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {canCreateTask && (
          <Link to={createPageUrl("NewTask")} className="flex-shrink-0">
            <Button className="btn-primary hover:opacity-90 shadow-lg h-9 w-9 p-0 flex items-center justify-center text-white">
              <Plus className="w-4 h-4" />
            </Button>
          </Link>
        )}

        <button
          onClick={() => handleFilterChange("assigned_to_me")}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
            currentFilter === "assigned_to_me"
              ? "primary-bg text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          مسندة لي
        </button>

        <button
          onClick={() => handleFilterChange("personal")}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
            currentFilter === "personal"
              ? "primary-bg text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          شخصية
        </button>

        <button
          onClick={() => handleFilterChange("team")}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
            currentFilter === "team"
              ? "primary-bg text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          مهام الفريق
        </button>

        <Button
          onClick={() => window.dispatchEvent(new CustomEvent('openTasksFilter'))}
          variant="outline"
          size="sm"
          className="h-9 border-blue-300 text-blue-700 hover:bg-blue-50 flex-shrink-0 whitespace-nowrap"
        >
          <Filter className="w-4 h-4 ml-1" />
          فلترة
        </Button>

        {/* More Options Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-9 hover:bg-gray-100 flex-shrink-0"
              title="خيارات إضافية"
            >
              <MoreVertical className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {/* Toggle Options */}
            <DropdownMenuItem
              onClick={onToggleFocusMode}
              className={`gap-2 text-sm ${focusModeActive ? "bg-indigo-50" : ""}`}
            >
              <Zap className={`w-4 h-4 ${focusModeActive ? "text-indigo-600" : ""}`} />
              <span>وضع التركيز</span>
              {focusModeActive && <Check className="w-4 h-4 text-indigo-600 mr-auto" />}
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={onToggleSubtasks}
              className={`gap-2 text-sm ${subtasksVisible ? "bg-purple-50" : ""}`}
            >
              <CheckSquare className={`w-4 h-4 ${subtasksVisible ? "text-purple-600" : ""}`} />
              <span>تجميع المهام الفرعية</span>
              {subtasksVisible && <Check className="w-4 h-4 text-purple-600 mr-auto" />}
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            {/* Customize */}
            <DropdownMenuItem onClick={onOpenCustomize} className="gap-2 text-sm">
              <Settings2 className="w-4 h-4" />
              <span>تخصيص الأعمدة</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}