import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, ChevronLeft, Calendar as CalendarIcon } from "lucide-react";

const priorityColors = {
  low: "bg-gray-100 text-gray-800 border-gray-300",
  medium: "bg-blue-100 text-blue-800 border-blue-300",
  high: "bg-orange-100 text-orange-800 border-orange-300",
  urgent: "bg-red-100 text-red-800 border-red-300",
};

export default function TasksCalendarView({ tasks, taskStatuses, users }) {
  const [currentDate, setCurrentDate] = useState(new Date());

  const getStatusById = (statusId) => {
    return taskStatuses.find((s) => s.id === statusId);
  };

  const getUserById = (userId) => {
    return users.find((u) => u.id === userId);
  };

  // Get first day of month
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
  const lastDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
  
  // Get day of week for first day (0 = Sunday, 6 = Saturday)
  const startDayOfWeek = firstDayOfMonth.getDay();
  
  // Days in month
  const daysInMonth = lastDayOfMonth.getDate();
  
  // Generate calendar days
  const calendarDays = [];
  
  // Add empty cells for days before first day of month
  for (let i = 0; i < startDayOfWeek; i++) {
    calendarDays.push(null);
  }
  
  // Add days of month
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(new Date(currentDate.getFullYear(), currentDate.getMonth(), day));
  }

  // Get tasks for a specific date
  const getTasksForDate = (date) => {
    if (!date) return [];
    const dateStr = date.toISOString().split('T')[0];
    return tasks.filter(task => {
      if (!task.due_date) return false;
      const taskDate = new Date(task.due_date).toISOString().split('T')[0];
      return taskDate === dateStr;
    });
  };

  const goToPreviousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const dayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  const isToday = (date) => {
    if (!date) return false;
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  return (
    <Card className="shadow-lg border-none overflow-hidden">
      {/* Calendar Header */}
      <div className="flex items-center justify-between p-4 border-b bg-gray-50">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={goToPreviousMonth}>
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToNextMonth}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToToday}>
            اليوم
          </Button>
        </div>
        <h2 className="text-xl font-bold text-gray-900">
          {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
        </h2>
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-5 h-5 text-gray-500" />
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7">
        {/* Day Headers */}
        {dayNames.map((day, idx) => (
          <div key={idx} className="p-3 text-center font-semibold text-gray-600 bg-gray-100 border-b border-l last:border-l-0">
            {day}
          </div>
        ))}

        {/* Calendar Days */}
        {calendarDays.map((date, idx) => {
          const dayTasks = getTasksForDate(date);
          return (
            <div
              key={idx}
              className={`min-h-[120px] p-2 border-b border-l last:border-l-0 ${
                !date ? 'bg-gray-50' : isToday(date) ? 'bg-teal-50' : 'bg-white'
              }`}
            >
              {date && (
                <>
                  <div className={`text-sm font-medium mb-2 ${isToday(date) ? 'text-teal-600' : 'text-gray-700'}`}>
                    {date.getDate()}
                  </div>
                  <div className="space-y-1 max-h-[80px] overflow-y-auto">
                    {dayTasks.slice(0, 3).map((task) => {
                      const status = getStatusById(task.status_id);
                      return (
                        <Link
                          key={task.id}
                          to={createPageUrl("EditTask") + `?id=${task.id}`}
                          className={`block text-xs p-1.5 rounded truncate hover:opacity-80 transition-opacity ${priorityColors[task.priority]}`}
                          title={task.title}
                        >
                          {task.title}
                        </Link>
                      );
                    })}
                    {dayTasks.length > 3 && (
                      <div className="text-xs text-gray-500 text-center">
                        +{dayTasks.length - 3} مهام أخرى
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}