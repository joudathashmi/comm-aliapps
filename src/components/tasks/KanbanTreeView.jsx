import React, { useCallback, useEffect, useRef, useState } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import {
  AlertTriangle,
  ArrowDownToLine,
  CalendarClock,
  CalendarCheck,
  CalendarDays,
  Calendar,
  FileText,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Badge } from "@/components/ui/badge";
import { base44 } from "@/api/base44Client";
import TaskCardItem from "./TaskCardItem";
import QualityRatingDialog from "./QualityRatingDialog";
import TaskSlidePanel from "./TaskSlidePanel";
import InboxColumn from "./InboxColumn";
import InboxSlidePanel from "./InboxSlidePanel";
import OutlookCalendarColumn from "./OutlookCalendarColumn";

export default function KanbanTreeView({
  tasks,
  filteredTasks,
  taskStatuses,
  taskPriorities,
  users,
  cardSettings,
  subtaskCardSettings,
  taskTypeLabels,
  getSubTasksCount,
  getCommentsCount,
  getUnreadCommentsCount,
  getReminderText,
  getRecurrenceText,
  onDragEnd,
  getUserById,
  showSubTasksTree = false,
  getStatusById,
  isFocusModeActive = false,
  toast,
  taskSettings,
  selectedTaskIds = [],
  onTaskSelect,
  onDeleteTask,
  canDeleteTask,
  canEditTask,
  currentUser,
  onReviewApprove,
  onReviewReject,
  kanbanSort,
  manualOrder,
  collapseAlwaysStatusIds = [],
  collapseIfEmptyStatusIds = [],
  taskComments = [],
  draftTasks = [],
  onConvertDraft,
  inboxItems = [],
  onConvertInboxToTask,
  inboxCardSettings,
  showInbox = true,
  showCalendar = false,
}) {
  const DRAFT_COL = "__draft__";
  const INBOX_COL = "__inbox__";
  const [optimisticTasks, setOptimisticTasks] = React.useState(tasks);
  const [dateFiltersPerColumn, setDateFiltersPerColumn] = React.useState({});
  const [filterPreferencesPerColumn, setFilterPreferencesPerColumn] = React.useState({});
  const [showQualityDialog, setShowQualityDialog] = React.useState(false);
  const [pendingDragResult, setPendingDragResult] = React.useState(null);
  const [slidePanelTaskId, setSlidePanelTaskId] = React.useState(null);
  const [slidePanelOpen, setSlidePanelOpen] = React.useState(false);
  const [inboxPanelId, setInboxPanelId] = React.useState(null);
  const [inboxPanelItem, setInboxPanelItem] = React.useState(null);
  const [inboxPanelOpen, setInboxPanelOpen] = React.useState(false);
  const [collapsedEmptyColumns, setCollapsedEmptyColumns] = React.useState({});
  // يتتبع الأعمدة التي فتحها/طواها المستخدم يدوياً - لا يُعاد تهيئتها بالـ polling
  const userOverridesRef = React.useRef({});

  // حالة طيّ عمود المسودة (محسوبة من cardSettings)
  const isDraftCollapsed = React.useMemo(() => {
    const cs = cardSettings || {};
    if (cs.draftCollapseAlways) return true;
    if (cs.draftCollapseIfEmpty && draftTasks.length === 0) return true;
    return false;
  }, [cardSettings, draftTasks.length]);
  const [draftCollapsedOverride, setDraftCollapsedOverride] = React.useState(null); // null = follow settings
  const isDraftActuallyCollapsed = draftCollapsedOverride !== null ? draftCollapsedOverride : isDraftCollapsed;
  const [inboxCollapsed, setInboxCollapsed] = React.useState(false);
  const [calendarCollapsed, setCalendarCollapsed] = React.useState(false);
  const isCalendarVisible = showCalendar;

  // Load saved filter preferences only
  React.useEffect(() => {
    const loadPreferences = async () => {
      try {
        const user = await base44.auth.me();
        const savedPreferences = user.task_column_filters || {};
        setFilterPreferencesPerColumn(savedPreferences);
      } catch (error) {
        console.error('Error loading filter preferences:', error);
      }
    };
    loadPreferences();
  }, []);

  // Auto-collapse empty columns and final columns based on settings
  React.useEffect(() => {
    if (taskStatuses.length > 0) {
      const autoCollapsed = {};
      taskStatuses.forEach(status => {
        // إذا قرر المستخدم يدوياً فتح/طي هذا العمود، احترم قراره
        if (userOverridesRef.current.hasOwnProperty(status.id)) {
          autoCollapsed[status.id] = userOverridesRef.current[status.id];
          return;
        }

        let statusFilteredTasks;
        if (showSubTasksTree) {
          statusFilteredTasks = filteredTasks.filter(
            (t) => t.status_id === status.id && !t.parent_task_id
          );
        } else {
          statusFilteredTasks = filteredTasks.filter(
            (t) => t.status_id === status.id
          );
        }

        const isEmpty = statusFilteredTasks.length === 0;
        const isCollapseAlways = (collapseAlwaysStatusIds || []).includes(status.id);
        const isCollapseIfEmpty = (collapseIfEmptyStatusIds || []).includes(status.id);

        if (isCollapseAlways) {
          autoCollapsed[status.id] = true;
        } else if (isCollapseIfEmpty && isEmpty) {
          autoCollapsed[status.id] = true;
        } else {
          autoCollapsed[status.id] = false;
        }
      });
      setCollapsedEmptyColumns(autoCollapsed);
    }
  }, [filteredTasks, taskStatuses, showSubTasksTree, collapseAlwaysStatusIds, collapseIfEmptyStatusIds]);

  // Helper to get filter preference for a specific column and filter
  const getFilterPreference = (statusId, filterName) => {
    return filterPreferencesPerColumn[statusId]?.[`${filterName}_by`] || 
           (filterName === 'overdue' ? 'due_date' : 'start_date');
  };

  // Helper to save filter preference for a specific column and filter
  const saveFilterPreference = async (statusId, filterName, value) => {
    const newPreferences = {
      ...filterPreferencesPerColumn,
      [statusId]: {
        ...filterPreferencesPerColumn[statusId],
        [`${filterName}_by`]: value
      }
    };
    setFilterPreferencesPerColumn(newPreferences);
    
    try {
      await base44.auth.updateMe({ task_column_filters: newPreferences });
      toast?.({ title: "✓ تم الحفظ كإعداد افتراضي لهذا العمود" });
    } catch (error) {
      console.error('Error saving preference:', error);
    }
  };

  // Helper to toggle column collapse state - يحفظ قرار المستخدم ولا يُعاد تجاوزه بالـ polling
  const toggleColumnCollapse = (statusId) => {
    setCollapsedEmptyColumns(prev => {
      const newValue = !prev[statusId];
      // سجّل قرار المستخدم حتى لا يُعيد الـ effect تجاوزه
      userOverridesRef.current[statusId] = newValue;
      return { ...prev, [statusId]: newValue };
    });
  };

  // Sync with parent tasks
  React.useEffect(() => {
    setOptimisticTasks(tasks);
  }, [tasks]);

  // دالة محلية تحسب التعليقات غير المقروءة مباشرة من taskComments (تتحدث فورياً)
  const localGetUnreadCommentsCount = React.useCallback((taskId) => {
    if (!currentUser) return 0;
    return taskComments.filter(c => {
      if (c.task_id !== taskId) return false;
      if (c.created_by === currentUser.email) return false;
      return !(c.read_by || []).includes(currentUser.id);
    }).length;
  }, [taskComments, currentUser]);

  // دالة ترتيب المهام حسب الإعداد المحدد
  const applySortToTasks = React.useCallback((taskList, statusId) => {
    if (!kanbanSort || kanbanSort.type === "created_date") {
      const dir = kanbanSort?.direction || "desc";
      return [...taskList].sort((a, b) => {
        const dateA = new Date(a.created_date || 0).getTime();
        const dateB = new Date(b.created_date || 0).getTime();
        return dir === "desc" ? dateB - dateA : dateA - dateB;
      });
    }
    if (kanbanSort.type === "due_date") {
      return [...taskList].sort((a, b) => {
        const dateA = a.due_date ? new Date(a.due_date).getTime() : Infinity;
        const dateB = b.due_date ? new Date(b.due_date).getTime() : Infinity;
        return kanbanSort.direction === "asc" ? dateA - dateB : dateB - dateA;
      });
    }
    if (kanbanSort.type === "priority" && kanbanSort.priorityOrder?.length > 0) {
      return [...taskList].sort((a, b) => {
        const idxA = kanbanSort.priorityOrder.indexOf(a.priority_id ?? "");
        const idxB = kanbanSort.priorityOrder.indexOf(b.priority_id ?? "");
        const posA = idxA === -1 ? 999 : idxA;
        const posB = idxB === -1 ? 999 : idxB;
        return posA - posB;
      });
    }
    if (kanbanSort.type === "manual" && manualOrder?.[statusId]) {
      const order = manualOrder[statusId];
      return [...taskList].sort((a, b) => {
        const idxA = order.indexOf(a.id);
        const idxB = order.indexOf(b.id);
        if (idxA === -1 && idxB === -1) return 0;
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
      });
    }
    return taskList;
  }, [kanbanSort, manualOrder]);

  // Auto-scroll while dragging near edges
  const autoScrollRef = React.useRef(null);

  const startAutoScroll = React.useCallback((e) => {
    const SCROLL_ZONE = 120; // pixels from edge to trigger scroll
    const MAX_SPEED = 18;

    const tick = () => {
      const mouseY = autoScrollRef.current?.mouseY ?? 0;
      const mouseX = autoScrollRef.current?.mouseX ?? 0;
      const winH = window.innerHeight;
      const winW = window.innerWidth;

      // Vertical scroll (window)
      if (mouseY < SCROLL_ZONE) {
        const speed = Math.round(MAX_SPEED * (1 - mouseY / SCROLL_ZONE));
        window.scrollBy(0, -speed);
      } else if (mouseY > winH - SCROLL_ZONE) {
        const speed = Math.round(MAX_SPEED * (1 - (winH - mouseY) / SCROLL_ZONE));
        window.scrollBy(0, speed);
      }

      // Horizontal scroll on kanban container
      const kanbanEl = autoScrollRef.current?.kanbanEl;
      if (kanbanEl) {
        if (mouseX < SCROLL_ZONE) {
          const speed = Math.round(MAX_SPEED * (1 - mouseX / SCROLL_ZONE));
          kanbanEl.scrollBy(-speed, 0);
        } else if (mouseX > winW - SCROLL_ZONE) {
          const speed = Math.round(MAX_SPEED * (1 - (winW - mouseX) / SCROLL_ZONE));
          kanbanEl.scrollBy(speed, 0);
        }
      }

      autoScrollRef.current.raf = requestAnimationFrame(tick);
    };

    if (!autoScrollRef.current) autoScrollRef.current = {};
    autoScrollRef.current.raf = requestAnimationFrame(tick);
  }, []);

  const stopAutoScroll = React.useCallback(() => {
    if (autoScrollRef.current?.raf) {
      cancelAnimationFrame(autoScrollRef.current.raf);
    }
  }, []);

  React.useEffect(() => {
    const onMouseMove = (e) => {
      if (!autoScrollRef.current) autoScrollRef.current = {};
      autoScrollRef.current.mouseY = e.clientY;
      autoScrollRef.current.mouseX = e.clientX;
    };
    const onTouchMove = (e) => {
      if (!autoScrollRef.current) autoScrollRef.current = {};
      autoScrollRef.current.mouseY = e.touches[0].clientY;
      autoScrollRef.current.mouseX = e.touches[0].clientX;
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchmove', onTouchMove);
      stopAutoScroll();
    };
  }, [stopAutoScroll]);

  // Handle drag end with focus mode restrictions and optimistic update
  const handleDragEndWithFocusMode = (result) => {
    stopAutoScroll();
    const { destination, source, draggableId } = result;
    
    if (!destination) return;
    
    const actualTaskId = draggableId;
    
    // If dropped in same position
    if (destination.droppableId === source.droppableId && destination.index === source.index) {
      return;
    }

    // لا يمكن إرجاع أي مهمة إلى عمود المسودة
    if (destination.droppableId === DRAFT_COL) {
      return;
    }

    // سحب رسالة من الوارد → يفتح نافذة إنشاء مهمة معبأة مسبقاً لتعبئة الإسناد والتواريخ
    if (source.droppableId === INBOX_COL) {
      const inboxItem = inboxItems.find((i) => i.id === actualTaskId);
      if (inboxItem) {
        window.dispatchEvent(new CustomEvent("openNewTaskPanelWithInbox", { detail: { inboxItem } }));
        toast?.({ title: "أكمل بيانات المهمة", description: "عبّئ المسند إليه والتواريخ ثم احفظ" });
      }
      return;
    }

    // لا يمكن السحب إلى عمود الوارد (هو مصدر فقط)
    if (destination.droppableId === INBOX_COL) {
      return;
    }

    // سحب مسودة → يُسمح فقط بإسقاطها في الحالة الابتدائية (is_initial = true)
    if (source.droppableId === DRAFT_COL) {
      const destinationStatus = taskStatuses.find(s => s.id === destination.droppableId);
      if (!destinationStatus?.is_initial) {
        toast?.({
          title: "غير مسموح",
          description: "لا يمكن نقل المسودة إلا إلى الحالة الابتدائية.",
          variant: "destructive",
        });
        return;
      }
      if (onConvertDraft) onConvertDraft(actualTaskId, destination.droppableId);
      return;
    }

    // Check if employee can move to destination status
    if (destination.droppableId !== source.droppableId) {
      const destinationStatus = taskStatuses.find(s => s.id === destination.droppableId);
      
      if (destinationStatus?.can_assignee_move_to === false) {
        toast?.({
          title: "غير مسموح",
          description: `لا يمكنك نقل المهام إلى حالة "${destinationStatus.name}" يدويًا.`,
          variant: "destructive",
        });
        return;
      }
    }
    
    // Check focus mode restrictions when moving to different column
    if (isFocusModeActive && destination.droppableId !== source.droppableId) {
      const destinationStatus = taskStatuses.find(s => s.id === destination.droppableId);
      
      if (destinationStatus?.is_focus_mode_eligible === true) {
        const maxTasks = destinationStatus.max_tasks_in_focus_mode || 3;
        const currentTasksInColumn = tasks.filter(t => t.status_id === destination.droppableId).length;
        const isMovingToColumn = !tasks.find(t => t.id === actualTaskId && t.status_id === destination.droppableId);
        
        if (isMovingToColumn && currentTasksInColumn >= maxTasks) {
          toast?.({
            title: "لا يمكن نقل المهمة",
            description: `وصل عمود "${destinationStatus.name}" إلى الحد الأقصى (${maxTasks} مهام). أكمل مهمة أولاً.`,
            variant: "destructive",
          });
          return;
        }
      }
    }
    
    // Check if quality rating is required when moving to a final status
    if (destination.droppableId !== source.droppableId) {
      const destinationStatus = taskStatuses.find(s => s.id === destination.droppableId);
      const draggedTask = tasks.find(t => t.id === actualTaskId);
      
      if (destinationStatus?.is_final && taskSettings?.quality_rating_required && draggedTask && !draggedTask.quality_rating_value) {
        // التحقق أولاً: هل يُسمح بهذا الانتقال؟ (لا تُظهر dialog إذا كان سيُرفض لاحقاً)
        const isAdmin = currentUser?.role === 'admin';
        const isAssigner = draggedTask.assigner_id === currentUser?.id || draggedTask.created_by === currentUser?.email;
        
        // التحقق من الحالة الحالية
        const oldStatus = taskStatuses.find(s => s.id === draggedTask.status_id);
        if (oldStatus?.requires_assigner_review && !isAdmin && !isAssigner) {
          // لا تُظهر dialog - سيُرفض الانتقال بسبب requires_assigner_review
        } else {
          // التحقق من حالات وسيطة
          const sortedStatuses = [...taskStatuses].sort((a, b) => (a.order || 0) - (b.order || 0));
          const oldIndex = sortedStatuses.findIndex(s => s.id === draggedTask.status_id);
          const newIndex = sortedStatuses.findIndex(s => s.id === destination.droppableId);
          const skippedReviewStatus = !isAdmin && !isAssigner && newIndex > oldIndex
            ? sortedStatuses.slice(oldIndex + 1, newIndex).find(s => s.requires_assigner_review === true && s.is_active)
            : null;
          
          if (!skippedReviewStatus) {
            // الانتقال مسموح - أظهر dialog التقييم
            setPendingDragResult({ ...result, draggableId: actualTaskId });
            setShowQualityDialog(true);
            return;
          }
          // إذا كانت هناك حالة وسيطة تتطلب مراجعة، لا تُظهر dialog
        }
      }
    }
    
    // Optimistic update: Update UI immediately if status changed
    if (destination.droppableId !== source.droppableId) {
      setOptimisticTasks(prev => 
        prev.map(t => 
          t.id === actualTaskId ? { ...t, status_id: destination.droppableId } : t
        )
      );
    }
    
    // Call parent handler with corrected task ID
    onDragEnd({ ...result, draggableId: actualTaskId });
  };
  return (
    <>
    {/* Task Slide Panel */}
    <TaskSlidePanel
      taskId={slidePanelTaskId}
      open={slidePanelOpen}
      onOpenChange={(open) => {
        setSlidePanelOpen(open);
        if (!open) setSlidePanelTaskId(null);
      }}
      currentUser={currentUser}
    />
    {/* Inbox Slide Panel */}
    <InboxSlidePanel
      inboxId={inboxPanelId}
      inboxItemData={inboxPanelItem}
      open={inboxPanelOpen}
      onOpenChange={(open) => {
        setInboxPanelOpen(open);
        if (!open) { setInboxPanelId(null); setInboxPanelItem(null); }
      }}
      currentUser={currentUser}
      onConvertToTask={(inboxItem) => {
        const initialStatus = taskStatuses.find((s) => s.is_initial && s.is_active);
        if (initialStatus && onConvertInboxToTask) {
          onConvertInboxToTask(inboxItem, initialStatus.id);
        } else if (onConvertInboxToTask) {
          onConvertInboxToTask(inboxItem, null);
        }
        setInboxPanelOpen(false);
        setInboxPanelId(null);
      }}
    />
    {/* Quality Rating Dialog for Drag & Drop */}
    <QualityRatingDialog
      open={showQualityDialog}
      onOpenChange={(open) => {
        if (!open) {
          setShowQualityDialog(false);
          setPendingDragResult(null);
        }
      }}
      qualityLevels={taskSettings?.quality_rating_levels || []}
      onConfirm={(value, reason) => {
        if (pendingDragResult) {
          // Update the task with rating then proceed with drag
          const taskId = pendingDragResult.draggableId;
          const destStatusId = pendingDragResult.destination?.droppableId;
          
          // Optimistic update
          setOptimisticTasks(prev => 
            prev.map(t => 
              t.id === taskId ? { ...t, status_id: destStatusId, quality_rating_value: value, quality_rating_reason: reason } : t
            )
          );
          
          // Notify parent with rating data
          onDragEnd({ ...pendingDragResult, qualityRating: { value, reason } });
        }
        setShowQualityDialog(false);
        setPendingDragResult(null);
      }}
    />
    <DragDropContext
      onDragEnd={handleDragEndWithFocusMode}
      onDragStart={() => startAutoScroll()}
    >
      <div
        ref={(el) => { if (el && autoScrollRef.current) autoScrollRef.current.kanbanEl = el; else if (el) autoScrollRef.current = { kanbanEl: el }; }}
        className="flex gap-3 md:gap-4 pb-6"
        style={{
          minHeight: '70vh',
          overflowX: 'auto',
          overflowY: 'visible',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {/* عمود الوارد — قبل المسودة على اليمين */}
        {!isFocusModeActive && showInbox && (
          <InboxColumn
            inboxItems={inboxItems}
            onConvertToTask={(item) => {
              const initialStatus = taskStatuses.find((s) => s.is_initial && s.is_active);
              if (initialStatus && onConvertInboxToTask) {
                onConvertInboxToTask(item, initialStatus.id);
              } else if (onConvertInboxToTask) {
                onConvertInboxToTask(item, null);
              }
            }}
            isCollapsed={inboxCollapsed}
            onToggleCollapse={() => setInboxCollapsed((v) => !v)}
            users={users}
            currentUser={currentUser}
            cardSettings={inboxCardSettings}
            onOpenInboxItem={(item) => {
              setInboxPanelId(item.id);
              setInboxPanelItem(item);
              setInboxPanelOpen(true);
            }}
          />
        )}

        {/* عمود التقويم — بعد الوارد */}
        {!isFocusModeActive && isCalendarVisible && (
          <OutlookCalendarColumn
            currentUser={currentUser}
            isCollapsed={calendarCollapsed}
            onToggleCollapse={() => setCalendarCollapsed((v) => !v)}
          />
        )}

        {/* عمود المسودة — أول عمود على اليمين */}
        {!isFocusModeActive && onConvertDraft && (
          <div
            className={`bg-amber-50/60 dark:bg-gray-800 rounded-lg p-3 md:p-4 shrink-0 flex flex-col border-2 border-dashed border-amber-300 transition-all duration-300 ${
              isDraftActuallyCollapsed
                ? "min-w-[50px] md:min-w-[50px] w-[50px] md:w-[50px] max-w-[50px] md:max-w-[50px] cursor-pointer"
                : "min-w-[100vw] md:min-w-[420px] w-[100vw] md:w-[420px] max-w-[100vw] md:max-w-[420px]"
            }`}
            style={{ minHeight: isDraftActuallyCollapsed ? 'auto' : 'calc(100vh - 200px)' }}
            onClick={() => isDraftActuallyCollapsed && setDraftCollapsedOverride(false)}
          >
            {isDraftActuallyCollapsed ? (
              <div className="flex flex-col items-center gap-2 py-2 hover:opacity-75 transition-opacity" title="فتح عمود المسودة">
                <FileText className="w-3 h-3 text-amber-600 shrink-0" />
                <div className="text-xs font-semibold text-amber-600" style={{ writingMode: 'vertical-rl', textOrientation: 'mixed', transform: 'rotate(180deg)', letterSpacing: '0.05em', maxHeight: '200px', overflow: 'hidden' }}>
                  المسودة
                </div>
                {draftTasks.length > 0 && (
                  <span className="text-[10px] font-bold text-amber-600 bg-amber-100 rounded-full px-1 py-0.5 min-w-[18px] text-center">{draftTasks.length}</span>
                )}
                <svg className="w-4 h-4 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z" />
                </svg>
              </div>
            ) : (
              <>
                <div className="mb-3">
                  <div
                    className="flex items-center gap-2 pb-2 border-b-2 border-amber-300 cursor-pointer hover:opacity-75 transition-opacity"
                    onClick={() => setDraftCollapsedOverride(true)}
                    title="طي عمود المسودة"
                  >
                    <FileText className="w-4 h-4 text-amber-600 shrink-0" />
                    <div className="flex flex-col leading-tight">
                      <h3 className="font-semibold text-amber-700">المسودة</h3>
                      <span className="text-[11px] text-amber-500">المهام التي أُنشئت ولم تُرسل للبدء</span>
                    </div>
                    <Badge variant="outline" className="mr-auto border-amber-300 text-amber-700">
                      {draftTasks.length}
                    </Badge>
                  </div>
                </div>
                <Droppable droppableId={DRAFT_COL} isDropDisabled={true} type="TASK">
                  {(provided) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      style={{ overflowY: 'visible', overflowX: 'hidden', flex: 1 }}
                      className="space-y-3 p-1 rounded-lg"
                    >
                      {draftTasks.length === 0 && (
                        <div className="text-center text-amber-400 text-xs py-10">لا توجد مسودات</div>
                      )}
                      {draftTasks.map((task, index) => (
                        <Draggable key={task.id} draggableId={task.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className={`${snapshot.isDragging ? "rotate-2 shadow-xl opacity-50" : ""}`}
                              style={{ ...provided.draggableProps.style, transformOrigin: 'center' }}
                            >
                              <TaskCardItem
                                task={task}
                                allTasks={optimisticTasks}
                                users={users}
                                taskStatuses={taskStatuses}
                                taskPriorities={taskPriorities}
                                cardSettings={cardSettings}
                                subtaskCardSettings={subtaskCardSettings}
                                taskTypeLabels={taskTypeLabels}
                                getSubTasksCount={getSubTasksCount}
                                getCommentsCount={getCommentsCount}
                                getUnreadCommentsCount={localGetUnreadCommentsCount}
                                getReminderText={getReminderText}
                                getRecurrenceText={getRecurrenceText}
                                getUserById={getUserById}
                                getStatusById={getStatusById}
                                isDragging={snapshot.isDragging}
                                isSubTask={false}
                                level={0}
                                showSubTasksTree={false}
                                taskSettings={taskSettings}
                                selectedTaskIds={selectedTaskIds}
                                onTaskSelect={onTaskSelect}
                                canEditTask={canEditTask ? canEditTask(task) : true}
                                currentUser={currentUser}
                                onCardClick={(taskId) => {
                                  setSlidePanelTaskId(taskId);
                                  setSlidePanelOpen(true);
                                }}
                              />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </>
            )}
          </div>
        )}

        {taskStatuses
          .filter((s) => s.is_active)
          .filter((s) => {
            // Hide focus columns when focus mode is not active
            if (!isFocusModeActive && s.is_focus_mode_eligible === true) {
              return false;
            }
            return true;
          })
          .map((status) => {
            // Get tasks for this status based on view mode - use optimisticTasks for instant UI updates
            let statusTasks;
            if (showSubTasksTree) {
              // Tree view: Only root tasks (no parent) - children will be rendered under their parent
              statusTasks = filteredTasks.filter(
                (t) => t.status_id === status.id && !t.parent_task_id
              ).map(t => {
                // Use optimistic version if available
                const optimisticTask = optimisticTasks.find(ot => ot.id === t.id);
                return optimisticTask || t;
              });
            } else {
              // Normal view: All tasks with this status (including subtasks)
              statusTasks = filteredTasks.filter(
                (t) => t.status_id === status.id
              ).map(t => {
                const optimisticTask = optimisticTasks.find(ot => ot.id === t.id);
                return optimisticTask || t;
              });
            }
            
            // Calculate counts for each date filter
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);
            
            const filterCounts = {
              overdue: 0,
              today: 0,
              tomorrow: 0,
              future: 0,
            };
            
            if (!status.is_final && !status.is_focus_mode_eligible) {
              statusTasks.forEach(task => {
                // Count overdue
                const overdueField = getFilterPreference(status.id, 'overdue') === 'start_date' ? task.start_date : task.due_date;
                if (overdueField) {
                  const taskDate = new Date(overdueField);
                  taskDate.setHours(0, 0, 0, 0);
                  if (taskDate < today) filterCounts.overdue++;
                }
                
                // Count today
                const todayField = getFilterPreference(status.id, 'today') === 'start_date' ? task.start_date : task.due_date;
                if (todayField) {
                  const taskDate = new Date(todayField);
                  taskDate.setHours(0, 0, 0, 0);
                  if (taskDate.getTime() === today.getTime()) filterCounts.today++;
                }
                
                // Count tomorrow
                const tomorrowField = getFilterPreference(status.id, 'tomorrow') === 'start_date' ? task.start_date : task.due_date;
                if (tomorrowField) {
                  const taskDate = new Date(tomorrowField);
                  taskDate.setHours(0, 0, 0, 0);
                  if (taskDate.getTime() === tomorrow.getTime()) filterCounts.tomorrow++;
                }
                
                // Count future
                const futureField = getFilterPreference(status.id, 'future') === 'start_date' ? task.start_date : task.due_date;
                if (futureField) {
                  const taskDate = new Date(futureField);
                  taskDate.setHours(0, 0, 0, 0);
                  if (taskDate > tomorrow) filterCounts.future++;
                }
              });
            }
            
            // تطبيق الترتيب على المهام
            statusTasks = applySortToTasks(statusTasks, status.id);

            // Apply date filters for this specific column
            if (!status.is_final && !status.is_focus_mode_eligible) {
              const columnFilters = dateFiltersPerColumn[status.id];
              if (columnFilters) {
                statusTasks = statusTasks.filter(task => {
                  // If any filter is active for THIS column
                  const hasActiveFilter = columnFilters.overdue || columnFilters.today || columnFilters.tomorrow || columnFilters.future;
                  if (!hasActiveFilter) return true;
                  
                  let matches = false;
                  
                  // Overdue filter
                  if (columnFilters.overdue) {
                    const preference = getFilterPreference(status.id, 'overdue');
                    if (preference === 'both') {
                      // Check BOTH start_date AND due_date (both must be overdue)
                      const startDateField = task.start_date;
                      const dueDateField = task.due_date;
                      let startDateIsOverdue = false;
                      let dueDateIsOverdue = false;
                      if (startDateField) {
                        const taskDate = new Date(startDateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate < today) startDateIsOverdue = true;
                      }
                      if (dueDateField) {
                        const taskDate = new Date(dueDateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate < today) dueDateIsOverdue = true;
                      }
                      if (startDateIsOverdue && dueDateIsOverdue) matches = true;
                    } else {
                      const dateField = preference === 'start_date' ? task.start_date : task.due_date;
                      if (dateField) {
                        const taskDate = new Date(dateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate < today) matches = true;
                      }
                    }
                  }
                  
                  // Today filter
                  if (columnFilters.today) {
                    const preference = getFilterPreference(status.id, 'today');
                    if (preference === 'both') {
                      // Check BOTH start_date AND due_date (both must be today)
                      const startDateField = task.start_date;
                      const dueDateField = task.due_date;
                      let startDateIsToday = false;
                      let dueDateIsToday = false;
                      if (startDateField) {
                        const taskDate = new Date(startDateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate.getTime() === today.getTime()) startDateIsToday = true;
                      }
                      if (dueDateField) {
                        const taskDate = new Date(dueDateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate.getTime() === today.getTime()) dueDateIsToday = true;
                      }
                      if (startDateIsToday && dueDateIsToday) matches = true;
                    } else {
                      const dateField = preference === 'start_date' ? task.start_date : task.due_date;
                      if (dateField) {
                        const taskDate = new Date(dateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate.getTime() === today.getTime()) matches = true;
                      }
                    }
                  }
                  
                  // Tomorrow filter
                  if (columnFilters.tomorrow) {
                    const preference = getFilterPreference(status.id, 'tomorrow');
                    if (preference === 'both') {
                      // Check BOTH start_date AND due_date (both must be tomorrow)
                      const startDateField = task.start_date;
                      const dueDateField = task.due_date;
                      let startDateIsTomorrow = false;
                      let dueDateIsTomorrow = false;
                      if (startDateField) {
                        const taskDate = new Date(startDateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate.getTime() === tomorrow.getTime()) startDateIsTomorrow = true;
                      }
                      if (dueDateField) {
                        const taskDate = new Date(dueDateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate.getTime() === tomorrow.getTime()) dueDateIsTomorrow = true;
                      }
                      if (startDateIsTomorrow && dueDateIsTomorrow) matches = true;
                    } else {
                      const dateField = preference === 'start_date' ? task.start_date : task.due_date;
                      if (dateField) {
                        const taskDate = new Date(dateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate.getTime() === tomorrow.getTime()) matches = true;
                      }
                    }
                  }
                  
                  // Future filter
                  if (columnFilters.future) {
                    const preference = getFilterPreference(status.id, 'future');
                    if (preference === 'both') {
                      // Check BOTH start_date AND due_date (both must be in future)
                      const startDateField = task.start_date;
                      const dueDateField = task.due_date;
                      let startDateIsFuture = false;
                      let dueDateIsFuture = false;
                      if (startDateField) {
                        const taskDate = new Date(startDateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate > tomorrow) startDateIsFuture = true;
                      }
                      if (dueDateField) {
                        const taskDate = new Date(dueDateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate > tomorrow) dueDateIsFuture = true;
                      }
                      if (startDateIsFuture && dueDateIsFuture) matches = true;
                    } else {
                      const dateField = preference === 'start_date' ? task.start_date : task.due_date;
                      if (dateField) {
                        const taskDate = new Date(dateField);
                        taskDate.setHours(0, 0, 0, 0);
                        if (taskDate > tomorrow) matches = true;
                      }
                    }
                  }
                  
                  return matches;
                });
              }
            }
            
            // Focus mode styling - use all tasks count not just filtered
            const isFocusColumn = status.is_focus_mode_eligible === true;
            const isBlurred = isFocusModeActive && !isFocusColumn;
            const maxTasks = status.max_tasks_in_focus_mode || 3;
            // Count ALL tasks in this status, not just filtered ones
            const allTasksInStatusArray = tasks.filter(t => t.status_id === status.id);
            const allTasksInStatusCount = allTasksInStatusArray.length;
            const isAtLimit = isFocusModeActive && isFocusColumn && allTasksInStatusCount >= maxTasks;
            const isDropDisabled = isBlurred || isAtLimit;
            
            // Check if column is empty based on DISPLAYED tasks (after filtering)
            const isEmpty = statusTasks.length === 0;
            const isFinalStatus = status.is_final === true;
            // طوي العمود إذا: (فارغ) أو (نهائي وإعداد الطي مفعل)
            const isCollapsed = collapsedEmptyColumns[status.id] === true && (isEmpty || isFinalStatus);
            
            return (
              <div 
                key={status.id} 
                className={`bg-gray-100 dark:bg-gray-800 rounded-lg p-3 md:p-4 min-w-[100vw] md:min-w-[420px] w-[100vw] md:w-[420px] max-w-[100vw] md:max-w-[420px] shrink-0 transition-all duration-300 flex flex-col ${
                  isBlurred ? "opacity-20 blur-[3px]" : ""
                } ${isFocusModeActive && isFocusColumn ? "ring-2 ring-indigo-400 shadow-lg" : ""} ${
                  isCollapsed ? "min-w-[50px] md:min-w-[50px] w-[50px] md:w-[50px] max-w-[50px] md:max-w-[50px] cursor-pointer" : ""
                }`}
                style={{ minHeight: isCollapsed ? 'auto' : 'calc(100vh - 200px)' }}
                onClick={() => isCollapsed && toggleColumnCollapse(status.id)}
              >
                <div className="mb-3">
                  {isCollapsed ? (
                    <div
                      className="flex flex-col items-center gap-2 py-2 hover:opacity-75 transition-opacity"
                      title={`فتح عمود ${status.name}`}
                    >
                      <div 
                        className="w-3 h-3 rounded-full shrink-0" 
                        style={{ backgroundColor: status.color }}
                      />
                      <div
                        className="text-xs font-semibold text-gray-500 hover:text-gray-700 transition-colors"
                        style={{ writingMode: 'vertical-rl', textOrientation: 'mixed', transform: 'rotate(180deg)', letterSpacing: '0.05em', maxHeight: '200px', overflow: 'hidden' }}
                      >
                        {status.name}
                      </div>
                      {statusTasks.length > 0 && (
                        <span className="text-[10px] font-bold text-gray-500 bg-gray-200 rounded-full px-1 py-0.5 min-w-[18px] text-center">
                          {statusTasks.length}
                        </span>
                      )}
                      <svg 
                        className="w-4 h-4 text-gray-400" 
                        fill="currentColor" 
                        viewBox="0 0 24 24"
                      >
                        <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z" />
                      </svg>
                    </div>
                  ) : (
                    <>
                    <div
                      className="flex items-center gap-2 pb-2 border-b-2 cursor-pointer hover:opacity-75 transition-opacity"
                      style={{ borderColor: status.color }}
                      onClick={() => toggleColumnCollapse(status.id)}
                      title={`طي عمود ${status.name}`}
                    >
                      {isEmpty && (
                        <button
                          onClick={() => toggleColumnCollapse(status.id)}
                          className="text-gray-400 hover:text-gray-600 transition-colors"
                          title={`طي عمود ${status.name}`}
                        >
                          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
                          </svg>
                        </button>
                      )}
                      {onTaskSelect && (
                        <input
                          type="checkbox"
                          checked={statusTasks.length > 0 && statusTasks.every(t => selectedTaskIds.includes(t.id))}
                          onChange={(e) => {
                            if (e.target.checked) {
                              statusTasks.forEach(t => { if (!selectedTaskIds.includes(t.id)) onTaskSelect(t.id); });
                            } else {
                              statusTasks.forEach(t => { if (selectedTaskIds.includes(t.id)) onTaskSelect(t.id); });
                            }
                          }}
                          className="w-4 h-4 rounded border-gray-300"
                        />
                      )}
                      <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: status.color }} />
                      <div className="flex flex-col leading-tight">
                        <h3 className="font-semibold">{status.name}</h3>
                        {status.subtitle && (
                          <span className="text-[11px] text-gray-400">{status.subtitle}</span>
                        )}
                      </div>
                      {isFocusModeActive && isFocusColumn && (
                        <Badge className={`${isAtLimit ? "bg-red-100 text-red-700" : "bg-indigo-100 text-indigo-700"}`}>
                          {allTasksInStatusCount}/{maxTasks}
                        </Badge>
                      )}
                      {(!isFocusModeActive || !isFocusColumn) && (
                        <Badge variant="outline" className="mr-auto">
                          {statusTasks.length}
                        </Badge>
                      )}
                    </div>
                  
                  {/* Date Filters - only for non-final, non-focus columns */}
                  {!status.is_final && !isFocusColumn && (
                    <div className="flex gap-0.5 mt-2">
                      <button
                        onClick={() => {
                          setDateFiltersPerColumn(prev => ({
                            ...prev,
                            [status.id]: {
                              overdue: false,
                              today: false,
                              tomorrow: false,
                              future: false
                            }
                          }));
                        }}
                        className={`flex items-center gap-0.5 px-1 py-0.5 rounded text-[10px] font-medium transition-all ${
                          !dateFiltersPerColumn[status.id]?.overdue && 
                          !dateFiltersPerColumn[status.id]?.today && 
                          !dateFiltersPerColumn[status.id]?.tomorrow && 
                          !dateFiltersPerColumn[status.id]?.future
                            ? "bg-gray-500 text-white shadow-sm"
                            : "bg-white text-gray-600 border border-gray-200 hover:border-gray-300 hover:text-gray-700"
                        }`}
                      >
                        <Calendar className="w-2.5 h-2.5" />
                        <span>الكل</span>
                        <span className={`px-0.5 rounded-full text-[9px] font-bold ${
                          !dateFiltersPerColumn[status.id]?.overdue && 
                          !dateFiltersPerColumn[status.id]?.today && 
                          !dateFiltersPerColumn[status.id]?.tomorrow && 
                          !dateFiltersPerColumn[status.id]?.future
                            ? "bg-gray-600"
                            : "bg-gray-100 text-gray-700"
                        }`}>
                          {statusTasks.length}
                        </span>
                      </button>

                      <TooltipProvider>
                        <Tooltip>
                          <ContextMenu>
                            <ContextMenuTrigger asChild>
                              <TooltipTrigger asChild>
                                <button
                                  onClick={() => {
                                    setDateFiltersPerColumn(prev => ({
                                      ...prev,
                                      [status.id]: {
                                        ...prev[status.id],
                                        overdue: !prev[status.id]?.overdue
                                      }
                                    }));
                                  }}
                                  className={`flex items-center gap-0.5 px-1 py-0.5 rounded text-[10px] font-medium transition-all ${
                                    dateFiltersPerColumn[status.id]?.overdue
                                      ? "bg-red-500 text-white shadow-sm"
                                      : "bg-white text-gray-600 border border-gray-200 hover:border-red-300 hover:text-red-600"
                                  }`}
                                >
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  <span>متأخرة</span>
                                  {filterCounts.overdue > 0 && (
                                    <span className={`px-0.5 rounded-full text-[9px] font-bold ${
                                      dateFiltersPerColumn[status.id]?.overdue
                                        ? "bg-red-600"
                                        : "bg-red-100 text-red-700"
                                    }`}>
                                      {filterCounts.overdue}
                                    </span>
                                  )}
                                </button>
                              </TooltipTrigger>
                            </ContextMenuTrigger>
                            <TooltipContent>
                              <p>
                                {getFilterPreference(status.id, 'overdue') === 'both' 
                                  ? 'متأخر في البداية والإستحقاق' 
                                  : getFilterPreference(status.id, 'overdue') === 'start_date' 
                                  ? 'متأخر في بدء التنفيذ' 
                                  : 'متأخر في إنجاز المهمة'}
                              </p>
                            </TooltipContent>
                        <ContextMenuContent>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'overdue', 'both')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'overdue') === 'both' && '✓ '}
                              <span className="font-medium">الكل</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">متأخر في البداية والإستحقاق</span>
                          </ContextMenuItem>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'overdue', 'start_date')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'overdue') === 'start_date' && '✓ '}
                              <span className="font-medium">تاريخ البداية</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">متأخر في بدء التنفيذ</span>
                          </ContextMenuItem>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'overdue', 'due_date')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'overdue') === 'due_date' && '✓ '}
                              <span className="font-medium">تاريخ الاستحقاق</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">متأخر في إنجاز المهمة</span>
                          </ContextMenuItem>
                        </ContextMenuContent>
                          </ContextMenu>
                        </Tooltip>
                      </TooltipProvider>

                      <TooltipProvider>
                        <Tooltip>
                          <ContextMenu>
                            <ContextMenuTrigger asChild>
                              <TooltipTrigger asChild>
                                <button
                                  onClick={() => {
                                    setDateFiltersPerColumn(prev => ({
                                      ...prev,
                                      [status.id]: {
                                        ...prev[status.id],
                                        today: !prev[status.id]?.today
                                      }
                                    }));
                                  }}
                                  className={`flex items-center gap-0.5 px-1 py-0.5 rounded text-[10px] font-medium transition-all ${
                                    dateFiltersPerColumn[status.id]?.today
                                      ? "bg-blue-500 text-white shadow-sm"
                                      : "bg-white text-gray-600 border border-gray-200 hover:border-blue-300 hover:text-blue-600"
                                  }`}
                                >
                                  <CalendarClock className="w-2.5 h-2.5" />
                                  <span>اليوم</span>
                                  {filterCounts.today > 0 && (
                                    <span className={`px-0.5 rounded-full text-[9px] font-bold ${
                                      dateFiltersPerColumn[status.id]?.today
                                        ? "bg-blue-600"
                                        : "bg-blue-100 text-blue-700"
                                    }`}>
                                      {filterCounts.today}
                                    </span>
                                  )}
                                </button>
                              </TooltipTrigger>
                            </ContextMenuTrigger>
                            <TooltipContent>
                              <p>
                                {getFilterPreference(status.id, 'today') === 'both' 
                                  ? 'مهام تبدأ اليوم وتنتهي اليوم' 
                                  : getFilterPreference(status.id, 'today') === 'start_date' 
                                  ? 'مهام تبدأ اليوم' 
                                  : 'مهام تنتهي اليوم'}
                              </p>
                            </TooltipContent>
                        <ContextMenuContent>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'today', 'both')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'today') === 'both' && '✓ '}
                              <span className="font-medium">الكل</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">مهام تبدأ اليوم وتنتهي اليوم</span>
                          </ContextMenuItem>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'today', 'start_date')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'today') === 'start_date' && '✓ '}
                              <span className="font-medium">تاريخ البداية</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">مهام تبدأ اليوم</span>
                          </ContextMenuItem>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'today', 'due_date')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'today') === 'due_date' && '✓ '}
                              <span className="font-medium">تاريخ الاستحقاق</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">مهام تنتهي اليوم</span>
                          </ContextMenuItem>
                        </ContextMenuContent>
                          </ContextMenu>
                        </Tooltip>
                      </TooltipProvider>

                      <TooltipProvider>
                        <Tooltip>
                          <ContextMenu>
                            <ContextMenuTrigger asChild>
                              <TooltipTrigger asChild>
                                <button
                                  onClick={() => {
                                    setDateFiltersPerColumn(prev => ({
                                      ...prev,
                                      [status.id]: {
                                        ...prev[status.id],
                                        tomorrow: !prev[status.id]?.tomorrow
                                      }
                                    }));
                                  }}
                                  className={`flex items-center gap-0.5 px-1 py-0.5 rounded text-[10px] font-medium transition-all ${
                                    dateFiltersPerColumn[status.id]?.tomorrow
                                      ? "bg-green-500 text-white shadow-sm"
                                      : "bg-white text-gray-600 border border-gray-200 hover:border-green-300 hover:text-green-600"
                                  }`}
                                >
                                  <CalendarCheck className="w-2.5 h-2.5" />
                                  <span>غداً</span>
                                  {filterCounts.tomorrow > 0 && (
                                    <span className={`px-0.5 rounded-full text-[9px] font-bold ${
                                      dateFiltersPerColumn[status.id]?.tomorrow
                                        ? "bg-green-600"
                                        : "bg-green-100 text-green-700"
                                    }`}>
                                      {filterCounts.tomorrow}
                                    </span>
                                  )}
                                </button>
                              </TooltipTrigger>
                            </ContextMenuTrigger>
                            <TooltipContent>
                              <p>
                                {getFilterPreference(status.id, 'tomorrow') === 'both' 
                                  ? 'مهام تبدأ غداً وتنتهي غداً' 
                                  : getFilterPreference(status.id, 'tomorrow') === 'start_date' 
                                  ? 'مهام تبدأ غداً' 
                                  : 'مهام تنتهي غداً'}
                              </p>
                            </TooltipContent>
                        <ContextMenuContent>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'tomorrow', 'both')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'tomorrow') === 'both' && '✓ '}
                              <span className="font-medium">الكل</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">مهام تبدأ غداً وتنتهي غداً</span>
                          </ContextMenuItem>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'tomorrow', 'start_date')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'tomorrow') === 'start_date' && '✓ '}
                              <span className="font-medium">تاريخ البداية</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">مهام تبدأ غداً</span>
                          </ContextMenuItem>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'tomorrow', 'due_date')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'tomorrow') === 'due_date' && '✓ '}
                              <span className="font-medium">تاريخ الاستحقاق</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">مهام تنتهي غداً</span>
                          </ContextMenuItem>
                        </ContextMenuContent>
                          </ContextMenu>
                        </Tooltip>
                      </TooltipProvider>

                      <TooltipProvider>
                        <Tooltip>
                          <ContextMenu>
                            <ContextMenuTrigger asChild>
                              <TooltipTrigger asChild>
                                <button
                                  onClick={() => {
                                    setDateFiltersPerColumn(prev => ({
                                      ...prev,
                                      [status.id]: {
                                        ...prev[status.id],
                                        future: !prev[status.id]?.future
                                      }
                                    }));
                                  }}
                                  className={`flex items-center gap-0.5 px-1 py-0.5 rounded text-[10px] font-medium transition-all ${
                                    dateFiltersPerColumn[status.id]?.future
                                      ? "bg-purple-500 text-white shadow-sm"
                                      : "bg-white text-gray-600 border border-gray-200 hover:border-purple-300 hover:text-purple-600"
                                  }`}
                                >
                                  <CalendarDays className="w-2.5 h-2.5" />
                                  <span>مستقبلية</span>
                                  {filterCounts.future > 0 && (
                                    <span className={`px-0.5 rounded-full text-[9px] font-bold ${
                                      dateFiltersPerColumn[status.id]?.future
                                        ? "bg-purple-600"
                                        : "bg-purple-100 text-purple-700"
                                    }`}>
                                      {filterCounts.future}
                                    </span>
                                  )}
                                </button>
                              </TooltipTrigger>
                            </ContextMenuTrigger>
                            <TooltipContent>
                              <p>
                                {getFilterPreference(status.id, 'future') === 'both' 
                                  ? 'مهام تبدأ في المستقبل وتنتهي في المستقبل' 
                                  : getFilterPreference(status.id, 'future') === 'start_date' 
                                  ? 'مهام تبدأ في المستقبل' 
                                  : 'مهام تنتهي في المستقبل'}
                              </p>
                            </TooltipContent>
                        <ContextMenuContent>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'future', 'both')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'future') === 'both' && '✓ '}
                              <span className="font-medium">الكل</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">مهام تبدأ في المستقبل وتنتهي في المستقبل</span>
                          </ContextMenuItem>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'future', 'start_date')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'future') === 'start_date' && '✓ '}
                              <span className="font-medium">تاريخ البداية</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">مهام تبدأ في المستقبل</span>
                          </ContextMenuItem>
                          <ContextMenuItem onClick={() => saveFilterPreference(status.id, 'future', 'due_date')} className="flex-col items-start gap-0.5">
                            <div className="flex items-center gap-2">
                              {getFilterPreference(status.id, 'future') === 'due_date' && '✓ '}
                              <span className="font-medium">تاريخ الاستحقاق</span>
                            </div>
                            <span className="text-xs text-gray-500 mr-4">مهام تنتهي في المستقبل</span>
                          </ContextMenuItem>
                        </ContextMenuContent>
                          </ContextMenu>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  )}
                  </>
                  )}
                </div>
                <Droppable droppableId={status.id} isDropDisabled={isBlurred || isCollapsed} type="TASK">
                  {(provided, snapshot) => {
                    const canDropHere = status.can_assignee_move_to !== false;
                    const isEmptyCol = statusTasks.length === 0;
                    return (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      style={{ overflowY: 'visible', overflowX: 'hidden', flex: 1, display: isCollapsed ? 'none' : undefined }}
                      className={`space-y-3 p-1 rounded-lg transition-all duration-150 relative ${
                        snapshot.isDraggingOver
                          ? (canDropHere
                              ? "bg-teal-50 ring-2 ring-teal-400 ring-inset"
                              : "bg-red-50 ring-2 ring-red-400 ring-inset")
                          : isAtLimit ? "bg-red-50" : ""
                      }`}
                    >
                      {/* تلميح الإفلات الواضح للعمود الفارغ */}
                      {isEmptyCol && (
                        <div className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed py-14 text-center transition-colors ${
                          snapshot.isDraggingOver
                            ? (canDropHere ? "border-teal-400 bg-teal-100/50 text-teal-700" : "border-red-400 bg-red-100/50 text-red-700")
                            : "border-gray-300 text-gray-400"
                        }`}>
                          <ArrowDownToLine className="w-6 h-6" />
                          <p className="text-xs font-medium">
                            {snapshot.isDraggingOver
                              ? (canDropHere ? "أفلت المهمة هنا" : "غير مسموح بالإفلات هنا")
                              : "أفلت المهمة هنا"}
                          </p>
                        </div>
                      )}
                      {statusTasks.map((task, index) => (
                        <Draggable key={task.id} draggableId={task.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className={`${snapshot.isDragging ? "rotate-2 shadow-xl opacity-50" : ""}`}
                              style={{
                                ...provided.draggableProps.style,
                                transformOrigin: 'center',
                              }}
                            >
                              <TaskCardItem
                                task={task}
                                allTasks={optimisticTasks}
                                users={users}
                                taskStatuses={taskStatuses}
                                taskPriorities={taskPriorities}
                                cardSettings={cardSettings}
                                subtaskCardSettings={subtaskCardSettings}
                                taskTypeLabels={taskTypeLabels}
                                getSubTasksCount={getSubTasksCount}
                                getCommentsCount={getCommentsCount}
                                getUnreadCommentsCount={localGetUnreadCommentsCount}
                                getReminderText={getReminderText}
                                getRecurrenceText={getRecurrenceText}
                                getUserById={getUserById}
                                getStatusById={getStatusById}
                                isDragging={snapshot.isDragging}
                                isSubTask={!!task.parent_task_id}
                                level={0}
                                showSubTasksTree={showSubTasksTree}
                                taskSettings={taskSettings}
                                selectedTaskIds={selectedTaskIds}
                                onTaskSelect={onTaskSelect}
                                onDeleteTask={canDeleteTask && canDeleteTask(task) ? onDeleteTask : undefined}
                                canEditTask={canEditTask ? canEditTask(task) : true}
                                currentUser={currentUser}
                                onReviewApprove={onReviewApprove}
                                onReviewReject={onReviewReject}
                                onCardClick={(taskId) => {
                                  setSlidePanelTaskId(taskId);
                                  setSlidePanelOpen(true);
                                }}
                                 />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                    );
                  }}
                </Droppable>
              </div>
            );
          })}

      </div>
    </DragDropContext>
    </>
  );
}