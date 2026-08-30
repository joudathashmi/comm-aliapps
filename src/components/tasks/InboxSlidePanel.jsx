import React, { useState, useEffect, useRef } from "react";
import { Sheet, SheetContent, SheetClose } from "@/components/ui/sheet";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Mail,
  MessageSquare,
  Smartphone,
  Star,
  Flag,
  Trash2,
  CheckCircle2,
  Send,
  Archive,
  Plus,
  Paperclip,
  X,
  ClipboardList,
  MailOpen,
  Copy,
  MessageCircle,
  ChevronUp,
  Loader2,
} from "lucide-react";
import { formatDateTime, InboxDateDisplay } from "@/components/utils/dateHelpers";
import SecureAttachmentBox from "@/components/attachments/SecureAttachmentBox";
import { addInboxHistory } from "@/components/utils/inboxHistory";
import { useOutlookAccounts } from "@/hooks/useOutlookAccounts";
import InboxHistoryTab from "@/components/tasks/InboxHistoryTab";
import ComposeEmailDialog from "@/components/tasks/ComposeEmailDialog";
import EmailHtmlFrame from "@/components/tasks/EmailHtmlFrame";
import TeamsConversationView from "@/components/tasks/TeamsConversationView";
import TeamsUserTasks from "@/components/tasks/TeamsUserTasks";
import LinkToTaskDialog from "@/components/tasks/LinkToTaskDialog";

// مكون وسيط لتثبيت partnerEmail وتجنب إعادة التشغيل المتكررة
const TeamsUserTasksWrapper = React.memo(function TeamsUserTasksWrapper({ item, partnerInfo, currentUser }) {
  // نحاول الحصول على البريد الإلكتروني الحقيقي للطرف الآخر
  const partnerEmail = partnerInfo?.email || null;
  // معرف Azure AD للطرف الآخر لمطابقته بمستخدمي النظام
  const partnerExternalId = partnerInfo?.externalId || item?.sender_external_id || null;
  const partnerName = partnerInfo?.name || item?.sender_name || null;
  return (
    <TeamsUserTasks
      partnerEmail={partnerEmail}
      partnerExternalId={partnerExternalId}
      partnerName={partnerName}
      currentUser={currentUser}
    />
  );
});
import { History, Reply, ReplyAll, Forward, CheckSquare, Link2 } from "lucide-react";

const isHTML = (str) => /<[a-z][\s\S]*>/i.test(str);

const sourceConfig = {
  email: { label: "بريد إلكتروني", icon: Mail, color: "#2563eb", bg: "bg-blue-50", text: "text-blue-700" },
  teams: { label: "Teams", icon: MessageSquare, color: "#7c3aed", bg: "bg-violet-50", text: "text-violet-700" },
  slack: { label: "Slack", icon: MessageSquare, color: "#16a34a", bg: "bg-green-50", text: "text-green-700" },
  manual: { label: "يدوي", icon: Smartphone, color: "#d97706", bg: "bg-amber-50", text: "text-amber-700" },
};

export default function InboxSlidePanel({
  inboxId,
  inboxItemData,
  open,
  onOpenChange,
  currentUser,
  onConvertToTask,
}) {
  const { toast } = useToast();
  const { accounts } = useOutlookAccounts();

  // إيجاد مُعرّف الحساب المالك للرسالة لتمريره لإجراءات Outlook
  const accountIdForItem = (item) => {
    const email = (item?.external_account_email || "").toLowerCase();
    if (!email) return undefined;
    return accounts.find((a) => (a.account_email || "").toLowerCase() === email)?.id;
  };
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const [activeTab, setActiveTab] = useState("message");
  const [senderPhoto, setSenderPhoto] = useState(null);
  const photoFetchingRef = useRef(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeData, setComposeData] = useState(null);
  const [composeTitle, setComposeTitle] = useState("رسالة جديدة");
  const [teamsReply, setTeamsReply] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [partnerInfo, setPartnerInfo] = useState(null);
  const [teamsMsgCount, setTeamsMsgCount] = useState(0);
  const [teamsTotal, setTeamsTotal] = useState(null);
  const [teamsLoadingMore, setTeamsLoadingMore] = useState(false);
  const [conversationAttachments, setConversationAttachments] = useState([]);
  const [linkTaskOpen, setLinkTaskOpen] = useState(false);

  // جلب إجمالي رسائل المحادثة من Teams للعرض "X من أصل Y"
  useEffect(() => {
    if (!open || !item || item.source !== "teams" || !item.folder_id) {
      setTeamsTotal(null);
      return;
    }
    base44.functions.invoke("getTeamsChatMessages", { chat_id: item.folder_id, count_only: true })
      .then((res) => { setTeamsTotal(res?.data?.total ?? null); })
      .catch(() => setTeamsTotal(null));
  }, [open, item?.id, item?.source, item?.folder_id]);

  // تجميع مرفقات كل رسائل المحادثة (Teams) لعرضها في تبويبة المرفقات
  useEffect(() => {
    if (!open || !item || item.source !== "teams" || !item.folder_id) {
      setConversationAttachments([]);
      return;
    }
    // محادثات Teams المباشرة: المرفقات تُجمَّع من الرسائل المحمّلة في TeamsConversationView
    if (item._isTeamsChat) {
      setConversationAttachments([]);
      return;
    }
    // محادثات Teams المباشرة: المرفقات تُجمَّع من الرسائل المحمّلة في TeamsConversationView
    if (item._isTeamsChat) {
      return;
    }
    base44.entities.Inbox.filter({ source: "teams", folder_id: item.folder_id })
      .then((all) => {
        const atts = [];
        const seen = new Set();
        for (const m of all || []) {
        for (const a of m.attachments || []) {
        if (a && a.url && !seen.has(a.url)) {
          seen.add(a.url);
          atts.push({ ...a, uploaded_date: a.uploaded_date || m.received_date });
        }
        }
        }
        setConversationAttachments(atts);
      })
      .catch(() => setConversationAttachments([]));
  }, [open, item?.id, item?.source, item?.folder_id]);

  useEffect(() => {
    // محادثات Teams المباشرة (من listTeamsChats) — لا توجد في قاعدة البيانات
    if (inboxItemData?._isTeamsChat && open) {
      setItem(inboxItemData);
      setLoading(false);
      setActiveTab("message");
      setSenderPhoto(null);
      const partnerId = inboxItemData.sender_external_id;
      if (partnerId) {
        base44.functions.invoke("getTeamsUserPhotos", { userIds: [partnerId] }).then((res) => {
          setSenderPhoto(res?.data?.photos?.[partnerId] || null);
        }).catch(() => setSenderPhoto(null));
      }
      setPartnerInfo({
        email: inboxItemData.sender_email || "",
        name: inboxItemData.sender_name || "",
        externalId: partnerId || "",
      });
      return;
    }
    if (!inboxId || !open) {
      setItem(null);
      setReadOnly(false);
      setActiveTab("message");
      setSenderPhoto(null);
      setPartnerInfo(null);
      return;
    }
    setLoading(true);
    setActiveTab("message");
    setReadOnly(false);
    base44.functions.invoke("getLinkedInboxItem", { inbox_id: inboxId })
      .then((res) => {
        const payload = res?.data;
        const data = payload?.item;
        if (!data) { setItem(null); return; }
        setItem(data);
        setReadOnly(!payload?.is_owner);
        if (data.source === "email" && data.sender_email) {
          const email = data.sender_email.toLowerCase();
          if (photoFetchingRef.current !== email) {
            photoFetchingRef.current = email;
            setSenderPhoto(null);
            base44.functions.invoke("getOutlookSenderPhoto", { email }).then((r) => {
              setSenderPhoto(r?.data?.photo ? `data:image/jpeg;base64,${r.data.photo}` : null);
            }).catch(() => setSenderPhoto(null));
          }
        } else if (data.source === "teams") {
          setSenderPhoto(null);
          // تحديد معرف الطرف الآخر في المحادثة
          const isOutgoing = data.sender_email && data.external_account_email &&
            data.sender_email.toLowerCase() === data.external_account_email.toLowerCase();
          const fetchPartnerPhoto = (partnerId) => {
            if (!partnerId) { setSenderPhoto(null); return; }
            base44.functions.invoke("getTeamsUserPhotos", { userIds: [partnerId] }).then((r) => {
              setSenderPhoto(r?.data?.photos?.[partnerId] || null);
            }).catch(() => setSenderPhoto(null));
          };
          if (isOutgoing) {
            // الرسالة صادرة — ابحث عن رسالة واردة من الطرف الآخر
            base44.entities.Inbox.filter({ source: "teams", folder_id: data.folder_id }).then((allMsgs) => {
              const partnerMsg = allMsgs.find((m) =>
                m.sender_external_id && m.sender_external_id !== data.sender_external_id
              );
              setPartnerInfo(partnerMsg ? {
                email: partnerMsg.sender_email,
                name: partnerMsg.sender_name,
                externalId: partnerMsg.sender_external_id,
              } : null);
              fetchPartnerPhoto(partnerMsg?.sender_external_id || data.sender_external_id);
            }).catch(() => fetchPartnerPhoto(data.sender_external_id));
          } else {
            setPartnerInfo({
              email: data.sender_email,
              name: data.sender_name,
              externalId: data.sender_external_id,
            });
            fetchPartnerPhoto(data.sender_external_id);
          }
        } else {
          setSenderPhoto(null);
        }
      })
      .catch(() => setItem(null))
      .finally(() => setLoading(false));
  }, [inboxId, open, inboxItemData]);

  const handleStar = async () => {
    if (!item) return;
    if (item._isTeamsChat) {
      toast({ title: "لا يمكن تمييز محادثة Teams مباشرة" });
      return;
    }
    const newStarred = !item.is_starred;
    if (item.external_message_id) {
      try {
        await base44.functions.invoke("outlookMailAction", {
          action: newStarred ? "flag" : "unflag",
          message_id: item.external_message_id,
          account_id: accountIdForItem(item),
          account_email: item.external_account_email,
        });
      } catch (error) {
        const data = error?.response?.data || error;
        const description = data?.not_connected
          ? "انتهت صلاحية اتصال Outlook. اذهب إلى الإعدادات ← ربط Outlook."
          : "تعذّر تحديث العلم في Outlook";
        toast({ title: "خطأ", description, variant: "destructive" });
        return;
      }
    }
    try {
      await base44.entities.Inbox.update(item.id, { is_starred: newStarred });
      setItem({ ...item, is_starred: newStarred });
      addInboxHistory(item.id, { action: newStarred ? "starred" : "unstarred", label: newStarred ? "إضافة علامة" : "إزالة العلامة" }, currentUser);
      window.dispatchEvent(new CustomEvent("refreshInbox"));
    } catch {}
  };

  const handleArchive = async () => {
    if (!item) return;
    if (item._isTeamsChat) {
      toast({ title: "لا يمكن أرشفة محادثة Teams مباشرة" });
      return;
    }
    try {
      if (item.external_message_id) {
        await base44.functions.invoke("outlookMailAction", { action: "archive", message_id: item.external_message_id, account_id: accountIdForItem(item), account_email: item.external_account_email });
        await base44.entities.Inbox.update(item.id, { status: "archived", folder_id: "archive", folder_name: "الأرشيف" });
      } else {
        await base44.entities.Inbox.update(item.id, { status: "archived" });
      }
      addInboxHistory(item.id, { action: "archived", label: "أرشفة" }, currentUser);
      toast({ title: "✓ تمت الأرشفة" });
      window.dispatchEvent(new CustomEvent("refreshInbox"));
      onOpenChange(false);
    } catch (error) {
      const data = error?.response?.data || error;
      toast({ title: "خطأ في الأرشفة", description: data?.error || "", variant: "destructive" });
    }
  };

  const handleDelete = async () => {
    if (!item) return;
    if (item._isTeamsChat) {
      toast({ title: "لا يمكن حذف محادثة Teams مباشرة" });
      return;
    }
    if (!confirm(`حذف "${item.subject}"؟`)) return;
    try {
      if (item.external_message_id) {
        await base44.functions.invoke("outlookMailAction", { action: "delete", message_id: item.external_message_id, account_id: accountIdForItem(item), account_email: item.external_account_email });
        await base44.entities.Inbox.update(item.id, { status: "deleted", folder_id: "deleteditems", folder_name: "المحذوفات" });
        addInboxHistory(item.id, { action: "deleted", label: "نقل للمحذوفات" }, currentUser);
      } else {
        await base44.entities.Inbox.delete(item.id);
      }
      toast({ title: "✓ تم النقل للمحذوفات" });
      window.dispatchEvent(new CustomEvent("refreshInbox"));
      onOpenChange(false);
    } catch (error) {
      const data = error?.response?.data || error;
      toast({ title: "خطأ في الحذف", description: data?.error || "", variant: "destructive" });
    }
  };

  const handleConvert = async () => {
    if (!item) return;
    window.dispatchEvent(new CustomEvent("openNewTaskPanelWithInbox", { detail: { inboxItem: item } }));
    onOpenChange(false);
  };

  const handleLinkToTask = async (selectedTask) => {
    if (!item || !selectedTask) return;
    try {
      addInboxHistory(item.id, { action: "converted", label: "إسناد لمهمة", details: `رقم المهمة: ${selectedTask.task_number}` }, currentUser);
      setItem({ ...item, status: "converted", linked_task_id: selectedTask.id, linked_task_number: selectedTask.task_number });
      toast({ title: "✓ تم إسناد الرسالة للمهمة", description: selectedTask.task_number });
      window.dispatchEvent(new CustomEvent("refreshInbox"));
    } catch {}
  };

  const buildReplyData = (mode) => {
    if (!item) return null;
    const sender = item.sender_email || "";
    const recipient = item.external_account_email || currentUser?.email || "";
    const subj = item.subject || "";
    const quotedBody = item.content
      ? `\n\n---------- الرسالة الأصلية ----------\nمن: ${item.sender_name || sender}\nإلى: ${recipient}\nالموضوع: ${subj}\n\n${item.content}`
      : "";
    if (mode === "reply") {
      return { to: sender, subject: `رد: ${subj}`, body: quotedBody };
    }
    if (mode === "replyAll") {
      const allRecipients = [sender, recipient].filter(Boolean).join(", ");
      return { to: allRecipients, subject: `رد: ${subj}`, body: quotedBody };
    }
    if (mode === "forward") {
      return { to: "", subject: `إعادة توجيه: ${subj}`, body: `\n\n---------- رسالة محوّلة ----------\nمن: ${item.sender_name || sender}\nالموضوع: ${subj}\n\n${item.content || ""}` };
    }
    return null;
  };

  const openCompose = (mode) => {
    const data = buildReplyData(mode);
    if (!data) return;
    const titles = { reply: "رد على الرسالة", replyAll: "رد على الكل", forward: "إعادة توجيه" };
    setComposeData(data);
    setComposeTitle(titles[mode] || "رسالة جديدة");
    setComposeOpen(true);
  };

  const handleSendTeamsReply = async () => {
    if (!item || !teamsReply.trim()) return;
    setSendingReply(true);
    try {
      await base44.functions.invoke("replyTeamsMessage", {
        chat_id: item.folder_id,
        content: teamsReply.trim(),
      });
      toast({ title: "✓ تم إرسال الرد عبر Teams" });
      if (!item._isTeamsChat) {
        addInboxHistory(item.id, { action: "replied", label: "رد عبر Teams", details: teamsReply.trim().substring(0, 100) }, currentUser);
      }
      setTeamsReply("");
      window.dispatchEvent(new CustomEvent("refreshInbox"));
    } catch (error) {
      const data = error?.response?.data || error;
      if (data?.not_connected) {
        toast({ title: "ربط Teams أولاً", description: "من الملف الشخصي ← ربط الحسابات ← Teams", variant: "destructive" });
      } else {
        toast({ title: "خطأ", description: data?.error || "فشل إرسال الرد", variant: "destructive" });
      }
    } finally {
      setSendingReply(false);
    }
  };

  const handleToggleRead = async () => {
    if (!item) return;
    if (item._isTeamsChat) {
      toast({ title: "لا يمكن تغيير حالة القراءة لمحادثة Teams مباشرة" });
      return;
    }
    const willMarkRead = item.status === "new";
    try {
      await base44.entities.Inbox.update(item.id, { status: willMarkRead ? "read" : "new" });
      addInboxHistory(item.id, { action: willMarkRead ? "read" : "unread", label: willMarkRead ? "تمييز كمقروء" : "تمييز كغير مقروء" }, currentUser);
      setItem({ ...item, status: willMarkRead ? "read" : "new" });
      window.dispatchEvent(new CustomEvent("refreshInbox"));
    } catch {}
  };

  const cfg = item ? sourceConfig[item.source] || sourceConfig.manual : null;
  const Icon = cfg?.icon || Mail;
  const attachmentsCount =
    item?.source === "teams"
      ? conversationAttachments.length
      : item?.attachments?.length || 0;

  const handleCopy = (text, label) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).then(() => {
      toast({ title: `تم نسخ ${label}` });
    }).catch(() => {});
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-full sm:max-w-4xl p-0 overflow-y-auto"
        style={{ maxWidth: "90vw" }}
        dir="rtl"
        hideClose
      >
        {loading && (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-sky-600"></div>
          </div>
        )}
        {!loading && item && cfg && (
          <div className="flex flex-col h-full">
            {/* رأس اللوحة - مضغوط */}
            <div className="p-3 border-b bg-white">
              <div className="flex items-center justify-between gap-2">
                {/* الجهة اليمنى: إغلاق + الصورة الرمزية + الشارات */}
                <div className="flex items-center gap-2">
                  <SheetClose asChild>
                    <button
                      className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                      title="إغلاق"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </SheetClose>
                  {senderPhoto ? (
                    <img
                      src={senderPhoto}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-gray-200"
                      alt={item.sender_name || ""} />
                  ) : (item.sender_name || item.sender_email) ? (
                    <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white text-sm font-bold" style={{ backgroundColor: cfg.color }}>
                      {(item.sender_name || item.sender_email || "?").charAt(0).toUpperCase()}
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: cfg.color + "20" }}>
                      <Icon className="w-4 h-4" style={{ color: cfg.color }} />
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    {item.source === "teams" ? (
                      <span className="text-sm font-bold text-gray-900 truncate max-w-[200px]">{(() => {
                        const fn = item.folder_name;
                        const isGeneric = !fn || fn === "محادثة Teams" || fn === "محادثة";
                        return (!isGeneric ? fn : null) || partnerInfo?.name || item.sender_name || "محادثة Teams";
                      })()}</span>
                    ) : (
                      <Badge className={cfg.bg + " " + cfg.text + " hover:" + cfg.bg} variant="secondary">
                        {cfg.label}
                      </Badge>
                    )}
                    {item.status === "converted" && (
                      <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
                        <CheckCircle2 className="w-3 h-3 ml-1" />
                        مُحوّلة
                      </Badge>
                    )}
                    {item.status === "archived" && (
                      <Badge variant="outline" className="text-gray-500">مؤرشفة</Badge>
                    )}
                  </div>
                </div>

                {/* الجهة اليسرى: شريط أدوات الإجراءات (للمالك فقط) */}
                <div className={`flex items-center bg-white rounded-full shadow-sm border border-gray-200 p-0.5 ${readOnly ? "pointer-events-none opacity-40" : ""}`} title={readOnly ? "للعرض فقط — أنت لست مالك الرسالة" : undefined}>
                  <button
                    onClick={handleStar}
                    className={`p-2 rounded-full transition-colors ${item.is_starred ? "text-red-500 hover:bg-red-50" : "text-gray-600 hover:text-red-500 hover:bg-red-50"}`}
                    title={item.is_starred ? "إزالة العلامة" : "تمييز بعلامة"}
                  >
                    <Flag className={`w-4 h-4 ${item.is_starred ? "fill-red-500" : ""}`} />
                  </button>
                  <div className="w-px h-5 bg-gray-200" />
                  <button
                    onClick={handleArchive}
                    className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors"
                    title="أرشفة"
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                  <div className="w-px h-5 bg-gray-200" />
                  <button
                    onClick={handleToggleRead}
                    className="p-2 text-gray-600 hover:text-sky-600 hover:bg-sky-50 rounded-full transition-colors"
                    title={item.status === "new" ? "تمييز كمقروء" : "تمييز كغير مقروء"}
                  >
                    {item.status === "new" ? <MailOpen className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
                  </button>
                  {item.source !== "teams" && (
                    <>
                      <div className="w-px h-5 bg-gray-200" />
                      {item.sender_email && (
                        <button
                          onClick={() => openCompose("reply")}
                          className="p-2 text-gray-600 hover:text-sky-600 hover:bg-sky-50 rounded-full transition-colors"
                          title="رد"
                        >
                          <Reply className="w-4 h-4" />
                        </button>
                      )}
                      {item.sender_email && (
                        <>
                          <div className="w-px h-5 bg-gray-200" />
                          <button
                            onClick={() => openCompose("replyAll")}
                            className="p-2 text-gray-600 hover:text-sky-600 hover:bg-sky-50 rounded-full transition-colors"
                            title="رد على الكل"
                          >
                            <ReplyAll className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <div className="w-px h-5 bg-gray-200" />
                      <button
                        onClick={() => openCompose("forward")}
                        className="p-2 text-gray-600 hover:text-sky-600 hover:bg-sky-50 rounded-full transition-colors"
                        title="إعادة توجيه"
                      >
                        <Forward className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button
                    onClick={handleDelete}
                    className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* جدول معلومات الرسالة - مختصر */}
              <div className="mt-2 border rounded-lg overflow-hidden bg-white grid grid-cols-[1fr_1fr_auto]">
                {/* الصف الأول: المرسل | المستلم | تاريخ الاستلام */}
                <div className="flex items-center gap-1.5 px-3 py-1.5 border-l border-gray-100 min-w-0">
                  <span className="text-xs text-gray-400 shrink-0">المرسل</span>
                  <span className="text-xs text-gray-800 truncate">
                    {item.source === "teams" ? (partnerInfo?.email || item.folder_name || partnerInfo?.name || "—") : (item.sender_email || item.sender_name || "—")}
                  </span>
                  {item.source === "teams" ? (
                    (partnerInfo?.email || item.folder_name) && (
                      <button onClick={() => handleCopy(partnerInfo?.email || item.folder_name, "بريد المرسل")} className="p-0.5 text-gray-300 hover:text-sky-600 transition-colors shrink-0" title="نسخ">
                        <Copy className="w-3 h-3" />
                      </button>
                    )
                  ) : (item.sender_email || item.sender_name) && (
                    <button onClick={() => handleCopy(item.sender_email || item.sender_name, "بريد المرسل")} className="p-0.5 text-gray-300 hover:text-sky-600 transition-colors shrink-0" title="نسخ">
                      <Copy className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 border-l border-gray-100 min-w-0">
                  <span className="text-xs text-gray-400 shrink-0">المستلم</span>
                  <span className="text-xs text-gray-800 truncate">{item.external_account_email || currentUser?.email || "—"}</span>
                  {(item.external_account_email || currentUser?.email) && (
                    <button onClick={() => handleCopy(item.external_account_email || currentUser?.email, "بريد المستلم")} className="p-0.5 text-gray-300 hover:text-sky-600 transition-colors shrink-0" title="نسخ">
                      <Copy className="w-3 h-3" />
                    </button>
                  )}
                </div>
                {item.received_date ? (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 whitespace-nowrap">
                    <span className="text-xs text-gray-400 shrink-0">تاريخ الاستلام</span>
                    <InboxDateDisplay date={item.received_date} className="text-xs text-gray-800" />
                  </div>
                ) : <div className="border-l border-gray-100" />}
                {/* الصف الثاني: العنوان (يمتد عمودين) | المهمة المرتبطة */}
                <div className="flex items-center gap-1.5 px-3 py-1.5 col-span-2 border-l border-gray-100 border-t border-gray-100 min-w-0">
                  <span className="text-xs text-gray-400 shrink-0">العنوان</span>
                  <span className="text-xs font-semibold text-gray-900 truncate">{item.subject}</span>
                  {item.subject && (
                    <button onClick={() => handleCopy(item.subject, "العنوان")} className="p-0.5 text-gray-300 hover:text-sky-600 transition-colors shrink-0" title="نسخ">
                      <Copy className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 border-t border-gray-100 whitespace-nowrap">
                  {item.linked_task_number ? (
                    <>
                      <span className="text-xs text-gray-400 shrink-0">المهمة المرتبطة</span>
                      <Badge className="bg-green-50 text-green-700 hover:bg-green-50 border border-green-200 gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        {item.linked_task_number}
                      </Badge>
                      <button onClick={() => handleCopy(item.linked_task_number, "رقم المهمة")} className="p-0.5 text-gray-300 hover:text-sky-600 transition-colors shrink-0" title="نسخ">
                        <Copy className="w-3 h-3" />
                      </button>
                    </>
                  ) : <span className="text-xs text-gray-300">—</span>}
                </div>
              </div>

              {/* التبويبات */}
              <div className="mt-3 flex items-center gap-1 border-b -mb-3 -mx-3 px-3">
                <button
                  onClick={() => setActiveTab("message")}
                  className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
                    activeTab === "message"
                      ? "border-sky-600 text-sky-700"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  }`}
                >
                  الرسالة
                </button>
                <button
                  onClick={() => setActiveTab("attachments")}
                  className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-1.5 ${
                    activeTab === "attachments"
                      ? "border-sky-600 text-sky-700"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  } ${attachmentsCount === 0 ? "opacity-50" : ""}`}
                  disabled={attachmentsCount === 0}
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  المرفقات
                  {attachmentsCount > 0 && (
                    <span className="bg-gray-100 text-gray-600 text-xs rounded-full px-1.5 py-0.5">
                      {attachmentsCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab("history")}
                  className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-1.5 ${
                    activeTab === "history"
                      ? "border-sky-600 text-sky-700"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  } ${!(item.history && item.history.length > 0) ? "opacity-50" : ""}`}
                  disabled={!(item.history && item.history.length > 0)}
                >
                  <History className="w-3.5 h-3.5" />
                  السجل
                  {item.history && item.history.length > 0 && (
                    <span className="bg-gray-100 text-gray-600 text-xs rounded-full px-1.5 py-0.5">
                      {item.history.length}
                    </span>
                  )}
                </button>
                {item.source === "teams" && (
                  <button
                    onClick={() => setActiveTab("tasks")}
                    className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-1.5 ${
                      activeTab === "tasks"
                        ? "border-violet-600 text-violet-700"
                        : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    المهام
                  </button>
                )}
              </div>
            </div>

            {/* محتوى التبويب */}
            <div className="flex-1 p-4 overflow-y-auto">
              <style>{`
                .email-html-content { font-size: 14px; line-height: 1.6; word-wrap: break-word; overflow-wrap: break-word; color: #333; }
                .email-html-content img { max-width: 100%; height: auto; border-radius: 6px; }
                .email-html-content a { color: #2563eb; text-decoration: underline; }
                .email-html-content table { max-width: 100%; border-collapse: collapse; }
                .email-html-content p { margin: 0 0 0.75em; }
              `}</style>
              {activeTab === "message" ? (
                <>
                  {item.source === "teams" ? (
                    <TeamsConversationView
                      chatId={item.folder_id}
                      accountEmail={item.external_account_email || currentUser?.email}
                      currentUser={currentUser}
                      onCountChange={setTeamsMsgCount}
                      onAttachmentsChange={item._isTeamsChat ? setConversationAttachments : undefined}
                      total={teamsTotal}
                      inboxItem={item}
                    />
                  ) : item.content ? (
                    isHTML(item.content) ? (
                      <EmailHtmlFrame html={item.content} />
                    ) : (
                      <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap leading-relaxed">
                        {item.content}
                      </div>
                    )
                  ) : (
                    <p className="text-sm text-gray-400 italic">لا يوجد محتوى</p>
                  )}

                  {/* المهمة المرتبطة */}
                  {item.linked_task_number && (
                    <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-200">
                      <p className="text-xs text-green-700 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        تم تحويل هذه الرسالة إلى مهمة رقم:{" "}
                        <span className="font-bold">{item.linked_task_number}</span>
                      </p>
                    </div>
                  )}

                  {/* قسم الرد على Teams */}
                  {item.source === "teams" && (
                    <div className="mt-4 p-3 bg-violet-50 rounded-lg border border-violet-200">
                      <p className="text-xs font-medium text-violet-700 mb-2 flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5" />
                        الرد على المحادثة
                      </p>
                      <textarea
                        value={teamsReply}
                        onChange={(e) => setTeamsReply(e.target.value)}
                        placeholder="اكتب ردك هنا..."
                        className="w-full text-sm border rounded p-2 min-h-[80px] resize-none mb-2"
                        dir="rtl"
                      />
                      <Button
                        onClick={handleSendTeamsReply}
                        disabled={sendingReply || !teamsReply.trim()}
                        size="sm"
                        className="bg-violet-600 hover:bg-violet-700 text-white"
                      >
                        <Send className="w-3.5 h-3.5 ml-1.5" />
                        {sendingReply ? "جاري الإرسال..." : "إرسال الرد"}
                      </Button>
                    </div>
                  )}
                </>
              ) : activeTab === "tasks" ? (
                <TeamsUserTasksWrapper
                  item={item}
                  partnerInfo={partnerInfo}
                  currentUser={currentUser}
                />
              ) : activeTab === "history" ? (
                <InboxHistoryTab history={item.history} />
              ) : item.source === "teams" ? (
                conversationAttachments.length > 0 ? (
                  <SecureAttachmentBox
                    attachments={conversationAttachments}
                    readOnly={true}
                    parentEntityType="inbox"
                    parentEntityId={item.id}
                    showHistory={false}
                    enableSignature={false}
                    currentUser={currentUser}
                  />
                ) : (
                  <p className="text-sm text-gray-400 italic text-center py-8">لا توجد مرفقات في هذه المحادثة</p>
                )
              ) : item.attachments && item.attachments.length > 0 ? (
                <SecureAttachmentBox
                  attachments={item.attachments}
                  readOnly={true}
                  parentEntityType="inbox"
                  parentEntityId={item.id}
                  showHistory={false}
                  enableSignature={false}
                  currentUser={currentUser}
                />
              ) : (
                <p className="text-sm text-gray-400 italic text-center py-8">لا توجد مرفقات</p>
              )}
            </div>

          </div>
        )}
        {!loading && !item && (
          <div className="flex items-center justify-center h-full text-gray-400 text-sm">
            لم يتم العثور على الرسالة
          </div>
        )}
      </SheetContent>
      <ComposeEmailDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        currentUser={currentUser}
        initialData={composeData}
        title={composeTitle}
      />
      <LinkToTaskDialog
        open={linkTaskOpen}
        onOpenChange={setLinkTaskOpen}
        inboxItem={item}
        currentUser={currentUser}
        onLinked={handleLinkToTask}
      />
    </Sheet>
  );
}