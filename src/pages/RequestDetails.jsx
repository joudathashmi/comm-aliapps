import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowRight, CheckCircle2, XCircle, MessageSquare, FileText, CheckCircle, Upload, Paperclip, RotateCcw, Undo2, Trash2, Printer, Download, Maximize2, History, Lock, Unlock, Eye, Copy, Check, AlertCircle, File as FileIcon, Mic, Square } from "lucide-react";
import SecureAttachmentBox from "../components/attachments/SecureAttachmentBox";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useToast } from "@/components/ui/use-toast";
import ApprovalFlowSidebar from "../components/requestdetails/ApprovalFlowSidebar";
import RequestDetailsAccordion from "../components/requestdetails/RequestDetailsAccordion";
import FinancialReceiptAccordion from "../components/requestdetails/FinancialReceiptAccordion";
import InvoiceAccordion from "../components/requestdetails/InvoiceAccordion";
import AccountingInfoAccordion from "../components/requestdetails/AccountingInfoAccordion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getUserDisplayName, getUserSMSName } from "../components/utils/userHelpers";
import { formatDate, formatDateTime } from "../components/utils/dateHelpers";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import MentionInput from "../components/common/MentionInput";
import FilePreviewDialog from "../components/common/FilePreviewDialog";
import { printRequest } from "../components/requestdetails/PrintRequest";

const statusColors = {
  draft: "bg-gray-100 text-gray-800",
  automated_generated: "bg-purple-100 text-purple-800",
  pending: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-gray-100 text-gray-800",
  financially_executed: "bg-blue-100 text-blue-800",
  invoice_uploaded: "bg-indigo-100 text-indigo-800",
  accounting_recorded: "bg-purple-100 text-purple-800",
  completed: "bg-teal-100 text-teal-800",
  returned_for_edit: "bg-orange-100 text-orange-800"
};

const statusLabels = {
  draft: "مسودة",
  automated_generated: "طلب آلي يحتاج تأكيد",
  pending: "قيد الاعتماد",
  rejected: "مرفوض",
  cancelled: "ملغي",
  financially_executed: "بإنتظار التنفيذ المالي",
  invoice_uploaded: "إرفاق الفاتورة",
  accounting_recorded: "بإنتظار التقييد المحاسبي",
  completed: "مكتمل",
  returned_for_edit: "معاد للتعديل"
};

async function sendSMS(base44, provider, phoneNumber, message) {
  try {
    const response = await fetch('https://api.oursms.com/api-a/msgs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        username: provider.username,
        token: provider.api_token,
        src: provider.sender_name,
        dests: phoneNumber,
        body: message,
        priority: '0',
        delay: '0',
        validity: '0',
        maxParts: '0',
        dlr: '0',
        prevDups: '0'
      }).toString()
    });
    return response.ok;
  } catch (error) {
    console.error('SMS Error:', error);
    return false;
  }
}

function replaceVars(template, data) {
  let result = template;
  Object.keys(data).forEach(key => {
    result = result.replace(new RegExp(`{{${key}}}`, 'g'), data[key] || '');
  });
  return result;
}

async function notify(base44, requestType, level, requestData, eventType, currentUser, allUsers) {
  try {
    console.log('📲 === NOTIFY FUNCTION CALLED ===');
    console.log('Event Type:', eventType);
    console.log('Level object:', level);
    console.log('Level number:', level?.level);
    console.log('Is Financial Stage:', level?.is_financial_execution_stage);
    console.log('Is Accounting Stage:', level?.is_accounting_entry_stage);
    console.log('notify_approver_on_arrival:', level?.notify_approver_on_arrival);
    console.log('Request Type:', requestType?.type_name_ar);
    
    const companies = await base44.entities.Company.list();
    const company = companies.find(c => c.id === requestType.company_id);
    
    console.log('🏢 Company:', company?.company_name);
    console.log('SMS Enabled:', company?.is_sms_enabled);
    console.log('SMS Provider ID:', requestType?.sms_provider_id);
    
    if (!company) {
      console.log('❌ EXIT: No company found');
      return;
    }
    
    if (!company.is_sms_enabled) {
      console.log('❌ EXIT: SMS not enabled for company');
      return;
    }
    
    if (!requestType.sms_provider_id) {
      console.log('❌ EXIT: No SMS provider ID in request type');
      return;
    }

    const providers = await base44.entities.SMSProvider.list();
    const provider = providers.find(p => p.id === requestType.sms_provider_id);
    
    console.log('📡 Provider:', provider?.connection_name);
    console.log('Provider Active:', provider?.is_active);
    console.log('Test Mode:', provider?.test_mode);
    
    if (!provider) {
      console.log('❌ EXIT: Provider not found');
      return;
    }
    
    if (!provider.is_active) {
      console.log('❌ EXIT: Provider not active');
      return;
    }
    
    if (provider.test_mode) {
      console.log('⚠️ EXIT: Provider in test mode');
      return;
    }

    console.log('✅ All checks passed, proceeding with notifications...');
    console.log('Event type check:', eventType === 'on_arrival');
    console.log('Notify flag check:', level.notify_approver_on_arrival !== false);
    
    if (eventType === 'on_arrival') {
      console.log('🔔 Event is on_arrival - checking notify flag...');
      
      if (level.notify_approver_on_arrival !== false) {
        console.log('✅ Notify flag allows sending - preparing messages...');
        console.log('Template:', level.sms_template_to_approver);
        const approverIds = level.approver_user_ids || [];
        console.log('Approver IDs:', approverIds);
        console.log('All users count:', allUsers?.length);
        
        for (const userId of approverIds) {
          const user = allUsers.find(u => u.id === userId);
          console.log(`\n👤 Processing user ${userId}:`);
          console.log(`  Email: ${user?.email}`);
          console.log(`  Phone: ${user?.phone_number}`);
          
          if (!user?.phone_number) {
            console.log(`  ⚠️ SKIP: No phone number`);
            continue;
          }
          
          const message = replaceVars(level.sms_template_to_approver || 'لديك طلب جديد رقم {{request_number}}', {
            approver_name: getUserSMSName(user),
            ...requestData
          });
          
          console.log(`  📤 Sending SMS to: ${user.phone_number}`);
          console.log(`  📝 Message: ${message}`);
          const success = await sendSMS(base44, provider, user.phone_number, message);
          console.log(success ? '  ✅ SMS sent successfully' : '  ❌ SMS failed');
        }
      } else {
        console.log('❌ Notify flag is false - skipping notifications');
      }
    } else {
      console.log('⚠️ Event is not on_arrival - skipping this notification type');
    }

    if (eventType === 'on_approve' && level.notify_creator_on_approve !== false) {
      console.log('✅ Sending approval notification to creator...');
      console.log('Template:', level.sms_template_on_approve);
      
      const creator = allUsers.find(u => u.email === requestData.created_by);
      console.log(`Creator: ${creator?.email}, Phone: ${creator?.phone_number}`);
      
      if (creator?.phone_number) {
        const message = replaceVars(level.sms_template_on_approve || 'تم اعتماد طلبك رقم {{request_number}}', {
          approver_name: getUserSMSName(currentUser),
          level: level.level,
          ...requestData
        });
        
        console.log('📤 Sending to:', creator.phone_number);
        console.log('Message:', message);
        const success = await sendSMS(base44, provider, creator.phone_number, message);
        console.log(success ? '✅ Sent' : '❌ Failed');
      }
    }

    if (eventType === 'on_reject' && level.notify_creator_on_reject !== false) {
      console.log('❌ Sending rejection notification to creator...');
      console.log('Template:', level.sms_template_on_reject);
      
      const creator = allUsers.find(u => u.email === requestData.created_by);
      console.log(`Creator: ${creator?.email}, Phone: ${creator?.phone_number}`);
      
      if (creator?.phone_number) {
        const message = replaceVars(level.sms_template_on_reject || 'تم رفض طلبك رقم {{request_number}}', {
          approver_name: getUserSMSName(currentUser),
          ...requestData
        });
        
        console.log('📤 Sending to:', creator.phone_number);
        console.log('Message:', message);
        const success = await sendSMS(base44, provider, creator.phone_number, message);
        console.log(success ? '✅ Sent' : '❌ Failed');
      }
    }
    
    console.log('=== END NOTIFY ===');
  } catch (error) {
    console.error('❌ Notification error (non-critical):', error);
  }
}

async function notifyReturnForEdit(base44, requestType, requestData, comment, currentUser, previousApprovers, allUsers, currentApprovalLevel) {
  try {
    const companies = await base44.entities.Company.list();
    const company = companies.find(c => c.id === requestType.company_id);
    if (!company || !company.is_sms_enabled || !requestType.sms_provider_id) {
      console.log('⚠️ SMS not enabled for company');
      return;
    }

    const providers = await base44.entities.SMSProvider.list();
    const provider = providers.find(p => p.id === requestType.sms_provider_id);
    if (!provider || !provider.is_active || provider.test_mode) {
      console.log('⚠️ Provider not active');
      return;
    }

    // الحصول على إعدادات المستوى الحالي
    const approvalSettings = await base44.entities.ApprovalSettings.list();
    const currentLevelSetting = approvalSettings.find(s => 
      s.request_type_id === requestType.id && s.level === currentApprovalLevel
    );

    // إشعار المنشئ - استخدام creator_phone مباشرة بدلاً من البحث بالبريد
    if (currentLevelSetting?.notify_creator_on_return !== false) {
      const creatorPhone = requestData.creator_phone;
      if (creatorPhone) {
        const template = currentLevelSetting?.sms_template_on_return_to_creator || 
          'تم إرجاع طلبك رقم {{request_number}} للتعديل بواسطة {{approver_name}} بسبب: {{comment}}';
        
        const message = replaceVars(template, {
          request_number: requestData.request_number,
          approver_name: getUserSMSName(currentUser),
          comment: comment || 'لا يوجد'
        });
        
        await sendSMS(base44, provider, creatorPhone, message);
      }
    }

    // إشعار المعتمدين السابقين
    if (currentLevelSetting?.notify_approvers_on_return !== false) {
      for (const approverEmail of previousApprovers) {
        const approver = allUsers.find(u => u.email === approverEmail);
        if (approver?.phone_number) {
          const template = currentLevelSetting?.sms_template_on_return_to_approvers || 
            'الطلب رقم {{request_number}} الذي وافقت عليه تم إرجاعه للتعديل بواسطة {{approver_name}} بسبب: {{comment}}';
          
          const message = replaceVars(template, {
            request_number: requestData.request_number,
            approver_name: getUserSMSName(currentUser),
            comment: comment || 'لا يوجد'
          });
          
          await sendSMS(base44, provider, approver.phone_number, message);
        }
      }
    }
  } catch (error) {
    console.error('❌ Notification error (non-critical):', error);
  }
}

async function notifyCancellation(base44, requestType, requestData, allApprovers, allUsers) {
  try {
    const companies = await base44.entities.Company.list();
    const company = companies.find(c => c.id === requestType.company_id);
    if (!company || !company.is_sms_enabled || !requestType.sms_provider_id) {
      console.log('⚠️ SMS not enabled for company');
      return;
    }

    const providers = await base44.entities.SMSProvider.list();
    const provider = providers.find(p => p.id === requestType.sms_provider_id);
    if (!provider || !provider.is_active || provider.test_mode) {
      console.log('⚠️ Provider not active');
      return;
    }

    const smsSettings = requestType.sms_notification_settings?.on_request_cancelled;
    if (!smsSettings?.enabled) {
      console.log('⚠️ Cancellation notifications disabled');
      return;
    }

    const creatorTemplate = smsSettings?.template_creator_ar || 'تم إلغاء طلبك رقم {{request_number}}.';
    const approverTemplate = smsSettings?.template_approver_ar || 'تم إلغاء الطلب رقم {{request_number}}.';

    // إشعار المنشئ
    if (smsSettings?.notify_creator) {
      const creator = allUsers.find(u => u.email === requestData.created_by);
      if (creator?.phone_number) {
        const message = replaceVars(creatorTemplate, {
          request_number: requestData.request_number,
          creator_name: requestData.creator_name
        });
        await sendSMS(base44, provider, creator.phone_number, message);
      }
    }

    // إشعار المعتمدين
    if (smsSettings?.notify_all_approvers) {
      for (const approverEmail of allApprovers) {
        const approver = allUsers.find(u => u.email === approverEmail);
        if (approver?.phone_number) {
          const message = replaceVars(approverTemplate, {
            request_number: requestData.request_number,
            creator_name: requestData.creator_name || requestData.created_by
          });
          await sendSMS(base44, provider, approver.phone_number, message);
        }
      }
    }
  } catch (error) {
    console.error('❌ Notification error (non-critical):', error);
  }
}

export default function RequestDetails() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [comment, setComment] = useState("");
  const [newCommentText, setNewCommentText] = useState(""); // New state for general comments
  const [currentUser, setCurrentUser] = useState(null);
  const [accountingRefNumber, setAccountingRefNumber] = useState("");
  const [accountingDocumentType, setAccountingDocumentType] = useState("");
  const [showAccountingDialog, setShowAccountingDialog] = useState(false);
  const [financialReceipts, setFinancialReceipts] = useState([]);
  const [showReturnDialog, setShowReturnDialog] = useState(false);
  const [returnComment, setReturnComment] = useState("");
  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showRejectAutomatedDialog, setShowRejectAutomatedDialog] = useState(false);
  const [rejectAutomatedReason, setRejectAutomatedReason] = useState("");
  const [previewFile, setPreviewFile] = useState(null);
  const [checkingSystemAccess, setCheckingSystemAccess] = useState(true);
  const [hasSystemAccess, setHasSystemAccess] = useState(false);
  const [historyAttachment, setHistoryAttachment] = useState(null);
  const [recordingView, setRecordingView] = useState(false);
  const [showExceptionDialog, setShowExceptionDialog] = useState(false);
  const [selectedApprovalForException, setSelectedApprovalForException] = useState(null);
  const [exceptionReason, setExceptionReason] = useState("");
  const [showConfirmationExceptionDialog, setShowConfirmationExceptionDialog] = useState(false);
  const [confirmationExceptionReason, setConfirmationExceptionReason] = useState("");
  const [copiedRequestNumber, setCopiedRequestNumber] = useState(false);
  const mentionInputRef = useRef(null);
  const [commentAttachments, setCommentAttachments] = useState([]);
  const [uploadingCommentFiles, setUploadingCommentFiles] = useState(false);
  const commentFileInputRef = useRef(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingIntervalRef = useRef(null);
  const [isApprovalViewersOpen, setIsApprovalViewersOpen] = useState(false);

  const urlParams = new URLSearchParams(window.location.search);
  const requestId = urlParams.get("id");
  const commentId = urlParams.get("commentId");

  // التحقق من صلاحية الوصول لنظام الموافقات
  React.useEffect(() => {
    const checkSystemAccess = async () => {
      try {
        const user = await base44.auth.me();
        
        if (user && user.admin_approved === undefined) {
          await base44.auth.updateMe({ 
            admin_approved: false,
            is_active: false 
          });
          user.admin_approved = false;
          user.is_active = false;
        }
        
        setCurrentUser(user);
        
        // الأدمن دائماً له صلاحية
        if (user.role === 'admin') {
          setHasSystemAccess(true);
          setCheckingSystemAccess(false);
          return;
        }
        
        // جلب بيانات المستخدمين ومجموعات الصلاحيات
        const [usersResponse, groups] = await Promise.all([
          base44.functions.invoke('getAllUsers'),
          base44.entities.PermissionGroup.list()
        ]);
        
        const allUsers = usersResponse.data?.users || [];
        
        // البحث عن بيانات المستخدم الحالي
        const currentUserData = allUsers.find(u => u.id === user.id);
        const userGroupIds = currentUserData?.permission_group_ids || [];
        
        if (userGroupIds.length === 0) {
          setHasSystemAccess(false);
          setCheckingSystemAccess(false);
          return;
        }
        
        // التحقق من صلاحية الوصول لنظام الموافقات
        let canAccessApprovals = false;
        for (const groupId of userGroupIds) {
          const group = groups.find(g => g.id === groupId && g.is_active);
          if (group) {
            const allowedSystems = group.allowed_systems || ['approvals'];
            if (allowedSystems.includes('approvals')) {
              canAccessApprovals = true;
              break;
            }
          }
        }
        
        setHasSystemAccess(canAccessApprovals);
        setCheckingSystemAccess(false);
      } catch (error) {
        console.error("Error checking system access:", error);
        setCheckingSystemAccess(false);
        setHasSystemAccess(false);
      }
    };
    checkSystemAccess();
  }, []);

  const { data: request, isLoading, refetch: refetchRequest } = useQuery({
    queryKey: ['request', requestId],
    queryFn: async () => {
      console.log('🔍 جاري جلب الطلب:', requestId);
      const requests = await base44.entities.Request.filter({ id: requestId });
      console.log('📦 النتيجة:', requests);
      const req = requests[0];
      
      if (!req) {
        console.log('❌ الطلب غير موجود');
        return null;
      }
      
      console.log('✅ تم العثور على الطلب:', req.request_number);
      
      // جلب بيانات القالب الآلي إذا كان الطلب من مصدر آلي
      if (req?.automated_request_id) {
        const automatedReq = await base44.entities.AutomatedRequest.filter({ id: req.automated_request_id }).then(r => r[0]);
        req.automated_request = automatedReq;
      }
      return req;
    },
    enabled: !!requestId,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    refetchInterval: false,
    retry: false,
  });

  // الاستماع لحدث تحديث الطلب من SecureAttachmentBox
  React.useEffect(() => {
    const handleRefresh = () => {
      refetchRequest();
    };
    
    window.addEventListener('refresh-request', handleRefresh);
    return () => window.removeEventListener('refresh-request', handleRefresh);
  }, [refetchRequest]);

  const { data: approvals = [] } = useQuery({
    queryKey: ['approvals', requestId],
    queryFn: () => base44.entities.Approval.filter({ request_id: requestId }),
    enabled: !!requestId,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    refetchInterval: false,
  });

  const { data: comments = [] } = useQuery({
    queryKey: ['comments', requestId],
    queryFn: () => base44.entities.Comment.filter({ request_id: requestId }, 'created_date'),
    enabled: !!requestId,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    refetchInterval: false,
  });

  // التبديل إلى تبويب التعليقات والتمرير للتعليق المحدد
  React.useEffect(() => {
    if (commentId && comments.length > 0) {
      // التبديل إلى تبويب التعليقات
      const tabsList = document.querySelector('[data-state]');
      const commentsTab = document.querySelector('[value="comments"]');
      if (commentsTab) {
        commentsTab.click();
      }
      
      // الانتظار ثم التمرير للتعليق
      setTimeout(() => {
        const commentElement = document.getElementById(`comment-${commentId}`);
        if (commentElement) {
          commentElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          commentElement.classList.add('ring-4', 'ring-yellow-400', 'bg-yellow-50');
          setTimeout(() => {
            commentElement.classList.remove('ring-4', 'ring-yellow-400', 'bg-yellow-50');
          }, 3000);
        }
      }, 600);
    }
  }, [commentId, comments]);

  const { data: approvalSettings = [] } = useQuery({
    queryKey: ['approval-settings', request?.request_type_id],
    queryFn: async () => {
      const all = await base44.entities.ApprovalSettings.list();
      return all.filter(s => s.request_type_id === request.request_type_id).sort((a, b) => a.level - b.level);
    },
    enabled: !!request?.request_type_id,
    staleTime: 2 * 60 * 1000,
  });

  const { data: requestType } = useQuery({
    queryKey: ['request-type', request?.request_type_id],
    queryFn: () => base44.entities.RequestType.filter({ id: request.request_type_id }).then(r => r[0]),
    enabled: !!request?.request_type_id,
    staleTime: 5 * 60 * 1000,
  });

  const { data: company } = useQuery({
    queryKey: ['company', requestType?.company_id],
    queryFn: () => base44.entities.Company.filter({ id: requestType.company_id }).then(r => r[0]),
    enabled: !!requestType?.company_id,
    staleTime: 5 * 60 * 1000,
  });

  const { data: banks = [] } = useQuery({
    queryKey: ['banks'],
    queryFn: () => base44.entities.Bank.list(),
    staleTime: 10 * 60 * 1000,
  });

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['all-users'],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke('getAllUsers');
        return response.data?.users || [];
      } catch (error) {
        console.error('Error fetching users:', error);
        return [];
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ['permission-groups-access'],
    queryFn: () => base44.entities.PermissionGroup.list(),
    enabled: !!currentUser,
    staleTime: 5 * 60 * 1000,
  });

  // بناء قائمة المستخدمين الذين يرون الطلب (للمرفقات المقيدة)
  const allowedViewerUsers = React.useMemo(() => {
    if (!users.length || !request || !currentUser) return [];
    const map = new Map();
    users.filter(u => u.role === 'admin').forEach(u => { if (!map.has(u.email)) map.set(u.email, { user: u, roles: [] }); map.get(u.email).roles.push('مسؤول'); });
    users.forEach(u => { if (u.role === 'admin') return; const hasViewAll = (u.permission_group_ids || []).some(gid => { const g = permissionGroups.find(pg => pg.id === gid && pg.is_active); return g?.permissions?.view_all_requests; }); if (hasViewAll) { if (!map.has(u.email)) map.set(u.email, { user: u, roles: [] }); map.get(u.email).roles.push('صلاحية عرض شاملة'); } });
    if (request.created_by) { const c = users.find(u => u.email === request.created_by); if (c) { if (!map.has(c.email)) map.set(c.email, { user: c, roles: [] }); map.get(c.email).roles.push('منشئ الطلب'); } }
    approvalSettings.forEach(s => { (s.approver_user_ids || []).forEach(uid => { const u = users.find(x => x.id === uid); if (!u) return; if (!map.has(u.email)) map.set(u.email, { user: u, roles: [] }); map.get(u.email).roles.push(`معتمد - المستوى ${s.level}`); }); });
    return Array.from(map.values());
  }, [users, currentUser, approvalSettings, permissionGroups, request]);

  const relevantPermissionGroups = React.useMemo(() => {
    const ids = new Set(); allowedViewerUsers.forEach(({ user }) => (user.permission_group_ids || []).forEach(g => ids.add(g)));
    return permissionGroups.filter(g => g.is_active && ids.has(g.id));
  }, [permissionGroups, allowedViewerUsers]);

  const { data: documentTypes = [] } = useQuery({
    queryKey: ['accounting-document-types', requestType?.company_id, currentUser?.id],
    queryFn: async () => {
      if (!requestType?.company_id) return [];
      const allTypes = await base44.entities.AccountingDocumentType.filter({ is_active: true });
      let filteredTypes = allTypes.filter(type => type.company_id === requestType.company_id);
      
      // إذا كان المستخدم أدمن - يرى جميع الوثائق
      if (currentUser?.role === 'admin') {
        return filteredTypes;
      }
      
      // فلترة بناءً على صلاحيات المستخدم
      const currentUserData = users.find(u => u.id === currentUser?.id);
      const userGroupIds = currentUserData?.permission_group_ids || [];
      
      if (userGroupIds.length === 0) {
        return []; // لا توجد صلاحيات - قائمة فارغة
      }
      
      // التحقق من خاصية allow_all_accounting_docs أولاً
      for (const groupId of userGroupIds) {
        const group = permissionGroups.find(g => g.id === groupId && g.is_active);
        if (group?.allow_all_accounting_docs === true) {
          // المستخدم لديه صلاحية الوصول لكل الوثائق
          return filteredTypes;
        }
      }
      
      // جمع جميع أنواع الوثائق المسموح بها من كل مجموعات المستخدم
      const allowedDocTypeIds = new Set();
      for (const groupId of userGroupIds) {
        const group = permissionGroups.find(g => g.id === groupId && g.is_active);
        if (group?.allowed_accounting_document_type_ids) {
          group.allowed_accounting_document_type_ids.forEach(id => allowedDocTypeIds.add(id));
        }
      }
      
      // إذا لم يكن هناك أي وثائق مسموح بها - قائمة فارغة
      if (allowedDocTypeIds.size === 0) {
        return [];
      }
      
      // فلترة الوثائق بناءً على القائمة المسموح بها
      return filteredTypes.filter(type => allowedDocTypeIds.has(type.id));
    },
    enabled: !!requestType?.company_id && !!currentUser && users.length > 0 && permissionGroups.length > 0
  });

  // جلب سجل المشاهدات للمرفق المحدد
  const { data: viewHistory = [], isLoading: loadingHistory } = useQuery({
    queryKey: ['attachment-view-history', historyAttachment?.url],
    queryFn: () => base44.entities.AttachmentViewHistory.filter({
      attachment_id: historyAttachment?.file_uri || historyAttachment?.url
    }, '-view_timestamp'),
    enabled: !!historyAttachment,
    staleTime: 30 * 1000,
  });

  const relevantSettings = approvalSettings.filter(s => 
    !s.amount_threshold || (request?.amount >= s.amount_threshold)
  );

  const handleSetConfirmationException = async (exceptionData) => {
    try {
      await base44.entities.Request.update(requestId, {
        confirmation_exception: exceptionData
      });
      queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['requests'] });
      toast({ title: "تم بنجاح ✓", description: "تم تطبيق الاستثناء بنجاح" });
      setShowConfirmationExceptionDialog(false);
      setConfirmationExceptionReason("");
    } catch (error) {
      console.error('Error setting exception:', error);
      toast({ 
        title: "خطأ", 
        description: "حدث خطأ أثناء تطبيق الاستثناء", 
        variant: "destructive" 
      });
    }
  };

  const handleOpenConfirmationExceptionDialog = () => {
    const currentException = request?.confirmation_exception || {};
    setConfirmationExceptionReason(currentException.reason || "");
    setShowConfirmationExceptionDialog(true);
  };

  const handleSaveConfirmationException = () => {
    const currentException = request?.confirmation_exception || {};
    const isCurrentlyException = currentException.is_exception || false;
    
    // إذا كان سيتم تعيين الاستثناء ولم يكن هناك سبب
    if (!isCurrentlyException && !confirmationExceptionReason.trim()) {
      toast({
        title: "خطأ",
        description: "يجب إدخال سبب الاستثناء",
        variant: "destructive"
      });
      return;
    }
    
    handleSetConfirmationException({
      is_exception: !isCurrentlyException,
      reason: !isCurrentlyException ? confirmationExceptionReason.trim() : null,
      exception_set_by: !isCurrentlyException ? currentUser?.email : null,
      exception_set_by_name: !isCurrentlyException ? getUserDisplayName(currentUser) : null,
      exception_set_date: !isCurrentlyException ? new Date().toISOString() : null
    });
  };

  // التحقق من صلاحية عرض سجل مشاهدات المرفقات
  const canViewAttachmentHistory = React.useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    
    const currentUserData = users.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    
    return userGroupIds.some(groupId => {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      return group?.permissions?.view_attachment_history === true;
    });
  }, [currentUser, users, permissionGroups]);

  // التحقق من صلاحية استثناء مستوى اعتماد
  const canExceptionApprovalLevel = React.useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    
    const currentUserData = users.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    
    return userGroupIds.some(groupId => {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      return group?.permissions?.exception_approval_level === true;
    });
  }, [currentUser, users, permissionGroups]);

  // التحقق من صلاحية الوصول للمرفق المقيد
  const canAccessRestrictedAttachment = React.useCallback((file) => {
    // إذا لم يكن المرفق مقيداً - يمكن للجميع الوصول
    if (!file.is_restricted) {
      return true;
    }

    // الأدمن يمكنه الوصول لكل شيء
    if (currentUser?.role === 'admin') return true;

    // منشئ الطلب/التعليق يمكنه رؤية مرفقاته
    if (request?.created_by === currentUser?.email) return true;
    if (file.uploaded_by === currentUser?.email) return true;

    // التحقق من allowed_viewer_emails (النظام الجديد)
    if (file.allowed_viewer_emails?.includes(currentUser?.email)) return true;
    // التحقق من مجموعات الصلاحيات (النظام القديم)
    if (!file.allowed_permission_group_ids?.length) return false;
    const userGroupIds = users.find(u => u.id === currentUser?.id)?.permission_group_ids || [];
    return file.allowed_permission_group_ids.some(g => userGroupIds.includes(g));
  }, [currentUser, users, request]);

  const currentLevelSetting = relevantSettings.find(s => s.level === request?.current_level + 1);
  
  const canApprove = currentUser && currentLevelSetting && 
    currentLevelSetting.approver_user_ids?.includes(currentUser.id) &&
    request?.status === 'pending';

  const financialExecutionSetting = relevantSettings.find(s => s.is_financial_execution_stage);
  const canExecuteFinancially = currentUser && financialExecutionSetting && 
    financialExecutionSetting.approver_user_ids?.includes(currentUser.id) &&
    request?.status === 'financially_executed';

  const accountingEntrySetting = relevantSettings.find(s => s.is_accounting_entry_stage);
  const canRecordAccounting = currentUser && accountingEntrySetting && 
    accountingEntrySetting.approver_user_ids?.includes(currentUser.id) &&
    request?.status === 'accounting_recorded';

  const customFields = requestType?.form_fields || [];
  const requestDetails = request?.details || {};
  
  const requiredAttachments = requestType?.attachments_config || [];
  // استخدام المرفقات من details إذا كانت موجودة (لأنها تحتوي على الـ size)
  const detailsAttachments = request?.details?.attachments || [];
  const basicAttachments = request?.attachments || [];
  
  // دمج المرفقات - الأولوية للمرفقات من details لأنها تحتوي على size
  const requestAttachments = detailsAttachments.length > 0 ? detailsAttachments : basicAttachments;

  const isDraft = request?.status === 'draft';
  const isReturnedForEdit = request?.status === 'returned_for_edit';
  const isAutomatedGenerated = request?.status === 'automated_generated';
  const isCreator = currentUser && request?.created_by === currentUser.email;
  const isAllowedViewer = currentUser && request?.allowed_viewers?.includes(currentUser.email);
  
  const canUploadInvoice = isCreator && request?.status === 'invoice_uploaded';
  
  // التحقق من أن المستخدم موجود في قائمة المسؤولين عن التأكيد (للطلبات الآلية فقط)
  const isAssignedConfirmer = currentUser && request?.automated_request?.assigned_user_ids?.includes(currentUser.id);

  // صلاحية التعديل:
  // - المنشئ يستطيع تعديل المسودة أو المعاد للتعديل (للطلبات اليدوية)
  // - للطلبات الآلية: فقط المستخدمون في قائمة assigned_user_ids يمكنهم التعديل والإرسال
  const isReturnedFromAutomated = isReturnedForEdit && request?.request_source === 'automated';
  const canEditDraft = ((isDraft || isReturnedForEdit) && isCreator && request?.request_source !== 'automated') || 
                        (isAutomatedGenerated && isAssignedConfirmer) ||
                        (isReturnedFromAutomated && isAssignedConfirmer);
  
  const canWithdrawOrDelete = isCreator && 
    !['financially_executed', 'invoice_uploaded', 'accounting_recorded', 'completed'].includes(request?.status);

  // التحقق من الحقول الإجبارية للطلبات الآلية المولدة (المتغيرة فقط)
  const missingRequiredFields = React.useMemo(() => {
    // تخطي التحقق للطلبات غير الآلية
    if (!isAutomatedGenerated || !requestType) return [];
    
    // تخطي التحقق للطلبات الآلية الثابتة (fixed) لأنها مكتملة من القالب
    if (request?.automated_request?.template_type === 'fixed') return [];
    
    const missing = [];
    
    // التحقق من المبلغ
    if (!request.amount || request.amount <= 0) {
      missing.push('المبلغ الإجمالي');
    }
    
    // التحقق من الحقول المخصصة الإجبارية
    const formFields = requestType.form_fields || [];
    for (const field of formFields) {
      if (field.required) {
        const value = requestDetails[field.id];
        if (value === undefined || value === null || value === '' || 
            (Array.isArray(value) && value.length === 0)) {
          missing.push(field.label);
        }
      }
    }
    
    // التحقق من المرفقات الإجبارية
    const attachmentsConfig = requestType.attachments_config || [];
    for (const attachConfig of attachmentsConfig) {
      if (attachConfig.required) {
        const hasAttachment = requestAttachments.some(att => 
          att.id === attachConfig.id || 
          att.type === attachConfig.name || 
          att.attachment_type === attachConfig.id ||
          att.name === attachConfig.name
        );
        if (!hasAttachment) {
          missing.push(attachConfig.name);
        }
      }
    }
    
    return missing;
  }, [isAutomatedGenerated, requestType, request?.amount, request?.automated_request?.template_type, requestDetails, requestAttachments]);

  // تسجيل مشاهدة/تكبير/تنزيل المرفق
  const recordAttachmentView = async (file, actionType) => {
    try {
      await base44.entities.AttachmentViewHistory.create({
        attachment_id: file.file_uri || file.url,
        attachment_name: file.name,
        parent_entity_type: 'request',
        parent_entity_id: requestId,
        viewer_email: currentUser?.email,
        viewer_name: getUserDisplayName(currentUser),
        action_type: actionType,
        view_timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error recording view:', error);
    }
  };

  // معالجة عرض المرفقات (من الطلبات أو التعليقات)
  const handleViewAttachment = async (file, actionType = 'magnified') => {
    if (!file.file_uri) {
      // مرفق قديم بدون file_uri - عرض مباشر
      if (actionType === 'downloaded') {
        const link = document.createElement('a');
        link.href = file.url;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        setPreviewFile(file);
      }
      return;
    }

    setRecordingView(true);
    try {
      const response = await base44.functions.invoke('getSecureAttachment', {
        file_uri: file.file_uri || file.url,
        attachment_name: file.name,
        parent_entity_type: 'request',
        parent_entity_id: requestId,
        allowed_permission_group_ids: file.allowed_permission_group_ids || [],
        is_restricted: file.is_restricted || false,
        action_type: actionType,
      });

      if (response.data?.signed_url) {
        if (actionType === 'downloaded') {
          const link = document.createElement('a');
          link.href = response.data.signed_url;
          link.download = file.name;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } else {
          setPreviewFile({ ...file, url: response.data.signed_url });
        }
      }
    } catch (error) {
      toast({ 
        title: "❌ خطأ في الوصول للمرفق", 
        description: error.response?.data?.error || error.message,
        variant: "destructive" 
      });
    } finally {
      setRecordingView(false);
    }
  };

  // معالجة زر التكبير (للطلبات)
  const handleMagnify = async (file) => {
    setRecordingView(true);
    await recordAttachmentView(file, 'magnified');
    setPreviewFile(file);
    setRecordingView(false);
  };

  // معالجة زر التنزيل (للطلبات)
  const handleDownload = async (file) => {
    setRecordingView(true);
    await recordAttachmentView(file, 'downloaded');
    const link = document.createElement('a');
    link.href = file.url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setRecordingView(false);
  };

  const handlePrint = () => {
    if (!canAccessRequest) {
      toast({ title: "❌ غير مصرح", description: "ليس لديك صلاحية لطباعة هذا الطلب", variant: "destructive" });
      return;
    }
    printRequest({ request, requestType, approvals, relevantSettings, users, customFields, requestDetails, comments });
  };

  // تحميل إيصالات التنفيذ المالي من الطلب
  React.useEffect(() => {
    if (request?.financial_execution_receipt) {
      // التحقق إذا كان الإيصال مخزن كمصفوفة أو كائن واحد
      if (Array.isArray(request.financial_execution_receipt)) {
        setFinancialReceipts(request.financial_execution_receipt);
      } else {
        setFinancialReceipts([request.financial_execution_receipt]);
      }
    } else {
      setFinancialReceipts([]);
    }
  }, [request]);

  const returnForEditMutation = useMutation({
    mutationFn: async (comment) => {
      if (!comment || !comment.trim()) {
        throw new Error("التعليق إلزامي عند إرجاع الطلب للتعديل");
      }

      const now = new Date().toISOString();
      
      const previousApprovers = approvals
        .filter(a => a.status === 'approved')
        .map(a => a.approver_email)
        .filter((email, index, self) => self.indexOf(email) === index);
      
      for (const approval of approvals) {
        await base44.entities.Approval.update(approval.id, {
          status: 'cancelled',
          comment: `تم إلغاء الموافقة بسبب إرجاع الطلب للتعديل من قبل ${getUserDisplayName(currentUser)}`,
          action_date: approval.status === 'pending' ? now : approval.action_date,
          end_date: now
        });
      }

      await base44.entities.Request.update(requestId, {
        status: 'returned_for_edit',
        current_level: 0
      });

      await base44.entities.Comment.create({
        request_id: requestId,
        comment_text: `تم إرجاع الطلب للتعديل بواسطة ${getUserDisplayName(currentUser)}: ${comment}`,
        visibility_type: 'public'
      });

      if (requestType) {
        notifyReturnForEdit(
          base44,
          requestType,
          {
            request_number: request.request_number,
            created_by: request.created_by,
            creator_name: request.creator_name,
            creator_phone: request.creator_phone
          },
          comment,
          currentUser,
          previousApprovers,
          users,
          request.current_level + 1
        ).catch(err => console.error('SMS error:', err));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['approvals', requestId] });
      queryClient.invalidateQueries({ queryKey: ['comments', requestId] });
      queryClient.invalidateQueries({ queryKey: ['pending-tasks-count'] });
      toast({ 
        title: "تم الإرجاع للتعديل ✓", 
        description: "تم إرجاع الطلب للتعديل وإشعار جميع الأطراف المعنية" 
      });
      setShowReturnDialog(false);
      setReturnComment("");
    },
    onError: (error) => {
      toast({ 
        title: "خطأ", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const withdrawRequestMutation = useMutation({
    mutationFn: async () => {
      const now = new Date().toISOString();
      
      const allApprovers = approvals
        .map(a => a.approver_email)
        .filter((email, index, self) => self.indexOf(email) === index);
      
      for (const approval of approvals) {
        await base44.entities.Approval.update(approval.id, {
          status: 'cancelled',
          comment: 'تم سحب الطلب بواسطة المنشئ',
          action_date: approval.status === 'pending' ? now : approval.action_date,
          end_date: now
        });
      }

      // تحديد الحالة الجديدة: إذا كان طلب آلي → automated_generated، وإلا → draft
      const newStatus = request.request_source === 'automated' ? 'automated_generated' : 'draft';

      await base44.entities.Request.update(requestId, {
        status: newStatus,
        current_level: 0
      });

      await base44.entities.Comment.create({
        request_id: requestId,
        comment_text: `تم سحب الطلب بواسطة ${getUserDisplayName(currentUser)}`,
        visibility_type: 'public'
      });

      if (requestType && allApprovers.length > 0) {
        notifyCancellation(
          base44,
          requestType,
          {
            request_number: request.request_number,
            creator_name: request.creator_name || getUserDisplayName(currentUser),
            created_by: request.created_by
          },
          allApprovers,
          users
        ).catch(err => console.error('SMS error:', err));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['approvals', requestId] });
      queryClient.invalidateQueries({ queryKey: ['comments', requestId] });
      const isAutomated = request.request_source === 'automated';
      toast({ 
        title: "تم السحب ✓", 
        description: isAutomated ? "تم سحب الطلب وإعادته لحالة طلب آلي يحتاج تأكيد" : "تم سحب الطلب وإعادته إلى المسودة"
      });
      setShowWithdrawDialog(false);
    },
    onError: (error) => {
      toast({ 
        title: "خطأ", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const deleteRequestMutation = useMutation({
    mutationFn: async () => {
      for (const comment of comments) {
        await base44.entities.Comment.delete(comment.id);
      }
      
      for (const approval of approvals) {
        await base44.entities.Approval.delete(approval.id);
      }
      
      await base44.entities.Request.delete(requestId);
    },
    onSuccess: () => {
      toast({ 
        title: "تم الحذف ✓", 
        description: "تم حذف الطلب بشكل نهائي" 
      });
      setShowDeleteDialog(false);
      setTimeout(() => navigate(createPageUrl("Requests")), 1000);
    },
    onError: (error) => {
      toast({ 
        title: "خطأ", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const rejectAutomatedMutation = useMutation({
    mutationFn: async () => {
      if (!rejectAutomatedReason.trim()) {
        throw new Error("يجب إدخال سبب الرفض");
      }

      // التحقق من أن المستخدم مسؤول تأكيد
      if (!isAssignedConfirmer) {
        throw new Error("غير مصرح - يجب أن تكون مسؤول تأكيد لرفض هذا الطلب");
      }

      const now = new Date().toISOString();

      // تحديث حالة الطلب إلى مرفوض
      await base44.entities.Request.update(requestId, {
        status: 'rejected'
      });

      // إنشاء سجل موافقة مرفوض في مستوى التأكيد (level: 0)
      await base44.entities.Approval.create({
        request_id: requestId,
        request_number: request.request_number,
        level: 0,
        approver_email: currentUser.email,
        status: 'rejected',
        comment: `رفض طلب آلي: ${rejectAutomatedReason}`,
        action_date: now,
        start_date: now,
        end_date: now
      });

      // إضافة تعليق توضيحي
      await base44.entities.Comment.create({
        request_id: requestId,
        request_number: request.request_number,
        comment_text: `تم رفض الطلب الآلي بواسطة ${getUserDisplayName(currentUser)} - السبب: ${rejectAutomatedReason}`,
        visibility_type: 'public'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['requests'] });
      queryClient.invalidateQueries({ queryKey: ['approvals', requestId] });
      queryClient.invalidateQueries({ queryKey: ['comments', requestId] });
      toast({ 
        title: "تم رفض الطلب الآلي ✓", 
        description: "تم رفض الطلب بنجاح" 
      });
      setShowRejectAutomatedDialog(false);
      setRejectAutomatedReason("");
    },
    onError: (error) => {
      toast({ 
        title: "خطأ", 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const approveMutation = useMutation({
    mutationFn: async () => {
      console.log('🚀 === START APPROVAL MUTATION ===');
      console.log('Request ID:', requestId);
      console.log('Current Level:', request.current_level);
      console.log('Relevant Settings:', relevantSettings.length);

      const now = new Date().toISOString();

      const currentLevelApprovals = approvals.filter(a => 
        a.request_id === requestId && 
        a.level === request.current_level + 1 && 
        a.approver_email === currentUser.email &&
        a.status === 'pending'
      );

      console.log('Current Level Approvals to Update:', currentLevelApprovals.length);

      for (const approval of currentLevelApprovals) {
        await base44.entities.Approval.update(approval.id, {
          status: 'approved',
          comment: comment || '',
          action_date: now,
          end_date: now
        });
      }

      // تحديث الموافقات الأخرى في نفس المستوى تلقائياً
      const otherPendingApprovals = approvals.filter(a => 
        a.request_id === requestId && 
        a.level === request.current_level + 1 && 
        a.approver_email !== currentUser.email &&
        a.status === 'pending'
      );

      console.log('Other Pending Approvals to Auto-Approve:', otherPendingApprovals.length);

      for (const approval of otherPendingApprovals) {
        await base44.entities.Approval.update(approval.id, {
          status: 'approved',
          comment: 'تم الاعتماد تلقائياً لبقية المستخدمين في نفس المستوى بسبب أن احد المستخدمين في هذا المستوى أعتمد الطلب',
          action_date: now,
          end_date: now
        });
      }

      const newCurrentLevel = request.current_level + 1;
      const nextApprovalLevel = newCurrentLevel + 1;

      console.log('New Current Level:', newCurrentLevel);
      console.log('Next Approval Level:', nextApprovalLevel);

      const approvalLevels = relevantSettings.filter(s => 
        !s.is_financial_execution_stage && !s.is_accounting_entry_stage
      );
      const maxApprovalLevel = approvalLevels.length > 0 ? Math.max(...approvalLevels.map(s => s.level)) : 0;
      const hasNextApprovalLevel = nextApprovalLevel <= maxApprovalLevel;

      console.log('📊 === STATUS DETERMINATION ===');
      console.log('Approval Levels:', approvalLevels.map(s => s.level));
      console.log('Max Approval Level:', maxApprovalLevel);
      console.log('Next Approval Level:', nextApprovalLevel);
      console.log('Has Next Approval Level:', hasNextApprovalLevel);
      console.log('Financial Execution Setting exists:', !!financialExecutionSetting);
      console.log('Accounting Entry Setting exists:', !!accountingEntrySetting);

      let newStatus = 'pending';

      if (!hasNextApprovalLevel) {
        console.log('✅ No next approval level - checking special stages...');
        const hasFinancialExecution = relevantSettings.some(s => s.is_financial_execution_stage);
        const hasAccountingEntry = relevantSettings.some(s => s.is_accounting_entry_stage);

        console.log('Has Financial Execution Stage:', hasFinancialExecution);
        console.log('Has Accounting Entry Stage:', hasAccountingEntry);

        if (hasFinancialExecution && hasAccountingEntry) {
          newStatus = 'financially_executed';
          console.log('✅ Setting status to: financially_executed (both stages exist)');
        } else if (hasFinancialExecution) {
          newStatus = 'financially_executed';
          console.log('✅ Setting status to: financially_executed');
        } else if (hasAccountingEntry) {
          newStatus = 'accounting_recorded';
          console.log('✅ Setting status to: accounting_recorded');
        } else {
          newStatus = 'completed';
          console.log('✅ Setting status to: completed');
        }
      } else {
        console.log('⚠️ Has next approval level - staying pending');
      }
      console.log('=== END STATUS DETERMINATION ===');

      const updateData = {
        current_level: newCurrentLevel,
        status: newStatus
      };

      await base44.entities.Request.update(requestId, updateData);

      console.log('💬 === SENDING APPROVAL NOTIFICATIONS ===');
      const approvedLevelSetting = relevantSettings.find(s => s.level === newCurrentLevel);
      console.log('Approved Level Setting:', approvedLevelSetting);

      if (hasNextApprovalLevel) {
        console.log('🔄 === CREATING NEXT LEVEL APPROVALS ===');
        const nextLevelSetting = relevantSettings.find(s => s.level === nextApprovalLevel);
        console.log('Next Level Setting:', nextLevelSetting);
        if (nextLevelSetting) {
          // ⚠️ مهم: التحقق من الموافقات الملغاة في الطلب بالكامل لمعرفة إذا كان معاد للتعديل
          const allApprovals = await base44.entities.Approval.filter({ request_id: requestId });
          const hasCancelledApprovals = allApprovals.some(a => a.status === 'cancelled');

          console.log('📲 === NOTIFICATION TO NEXT LEVEL ===');
          console.log('Request Type:', requestType?.type_name_ar);
          console.log('Next Level:', nextApprovalLevel);
          console.log('All Approvals:', allApprovals.length);
          console.log('Has Cancelled Approvals:', hasCancelledApprovals);
          console.log('notify_approver_on_resubmission:', nextLevelSetting.notify_approver_on_resubmission);
          console.log('nextLevelSetting.approver_user_ids:', nextLevelSetting.approver_user_ids);

          // إنشاء الموافقات الجديدة
          for (const approverId of nextLevelSetting.approver_user_ids || []) {
            const approver = users.find(u => u.id === approverId);
            if (approver) {
              await base44.entities.Approval.create({
                request_id: requestId,
                level: nextApprovalLevel,
                approver_email: approver.email,
                status: 'pending',
                start_date: now
              });
            }
          }

          // إرسال الإشعارات
          console.log('🔍 Checking notification conditions...');
          console.log('  requestType exists?', !!requestType);
          console.log('  hasCancelledApprovals?', hasCancelledApprovals);
          console.log('  notify_approver_on_resubmission value:', nextLevelSetting.notify_approver_on_resubmission);
          console.log('  notify_approver_on_resubmission !== false?', nextLevelSetting.notify_approver_on_resubmission !== false);
          console.log('  FULL CONDITION:', hasCancelledApprovals && nextLevelSetting.notify_approver_on_resubmission !== false);

          if (requestType) {
            if (hasCancelledApprovals && nextLevelSetting.notify_approver_on_resubmission !== false) {
              console.log('✅ Using resubmission template');
              const companies = await base44.entities.Company.list();
              const company = companies.find(c => c.id === requestType.company_id);

              console.log('  Company:', company?.company_name);
              console.log('  SMS Enabled?', company?.is_sms_enabled);
              console.log('  Provider ID:', requestType.sms_provider_id);

              if (company?.is_sms_enabled && requestType.sms_provider_id) {
                const providers = await base44.entities.SMSProvider.list();
                const provider = providers.find(p => p.id === requestType.sms_provider_id);

                console.log('  Provider:', provider?.connection_name);
                console.log('  Provider Active?', provider?.is_active);
                console.log('  Test Mode?', provider?.test_mode);

                if (provider?.is_active && !provider.test_mode) {
                  console.log('  📤 Sending SMS to approvers...');
                  for (const userId of nextLevelSetting.approver_user_ids || []) {
                    const user = users.find(u => u.id === userId);
                    console.log('    User:', user?.email, 'Phone:', user?.phone_number);
                    if (user?.phone_number) {
                      const approverTemplate = nextLevelSetting.sms_template_on_resubmission_to_approver || 'مرحباً {{approver_name}}، تم إعادة إرسال الطلب رقم {{request_number}} من {{creator_name}} (مبلغ: {{amount}} ريال) بعد التعديل، ويحتاج موافقتك.';
                      const message = replaceVars(approverTemplate, {
                        approver_name: getUserSMSName(user),
                        request_number: request.request_number,
                        amount: request.amount,
                        creator_name: request.creator_name || getUserSMSName(currentUser)
                      });
                      console.log('    Message:', message);
                      const success = await sendSMS(base44, provider, user.phone_number, message);
                      console.log('    Result:', success ? '✅ Sent' : '❌ Failed');
                    } else {
                      console.log('    ⚠️ No phone number');
                    }
                  }
                } else {
                  console.log('  ❌ Provider not active or in test mode');
                }
              } else {
                console.log('  ❌ SMS not enabled or no provider');
              }
            } else {
              console.log('✅ Using arrival template');
              await notify(base44, requestType, nextLevelSetting, {
                request_number: request.request_number,
                amount: request.amount,
                creator_name: request.creator_name,
                created_by: request.created_by
              }, 'on_arrival', currentUser, users);
            }
            console.log('=== END NOTIFICATION ===');
          } else {
            console.log('❌ No request type found');
          }
        } else {
          console.log('❌ No next level setting found');
        }
        
        // إرسال إشعار للمنشئ بعد الموافقة (للمستويات العادية فقط)
        if (requestType && approvedLevelSetting && approvedLevelSetting.notify_creator_on_approve !== false) {
          await notify(base44, requestType, approvedLevelSetting, {
            request_number: request.request_number,
            amount: request.amount,
            creator_name: request.creator_name,
            created_by: request.created_by
          }, 'on_approve', currentUser, users);
        }
      } else {
        console.log('🎯 === TRANSITIONING TO SPECIAL STAGES ===');
        console.log('New Status:', newStatus);
        console.log('financialExecutionSetting:', financialExecutionSetting);
        console.log('accountingEntrySetting:', accountingEntrySetting);
        console.log('Condition check: newStatus === financially_executed?', newStatus === 'financially_executed');
        console.log('Condition check: financialExecutionSetting exists?', !!financialExecutionSetting);

        if (newStatus === 'financially_executed' && financialExecutionSetting) {
          console.log('💰 === FINANCIAL EXECUTION STAGE ===');
          console.log('Creating approvals for level:', financialExecutionSetting.level);
          console.log('Approver IDs:', financialExecutionSetting.approver_user_ids);
          
          // تحديث حالة الموافقات الخاصة بالتنفيذ المالي من awaiting_arrival إلى pending
          const financialApprovals = approvals.filter(a => 
            a.request_id === requestId && 
            a.level === financialExecutionSetting.level &&
            a.status === 'awaiting_arrival'
          );

          if (financialApprovals.length > 0) {
            for (const approval of financialApprovals) {
              await base44.entities.Approval.update(approval.id, {
                status: 'pending',
                start_date: now
              });
            }
          } else {
            for (const approverId of financialExecutionSetting.approver_user_ids || []) {
              const approver = users.find(u => u.id === approverId);
              console.log('Creating approval for:', approver?.email);
              if (approver) {
                await base44.entities.Approval.create({
                  request_id: requestId,
                  request_number: request.request_number,
                  level: financialExecutionSetting.level,
                  approver_email: approver.email,
                  status: 'pending',
                  start_date: now
                });
              }
            }
          }
          
          console.log('✅ Approvals created');
          
          // إرسال إشعار للمنشئ بالاعتماد النهائي
          console.log('📲 Sending final approval notification to creator...');
          if (requestType && approvedLevelSetting && approvedLevelSetting.notify_creator_on_approve !== false) {
            await notify(base44, requestType, approvedLevelSetting, {
              request_number: request.request_number,
              amount: request.amount,
              creator_name: request.creator_name,
              created_by: request.created_by,
              level: newCurrentLevel
            }, 'on_approve', currentUser, users);
          }
          
          // إرسال إشعارات لمسؤولي التنفيذ المالي
          console.log('📲 === NOTIFYING FINANCIAL EXECUTION APPROVERS ===');
          console.log('Financial Setting Level:', financialExecutionSetting.level);
          console.log('Notify on arrival:', financialExecutionSetting.notify_approver_on_arrival);
          console.log('Template:', financialExecutionSetting.sms_template_to_approver);
          console.log('RequestType:', requestType?.type_name_ar);
          
          if (requestType) {
            console.log('🚀 Calling notify for financial execution...');
            await notify(base44, requestType, financialExecutionSetting, {
              request_number: request.request_number,
              amount: request.amount,
              creator_name: request.creator_name,
              created_by: request.created_by
            }, 'on_arrival', currentUser, users);
            console.log('✅ Notify call completed');
          } else {
            console.log('❌ No requestType - cannot notify');
          }
          console.log('=== END FINANCIAL EXECUTION STAGE ===')
        } else if (newStatus === 'accounting_recorded' && accountingEntrySetting) {
          console.log('📒 === ACCOUNTING ENTRY STAGE ===');
          console.log('Creating approvals for level:', accountingEntrySetting.level);
          
          // تحديث حالة الموافقات الخاصة بالتقييد المحاسبي من awaiting_arrival إلى pending
          const accountingApprovals = approvals.filter(a => 
            a.request_id === requestId && 
            a.level === accountingEntrySetting.level &&
            a.status === 'awaiting_arrival'
          );

          if (accountingApprovals.length > 0) {
            for (const approval of accountingApprovals) {
              await base44.entities.Approval.update(approval.id, {
                status: 'pending',
                start_date: now
              });
            }
          } else {
            for (const approverId of accountingEntrySetting.approver_user_ids || []) {
              const approver = users.find(u => u.id === approverId);
              console.log('Creating approval for:', approver?.email);
              if (approver) {
                await base44.entities.Approval.create({
                  request_id: requestId,
                  request_number: request.request_number,
                  level: accountingEntrySetting.level,
                  approver_email: approver.email,
                  status: 'pending',
                  start_date: now
                });
              }
            }
          }
          
          console.log('✅ Approvals created');
          
          // إرسال إشعار للمنشئ بالاعتماد النهائي
          console.log('📲 Sending final approval notification to creator...');
          if (requestType && approvedLevelSetting && approvedLevelSetting.notify_creator_on_approve !== false) {
            await notify(base44, requestType, approvedLevelSetting, {
              request_number: request.request_number,
              amount: request.amount,
              creator_name: request.creator_name,
              created_by: request.created_by,
              level: newCurrentLevel
            }, 'on_approve', currentUser, users);
          }
          
          // إرسال إشعارات لمسؤولي التقييد المحاسبي
          console.log('📲 === NOTIFYING ACCOUNTING ENTRY APPROVERS ===');
          console.log('Accounting Setting Level:', accountingEntrySetting.level);
          console.log('Notify on arrival:', accountingEntrySetting.notify_approver_on_arrival);
          console.log('Template:', accountingEntrySetting.sms_template_to_approver);
          
          if (requestType) {
            console.log('🚀 Calling notify for accounting entry...');
            await notify(base44, requestType, accountingEntrySetting, {
              request_number: request.request_number,
              amount: request.amount,
              creator_name: request.creator_name,
              created_by: request.created_by
            }, 'on_arrival', currentUser, users);
            console.log('✅ Notify call completed');
          } else {
            console.log('❌ No requestType - cannot notify');
          }
          console.log('=== END ACCOUNTING ENTRY STAGE ===');
        }
        
        console.log('=== END SPECIAL STAGES TRANSITION ===');
      }
    },
    onMutate: async () => {
      // Optimistic update - تحديث واجهة المستخدم فوراً
      await queryClient.cancelQueries({ queryKey: ['request', requestId] });
      await queryClient.cancelQueries({ queryKey: ['approvals', requestId] });
      
      const previousRequest = queryClient.getQueryData(['request', requestId]);
      const previousApprovals = queryClient.getQueryData(['approvals', requestId]);
      
      // Update UI optimistically
      queryClient.setQueryData(['request', requestId], old => ({
        ...old,
        current_level: (old?.current_level || 0) + 1
      }));
      
      return { previousRequest, previousApprovals };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['approvals', requestId] });
      queryClient.invalidateQueries({ queryKey: ['pending-tasks-count'] });
      toast({ title: "تم الاعتماد بنجاح ✓", description: "تم اعتماد الطلب بنجاح" });
      setComment("");
    },
    onError: (error, variables, context) => {
      console.error('❌ Approval error:', error);
      
      // Rollback on error
      if (context?.previousRequest) {
        queryClient.setQueryData(['request', requestId], context.previousRequest);
      }
      if (context?.previousApprovals) {
        queryClient.setQueryData(['approvals', requestId], context.previousApprovals);
      }
      
      toast({ 
        title: "خطأ في الاعتماد", 
        description: error.message || "حدث خطأ أثناء الاعتماد - تم التراجع",
        variant: "destructive" 
      });
    }
  });

  const rejectMutation = useMutation({
    mutationFn: async () => {
      const now = new Date().toISOString();
      
      const currentLevelApprovals = approvals.filter(a => 
        a.request_id === requestId && 
        a.level === request.current_level + 1 && 
        a.approver_email === currentUser.email &&
        a.status === 'pending'
      );
      
      for (const approval of currentLevelApprovals) {
        await base44.entities.Approval.update(approval.id, {
          status: 'rejected',
          comment: comment || '',
          action_date: now,
          end_date: now
        });
      }

      await base44.entities.Request.update(requestId, {
        status: 'rejected'
      });

      if (currentLevelSetting && requestType) {
        notify(base44, requestType, currentLevelSetting, {
          request_number: request.request_number,
          amount: request.amount,
          creator_name: request.creator_name,
          created_by: request.created_by,
          comment: comment || 'لا يوجد سبب'
        }, 'on_reject', currentUser, users).catch(err => console.error('SMS error:', err));
      }
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['request', requestId] });
      
      const previousRequest = queryClient.getQueryData(['request', requestId]);
      
      queryClient.setQueryData(['request', requestId], old => ({
        ...old,
        status: 'rejected'
      }));
      
      return { previousRequest };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['approvals', requestId] });
      queryClient.invalidateQueries({ queryKey: ['pending-tasks-count'] });
      toast({ title: "تم الرفض", description: "تم رفض الطلب", variant: "destructive" });
      setComment("");
    },
    onError: (error, variables, context) => {
      // Rollback on error
      if (context?.previousRequest) {
        queryClient.setQueryData(['request', requestId], context.previousRequest);
      }
      
      toast({ 
        title: "خطأ في الرفض", 
        description: error.message || "حدث خطأ أثناء رفض الطلب - تم التراجع",
        variant: "destructive" 
      });
    },
  });

  const executeFinanciallyMutation = useMutation({
    mutationFn: async () => {
      if (financialReceipts.length === 0) {
        throw new Error("يجب رفع إيصال التنفيذ المالي");
      }

      console.log('💰 === START FINANCIAL EXECUTION ===');
       const now = new Date().toISOString();

       // تحديث موافقات مستوى التنفيذ المالي للمستخدم الحالي
       const financialApprovals = approvals.filter(a => 
         a.request_id === requestId && 
         a.level === financialExecutionSetting.level &&
         a.approver_email === currentUser.email &&
         a.status === 'pending'
       );

       for (const approval of financialApprovals) {
         await base44.entities.Approval.update(approval.id, {
           status: 'approved',
           action_date: now,
           end_date: now
         });
       }

       // تحديث أي موافقات أخرى بنفس المستوى تلقائياً (إذا كان المستخدم الوحيد)
       const otherApprovals = approvals.filter(a => 
         a.request_id === requestId && 
         a.level === financialExecutionSetting.level &&
         a.approver_email !== currentUser.email &&
         a.status === 'pending'
       );

       for (const approval of otherApprovals) {
         await base44.entities.Approval.update(approval.id, {
           status: 'approved',
           comment: 'تم الاعتماد تلقائياً لبقية المستخدمين في نفس المستوى بسبب أن احد المستخدمين في هذا المستوى أعتمد الطلب',
           action_date: now,
           end_date: now
         });
       }
      
      // التحقق من الحاجة لرفع فاتورة
      const requiresInvoice = request.requires_invoice_upload;
      const hasAccountingEntry = relevantSettings.some(s => s.is_accounting_entry_stage);
      
      let newStatus = 'completed';
      if (requiresInvoice) {
        newStatus = 'invoice_uploaded';
      } else if (hasAccountingEntry) {
        newStatus = 'accounting_recorded';
      }
      
      await base44.entities.Request.update(requestId, {
        status: newStatus,
        financial_execution_receipt: financialReceipts
      });
      
      // إنشاء أو تحديث موافقات رفع الفاتورة
      if (requiresInvoice) {
        console.log('📄 Creating/updating invoice upload approvals');

        // حساب مستوى رفع الفاتورة = مستوى التنفيذ المالي + 0.5
        const financialLevel = relevantSettings.find(s => s.is_financial_execution_stage)?.level;
        const invoiceLevel = financialLevel ? financialLevel + 0.5 : null;

        if (invoiceLevel) {
          console.log('Calculated invoice level:', invoiceLevel);

          // إعادة تحميل الموافقات من قاعدة البيانات للحصول على أحدث البيانات
          const latestApprovals = await base44.entities.Approval.filter({ request_id: requestId });
          const invoiceApprovals = latestApprovals.filter(a => a.level === invoiceLevel);

          // البحث عن إعدادات مستوى رفع الفاتورة
          const invoiceUploadLevel = approvalSettings.find(s => 
            s.request_type_id === request.request_type_id &&
            s.level === invoiceLevel
          );

          if (invoiceApprovals.length > 0) {
            console.log('Found existing invoice approvals:', invoiceApprovals.length);
            for (const approval of invoiceApprovals) {
              if (approval.status !== 'pending') {
                console.log('Updating approval to pending:', approval.id);
                await base44.entities.Approval.update(approval.id, {
                  status: 'pending',
                  start_date: now
                });
              }
            }
          } else if (invoiceUploadLevel) {
            console.log('Creating new invoice upload approvals');
            for (const approverId of invoiceUploadLevel.approver_user_ids || []) {
              const approver = users.find(u => u.id === approverId);
              if (approver) {
                await base44.entities.Approval.create({
                  request_id: requestId,
                  request_number: request.request_number,
                  level: invoiceLevel,
                  approver_email: approver.email,
                  status: 'pending',
                  start_date: now
                });
              }
            }
          } else {
            console.log('❌ Invoice upload level settings not found for level:', invoiceLevel);
          }
        } else {
          console.log('❌ Financial execution level not found');
        }
      }
      
      // إرسال إشعار للمنشئ عند إتمام التنفيذ المالي
      console.log('📲 Checking financial execution creator notification...');
      if (requestType && financialExecutionSetting && financialExecutionSetting.notify_creator_on_approve !== false) {
        const creator = users.find(u => u.email === request.created_by);
        console.log('Creator:', creator?.email, 'Phone:', creator?.phone_number);
        
        if (creator?.phone_number) {
          const companies = await base44.entities.Company.list();
          const company = companies.find(c => c.id === requestType.company_id);
          
          if (company?.is_sms_enabled && requestType.sms_provider_id) {
            const providers = await base44.entities.SMSProvider.list();
            const provider = providers.find(p => p.id === requestType.sms_provider_id);
            
            if (provider?.is_active && !provider.test_mode) {
              const message = replaceVars(
                financialExecutionSetting.sms_template_on_approve || 'تم تنفيذ طلبك رقم {{request_number}} مالياً بواسطة {{approver_name}}.',
                {
                  request_number: request.request_number,
                  level: financialExecutionSetting.level,
                  approver_name: getUserSMSName(currentUser),
                  amount: request.amount,
                  creator_name: request.creator_name
                }
              );
              console.log('📤 Sending to creator:', creator.phone_number);
              console.log('Message:', message);
              const success = await sendSMS(base44, provider, creator.phone_number, message);
              console.log(success ? '✅ Sent' : '❌ Failed');
            }
          }
        }
      }
      
      // معالجة إنشاء موافقات التقييد المحاسبي (فقط إذا لم يكن هناك رفع فاتورة)
      if (!requiresInvoice && hasAccountingEntry && accountingEntrySetting) {
        console.log('📒 Creating accounting approvals (no invoice required)');
        
        const accountingApprovals = approvals.filter(a => 
          a.request_id === requestId && 
          a.level === accountingEntrySetting.level &&
          a.status === 'awaiting_arrival'
        );

        if (accountingApprovals.length > 0) {
          for (const approval of accountingApprovals) {
            await base44.entities.Approval.update(approval.id, {
              status: 'pending',
              start_date: now
            });
          }
        } else {
          for (const approverId of accountingEntrySetting.approver_user_ids || []) {
            const approver = users.find(u => u.id === approverId);
            if (approver) {
              await base44.entities.Approval.create({
                request_id: requestId,
                request_number: request.request_number,
                level: accountingEntrySetting.level,
                approver_email: approver.email,
                status: 'pending',
                start_date: now
              });
            }
          }
        }
        
        // إرسال إشعارات لمسؤولي التقييد المحاسبي
        console.log('📲 Sending notifications to accounting approvers');
        if (requestType) {
          await notify(base44, requestType, accountingEntrySetting, {
            request_number: request.request_number,
            amount: request.amount,
            creator_name: request.creator_name,
            created_by: request.created_by
          }, 'on_arrival', currentUser, users);
        }
      }
      
      console.log('=== END FINANCIAL EXECUTION ===');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['approvals', requestId] });
      queryClient.invalidateQueries({ queryKey: ['pending-tasks-count'] });
      const hasAccountingEntry = relevantSettings.some(s => s.is_accounting_entry_stage);
      toast({ 
        title: "تم التنفيذ المالي ✓", 
        description: hasAccountingEntry 
          ? "تم الانتقال إلى مرحلة التقييد المحاسبي" 
          : "تم إكمال الطلب بنجاح"
      });
    },
    onError: (error) => {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    },
  });

  const recordAccountingMutation = useMutation({
    mutationFn: async () => {
      if (!accountingDocumentType.trim()) {
        throw new Error("يجب اختيار نوع الوثيقة");
      }
      if (!accountingRefNumber.trim()) {
        throw new Error("يجب إدخال رقم السند المحاسبي");
      }
      
      console.log('📒 === START ACCOUNTING ENTRY ===');
      const now = new Date().toISOString();
      
      const accountingApprovals = approvals.filter(a => 
        a.request_id === requestId && 
        a.level === accountingEntrySetting.level &&
        a.approver_email === currentUser.email &&
        a.status === 'pending'
      );
      
      for (const approval of accountingApprovals) {
        await base44.entities.Approval.update(approval.id, {
          status: 'approved',
          action_date: now,
          end_date: now
        });
      }
      
      // التأكد من أن financial_execution_receipt دائماً array
      const existingReceipts = request.financial_execution_receipt || [];
      const receiptsArray = Array.isArray(existingReceipts) ? existingReceipts : [existingReceipts];
      
      await base44.entities.Request.update(requestId, {
        status: 'completed',
        accounting_document_type: accountingDocumentType,
        accounting_reference_number: accountingRefNumber.trim(),
        financial_execution_receipt: receiptsArray
      });
      
      // إرسال إشعار للمنشئ عند إتمام التقييد المحاسبي
      console.log('📲 Checking accounting entry creator notification...');
      if (requestType && accountingEntrySetting && accountingEntrySetting.notify_creator_on_approve !== false) {
        const creator = users.find(u => u.email === request.created_by);
        console.log('Creator:', creator?.email, 'Phone:', creator?.phone_number);
        
        if (creator?.phone_number) {
          const companies = await base44.entities.Company.list();
          const company = companies.find(c => c.id === requestType.company_id);
          
          if (company?.is_sms_enabled && requestType.sms_provider_id) {
            const providers = await base44.entities.SMSProvider.list();
            const provider = providers.find(p => p.id === requestType.sms_provider_id);
            
            if (provider?.is_active && !provider.test_mode) {
              const message = replaceVars(
                accountingEntrySetting.sms_template_on_approve || 'تم تقييد طلبك رقم {{request_number}} محاسبياً وإكتماله بنجاح.',
                {
                  request_number: request.request_number,
                  level: accountingEntrySetting.level,
                  approver_name: getUserSMSName(currentUser),
                  amount: request.amount,
                  creator_name: request.creator_name
                }
              );
              console.log('📤 Sending to creator:', creator.phone_number);
              console.log('Message:', message);
              const success = await sendSMS(base44, provider, creator.phone_number, message);
              console.log(success ? '✅ Sent' : '❌ Failed');
            }
          }
        }
      }
      
      console.log('=== END ACCOUNTING ENTRY ===');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['approvals', requestId] });
      queryClient.invalidateQueries({ queryKey: ['pending-tasks-count'] });
      toast({ title: "تم التقييد المحاسبي ✓", description: "تم إكتمال الطلب بنجاح" });
      setShowAccountingDialog(false);
      setAccountingRefNumber("");
      setAccountingDocumentType("");
    },
    onError: (error) => {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: (commentData) => base44.entities.Comment.create(commentData),
    onMutate: async (newComment) => {
      await queryClient.cancelQueries({ queryKey: ['comments', requestId] });
      
      const previousComments = queryClient.getQueryData(['comments', requestId]);
      
      // Optimistically add comment
      queryClient.setQueryData(['comments', requestId], old => [
        ...(old || []),
        {
          ...newComment,
          id: 'temp-' + Date.now(),
          created_date: new Date().toISOString(),
          created_by: currentUser?.email
        }
      ]);
      
      return { previousComments };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', requestId] });
      setNewCommentText("");
      setCommentAttachments([]);
      toast({ title: "تم إضافة التعليق ✓", description: "تم إضافة تعليقك بنجاح." });
    },
    onError: (error, variables, context) => {
      if (context?.previousComments) {
        queryClient.setQueryData(['comments', requestId], context.previousComments);
      }
      toast({ title: "خطأ", description: error.message || "فشل إضافة التعليق", variant: "destructive" });
    }
  });

  const setExceptionMutation = useMutation({
    mutationFn: async ({ approvalId, isException, reason }) => {
      const now = new Date().toISOString();
      await base44.entities.Approval.update(approvalId, {
        is_exception: isException,
        exception_reason: reason,
        exception_set_by: currentUser.email,
        exception_set_date: now
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals', requestId] });
      toast({ 
        title: "تم تحديث الاستثناء ✓", 
        description: "تم تحديث حالة الاستثناء بنجاح" 
      });
      setShowExceptionDialog(false);
      setSelectedApprovalForException(null);
      setExceptionReason("");
    },
    onError: (error) => {
      toast({ 
        title: "خطأ", 
        description: error.message || "فشل تحديث الاستثناء",
        variant: "destructive" 
      });
    }
  });

  const submitDraftMutation = useMutation({
    mutationFn: async () => {
      const now = new Date().toISOString();

      // لا نحذف الموافقات الملغاة - نحتفظ بها كتاريخ للطلب
      // هذا يساعد في معرفة أن الطلب تم إرجاعه للتعديل سابقاً

      // تحديث بيانات المنشئ إذا كان طلب آلي (ثابت أو متغير) - المنشئ يصبح المستخدم الذي أرسله
      const updateData = {
        status: 'pending',
        current_level: 0,
        submitted_date: now // تسجيل تاريخ الإرسال الفعلي للاعتماد
      };
      
      if (request.status === 'automated_generated' || (request.status === 'returned_for_edit' && request.request_source === 'automated')) {
        updateData.created_by = currentUser.email;
        updateData.creator_name = getUserDisplayName(currentUser);
        updateData.creator_phone = currentUser.phone_number;
      }

      await base44.entities.Request.update(requestId, updateData);

      const firstLevelSetting = relevantSettings[0];
      if (firstLevelSetting) {
        // إنشاء موافقات لجميع المستويات
        for (const setting of relevantSettings) {
          const isFirstLevel = setting.level === firstLevelSetting.level;

          for (const approverId of setting.approver_user_ids || []) {
            const approver = users.find(u => u.id === approverId);
            if (approver) {
              await base44.entities.Approval.create({
                request_id: requestId,
                request_number: request.request_number,
                level: setting.level,
                approver_email: approver.email,
                status: isFirstLevel ? 'pending' : 'awaiting_arrival',
                start_date: isFirstLevel ? now : null
              });
            }
          }
        }

        // إرسال الإشعارات للمنشئ والمعتمدين
        if (requestType) {
          const companies = await base44.entities.Company.list();
          const company = companies.find(c => c.id === requestType.company_id);

          if (company?.is_sms_enabled && requestType.sms_provider_id) {
            const providers = await base44.entities.SMSProvider.list();
            const provider = providers.find(p => p.id === requestType.sms_provider_id);

            if (provider?.is_active && !provider.test_mode) {
              // اعتبار الطلب كـ resubmission فقط إذا كان returned_for_edit
              const isResubmission = request.status === 'returned_for_edit';
              
              // إشعار المنشئ (من إعدادات RequestType)
              const smsSettings = requestType.sms_notification_settings?.on_request_created;
              if (smsSettings?.notify_creator && currentUser?.phone_number) {
                const creatorTemplate = isResubmission 
                  ? (smsSettings.template_creator_resubmit_ar || 'تم إعادة إرسال طلبك رقم {{request_number}} بنجاح بعد التعديل. المبلغ: {{amount}} ريال.')
                  : (smsSettings.template_creator_ar || 'تم استلام طلبك رقم {{request_number}} بنجاح وهو قيد المراجعة. المبلغ: {{amount}} ريال.');
                
                const message = replaceVars(creatorTemplate, {
                  request_number: request.request_number,
                  amount: request.amount,
                  creator_name: request.creator_name || getUserSMSName(currentUser)
                });
                await sendSMS(base44, provider, currentUser.phone_number, message);
              }

              // إشعار المعتمدين - استخدام notify_approver_on_resubmission للطلبات الآلية والمعادة للتعديل
              const shouldNotifyApprover = isResubmission 
                ? (firstLevelSetting.notify_approver_on_resubmission !== false)
                : (firstLevelSetting.notify_approver_on_arrival !== false);
              
              if (shouldNotifyApprover) {
                for (const userId of firstLevelSetting.approver_user_ids || []) {
                  const user = users.find(u => u.id === userId);
                  if (user?.phone_number) {
                    const approverTemplate = isResubmission
                      ? (firstLevelSetting.sms_template_on_resubmission_to_approver || 'مرحباً {{approver_name}}، تم إعادة إرسال الطلب رقم {{request_number}} من {{creator_name}} (مبلغ: {{amount}} ريال) بعد التعديل، ويحتاج موافقتك.')
                      : (firstLevelSetting.sms_template_to_approver || 'مرحباً {{approver_name}}، لديك طلب رقم {{request_number}} بمبلغ {{amount}} ريال من {{creator_name}} يحتاج موافقتك.');
                    
                    const message = replaceVars(approverTemplate, {
                      approver_name: getUserSMSName(user),
                      request_number: request.request_number,
                      amount: request.amount,
                      creator_name: request.creator_name || getUserSMSName(currentUser)
                    });
                    await sendSMS(base44, provider, user.phone_number, message);
                  }
                }
              }
            }
          }
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['requests'] });
      queryClient.invalidateQueries({ queryKey: ['approvals', requestId] });
      queryClient.invalidateQueries({ queryKey: ['pending-tasks-count'] });
      toast({ title: "تم الإرسال ✓", description: "تم إرسال الطلب للاعتماد" });
    },
  });

  const handleApprove = () => {
    approveMutation.mutate();
  };

  const handleReject = () => {
    rejectMutation.mutate();
  };

  const handleOpenReturnDialog = () => {
    setShowReturnDialog(true);
  };

  const handleReturnForEdit = () => {
    if (!returnComment.trim()) {
      toast({ 
        title: "خطأ", 
        description: "يجب إدخال سبب الإرجاع",
        variant: "destructive" 
      });
      return;
    }
    returnForEditMutation.mutate(returnComment);
  };

  const handleOpenWithdrawDialog = () => {
    setShowWithdrawDialog(true);
  };

  const handleWithdrawRequest = () => {
    withdrawRequestMutation.mutate();
  };

  const handleOpenDeleteDialog = () => {
    setShowDeleteDialog(true);
  };

  const handleDeleteRequest = () => {
    deleteRequestMutation.mutate();
  };

  const handleExecuteFinancially = () => {
    executeFinanciallyMutation.mutate();
  };

  const handleOpenAccountingDialog = () => {
    setShowAccountingDialog(true);
  };

  const handleRecordAccounting = () => {
    recordAccountingMutation.mutate();
  };

  const handleSubmitDraft = () => {
    if (confirm('هل أنت متأكد من إرسال هذا الطلب للاعتماد؟')) {
      submitDraftMutation.mutate();
    }
  };

  const handleEditDraft = () => {
    navigate(createPageUrl("EditRequest") + "?id=" + requestId);
  };

  const handleOpenExceptionDialog = (approval) => {
    setSelectedApprovalForException(approval);
    setExceptionReason(approval.exception_reason || "");
    setShowExceptionDialog(true);
  };

  const handleSetException = () => {
    if (!selectedApprovalForException) return;
    
    const isCurrentlyException = selectedApprovalForException.is_exception || false;
    
    // إذا كان سيتم تعيين الاستثناء ولم يكن هناك سبب
    if (!isCurrentlyException && !exceptionReason.trim()) {
      toast({
        title: "خطأ",
        description: "يجب إدخال سبب الاستثناء",
        variant: "destructive"
      });
      return;
    }
    
    setExceptionMutation.mutate({
      approvalId: selectedApprovalForException.id,
      isException: !isCurrentlyException,
      reason: !isCurrentlyException ? exceptionReason : null
    });
  };

  const handleCopyRequestNumber = () => {
    navigator.clipboard.writeText(request.request_number);
    setCopiedRequestNumber(true);
    setTimeout(() => setCopiedRequestNumber(false), 2000);
    toast({ title: "✓ تم النسخ", description: "تم نسخ رقم الطلب" });
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const audioFile = new File([audioBlob], `تسجيل-صوتي-${Date.now()}.webm`, { type: 'audio/webm' });

        setUploadingCommentFiles(true);
        try {
          const response = await base44.integrations.Core.UploadPrivateFile({ file: audioFile });
          const fileUri = response?.data?.file_uri || response?.file_uri;

          if (fileUri) {
            const newAttachment = {
              name: audioFile.name,
              file_uri: fileUri,
              type: audioFile.type,
              size: audioFile.size,
              is_restricted: false,
              allowed_permission_group_ids: [],
              uploaded_by: currentUser?.email,
              uploaded_date: new Date().toISOString()
            };

            setCommentAttachments(prev => [...prev, newAttachment]);
            toast({ title: "✓ تم رفع التسجيل الصوتي" });
          }
        } catch (error) {
          toast({ title: "❌ خطأ في رفع التسجيل", variant: "destructive" });
        } finally {
          setUploadingCommentFiles(false);
        }

        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);

      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (error) {
      toast({ 
        title: "❌ خطأ في التسجيل", 
        description: "تأكد من السماح بالوصول للميكروفون",
        variant: "destructive" 
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
    }
  };

  // الاستماع لحدث الطباعة من الهيدر
  React.useEffect(() => {
    const handlePrintEvent = () => {
      handlePrint();
    };
    
    window.addEventListener('printRequest', handlePrintEvent);
    return () => window.removeEventListener('printRequest', handlePrintEvent);
  }, [request, requestType, approvals, users, customFields, requestDetails, comments]);

  // التحقق من صلاحية الوصول للطلب - يجب وضعها قبل أي return
  const canAccessRequest = React.useMemo(() => {
    // إذا لم تكتمل البيانات - نسمح بالعرض مؤقتاً لتجنب التومض
    if (!currentUser || !request || isLoading || usersLoading) return true;
    
    // الأدمن يرى كل الطلبات
    if (currentUser.role === 'admin') return true;
    
    // منشئ الطلب يرى طلبه
    if (request.created_by === currentUser.email) return true;
    
    // المعتمد الحالي أو السابق يرى الطلب
    const userApprovals = approvals.filter(a => 
      a.request_id === request.id && 
      a.approver_email === currentUser.email
    );
    if (userApprovals.length > 0) return true;
    
    // التحقق من allowed_viewers
    if (request.allowed_viewers && request.allowed_viewers.includes(currentUser.email)) {
      return true;
    }
    
    // التحقق من صلاحية view_all_requests
    const currentUserData = users.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    
    const hasViewAllPermission = userGroupIds.some(groupId => {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      return group?.permissions?.view_all_requests === true;
    });
    
    if (hasViewAllPermission) return true;
    
    // التحقق إذا كان المستخدم معتمد محتمل
    for (const setting of approvalSettings) {
      const approverIds = setting.approver_user_ids || [];
      if (approverIds.includes(currentUser.id)) {
        if (request.current_level >= setting.level - 1) {
          return true;
        }
      }
    }
    
    return false;
  }, [currentUser, request, approvals, users, permissionGroups, approvalSettings, isLoading, usersLoading]);

  const renderFieldValue = (field, value) => {
    if (!value && value !== 0 && value !== false) return '-';
    
    switch (field.type) {
      case 'choice_single':
        return value;
      case 'choice_multi':
        return Array.isArray(value) ? value.join('، ') : value;
      case 'checkbox':
        return value ? 'نعم' : 'لا';
      case 'date':
        return formatDate(value);
      case 'date_range':
        if (typeof value === 'object' && value !== null && (value.from || value.to)) {
          const from = value.from ? formatDate(value.from) : '---';
          const to = value.to ? formatDate(value.to) : '---';
          return `من ${from} إلى ${to}`;
        }
        return '-';
      case 'number':
        return value.toLocaleString('ar-SA');
      case 'file':
        return (
          <a href={value} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
            عرض الملف
          </a>
        );
      default:
        return value;
    }
  };
  
  // عرض شاشة التحميل أثناء التحقق من صلاحية النظام
  if (checkingSystemAccess) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center" dir="rtl">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">جاري التحقق من الصلاحيات...</p>
        </div>
      </div>
    );
  }

  // عرض رسالة عدم الصلاحية للنظام
  if (!hasSystemAccess) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center" dir="rtl">
        <Card className="p-8 text-center max-w-md">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <XCircle className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">غير مصرح بالوصول</h2>
          <p className="text-gray-600">
            ليس لديك صلاحية للوصول إلى نظام الموافقات المالية. يرجى التواصل مع المسؤول.
          </p>
        </Card>
      </div>
    );
  }

  console.log('🔧 حالة التحميل:', { isLoading, usersLoading, hasRequest: !!request, requestId });

  if (isLoading || usersLoading) {
    console.log('⏳ جاري التحميل...');
    return (
      <div className="p-6 md:p-8" dir="rtl">
        <div className="max-w-7xl mx-auto space-y-6">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (!request) {
    console.log('⚠️ الطلب غير موجود - عرض رسالة');
    return (
      <div className="p-6 md:p-8 text-center" dir="rtl">
        <div className="max-w-md mx-auto bg-white rounded-xl shadow-lg p-8">
          <p className="text-gray-600 text-lg">الطلب غير موجود</p>
          <p className="text-sm text-gray-400 mt-2">رقم الطلب: {requestId}</p>
          <Button onClick={() => navigate(createPageUrl("Requests"))} className="mt-4 bg-blue-600 hover:bg-blue-700">
            العودة للطلبات
          </Button>
        </div>
      </div>
    );
  }

  console.log('✅ عرض الطلب:', request.request_number);

  if (!canAccessRequest && currentUser && request) {
    return (
      <div className="p-6 md:p-8 text-center" dir="rtl">
        <div className="max-w-md mx-auto bg-white rounded-xl shadow-lg p-8">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <XCircle className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">غير مصرح بالوصول</h2>
          <p className="text-gray-600 mb-4">ليس لديك صلاحية لعرض هذا الطلب</p>
          <Button onClick={() => navigate(createPageUrl("Requests"))} className="bg-blue-600 hover:bg-blue-700">
            العودة للطلبات
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-0 md:p-4 lg:p-6 min-h-screen bg-gray-100 dark:bg-gray-900 overflow-y-auto overflow-x-hidden" dir="rtl" style={{ fontSize: '14px' }}>
      <FilePreviewDialog previewFile={previewFile} onClose={() => setPreviewFile(null)} />

      <div className="w-full px-2 md:px-4 max-w-full">
        <div className="hidden lg:flex items-center gap-4 mb-6">
          <Button variant="ghost" onClick={() => navigate(createPageUrl("Requests"))} className="hover:bg-gray-100 dark:hover:bg-gray-800 select-none touch-manipulation min-h-[44px] min-w-[44px]">
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <div className="flex items-center gap-2 md:gap-3">
              <h1 className="text-xl md:text-2xl lg:text-3xl font-bold text-gray-900 dark:text-gray-100">
                طلب رقم: {request.request_number}
              </h1>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleCopyRequestNumber}
                className="hover:bg-gray-100 dark:hover:bg-gray-800 select-none touch-manipulation min-h-[44px] min-w-[44px]"
                title="نسخ رقم الطلب"
              >
                {copiedRequestNumber ? (
                  <Check className="w-5 h-5 text-green-600" />
                ) : (
                  <Copy className="w-5 h-5 text-gray-600" />
                )}
              </Button>
            </div>
            <div className="flex items-center gap-2 md:gap-3 mt-2">
              <Badge className={statusColors[request.status]}>
                {statusLabels[request.status]}
              </Badge>
            </div>
          </div>
          
          {canWithdrawOrDelete && (
            <div className="hidden md:flex gap-2">
              <Button
                onClick={handleOpenWithdrawDialog}
                variant="outline"
                className="border-amber-300 text-amber-600 hover:bg-amber-50 hover:text-amber-700 select-none touch-manipulation min-h-[44px]"
                style={{ fontSize: '14px' }}
              >
                <Undo2 className="w-5 h-5 ml-2" />
                سحب الطلب
              </Button>
              <Button
                onClick={handleOpenDeleteDialog}
                variant="outline"
                className="border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700 select-none touch-manipulation min-h-[44px]"
                style={{ fontSize: '14px' }}
              >
                <Trash2 className="w-5 h-5 ml-2" />
                حذف الطلب
              </Button>
            </div>
          )}
        </div>

        {canEditDraft && (
        <Card className="shadow-lg border-none mb-3 md:mb-6 border-2 border-amber-300 rounded-xl">
            <CardHeader className="border-b bg-gradient-to-r from-amber-50 to-white rounded-t-xl">
              <CardTitle className="text-amber-800">
                {isReturnedForEdit ? 'طلب مُعاد للتعديل' : isAutomatedGenerated ? 'طلب آلي - يحتاج تأكيد' : 'إجراءات المسودة'}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 md:p-6">
              <p className="text-sm md:text-base text-gray-700 dark:text-gray-300 mb-4">
                {isReturnedForEdit 
                  ? 'تم إرجاع هذا الطلب للتعديل. يمكنك تعديله وإرساله للاعتماد مرة أخرى.'
                  : isAutomatedGenerated
                  ? (request?.automated_request?.template_type === 'fixed' 
                      ? 'تم إنشاء هذا الطلب تلقائياً من قالب ثابت. يُرجى مراجعة البيانات ثم إرساله للاعتماد.'
                      : 'تم إنشاء هذا الطلب تلقائياً من قالب متغير. يُرجى مراجعة البيانات وإضافة المبلغ والمرفقات المطلوبة ثم إرساله للاعتماد.')
                  : 'هذا الطلب محفوظ كمسودة. يمكنك تعديله أو إرساله للاعتماد أو حذفه.'
                }
              </p>
              
              {isAutomatedGenerated && missingRequiredFields.length > 0 && (
                <Alert className="mb-4 border-red-300 bg-red-50">
                  <AlertCircle className="h-4 w-4 text-red-600" />
                  <AlertDescription className="text-red-800">
                    <strong>لا يمكن إرسال الطلب للاعتماد.</strong> يجب إكمال الحقول الإجبارية التالية:
                    <ul className="list-disc list-inside mt-2 mr-4">
                      {missingRequiredFields.map((field, idx) => (
                        <li key={idx}>{field}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
              
              <div className="flex gap-3 flex-wrap">
                {/* زر التعديل - يظهر للمسودات والمتغيرة والمُعادة فقط */}
                {(!isAutomatedGenerated || request?.automated_request?.template_type === 'variable' || isReturnedForEdit) && (
                  <Button
                    onClick={handleEditDraft}
                    className="bg-blue-600 hover:bg-blue-700 select-none touch-manipulation min-h-[44px]"
                    style={{ fontSize: '14px' }}
                  >
                    {isAutomatedGenerated ? 'تعديل الطلب الآلي' : 'تعديل المسودة'}
                  </Button>
                  )}
                  <Button
                  onClick={handleSubmitDraft}
                  disabled={submitDraftMutation.isPending || (isAutomatedGenerated && missingRequiredFields.length > 0)}
                  className="bg-green-600 hover:bg-green-700 select-none touch-manipulation min-h-[44px]"
                  style={{ fontSize: '14px' }}
                  >
                  <CheckCircle2 className="w-5 h-5 ml-2" />
                  {submitDraftMutation.isPending ? 'جاري الإرسال...' : 'إرسال للاعتماد'}
                  </Button>
                  {/* زر رفض الطلب الآلي */}
                  {isAutomatedGenerated && isAssignedConfirmer && (
                  <Button
                    onClick={() => setShowRejectAutomatedDialog(true)}
                    variant="destructive"
                    className="select-none touch-manipulation min-h-[44px]"
                    style={{ fontSize: '14px' }}
                  >
                    <XCircle className="w-5 h-5 ml-2" />
                    رفض الطلب الآلي
                  </Button>
                  )}
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid lg:grid-cols-3 gap-3 md:gap-6 max-w-full overflow-x-hidden">
          <div className="lg:col-span-2 space-y-3 md:space-y-6 min-w-0">
            <Tabs defaultValue="details" className="max-w-full overflow-x-hidden" dir="rtl" id="request-tabs">
              <TabsList className="bg-white dark:bg-gray-800 shadow-sm w-full md:w-auto grid grid-cols-2 p-1 gap-1 mb-6 h-12">
                <TabsTrigger value="details" className="flex-1 md:flex-none text-sm md:text-base">التفاصيل</TabsTrigger>
                <TabsTrigger value="comments" className="flex-1 md:flex-none text-sm md:text-base">التعليقات ({comments.length})</TabsTrigger>
              </TabsList>

              <TabsContent value="details" className="max-w-full overflow-x-hidden mt-0">
                <div className="space-y-4 max-w-full">
                  {/* 1. تفاصيل الطلب */}
                  <RequestDetailsAccordion
                    request={request}
                    requestType={requestType}
                    customFields={customFields}
                    requestDetails={requestDetails}
                    renderFieldValue={renderFieldValue}
                    requestAttachments={requestAttachments}
                    requiredAttachments={requiredAttachments}
                    canAccessRestrictedAttachment={canAccessRestrictedAttachment}
                    handleMagnify={handleMagnify}
                    handleDownload={handleDownload}
                    recordingView={recordingView}
                    canViewAttachmentHistory={canViewAttachmentHistory}
                    setHistoryAttachment={setHistoryAttachment}
                    permissionGroups={permissionGroups}
                    showAccountingInfo={false}
                    company={company}
                    banks={banks}
                    currentUser={currentUser}
                    allUsers={users}
                    requestId={requestId}
                    allowedViewerUsers={allowedViewerUsers}
                    onAttachmentsChange={async (newAttachments) => { try { await base44.entities.Request.update(requestId, { attachments: newAttachments }); queryClient.invalidateQueries({ queryKey: ['request', requestId] }); } catch (e) { console.error(e); } }}
                  />
                  
                  {/* 2. إيصال التنفيذ المالي - يظهر فقط إذا لم يكن المستخدم في مرحلة التنفيذ */}
                  {!canExecuteFinancially && (
                    <FinancialReceiptAccordion
                      request={request}
                      requestId={requestId}
                      permissionGroups={permissionGroups}
                      requestCompanyId={requestType?.company_id}
                      requestTypeId={request?.request_type_id}
                      canViewAttachmentHistory={canViewAttachmentHistory}
                      currentUser={currentUser}
                      requestCreatorEmail={request?.created_by}
                      canAccessRestrictedAttachment={canAccessRestrictedAttachment}
                    />
                  )}

                  {/* 3. الفاتورة النهائية - يظهر فقط إذا تم رفعها أو إذا كان الطلب في مرحلة رفع الفاتورة */}
                  {(canUploadInvoice || (request?.details?.final_invoice && request.details.final_invoice.length > 0)) && (
                    <InvoiceAccordion
                      request={request}
                      requestId={requestId}
                      permissionGroups={permissionGroups}
                      canViewAttachmentHistory={canViewAttachmentHistory}
                      readOnly={!canUploadInvoice}
                      canUploadInvoice={canUploadInvoice}
                      relevantSettings={relevantSettings}
                      accountingEntrySetting={accountingEntrySetting}
                      approvals={approvals}
                      users={users}
                      currentUser={currentUser}
                      requestCreatorEmail={request?.created_by}
                      canAccessRestrictedAttachment={canAccessRestrictedAttachment}
                    />
                  )}

                  {/* 4. معلومات التقييد المحاسبي */}
                  <AccountingInfoAccordion request={request} />

                  {/* 5. مرحلة التنفيذ المالي - للمنفذ المالي فقط */}
                  {canExecuteFinancially && (
                    <Card className="shadow-lg border-none border-2 border-blue-300 rounded-xl">
                      <CardHeader className="border-b bg-gradient-to-r from-blue-50 to-white rounded-t-xl">
                        <CardTitle className="text-blue-800">مرحلة التنفيذ المالي</CardTitle>
                      </CardHeader>
                      <CardContent className="p-6">
                        <p className="text-gray-700 mb-4">
                          الطلب معتمد ويحتاج إلى تنفيذ مالي. قم برفع إيصال التنفيذ المالي ثم تأكيد التنفيذ.
                        </p>

                        <div className="mb-4">
                          <Label className="mb-2 block">إيصال التنفيذ المالي (مطلوب)</Label>
                          <SecureAttachmentBox
                            key={`financial-exec-${requestId}`}
                            attachments={financialReceipts}
                            onChange={(newAttachments) => {
                              setFinancialReceipts(newAttachments);
                            }}
                            parentEntityType="financial_receipt"
                            parentEntityId={requestId}
                            permissionGroups={permissionGroups}
                            requestCompanyId={requestType?.company_id}
                            requestTypeId={request?.request_type_id}
                            readOnly={false}
                            showHistory={canViewAttachmentHistory}
                            currentUser={currentUser}
                            requestCreatorEmail={request?.created_by}
                          />
                        </div>

                        <Button
                          onClick={handleExecuteFinancially}
                          disabled={executeFinanciallyMutation.isPending || financialReceipts.length === 0}
                          className="bg-blue-600 hover:bg-blue-700 select-none touch-manipulation min-h-[44px]"
                          style={{ fontSize: '14px' }}
                        >
                          <CheckCircle2 className="w-5 h-5 ml-2" />
                          {executeFinanciallyMutation.isPending ? 'جاري التنفيذ...' : 'تأكيد التنفيذ المالي'}
                        </Button>
                      </CardContent>
                    </Card>
                  )}

                  {/* 6. مرحلة التقييد المحاسبي - للمقيد المحاسبي فقط */}
                  {canRecordAccounting && (
                    <Card className="shadow-lg border-none border-2 border-purple-300 rounded-xl">
                      <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-white rounded-t-xl">
                        <CardTitle className="text-purple-800">مرحلة التقييد المحاسبي</CardTitle>
                      </CardHeader>
                      <CardContent className="p-6">
                        <p className="text-gray-700 mb-4">
                          تم التنفيذ المالي ورفع الفاتورة. قم بإدخال رقم سند الصرف/القبض/قيد اليومية لتسجيل العملية محاسبياً.
                        </p>
                        <Button
                          onClick={handleOpenAccountingDialog}
                          className="bg-purple-600 hover:bg-purple-700 select-none touch-manipulation min-h-[44px]"
                          style={{ fontSize: '14px' }}
                        >
                          <CheckCircle2 className="w-5 h-5 ml-2" />
                          تم التقييد المحاسبي
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="comments" className="max-w-full overflow-x-hidden mt-0">
                <Card className="shadow-lg border-none max-w-full rounded-xl">
                  <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white rounded-t-xl">
                    <CardTitle className="flex items-center gap-2">
                      <MessageSquare className="w-5 h-5" />
                      التعليقات
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 md:p-6">
                    <div className="space-y-3 mb-6 max-h-[400px] md:max-h-[500px] overflow-y-auto px-1 md:px-2 max-w-full">
                      {comments.map((c, index) => {
                        const commenter = users.find(u => u.email === c.created_by);
                        const isCurrentUser = c.created_by === currentUser?.email;

                        // فلترة المرفقات حسب صلاحيات الوصول
                        const accessibleAttachments = (c.attachments || []).filter(file => {
                          console.log('🔒 Checking access for file:', file.name);
                          console.log('  is_restricted:', file.is_restricted);
                          console.log('  allowed_permission_group_ids:', file.allowed_permission_group_ids);

                          const currentUserData = users.find(u => u.id === currentUser?.id);
                          const userGroupIds = currentUserData?.permission_group_ids || [];
                          console.log('  User groups:', userGroupIds);

                          const hasAccess = canAccessRestrictedAttachment(file);
                          console.log('  Access granted:', hasAccess);

                          return hasAccess;
                        });
                        const commentAttachmentsCount = accessibleAttachments.length;

                        return (
                          <div key={c.id} id={`comment-${c.id}`} className={`flex items-end gap-1 md:gap-2 transition-all duration-500 max-w-full ${isCurrentUser ? 'justify-start' : 'justify-end'}`}>
                            {/* رقم التعليق والصورة - على اليسار للمستخدم الحالي */}
                            {isCurrentUser && (
                              <>
                                <div className="flex items-center justify-center w-7 h-7 bg-teal-100 text-teal-700 rounded-full font-bold text-xs shrink-0">
                                  {index + 1}
                                </div>
                                <div className="w-9 h-9 bg-gradient-to-br from-teal-500 to-blue-600 rounded-full flex items-center justify-center shrink-0 overflow-hidden">
                                  {commenter?.profile_image ? (
                                    <img 
                                      src={commenter.profile_image} 
                                      alt={getUserDisplayName(commenter)}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <span className="text-white font-bold text-sm">
                                      {(getUserDisplayName(commenter) || c.created_by).charAt(0)}
                                    </span>
                                  )}
                                </div>
                              </>
                            )}
                            
                            {/* محتوى التعليق */}
                            <div className={commentAttachmentsCount > 0 ? "max-w-[90%] md:max-w-[85%]" : "max-w-[80%] md:max-w-[70%]"}>
                              <div className={`p-3 rounded-2xl ${
                                isCurrentUser 
                                  ? 'bg-teal-500 text-white rounded-br-sm' 
                                  : 'bg-white border border-gray-200 rounded-bl-sm'
                              }`}>
                                <div className="flex items-center gap-2 mb-1">
                                  <span className={`font-semibold text-sm ${isCurrentUser ? 'text-white' : 'text-teal-700'}`}>
                                    {getUserDisplayName(commenter) || c.created_by}
                                  </span>
                                  <span className={`text-xs ${isCurrentUser ? 'text-teal-100' : 'text-gray-500'}`}>
                                    {formatDateTime(c.created_date)}
                                  </span>
                                </div>
                                <p className={`text-sm leading-relaxed whitespace-pre-wrap ${isCurrentUser ? 'text-white' : 'text-gray-700'}`}>
                                 {c.comment_text.split(/(@[^\s@]+(?:\s+[^\s@]+)*)/gu).map((part, idx) => {
                                   if (part.startsWith('@')) {
                                     return (
                                       <span key={idx} className={`font-semibold ${isCurrentUser ? 'text-teal-100 bg-teal-600/30' : 'text-blue-600 bg-blue-50'} px-1 rounded`}>
                                         {part}
                                       </span>
                                     );
                                   }
                                   return part;
                                 })}
                                </p>

                                {c.attachments && c.attachments.length > 0 && (
                                 <div className="mt-3 pt-3 border-t border-teal-400/30">
                                   <SecureAttachmentBox
                                     attachments={c.attachments}
                                     onChange={() => {}}
                                     parentEntityType="comment"
                                     parentEntityId={c.id}
                                     permissionGroups={permissionGroups}
                                     readOnly={true}
                                     showHistory={canViewAttachmentHistory}
                                     canAccessAttachment={canAccessRestrictedAttachment}
                                     currentUser={currentUser}
                                     requestCreatorEmail={request?.created_by}
                                   />
                                 </div>
                                )}
                              </div>
                            </div>
                            
                            {/* الصورة والرقم - على اليمين للآخرين */}
                            {!isCurrentUser && (
                              <>
                                <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center shrink-0 overflow-hidden">
                                  {commenter?.profile_image ? (
                                    <img 
                                      src={commenter.profile_image} 
                                      alt={getUserDisplayName(commenter)}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <span className="text-white font-bold text-sm">
                                      {(getUserDisplayName(commenter) || c.created_by).charAt(0)}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center justify-center w-7 h-7 bg-blue-100 text-blue-700 rounded-full font-bold text-xs shrink-0">
                                  {index + 1}
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                      {comments.length === 0 && (
                        <p className="text-center text-gray-500 py-8">لا توجد تعليقات بعد</p>
                      )}
                    </div>
                    {/* New section for adding comments */}
                    <div className="border-t pt-4 md:pt-6 mt-6">
                      <Label htmlFor="new-comment" className="mb-2 block text-sm md:text-base">إضافة تعليق جديد</Label>
                      <MentionInput
                        ref={mentionInputRef}
                        value={newCommentText}
                        onChange={setNewCommentText}
                        placeholder="اكتب تعليقك هنا... (استخدم @ للإشارة إلى مستخدم)"
                        users={users}
                        className="resize-none min-h-[80px]"
                      />

                      {(commentAttachments.length > 0 || uploadingCommentFiles) && (
                        <div className="mt-4">
                          {uploadingCommentFiles && (
                            <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg mb-2">
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                              <span className="text-sm text-blue-700">جاري رفع الملف...</span>
                            </div>
                          )}
                          {commentAttachments.length > 0 && (
                            <SecureAttachmentBox
                              attachments={commentAttachments}
                              onChange={setCommentAttachments}
                              parentEntityType="comment"
                              parentEntityId={requestId}
                              permissionGroups={relevantPermissionGroups}
                              readOnly={false}
                              showHistory={false}
                              currentUser={currentUser}
                              requestCreatorEmail={request?.created_by}
                            />
                          )}
                        </div>
                      )}

                      <div className="flex gap-2 mt-3 flex-wrap items-stretch">
                        <input
                          ref={commentFileInputRef}
                          type="file"
                          className="hidden"
                          multiple
                          accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx"
                          onChange={async (e) => {
                            const files = Array.from(e.target.files || []);
                            if (files.length === 0) return;

                            setUploadingCommentFiles(true);
                            for (const file of files) {
                              try {
                                console.log('📤 Uploading file:', file.name);
                                const response = await base44.integrations.Core.UploadPrivateFile({ file });
                                console.log('✅ Upload response:', response);

                                // التعامل مع الاستجابة - قد تكون {data: {file_uri}} أو {file_uri} مباشرة
                                const fileUri = response?.data?.file_uri || response?.file_uri;
                                console.log('📁 File URI:', fileUri);

                                if (fileUri) {
                                  const newAttachment = {
                                    name: file.name,
                                    file_uri: fileUri,
                                    type: file.type,
                                    size: file.size,
                                    is_restricted: false,
                                    allowed_permission_group_ids: [],
                                    uploaded_by: currentUser?.email,
                                    uploaded_date: new Date().toISOString()
                                  };

                                  console.log('📎 Adding attachment:', newAttachment);
                                  setCommentAttachments(prev => {
                                    const updated = [...prev, newAttachment];
                                    console.log('📋 Updated attachments array:', updated);
                                    return updated;
                                  });

                                  toast({
                                    title: "تم رفع الملف ✓",
                                    description: file.name
                                  });
                                } else {
                                  console.error('❌ No file_uri in response:', response);
                                  toast({
                                    title: "خطأ في رفع الملف",
                                    description: "لم يتم استلام رابط الملف",
                                    variant: "destructive"
                                  });
                                }
                              } catch (error) {
                                console.error('❌ Upload error:', error);
                                toast({
                                  title: "خطأ في رفع الملف",
                                  description: error.message,
                                  variant: "destructive"
                                });
                              }
                            }
                            setUploadingCommentFiles(false);
                            e.target.value = '';
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => commentFileInputRef.current?.click()}
                          disabled={uploadingCommentFiles || isRecording}
                          className="gap-2 select-none touch-manipulation min-h-[44px]"
                          style={{ fontSize: '14px' }}
                        >
                          <Paperclip className="w-4 h-4" />
                          {uploadingCommentFiles ? 'جاري الرفع...' : 'إرفاق ملف'}
                        </Button>
                        <Button
                          type="button"
                          variant={isRecording ? "destructive" : "outline"}
                          onClick={isRecording ? stopRecording : startRecording}
                          disabled={uploadingCommentFiles}
                          className="gap-2 select-none touch-manipulation min-h-[44px]"
                          style={{ fontSize: '14px' }}
                        >
                          {isRecording ? (
                            <>
                              <Square className="w-4 h-4" />
                              إيقاف ({Math.floor(recordingTime / 60)}:{(recordingTime % 60).toString().padStart(2, '0')})
                            </>
                          ) : (
                            <>
                              <Mic className="w-4 h-4" />
                              تسجيل صوتي
                            </>
                          )}
                        </Button>
                        <Button
                          onClick={async () => {
                            try {
                              const mentions = mentionInputRef.current?.getMentions?.() || [];

                              const comment = await addCommentMutation.mutateAsync({
                                request_id: requestId,
                                request_number: request.request_number,
                                comment_text: newCommentText,
                                visibility_type: 'public',
                                attachments: commentAttachments
                              });

                              for (const mentionedEmail of mentions) {
                                if (mentionedEmail !== currentUser?.email) {
                                  try {
                                    await base44.functions.invoke('createNotification', {
                                      recipient_email: mentionedEmail,
                                      title: `تمت الإشارة إليك في تعليق`,
                                      message: `أشار إليك ${currentUser?.display_name || currentUser?.email} في تعليق على الطلب ${request.request_number}`,
                                      related_entity_type: 'Comment',
                                      related_entity_id: comment?.id || 'unknown',
                                      link_url: createPageUrl('RequestDetails') + `?id=${requestId}&commentId=${comment?.id}`
                                    });
                                  } catch (error) {
                                    console.error('Error creating notification for', mentionedEmail, ':', error);
                                  }
                                }
                              }
                            } catch (error) {
                              console.error('Error in comment submission:', error);
                            }
                          }}
                          disabled={addCommentMutation.isPending || (!newCommentText.trim() && commentAttachments.length === 0) || !currentUser}
                          className="bg-blue-600 hover:bg-blue-700 select-none touch-manipulation min-h-[44px]"
                          style={{ fontSize: '14px' }}
                        >
                          <MessageSquare className="w-4 h-4 ml-2" />
                          {addCommentMutation.isPending ? 'جاري الإرسال...' : 'إرسال التعليق'}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>

            {/* Accordion مسار الاعتماد والمشاهدين - للجوال فقط */}
            <div className="lg:hidden max-w-full overflow-x-hidden">
              <Card className="shadow-lg border-none bg-white dark:bg-gray-800 rounded-xl">
                <CardHeader 
                  className={`bg-gradient-to-r from-indigo-600 to-purple-600 text-white cursor-pointer hover:opacity-90 transition-opacity p-4 ${!isApprovalViewersOpen ? 'rounded-xl' : 'rounded-t-xl border-b'}`}
                  onClick={() => setIsApprovalViewersOpen(!isApprovalViewersOpen)}
                >
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base text-white">مسار الاعتماد والمشاهدين</CardTitle>
                    <svg className={`w-5 h-5 text-white transition-transform duration-300 ${isApprovalViewersOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </CardHeader>
                {isApprovalViewersOpen && (
                  <CardContent className="p-0">
                  <Tabs defaultValue="approval-flow" className="max-w-full" dir="rtl">
                    <TabsList className="bg-gray-100 dark:bg-gray-700 w-full grid grid-cols-2 p-1 gap-1 h-12">
                      <TabsTrigger value="approval-flow" className="text-sm">
                        مسار الاعتماد
                      </TabsTrigger>
                      <TabsTrigger value="allowed-viewers" className="text-sm">
                        من يظهر لهم الطلب
                      </TabsTrigger>
                    </TabsList>
                    
                    <TabsContent value="approval-flow" className="max-w-full overflow-x-hidden mt-0 p-4">
                      <ApprovalFlowSidebar
                        request={request}
                        approvalSettings={relevantSettings}
                        approvals={approvals}
                        users={users}
                        canExceptionApprovalLevel={canExceptionApprovalLevel}
                        onOpenExceptionDialog={handleOpenExceptionDialog}
                        permissionGroups={permissionGroups}
                        requestType={requestType}
                        onOpenConfirmationExceptionDialog={handleOpenConfirmationExceptionDialog}
                        currentUser={currentUser}
                        mobileView={true}
                      />
                    </TabsContent>
                    
                    <TabsContent value="allowed-viewers" className="max-w-full overflow-x-hidden mt-0 p-4">
                      <div className="space-y-2">
                        {/* منشئ الطلب */}
                        <div className="flex items-center gap-3 p-3 bg-teal-50 rounded-lg border border-teal-200">
                          <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-blue-600 rounded-full flex items-center justify-center shrink-0">
                            <span className="text-white font-bold text-sm">
                              {(request.creator_name || request.created_by || 'م').charAt(0)}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm text-gray-900 truncate">
                              {request.creator_name || request.created_by}
                            </p>
                            <p className="text-xs text-teal-600">منشئ الطلب</p>
                          </div>
                        </div>

                        {/* المعتمدين */}
                        {relevantSettings.map(setting => {
                          const settingApprovals = approvals.filter(a => a.level === setting.level);
                          if (settingApprovals.length > 0) {
                            return settingApprovals.map(approval => {
                              const approver = users.find(u => u.email === approval.approver_email);
                              return (
                                <div key={approval.id} className="flex items-center gap-3 p-3 bg-white rounded-lg border">
                                  <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center shrink-0">
                                    <span className="text-white font-bold text-sm">
                                      {(getUserDisplayName(approver) || approval.approver_email).charAt(0)}
                                    </span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="font-semibold text-sm text-gray-900 truncate">
                                      {getUserDisplayName(approver) || approval.approver_email}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                      معتمد - المستوى {setting.level}
                                    </p>
                                  </div>
                                </div>
                              );
                            });
                          } else {
                            return (setting.approver_user_ids || []).map(userId => {
                              const approver = users.find(u => u.id === userId);
                              return (
                                <div key={userId} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                                  <div className="w-10 h-10 bg-gradient-to-br from-gray-400 to-gray-500 rounded-full flex items-center justify-center shrink-0">
                                    <span className="text-white font-bold text-sm">
                                      {(getUserDisplayName(approver) || 'م').charAt(0)}
                                    </span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="font-semibold text-sm text-gray-700 truncate">
                                      {getUserDisplayName(approver)}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                      معتمد محتمل - المستوى {setting.level}
                                    </p>
                                  </div>
                                </div>
                              );
                            });
                          }
                        })}

                        {/* المشاهدين الإضافيين */}
                        {(request.allowed_viewers || []).length > 0 && (
                          <div className="pt-3 border-t mt-3">
                            <p className="text-xs text-gray-500 font-semibold mb-2">مشاهدين إضافيين:</p>
                            {request.allowed_viewers.map(email => {
                              const viewer = users.find(u => u.email === email);
                              if (email === request.created_by) return null;
                              return (
                                <div key={email} className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg border border-blue-200 mb-2">
                                  <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-full flex items-center justify-center shrink-0">
                                    <span className="text-white font-bold text-sm">
                                      {(getUserDisplayName(viewer) || email).charAt(0)}
                                    </span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="font-semibold text-sm text-gray-900 truncate">
                                      {getUserDisplayName(viewer) || email}
                                    </p>
                                    <p className="text-xs text-blue-600">مشاهد</p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </TabsContent>
                  </Tabs>
                </CardContent>
                )}
              </Card>
            </div>

            {canApprove && (
              <Card className="shadow-lg border-none rounded-xl">
                <CardHeader className="border-b bg-gradient-to-r from-blue-50 to-white dark:from-blue-900/20 dark:to-gray-800 rounded-t-xl">
                  <CardTitle className="text-base md:text-lg">إجراء الاعتماد</CardTitle>
                </CardHeader>
                <CardContent className="p-4 md:p-6">
                  <div className="space-y-4">
                    <div>
                      <Label>ملاحظة الاعتماد (اختياري)</Label>
                      <Input
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="أضف ملاحظة خاصة بقرار الاعتماد..."
                        className="mt-2"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        هذه الملاحظة ستظهر في مسار الاعتماد فقط
                      </p>
                    </div>
                    <div className="flex gap-3 flex-wrap">
                      <Button
                        onClick={handleApprove}
                        disabled={approveMutation.isPending}
                        className="bg-green-600 hover:bg-green-700 select-none touch-manipulation min-h-[44px]"
                        style={{ fontSize: '14px' }}
                      >
                        <CheckCircle2 className="w-5 h-5 ml-2" />
                        {approveMutation.isPending ? 'جاري الاعتماد...' : 'اعتماد'}
                      </Button>
                      <Button
                        onClick={handleOpenReturnDialog}
                        disabled={returnForEditMutation.isPending}
                        className="bg-amber-600 hover:bg-amber-700 select-none touch-manipulation min-h-[44px]"
                        style={{ fontSize: '14px' }}
                      >
                        <RotateCcw className="w-5 h-5 ml-2" />
                        إرجاع للتعديل
                      </Button>
                      <Button
                        onClick={handleReject}
                        disabled={rejectMutation.isPending}
                        variant="destructive"
                        className="select-none touch-manipulation min-h-[44px]"
                        style={{ fontSize: '14px' }}
                      >
                        <XCircle className="w-5 h-5 ml-2" />
                        {rejectMutation.isPending ? 'جاري الرفض...' : 'رفض'}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          <div className="lg:col-span-1">
            <div className="hidden lg:block">
              <ApprovalFlowSidebar
                request={request}
                approvalSettings={relevantSettings}
                approvals={approvals}
                users={users}
                canExceptionApprovalLevel={canExceptionApprovalLevel}
                onOpenExceptionDialog={handleOpenExceptionDialog}
                permissionGroups={permissionGroups}
                requestType={requestType}
                onOpenConfirmationExceptionDialog={handleOpenConfirmationExceptionDialog}
                currentUser={currentUser}
              />
            </div>
          </div>
        </div>

        {/* Dialog: إرجاع للتعديل */}
        <Dialog open={showReturnDialog} onOpenChange={setShowReturnDialog}>
          <DialogContent dir="rtl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-amber-600" />
                إرجاع الطلب للتعديل
              </DialogTitle>
              <DialogDescription>
                سيتم إرجاع الطلب لحالة المسودة وإعلام منشئ الطلب وجميع المعتمدين السابقين.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="return_comment">
                  سبب الإرجاع <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="return_comment"
                  value={returnComment}
                  onChange={(e) => setReturnComment(e.target.value)}
                  placeholder="اشرح بوضوح التعديلات المطلوبة..."
                  className="mt-2 min-h-[100px]"
                />
                <p className="text-xs text-gray-600 mt-1">
                  سيتم إرسال هذا التعليق لمنشئ الطلب وجميع المعتمدين السابقين
                </p>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowReturnDialog(false);
                  setReturnComment("");
                }}
              >
                إلغاء
              </Button>
              <Button
                onClick={handleReturnForEdit}
                disabled={returnForEditMutation.isPending || !returnComment.trim()}
                className="bg-amber-600 hover:bg-amber-700"
              >
                {returnForEditMutation.isPending ? 'جاري الإرجاع...' : 'تأكيد الإرجاع'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog: سحب الطلب */}
        <Dialog open={showWithdrawDialog} onOpenChange={setShowWithdrawDialog}>
          <DialogContent dir="rtl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-amber-600">
                <Undo2 className="w-5 h-5" />
                سحب الطلب
              </DialogTitle>
              <DialogDescription>
                {request?.request_source === 'automated' 
                  ? 'سيتم إعادة الطلب إلى حالة "طلب آلي يحتاج تأكيد" وإعلام جميع المعتمدين المعنيين. يمكنك بعد ذلك تعديله وإرساله مرة أخرى.'
                  : 'سيتم إعادة الطلب إلى حالة "مسودة" وإعلام جميع المعتمدين المعنيين. يمكنك بعد ذلك تعديله وإرساله مرة أخرى.'}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowWithdrawDialog(false)}
              >
                إلغاء
              </Button>
              <Button
                onClick={handleWithdrawRequest}
                disabled={withdrawRequestMutation.isPending}
                className="bg-amber-600 hover:bg-amber-700"
              >
                {withdrawRequestMutation.isPending ? 'جاري السحب...' : 'تأكيد السحب'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog: حذف الطلب */}
        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent dir="rtl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-red-600">
                <Trash2 className="w-5 h-5" />
                حذف الطلب نهائياً
              </DialogTitle>
              <DialogDescription>
                هل أنت متأكد من حذف هذا الطلب؟ سيتم حذف الطلب بشكل نهائي مع جميع التعليقات والموافقات المرتبطة به. هذا الإجراء لا يمكن التراجع عنه.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowDeleteDialog(false)}
              >
                إلغاء
              </Button>
              <Button
                onClick={handleDeleteRequest}
                disabled={deleteRequestMutation.isPending}
                variant="destructive"
              >
                {deleteRequestMutation.isPending ? 'جاري الحذف...' : 'تأكيد الحذف النهائي'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog: رفض الطلب الآلي */}
        <Dialog open={showRejectAutomatedDialog} onOpenChange={setShowRejectAutomatedDialog}>
          <DialogContent dir="rtl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-red-600">
                <XCircle className="w-5 h-5" />
                رفض الطلب الآلي
              </DialogTitle>
              <DialogDescription>
                سيتم رفض هذا الطلب الآلي وتسجيل السبب في النظام. لن يتم إرساله للاعتماد.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="reject_automated_reason">
                  سبب الرفض <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="reject_automated_reason"
                  value={rejectAutomatedReason}
                  onChange={(e) => setRejectAutomatedReason(e.target.value)}
                  placeholder="مثال: لا حاجة للطلب، المبلغ غير صحيح، تم الدفع من مصدر آخر..."
                  className="mt-2 min-h-[100px]"
                />
                <p className="text-xs text-gray-600 mt-1">
                  سيتم حفظ السبب في سجل الطلب
                </p>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowRejectAutomatedDialog(false);
                  setRejectAutomatedReason("");
                }}
              >
                إلغاء
              </Button>
              <Button
                onClick={() => rejectAutomatedMutation.mutate()}
                disabled={rejectAutomatedMutation.isPending || !rejectAutomatedReason.trim()}
                variant="destructive"
              >
                {rejectAutomatedMutation.isPending ? 'جاري الرفض...' : 'تأكيد الرفض'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog: سجل مشاهدات المرفق */}
        <Dialog open={!!historyAttachment} onOpenChange={() => setHistoryAttachment(null)}>
          <DialogContent dir="rtl" className="max-w-lg [&>button]:left-4 [&>button]:right-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <History className="w-5 h-5 text-blue-600" />
                سجل مشاهدات المرفق
              </DialogTitle>
              <DialogDescription>
                {historyAttachment?.name}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              {loadingHistory ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
              ) : viewHistory.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Eye className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p>لا توجد مشاهدات مسجلة</p>
                </div>
              ) : (
                <div className="max-h-96 overflow-y-auto space-y-2">
                  {viewHistory.map((record) => {
                    const viewer = users.find(u => u.email === record.viewer_email);
                    const displayName = getUserDisplayName(viewer) || record.viewer_name || record.viewer_email;
                    
                    return (
                      <div
                        key={record.id}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                            <span className="text-blue-700 font-medium">
                              {displayName.charAt(0)}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium text-sm">{displayName}</p>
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
                    );
                  })}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Dialog: تعيين الاستثناء */}
        <Dialog open={showExceptionDialog} onOpenChange={setShowExceptionDialog}>
          <DialogContent dir="rtl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                استثناء مستوى اعتماد من حساب التأخير
              </DialogTitle>
              <DialogDescription>
                {selectedApprovalForException?.is_exception 
                  ? 'إزالة الاستثناء سيجعل هذا المستوى يُحتسب ضمن مؤشرات الأداء مرة أخرى'
                  : 'تعيين هذا المستوى كاستثناء سيستبعده من مؤشرات الأداء (مثل: انقطاع الإنترنت، مشكلة في البنك)'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {!selectedApprovalForException?.is_exception && (
                <div>
                  <Label htmlFor="exception_reason">
                    سبب الاستثناء <span className="text-red-500">*</span>
                  </Label>
                  <Textarea
                    id="exception_reason"
                    value={exceptionReason}
                    onChange={(e) => setExceptionReason(e.target.value)}
                    placeholder="مثال: انقطاع الإنترنت، عطل في نظام البنك، ظرف طارئ..."
                    className="mt-2 min-h-[100px]"
                  />
                  <p className="text-xs text-gray-600 mt-1">
                    سيتم حفظ السبب مع بيانات الاستثناء
                  </p>
                </div>
              )}
              {selectedApprovalForException?.is_exception && (
                <div className="bg-amber-50 border border-amber-300 rounded-lg p-4">
                  <p className="text-sm text-amber-800">
                    <span className="font-semibold">السبب الحالي:</span> {selectedApprovalForException.exception_reason}
                  </p>
                  <p className="text-xs text-amber-600 mt-2">
                    تم التعيين بواسطة: {selectedApprovalForException.exception_set_by}
                  </p>
                </div>
              )}
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowExceptionDialog(false);
                  setSelectedApprovalForException(null);
                  setExceptionReason("");
                }}
              >
                إلغاء
              </Button>
              <Button
                onClick={handleSetException}
                disabled={setExceptionMutation.isPending}
                className={selectedApprovalForException?.is_exception 
                  ? "bg-red-600 hover:bg-red-700" 
                  : "bg-orange-600 hover:bg-orange-700"}
              >
                {setExceptionMutation.isPending 
                  ? 'جاري الحفظ...' 
                  : selectedApprovalForException?.is_exception 
                    ? 'إزالة الاستثناء' 
                    : 'تعيين كاستثناء'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog: استثناء التأكيد للطلبات الآلية */}
        <Dialog open={showConfirmationExceptionDialog} onOpenChange={setShowConfirmationExceptionDialog}>
          <DialogContent dir="rtl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                استثناء مرحلة التأكيد من حساب التأخير
              </DialogTitle>
              <DialogDescription>
                {request?.confirmation_exception?.is_exception 
                  ? 'إزالة الاستثناء سيجعل مرحلة التأكيد تُحتسب ضمن مؤشرات الأداء مرة أخرى'
                  : 'تعيين مرحلة التأكيد كاستثناء سيستبعدها من مؤشرات الأداء (مثل: انقطاع الإنترنت، مشكلة في البنك)'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {!request?.confirmation_exception?.is_exception && (
                <div>
                  <Label htmlFor="confirmation_exception_reason">
                    سبب الاستثناء <span className="text-red-500">*</span>
                  </Label>
                  <Textarea
                    id="confirmation_exception_reason"
                    value={confirmationExceptionReason}
                    onChange={(e) => setConfirmationExceptionReason(e.target.value)}
                    placeholder="مثال: انقطاع الإنترنت، عطل في نظام البنك، ظرف طارئ..."
                    className="mt-2 min-h-[100px]"
                  />
                  <p className="text-xs text-gray-600 mt-1">
                    سيتم حفظ السبب مع بيانات الاستثناء
                  </p>
                </div>
              )}
              {request?.confirmation_exception?.is_exception && (
                <div className="bg-amber-50 border border-amber-300 rounded-lg p-4">
                  <p className="text-sm text-amber-800">
                    <span className="font-semibold">السبب الحالي:</span> {request.confirmation_exception.reason}
                  </p>
                  <p className="text-xs text-amber-600 mt-2">
                    تم التعيين بواسطة: {request.confirmation_exception.exception_set_by_name}
                  </p>
                </div>
              )}
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowConfirmationExceptionDialog(false);
                  setConfirmationExceptionReason("");
                }}
              >
                إلغاء
              </Button>
              <Button
                onClick={handleSaveConfirmationException}
                className={request?.confirmation_exception?.is_exception 
                  ? "bg-red-600 hover:bg-red-700" 
                  : "bg-orange-600 hover:bg-orange-700"}
              >
                {request?.confirmation_exception?.is_exception 
                  ? 'إزالة الاستثناء' 
                  : 'تعيين كاستثناء'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog: التقييد المحاسبي */}
        <Dialog open={showAccountingDialog} onOpenChange={setShowAccountingDialog}>
          <DialogContent dir="rtl">
            <DialogHeader>
              <DialogTitle>إدخال بيانات التقييد المحاسبي</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="document_type">نوع الوثيقة *</Label>
                <Select value={accountingDocumentType} onValueChange={setAccountingDocumentType}>
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="اختر نوع الوثيقة..." />
                  </SelectTrigger>
                  <SelectContent>
                    {documentTypes.map((type) => (
                      <SelectItem key={type.id} value={type.type_name}>
                        {type.type_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {documentTypes.length === 0 && (
                  <p className="text-xs text-amber-600 mt-1">
                    لا توجد أنواع وثائق محاسبية. يرجى إضافتها من الإعدادات أولاً.
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="accounting_ref">رقم الوثيقة *</Label>
                <Input
                  id="accounting_ref"
                  value={accountingRefNumber}
                  onChange={(e) => setAccountingRefNumber(e.target.value)}
                  placeholder="مثال: JV-2025-001"
                  className="mt-2 font-mono"
                />
                <p className="text-xs text-gray-600 mt-1">
                  أدخل الرقم المرجعي من النظام المحاسبي لسهولة المتابعة والمراجعة
                </p>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowAccountingDialog(false);
                  setAccountingRefNumber("");
                  setAccountingDocumentType("");
                }}
              >
                إلغاء
              </Button>
              <Button
                onClick={handleRecordAccounting}
                disabled={recordAccountingMutation.isPending || !accountingRefNumber.trim() || !accountingDocumentType.trim()}
                className="bg-purple-600 hover:bg-purple-700"
              >
                {recordAccountingMutation.isPending ? 'جاري الحفظ...' : 'تأكيد التقييد'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

// دالة مساعدة لحساب وقت التأكيد ضمن أوقات العمل
function calculateConfirmationWorkingTime(startDate, endDate, workPeriods) {
  if (!workPeriods || workPeriods.length === 0) {
    // لا توجد فترات عمل - احتساب الوقت الكلي
    const diffMs = endDate - startDate;
    return diffMs / (1000 * 60);
  }

  let totalMinutes = 0;
  let currentDate = new Date(startDate);

  while (currentDate < endDate) {
    const dayOfWeek = currentDate.getDay();
    
    for (const period of workPeriods) {
      const workingDays = period.working_days || period.days || [];
      
      const isDayIncluded = workingDays.some(day => {
        if (typeof day === 'number') return day === dayOfWeek;
        if (typeof day === 'string') {
          const dayNames = {
            0: 'sunday', 1: 'monday', 2: 'tuesday', 3: 'wednesday',
            4: 'thursday', 5: 'friday', 6: 'saturday'
          };
          return day.toLowerCase() === dayNames[dayOfWeek] || day === dayOfWeek.toString();
        }
        return false;
      });
      
      if (!isDayIncluded) continue;

      const [startHour, startMinute] = period.start_time.split(':').map(Number);
      const [endHour, endMinute] = period.end_time.split(':').map(Number);

      const periodStart = new Date(currentDate);
      periodStart.setHours(startHour, startMinute, 0, 0);

      const periodEnd = new Date(currentDate);
      periodEnd.setHours(endHour, endMinute, 0, 0);

      const overlapStart = currentDate < periodStart ? periodStart : currentDate;
      const overlapEnd = endDate > periodEnd ? periodEnd : endDate;

      if (overlapStart < overlapEnd) {
        totalMinutes += (overlapEnd - overlapStart) / (1000 * 60);
      }
    }

    currentDate.setDate(currentDate.getDate() + 1);
    currentDate.setHours(0, 0, 0, 0);
  }

  return totalMinutes;
}