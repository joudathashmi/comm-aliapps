import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MessageSquare, Send, Lock, Users, Globe } from "lucide-react";
import { formatDateTime } from "@/components/utils/dateHelpers";
import MentionInput from "@/components/common/MentionInput";
import { createPageUrl } from "@/utils";

export default function CommentsSection({ requestId, comments, isLoading, currentUser, requestNumber }) {
  const queryClient = useQueryClient();
  const [newComment, setNewComment] = useState("");
  const [visibilityType, setVisibilityType] = useState("public");
  const mentionInputRef = useRef(null);

  // التمرير إلى تعليق محدد عند تحميل الصفحة
  React.useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const commentId = urlParams.get('commentId');
    
    if (commentId && comments.length > 0 && !isLoading) {
      const scrollToComment = () => {
        const commentElement = document.getElementById(`comment-${commentId}`);
        if (commentElement) {
          setTimeout(() => {
            commentElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
            commentElement.classList.add('ring-4', 'ring-yellow-400', 'bg-yellow-50');
            setTimeout(() => {
              commentElement.classList.remove('ring-4', 'ring-yellow-400', 'bg-yellow-50');
            }, 3000);
          }, 500);
          return true;
        }
        return false;
      };

      // محاولة التمرير عدة مرات إذا لم ينجح
      let attempts = 0;
      const interval = setInterval(() => {
        if (scrollToComment() || attempts++ > 10) {
          clearInterval(interval);
        }
      }, 300);
    }
  }, [comments, isLoading]);

  // جلب جميع المستخدمين للإشارة
  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-for-mentions'],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke('getAllUsers');
        return response.data?.users || [];
      } catch (error) {
        console.error('Error fetching users:', error);
        return [];
      }
    },
  });

  const createCommentMutation = useMutation({
    mutationFn: (data) => base44.entities.Comment.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', requestId] });
      setNewComment("");
      setVisibilityType("public");
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    console.log('=== بدء إرسال التعليق ===');
    console.log('نص التعليق:', newComment);
    console.log('mentionInputRef.current:', mentionInputRef.current);

    // إنشاء التعليق
    const comment = await createCommentMutation.mutateAsync({
      request_id: requestId,
      request_number: requestNumber,
      comment_text: newComment,
      visibility_type: visibilityType,
    });

    console.log('تم إنشاء التعليق:', comment);

    // استخراج المستخدمين المشار إليهم
    const mentions = mentionInputRef.current?.getMentions?.() || [];
    console.log('المستخدمين المذكورين:', mentions);
    console.log('عدد المستخدمين المذكورين:', mentions.length);
    
    // إنشاء إشعار لكل مستخدم تمت الإشارة إليه
    for (const mentionedEmail of mentions) {
      console.log('معالجة إشعار للمستخدم:', mentionedEmail);
      console.log('البريد الإلكتروني للمستخدم الحالي:', currentUser?.email);
      
      if (mentionedEmail !== currentUser?.email) {
        try {
          console.log('إنشاء إشعار لـ:', mentionedEmail);
          const result = await base44.functions.invoke('createNotification', {
            recipient_email: mentionedEmail,
            title: `تمت الإشارة إليك في تعليق`,
            message: `أشار إليك ${currentUser?.display_name || currentUser?.email} في تعليق على الطلب ${requestNumber}`,
            related_entity_type: 'Comment',
            related_entity_id: comment.id,
            link_url: createPageUrl('RequestDetails') + `?id=${requestId}&commentId=${comment.id}`
          });
          console.log('نتيجة إنشاء الإشعار:', result);
        } catch (error) {
          console.error('خطأ في إنشاء الإشعار:', error);
        }
      } else {
        console.log('تخطي الإشعار - المستخدم المذكور هو نفسه المرسل');
      }
    }
    
    console.log('=== انتهى إرسال التعليق ===');
  };

  const canViewComment = (comment) => {
    if (!currentUser) return false;
    if (comment.visibility_type === 'public') return true;
    if (comment.visibility_type === 'finance_only') {
      return currentUser.role === 'admin' || comment.created_by === currentUser.email;
    }
    if (comment.visibility_type === 'private') {
      return comment.created_by === currentUser.email || 
             comment.visible_to?.includes(currentUser.email);
    }
    return false;
  };

  const visibleComments = comments.filter(canViewComment);

  return (
    <Card className="shadow-lg border-none">
      <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
        <CardTitle className="flex items-center gap-2 text-xl">
          <MessageSquare className="w-6 h-6 text-blue-600" />
          التعليقات ({visibleComments.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {/* Add Comment Form */}
        <form onSubmit={handleSubmit} className="mb-6">
          <div className="space-y-3">
            <MentionInput
              ref={mentionInputRef}
              value={newComment}
              onChange={setNewComment}
              placeholder="اكتب تعليقك هنا... (استخدم @ للإشارة إلى مستخدم)"
              users={allUsers}
              className="resize-none min-h-[80px]"
            />
            <div className="flex items-center gap-3">
              <Select value={visibilityType} onValueChange={setVisibilityType}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="public">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4" />
                      <span>عام</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="finance_only">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      <span>داخلي للمالية</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="private">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4" />
                      <span>خاص</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
              <Button
                type="submit"
                disabled={!newComment.trim() || createCommentMutation.isPending}
                className="mr-auto bg-gradient-to-r from-blue-600 to-blue-700"
              >
                <Send className="w-4 h-4 ml-2" />
                إرسال
              </Button>
            </div>
          </div>
        </form>

        {/* Comments List */}
        <div className="space-y-4">
          {isLoading ? (
            Array(3).fill(0).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))
          ) : visibleComments.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <MessageSquare className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>لا توجد تعليقات حتى الآن</p>
            </div>
          ) : (
            visibleComments.map((comment) => (
              <div
                key={comment.id}
                id={`comment-${comment.id}`}
                className="bg-gray-50 rounded-lg p-4 border border-gray-200 transition-all duration-500"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center text-white font-semibold text-sm">
                      {comment.created_by?.charAt(0).toUpperCase() || 'م'}
                    </div>
                    <div>
                      <p className="font-semibold text-sm">{comment.created_by}</p>
                      <p className="text-xs text-gray-500">
                        {formatDateTime(comment.created_date)}
                      </p>
                    </div>
                  </div>
                  {comment.visibility_type === 'finance_only' && (
                    <Badge className="bg-blue-100 text-blue-800 text-xs">
                      <Users className="w-3 h-3 ml-1" />
                      مالية فقط
                    </Badge>
                  )}
                  {comment.visibility_type === 'private' && (
                    <Badge className="bg-purple-100 text-purple-800 text-xs">
                      <Lock className="w-3 h-3 ml-1" />
                      خاص
                    </Badge>
                  )}
                </div>
                <p className="text-gray-800 text-sm whitespace-pre-wrap">
                  {comment.comment_text.split(/(@[\w\s]+)/g).map((part, idx) => {
                    if (part.startsWith('@')) {
                      return (
                        <span key={idx} className="text-blue-600 font-semibold bg-blue-50 px-1 rounded">
                          {part}
                        </span>
                      );
                    }
                    return part;
                  })}
                </p>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}