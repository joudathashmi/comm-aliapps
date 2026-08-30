import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ArrowRight, ArrowLeft, NotebookPen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createPageUrl } from "@/utils";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import LanguageToggle from "@/components/settings/LanguageToggle";
import { TooltipProvider } from "@/components/ui/tooltip";

const PAGE_KEYS = {
  Dashboard: true,
  Requests: true,
  TasksList: true,
  RecurringRequests: true,
  RecurringTasks: true,
  Settings: true,
  RequestsReport: true,
  RequestDetails: true,
  TaskDetails: true,
  EditRequest: true,
  EditTask: true,
  EditRecurringRequest: true,
  EditUser: true,
  EditDepartment: true,
  EditBank: true,
  EditPermissionGroup: true,
  NewRequest: true,
  NewTask: true,
  NewRecurringRequest: true,
  NewBank: true,
  NewDepartment: true,
  BulkAssignTasks: true,
  BulkChangePriority: true,
  BulkChangeDates: true,
  BulkManageTags: true,
  BulkSetRecurrence: true,
  BulkSetReminder: true,
  BulkAddComment: true,
  ImportTasks: true,
  ImportBanks: true,
  ImportDepartments: true,
  Notifications: true,
  ApprovalSettings: true,
  ApprovalPolicyReport: true,
  SMSDiagnostics: true,
  CardWallet: true,
  SignDocument: true,
  SignatureHistory: true,
  TemplatesList: true,
  TemplateCategories: true,
  Notes: true,
  TasksReport: true,
};

const ROOT_PAGES = new Set([
  "Dashboard",
  "Requests",
  "TasksList",
  "RecurringRequests",
  "RecurringTasks",
  "Settings",
  "RequestsReport",
]);

const BACK_MAP = {
  RequestDetails: "Requests",
  TaskDetails: "TasksList",
  EditRequest: "Requests",
  EditTask: "TasksList",
  EditRecurringRequest: "RecurringRequests",
  EditUser: "Settings",
  EditDepartment: "Settings",
  EditBank: "Settings",
  EditPermissionGroup: "Settings",
  NewRequest: "Requests",
  NewTask: "TasksList",
  NewRecurringRequest: "RecurringRequests",
  NewBank: "Settings",
  NewDepartment: "Settings",
  BulkAssignTasks: "TasksList",
  BulkChangePriority: "TasksList",
  BulkChangeDates: "TasksList",
  BulkManageTags: "TasksList",
  BulkSetRecurrence: "TasksList",
  BulkSetReminder: "TasksList",
  BulkAddComment: "TasksList",
  ImportTasks: "TasksList",
  ImportBanks: "Settings",
  ImportDepartments: "Settings",
  Notifications: "Dashboard",
  ApprovalSettings: "Settings",
  ApprovalPolicyReport: "Settings",
  SMSDiagnostics: "Settings",
};

export default function MobileHeader({ currentPageName, onNotesClick, showNotesButton = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, dir, isRTL } = useLanguage();
  const isRoot = ROOT_PAGES.has(currentPageName);
  const title = PAGE_KEYS[currentPageName]
    ? t(`page.${currentPageName}`)
    : currentPageName;
  const BackIcon = isRTL ? ArrowRight : ArrowLeft;

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(createPageUrl(BACK_MAP[currentPageName] || "Dashboard"));
    }
  };

  React.useEffect(() => {
    const handlePopState = (e) => {
      if (!isRoot && e.state !== null) {
        e.preventDefault();
        handleBack();
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isRoot, currentPageName]);

  return (
    <header
      className="lg:hidden bg-white border-b border-gray-200 px-3 py-3 sticky top-0 z-50 flex items-center justify-between gap-2"
      dir={dir}
      style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 12px)" }}
    >
      <div className="flex items-center gap-2 min-w-0">
        {!isRoot && (
          <Button variant="ghost" size="icon" onClick={handleBack} className="shrink-0">
            <BackIcon className="w-5 h-5" />
          </Button>
        )}
        <h1 className="font-semibold text-gray-900 text-base truncate">{title}</h1>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <TooltipProvider>
          <LanguageToggle compact />
        </TooltipProvider>
        {(showNotesButton || onNotesClick) && (
          <Button variant="outline" size="icon" onClick={onNotesClick} className="h-10 w-10">
            <NotebookPen className="w-4 h-4" />
          </Button>
        )}
      </div>
    </header>
  );
}
