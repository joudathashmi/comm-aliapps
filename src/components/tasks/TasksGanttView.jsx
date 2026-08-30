import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, ChevronLeft, ZoomIn, ZoomOut } from "lucide-react";

const priorityColors = {
  low: "#9ca3af",
  medium: "#3b82f6",
  high: "#f97316",
  urgent: "#ef4444",
};

export default function TasksGanttView({ tasks, taskStatuses, users }) {
  const [startDate, setStartDate] = useState(() => {
    const today = new Date();
    today.setDate(today.getDate() - 7);
    return today;
  });
  const [daysToShow, setDaysToShow] = useState(30);

  const getStatusById = (statusId) => {
    return taskStatuses.find((s) => s.id === statusId);
  };

  const getUserById = (userId) => {
    return users.find((u) => u.id === userId);
  };

  // Generate date range
  const dateRange = useMemo(() => {
    const dates = [];
    for (let i = 0; i < daysToShow; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      dates.push(date);
    }
    return dates;
  }, [startDate, daysToShow]);

  // Filter tasks that have dates
  const tasksWithDates = useMemo(() => {
    return tasks.filter(task => task.start_date || task.due_date);
  }, [tasks]);

  // Calculate task position and width
  const getTaskPosition = (task) => {
    const taskStart = task.start_date ? new Date(task.start_date) : new Date(task.due_date);
    const taskEnd = task.due_date ? new Date(task.due_date) : new Date(task.start_date);
    
    const rangeStart = new Date(startDate);
    const rangeEnd = new Date(startDate);
    rangeEnd.setDate(rangeEnd.getDate() + daysToShow);

    // Check if task is visible in range
    if (taskEnd < rangeStart || taskStart > rangeEnd) {
      return null;
    }

    // Calculate position
    const effectiveStart = taskStart < rangeStart ? rangeStart : taskStart;
    const effectiveEnd = taskEnd > rangeEnd ? rangeEnd : taskEnd;

    const dayWidth = 100 / daysToShow;
    const startDiff = Math.floor((effectiveStart - rangeStart) / (1000 * 60 * 60 * 24));
    const duration = Math.max(1, Math.ceil((effectiveEnd - effectiveStart) / (1000 * 60 * 60 * 24)) + 1);

    return {
      left: `${startDiff * dayWidth}%`,
      width: `${duration * dayWidth}%`,
    };
  };

  const goToPrevious = () => {
    const newDate = new Date(startDate);
    newDate.setDate(newDate.getDate() - 7);
    setStartDate(newDate);
  };

  const goToNext = () => {
    const newDate = new Date(startDate);
    newDate.setDate(newDate.getDate() + 7);
    setStartDate(newDate);
  };

  const goToToday = () => {
    const today = new Date();
    today.setDate(today.getDate() - 7);
    setStartDate(today);
  };

  const zoomIn = () => {
    setDaysToShow(Math.max(14, daysToShow - 7));
  };

  const zoomOut = () => {
    setDaysToShow(Math.min(60, daysToShow + 7));
  };

  const dayNames = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  const isToday = (date) => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const isWeekend = (date) => {
    const day = date.getDay();
    return day === 5 || day === 6; // Friday and Saturday
  };

  return (
    <Card className="shadow-lg border-none overflow-hidden">
      {/* Gantt Header */}
      <div className="flex items-center justify-between p-4 border-b bg-gray-50">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={goToPrevious}>
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToNext}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToToday}>
            اليوم
          </Button>
        </div>
        <h2 className="text-xl font-bold text-gray-900">
          الجدول الزمني
        </h2>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={zoomIn}>
            <ZoomIn className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={zoomOut}>
            <ZoomOut className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="flex">
        {/* Task Names Column */}
        <div className="w-64 shrink-0 border-l bg-gray-50">
          <div className="h-16 border-b flex items-center justify-center font-semibold text-gray-700">
            المهام
          </div>
          {tasksWithDates.map((task) => {
            const status = getStatusById(task.status_id);
            return (
              <div
                key={task.id}
                className="h-12 border-b px-3 flex items-center gap-2"
              >
                <div
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: status?.color || '#9ca3af' }}
                />
                <Link
                  to={createPageUrl("EditTask") + `?id=${task.id}`}
                  className="text-sm truncate hover:text-teal-600 flex-1"
                  title={task.title}
                >
                  {task.title}
                </Link>
              </div>
            );
          })}
          {tasksWithDates.length === 0 && (
            <div className="h-24 flex items-center justify-center text-gray-500 text-sm">
              لا توجد مهام بتواريخ
            </div>
          )}
        </div>

        {/* Timeline */}
        <div className="flex-1 overflow-x-auto">
          {/* Date Headers */}
          <div className="flex h-16 border-b">
            {dateRange.map((date, idx) => (
              <div
                key={idx}
                className={`shrink-0 border-l text-center flex flex-col justify-center ${
                  isToday(date) ? 'bg-teal-100' : isWeekend(date) ? 'bg-gray-100' : ''
                }`}
                style={{ width: `${100 / daysToShow}%`, minWidth: '40px' }}
              >
                <div className="text-xs text-gray-500">{dayNames[date.getDay()]}</div>
                <div className={`text-sm font-medium ${isToday(date) ? 'text-teal-600' : ''}`}>
                  {date.getDate()}
                </div>
                {date.getDate() === 1 && (
                  <div className="text-xs text-gray-400">{monthNames[date.getMonth()]}</div>
                )}
              </div>
            ))}
          </div>

          {/* Task Bars */}
          {tasksWithDates.map((task) => {
            const position = getTaskPosition(task);
            const status = getStatusById(task.status_id);
            
            return (
              <div key={task.id} className="h-12 border-b relative flex">
                {/* Grid lines */}
                {dateRange.map((date, idx) => (
                  <div
                    key={idx}
                    className={`shrink-0 border-l ${
                      isToday(date) ? 'bg-teal-50' : isWeekend(date) ? 'bg-gray-50' : ''
                    }`}
                    style={{ width: `${100 / daysToShow}%`, minWidth: '40px' }}
                  />
                ))}
                
                {/* Task Bar */}
                {position && (
                  <Link
                    to={createPageUrl("EditTask") + `?id=${task.id}`}
                    className="absolute top-2 h-8 rounded-md flex items-center px-2 text-white text-xs font-medium hover:opacity-90 transition-opacity shadow-sm"
                    style={{
                      left: position.left,
                      width: position.width,
                      backgroundColor: status?.color || priorityColors[task.priority] || '#9ca3af',
                      minWidth: '20px',
                    }}
                    title={task.title}
                  >
                    <span className="truncate">{task.title}</span>
                  </Link>
                )}
              </div>
            );
          })}

          {tasksWithDates.length === 0 && (
            <div className="h-24 flex items-center justify-center text-gray-500 text-sm">
              لا توجد مهام بتواريخ لعرضها
            </div>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="p-3 border-t bg-gray-50 flex items-center gap-4 text-sm">
        <span className="text-gray-600">مفتاح الألوان:</span>
        {taskStatuses.filter(s => s.is_active).map((status) => (
          <div key={status.id} className="flex items-center gap-1">
            <div
              className="w-3 h-3 rounded"
              style={{ backgroundColor: status.color }}
            />
            <span className="text-gray-700">{status.name}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}