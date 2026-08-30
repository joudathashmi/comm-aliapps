import React, { useState, useRef } from "react";
import { createPortal } from "react-dom";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, X, Send, Paperclip, Mic, Square, Check, EyeOff } from "lucide-react";
import { formatDateTime } from "@/components/utils/dateHelpers";
import MentionInput from "@/components/common/MentionInput";
import SecureAttachmentBox from "@/components/attachments/SecureAttachmentBox";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";

export default function TaskCommentsSlidePanel({ open, onClose, taskId, taskNumber, taskTitle, currentUser }) {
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
    enabled: open,
  });

  const { data: comments = [], isLoading } = useQuery({
    queryKey: ['task-comments', taskId],
    queryFn: () => base44.entities.TaskComment.filter({ task_id: taskId }, 'created_date'),
    enabled: open && !!taskId,
  });

  const createCommentMutation = useMutation({
    mutationFn: (data) => base44.entities.TaskComment.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-comments', taskId] });
      queryClient.invalidateQueries({ queryKey: ['task-comments-count'] });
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

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    try {
      const userEmail = (await base44.auth.me()).email;
      const uploaded = [];
      for (const file of files) {
        const result = await base44.integrations.Core.UploadFile({ file });
        const fileUrl = result?.file_url || result?.data?.file_url;
        uploaded.push({
          name: file.name, url: fileUrl, type: file.type, size: file.size,
          is_restricted: false, allowed_permission_group_ids: [],
          uploaded_by: userEmail, uploaded_date: new Date().toISOString()
        });
      }
      setAttachments(prev => [...prev, ...uploaded]);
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
          const result = await base44.integrations.Core.UploadFile({ file });
          const fileUrl = result?.file_url || result?.data?.file_url;
          setAttachments(prev => [...prev, {
            name: file.name, url: fileUrl, type: file.type, size: file.size,
            is_restricted: false, allowed_permission_group_ids: [],
            uploaded_by: userEmail, uploaded_date: new Date().toISOString()
          }]);
          toast({ title: "✓ تم رفع التسجيل الصوتي بنجاح" });
        } catch (error) {
          toast({ title: "❌ خطأ في رفع التسجيل", description: error.message, variant: "destructive" });
        } finally { setUploading(false); }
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

    const mentionedUserIds = [...(mentionInputRef.current?.getMentionedUserIds?.() || [])];
    if (mentionedUserIds.length === 0) {
      toast({ title: "❌ يجب أن تذكر مستخدماً واحداً على الأقل بـ @mention", variant: "destructive" });
      return;
    }
    mentionInputRef.current?.clearMentions?.();

    const allUserIds = allUsers.map(u => u.id);
    const readByDefault = allUserIds.filter(id => !mentionedUserIds.includes(id));

    try {
      const comment = await createCommentMutation.mutateAsync({
        task_id: taskId,
        comment_text: newComment,
        attachments,
        read_by: readByDefault,
      });

      if (mentionedUserIds.length > 0 && comment?.id) {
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

  if (!open) return null;

  const panel = (
    <>
      {/* خلفية معتمة */}
      <div
        className="fixed inset-0 bg-black/40 z-40"
        onClick={onClose}
      />

      {/* اللوحة المنزلقة من اليسار */}
      <div
        dir="rtl"
        className="fixed top-0 left-0 h-full bg-white shadow-2xl z-50 flex flex-col"
        style={{ width: '50vw', maxWidth: '95vw', minWidth: '320px' }}
      >
        {/* الرأس */}
        <div className="flex-shrink-0 flex items-center justify-between px-4 py-3 border-b bg-gradient-to-l from-blue-50 to-white">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="w-5 h-5 text-blue-600 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-gray-800 truncate">{taskTitle}</p>
              <p className="text-xs text-gray-400">{taskNumber} · التعليقات ({comments.length})</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-full transition-colors shrink-0">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* قائمة التعليقات */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : comments.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <MessageSquare className="w-10 h-10 mx-auto mb-2 text-gray-200" />
              <p className="text-sm">لا توجد تعليقات بعد</p>
            </div>
          ) : (
            comments.map((comment) => {
              const commenter = allUsers.find(u => u.email === comment.created_by);
              const isRead = (comment.read_by || []).includes(currentUser?.id);
              const isOwnComment = comment.created_by === currentUser?.email;
              return (
                <div
                  key={comment.id}
                  className={`rounded-lg p-3 border text-sm transition-all ${isRead || isOwnComment ? 'bg-gray-50 border-gray-200' : 'bg-blue-50 border-blue-200'}`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center text-white font-semibold text-xs shrink-0 overflow-hidden">
                        {commenter?.profile_image ? (
                          <img src={commenter.profile_image} alt="" className="w-full h-full object-cover" />
                        ) : (
                          (commenter?.display_name || comment.created_by || "م").charAt(0).toUpperCase()
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-xs text-gray-800">{commenter?.display_name || comment.created_by}</p>
                        <p className="text-[10px] text-gray-400">{formatDateTime(comment.created_date)}</p>
                      </div>
                    </div>
                    {!isOwnComment && (
                      <button
                        onClick={() => toggleReadMutation.mutate({ commentId: comment.id, isRead })}
                        className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium border transition-all ${
                          isRead
                            ? 'bg-green-50 text-green-600 border-green-200 hover:bg-red-50 hover:text-red-600'
                            : 'bg-gray-100 text-gray-500 border-gray-200 hover:bg-green-50 hover:text-green-600'
                        }`}
                      >
                        {isRead ? <><Check className="w-2.5 h-2.5" /> مقروء</> : <><EyeOff className="w-2.5 h-2.5" /> غير مقروء</>}
                      </button>
                    )}
                  </div>

                  {comment.comment_text && (
                    <p className="text-gray-800 text-xs whitespace-pre-wrap mb-2">
                      {comment.comment_text.split(/(@[\u0600-\u06FFa-zA-Z0-9\s._-]+?\[[^\]]+\]|@\S+)/g).map((part, i) =>
                        part.startsWith('@') ? (
                          <span key={i} className="text-blue-600 font-semibold bg-blue-50 px-0.5 rounded">{part.replace(/\[.*?\]/g, '')}</span>
                        ) : part
                      )}
                    </p>
                  )}

                  {comment.attachments?.length > 0 && (
                    <div className="bg-white rounded border border-gray-200 p-2">
                      <SecureAttachmentBox
                        attachments={comment.attachments}
                        onChange={() => {}}
                        parentEntityType="task"
                        parentEntityId={taskId}
                        readOnly={true}
                        showHistory={true}
                        trackPlayback={true}
                        currentUser={currentUser}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* نموذج الإدخال - في الأسفل */}
        <div className="flex-shrink-0 border-t bg-gray-50 p-3">
          <form onSubmit={handleSubmit} className="space-y-2">
            <MentionInput
              ref={mentionInputRef}
              value={newComment}
              onChange={setNewComment}
              placeholder="اكتب تعليقك... (استخدم @ للإشارة)"
              users={allUsers}
              className="resize-none min-h-[60px] text-sm"
            />

            {attachments.length > 0 && (
              <div className="bg-white rounded border p-2">
                <SecureAttachmentBox
                  attachments={attachments}
                  onChange={setAttachments}
                  parentEntityType="task"
                  parentEntityId=""
                  readOnly={false}
                  showHistory={false}
                  trackPlayback={false}
                />
              </div>
            )}

            {isRecording && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 border border-red-200 rounded text-xs text-red-600">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                جاري التسجيل... {fmt(recordingTime)}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileUpload} />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || isRecording}
                className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded transition-colors disabled:opacity-50"
                title="إرفاق ملف"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  disabled={uploading}
                  className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded transition-colors disabled:opacity-50"
                  title="تسجيل صوتي"
                >
                  <Mic className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="p-1.5 text-red-500 hover:bg-red-50 rounded transition-colors"
                  title="إيقاف التسجيل"
                >
                  <Square className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                disabled={(!newComment.trim() && attachments.length === 0) || createCommentMutation.isPending || uploading}
                className="mr-auto flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs rounded-lg font-medium transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                إرسال
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );

  return createPortal(panel, document.body);
}