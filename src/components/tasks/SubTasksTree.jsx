import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  ChevronDown, 
  ChevronLeft, 
  Plus,
  ListTodo,
  GitBranch,
} from "lucide-react";

const priorityColors = {
  low: "bg-gray-100 text-gray-800 border-gray-300",
  medium: "bg-blue-100 text-blue-800 border-blue-300",
  high: "bg-orange-100 text-orange-800 border-orange-300",
  urgent: "bg-red-100 text-red-800 border-red-300",
};

const priorityLabels = {
  low: "منخفضة",
  medium: "متوسطة",
  high: "عالية",
  urgent: "عاجلة",
};

function SubTaskItem({ task, allTasks, taskStatuses, level = 0 }) {
  const [isExpanded, setIsExpanded] = useState(true);
  const status = taskStatuses.find((s) => s.id === task.status_id);
  const children = allTasks.filter((t) => t.parent_task_id === task.id);
  const hasChildren = children.length > 0;

  return (
    <div className="relative">
      {/* Connector line to parent */}
      {level > 0 && (
        <div 
          className="absolute top-0 right-0 w-6 h-5 border-r-2 border-b-2 border-purple-300 rounded-br-lg"
          style={{ right: '-12px' }}
        />
      )}
      
      <div className={`flex items-center gap-2 p-2 rounded-lg hover:bg-gray-100 transition-colors ${level > 0 ? 'mr-6' : ''}`}>
        {/* Expand/Collapse button */}
        {hasChildren ? (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-6 h-6 flex items-center justify-center text-gray-500 hover:bg-gray-200 rounded"
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        ) : (
          <div className="w-6 h-6 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-purple-400" />
          </div>
        )}

        {/* Status indicator */}
        <div
          className="w-3 h-3 rounded-full shrink-0"
          style={{ backgroundColor: status?.color || "#ccc" }}
        />

        {/* Task Number */}
        {task.task_number && (
          <span className="text-xs text-gray-400 font-mono shrink-0">
            {task.task_number}
          </span>
        )}

        {/* Task Title */}
        <Link
          to={createPageUrl("TaskDetails") + `?id=${task.id}`}
          className="font-medium text-sm text-gray-800 hover:text-teal-600 truncate flex-1"
        >
          {task.title}
        </Link>

        {/* Priority Badge */}
        <Badge className={`${priorityColors[task.priority]} shrink-0`}>
          {priorityLabels[task.priority]}
        </Badge>

        {/* Children count */}
        {hasChildren && (
          <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-300 shrink-0">
            <GitBranch className="w-3 h-3 ml-1" />
            {children.length}
          </Badge>
        )}
      </div>

      {/* Children */}
      {hasChildren && isExpanded && (
        <div className="mr-4 border-r-2 border-purple-200 pr-2">
          {children.map((child) => (
            <SubTaskItem
              key={child.id}
              task={child}
              allTasks={allTasks}
              taskStatuses={taskStatuses}
              level={level + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function SubTasksTree({ 
  parentTask, 
  subTasks = [], 
  allTasks = [],
  taskStatuses = [],
  mode = "view",
}) {
  // Combine subTasks with allTasks to get the full tree
  const tasksForTree = allTasks.length > 0 ? allTasks : subTasks;
  
  // Get direct children of the parent task
  const directChildren = subTasks.filter((t) => t.parent_task_id === parentTask?.id);
  
  // Build full tree including nested subtasks
  const getAllDescendants = (taskId, tasks) => {
    const children = tasks.filter((t) => t.parent_task_id === taskId);
    let descendants = [...children];
    children.forEach((child) => {
      descendants = [...descendants, ...getAllDescendants(child.id, tasks)];
    });
    return descendants;
  };

  const allDescendants = parentTask ? getAllDescendants(parentTask.id, tasksForTree) : [];
  const totalCount = allDescendants.length;

  if (directChildren.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <ListTodo className="w-12 h-12 mx-auto mb-3 text-gray-300" />
        <p>لا توجد مهام فرعية</p>
        {mode !== "create" && parentTask?.id && (
          <Link to={createPageUrl("NewTask") + `?parentId=${parentTask.id}`}>
            <Button size="sm" variant="outline" className="mt-4 border-purple-300 text-purple-700 hover:bg-purple-50">
              <Plus className="w-4 h-4 ml-1" />
              إضافة مهمة فرعية
            </Button>
          </Link>
        )}
      </div>
    );
  }

  const parentStatus = taskStatuses.find((s) => s.id === parentTask?.status_id);

  return (
    <div className="space-y-2">
      {/* Parent Task Header */}
      <div className="bg-gradient-to-l from-purple-50 to-white p-3 rounded-lg border-2 border-purple-200 mb-4">
        <div className="flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-purple-600" />
          <span className="text-sm text-purple-600 font-medium">المهمة الرئيسية</span>
          <Badge variant="outline" className="bg-purple-100 text-purple-700 border-purple-300">
            {totalCount} مهمة فرعية
          </Badge>
        </div>
        <div className="flex items-center gap-2 mt-2 mr-7">
          <div
            className="w-3 h-3 rounded-full shrink-0"
            style={{ backgroundColor: parentStatus?.color || "#ccc" }}
          />
          {parentTask?.task_number && (
            <span className="text-xs text-gray-400 font-mono">
              {parentTask.task_number}
            </span>
          )}
          <span className="font-semibold text-gray-900">{parentTask?.title}</span>
        </div>
      </div>

      {/* Tree Structure */}
      <div className="bg-white rounded-lg border border-gray-200 p-3">
        <div className="border-r-2 border-purple-300 pr-2">
          {directChildren.map((task) => (
            <SubTaskItem
              key={task.id}
              task={task}
              allTasks={tasksForTree}
              taskStatuses={taskStatuses}
              level={0}
            />
          ))}
        </div>
      </div>

      {/* Add Button */}
      {mode !== "create" && parentTask?.id && (
        <div className="flex justify-center pt-2">
          <Link to={createPageUrl("NewTask") + `?parentId=${parentTask.id}`}>
            <Button size="sm" variant="outline" className="border-purple-300 text-purple-700 hover:bg-purple-50">
              <Plus className="w-4 h-4 ml-1" />
              إضافة مهمة فرعية
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}