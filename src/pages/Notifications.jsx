import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Search, Eye, Trash2, Bell } from "lucide-react";
import { formatDateTime } from "@/components/utils/dateHelpers";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useToast } from "@/components/ui/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [user, setUser] = useState(null);

  React.useEffect(() => {
    const loadUser = async () => {
      try {
        const currentUser = await base44.auth.me();
        setUser(currentUser);
      } catch (error) {
        console.error("Error loading user:", error);
      }
    };
    loadUser();
  }, []);

  // جلب الإشعارات
  const { data: notifications = [], isLoading } = useQuery({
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
  });

  // وضع علامة كمقروء
  const markAsReadMutation = useMutation({
    mutationFn: (notificationId) => 
      base44.entities.Notification.update(notificationId, { is_read: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast({ title: "✓ تم وضع علامة كمقروء" });
    },
  });

  // حذف إشعار
  const deleteNotificationMutation = useMutation({
    mutationFn: (notificationId) => 
      base44.entities.Notification.delete(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast({ title: "✓ تم حذف الإشعار" });
    },
  });

  const handleNotificationClick = (notification) => {
    // وضع علامة كمقروء
    if (!notification.is_read) {
      markAsReadMutation.mutate(notification.id);
    }
    
    // الانتقال إلى الرابط
    if (notification.link_url) {
      navigate(notification.link_url);
    }
  };

  // فلترة الإشعارات حسب البحث
  const filteredNotifications = notifications.filter(n => {
    if (!searchTerm.trim()) return true;
    const search = searchTerm.toLowerCase();
    return (
      n.title?.toLowerCase().includes(search) ||
      n.message?.toLowerCase().includes(search) ||
      n.sender_email?.toLowerCase().includes(search)
    );
  });

  return (
    <div className="p-6 md:p-8 min-h-screen bg-gray-50" dir="rtl">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button 
            variant="ghost" 
            onClick={() => navigate(-1)} 
            className="hover:bg-gray-100"
          >
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              سجل الإشعارات
            </h1>
            <p className="text-gray-600 text-sm mt-1">
              سجل كامل بجميع الإشعارات التي تم إرسالها إليك من النظام للمراجعة والتدقيق
            </p>
          </div>
        </div>

        <Card className="shadow-lg border-none">
          <CardHeader className="border-b bg-white">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-teal-600" />
                الإشعارات ({notifications.length})
              </CardTitle>
              {/* Search */}
              <div className="relative w-80">
                <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <Input
                  placeholder="بحث في المحتوى..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pr-10"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-12 text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600 mx-auto"></div>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="p-12 text-center text-gray-500">
                <Bell className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-lg">لا توجد سجلات لعرضها</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50">
                      <TableHead className="text-center border-l font-bold">المستلم</TableHead>
                      <TableHead className="text-center border-l font-bold">الفئة</TableHead>
                      <TableHead className="text-center border-l font-bold">المحتوى</TableHead>
                      <TableHead className="text-center border-l font-bold">الحالة</TableHead>
                      <TableHead className="text-center border-l font-bold">مقروءة</TableHead>
                      <TableHead className="text-center border-l font-bold">التاريخ</TableHead>
                      <TableHead className="text-center sticky left-0 bg-gray-50 z-10 font-bold">الإجراءات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredNotifications.map((notification) => (
                      <TableRow
                        key={notification.id}
                        className={`hover:bg-gray-50 cursor-pointer ${
                          !notification.is_read ? 'bg-blue-50/30' : ''
                        }`}
                        onClick={() => handleNotificationClick(notification)}
                      >
                        <TableCell className="text-center border-l">
                          {user?.display_name || user?.email || '-'}
                        </TableCell>
                        <TableCell className="text-center border-l">
                          {notification.related_entity_type === 'Comment' && 'تعليق'}
                          {notification.related_entity_type === 'Request' && 'طلب'}
                          {notification.related_entity_type === 'Task' && 'مهمة'}
                          {!notification.related_entity_type && '-'}
                        </TableCell>
                        <TableCell className="text-center border-l">
                          <div>
                            <p className="font-semibold text-sm">{notification.title}</p>
                            <p className="text-xs text-gray-600">{notification.message}</p>
                          </div>
                        </TableCell>
                        <TableCell className="text-center border-l">
                          {notification.is_read ? (
                            <Badge className="bg-gray-200 text-gray-700">مقروءة</Badge>
                          ) : (
                            <Badge className="bg-blue-500 text-white">جديدة</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-center border-l">
                          {notification.is_read ? (
                            <Eye className="w-5 h-5 text-green-600 mx-auto" />
                          ) : (
                            <div className="w-3 h-3 bg-blue-500 rounded-full mx-auto"></div>
                          )}
                        </TableCell>
                        <TableCell className="text-center border-l text-sm">
                          {formatDateTime(notification.created_date)}
                        </TableCell>
                        <TableCell className="text-center sticky left-0 bg-white">
                          <div className="flex items-center justify-center gap-2">
                            {!notification.is_read && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markAsReadMutation.mutate(notification.id);
                                }}
                                title="وضع علامة كمقروء"
                              >
                                <Eye className="w-4 h-4 text-blue-600" />
                              </Button>
                            )}
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteNotificationMutation.mutate(notification.id);
                              }}
                              title="حذف"
                            >
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}