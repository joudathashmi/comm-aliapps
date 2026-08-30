import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, getDueDateStatus } from "@/components/utils/dateHelpers";
import { ADDITIONAL_FIELDS } from "./TasksCustomizeDialog";
import {
  Edit,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ListTodo,
  Link as LinkIcon,
  Mail,
  Paperclip,
  MessageSquare,
  GitBranch,
  Clock,
  Trash2,
  Copy,
  CopyPlus,
  CheckSquare,
  Users,
  CheckCircle2,
  X,
  GitMerge,
} from "lucide-react";
import QualityRatingDialog from "./QualityRatingDialog";
import TaskCommentsSlidePanel from "./TaskCommentsSlidePanel";
import InboxSlidePanel from "./InboxSlidePanel";

export default function TaskCardItem({ 
  task, 
  allTasks,
  users,
  taskStatuses,
  taskPriorities,
  cardSettings,
  subtaskCardSettings,
  taskTypeLabels,
  getSubTasksCount,
  getCommentsCount,
  getUnreadCommentsCount,
  getReminderText,
  getRecurrenceText,
  getUserById,
  getStatusById,
  isDragging,
  isSubTask = false,
  level = 0,
  showSubTasksTree = false,
  isLastChild = false,
  taskSettings,
  selectedTaskIds = [],
  onTaskSelect,
  onDeleteTask,
  canEditTask = true,
  currentUser,
  onReviewApprove,
  onReviewReject,
  onCardClick,
}) {
  const [isExpanded, setIsExpanded] = React.useState(true);
  const [isCardExpanded, setIsCardExpanded] = React.useState(false);
  const [showRejectForm, setShowRejectForm] = React.useState(false);
  const [rejectReason, setRejectReason] = React.useState("");
  const [rejectTargetStatusId, setRejectTargetStatusId] = React.useState("");
  const [showQualityDialog, setShowQualityDialog] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [copiedNumber, setCopiedNumber] = React.useState(false);
  const [showCommentsPanel, setShowCommentsPanel] = React.useState(false);
  const [showInboxPanel, setShowInboxPanel] = React.useState(false);

  const copyToClipboard = (text) => {
    if (navigator.clipboard && document.hasFocus()) {
      return navigator.clipboard.writeText(text);
    }
    // fallback for iframe / unfocused document
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.focus();
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
    return Promise.resolve();
  };

  const handleCopyTitle = (e) => {
    e.preventDefault();
    e.stopPropagation();
    copyToClipboard(task.title || "").then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };

  const handleCopyNumber = (e) => {
    e.preventDefault();
    e.stopPropagation();
    copyToClipboard(task.task_number || "").then(() => {
      setCopiedNumber(true);
      setTimeout(() => setCopiedNumber(false), 1500);
    }).catch(() => {});
  };
  
  React.useEffect(() => {
    if (showSubTasksTree) {
      setIsExpanded(true);
    }
  }, [showSubTasksTree]);

  // في وضع المراجعة: نعرض المنفذ الأصلي من executor_ids، وليس المراجع (assignee_ids)
  const isReviewMode = task.assignment_type === "review";
  const displayedIds = isReviewMode && (task.executor_ids || []).length > 0
    ? task.executor_ids
    : (task.assignee_ids || []);
  const assignees = displayedIds.map((id) => getUserById(id));
  const assigner = getUserById(task.assigner_id);
  
  const childTasks = showSubTasksTree ? allTasks.filter(t => t.parent_task_id === task.id) : [];
  const hasChildren = childTasks.length > 0;
  
  const parentTask = !showSubTasksTree && task.parent_task_id ? allTasks.find(t => t.id === task.parent_task_id) : null;

  const isCompactSubtask = showSubTasksTree && level > 0;
  const isSubTaskItem = !!task.parent_task_id;
  const activeSettings = isSubTaskItem && subtaskCardSettings ? subtaskCardSettings : cardSettings;

  // احترام ترتيب additionalFields عند عرض الحقول
  const additionalFieldsOrdered = activeSettings.additionalFields || [];
  const visibleFieldsSet = new Set(activeSettings.visibleFields || []);
  const visibleFields = additionalFieldsOrdered.filter(f => visibleFieldsSet.has(f));
  const hiddenFields = additionalFieldsOrdered.filter(f => !visibleFieldsSet.has(f));
  const hasHiddenFields = hiddenFields.length > 0;
  
  const isSelected = selectedTaskIds?.includes(task.id);
  
  const priority = taskPriorities?.find(p => p.id === task.priority_id);
  const status = getStatusById?.(task.status_id);
  
  // تصنيف المهمة
  const classificationColor = task.task_classification === "meeting" ? "#f97316" : "#0ea5e9";
  const classificationLabel = task.task_classification === "meeting" ? "اجتماع" : "مهمة";
  const ClassificationIcon = task.task_classification === "meeting" ? Users : CheckSquare;

  // شريط المراجعة: يظهر للمنشئ عندما تكون المهمة في حالة تتطلب مراجعته
  const isReviewBarVisible = React.useMemo(() => {
    if (!currentUser || !status) return false;
    if (!status.requires_assigner_review) return false;
    const isAdmin = currentUser?.role === 'admin';
    const isAssigner = task.assigner_id === currentUser?.id || task.created_by === currentUser?.email;
    return isAdmin || isAssigner;
  }, [currentUser, status, task.assigner_id, task.created_by]);

  const renderFieldValue = (fieldKey) => {
    const fieldDef = ADDITIONAL_FIELDS.find(f => f.key === fieldKey);
    if (!fieldDef) return null;

    let value = null;
    switch (fieldKey) {
      case "start_date":
        value = task.start_date ? formatDateTime(task.start_date) : null;
        break;
      case "created_date":
        value = task.created_date ? formatDateTime(task.created_date) : null;
        break;
      case "updated_date":
        value = task.updated_date ? formatDateTime(task.updated_date) : null;
        break;
      case "last_updated_by":
        const updater = users.find(u => u.id === task.last_updated_by);
        value = updater?.display_name || updater?.email || null;
        break;
      case "completed_date":
        value = task.completed_date ? formatDateTime(task.completed_date) : null;
        break;
      case "estimated_hours":
        value = task.estimated_hours ? `${task.estimated_hours} ساعة` : null;
        break;
      case "actual_hours":
        value = task.actual_hours ? `${task.actual_hours} ساعة` : null;
        break;
      case "progress_percentage":
        value = task.progress_percentage !== undefined ? `${task.progress_percentage}%` : null;
        break;
      case "task_type":
        value = taskTypeLabels[task.task_type] || null;
        break;
      case "location":
        value = task.location || null;
        break;
      case "link":
        value = task.link ? (
          <a 
            href={task.link} 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-teal-600 hover:text-teal-800 hover:underline flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <LinkIcon className="w-3 h-3" />
            <span className="truncate max-w-[150px]" title={task.link}>{task.link}</span>
          </a>
        ) : null;
        break;
      case "linked_inbox":
        value = task.inbox_item_id ? (
          <button
            onClick={(e) => { e.stopPropagation(); setShowInboxPanel(true); }}
            className="flex items-center gap-1 text-blue-600 font-medium hover:text-blue-800 hover:underline transition-colors"
            title="عرض البريد المرتبط"
          >
            <Mail className="w-3.5 h-3.5" />
            عرض البريد
          </button>
        ) : null;
        break;
      case "assigner":
        value = assigner?.display_name || assigner?.email || null;
        break;
      case "description":
        value = task.description ? task.description.substring(0, 50) + (task.description.length > 50 ? "..." : "") : null;
        break;
      case "attachments_count":
        value = task.attachments?.length > 0 ? (
          <span className="flex items-center gap-1 text-gray-600">
            <Paperclip className="w-3.5 h-3.5" />
            {task.attachments.length} مرفق
          </span>
        ) : null;
        break;
      case "comments_count": {
        const commentsCountVal = getCommentsCount(task.id);
        value = (
          <button
            onClick={(e) => { e.stopPropagation(); setShowCommentsPanel(true); }}
            className="flex items-center gap-1 text-teal-600 font-medium hover:text-teal-800 hover:underline transition-colors"
            title="عرض التعليقات"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            {commentsCountVal > 0 ? `${commentsCountVal} تعليق` : 'تعليقات'}
          </button>
        );
        break;
      }
      case "subtasks_count":
        const subtasksCount = getSubTasksCount(task.id);
        value = subtasksCount > 0 ? (
          <span className="flex items-center gap-1 text-purple-600 font-medium">
            <ListTodo className="w-3.5 h-3.5" />
            {subtasksCount} مهمة فرعية
          </span>
        ) : null;
        break;
      case "checklist_count": {
        const checklist = task.sub_tasks_checklist || [];
        if (checklist.length > 0) {
          const completedCount = checklist.filter(item => item.completed).length;
          const total = checklist.length;
          const percentage = Math.round((completedCount / total) * 100);
          value = (
            <span className={`flex items-center gap-1 font-medium ${completedCount === total ? 'text-green-600' : 'text-orange-600'}`}>
              <CheckSquare className="w-3.5 h-3.5" />
              {completedCount}/{total} ({percentage}%)
            </span>
          );
        } else {
          value = null;
        }
        break;
      }
      case "recurrence":
        value = getRecurrenceText(task.recurrence);
        break;
      case "reminder":
        value = getReminderText(task.reminder);
        break;
      case "duration_rating": {
        const completedD = task.completed_date;
        const startD = task.start_date;
        const dueD = task.due_date;
        // احتياطي: احسب estimated_hours من start_date و due_date إذا لم يكن محفوظاً
        const estimatedFromDates = (!task.estimated_hours && startD && dueD)
          ? parseFloat((Math.abs(new Date(dueD) - new Date(startD)) / 3600000).toFixed(2))
          : null;
        const estimated = task.estimated_hours || estimatedFromDates;
        const savedActual = task.actual_hours;
        const computedActual = (!savedActual && completedD && startD)
          ? parseFloat((Math.abs(new Date(completedD) - new Date(startD)) / 3600000).toFixed(2))
          : savedActual;
        if (computedActual > 0 && estimated > 0) {
          const ratio = Math.round((estimated / computedActual) * 100);
          const levels = (taskSettings?.completion_rating_levels || [
            { label: "ممتاز", min_percentage: 100, color: "#16a34a", icon: "⚡" },
            { label: "جيد",   min_percentage: 80,  color: "#2563eb", icon: "✅" },
            { label: "مقبول", min_percentage: 50,  color: "#ea580c", icon: "⚠️" },
            { label: "ضعيف",  min_percentage: 0,   color: "#dc2626", icon: "🔴" },
          ]).slice().sort((a, b) => b.min_percentage - a.min_percentage);
          const level = levels.find(l => ratio >= l.min_percentage) || levels[levels.length - 1];
          value = (
            <span className="flex items-center gap-1 font-medium" style={{ color: level.color }}>
              <span>{level.icon}</span>
              <span>{level.label}</span>
              <span className="text-gray-400">({ratio}%)</span>
            </span>
          );
        }
        break;
      }
      case "quality_rating": {
        if (task.quality_rating_value != null) {
          const qLevels = (taskSettings?.quality_rating_levels || [
            { label: "ممتاز",    value: 5, color: "#16a34a", icon: "⭐⭐⭐⭐⭐" },
            { label: "جيد جداً", value: 4, color: "#2563eb", icon: "⭐⭐⭐⭐" },
            { label: "جيد",      value: 3, color: "#0891b2", icon: "⭐⭐⭐" },
            { label: "مقبول",    value: 2, color: "#ea580c", icon: "⭐⭐" },
            { label: "ضعيف",     value: 1, color: "#dc2626", icon: "⭐" },
          ]);
          const qLevel = qLevels.find(l => l.value === task.quality_rating_value);
          if (qLevel) {
            value = (
              <span className="flex items-center gap-1 font-medium" style={{ color: qLevel.color }}>
                <span>{qLevel.icon}</span>
                <span>{qLevel.label}</span>
              </span>
            );
          }
        }
        break;
      }
      case "draft_created_date":
        value = task.draft_created_date ? formatDateTime(task.draft_created_date) : null;
        break;
      case "converted_from_draft_date":
        value = task.converted_from_draft_date ? formatDateTime(task.converted_from_draft_date) : null;
        break;
      case "due_date":
        value = task.due_date ? formatDateTime(task.due_date) : null;
        break;
      case "due_date_countdown":
        if (task.due_date) {
          const dueDateStatus = getDueDateStatus(task, taskSettings, taskStatuses);
          if (dueDateStatus) {
            value = (
              <span 
                className="flex items-center gap-1 font-medium"
                style={{ color: dueDateStatus.color }}
              >
                <Clock className="w-3.5 h-3.5" />
                {dueDateStatus.fullText}
              </span>
            );
          }
        }
        break;
      default:
        value = null;
    }

    if (!value) return null;

    return (
      <tr key={fieldKey} className="border-b border-gray-100 last:border-b-0">
        <td className="py-1 pl-2 text-gray-400 whitespace-nowrap border-l border-gray-100">{fieldDef.label}</td>
        <td className="py-1 pr-2 text-gray-600 max-w-[140px] truncate" title={typeof value === 'string' ? value : undefined}>{value}</td>
      </tr>
    );
  };

  return (
    <div className="relative group">
      {isCompactSubtask && (
        <div className="absolute right-0 top-0 bottom-0 w-6">
          <div 
            className={`absolute right-3 bg-purple-300 w-0.5 ${isLastChild ? 'h-4' : 'h-full'}`}
            style={{ top: 0 }}
          />
          <div 
            className="absolute w-3 h-0.5 bg-purple-300"
            style={{ top: '16px', left: '0' }}
          />
          <div 
            className="absolute w-0 h-0"
            style={{ 
              top: '12px', 
              left: '-6px',
              borderTop: '4px solid transparent',
              borderBottom: '4px solid transparent',
              borderRight: '6px solid #c084fc'
            }}
          />
        </div>
      )}
      
      <Card className={`group hover:shadow-md transition-all cursor-grab overflow-hidden mb-2 ${
        isDragging ? "shadow-xl bg-white" : isSelected ? "bg-teal-50 border-2 border-teal-400" : "bg-white"
      } ${isCompactSubtask 
        ? "p-2 mr-6 border-r-3 border-r-purple-400 bg-gradient-to-l from-purple-50 to-white text-sm" 
        : `p-3 ${isSubTask && !showSubTasksTree ? "border-r-4 border-r-purple-400 bg-purple-50/30" : "border-r-4"}`
      }`}
      style={!isSubTask || showSubTasksTree ? { borderRightColor: classificationColor } : {}}
      title={classificationLabel}
      >
        

        
        {/* Hover Action Bar */}
        {!isCompactSubtask && (
          <div className="absolute top-1.5 left-1.5 z-10 hidden group-hover:flex items-center gap-0.5 bg-white border border-gray-200 rounded-lg shadow-md px-1 py-0.5">
            <button
              onClick={handleCopyTitle}
              className={`flex items-center justify-center rounded p-1 transition-colors ${copied ? 'text-green-600 bg-green-50' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}
              title="نسخ العنوان"
            >
              {copied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <div className="w-px h-4 bg-gray-200" />
            <Link
              to={createPageUrl("DuplicateTask") + `?id=${task.id}`}
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
              title="تكرار المهمة"
            >
              <CopyPlus className="w-3.5 h-3.5" />
            </Link>
            <>
              <div className="w-px h-4 bg-gray-200" />
              <Link
                to={createPageUrl("NewTask") + `?parentId=${task.id}`}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-purple-600 hover:bg-purple-50 transition-colors"
                title="إضافة مهمة فرعية"
              >
                <GitMerge className="w-3.5 h-3.5" />
              </Link>
            </>
            {canEditTask && (
              <>
                <div className="w-px h-4 bg-gray-200" />
                <Link
                  to={createPageUrl("EditTask") + `?id=${task.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-teal-600 hover:bg-teal-50 transition-colors"
                  title="تعديل"
                >
                  <Edit className="w-3.5 h-3.5" />
                </Link>
              </>
            )}
            {onDeleteTask && (
              <>
                <div className="w-px h-4 bg-gray-200" />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`هل تريد حذف المهمة "${task.title}"؟`)) {
                      onDeleteTask(task.id);
                    }
                  }}
                  className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                  title="حذف"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            {hasHiddenFields && (
              <>
                <div className="w-px h-4 bg-gray-200" />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsCardExpanded(!isCardExpanded);
                  }}
                  className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-teal-600 hover:bg-teal-50 transition-colors"
                  title={isCardExpanded ? "طي الحقول" : "عرض كل الحقول"}
                >
                  {isCardExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </>
            )}
          </div>
        )}

        <div className={`flex items-start gap-1 ${isCompactSubtask ? 'mb-1' : 'mb-2'}`}>
          {onTaskSelect && (
            <input
              type="checkbox"
              checked={isSelected}
              onChange={(e) => {
                e.stopPropagation();
                onTaskSelect(task.id);
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-4 h-4 mt-1 rounded border-gray-300 shrink-0"
            />
          )}
          
          {hasChildren && showSubTasksTree && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsExpanded(!isExpanded);
              }}
              className="w-5 h-5 flex items-center justify-center text-purple-600 hover:bg-purple-100 rounded shrink-0 mt-0.5"
            >
              {isExpanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-1">
              {getUnreadCommentsCount && getUnreadCommentsCount(task.id) > 0 && (
                <span className="inline-flex items-center justify-center min-w-[16px] h-4 rounded-full bg-red-500 text-white text-[9px] font-bold px-1 shrink-0 mt-0.5" title="تعليقات غير مقروءة">
                  {getUnreadCommentsCount(task.id)}
                </span>
              )}
              {onCardClick ? (
                <button
                  className={`font-medium hover:text-teal-600 text-right w-full ${isCompactSubtask ? 'text-xs' : 'text-sm'} line-clamp-2 leading-snug`}
                  style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                  onClick={(e) => { e.stopPropagation(); onCardClick(task.id); }}
                  title={task.title}
                >
                  {task.title}
                </button>
              ) : (
                <Link
                  to={createPageUrl("EditTask") + `?id=${task.id}`}
                  className={`font-medium hover:text-teal-600 ${isCompactSubtask ? 'text-xs' : 'text-sm'} line-clamp-2 leading-snug`}
                  style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                  onClick={(e) => e.stopPropagation()}
                  title={task.title}
                >
                  {task.title}
                </Link>
              )}
            </div>
            {hasChildren && (
              <Badge variant="outline" className="mt-1 bg-purple-50 text-purple-700 border-purple-300 text-[10px]">
                <GitBranch className="w-3 h-3 ml-1" />
                {childTasks.length} فرعية
              </Badge>
            )}
          </div>

          {/* Compact subtask actions */}
          {isCompactSubtask && (
            <div className="flex items-center gap-0.5 shrink-0">
              {canEditTask && (
                <Link
                  to={createPageUrl("EditTask") + `?id=${task.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center justify-center text-gray-400 hover:text-teal-600 transition-colors h-5 w-5"
                  title="تعديل"
                >
                  <Edit className="w-3 h-3" />
                </Link>
              )}
              {onDeleteTask && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`هل تريد حذف المهمة "${task.title}"؟`)) {
                      onDeleteTask(task.id);
                    }
                  }}
                  className="flex items-center justify-center text-gray-400 hover:text-red-600 transition-colors h-5 w-5"
                  title="حذف"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </div>
        
        {(activeSettings.coreFields?.task_number || activeSettings.coreFields?.priority) && (
          <div className={`flex items-center justify-between ${isCompactSubtask ? 'mb-1' : 'mb-2'}`}>
            {activeSettings.coreFields?.task_number && task.task_number && (
              <button
                onClick={handleCopyNumber}
                className={`flex items-center gap-1 font-mono rounded transition-colors px-1 py-0.5 ${isCompactSubtask ? 'text-[10px]' : 'text-xs'} ${copiedNumber ? 'bg-green-50 text-green-600' : 'text-gray-400 hover:bg-gray-100 hover:text-gray-600'}`}
                title="انقر لنسخ الرقم"
              >
                {copiedNumber ? <CheckCircle2 className="w-3 h-3 shrink-0" /> : <Copy className="w-3 h-3 shrink-0" />}
                {task.task_number}
              </button>
            )}
            <div className="flex items-center gap-2">
              {/* Task Classification Badge */}
              <Badge 
                className={`flex items-center gap-1 ${isCompactSubtask ? 'text-[10px] px-1.5 py-0' : 'text-xs px-2 py-1'}`}
                style={{
                  backgroundColor: classificationColor + "20",
                  color: classificationColor,
                  borderColor: classificationColor,
                }}
              >
                <ClassificationIcon className={isCompactSubtask ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
                {classificationLabel}
              </Badge>
              
              {activeSettings.coreFields?.priority && priority && (
                <Badge 
                  className={isCompactSubtask ? 'text-[10px] px-1.5 py-0' : ''}
                  style={{
                    backgroundColor: priority.color + "20",
                    color: priority.color,
                    borderColor: priority.color,
                  }}
                >
                  {priority.name}
                </Badge>
              )}
            </div>
          </div>
        )}
        
        {!isCompactSubtask && activeSettings.coreFields?.tags && task.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2">
            {task.tags.slice(0, 3).map((tag, idx) => (
              <Badge key={idx} variant="outline" className="text-xs bg-gray-50">
                {tag}
              </Badge>
            ))}
            {task.tags.length > 3 && (
              <span className="text-xs text-gray-400">+{task.tags.length - 3}</span>
            )}
          </div>
        )}
        
        {activeSettings.coreFields?.status && status && (
          <div className={isCompactSubtask ? 'mb-1' : 'mb-2'}>
            <div className="flex flex-col gap-0.5">
              <Badge
                className={isCompactSubtask ? 'text-[10px] px-1.5 py-0' : ''}
                style={{
                  backgroundColor: status.color + "20",
                  color: status.color,
                  borderColor: status.color,
                }}
              >
                {status.name}
              </Badge>
              {status.subtitle && (
                <span className="text-[10px] text-gray-400 leading-tight pr-1">{status.subtitle}</span>
              )}
            </div>
          </div>
        )}
        
        {parentTask && (
          <div className="flex items-center gap-1 text-xs text-purple-600 mb-2 pt-2 border-t border-purple-100">
            <GitBranch className="w-3 h-3 shrink-0" />
            <span className="shrink-0">تابعة لـ:</span>
            <Link
              to={createPageUrl("EditTask") + `?id=${parentTask.id}`}
              className="font-medium hover:underline truncate"
              onClick={(e) => e.stopPropagation()}
              title={parentTask.title}
            >
              {parentTask.task_number || ''} {parentTask.title}
            </Link>
          </div>
        )}

        {visibleFields.length > 0 && (
          <div className={`${isCompactSubtask ? 'mb-1 pt-1' : 'mb-2 pt-2'} border-t`}>
            <table className={`w-full table-fixed ${isCompactSubtask ? 'text-[10px]' : 'text-xs'}`}>
              <tbody>
                {visibleFields.map(fieldKey => renderFieldValue(fieldKey))}
              </tbody>
            </table>
          </div>
        )}

        {isCardExpanded && hiddenFields.length > 0 && (
          <div className={`${isCompactSubtask ? 'mb-1 pt-1' : 'mb-2 pt-2'} border-t border-dashed border-gray-300 bg-gray-50 -mx-3 px-3 pb-2`}>
            <p className="text-[10px] text-gray-400 mb-1">حقول إضافية:</p>
            <table className={`w-full table-fixed ${isCompactSubtask ? 'text-[10px]' : 'text-xs'}`}>
              <tbody>
                {hiddenFields.map(fieldKey => renderFieldValue(fieldKey))}
              </tbody>
            </table>
          </div>
        )}
        
        {!isCardExpanded && hasHiddenFields && !isCompactSubtask && (
          <div 
            className="text-[10px] text-gray-400 text-center py-1 cursor-pointer hover:text-teal-600 border-t border-dashed"
            onClick={(e) => {
              e.stopPropagation();
              setIsCardExpanded(true);
            }}
          >
            + {hiddenFields.length} حقل إضافي
          </div>
        )}
        
        {activeSettings.coreFields?.assignees && ((isReviewMode && assigner) || (!isReviewMode && assignees.length > 0) || (task.mentioned_assignee_ids?.length > 0)) && (
          <div className={`flex flex-wrap gap-1 ${isCompactSubtask ? 'mt-1' : 'mt-2 pt-2 border-t'} max-h-[80px] overflow-hidden`}>
            {(isReviewMode ? [assigner] : assignees).filter(Boolean).slice(0, isCompactSubtask ? 3 : 10).map((user, idx) => {
              // في وضع المراجعة: نعرض المراجع (assigner) - المهمة معك للموافقة
              const isSelfAssigned = !isReviewMode && user?.id === task.assigner_id;
              const borderColor = isReviewMode ? 'border-amber-400' : (isSelfAssigned ? 'border-green-400' : 'border-red-400');
              const arrowIcon = !isSelfAssigned && !isReviewMode ? (
                <svg className="absolute -top-1 -right-1 w-3 h-3 text-red-500 bg-white rounded-full p-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <path d="M5 12l5 5 10-10" />
                </svg>
              ) : null;

              // بناء نص الـ tooltip
              const executorNames = task.executor_ids?.map(id => getUserById(id)?.display_name || getUserById(id)?.email).filter(Boolean).join('، ') || '';
              const tooltipText = isReviewMode
                ? `المنفذ: ${executorNames}\nالمراجع: ${user?.display_name || user?.email}`
                : isSelfAssigned
                  ? `${user?.display_name || user?.email} (شخصي)`
                  : `${user?.display_name || user?.email}\nمسند من: ${assigner?.display_name || assigner?.email || ''}`;
              
              return (
                <div key={idx} className="relative">
                  {user?.profile_image ? (
                    <img
                      src={user.profile_image}
                      alt={user?.display_name || user?.email}
                      title={tooltipText}
                      className={`rounded-full object-cover border-2 shrink-0 ${isCompactSubtask ? 'w-5 h-5' : 'w-6 h-6'} ${borderColor}`}
                      style={{ minWidth: isCompactSubtask ? '20px' : '24px', minHeight: isCompactSubtask ? '20px' : '24px' }}
                    />
                  ) : (
                    <span
                      className={`inline-flex items-center justify-center rounded-full font-medium shrink-0 border-2 ${isCompactSubtask ? 'w-5 h-5 text-[10px]' : 'w-6 h-6 text-xs'} ${
                        isReviewMode
                          ? 'bg-amber-100 text-amber-700 border-amber-400'
                          : isSelfAssigned 
                            ? 'bg-green-100 text-green-700 border-green-400' 
                            : 'bg-red-100 text-red-700 border-red-400'
                      }`}
                      title={tooltipText}
                      style={{ minWidth: isCompactSubtask ? '20px' : '24px', minHeight: isCompactSubtask ? '20px' : '24px' }}
                    >
                      {(user?.display_name || user?.email || "؟").charAt(0)}
                    </span>
                  )}
                  {!isSelfAssigned && arrowIcon}
                </div>
              );
            })}
            {isCompactSubtask && assignees.length > 3 && (
              <span className="text-[10px] text-gray-400">+{assignees.length - 3}</span>
            )}
            {!isCompactSubtask && assignees.length > 10 && (
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-200 text-gray-600 text-xs font-medium shrink-0">
                +{assignees.length - 10}
              </span>
            )}

            {!isCompactSubtask && task.mentioned_assignee_ids?.length > 0 && (
              <>
                {assignees.length > 0 && <span className="text-gray-300 mx-0.5 self-center">|</span>}
                {task.mentioned_assignee_ids.map((id) => {
                  const mentionedUser = getUserById(id);
                  return (
                    <div key={id} className="relative">
                      {mentionedUser?.profile_image ? (
                        <img
                          src={mentionedUser.profile_image}
                          alt={mentionedUser?.display_name || mentionedUser?.email}
                          title={`@ ${mentionedUser?.display_name || mentionedUser?.email}`}
                          className="w-6 h-6 rounded-full object-cover border-2 border-purple-400 shrink-0"
                          style={{ minWidth: '24px', minHeight: '24px' }}
                        />
                      ) : (
                        <span
                          className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-purple-100 text-purple-700 text-xs font-medium shrink-0 border-2 border-purple-400"
                          title={`@ ${mentionedUser?.display_name || mentionedUser?.email}`}
                          style={{ minWidth: '24px', minHeight: '24px' }}
                        >
                          {(mentionedUser?.display_name || mentionedUser?.email || "؟").charAt(0)}
                        </span>
                      )}
                      <span className="absolute -top-1 -right-1 w-3 h-3 bg-purple-500 text-white rounded-full flex items-center justify-center text-[8px] font-bold">@</span>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}
        {/* Comments Slide Panel */}
        <TaskCommentsSlidePanel
          open={showCommentsPanel}
          onClose={() => setShowCommentsPanel(false)}
          taskId={task.id}
          taskNumber={task.task_number}
          taskTitle={task.title}
          currentUser={currentUser}
        />

        {/* Linked Inbox Slide Panel */}
        {task.inbox_item_id && (
          <InboxSlidePanel
            inboxId={task.inbox_item_id}
            open={showInboxPanel}
            onOpenChange={setShowInboxPanel}
            currentUser={currentUser}
          />
        )}

        {/* Quality Rating Dialog */}
        <QualityRatingDialog
          open={showQualityDialog}
          onOpenChange={(open) => { if (!open) setShowQualityDialog(false); }}
          qualityLevels={taskSettings?.quality_rating_levels || []}
          currentValue={task.quality_rating_value}
          currentReason={task.quality_rating_reason}
          onConfirm={async (value, reason) => {
            setShowQualityDialog(false);
            if (onReviewApprove) await onReviewApprove(task.id, value, reason);
          }}
          isLoading={false}
        />

        {/* Review Bar */}
        {isReviewBarVisible && !isCompactSubtask && (
          <div className="mt-2 pt-2 border-t border-amber-200">
            {!showRejectForm ? (
              <div className="bg-amber-50 rounded-lg p-2 border border-amber-200">
                <p className="text-xs font-semibold text-amber-800 mb-2 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  بانتظار مراجعتك
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (taskSettings?.quality_rating_enabled) {
                        setShowQualityDialog(true);
                      } else {
                        if (onReviewApprove) onReviewApprove(task.id);
                      }
                    }}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-green-600 hover:bg-green-700 text-white text-xs rounded-lg font-medium transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    قبول
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setRejectTargetStatusId(status?.rejection_target_status_id || "");
                      setShowRejectForm(true);
                    }}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 text-xs rounded-lg font-medium border border-red-200 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    رفض
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-red-50 rounded-lg p-2 border border-red-200 space-y-2">
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="سبب الرفض..."
                  className="w-full text-xs border border-red-200 rounded p-1.5 resize-none focus:outline-none focus:ring-1 focus:ring-red-400 bg-white"
                  rows={2}
                  onClick={(e) => e.stopPropagation()}
                />
                {!status?.rejection_target_status_id && (
                  <select
                    value={rejectTargetStatusId}
                    onChange={(e) => setRejectTargetStatusId(e.target.value)}
                    className="w-full text-xs border border-red-200 rounded p-1.5 focus:outline-none focus:ring-1 focus:ring-red-400 bg-white"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <option value="">اختر الحالة...</option>
                    {taskStatuses.filter(s => s.is_active && s.id !== task.status_id).map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={async (e) => {
                      e.stopPropagation();
                      if (!rejectReason.trim() || !rejectTargetStatusId) return;
                      if (onReviewReject) await onReviewReject(task.id, rejectReason, rejectTargetStatusId);
                      setShowRejectForm(false);
                      setRejectReason("");
                    }}
                    disabled={!rejectReason.trim() || !rejectTargetStatusId}
                    className="flex-1 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs rounded-lg font-medium transition-colors"
                  >
                    تأكيد الرفض
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowRejectForm(false);
                      setRejectReason("");
                    }}
                    className="flex-1 py-1.5 bg-white hover:bg-gray-50 text-gray-600 text-xs rounded-lg font-medium border transition-colors"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
      
      {hasChildren && isExpanded && showSubTasksTree && (
        <div className="mr-3 relative">
          {childTasks.map((childTask, idx) => (
            <TaskCardItem
              key={childTask.id}
              task={childTask}
              allTasks={allTasks}
              users={users}
              taskStatuses={taskStatuses}
              taskPriorities={taskPriorities}
              cardSettings={cardSettings}
              subtaskCardSettings={subtaskCardSettings}
              taskTypeLabels={taskTypeLabels}
              getSubTasksCount={getSubTasksCount}
              getCommentsCount={getCommentsCount}
              getReminderText={getReminderText}
              getRecurrenceText={getRecurrenceText}
              getUserById={getUserById}
              getStatusById={getStatusById}
              isDragging={false}
              isSubTask={true}
              level={level + 1}
              showSubTasksTree={showSubTasksTree}
              isLastChild={idx === childTasks.length - 1}
              taskSettings={taskSettings}
              selectedTaskIds={selectedTaskIds}
              onTaskSelect={onTaskSelect}
              onDeleteTask={onDeleteTask}
            />
          ))}
        </div>
      )}
    </div>
  );
}