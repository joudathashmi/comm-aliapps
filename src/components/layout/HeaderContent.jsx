import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  Search,
  Filter,
  Upload,
  Download,
  Plus,
  ChevronLeft,
  X,
  LayoutDashboard,
  RefreshCw,
  Focus,
  MessageSquareOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { base44 } from "@/api/base44Client";
import TasksActionsDropdown from "@/components/tasks/TasksActionsDropdown";
import InboxCalendarToggles from "@/components/tasks/InboxCalendarToggles";

export default function HeaderContent({
  currentPageName,
  location,
  canAccessSystem,
  hasPermission,
  taskPriorities,
  permissionsLoaded,
  viewMode,
  handleViewModeChange,
  handleSetDefaultView,
  handleOpenCustomize,
  kanbanSort,
  onKanbanSortChange,
}) {
  const navigate = useNavigate();
  const [unreadTasksCount, setUnreadTasksCount] = React.useState(0);
  const [unreadByFilter, setUnreadByFilter] = React.useState({ assigned_to_me: 0, personal: 0, team: 0 });
  const stateRef = React.useRef({ currentUser: null, comments: [], tasks: [] });

  // عند تحميل الصفحة: إذا كان commentsFilter نشطاً وunreadSubFilter غير محدد، زامنه مع myTasksFilter
  React.useEffect(() => {
    if (currentPageName !== "TasksList") return;
    const p = new URLSearchParams(window.location.search);
    const commentsFilter = p.get("commentsFilter");
    const unreadSubFilter = p.get("unreadSubFilter");
    const myTasksFilter = p.get("myTasksFilter");
    if ((commentsFilter === "unread" || commentsFilter === "read") && !unreadSubFilter && myTasksFilter) {
      p.set("unreadSubFilter", myTasksFilter);
      navigate(`${window.location.pathname}?${p.toString()}`, { replace: true });
    }
  }, [currentPageName]);

  // حساب عدد المهام ذات التعليقات غير المقروءة مع تفصيل حسب الفلتر
  React.useEffect(() => {
    if (currentPageName !== "TasksList") return;

    const compute = () => {
      const { currentUser, comments, tasks } = stateRef.current;
      if (!currentUser) { setUnreadTasksCount(0); return; }

      // التعليقات الغير مقروءة
      const unreadComments = comments.filter(c =>
        c.created_by !== currentUser.email && !(c.read_by || []).includes(currentUser.id)
      );
      const unreadTaskIdSet = new Set(unreadComments.map(c => c.task_id));
      setUnreadTasksCount(unreadTaskIdSet.size);

      // تفصيل حسب الفلتر
      const counts = { assigned_to_me: 0, personal: 0, team: 0 };
      unreadTaskIdSet.forEach(taskId => {
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        if (task.task_category === 'personal' && task.assigner_id === currentUser.id) {
          counts.personal++;
        } else if ((task.assignee_ids || []).includes(currentUser.id) && task.task_category !== 'personal') {
          counts.assigned_to_me++;
        } else {
          counts.team++;
        }
      });
      setUnreadByFilter(counts);
    };

    const ref = stateRef.current;

    base44.auth.me().then(u => { ref.currentUser = u; compute(); }).catch(() => {});
    base44.entities.TaskComment.list().then(data => { ref.comments = data || []; compute(); }).catch(() => {});
    base44.entities.Task.list().then(data => { ref.tasks = data || []; compute(); }).catch(() => {});

    const unsub = base44.entities.TaskComment.subscribe((event) => {
      if (event.type === 'create' && event.data) {
        ref.comments = ref.comments.some(c => c.id === event.id) ? ref.comments : [...ref.comments, event.data];
      } else if (event.type === 'update' && event.data) {
        ref.comments = ref.comments.map(c => c.id === event.id ? { ...c, ...event.data } : c);
      } else if (event.type === 'delete') {
        ref.comments = ref.comments.filter(c => c.id !== event.id);
      }
      compute();
    });

    return () => { try { unsub(); } catch {} };
  }, [currentPageName]);

  return (
    <>
      {/* Search Box - في الصف الأول للمهام */}
      {canAccessSystem('tasks') && currentPageName === "TasksList" && (
        <div className="flex items-center gap-2">
          <div className="relative w-full md:w-64">
            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <Input
              placeholder="بحث بعنوان المهمة أو رقمها..."
              defaultValue={new URLSearchParams(location.search).get("search") || ""}
              onChange={(e) => {
                const params = new URLSearchParams(location.search);
                if (e.target.value) {
                  params.set("search", e.target.value);
                } else {
                  params.delete("search");
                }
                navigate(`${location.pathname}?${params.toString()}`, { replace: false });
              }}
              className="pr-10 h-10"
            />
          </div>
          <InboxCalendarToggles />
          {(() => {
            const params = new URLSearchParams(window.location.search);
            const current = params.get("commentsFilter") || "all";
            const unreadSubFilter = params.get("unreadSubFilter") || "all"; // all | assigned_to_me | personal | team

            const setCommentsFilter = (next, subFilter) => {
              const p = new URLSearchParams(window.location.search);
              p.delete("unreadOnly");
              if (next === "all") {
                p.delete("commentsFilter");
                p.delete("unreadSubFilter");
                // أعد myTasksFilter لـ assigned_to_me عند إلغاء فلتر التعليقات
                p.set("myTasksFilter", "assigned_to_me");
              } else {
                p.set("commentsFilter", next);
                if (subFilter && subFilter !== "all") {
                  p.set("unreadSubFilter", subFilter);
                  // زامن myTasksFilter مع subFilter
                  const myFilterMap = { assigned_to_me: "assigned_to_me", personal: "personal", team: "team" };
                  if (myFilterMap[subFilter]) p.set("myTasksFilter", myFilterMap[subFilter]);
                } else {
                  p.delete("unreadSubFilter");
                  // عند اختيار "الكل" لـ subFilter، لا نغير myTasksFilter
                }
              }
              navigate(`${window.location.pathname}?${p.toString()}`);
            };

            const cycleNext = () => {
              const next = current === "all" ? "unread" : current === "unread" ? "read" : "all";
              // عند تفعيل فلتر التعليقات، ابدأ بنفس قيمة myTasksFilter الحالية
              const currentMyTasksFilter = new URLSearchParams(window.location.search).get("myTasksFilter") || "assigned_to_me";
              const subFilter = next !== "all" ? currentMyTasksFilter : "all";
              setCommentsFilter(next, subFilter);
            };

            const colorClass = current === "unread"
              ? "bg-red-500 text-white border-red-500 hover:bg-red-600"
              : current === "read"
              ? "bg-green-500 text-white border-green-500 hover:bg-green-600"
              : "";

            const subFilterLabel = {
              all: `الكل (${unreadTasksCount})`,
              assigned_to_me: `مسندة لي (${unreadByFilter.assigned_to_me})`,
              personal: `شخصية (${unreadByFilter.personal})`,
              team: `مهام الفريق (${unreadByFilter.team})`,
            };

            // عندما يكون الفلتر "unread" نعرض قائمة منسدلة للتفصيل
            if (current === "unread") {
              return (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      className={`h-10 px-2 select-none touch-manipulation relative flex items-center gap-1 text-xs ${colorClass}`}
                      title="غير مقروءة - اختر الفلتر"
                    >
                      <MessageSquareOff className="w-4 h-4 shrink-0" />
                      <span className="max-w-[80px] truncate">{subFilterLabel[unreadSubFilter] || subFilterLabel.all}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" dir="rtl">
                    <DropdownMenuItem onClick={() => setCommentsFilter("all", "all")} className="text-gray-600">
                      العودة للكل (إلغاء الفلتر)
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setCommentsFilter("unread", "all")}
                      className={unreadSubFilter === "all" ? "bg-red-50 font-semibold" : ""}
                    >
                      الكل
                      <span className="mr-auto bg-red-100 text-red-700 rounded-full px-1.5 text-xs">{unreadTasksCount}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setCommentsFilter("unread", "assigned_to_me")}
                      className={unreadSubFilter === "assigned_to_me" ? "bg-red-50 font-semibold" : ""}
                    >
                      مسندة لي
                      <span className="mr-auto bg-red-100 text-red-700 rounded-full px-1.5 text-xs">{unreadByFilter.assigned_to_me}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setCommentsFilter("unread", "personal")}
                      className={unreadSubFilter === "personal" ? "bg-red-50 font-semibold" : ""}
                    >
                      شخصية
                      <span className="mr-auto bg-red-100 text-red-700 rounded-full px-1.5 text-xs">{unreadByFilter.personal}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setCommentsFilter("unread", "team")}
                      className={unreadSubFilter === "team" ? "bg-red-50 font-semibold" : ""}
                    >
                      مهام الفريق
                      <span className="mr-auto bg-red-100 text-red-700 rounded-full px-1.5 text-xs">{unreadByFilter.team}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            }

            // الـ badge يعرض العدد حسب myTasksFilter الحالي
            const currentMyTasksFilter = new URLSearchParams(window.location.search).get("myTasksFilter") || "assigned_to_me";
            const badgeCount = currentMyTasksFilter === "personal"
              ? unreadByFilter.personal
              : currentMyTasksFilter === "team"
              ? unreadByFilter.team
              : unreadByFilter.assigned_to_me;

            return (
              <Button
                variant="outline"
                size="icon"
                onClick={cycleNext}
                className={`h-10 w-10 select-none touch-manipulation relative ${colorClass}`}
                title={current === "all" ? "الكل - انقر لعرض غير المقروءة" : "مقروءة فقط - انقر للعودة للكل"}
              >
                <MessageSquareOff className="w-5 h-5" />
                {current === "all" && badgeCount > 0 && (
                  <span className="absolute -top-1.5 -left-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold px-1 shadow">
                    {badgeCount > 99 ? "99+" : badgeCount}
                  </span>
                )}
              </Button>
            );
          })()}
        </div>
      )}

      {/* Search Box - في الصف الأول للطلبات */}
      {canAccessSystem('approvals') && currentPageName === "Requests" && hasPermission('requests_search') && (
        <div className="relative w-full md:w-64 hidden md:block">
          <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <Input
            placeholder="بحث برقم، اسم، مبلغ..."
            onChange={(e) => {
              window.dispatchEvent(new CustomEvent('requestsSearchChanged', { detail: e.target.value }));
            }}
            className="pr-10 h-10"
          />
        </div>
      )}

      {/* Search Box - في الصف الأول للطلبات الآلية */}
      {canAccessSystem('approvals') && currentPageName === "RecurringRequests" && hasPermission('recurring_requests_search') && permissionsLoaded && (
        <div className="relative w-full md:w-64 hidden md:block">
          <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <Input
            placeholder="بحث باسم القالب..."
            onChange={(e) => {
              window.dispatchEvent(new CustomEvent('recurringSearchChanged', { detail: e.target.value }));
            }}
            className="pr-10 h-10"
          />
        </div>
      )}

      {/* Search Box - في الصف الأول لإعدادات أنواع الموافقات */}
      {currentPageName === "Settings" && new URLSearchParams(location.search).get("tab") === "approvals" && (
        <div className="relative w-full md:w-64 hidden md:block" id="approvals-search-box">
          <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <Input
            placeholder="بحث..."
            onChange={(e) => {
              window.dispatchEvent(new CustomEvent('approvalsSearch', { detail: e.target.value }));
            }}
            className="pr-10 h-10"
          />
        </div>
      )}
    </>
  );
}