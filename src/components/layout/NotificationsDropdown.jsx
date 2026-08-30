import React, { useState } from "react";
import { Bell, Eye, X, Settings, ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { formatDateTime } from "@/components/utils/dateHelpers";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function NotificationsDropdown({ user }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("unread");

  // جلب الإشعارات
  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications', user?.email],
    queryFn: async () => {
      if (!user) return [];
      const allNotifications = await base44.entities.Notification.filter(
        { recipient_email: user.email },
        '-created_date'
      );
      return allNotifications;
    },
    enabled: !!user,
    refetchInterval: 30000, // تحديث كل 30 ثانية
  });

  // عدد الإشعارات غير المقروءة
  const unreadCount = notifications.filter(n => !n.is_read).length;
  
  // فلترة الإشعارات حسب التبويب
  const displayedNotifications = activeTab === "unread" 
    ? notifications.filter(n => !n.is_read)
    : notifications;

  // وضع علامة كمقروء
  const markAsReadMutation = useMutation({
    mutationFn: (notificationId) => 
      base44.entities.Notification.update(notificationId, { is_read: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  // حذف إشعار
  const deleteNotificationMutation = useMutation({
    mutationFn: (notificationId) => 
      base44.entities.Notification.delete(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const handleNotificationClick = (notification) => {
    // وضع علامة كمقروء
    if (!notification.is_read) {
      markAsReadMutation.mutate(notification.id);
    }
    
    // الانتقال إلى الرابط
    if (notification.link_url) {
      setIsOpen(false);
      navigate(notification.link_url);
    }
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="relative border-gray-200 hover:bg-gray-50 h-12 w-12"
        >
          <Bell className="w-5 h-5 text-gray-600" />
          {unreadCount > 0 && (
            <Badge className="absolute -top-2 -right-2 h-5 min-w-5 flex items-center justify-center bg-red-500 text-white text-xs px-1.5 rounded-full">
              {unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-96 p-0" dir="rtl">
        {/* Header */}
        <div className="p-4 border-b flex items-center justify-between">
          <h3 className="font-bold text-lg text-gray-900">الإشعارات</h3>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 hover:bg-gray-100"
            title="إعدادات الإشعارات"
          >
            <Settings className="w-5 h-5 text-gray-600" />
          </Button>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="w-full bg-transparent p-2 h-auto flex flex-row-reverse gap-1">
            <TabsTrigger 
              value="unread" 
              className="flex-1 rounded-lg py-2.5 data-[state=active]:text-white py-3 transition-all"
              style={{
                backgroundColor: activeTab === 'unread' ? 'var(--active-tab-color)' : 'transparent',
                color: activeTab === 'unread' ? 'white' : 'inherit'
              }}
            >
              غير مقروءة {unreadCount > 0 && `(${unreadCount})`}
            </TabsTrigger>
            <TabsTrigger 
              value="all" 
              className="flex-1 rounded-lg py-2.5 data-[state=active]:text-white py-3 transition-all"
              style={{
                backgroundColor: activeTab === 'all' ? 'var(--active-tab-color)' : 'transparent',
                color: activeTab === 'all' ? 'white' : 'inherit'
              }}
            >
              الكل
            </TabsTrigger>
          </TabsList>

          <TabsContent value="unread" className="m-0">
            <ScrollArea className="h-[350px]">
              {displayedNotifications.length === 0 ? (
                <div className="p-12 text-center text-gray-500">
                  <p>لا توجد إشعارات جديدة</p>
                </div>
              ) : (
                <div>
                  {displayedNotifications.map((notification) => (
                    <div
                      key={notification.id}
                      className="p-4 hover:bg-gray-50 transition-colors border-b cursor-pointer"
                      onClick={() => handleNotificationClick(notification)}
                      dir="rtl"
                    >
                      <h4 className="font-semibold text-sm text-gray-900 mb-1 text-right">
                        {notification.title}
                      </h4>
                      <p className="text-sm text-gray-600 mb-2 text-right">
                        {notification.message}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">
                          {formatDateTime(notification.created_date)}
                        </span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotificationMutation.mutate(notification.id);
                          }}
                        >
                          <X className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="all" className="m-0">
            <ScrollArea className="h-[350px]">
              {displayedNotifications.length === 0 ? (
                <div className="p-12 text-center text-gray-500">
                  <Bell className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p>لا توجد إشعارات</p>
                </div>
              ) : (
                <div>
                  {displayedNotifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={`p-4 hover:bg-gray-50 transition-colors border-b cursor-pointer ${
                        !notification.is_read ? 'bg-blue-50/30' : ''
                      }`}
                      onClick={() => handleNotificationClick(notification)}
                      dir="rtl"
                    >
                      <div className="flex items-start justify-between mb-1">
                        <h4 className={`font-semibold text-sm text-right flex-1 ${
                          !notification.is_read ? 'text-blue-900' : 'text-gray-700'
                        }`}>
                          {notification.title}
                        </h4>
                        {!notification.is_read && (
                          <Badge className="bg-blue-500 text-white text-xs mr-2">
                            جديد
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 mb-2 text-right">
                        {notification.message}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">
                          {formatDateTime(notification.created_date)}
                        </span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotificationMutation.mutate(notification.id);
                          }}
                        >
                          <X className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>

        {/* Footer */}
        <div className="border-t p-3">
          <Button
            variant="ghost"
            className="w-full text-teal-600 hover:bg-teal-50 hover:text-teal-700 justify-center gap-2"
            onClick={() => {
              setIsOpen(false);
              navigate(createPageUrl("Notifications"));
            }}
          >
            عرض سجل الإشعارات الكامل
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}