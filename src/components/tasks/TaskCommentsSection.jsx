import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MessageSquare, Send, Paperclip, Mic, Square, Check, EyeOff } from "lucide-react";
import { formatDateTime } from "@/components/utils/dateHelpers";
import MentionInput from "@/components/common/MentionInput";
import SecureAttachmentBox from "@/components/attachments/SecureAttachmentBox";
import { useToast } from "@/components/ui/use-toast";

export default function TaskCommentsSection({ taskId, taskNumber, comments = [], isLoading, currentUser, taskAssigneeIds = [], taskCreatedBy = "", allTaskUsers = [], onTaskAttachmentsChange }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [newComment, setNewComment] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [uploading, setUploading] = useState(false);
  const mentionInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingIntervalRef = useRef(null);
  const fileInputRef = useRef(null);

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-for-mentions'],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke('getAllUsers');
        return response.data?.users || [];
      } catch { return []; }
    },
  });

  const createCommentMutation = useMutation({
    mutationFn: (data) => base44.entities.TaskComment.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-comments', taskId] });
      setNewComment("");
      setAttachments([]);
    },
  });

  const toggleReadMutation = useMutation({
    mutationFn: async ({ commentId, isRead }) => {
      const userId = currentUser?.id;
      if (!userId) return;
      const comment = comments.find(c => c.id === commentId);
      if (!comment) return;
      const readBy = comment.read_by || [];
      const newReadBy = isRead
        ? readBy.filter(id => id !== userId)
        : [...new Set([...readBy, userId])];
      return base44.entities.TaskComment.update(commentId, { read_by: newReadBy });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-comments', taskId] });
    },
  });

  const addAttachmentsToTask = async (newAttachments) => {
    // نضيف المرفقات لـ Task.attachments مباشرة لضمان عمل الصلاحيات
    const freshTask = await base44.entities.Task.filter({ id: taskId });
    const existingTaskAttachments = freshTask?.[0]?.attachments || [];
    const merged = [...existingTaskAttachments, ...newAttachments];
    await base44.entities.Task.update(taskId, { attachments: merged });
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    try {
      const userEmail = (await base44.auth.me()).email;
      const uploaded = [];
      for (const file of files) {
        const result = await base44.integrations.Core.UploadPrivateFile({ file });
        const fileUri = result?.file_uri || result?.data?.file_uri;
        uploaded.push({
          name: file.name,
          url: fileUri,
          file_uri: fileUri,
          type: file.type,
          size: file.size,
          is_restricted: false,
          allowed_permission_group_ids: [],
          uploaded_by: userEmail,
          uploaded_date: new Date().toISOString()
        });
      }
      // نضيف للـ state المحلي
      setAttachments(prev => [...prev, ...uploaded]);
      // نضيف للمهمة مباشرة لضمان عمل صلاحيات الخادم
      await addAttachmentsToTask(uploaded);
      toast({ title: "✓ تم رفع المرفقات بنجاح" });
    } catch (error) {
      toast({ title: "❌ خطأ في رفع الملف", description: error.message, variant: "destructive" });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([audioBlob], `تسجيل-${Date.now()}.webm`, { type: 'audio/webm' });
        stream.getTracks().forEach(t => t.stop());
        setUploading(true);
        try {
          const userEmail = (await base44.auth.me()).email;
          const result = await base44.integrations.Core.UploadPrivateFile({ file });
          const fileUri = result?.file_uri || result?.data?.file_uri;
          const audioAttachment = {
            name: file.name,
            url: fileUri,
            file_uri: fileUri,
            type: file.type,
            size: file.size,
            is_restricted: false,
            allowed_permission_group_ids: [],
            uploaded_by: userEmail,
            uploaded_date: new Date().toISOString()
          };
          setAttachments(prev => [...prev, audioAttachment]);
          await addAttachmentsToTask([audioAttachment]);
          toast({ title: "✓ تم رفع التسجيل الصوتي بنجاح" });
        } catch (error) {
          toast({ title: "❌ خطأ في رفع التسجيل", description: error.message, variant: "destructive" });
        } finally {
          setUploading(false);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      recordingIntervalRef.current = setInterval(() => setRecordingTime(p => p + 1), 1000);
    } catch (error) {
      toast({ title: "❌ تعذر الوصول للميكروفون", description: error.message, variant: "destructive" });
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    clearInterval(recordingIntervalRef.current);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newComment.trim() && attachments.length === 0) return;

    // ✅ نجمع المذكورين قبل الإرسال ثم نمسحهم فوراً لمنع التكرار
    const mentionedUserIds = [...(mentionInputRef.current?.getMentionedUserIds?.() || [])];
    
    // ✅ المنشن إجباري — لا يمكن إرسال تعليق بدونه
    if (mentionedUserIds.length === 0) {
      toast({ title: "❌ يجب أن تذكر مستخدماً واحداً على الأقل بـ @mention", variant: "destructive" });
      return;
    }
    
    mentionInputRef.current?.clearMentions?.();

    // ✅ نعتبر التعليق "مقروءاً" لكل المستخدمين ما عدا المذكورين فيه
    // بهذا يظهر الـ badge الأحمر فقط للمذكورين
    const allUserIds = allUsers.map(u => u.id);
    const readByDefault = allUserIds.filter(id => !mentionedUserIds.includes(id));

    try {
      const comment = await createCommentMutation.mutateAsync({
        task_id: taskId,
        task_number: taskNumber || "",
        comment_text: newComment,
        attachments,
        read_by: readByDefault,
        comment_date: new Date().toISOString(),
      });

      // إذا كانت هناك مرفقات مقيدة، نضيفها لـ Task.attachments أيضاً لضمان عمل الصلاحيات
      const restrictedAttachments = attachments.filter(a => a.is_restricted);
      if (restrictedAttachments.length > 0 && onTaskAttachmentsChange) {
        onTaskAttachmentsChange(restrictedAttachments);
      }

      // ✅ إشعارات فقط للمذكورين صراحةً في هذا التعليق
      if (mentionedUserIds && mentionedUserIds.length > 0 && comment?.id) {
        for (const userId of mentionedUserIds) {
          const mentionedUser = allUsers.find(u => u.id === userId);
          if (mentionedUser && mentionedUser.email !== currentUser?.email) {
            await base44.functions.invoke('createNotification', {
              recipient_email: mentionedUser.email,
              title: `تمت الإشارة إليك في تعليق`,
              message: `أشار إليك ${currentUser?.display_name || currentUser?.email} في تعليق على المهمة ${taskNumber}`,
              related_entity_type: 'TaskComment',
              related_entity_id: comment.id,
            }).catch(() => {});
          }
        }
      }
    } catch (error) {
      toast({ title: "❌ خطأ في إرسال التعليق", description: error.message, variant: "destructive" });
    }
  };

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <Card className="shadow-lg border-none">
      <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
        <CardTitle className="flex items-center gap-2 text-xl">
          <MessageSquare className="w-6 h-6 text-blue-600" />
          التعليقات ({comments.length})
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
              placeholder="اكتب تعليقك هنا... (⚠️ إجباري: استخدم @ للإشارة إلى مستخدم واحد على الأقل)"
              users={allUsers}
              className="resize-none min-h-[80px]"
            />

            {/* Attachments Box */}
            {attachments.length > 0 && (
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <SecureAttachmentBox
                  attachments={attachments}
                  onChange={async (newAttachments) => {
                    setAttachments(newAttachments);
                    // نحدّث Task.attachments بالقيود الجديدة
                    const freshTask = await base44.entities.Task.filter({ id: taskId });
                    const existingTaskAttachments = freshTask?.[0]?.attachments || [];
                    // استبدال المرفقات المتغيرة بناءً على file_uri
                    const updated = existingTaskAttachments.map(ta => {
                      const match = newAttachments.find(na => na.file_uri === ta.file_uri);
                      return match ? match : ta;
                    });
                    await base44.entities.Task.update(taskId, { attachments: updated });
                  }}
                  parentEntityType="task"
                  parentEntityId={taskId}
                  readOnly={false}
                  showHistory={false}
                  trackPlayback={false}
                  currentUser={currentUser}
                  allowRestrictionsManagement={true}
                  taskAssigneeIds={taskAssigneeIds}
                  taskCreatedBy={taskCreatedBy}
                  allTaskUsers={allTaskUsers.length > 0 ? allTaskUsers : allUsers}
                />
              </div>
            )}

            {/* Recording Indicator */}
            {isRecording && (
              <div className="flex items-center gap-2 px-4 py-2 bg-red-50 border border-red-200 rounded-lg">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                <span className="text-sm text-red-600 font-medium">جاري التسجيل... {fmt(recordingTime)}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={handleFileUpload}
              />

              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || isRecording || createCommentMutation.isPending}
                className="flex items-center gap-2"
              >
                <Paperclip className="w-4 h-4" />
                إرفاق ملف
              </Button>

              {!isRecording ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={startRecording}
                  disabled={uploading || createCommentMutation.isPending}
                  className="flex items-center gap-2"
                >
                  <Mic className="w-4 h-4" />
                  تسجيل صوتي
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={stopRecording}
                  className="flex items-center gap-2 border-red-300 text-red-600 hover:bg-red-50"
                >
                  <Square className="w-3 h-3" />
                  إيقاف ({fmt(recordingTime)})
                </Button>
              )}

              <div className="mr-auto flex items-center gap-2">
                <Button
                  type="submit"
                  disabled={(!newComment.trim() && attachments.length === 0) || createCommentMutation.isPending || uploading}
                  className="bg-gray-600 hover:bg-gray-700"
                >
                  <Send className="w-4 h-4 ml-2" />
                  إرسال التعليق
                </Button>
              </div>
            </div>
          </div>
        </form>

        {/* Comments List */}
        <div className="space-y-4">
          {isLoading ? (
            Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-24" />)
          ) : comments.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <MessageSquare className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>لا توجد تعليقات حتى الآن</p>
            </div>
          ) : (
            comments.map((comment) => {
              const commenter = allUsers.find(u => u.email === comment.created_by);
              const isRead = (comment.read_by || []).includes(currentUser?.id);
              const isOwnComment = comment.created_by === currentUser?.email;
              return (
                <div key={comment.id} className={`rounded-lg p-4 border transition-all duration-300 ${isRead || isOwnComment ? 'bg-gray-50 border-gray-200' : 'bg-blue-50 border-blue-200'}`}>
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center text-white font-semibold text-sm overflow-hidden">
                        {commenter?.profile_image ? (
                          <img src={commenter.profile_image} alt="" className="w-full h-full object-cover" />
                        ) : (
                          (commenter?.display_name || comment.created_by || "م").charAt(0).toUpperCase()
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{commenter?.display_name || comment.created_by}</p>
                        <p className="text-xs text-gray-500">{formatDateTime(comment.created_date)}</p>
                      </div>
                    </div>
                    {/* زر القراءة - لا يظهر لصاحب التعليق */}
                    {!isOwnComment && (
                      <button
                        onClick={() => toggleReadMutation.mutate({ commentId: comment.id, isRead })}
                        disabled={toggleReadMutation.isPending}
                        className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium transition-all border ${
                          isRead
                            ? 'bg-green-50 text-green-600 border-green-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200'
                            : 'bg-gray-100 text-gray-500 border-gray-200 hover:bg-green-50 hover:text-green-600 hover:border-green-200'
                        }`}
                        title={isRead ? 'انقر لتحديده كغير مقروء' : 'انقر لتحديده كمقروء'}
                      >
                        {isRead ? (
                          <><Check className="w-3 h-3" /> مقروء</>
                        ) : (
                          <><EyeOff className="w-3 h-3" /> غير مقروء</>
                        )}
                      </button>
                    )}
                  </div>
                  
                  {comment.comment_text && (
                    <p className="text-gray-800 text-sm whitespace-pre-wrap mb-3">
                      {comment.comment_text.split(/(@[\u0600-\u06FFa-zA-Z0-9\s._-]+?\[[^\]]+\]|@\S+)/g).map((part, i) => {
                        if (part.startsWith('@')) {
                          return (
                            <span key={i} className="text-blue-600 font-semibold bg-blue-50 px-1 rounded">
                              {part.replace(/\[.*?\]/g, '')}
                            </span>
                          );
                        }
                        return part;
                      })}
                    </p>
                  )}

                  {comment.attachments?.length > 0 && (
                    <div className="bg-white rounded-lg p-3 border border-gray-200">
                      <SecureAttachmentBox
                        attachments={comment.attachments}
                        onChange={async (newAttachments) => {
                          // تحديث التعليق
                          await base44.entities.TaskComment.update(comment.id, { attachments: newAttachments });
                          // تحديث Task.attachments أيضاً بالقيود الجديدة
                          const freshTask = await base44.entities.Task.filter({ id: taskId });
                          const existingTaskAttachments = freshTask?.[0]?.attachments || [];
                          const updated = existingTaskAttachments.map(ta => {
                            const match = newAttachments.find(na => na.file_uri === ta.file_uri);
                            return match ? match : ta;
                          });
                          await base44.entities.Task.update(taskId, { attachments: updated });
                          queryClient.invalidateQueries({ queryKey: ['task-comments', taskId] });
                        }}
                        parentEntityType="task"
                        parentEntityId={taskId}
                        readOnly={false}
                        allowRestrictionsManagement={comment.created_by === currentUser?.email || currentUser?.role === 'admin'}
                        showHistory={true}
                        trackPlayback={true}
                        currentUser={currentUser}
                        taskAssigneeIds={taskAssigneeIds}
                        taskCreatedBy={taskCreatedBy}
                        allTaskUsers={allTaskUsers.length > 0 ? allTaskUsers : allUsers}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}