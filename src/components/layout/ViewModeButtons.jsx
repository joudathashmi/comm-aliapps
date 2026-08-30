import React from "react";
import { Button } from "@/components/ui/button";
import {
  LayoutGrid,
  Table2,
  CalendarDays,
  GanttChart,
  BarChart3,
  Check,
} from "lucide-react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

export default function ViewModeButtons({
  viewMode,
  defaultView,
  onViewChange,
  onSetDefault,
}) {
  return (
    <div className="flex gap-1 border rounded-lg p-1 bg-gray-50">
      {/* Kanban View */}
      <ContextMenu>
        <ContextMenuTrigger>
          <Button
            variant={viewMode === "kanban" ? "default" : "ghost"}
            size="icon"
            onClick={() => onViewChange("kanban")}
            className={`w-9 h-9 ${
              viewMode === "kanban"
                ? "primary-bg hover:opacity-90 text-white"
                : "hover:bg-gray-100"
            }`}
            title="كانبان"
          >
            <LayoutGrid className="w-4 h-4" />
          </Button>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={() => onSetDefault("kanban")} className="gap-2">
            {defaultView === "kanban" && <Check className="w-4 h-4 text-teal-600" />}
            تعيين كافتراضي
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      {/* Workload View */}
      <ContextMenu>
        <ContextMenuTrigger>
          <Button
            variant={viewMode === "workload" ? "default" : "ghost"}
            size="icon"
            onClick={() => onViewChange("workload")}
            className={`w-9 h-9 ${
              viewMode === "workload"
                ? "primary-bg hover:opacity-90 text-white"
                : "hover:bg-gray-100"
            }`}
            title="ضغط العمل"
          >
            <BarChart3 className="w-4 h-4" />
          </Button>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={() => onSetDefault("workload")} className="gap-2">
            {defaultView === "workload" && <Check className="w-4 h-4 text-teal-600" />}
            تعيين كافتراضي
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      {/* Table View */}
      <ContextMenu>
        <ContextMenuTrigger>
          <Button
            variant={viewMode === "table" ? "default" : "ghost"}
            size="icon"
            onClick={() => onViewChange("table")}
            className={`w-9 h-9 ${
              viewMode === "table"
                ? "primary-bg hover:opacity-90 text-white"
                : "hover:bg-gray-100"
            }`}
            title="جدول"
          >
            <Table2 className="w-4 h-4" />
          </Button>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={() => onSetDefault("table")} className="gap-2">
            {defaultView === "table" && <Check className="w-4 h-4 text-teal-600" />}
            تعيين كافتراضي
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      {/* Calendar View */}
      <ContextMenu>
        <ContextMenuTrigger>
          <Button
            variant={viewMode === "calendar" ? "default" : "ghost"}
            size="icon"
            onClick={() => onViewChange("calendar")}
            className={`w-9 h-9 ${
              viewMode === "calendar"
                ? "primary-bg hover:opacity-90 text-white"
                : "hover:bg-gray-100"
            }`}
            title="تقويم"
          >
            <CalendarDays className="w-4 h-4" />
          </Button>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={() => onSetDefault("calendar")} className="gap-2">
            {defaultView === "calendar" && <Check className="w-4 h-4 text-teal-600" />}
            تعيين كافتراضي
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      {/* Gantt View */}
      <ContextMenu>
        <ContextMenuTrigger>
          <Button
            variant={viewMode === "gantt" ? "default" : "ghost"}
            size="icon"
            onClick={() => onViewChange("gantt")}
            className={`w-9 h-9 ${
              viewMode === "gantt"
                ? "primary-bg hover:opacity-90 text-white"
                : "hover:bg-gray-100"
            }`}
            title="جدول زمني"
          >
            <GanttChart className="w-4 h-4" />
          </Button>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={() => onSetDefault("gantt")} className="gap-2">
            {defaultView === "gantt" && <Check className="w-4 h-4 text-teal-600" />}
            تعيين كافتراضي
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    </div>
  );
}