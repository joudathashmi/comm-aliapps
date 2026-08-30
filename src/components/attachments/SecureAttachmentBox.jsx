import React, { useState, useCallback, useMemo, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Upload,
  X,
  Download,
  Maximize2,
  Lock,
  Unlock,
  FileText,
  Image as ImageIcon,
  Film,
  File,
  Eye,
  History,
  Settings2,
  Loader2,
  RefreshCw,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Volume2,
  VolumeX,
  RotateCcw,
  RotateCw,
  CheckCircle2,
  Type as TypeIcon,
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { formatDateTime } from "@/components/utils/dateHelpers";
import AttachmentSignatureManager from "./AttachmentSignatureManager";

const getFileIcon = (type) => {
  if (type?.startsWith("image/")) return <ImageIcon className="w-5 h-5 text-blue-500" />;
  if (type?.startsWith("video/")) return <Film className="w-5 h-5 text-purple-500" />;
  if (type?.includes("pdf")) return <FileText className="w-5 h-5 text-red-500" />;
  return <File className="w-5 h-5 text-gray-500" />;
};

const getFileType = (url, type) => {
  // التحقق من MIME type أولاً
  if (type && typeof type === 'string') {
    if (type.startsWith('image/')) return 'image';
    // webm يمكن أن يكون صوتاً أو فيديو - نحتاج للتحقق من الاسم أيضاً
    if (type === 'video/webm' || type === 'audio/webm') {
      // إذا كان الاسم يحتوي على "تسجيل" أو "recording" فهو صوت
      if (url && typeof url === 'string' && (url.includes('تسجيل') || url.includes('recording') || url.includes('audio'))) return 'audio';
      // نتحقق من الاسم إذا كان موجوداً في الـ url
      if (url && typeof url === 'string' && url.split('/').pop()?.startsWith('تسجيل')) return 'audio';
      // افتراضياً webm مسجل من المتصفح هو audio
      if (type === 'audio/webm') return 'audio';
      return 'video';
    }
    if (type.startsWith('video/')) return 'video';
    if (type.startsWith('audio/')) return 'audio';
    if (type.includes('pdf')) return 'pdf';
  }

  // التحقق من الامتداد
  if (!url || typeof url !== 'string') return 'other';
  
  try {
    const parts = url.split('.');
    if (parts.length < 2) return 'other';
    
    const ext = parts[parts.length - 1];
    if (!ext || typeof ext !== 'string') return 'other';
    
    const matchResult = ext.toLowerCase().match(/^[a-zA-Z0-9]+$/);
    if (!matchResult || !Array.isArray(matchResult) || !matchResult[0]) return 'other';
    
    const cleanExt = matchResult[0];
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(cleanExt)) return 'image';
    if (['mp4', 'webm', 'mov', 'avi'].includes(cleanExt)) return 'video';
    if (['mp3', 'wav', 'ogg', 'm4a'].includes(cleanExt)) return 'audio';
    if (cleanExt === 'pdf') return 'pdf';
    return 'other';
  } catch (error) {
    return 'other';
  }
};

const formatTime = (seconds) => {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export default function SecureAttachmentBox({
  attachments = [],
  onChange,
  parentEntityType = "request",
  parentEntityId = "",
  permissionGroups = [],
  requestCompanyId = null,
  requestTypeId = null,
  readOnly = false,
  allowRestrictionsManagement = false,
  showHistory = true,
  canAccessAttachment = null,
  currentUser = null,
  requestCreatorEmail = null,
  trackPlayback = true,
  userPermissionGroupIds = [],
  allowedViewerUsers = [], // قائمة المستخدمين الذين يرون الطلب/المهمة { user, roles }[]
  // خصائص إضافية لبناء القائمة تلقائياً في المهام
  taskAssigneeIds = [],
  taskCreatedBy = null,
  allTaskUsers = [],
  // خصائص التوقيع
  enableSignature = false, // هل نُفعّل ميزة التوقيع؟
  signatureEligibleUsers = [], // [{id, name, email}] المستخدمون المؤهلون للتوقيع
  noAssigneesYet = false, // في المهام: لم يُحدد مسند بعد
  taskCompanyIds = [], // معرفات الشركات المرتبطة بالمهمة
  allCompanies = [],   // جميع الشركات لعرض الاسم
  // بيانات المهمة للتوقيعات الداخلية
  taskNumber = null,
  taskId = null,
  requestedById = null,
  requestedByName = null,
  requestedByEmail = null,
  allowCheckmarkSymbols = false,
}) {
  // بناء قائمة المستخدمين المسموح لهم برؤية المرفقات
  const effectiveAllowedViewerUsers = useMemo(() => {
    if (allowedViewerUsers.length > 0) return allowedViewerUsers;
    if (allTaskUsers.length === 0) return [];

    const result = [];
    const addedEmails = new Set();

    // المسند إليهم
    (taskAssigneeIds || []).forEach(uid => {
      const u = allTaskUsers.find(x => x.id === uid);
      if (u && !addedEmails.has(u.email)) {
        addedEmails.add(u.email);
        result.push({ user: u, roles: ['المسند إليه'] });
      }
    });

    // المنشئ
    if (taskCreatedBy) {
      const creator = allTaskUsers.find(u => u.email === taskCreatedBy);
      if (creator && !addedEmails.has(creator.email)) {
        addedEmails.add(creator.email);
        result.push({ user: creator, roles: ['المنشئ'] });
      }
    }

    // المستخدمون من مجموعات الصلاحيات
    permissionGroups.forEach(group => {
      allTaskUsers.forEach(u => {
        if (!addedEmails.has(u.email) && (u.permission_group_ids || []).includes(group.id)) {
          addedEmails.add(u.email);
          result.push({ user: u, roles: [group.group_name] });
        }
      });
    });

    return result;
  }, [allowedViewerUsers, parentEntityType, taskAssigneeIds, taskCreatedBy, allTaskUsers, permissionGroups]);
  // دالة التحقق من الصلاحية
  const checkAccess = useCallback((file) => {
    // إذا تم تمرير دالة من المكون الأب، استخدمها
    if (canAccessAttachment && typeof canAccessAttachment === 'function') {
      return canAccessAttachment(file);
    }
    
    // إذا لم يكن المرفق مقيداً - يمكن للجميع الوصول
    if (!file.is_restricted) return true;
    
    // الأدمن يمكنه الوصول لكل شيء
    if (currentUser?.role === 'admin') return true;
    
    // منشئ الطلب/المهمة يمكنه رؤية مرفقاته
    if (requestCreatorEmail === currentUser?.email) return true;
    if (file.uploaded_by === currentUser?.email) return true;
    
    // التحقق من allowed_viewer_emails (النظام الجديد)
    if (file.allowed_viewer_emails?.length > 0 && currentUser?.email) {
      if (file.allowed_viewer_emails.includes(currentUser.email)) return true;
    }

    // التحقق من مجموعات الصلاحيات - النظام القديم للتوافق مع البيانات السابقة
    if (file.allowed_permission_group_ids?.length > 0 && userPermissionGroupIds?.length > 0) {
      const hasGroupAccess = userPermissionGroupIds.some(gid =>
        file.allowed_permission_group_ids.includes(gid)
      );
      if (hasGroupAccess) return true;
    }
    
    // في الحالات الأخرى - افترض عدم السماح
    return false;
  }, [canAccessAttachment, currentUser, requestCreatorEmail, userPermissionGroupIds]);
  // ref دائماً يحمل أحدث قيمة للمرفقات لتجنب stale closure في handleUpdateAttachment
  const attachmentsRef = useRef(attachments);
  useEffect(() => { attachmentsRef.current = attachments; }, [attachments]);

  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [settingsAttachment, setSettingsAttachment] = useState(null);
  const [historyAttachment, setHistoryAttachment] = useState(null);
  const [playingAudioIndex, setPlayingAudioIndex] = useState(null);
  const [audioProgress, setAudioProgress] = useState({});
  const [audioDuration, setAudioDuration] = useState({});
  const [audioSpeed, setAudioSpeed] = useState({});
  const [audioVolume, setAudioVolume] = useState({});
  const [previousVolume, setPreviousVolume] = useState({});
  const audioRefs = useRef({});
  const [activeDocTabs, setActiveDocTabs] = useState({});
  const attachmentsContainerRef = useRef(null);

  // سحب الماوس للتمرير الأفقي
  useEffect(() => {
    const el = attachmentsContainerRef.current;
    if (!el) return;
    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;

    const onMouseDown = (e) => {
      if (e.target.closest('button, input, label, a, select')) return;
      isDown = true;
      startX = e.clientX;
      scrollLeft = el.scrollLeft;
      el.style.cursor = 'grabbing';
      document.body.style.userSelect = 'none';
    };
    const onMouseMove = (e) => {
      if (!isDown) return;
      e.preventDefault();
      el.scrollLeft = scrollLeft - (e.clientX - startX);
    };
    const onMouseUp = () => {
      if (!isDown) return;
      isDown = false;
      el.style.cursor = 'grab';
      document.body.style.userSelect = '';
    };

    el.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    return () => {
      el.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  // دالة لمعالجة عجلة الماوس مباشرة على عنصر React (تتجاوز مشكلة الـ Sheet)
  const handleWheel = (e) => {
    const el = attachmentsContainerRef.current;
    if (!el) return;
    e.stopPropagation();
    el.scrollLeft += e.deltaY;
  };

  // جلب سجل المشاهدات للمرفق المحدد
  const { data: viewHistory = [], isLoading: loadingHistory } = useQuery({
    queryKey: ['attachment-view-history', historyAttachment?.url],
    queryFn: () => base44.entities.AttachmentViewHistory.filter({
      attachment_id: historyAttachment?.file_uri || historyAttachment?.url
    }, '-view_timestamp'),
    enabled: !!historyAttachment,
  });

  const handleFileUpload = async (e) => {
    e.stopPropagation();
    e.preventDefault();
    
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    console.log('📤 SecureAttachmentBox handleFileUpload called');
    console.log('Files to upload:', files.length);
    console.log('Current attachments prop:', attachments);

    setUploading(true);
    try {
      const uploadedAttachments = [];
      const currentUserEmail = (await base44.auth.me()).email;

      for (const file of files) {
        console.log('Uploading file:', file.name);
        // رفع الملف للتخزين الخاص
        const result = await base44.integrations.Core.UploadPrivateFile({ file });
        console.log('Upload result:', result);
        
        const fileUri = result?.file_uri || result?.data?.file_uri;
        console.log('Extracted file_uri:', fileUri);
        
        uploadedAttachments.push({
          name: file.name,
          url: fileUri,
          file_uri: fileUri,
          type: file.type,
          size: file.size,
          is_restricted: false,
          allowed_permission_group_ids: [],
          uploaded_by: currentUserEmail,
          uploaded_date: new Date().toISOString(),
        });
      }

      console.log('Uploaded attachments:', uploadedAttachments);
      const newAttachmentsList = [...attachments, ...uploadedAttachments];
      console.log('New attachments list:', newAttachmentsList);
      
      onChange(newAttachmentsList);
      toast({ title: "✓ تم رفع المرفقات بنجاح" });
    } catch (error) {
      console.error("Error uploading files:", error);
      toast({ 
        title: "❌ خطأ في رفع الملفات", 
        description: error.message,
        variant: "destructive" 
      });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleRemoveAttachment = (index) => {
    const newAttachments = attachments.filter((_, i) => i !== index);
    onChange(newAttachments);
  };

  // تحديث مرفق واحد بمعلومات التوقيع
  // نستخدم attachmentsRef.current لضمان أحدث قيمة وتجنب stale closure
  const handleUpdateAttachment = useCallback(async (index, updates) => {
    const latestAttachments = attachmentsRef.current;
    const newAttachments = latestAttachments.map((att, i) =>
      i === index ? { ...att, ...updates } : att
    );
    onChange(newAttachments);

    // لا نحفظ في DB إذا لم يكن هناك parentEntityId
    // أو إذا كان المرفق جديداً (لم يُحفظ بعد - ليس له file_uri مؤكد في DB)
    // نتحقق: هل المرفق الحالي موجود بالفعل في DB؟ نقارن file_uri/url مع ما هو في attachmentsRef
    if (!parentEntityId) return;

    // التحقق من أن المرفق المُحدَّث موجود فعلياً في DB (أي أن المهمة محفوظة وتحتوي على هذا المرفق)
    // إذا كان الـ index خارج نطاق ما هو محفوظ في DB، لا نحفظ الآن (سيُحفظ عند الضغط على "حفظ")
    const attachmentToUpdate = latestAttachments[index];
    if (!attachmentToUpdate?.uploaded_date) {
      // المرفق لم يُحفظ في DB بعد - لا نحفظ مباشرة، الحفظ سيتم عند الضغط على "حفظ المهمة"
      return;
    }

    try {
      if (parentEntityType === "task") {
        await base44.entities.Task.update(parentEntityId, { attachments: newAttachments });
      } else if (parentEntityType === "request") {
        await base44.entities.Request.update(parentEntityId, { attachments: newAttachments });
      }
    } catch (error) {
      console.error("Error updating attachment:", error);
    }
  }, [parentEntityId, parentEntityType, onChange]);

  // الحصول على signed URL لمرفق
  const getSignedUrl = useCallback(async (attachment) => {
    const effectiveFileUri = attachment.file_uri ||
      (attachment.url && (attachment.url.startsWith('mp/private/') || attachment.url.startsWith('/private/')) ? attachment.url : null);
    if (!effectiveFileUri) return attachment.url;
    try {
      const response = await base44.functions.invoke('getSecureAttachment', {
        file_uri: effectiveFileUri,
        attachment_name: attachment.name,
        parent_entity_type: parentEntityType,
        parent_entity_id: parentEntityId || 'temp',
        allowed_permission_group_ids: attachment.allowed_permission_group_ids || [],
        allowed_viewer_emails: attachment.allowed_viewer_emails || [],
        is_restricted: attachment.is_restricted || false,
        action_type: null,
      });
      const signedUrl = response.data?.signed_url || null;
      if (!signedUrl) {
        console.error('getSignedUrl: no signed_url returned', response);
      }
      return signedUrl;
    } catch (err) {
      console.error('getSignedUrl: getSecureAttachment failed', err);
      return null;
    }
  }, [parentEntityType, parentEntityId]);

  const handleViewAttachment = async (attachment, actionType = 'viewed', canAccess = true) => {
    // التحقق من الصلاحية قبل محاولة الوصول
    if (!canAccess) {
      toast({ 
        title: "مرفق مقيد", 
        description: "ليس لديك صلاحية للوصول إلى هذا المرفق",
        variant: "destructive" 
      });
      return;
    }

    // تحديد file_uri الفعلي - قد يكون في file_uri أو في url (إذا كان مساراً خاصاً)
    const effectiveFileUri = attachment.file_uri || 
      (attachment.url && (attachment.url.startsWith('mp/private/') || attachment.url.startsWith('/private/')) ? attachment.url : null);

    // المرفقات القديمة (بدون file_uri وليست مسارات خاصة) - عرض مباشر
    if (!effectiveFileUri) {
      if (actionType === 'downloaded') {
        try {
          const res = await fetch(attachment.url);
          const blob = await res.blob();
          const blobUrl = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = attachment.name;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        } catch {
          const link = document.createElement('a');
          link.href = attachment.url;
          link.download = attachment.name;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      } else {
        setPreviewUrl(attachment.url);
        setPreviewAttachment(attachment);
      }
      return;
    }

    // المرفقات الجديدة (مع file_uri) - استخدام الدالة الآمنة
    setLoadingPreview(true);
    try {
      // لا نسجل نشاط التشغيل للمرفقات المؤقتة (بدون parentEntityId)
      const shouldTrack = trackPlayback && parentEntityId && actionType !== 'magnified';
      
      const response = await base44.functions.invoke('getSecureAttachment', {
        file_uri: effectiveFileUri,
        attachment_name: attachment.name,
        parent_entity_type: parentEntityType,
        parent_entity_id: parentEntityId,
        allowed_permission_group_ids: attachment.allowed_permission_group_ids || [],
        allowed_viewer_emails: attachment.allowed_viewer_emails || [],
        is_restricted: attachment.is_restricted || false,
        action_type: shouldTrack ? actionType : null,
      });

      if (response.data?.signed_url) {
        if (actionType === 'downloaded') {
          try {
            const res = await fetch(response.data.signed_url);
            const blob = await res.blob();
            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = attachment.name;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
          } catch {
            // fallback - use blob approach with explicit filename
            try {
              const res = await fetch(response.data.signed_url);
              const blob = new Blob([await res.arrayBuffer()], { type: res.headers.get('content-type') || 'application/octet-stream' });
              const blobUrl = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = blobUrl;
              link.download = attachment.name;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
            } catch {
              window.open(response.data.signed_url, '_blank');
            }
          }
        } else {
          setPreviewUrl(response.data.signed_url);
          setPreviewAttachment(attachment);
        }
      }
    } catch (error) {
      console.error("Error viewing attachment:", error);
      toast({ 
        title: "❌ خطأ في الوصول للمرفق", 
        description: error.response?.data?.error || error.message,
        variant: "destructive" 
      });
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleUpdateRestriction = async (index, updates) => {
    try {
      const newAttachments = [...attachments];
      newAttachments[index] = { ...newAttachments[index], ...updates };

      // إذا لم يكن هناك parentEntityId (مرفقات مؤقتة قبل الحفظ) - تحديث محلي فقط
      if (!parentEntityId) {
        onChange(newAttachments);
        setSettingsAttachment(null);
        toast({ title: "✓ تم تحديث إعدادات التقييد" });
        return;
      }

      // جلب أحدث نسخة من المرفقات مباشرة من قاعدة البيانات لتجنب أي تعارض
      let freshAttachments = [...attachments];
      if (parentEntityType === "request") {
        const freshRecords = await base44.entities.Request.filter({ id: parentEntityId });
        if (freshRecords?.[0]?.attachments) freshAttachments = freshRecords[0].attachments;
      } else if (parentEntityType === "task") {
        const freshRecords = await base44.entities.Task.filter({ id: parentEntityId });
        if (freshRecords?.[0]?.attachments) freshAttachments = freshRecords[0].attachments;
      } else if (parentEntityType === "task_comment") {
        const freshRecords = await base44.entities.TaskComment.filter({ id: parentEntityId });
        if (freshRecords?.[0]?.attachments) freshAttachments = freshRecords[0].attachments;
      }

      const freshNewAttachments = [...freshAttachments];
      freshNewAttachments[index] = { ...freshNewAttachments[index], ...updates };

      // حفظ في قاعدة البيانات
      if (parentEntityType === "request") {
        await base44.entities.Request.update(parentEntityId, { attachments: freshNewAttachments });
      } else if (parentEntityType === "task") {
        await base44.entities.Task.update(parentEntityId, { attachments: freshNewAttachments });
      } else if (parentEntityType === "task_comment") {
        await base44.entities.TaskComment.update(parentEntityId, { attachments: freshNewAttachments });
      }

      onChange(freshNewAttachments);
      setSettingsAttachment(null);
      toast({ title: "✓ تم تحديث إعدادات التقييد وحفظها" });

      if (parentEntityType === "task") {
        window.dispatchEvent(new CustomEvent('refreshTaskData', { detail: { taskId: parentEntityId } }));
      }
    } catch (error) {
      console.error("Error updating restriction:", error);
      toast({ title: "❌ خطأ في حفظ التعديلات", description: error.message, variant: "destructive" });
    }
  };

  const getGroupName = (groupId) => {
    const group = permissionGroups.find(g => g.id === groupId);
    return group?.group_name || groupId;
  };

  // فلترة المجموعات - فقط المجموعات التي لها صلاحية رؤية هذا الطلب
  const filteredPermissionGroups = useMemo(() => {
    if (!requestCompanyId || !requestTypeId) {
      // إذا لم يتم تمرير معلومات الطلب، نعرض جميع المجموعات (للحالات القديمة)
      return permissionGroups.filter(g => g.is_active);
    }

    return permissionGroups.filter(group => {
      if (!group.is_active) return false;
      
      // التحقق من صلاحية الشركة
      const hasCompanyAccess = group.allow_all_companies || 
                              (group.allowed_company_ids || []).includes(requestCompanyId);
      
      // التحقق من صلاحية نوع الطلب
      const hasRequestTypeAccess = group.allow_all_request_types || 
                                   (group.allowed_request_type_ids || []).includes(requestTypeId);
      
      return hasCompanyAccess && hasRequestTypeAccess;
    });
  }, [permissionGroups, requestCompanyId, requestTypeId]);

  const handlePlayPause = async (index, file) => {
    try {
      const audioElement = audioRefs.current[index];

      if (!audioElement) {
        const audio = new Audio();
        audioRefs.current[index] = audio;

        // الحصول على URL الصوت
        const fileUriToUse = file?.file_uri;
        const directUrl = file?.url;
        
        // إذا كان URL مباشراً (يبدأ بـ http) استخدمه مباشرة
        if (directUrl && typeof directUrl === 'string' && directUrl.startsWith('http')) {
          audio.src = directUrl;
        } else if (fileUriToUse) {
          // نحتاج signed URL من الخادم - نرسل parentEntityId فقط إذا كان موجوداً
          try {
            const response = await base44.functions.invoke('getSecureAttachment', {
            file_uri: fileUriToUse,
            attachment_name: file?.name || 'audio',
            parent_entity_type: parentEntityType || 'task',
            parent_entity_id: parentEntityId || 'temp',
            allowed_permission_group_ids: file?.allowed_permission_group_ids || [],
            allowed_viewer_emails: file?.allowed_viewer_emails || [],
            is_restricted: file?.is_restricted || false,
            action_type: null,
            });

            if (response?.data?.signed_url) {
              audio.src = response.data.signed_url;
            } else {
              throw new Error("لم يتم الحصول على رابط الصوت");
            }
          } catch (error) {
            console.error("Error loading audio:", error);
            delete audioRefs.current[index];
            toast({ 
              title: "❌ خطأ في تحميل الصوت", 
              description: error?.message || "حدث خطأ غير معروف",
              variant: "destructive" 
            });
            return;
          }
        } else {
          toast({ title: "❌ لا يوجد مصدر للصوت", variant: "destructive" });
          delete audioRefs.current[index];
          return;
        }

        audio.addEventListener('loadedmetadata', () => {
          try {
            if (isFinite(audio.duration)) {
              setAudioDuration(prev => ({ ...prev, [index]: audio.duration }));
            }
          } catch (e) {
            console.error("Error setting duration:", e);
          }
        });
        
        audio.volume = (audioVolume[index] !== undefined ? audioVolume[index] : 100) / 100;

        audio.addEventListener('timeupdate', () => {
          try {
            if (isFinite(audio.currentTime)) {
              setAudioProgress(prev => ({ ...prev, [index]: audio.currentTime }));
            }
          } catch (e) {
            console.error("Error updating progress:", e);
          }
        });

        audio.addEventListener('ended', () => {
          try {
            setPlayingAudioIndex(null);
            setAudioProgress(prev => ({ ...prev, [index]: 0 }));
          } catch (e) {
            console.error("Error handling ended event:", e);
          }
        });

        await audio.play();
        setPlayingAudioIndex(index);
      } else if (playingAudioIndex === index) {
        audioElement.pause();
        setPlayingAudioIndex(null);
      } else {
        Object.values(audioRefs.current).forEach(audio => audio?.pause());
        await audioElement.play();
        setPlayingAudioIndex(index);
      }
    } catch (error) {
      console.error("Fatal error in handlePlayPause:", error);
      toast({ 
        title: "❌ خطأ في التشغيل", 
        description: error?.message || "حدث خطأ غير متوقع",
        variant: "destructive" 
      });
    }
  };

  const handleSkip = (index, seconds) => {
    const audioElement = audioRefs.current[index];
    if (audioElement && isFinite(audioElement.duration) && isFinite(audioElement.currentTime)) {
      const newTime = audioElement.currentTime + seconds;
      const clampedTime = Math.max(0, Math.min(audioElement.duration, newTime));
      if (isFinite(clampedTime)) {
        audioElement.currentTime = clampedTime;
      }
    }
  };

  const handleSeek = (index, value) => {
    const audioElement = audioRefs.current[index];
    if (audioElement) {
      audioElement.currentTime = value;
      setAudioProgress(prev => ({ ...prev, [index]: value }));
    }
  };

  const handleSpeedChange = (index) => {
    const audioElement = audioRefs.current[index];
    if (audioElement) {
      const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
      const currentSpeed = audioSpeed[index] || 1;
      const currentIndex = speeds.indexOf(currentSpeed);
      const nextIndex = (currentIndex + 1) % speeds.length;
      const newSpeed = speeds[nextIndex];
      
      audioElement.playbackRate = newSpeed;
      setAudioSpeed(prev => ({ ...prev, [index]: newSpeed }));
    }
  };

  const handleVolumeChange = (index, value) => {
    const audioElement = audioRefs.current[index];
    if (audioElement) {
      audioElement.volume = value / 100;
      setAudioVolume(prev => ({ ...prev, [index]: value }));
    }
  };

  const handleToggleMute = (index) => {
    const currentVolume = audioVolume[index] !== undefined ? audioVolume[index] : 100;
    if (currentVolume === 0) {
      // إلغاء الكتم - العودة للمستوى السابق
      const prevVol = previousVolume[index] || 100;
      setAudioVolume(prev => ({ ...prev, [index]: prevVol }));
      const audioElement = audioRefs.current[index];
      if (audioElement) {
        audioElement.volume = prevVol / 100;
      }
    } else {
      // كتم الصوت - حفظ المستوى الحالي
      setPreviousVolume(prev => ({ ...prev, [index]: currentVolume }));
      setAudioVolume(prev => ({ ...prev, [index]: 0 }));
      const audioElement = audioRefs.current[index];
      if (audioElement) {
        audioElement.volume = 0;
      }
    }
  };

  return (
    <div className="space-y-2" dir="rtl">
      {/* زر الرفع */}
      {!readOnly && (
        <div className="flex justify-start">
          <input
            ref={(input) => {
              if (input) {
                window[`fileInput_${parentEntityType}_${parentEntityId}`] = input;
              }
            }}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              console.log('🎯 Input onChange triggered!');
              console.log('Files selected:', e.target.files?.length);
              handleFileUpload(e);
            }}
            disabled={uploading}
            accept="*/*"
          />
          <div 
            className="flex items-center gap-2 px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 transition-colors shadow-md cursor-pointer"
            onClick={() => {
              console.log('🖱️ Upload button clicked!');
              console.log('Parent entity type:', parentEntityType);
              console.log('Parent entity id:', parentEntityId);
              console.log('Read only:', readOnly);
              console.log('Uploading:', uploading);
              
              const input = window[`fileInput_${parentEntityType}_${parentEntityId}`];
              console.log('Input element found:', !!input);
              if (input) {
                input.click();
              }
            }}
          >
            {uploading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Upload className="w-5 h-5" />
            )}
            <span>{uploading ? "جاري الرفع..." : "إضافة مرفق"}</span>
          </div>
        </div>
      )}

      {/* قائمة المرفقات */}
      {attachments.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border-2 border-dashed border-teal-300 rounded-lg bg-white">
          <p className="text-sm">لا توجد مرفقات</p>
        </div>
      ) : (
        <div ref={attachmentsContainerRef} onWheel={handleWheel} className="border-2 border-dashed border-teal-400 rounded-lg bg-white overflow-x-auto relative" style={{ cursor: 'grab' }}>
          {/* صف الترويسة */}
          <div className="flex flex-row items-stretch min-w-max bg-gray-50 border-b-2 border-gray-300 sticky top-0 z-20">
            <div className="flex items-center justify-center p-2 border-l border-gray-300 bg-gray-100 min-w-[50px] text-xs font-semibold text-gray-600">#</div>
            <div className="flex items-center justify-center p-2 border-l border-gray-300 bg-gray-100 min-w-[50px] text-xs font-semibold text-gray-600">التقييد</div>
            <div className="flex items-center justify-center p-2 border-l border-gray-300 bg-gray-100 text-xs font-semibold text-gray-600" style={{ width: '280px' }}>اسم الملف</div>
            <div className="hidden md:flex items-center justify-center p-2 border-l border-gray-300 bg-gray-100 min-w-[50px] text-xs font-semibold text-gray-600">النوع</div>
            <div className="hidden md:flex items-center justify-center p-2 border-l border-gray-300 bg-gray-100 min-w-[60px] text-xs font-semibold text-gray-600">الصيغة</div>
            <div className="hidden md:flex items-center justify-center p-2 border-l border-gray-300 bg-gray-100 min-w-[80px] text-xs font-semibold text-gray-600">الحجم</div>
            <div className="hidden md:flex items-center justify-center p-2 border-l border-gray-300 bg-gray-100 min-w-[170px] text-xs font-semibold text-gray-600">التاريخ</div>
            <div className="flex items-center justify-center p-2 bg-gray-100 text-xs font-semibold text-gray-600 sticky left-0 z-20" style={{ minWidth: `${!readOnly ? 240 : 168}px` }}>الإجراءات</div>
          </div>
          {attachments.map((attachment, index) => {
            // التحقق من صحة البيانات - المرفق يحتاج اسم وإما url أو file_uri
            if (!attachment || !attachment.name || (!attachment.url && !attachment.file_uri)) return null;

            const fileType = getFileType(attachment.url, attachment.type);
            const isRestricted = attachment.is_restricted === true;
            const canAccess = checkAccess(attachment);
            const ext = attachment.name?.split('.').pop()?.toUpperCase() || "---";
            const size = attachment.size || 0;
            const sizeText = size < 1024 ? `${size} B` :
                             size < 1024 * 1024 ? `${(size / 1024).toFixed(1)} KB` :
                             `${(size / (1024 * 1024)).toFixed(1)} MB`;

            const activeDocTab = activeDocTabs[index] || "original";
            const setActiveDocTab = (tab) => setActiveDocTabs(prev => ({ ...prev, [index]: tab }));

            return (
              <>
              <div
                className={`${index > 0 ? 'border-t border-gray-300' : ''} ${
                  isRestricted && !canAccess ? 'bg-red-50/50' : ''
                }`}
              >
                {/* شريط التبويبات فوق المرفق */}
                {enableSignature && (
                  (attachment.requires_signature && attachment.signed_file_url) ||
                  (attachment.requires_stamp && attachment.stamped_file_url) ||
                  (attachment.requires_signature_and_stamp && attachment.signed_and_stamped_file_url) ||
                  (attachment.requires_text && attachment.text_only_file_url) ||
                  (attachment.requires_signature_stamp_and_text && attachment.signed_stamped_text_file_url) ||
                  (attachment.requires_signature_and_text && attachment.signed_text_file_url)
                ) && (
                  <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b border-gray-200" dir="rtl">
                    <div className="flex bg-gray-200 rounded-lg p-1 gap-1">
                      <button
                        onClick={() => setActiveDocTab("original")}
                        className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-medium transition-all ${activeDocTab === "original" ? "bg-white text-gray-800 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                      >
                        <FileText className="w-3 h-3" />الأصلي
                      </button>
                      {attachment.requires_signature && attachment.signed_file_url && (
                        <button onClick={() => setActiveDocTab("signed")}
                          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-medium transition-all ${activeDocTab === "signed" ? "bg-gray-900 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                          <CheckCircle2 className="w-3 h-3" />الموقّع
                        </button>
                      )}
                      {attachment.requires_stamp && attachment.stamped_file_url && (
                        <button onClick={() => setActiveDocTab("stamped")}
                          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-medium transition-all ${activeDocTab === "stamped" ? "bg-purple-700 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                          <CheckCircle2 className="w-3 h-3" />المختوم
                        </button>
                      )}
                      {attachment.requires_signature_and_stamp && attachment.signed_and_stamped_file_url && (
                        <button onClick={() => setActiveDocTab("signed_and_stamped")}
                          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-medium transition-all ${activeDocTab === "signed_and_stamped" ? "bg-blue-700 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                          <CheckCircle2 className="w-3 h-3" />موقّع ومختوم
                        </button>
                      )}
                      {attachment.requires_text && attachment.text_only_file_url && (
                        <button onClick={() => setActiveDocTab("text_only")}
                          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-medium transition-all ${activeDocTab === "text_only" ? "bg-amber-600 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                          <TypeIcon className="w-3 h-3" />بالنص
                        </button>
                      )}
                      {attachment.requires_signature_stamp_and_text && attachment.signed_stamped_text_file_url && (
                        <button onClick={() => setActiveDocTab("signed_stamped_text")}
                          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-medium transition-all ${activeDocTab === "signed_stamped_text" ? "bg-rose-700 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                          <CheckCircle2 className="w-3 h-3" />موقّع ومختوم ونص
                        </button>
                      )}
                      {attachment.requires_signature_and_text && attachment.signed_text_file_url && (
                        <button onClick={() => setActiveDocTab("signed_text")}
                          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-medium transition-all ${activeDocTab === "signed_text" ? "bg-indigo-700 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                          <CheckCircle2 className="w-3 h-3" />موقّع ونص
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {attachment.signed_file_url && <span className="flex items-center gap-1 text-xs text-green-700 font-medium bg-green-100 border border-green-300 px-2 py-0.5 rounded-full"><CheckCircle2 className="w-3 h-3" />تم التوقيع</span>}
                      {attachment.stamped_file_url && <span className="flex items-center gap-1 text-xs text-purple-700 font-medium bg-purple-100 border border-purple-300 px-2 py-0.5 rounded-full"><CheckCircle2 className="w-3 h-3" />تم التختيم</span>}
                      {attachment.signed_and_stamped_file_url && <span className="flex items-center gap-1 text-xs text-blue-700 font-medium bg-blue-100 border border-blue-300 px-2 py-0.5 rounded-full"><CheckCircle2 className="w-3 h-3" />تم التوقيع والختم</span>}
                      {attachment.text_only_file_url && <span className="flex items-center gap-1 text-xs text-amber-700 font-medium bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full"><CheckCircle2 className="w-3 h-3" />تمت إضافة النص</span>}
                      {attachment.signed_stamped_text_file_url && <span className="flex items-center gap-1 text-xs text-rose-700 font-medium bg-rose-100 border border-rose-300 px-2 py-0.5 rounded-full"><CheckCircle2 className="w-3 h-3" />تم التوقيع والختم والنص</span>}
                      {attachment.signed_text_file_url && <span className="flex items-center gap-1 text-xs text-indigo-700 font-medium bg-indigo-100 border border-indigo-300 px-2 py-0.5 rounded-full"><CheckCircle2 className="w-3 h-3" />تم التوقيع والنص</span>}
                    </div>
                  </div>
                )}
                {/* تصميم موحد: صف واحد */}
                <div className="flex flex-row items-stretch min-w-max">
                  {/* المعلومات الأساسية */}
                  <div className="flex items-stretch shrink-0">
                    {/* 1. رقم المرفق */}
                    <div className="flex items-center justify-center p-3 border-l border-gray-300 bg-gray-50 min-w-[50px]">
                      <span className="text-sm font-medium text-gray-600">{index + 1}</span>
                    </div>

                    {/* 2. أيقونة القفل */}
                    <div className="flex items-center justify-center p-2 border-l border-gray-300 min-w-[50px]">
                    {(() => {
                      const canEdit = !readOnly && (
                        currentUser?.role === 'admin' || 
                        currentUser?.email === requestCreatorEmail
                      );
                      const canManage = canEdit || allowRestrictionsManagement || attachment.uploaded_by === currentUser?.email;

                      if (canManage) {
                        return (
                          <button
                            onClick={() => setSettingsAttachment({ ...attachment, index })}
                            className={`w-full h-full flex items-center justify-center rounded-lg transition-all hover:scale-105 ${
                              isRestricted 
                                ? 'bg-red-100 hover:bg-red-200' 
                                : 'bg-green-100 hover:bg-green-200'
                            }`}
                            title={isRestricted ? "مرفق مقيد - اضغط للتعديل" : "مرفق عام - اضغط للتعديل"}
                          >
                            {isRestricted ? (
                              <Lock className="w-5 h-5 text-red-600" />
                            ) : (
                              <Unlock className="w-5 h-5 text-green-600" />
                            )}
                          </button>
                        );
                      } else {
                        return (
                          <div 
                            className={`w-full h-full flex items-center justify-center rounded-lg ${
                              isRestricted ? 'bg-red-100' : 'bg-green-100'
                            }`}
                            title={isRestricted ? "مرفق مقيد" : "مرفق عام"}
                          >
                            {isRestricted ? (
                              <Lock className="w-5 h-5 text-red-600" />
                            ) : (
                              <Unlock className="w-5 h-5 text-green-600" />
                            )}
                          </div>
                        );
                      }
                    })()}
                  </div>

                    {/* 3. اسم الملف */}
                    <div className="flex items-center justify-center p-3 border-l border-gray-300 text-center" style={{ width: '280px', minWidth: '280px', maxWidth: '280px' }}>
                      <span className="text-sm text-gray-700 truncate block w-full text-center" title={attachment.name}>
                        {attachment.name}
                      </span>
                      {isRestricted && !canAccess && (
                        <span className="text-sm text-red-600 font-bold mr-3 whitespace-nowrap bg-red-50 px-3 py-1 rounded-md border border-red-200">
                          ليس لديك صلاحية للوصول
                        </span>
                      )}
                    </div>

                    {/* 4. نوع الملف */}
                    <div className="hidden md:flex items-center justify-center p-3 border-l border-gray-300 min-w-[50px]">
                      <span className="text-xs text-gray-500">
                        {fileType === 'image' ? "صورة" : 
                         fileType === 'video' ? "فيديو" : 
                         fileType === 'pdf' ? "PDF" : "ملف"}
                      </span>
                    </div>

                    {/* 5. الامتداد */}
                    <div className="hidden md:flex items-center justify-center p-3 border-l border-gray-300 min-w-[60px]">
                      <span className="text-xs text-gray-500 font-mono">{ext}</span>
                    </div>

                    {/* 6. الحجم */}
                    <div className="hidden md:flex items-center justify-center p-3 border-l border-gray-300 min-w-[80px]">
                      <span className="text-xs text-gray-500 font-mono">{sizeText}</span>
                    </div>

                    {/* 7. التاريخ والوقت */}
                    <div className="hidden md:flex items-center justify-center p-3 border-l border-gray-300 min-w-[170px]">
                      <span className="text-xs text-gray-500 whitespace-nowrap">
                        {attachment.uploaded_date ? formatDateTime(attachment.uploaded_date) : "—"}
                      </span>
                    </div>
                  </div>

                  {/* أزرار الإجراءات - ثابتة عند التمرير الأفقي */}
                  <div className="flex items-stretch shrink-0 sticky left-0 z-10 bg-white shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]">
                    {/* 7. زر الاستبدال */}
                    {!readOnly && (
                      <div className="flex items-center justify-center w-12 px-0 hover:bg-teal-50 cursor-pointer border-l border-gray-300" title="استبدال">
                      <Label htmlFor={`replace-${index}`} className="cursor-pointer">
                        <RefreshCw className="w-5 h-5 text-teal-600" />
                      </Label>
                      <Input
                        id={`replace-${index}`}
                        type="file"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files[0];
                          if (file) {
                            setUploading(true);
                            try {
                              const result = await base44.integrations.Core.UploadPrivateFile({ file });
                              const newAttachments = [...attachments];
                              newAttachments[index] = {
                                ...newAttachments[index],
                                name: file.name,
                                url: result.file_uri,
                                file_uri: result.file_uri,
                                type: file.type,
                                size: file.size,
                              };
                              onChange(newAttachments);
                              toast({ title: "✓ تم استبدال المرفق" });
                            } catch (error) {
                              toast({ title: "❌ خطأ في الاستبدال", variant: "destructive" });
                            } finally {
                              setUploading(false);
                            }
                          }
                        }}
                      />
                    </div>
                  )}

                    {/* 8. زر التكبير */}
                     <button
                      onClick={async () => {
                        const isSignedTab = enableSignature && attachment.requires_signature && attachment.signed_file_url && activeDocTab === "signed";
                        const isStampedTab = enableSignature && attachment.requires_stamp && attachment.stamped_file_url && activeDocTab === "stamped";
                        const isSignedAndStampedTab = enableSignature && attachment.requires_signature_and_stamp && attachment.signed_and_stamped_file_url && activeDocTab === "signed_and_stamped";
                        const isTextOnlyTab = enableSignature && attachment.requires_text && attachment.text_only_file_url && activeDocTab === "text_only";
                        const isSignedStampedTextTab = enableSignature && attachment.requires_signature_stamp_and_text && attachment.signed_stamped_text_file_url && activeDocTab === "signed_stamped_text";
                        const isSignedTextTab = enableSignature && attachment.requires_signature_and_text && attachment.signed_text_file_url && activeDocTab === "signed_text";
                        const altUrl = isSignedTab ? attachment.signed_file_url : isStampedTab ? attachment.stamped_file_url : isSignedAndStampedTab ? attachment.signed_and_stamped_file_url : isTextOnlyTab ? attachment.text_only_file_url : isSignedStampedTextTab ? attachment.signed_stamped_text_file_url : isSignedTextTab ? attachment.signed_text_file_url : null;
                        const altLabel = isSignedTab ? "موقّع" : isStampedTab ? "مختوم" : isSignedAndStampedTab ? "موقّع ومختوم" : isTextOnlyTab ? "بالنص" : isSignedStampedTextTab ? "موقّع ومختوم ونص" : isSignedTextTab ? "موقّع ونص" : "";
                        if (altUrl) {
                          if (altUrl.startsWith("http")) {
                            setPreviewUrl(altUrl);
                            setPreviewAttachment({ ...attachment, name: `${attachment.name} (${altLabel})` });
                          } else {
                            setLoadingPreview(true);
                            try {
                              const sa = { file_uri: altUrl, url: null, name: attachment.name, allowed_permission_group_ids: [], allowed_viewer_emails: [], is_restricted: false };
                              const url = await getSignedUrl(sa);
                              setPreviewUrl(url || altUrl);
                              setPreviewAttachment({ ...attachment, name: `${attachment.name} (${altLabel})` });
                            } catch {
                              setPreviewUrl(altUrl);
                              setPreviewAttachment({ ...attachment, name: `${attachment.name} (${altLabel})` });
                            } finally {
                              setLoadingPreview(false);
                            }
                          }
                        } else {
                          handleViewAttachment(attachment, 'magnified', canAccess);
                        }
                      }}
                      disabled={loadingPreview || (isRestricted && !canAccess)}
                      className="flex items-center justify-center w-12 px-0 hover:bg-gray-50 border-l border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                      title={isRestricted && !canAccess ? "ليس لديك صلاحية" : "تكبير"}
                    >
                      {isRestricted && !canAccess ? (
                        <Lock className="w-5 h-5 text-red-500" />
                      ) : loadingPreview ? (
                        <Loader2 className="w-5 h-5 text-gray-600 animate-spin" />
                      ) : (
                        <Maximize2 className="w-5 h-5 text-gray-600" />
                      )}
                    </button>

                    {/* 9. زر التحميل */}
                     <button
                      onClick={async () => {
                        const isSignedTab = enableSignature && attachment.requires_signature && attachment.signed_file_url && activeDocTab === "signed";
                        const isStampedTab = enableSignature && attachment.requires_stamp && attachment.stamped_file_url && activeDocTab === "stamped";
                        const isSignedAndStampedTab = enableSignature && attachment.requires_signature_and_stamp && attachment.signed_and_stamped_file_url && activeDocTab === "signed_and_stamped";
                        const isTextOnlyTab = enableSignature && attachment.requires_text && attachment.text_only_file_url && activeDocTab === "text_only";
                        const isSignedStampedTextTab = enableSignature && attachment.requires_signature_stamp_and_text && attachment.signed_stamped_text_file_url && activeDocTab === "signed_stamped_text";
                        const isSignedTextTab = enableSignature && attachment.requires_signature_and_text && attachment.signed_text_file_url && activeDocTab === "signed_text";
                        const altUrl = isSignedTab ? attachment.signed_file_url : isStampedTab ? attachment.stamped_file_url : isSignedAndStampedTab ? attachment.signed_and_stamped_file_url : isTextOnlyTab ? attachment.text_only_file_url : isSignedStampedTextTab ? attachment.signed_stamped_text_file_url : isSignedTextTab ? attachment.signed_text_file_url : null;
                        const altPrefix = isSignedTab ? "signed" : isStampedTab ? "stamped" : isSignedAndStampedTab ? "signed-and-stamped" : isTextOnlyTab ? "with-text" : isSignedStampedTextTab ? "signed-stamped-text" : isSignedTextTab ? "signed-text" : "";
                        if (altUrl) {
                          setLoadingPreview(true);
                          try {
                            const downloadUrl = (altUrl.startsWith("http")) ? altUrl : (await getSignedUrl({ file_uri: altUrl, url: null, name: attachment.name, allowed_permission_group_ids: [], allowed_viewer_emails: [], is_restricted: false })) || altUrl;
                            const res = await fetch(downloadUrl);
                            const blob = await res.blob();
                            const blobUrl = URL.createObjectURL(blob);
                            const link = document.createElement('a');
                            link.href = blobUrl;
                            link.download = `${altPrefix}-${attachment.name}`;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                            setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
                          } catch {
                            const link = document.createElement('a');
                            link.href = altUrl;
                            link.download = `${altPrefix}-${attachment.name}`;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                          } finally {
                            setLoadingPreview(false);
                          }
                        } else {
                          handleViewAttachment(attachment, 'downloaded', canAccess);
                        }
                      }}
                      disabled={loadingPreview || (isRestricted && !canAccess)}
                      className="flex items-center justify-center w-12 px-0 hover:bg-gray-50 border-l border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                      title={isRestricted && !canAccess ? "ليس لديك صلاحية" : "تحميل"}
                    >
                      {isRestricted && !canAccess ? (
                        <Lock className="w-5 h-5 text-red-500" />
                      ) : (
                        <Download className="w-5 h-5 text-gray-600" />
                      )}
                    </button>
                    
                    {/* 10. زر السجل */}
                    {showHistory && (
                      <button
                        onClick={() => setHistoryAttachment(attachment)}
                        className="flex items-center justify-center w-12 px-0 hover:bg-purple-50 border-l border-gray-300"
                        title="سجل المشاهدات"
                      >
                        <History className="w-5 h-5 text-purple-600" />
                      </button>
                    )}

                    {/* 11. زر الحذف */}
                    {!readOnly && (
                      <button
                        onClick={() => handleRemoveAttachment(index)}
                        className="flex items-center justify-center w-12 px-0 hover:bg-red-50 border-l border-gray-300"
                        title="حذف"
                      >
                        <X className="w-5 h-5 text-red-500" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* مدير التوقيع - يظهر دائماً عند تفعيل الميزة */}
              {enableSignature && (
                <AttachmentSignatureManager
                  attachment={attachment}
                  index={index}
                  eligibleSigners={signatureEligibleUsers}
                  currentUser={currentUser}
                  readOnly={readOnly}
                  noAssigneesYet={noAssigneesYet}
                  onUpdate={handleUpdateAttachment}
                  getSignedUrl={getSignedUrl}
                  taskCompanyIds={taskCompanyIds}
                  allCompanies={allCompanies}
                  taskNumber={taskNumber}
                  taskId={taskId}
                  requestedById={requestedById}
                  requestedByName={requestedByName}
                  requestedByEmail={requestedByEmail}
                  allowCheckmarkSymbols={allowCheckmarkSymbols}
                />
              )}

              {/* مشغل الصوت - يظهر تحت المرفق مباشرة إذا كان ملف صوتي */}
              {fileType === 'audio' && (
                <div className="bg-gradient-to-br from-gray-50 to-white border-t border-gray-200 px-6 py-4">
                  <div className="flex items-center gap-4">
                    {/* إعدادات الصوت على اليمين */}
                    <div className="flex items-center gap-3">
                      {/* سرعة التشغيل */}
                      <button
                        onClick={() => handleSpeedChange(index)}
                        disabled={!audioRefs.current[index]}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-teal-50 shadow-sm border border-gray-200 text-xs font-bold text-gray-700 hover:text-teal-600 disabled:opacity-30 min-w-[45px] transition-all"
                        title="سرعة التشغيل"
                      >
                        {audioSpeed[index] || 1}×
                      </button>

                      {/* مستوى الصوت */}
                      <div className="flex items-center gap-2">
                        <style>{`
                          .audio-volume-slider-${index}::-webkit-slider-runnable-track {
                            background: linear-gradient(to right, #14b8a6 var(--volume), #e5e7eb var(--volume));
                            border-radius: 9999px;
                            height: 6px;
                          }
                          .audio-volume-slider-${index}::-moz-range-track {
                            background: #e5e7eb;
                            border-radius: 9999px;
                            height: 6px;
                          }
                          .audio-volume-slider-${index}::-moz-range-progress {
                            background: #14b8a6;
                            border-radius: 9999px;
                            height: 6px;
                          }
                          .audio-volume-slider-${index}::-webkit-slider-thumb {
                            appearance: none;
                            width: 14px;
                            height: 14px;
                            border-radius: 50%;
                            background: #14b8a6;
                            cursor: pointer;
                            position: relative;
                            z-index: 10;
                            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                            margin-top: -4px;
                          }
                        `}</style>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={audioVolume[index] !== undefined ? audioVolume[index] : 100}
                          onChange={(e) => handleVolumeChange(index, parseFloat(e.target.value))}
                          dir="ltr"
                          className={`audio-volume-slider-${index} w-24 h-1.5 bg-transparent rounded-full appearance-none cursor-pointer`}
                          style={{
                            '--volume': `${audioVolume[index] !== undefined ? audioVolume[index] : 100}%`
                          }}
                          title={`مستوى الصوت: ${audioVolume[index] !== undefined ? audioVolume[index] : 100}%`}
                        />
                        <button
                          onClick={() => handleToggleMute(index)}
                          className="w-9 h-9 rounded-lg bg-white hover:bg-teal-50 shadow-sm border border-gray-200 flex items-center justify-center transition-all hover:shadow-md active:scale-95"
                          title={(audioVolume[index] ?? 100) === 0 ? "إلغاء الكتم" : "كتم الصوت"}
                        >
                          {(audioVolume[index] ?? 100) === 0 ? (
                            <VolumeX className="w-5 h-5 text-gray-600" />
                          ) : (
                            <Volume2 className="w-5 h-5 text-gray-600" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* شريط التقدم والوقت */}
                    <div className="flex-1 flex items-center gap-3">
                      {/* الوقت الكلي */}
                      <span className="text-sm font-semibold text-gray-700 min-w-[50px] text-left" dir="ltr">
                        {formatTime(audioDuration[index] || 0)}
                      </span>

                      {/* شريط التقدم */}
                      <div className="flex-1 relative group">
                        <style>{`
                          .audio-progress-slider-${index}::-webkit-slider-runnable-track {
                            background: linear-gradient(to right, #14b8a6 var(--progress), #e5e7eb var(--progress));
                            border-radius: 9999px;
                            height: 8px;
                          }
                          .audio-progress-slider-${index}::-moz-range-track {
                            background: #e5e7eb;
                            border-radius: 9999px;
                            height: 8px;
                          }
                          .audio-progress-slider-${index}::-moz-range-progress {
                            background: #14b8a6;
                            border-radius: 9999px;
                            height: 8px;
                          }
                          .audio-progress-slider-${index}::-webkit-slider-thumb {
                            appearance: none;
                            width: 16px;
                            height: 16px;
                            border-radius: 50%;
                            background: #14b8a6;
                            cursor: pointer;
                            position: relative;
                            z-index: 10;
                            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                            transition: transform 0.2s, box-shadow 0.2s;
                            margin-top: -4px;
                          }
                          .audio-progress-slider-${index}:hover::-webkit-slider-thumb {
                            transform: scale(1.2);
                            box-shadow: 0 4px 8px rgba(20,184,166,0.4);
                          }
                        `}</style>
                        <input
                          type="range"
                          min="0"
                          max={audioDuration[index] || 100}
                          value={audioProgress[index] || 0}
                          onChange={(e) => handleSeek(index, parseFloat(e.target.value))}
                          dir="ltr"
                          className={`audio-progress-slider-${index} w-full h-2 bg-transparent rounded-full appearance-none cursor-pointer`}
                          style={{
                            '--progress': `${((audioProgress[index] || 0) / (audioDuration[index] || 100) * 100)}%`
                          }}
                          disabled={!audioRefs.current[index]}
                        />
                      </div>

                      {/* الوقت الحالي */}
                      <span className="text-sm font-semibold text-gray-700 min-w-[50px] text-right" dir="ltr">
                        {formatTime(audioProgress[index] || 0)}
                      </span>
                    </div>

                    {/* أزرار التحكم على اليسار */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleSkip(index, 10)}
                        disabled={!audioRefs.current[index]}
                        className="w-10 h-10 rounded-lg bg-white hover:bg-teal-50 shadow-sm border border-gray-200 flex items-center justify-center disabled:opacity-30 transition-all group relative"
                        title="التقديم 10 ثواني"
                      >
                        <RotateCw className="w-8 h-8 text-gray-600 group-hover:text-teal-600" />
                        <span className="absolute text-[9px] font-bold text-gray-600 group-hover:text-teal-600">10</span>
                      </button>

                      <button
                        onClick={() => handlePlayPause(index, attachment)}
                        className="w-12 h-12 rounded-xl bg-gradient-to-br from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 shadow-lg flex items-center justify-center transition-all transform hover:scale-105"
                        title={playingAudioIndex === index ? "إيقاف" : "تشغيل"}
                      >
                        {playingAudioIndex === index ? (
                          <Pause className="w-5 h-5 text-white" />
                        ) : (
                          <Play className="w-5 h-5 text-white mr-0.5" />
                        )}
                      </button>

                      <button
                        onClick={() => handleSkip(index, -10)}
                        disabled={!audioRefs.current[index]}
                        className="w-10 h-10 rounded-lg bg-white hover:bg-teal-50 shadow-sm border border-gray-200 flex items-center justify-center disabled:opacity-30 transition-all group relative"
                        title="الرجوع 10 ثواني"
                      >
                        <RotateCcw className="w-8 h-8 text-gray-600 group-hover:text-teal-600" />
                        <span className="absolute text-[9px] font-bold text-gray-600 group-hover:text-teal-600">10</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
              </>
            );
          })}
        </div>
      )}

      {/* نافذة المعاينة */}
      <Dialog open={!!previewAttachment} onOpenChange={() => { setPreviewAttachment(null); setPreviewUrl(null); }}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="text-right">{previewAttachment?.name}</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center min-h-[400px] bg-gray-100 rounded-lg overflow-auto">
            {previewUrl && previewAttachment ? (
              (() => {
                // الروابط الخارجية (SharePoint من Teams) محجوبة عن التضمين — اعرض بديلاً بدلاً من iframe مكسور
                const isExternal = /^https?:\/\//i.test(previewUrl || '') &&
                  !/base44/i.test(previewUrl || '') &&
                  !/^(data:|blob:)/i.test(previewUrl || '');
                if (isExternal) {
                  return (
                    <div className="text-center p-8 max-w-md">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-amber-50 flex items-center justify-center">
                        <FileText className="w-8 h-8 text-amber-500" />
                      </div>
                      <p className="text-gray-700 font-medium mb-1">هذا المرفق مخزّن في SharePoint</p>
                      <p className="text-gray-500 text-sm mb-5 leading-relaxed">
                        لا يمكن تضمينه داخل اللوحة لأسباب أمان من مايكروسوفت. يمكنك فتحه أو تنزيله مباشرةً.
                      </p>
                      <div className="flex items-center justify-center gap-2">
                        <Button onClick={() => window.open(previewUrl, '_blank', 'noopener,noreferrer')}>
                          <Maximize2 className="w-4 h-4 ml-2" />
                          فتح في نافذة جديدة
                        </Button>
                        <Button variant="outline" onClick={() => handleViewAttachment(previewAttachment, 'downloaded')}>
                          <Download className="w-4 h-4 ml-2" />
                          تنزيل
                        </Button>
                      </div>
                    </div>
                  );
                }
                // استخدام attachment.type أولاً ثم الاسم للكشف عن نوع الملف (لا نعتمد على url الذي قد يكون مساراً خاصاً)
                const fileType = getFileType(previewAttachment.name, previewAttachment.type);
                return (
                  <>
                    {fileType === 'image' && (
                      <img src={previewUrl} alt={previewAttachment?.name} className="max-w-full max-h-[70vh] object-contain" />
                    )}
                    {fileType === 'video' && (
                      <video src={previewUrl} controls className="max-w-full max-h-[70vh]" />
                    )}
                    {(fileType === 'pdf' || previewAttachment?.name?.toLowerCase().endsWith('.pdf')) && (
                      <iframe src={previewUrl} className="w-full h-[70vh]" title={previewAttachment?.name} />
                    )}
                    {fileType === 'audio' && (
                      <audio src={previewUrl} controls className="w-full" />
                    )}
                    {fileType === 'other' && !previewAttachment?.name?.toLowerCase().endsWith('.pdf') && (
                      <div className="text-center p-8">
                        <File className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                        <p className="text-gray-600 mb-4">لا يمكن معاينة هذا الملف</p>
                        <Button onClick={() => handleViewAttachment(previewAttachment, 'downloaded')}>
                          <Download className="w-4 h-4 ml-2" />
                          تنزيل الملف
                        </Button>
                      </div>
                    )}
                  </>
                );
              })()
            ) : null}
           </div>
        </DialogContent>
      </Dialog>

      {/* نافذة إعدادات التقييد */}
      <Dialog open={!!settingsAttachment} onOpenChange={() => setSettingsAttachment(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-right">إعدادات تقييد الوصول</DialogTitle>
          </DialogHeader>
          <div className="space-y-4" dir="rtl">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="font-medium">تقييد الوصول</span>
              <Button
                variant={settingsAttachment?.is_restricted ? "destructive" : "outline"}
                size="sm"
                onClick={() => setSettingsAttachment({
                  ...settingsAttachment,
                  is_restricted: !settingsAttachment?.is_restricted,
                  allowed_permission_group_ids: !settingsAttachment?.is_restricted ? [] : settingsAttachment?.allowed_permission_group_ids
                })}
              >
                {settingsAttachment?.is_restricted ? (
                  <>
                    <Lock className="w-4 h-4 ml-2" />
                    مقيد
                  </>
                ) : (
                  <>
                    <Unlock className="w-4 h-4 ml-2" />
                    عام
                  </>
                )}
              </Button>
            </div>

            {settingsAttachment?.is_restricted && (
              <div className="space-y-2">
                <Label>المستخدمون المسموح لهم بالوصول</Label>
                <p className="text-xs text-gray-500">جميع من يمكنهم رؤية الطلب - اختر من يُسمح له برؤية هذا المرفق</p>
                {effectiveAllowedViewerUsers.length === 0 ? (
                  <div className="text-center py-4 text-gray-500 text-sm border rounded-lg bg-gray-50">
                    لا يوجد مستخدمون مرتبطون بهذه المهمة
                  </div>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto border rounded-lg p-2">
                    {effectiveAllowedViewerUsers.map(({ user, roles }) => {
                      const allowedEmails = settingsAttachment?.allowed_viewer_emails || [];
                      const isChecked = allowedEmails.includes(user.email);
                      return (
                        <label
                          key={user.email}
                          className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const current = settingsAttachment?.allowed_viewer_emails || [];
                              const newEmails = e.target.checked
                                ? [...current, user.email]
                                : current.filter(em => em !== user.email);
                              setSettingsAttachment({
                                ...settingsAttachment,
                                allowed_viewer_emails: newEmails
                              });
                            }}
                            className="rounded"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-800 truncate">
                              {user.display_name || user.full_name || user.email}
                            </p>
                            <p className="text-xs text-gray-500 truncate">{roles.join(' • ')}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2 pt-4">
              <Button
                onClick={() => handleUpdateRestriction(settingsAttachment.index, {
                  is_restricted: settingsAttachment.is_restricted,
                  allowed_viewer_emails: settingsAttachment.allowed_viewer_emails || [],
                  allowed_permission_group_ids: settingsAttachment.allowed_permission_group_ids || []
                })}
                className="flex-1"
              >
                حفظ
              </Button>
              <Button variant="outline" onClick={() => setSettingsAttachment(null)}>
                إلغاء
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* نافذة سجل المشاهدات */}
      <Dialog open={!!historyAttachment} onOpenChange={() => setHistoryAttachment(null)}>
        <DialogContent className="max-w-lg [&>button]:left-4 [&>button]:right-auto" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-right">سجل مشاهدات المرفق</DialogTitle>
          </DialogHeader>
          <div className="space-y-2" dir="rtl">
            <p className="text-sm text-gray-600 mb-4">
              {historyAttachment?.name}
            </p>
            
            {loadingHistory ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
              </div>
            ) : viewHistory.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Eye className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>لا توجد مشاهدات مسجلة</p>
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto space-y-2">
                {viewHistory.map((record) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <span className="text-blue-700 font-medium">
                          {(record.viewer_name || record.viewer_email || "؟").charAt(0)}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-sm">{record.viewer_name || record.viewer_email}</p>
                        <p className="text-xs text-gray-500">
                          {record.action_type === 'viewed' && 'عرض'}
                          {record.action_type === 'downloaded' && 'تنزيل'}
                          {record.action_type === 'magnified' && 'تكبير'}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-gray-500">
                      {formatDateTime(record.view_timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}