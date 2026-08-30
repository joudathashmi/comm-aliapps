import React, { useMemo, useState } from 'react';
import { formatDistanceToNow, isSameDay, format } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Check, X, Clock, Edit3, Trash2, MessageSquare, FileText, AlertCircle, ArrowUp, ArrowDown, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';

const activityTypeConfig = {
  approved: { color: '#10b981', bgColor: '#dcfce7', icon: Check, label: 'موافقة' },
  rejected: { color: '#ef4444', bgColor: '#fee2e2', icon: X, label: 'رفض' },
  pending: { color: '#f59e0b', bgColor: '#fef3c7', icon: Clock, label: 'قيد الانتظار' },
  edited: { color: '#3b82f6', bgColor: '#dbeafe', icon: Edit3, label: 'تعديل' },
  deleted: { color: '#8b5cf6', bgColor: '#f3e8ff', icon: Trash2, label: 'حذف' },
  commented: { color: '#06b6d4', bgColor: '#cffafe', icon: MessageSquare, label: 'تعليق' },
  created: { color: '#6366f1', bgColor: '#e0e7ff', icon: FileText, label: 'إنشاء' },
  warning: { color: '#d97706', bgColor: '#fef3c7', icon: AlertCircle, label: 'تنبيه' },
  sms: { color: '#7c3aed', bgColor: '#ede9fe', icon: Smartphone, label: 'رسالة SMS' },
};

export default function ActivityTimeline({ activities = [], direction: initialDirection = 'ascending' }) {
  const [sortDirection, setSortDirection] = useState(initialDirection);

  // تبديل اتجاه الترتيب
  const toggleDirection = () => {
    setSortDirection(prev => prev === 'descending' ? 'ascending' : 'descending');
  };

  // تجميع الأنشطة حسب التاريخ
  const groupedActivities = useMemo(() => {
    const groups = {};

    activities.forEach(activity => {
      const activityDate = new Date(activity.created_date || activity.timestamp);
      const dateKey = format(activityDate, 'yyyy-MM-dd');
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(activity);
    });

    // ترتيب الأيام: ascending = الأقدم أولاً، descending = الأحدث أولاً
    const sortedKeys = Object.keys(groups).sort((a, b) => {
      return sortDirection === 'ascending'
        ? new Date(a) - new Date(b)
        : new Date(b) - new Date(a);
    });

    // ترتيب الأحداث داخل كل يوم بنفس الاتجاه
    return sortedKeys.reduce((acc, key) => {
      acc[key] = [...groups[key]].sort((a, b) => {
        const tA = new Date(a.created_date || a.timestamp).getTime();
        const tB = new Date(b.created_date || b.timestamp).getTime();
        return sortDirection === 'ascending' ? tA - tB : tB - tA;
      });
      return acc;
    }, {});
  }, [activities, sortDirection]);

  const getDateLabel = (dateString) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (isSameDay(date, today)) {
      return 'اليوم';
    } else if (isSameDay(date, yesterday)) {
      return 'أمس';
    }
    
    return format(date, 'EEEE، d MMMM yyyy', { locale: ar });
  };

  const getActivityConfig = (type) => {
    return activityTypeConfig[type] || activityTypeConfig[type === 'sms' ? 'sms' : 'warning'] || activityTypeConfig.warning;
  };

  const formatActivityTime = (dateString) => {
    const date = new Date(dateString);
    const hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    const period = hours >= 12 ? 'م' : 'ص';
    const hour12 = hours % 12 || 12;
    return `${String(hour12).padStart(2, '0')}:${minutes}:${seconds} ${period}`;
  };

  return (
    <div className="w-full" dir="rtl">
      {/* زر الترتيب */}
      <div className="flex justify-end mb-3">
        <Button
          variant="outline"
          size="sm"
          onClick={toggleDirection}
          className="gap-2 h-8 text-xs"
        >
          {sortDirection === 'ascending' ? (
            <>
              <ArrowDown className="w-3.5 h-3.5" />
              من الأحدث للأقدم
            </>
          ) : (
            <>
              <ArrowUp className="w-3.5 h-3.5" />
              من الأقدم للأحدث
            </>
          )}
        </Button>
      </div>

      {Object.entries(groupedActivities).map(([dateKey, dayActivities], dateIndex, datesArray) => {
        // حساب البداية التسلسلية لهذا اليوم
        const eventNumberStart = datesArray.slice(0, dateIndex).reduce((sum, [key]) => {
          return sum + groupedActivities[key].length;
        }, 1);

        return (
          <div key={dateKey} className="mb-3">
            {/* تاريخ التجميع */}
            <div className="flex items-center gap-2 mb-2">
              <div className="flex-1 h-px bg-gray-200"></div>
              <div className="px-2 py-0.5 bg-gray-100 rounded text-xs font-semibold text-gray-600">
                {getDateLabel(dateKey)} — {format(new Date(dateKey), 'yyyy/MM/dd')}م
              </div>
              <div className="flex-1 h-px bg-gray-200"></div>
            </div>

            {/* الخط الزمني */}
            <div className="space-y-1 relative">
              {dayActivities.map((activity, index) => {
                const config = getActivityConfig(activity.type);
                const IconComponent = config.icon;
                const eventNumber = eventNumberStart + index;

                return (
                  <div key={activity.id || index} className="flex gap-2 relative items-start">
                    {/* الخط العمودي */}
                    {!(dateIndex === datesArray.length - 1 && index === dayActivities.length - 1) && (
                      <div className="absolute right-[11px] top-[22px] w-px h-full bg-gray-200 z-0"></div>
                    )}

                    {/* الرقم التسلسلي */}
                    <div className="flex-shrink-0 relative z-10 mt-1">
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center border-2 border-white shadow-sm text-white font-bold"
                        style={{ backgroundColor: config.color, fontSize: '10px' }}
                      >
                        {eventNumber}
                      </div>
                    </div>

                  {/* المحتوى */}
                  <div className="flex-1">
                    <div
                      className="px-2 py-1.5 rounded border-r-2 flex items-center justify-between gap-2"
                      style={{ 
                        backgroundColor: config.bgColor,
                        borderRightColor: config.color
                      }}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-xs text-gray-900">{activity.title || config.label}</span>
                          {activity.user_name && (
                            <span className="text-xs text-gray-500">— {activity.user_name}</span>
                          )}
                        </div>
                        {activity.description && (
                          <p className={`text-xs mt-0.5 ${activity.type === 'sms' ? 'text-purple-700 bg-purple-50 px-2 py-1 rounded border border-purple-200 whitespace-pre-wrap break-words' : 'text-gray-600 truncate'}`}>
                            {activity.description}
                          </p>
                        )}
                      </div>
                      <span className="text-xs text-gray-400 whitespace-nowrap shrink-0">
                        {formatActivityTime(activity.created_date || activity.timestamp)}
                      </span>
                    </div>
                  </div>
                  </div>
                  );
                  })}
                  </div>
                  </div>
                  );
                  })}

      {activities.length === 0 && (
        <div className="text-center py-6">
          <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-gray-500 text-sm">لا توجد أنشطة بعد</p>
        </div>
      )}
    </div>
  );
}