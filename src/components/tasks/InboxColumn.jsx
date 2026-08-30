import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Draggable, Droppable } from "@hello-pangea/dnd";
import {
  Mail,
  MessageSquare,
  Smartphone,
  Star,
  Flag,
  Plus,
  Lock,
  Layers,
  Filter,
  FilterX,
  MoreHorizontal,
  Trash2,
  CheckCircle2,
  RefreshCw,
  ClipboardList,
  Archive,
  FolderOpen,
  MailOpen,
  MoreVertical,
  Move,
  ArrowDownUp,
  ChevronDown,
  Clock,
  Check,
  ArrowDownAZ,
  ArrowUpAZ,
  User as UserIcon,
  Paperclip,
  Search,
  X,
  Copy,
  Reply,
  ReplyAll,
  Forward,
  Link2Off,
  Pin } from
"lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTime, InboxDateDisplay } from "@/components/utils/dateHelpers";
import { useToast } from "@/components/ui/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuLabel,
  DropdownMenuSeparator } from
"@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger } from
"@/components/ui/popover";
import ComposeEmailDialog from "@/components/tasks/ComposeEmailDialog";
import { addInboxHistory } from "@/components/utils/inboxHistory";
import { useOutlookAccounts } from "@/hooks/useOutlookAccounts";
import TeamsChatRow from "@/components/tasks/TeamsChatRow";

// أيقونة Microsoft Teams الرسمية
const TeamsIcon = ({ className, style }) => (
  <svg className={className} style={style} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="3" width="14" height="14" rx="2" fill="#5059C9"/>
    <path d="M6 8h6M9 8v6.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="18" cy="7" r="3.5" fill="#7B83EB"/>
    <circle cx="18" cy="7" r="2" fill="white"/>
    <path d="M15.5 16.5c0-1.4 1-2.5 2.5-2.5s2.5 1.1 2.5 2.5v2h-5v-2z" fill="#7B83EB"/>
  </svg>
);

// إزالة وسوم HTML من جسم البريد لعرض معاينة نصية نظيفة في قائمة الوارد
const stripHtml = (html) => {
  if (!html) return "";
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
};

const INBOX_COL = "__inbox__";

const sourceConfig = {
  email: { label: "بريد إلكتروني", icon: Mail, color: "#2563eb", bg: "bg-blue-50", text: "text-blue-700" },
  teams: { label: "Teams", icon: TeamsIcon, color: "#7c3aed", bg: "bg-violet-50", text: "text-violet-700" },
  slack: { label: "Slack", icon: MessageSquare, color: "#16a34a", bg: "bg-green-50", text: "text-green-700" },
  manual: { label: "يدوي", icon: Smartphone, color: "#d97706", bg: "bg-amber-50", text: "text-amber-700" }
};

export default function InboxColumn({
  inboxItems = [],
  onConvertToTask,
  onDeleteItem,
  isCollapsed = false,
  onToggleCollapse,
  users = [],
  currentUser,
  onOpenInboxItem,
  cardSettings
}) {
  const { toast } = useToast();
  const { accounts } = useOutlookAccounts();

  // إيجاد مُعرّف الحساب المالك للرسالة لتمريره لإجراءات Outlook
  // (يمنع خطأ "صندوق البريد لا ينتمي للحساب المستهدف" عند تعدّد الحسابات)
  const accountIdForItem = (item) => {
    const email = (item?.external_account_email || "").toLowerCase();
    if (!email) return undefined;
    return accounts.find((a) => (a.account_email || "").toLowerCase() === email)?.id;
  };

  const handleCopyField = (e, text, label) => {
    if (!text) return;
    e.stopPropagation();
    navigator.clipboard?.writeText(text).then(() => {
      toast({ title: `تم نسخ ${label}` });
    }).catch(() => {});
  };

  // بوكس موحد: زر المزامنة (يمين) + التاريخ/الوقت (يسار) — ص/م يظهر يسار الوقت
  const renderSyncBox = (iso, syncingFlag, onSync, theme = "sky", syncTitle = "مزامنة بريد Outlook") => {
    const isViolet = theme === "violet";
    let datePart = null;
    let timePart = null;
    if (iso) {
      const d = new Date(iso);
      if (!isNaN(d.getTime())) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        let h = d.getHours();
        const ampm = h < 12 ? "ص" : "م";
        h = h % 12 || 12;
        const hh = String(h).padStart(2, "0");
        const min = String(d.getMinutes()).padStart(2, "0");
        const sec = String(d.getSeconds()).padStart(2, "0");
        datePart = <span className={`${isViolet ? "text-violet-600" : "text-sky-600"} text-[9px] font-medium whitespace-nowrap`} dir="ltr">{yyyy}/{mm}/{dd} - {hh}:{min}:{sec} {ampm}</span>;
        timePart = null;
      }
    }
    return (
      <div className={`flex items-stretch ${isViolet ? "bg-violet-50 border-violet-200" : "bg-sky-50 border-sky-200"} border rounded-md overflow-hidden shrink-0`}>
        <button
          onClick={onSync}
          disabled={syncingFlag}
          className={`flex items-center justify-center px-1.5 ${isViolet ? "text-violet-600 hover:bg-violet-100" : "text-sky-600 hover:bg-sky-100"} transition-colors disabled:opacity-50 shrink-0`}
          title={iso ? "إعادة المزامنة" : syncTitle}>
          <RefreshCw className={`w-3.5 h-3.5 ${syncingFlag ? "animate-spin" : ""}`} />
        </button>
        {datePart && (
          <div className={`flex items-center justify-center leading-tight px-1.5 py-0.5 border-r ${isViolet ? "border-violet-200" : "border-sky-200"}`} title="آخر مزامنة">
            {datePart}
          </div>
        )}
      </div>
    );
  };

  const buildReplyData = (item, mode) => {
    if (!item) return null;
    const sender = item.sender_email || "";
    const recipient = item.external_account_email || currentUser?.email || "";
    const subj = item.subject || "";
    // تحديد حساب الإرسال: الحساب الذي استلم الرسالة (إن وُجد مطابق)، وإلا الافتراضي
    const matchedAccount = accounts.find(
      (a) => (a.account_email || "").toLowerCase() === (item.external_account_email || "").toLowerCase()
    );
    const accountId = matchedAccount?.id || "";
    const quotedBody = item.content
      ? `\n\n---------- الرسالة الأصلية ----------\nمن: ${item.sender_name || sender}\nإلى: ${recipient}\nالموضوع: ${subj}\n\n${item.content}`
      : "";
    const base = { account_id: accountId };
    if (mode === "reply") {
      return { ...base, to: sender, subject: `رد: ${subj}`, body: quotedBody };
    }
    if (mode === "replyAll") {
      const allRecipients = [sender, recipient].filter(Boolean).join(", ");
      return { ...base, to: allRecipients, subject: `رد: ${subj}`, body: quotedBody };
    }
    if (mode === "forward") {
      return { ...base, to: "", subject: `إعادة توجيه: ${subj}`, body: `\n\n---------- رسالة محوّلة ----------\nمن: ${item.sender_name || sender}\nالموضوع: ${subj}\n\n${item.content || ""}` };
    }
    return null;
  };

  const openComposeFromItem = (e, item, mode) => {
    e.stopPropagation();
    const data = buildReplyData(item, mode);
    if (!data) return;
    const titles = { reply: "رد على الرسالة", replyAll: "رد على الكل", forward: "إعادة توجيه" };
    setComposeInitialData(data);
    setComposeTitle(titles[mode] || "رسالة جديدة");
    setShowCompose(true);
  };
  const fields = cardSettings?.fields || {
    source_icon: true,
    subject: true,
    sender: true,
    recipient: false,
    received_date: true,
    content_preview: true,
    attachments_count: false,
    starred: true,
    linked_task: true
  };
  const [showAddForm, setShowAddForm] = useState(false);
  const [newSubject, setNewSubject] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newSource, setNewSource] = useState("manual");
  const [search, setSearch] = useState("");
  const [filterSource, setFilterSource] = useState("all");
  const [teamsSubFilter, setTeamsSubFilter] = useState("all"); // all | oneOnOne | group | channel
  const [readFilter, setReadFilter] = useState(() => currentUser?.inbox_default_filter?.readFilter || "all"); // all | unread | read
  const [linkedFilter, setLinkedFilter] = useState(() => !!currentUser?.inbox_default_filter?.linkedOnly);
  const [flaggedFilter, setFlaggedFilter] = useState(() => !!currentUser?.inbox_default_filter?.flaggedOnly);
  // خيار مركّب: اتحاد (OR) بين "غير مقروء" و"معلم" — يعرض أحدهما إن وُجد
  // مفعّل افتراضياً للجميع إلا من غيّره صراحةً (false) — يشمل الحاليين والجدد تلقائياً
  const [unreadOrFlagged, setUnreadOrFlagged] = useState(() => currentUser?.inbox_default_filter?.unreadOrFlagged !== false);
  // الفلاتر المثبتة كافتراضي (دبوس): { readFilter, linkedOnly, flaggedOnly } — أبعاد مستقلة
  const [pinnedFilter, setPinnedFilter] = useState(() => currentUser?.inbox_default_filter || null);
  // تثبيت/إلغاء تثبيت فلتر (كل بُعد مستقل) — يبدّل قيمة ذلك البُعد ويبقي البقية
  const togglePinFilter = (combo) => {
    const base = pinnedFilter || { readFilter: "all", linkedOnly: false, flaggedOnly: false };
    let next;
    if ("readFilter" in combo) {
      const sameRead = base.readFilter === combo.readFilter;
      next = { ...base, readFilter: sameRead ? "all" : combo.readFilter };
    } else if ("linkedOnly" in combo) {
      next = { ...base, linkedOnly: !base.linkedOnly };
    } else if ("flaggedOnly" in combo) {
      next = { ...base, flaggedOnly: !base.flaggedOnly };
    } else if ("unreadOrFlagged" in combo) {
      next = { ...base, unreadOrFlagged: !base.unreadOrFlagged };
    } else {
      next = combo;
    }
    // إذا عاد كل شيء للقيم الافتراضية فلا تثبيت
    const isDefault = next.readFilter === "all" && !next.linkedOnly && !next.flaggedOnly && !next.unreadOrFlagged;
    const finalNext = isDefault ? null : next;
    setPinnedFilter(finalNext);
    try { base44.auth.updateMe({ inbox_default_filter: finalNext }); } catch {}
  };
  const [syncing, setSyncing] = useState(false);
  const [senderDisplay, setSenderDisplay] = useState({}); // { itemId: 'name' | 'email' }
  const toggleSenderDisplay = (itemId) => {
    setSenderDisplay((prev) => ({ ...prev, [itemId]: prev[itemId] === "name" ? "email" : "name" }));
  };
  const [lastSync, setLastSync] = useState(currentUser?.inbox_last_sync || null);
  const [lastTeamsSync, setLastTeamsSync] = useState(currentUser?.inbox_teams_last_sync || null);
  const [teamsChats, setTeamsChats] = useState([]);
  const [teamsChatsLoading, setTeamsChatsLoading] = useState(false);
  const [teamsNotConnected, setTeamsNotConnected] = useState(false);
  // إعادة ضبط فلتر القناة عند انقطاع الاتصال حتى لا يبقى فلتر مخفي مفعّلاً
  React.useEffect(() => {
    if (filterSource === "teams" && teamsNotConnected) setFilterSource("all");
  }, [filterSource, teamsNotConnected]);
  React.useEffect(() => {
    if (filterSource === "email" && !(accounts && accounts.length > 0)) setFilterSource("all");
  }, [filterSource, accounts]);
  const autoSyncedRef = useRef(false);
  const foldersLoadedRef = useRef(false);

  // جلب محادثات Teams من قاعدة البيانات (فوري) + مزامنة خلفية لتحديثها
  const fetchTeamsChats = async (opts = {}) => {
    const { throwOnError = false } = opts;
    setTeamsChatsLoading(true);
    try {
      // 1) جلب محادثات المستخدم الحالي فقط (تصفية على الخادم عبر user_id)
      const myUserId = currentUser?.id;
      const storedChats = myUserId
        ? (await base44.entities.TeamsChat.filter({ user_id: myUserId }, '-last_message_date', 200)) || []
        : [];
      const mapped = (storedChats || []).map((c) => ({
        chatId: c.chat_id,
        chatName: c.chat_name,
        chatType: c.chat_type,
        memberCount: c.member_count,
        partnerExternalId: c.partner_external_id,
        lastMessage: c.last_message_preview ? {
          preview: c.last_message_preview,
          date: c.last_message_date,
          senderName: c.last_message_sender_name || '',
          senderEmail: c.last_message_sender_email || '',
          senderExternalId: c.partner_external_id || '',
        } : null,
        lastUpdatedDateTime: c.last_updated_time || c.last_message_date,
        _storedId: c.id,
        _storedStatus: c.status,
        _storedStarred: c.is_starred,
        _storedLinkedTaskId: c.linked_task_id,
        _storedLinkedTaskNumber: c.linked_task_number,
      }));
      setTeamsChats(mapped);
      setTeamsNotConnected(false);

      // 2) مزامنة لتحديث القائمة من Graph API — تُنتظر لتعكس حالة not_connected على المتصل
      await base44.functions.invoke("syncTeamsChats", { max_chats: 50 }).then((res) => {
        if (res?.data?.not_connected) {
          setTeamsNotConnected(true);
          setLastTeamsSync(null);
          if (throwOnError) throw { response: { data: { not_connected: true } } };
          return;
        }
        setTeamsNotConnected(false);
        const now = new Date().toISOString();
        setLastTeamsSync(now);
        try { base44.auth.updateMe({ inbox_teams_last_sync: now }); } catch {}
        if (res?.data?.synced > 0 || res?.data?.updated > 0) {
          // إعادة جلب القائمة المحدّثة بعد المزامنة (مستخدم الحالي فقط)
          const myUid = currentUser?.id;
          base44.entities.TeamsChat.filter({ user_id: myUid }, '-last_message_date', 200).then((allUpdated) => {
            const updated = allUpdated || [];
            const updatedMapped = (updated || []).map((c) => ({
              chatId: c.chat_id,
              chatName: c.chat_name,
              chatType: c.chat_type,
              memberCount: c.member_count,
              partnerExternalId: c.partner_external_id,
              lastMessage: c.last_message_preview ? {
                preview: c.last_message_preview,
                date: c.last_message_date,
                senderName: c.last_message_sender_name || '',
                senderEmail: c.last_message_sender_email || '',
                senderExternalId: c.partner_external_id || '',
              } : null,
              lastUpdatedDateTime: c.last_updated_time || c.last_message_date,
              _storedId: c.id,
              _storedStatus: c.status,
              _storedStarred: c.is_starred,
              _storedLinkedTaskId: c.linked_task_id,
              _storedLinkedTaskNumber: c.linked_task_number,
            }));
            setTeamsChats(updatedMapped);
          }).catch(() => {});
        }
      }).catch((err) => {
        const errData = err?.response?.data || err;
        if (errData?.not_connected) setTeamsNotConnected(true);
        if (throwOnError) throw err;
      });
    } catch (err) {
      const errData = err?.response?.data || err;
      if (errData?.not_connected) setTeamsNotConnected(true);
      if (throwOnError) throw err;
    } finally {
      setTeamsChatsLoading(false);
    }
  };
  const [folders, setFolders] = useState([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState("inbox");
  const [actingId, setActingId] = useState(null);
  const [showCompose, setShowCompose] = useState(false);
  const [composeInitialData, setComposeInitialData] = useState(null);
  const [composeTitle, setComposeTitle] = useState("رسالة جديدة");
  const [accountFilter, setAccountFilter] = useState("all"); // all | account_id
  const [senderPhotos, setSenderPhotos] = useState({}); // { email: base64 | null }
  const photosFetchingRef = useRef(new Set());
  const [teamsPhotos, setTeamsPhotos] = useState({}); // { userId: url | null }
  const teamsPhotosFetchingRef = useRef(new Set());
  const [moveMenu, setMoveMenu] = useState(null); // { id, top, left }
  const moveMenuRef = useRef(null);

  const openMoveMenu = (e, itemId) => {
    e.stopPropagation();
    if (moveMenu && moveMenu.id === itemId) { setMoveMenu(null); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const menuW = 224; // min-w-[14rem]
    const left = Math.min(r.left, window.innerWidth - menuW - 8);
    setMoveMenu({ id: itemId, top: r.bottom + 4, left: Math.max(8, left) });
  };

  // إغلاق قائمة "نقل إلى مجلد" عند النقر خارجها أو التمرير
  useEffect(() => {
    if (!moveMenu) return;
    const handler = (e) => {
      if (moveMenuRef.current && !moveMenuRef.current.contains(e.target)) setMoveMenu(null);
    };
    const close = () => setMoveMenu(null);
    document.addEventListener("mousedown", handler);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", handler);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [moveMenu]);

  const ensureSenderPhoto = (email) => {
    const key = (email || "").trim().toLowerCase();
    if (!key) return;
    if (key in senderPhotos) return;
    if (photosFetchingRef.current.has(key)) return;
    photosFetchingRef.current.add(key);
    base44.functions.invoke("getOutlookSenderPhoto", { email: key }).then((res) => {
      setSenderPhotos((prev) => ({ ...prev, [key]: res?.data?.photo || null }));
    }).catch(() => {
      setSenderPhotos((prev) => ({ ...prev, [key]: null }));
    }).finally(() => {
      photosFetchingRef.current.delete(key);
    });
  };

  useEffect(() => {
    // صور البريد — لكل مرسل
    inboxItems.forEach((it) => {
      if (it.source === "email" && it.sender_email && !(it.sender_email.toLowerCase() in senderPhotos)) {
        ensureSenderPhoto(it.sender_email);
      }
    });
    // صور Teams — جلب دفعة واحدة لكل المستخدمين (من بيانات listTeamsChats) — باستخدام معرّف الطرف الآخر
    const teamsUserIds = [...new Set(
      teamsChats
        .filter((chat) => chat.partnerExternalId && !(chat.partnerExternalId in teamsPhotos))
        .map((chat) => chat.partnerExternalId)
    )];
    if (teamsUserIds.length > 0) {
      teamsUserIds.forEach((id) => teamsPhotosFetchingRef.current.add(id));
      base44.functions.invoke("getTeamsUserPhotos", { userIds: teamsUserIds }).then((res) => {
        const photos = res?.data?.photos || {};
        setTeamsPhotos((prev) => {
          const updated = { ...prev };
          teamsUserIds.forEach((id) => { updated[id] = photos[id] || null; });
          return updated;
        });
      }).catch(() => {
        setTeamsPhotos((prev) => {
          const updated = { ...prev };
          teamsUserIds.forEach((id) => { updated[id] = null; });
          return updated;
        });
      }).finally(() => {
        teamsUserIds.forEach((id) => teamsPhotosFetchingRef.current.delete(id));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inboxItems, teamsChats]);

  const [sortBy, setSortBy] = useState({ field: "date", dir: "desc" });

  // مزامنة تلقائية فورية عند فتح عمود الوارد + تكرار صامت كل 30 ثانية لتحديث فوري (أعلام، مقروء، إلخ)
  useEffect(() => {
    const doSync = async (silent) => {
      if (!silent) setSyncing(true);
      // مزامنة البريد و Teams بالتوازي
      const mailPromise = base44.functions.invoke("syncAllOutlookAccounts", { max: 20 })
        .then((res) => {
          const now = new Date().toISOString();
          setLastSync(now);
          try { base44.auth.updateMe({ inbox_last_sync: now }); } catch {}
          if (!foldersLoadedRef.current) fetchFolders();
          if (res?.data?.synced > 0 || res?.data?.updated > 0) {
            window.dispatchEvent(new CustomEvent("refreshInbox"));
          }
        })
        .catch(() => {}); // مزامنة صامتة: تجاهل الأخطاء (مثل عدم ربط Outlook)
      // جلب محادثات Teams مباشرة من Graph API (بدون تخزين رسائل)
      const teamsPromise = fetchTeamsChats();
      await Promise.all([mailPromise, teamsPromise]);
      if (!silent) setSyncing(false);
    };
    if (!autoSyncedRef.current) { autoSyncedRef.current = true; doSync(false); }




        // مزامنة صامتة: تجاهل الأخطاء (مثل عدم ربط Outlook)
    // تحديث كل دقيقتين (صامت، دون دوران الأيقونة) — مدة أطول لتفادي خطأ 429 من Graph API
    const interval = setInterval(() => doSync(true), 2 * 60 * 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // جلب مجلدات Outlook
  const fetchFolders = async () => {
    setLoadingFolders(true);
    try {
      const res = await base44.functions.invoke("outlookMailFolders", {});
      setFolders(res?.data?.folders || []);
      if (res?.data?.folders?.length > 0) foldersLoadedRef.current = true;
    } catch (error) {









      // تجاهل الأخطاء (مثل عدم ربط Outlook)
    } finally {setLoadingFolders(false);}};useEffect(() => {fetchFolders();}, []); // مزامنة مجلد محدد
  const syncFolder = async (folderId, folderName) => {setSyncing(true);try {const res = await base44.functions.invoke("syncOutlookEmails", { max: 30, folder: folderId, folder_name: folderName });
      const now = new Date().toISOString();
      setLastSync(now);
      try {await base44.auth.updateMe({ inbox_last_sync: now });} catch {}
      window.dispatchEvent(new CustomEvent("refreshInbox"));
      return res?.data;
    } catch (error) {
      throw error;
    } finally {
      setSyncing(false);
    }
  };

  const handleFolderChange = async (folderId) => {
    setSelectedFolder(folderId);
    const f = folders.find((x) => x.id === folderId);
    try {
      const data = await syncFolder(folderId, f?.displayName || folderId);
      if (data?.not_connected || data?.needs_reauth) {
        toast({ title: "ربط Outlook أولاً", description: data?.error || "من الإعدادات ← البريد الإلكتروني", variant: "destructive" });
      }
    } catch (error) {
      const data = error?.response?.data || {};
      if (data?.not_connected || data?.needs_reauth || error?.response?.status === 401) {
        toast({ title: "ربط Outlook أولاً", description: data?.error || "من الإعدادات ← البريد الإلكتروني", variant: "destructive" });
      } else {
        toast({ title: "خطأ", description: data?.error || data?.message || data?.detail || "تعذّر تبديل المجلد", variant: "destructive" });
      }
    }
  };

  const handleSyncOutlook = async () => {
    if (!accounts || accounts.length === 0) {
      toast({ title: "ربط Outlook أولاً", description: "من الإعدادات ← البريد الإلكتروني", variant: "destructive" });
      return;
    }
    setSyncing(true);
    try {
      const f = folders.find((x) => x.id === selectedFolder);
      const syncPayload = { max: 30, folder: selectedFolder, folder_name: f?.displayName || selectedFolder };
      if (accountFilter !== "all") syncPayload.account_id = accountFilter;
      const res = await base44.functions.invoke("syncOutlookEmails", syncPayload);
      if (res?.data?.not_connected) {
        toast({ title: "ربط Outlook أولاً", description: "من الإعدادات ← البريد الإلكتروني", variant: "destructive" });
        return;
      }
      toast({ title: "✓ " + (res.data?.message || "تمت المزامنة") });
      const now = new Date().toISOString();
      setLastSync(now);
      try {await base44.auth.updateMe({ inbox_last_sync: now });} catch {}
      window.dispatchEvent(new CustomEvent("refreshInbox"));
    } catch (error) {
      const data = error?.response?.data || {};
      if (data?.not_connected || data?.needs_reauth || error?.response?.status === 401) {
        toast({ title: "ربط Outlook أولاً", description: data?.error || "من الإعدادات ← البريد الإلكتروني", variant: "destructive" });
      } else {
        toast({ title: "خطأ", description: data?.error || data?.message || data?.detail || "فشلت المزامنة", variant: "destructive" });
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleSyncTeams = async () => {
    if (teamsNotConnected) {
      toast({ title: "ربط Teams أولاً", description: "من الإعدادات ← Teams", variant: "destructive" });
      return;
    }
    setSyncing(true);
    try {
      await fetchTeamsChats();
      toast({ title: "✓ تم تحديث محادثات Teams" });
      window.dispatchEvent(new CustomEvent("refreshInbox"));
    } catch (error) {
      toast({ title: "خطأ", description: "فشل تحديث Teams", variant: "destructive" });
    } finally {
      setSyncing(false);
    }
  };

  // مزامنة البريد و Teams معاً
  const handleSyncAll = async () => {
    setSyncing(true);
    let outlookOk = false;
    let teamsOk = false;
    let outlookErr = null;
    let teamsErr = null;

    const hasOutlook = !!(accounts && accounts.length > 0);
    const [outlookResult, teamsResult] = await Promise.allSettled([
      hasOutlook
        ? base44.functions.invoke("syncAllOutlookAccounts", { max: 20 })
        : Promise.reject({ response: { data: { not_connected: true } } }),
      (async () => { await fetchTeamsChats({ throwOnError: true }); })(),
    ]);

    const now = new Date().toISOString();
    if (hasOutlook && outlookResult.status === "fulfilled") {
      outlookOk = true;
      setLastSync(now);
    } else if (!hasOutlook) {
      outlookErr = { response: { data: { not_connected: true } } };
    } else {
      outlookErr = outlookResult.reason;
    }
    if (teamsResult.status === "fulfilled") {
      teamsOk = true;
      setLastTeamsSync(now);
    } else {
      teamsErr = teamsResult.reason;
    }

    // حفظ التوقيتات المحدَّثة
    try {
      const updateData = {};
      if (outlookOk) updateData.inbox_last_sync = now;
      if (teamsOk) updateData.inbox_teams_last_sync = now;
      if (Object.keys(updateData).length > 0) await base44.auth.updateMe(updateData);
    } catch {}

    window.dispatchEvent(new CustomEvent("refreshInbox"));

    if (outlookOk && teamsOk) {
      toast({ title: "✓ تمت مزامنة البريد و Teams" });
    } else if (outlookOk && !teamsOk) {
      const errData = teamsErr?.response?.data || teamsErr;
      if (errData?.not_connected) {
        toast({ title: "✓ تم تحديث البريد", description: "ربط Teams أولاً من الإعدادات لتحديثه", variant: "default" });
      } else {
        toast({ title: "✓ تم تحديث البريد", description: "فشل تحديث Teams: " + (errData?.error || "خطأ غير معروف"), variant: "default" });
      }
    } else if (!outlookOk && teamsOk) {
      const errData = outlookErr?.response?.data || outlookErr;
      if (errData?.not_connected) {
        toast({ title: "✓ تم تحديث Teams", description: "ربط البريد أولاً من الإعدادات لتحديثه", variant: "default" });
      } else {
        toast({ title: "✓ تم تحديث Teams", description: "فشل تحديث البريد: " + (errData?.error || "خطأ غير معروف"), variant: "default" });
      }
    } else {
      const oe = outlookErr?.response?.data || outlookErr;
      const te = teamsErr?.response?.data || teamsErr;
      if (oe?.not_connected && te?.not_connected) {
        toast({ title: "لا توجد حسابات مرتبطة", description: "يرجى ربط البريد أو Teams من الإعدادات", variant: "destructive" });
      } else {
        toast({ title: "فشلت المزامنة", description: "تعذّر تحديث البريد و Teams", variant: "destructive" });
      }
    }

    setSyncing(false);
  };

  // تنسيق وقت المزامنة للعرض — يُرجع أجزاء منفصلة (التاريخ على اليمين، الوقت على اليسار)
  const formatSyncParts = (iso) => {
    if (!iso) return { date: "—", time: "لم تتم بعد" };
    const d = new Date(iso);
    if (isNaN(d.getTime())) return { date: "—", time: "لم تتم بعد" };
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    let h = d.getHours();
    const ampm = h < 12 ? "ص" : "م";
    h = h % 12 || 12;
    const hh = String(h).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    const sec = String(d.getSeconds()).padStart(2, "0");
    return { date: `${yyyy}/${mm}/${dd}`, time: `${hh}:${min}:${sec}`, ampm };
  };

  // فلترة الرسائل حسب المجلد والبحث والمصدر
  const filteredItems = inboxItems.filter((item) => {
    // فلترة المجلد: العناصر اليدوية/القديمة بلا folder_id تظهر فقط في الوارد
    if (selectedFolder !== "all") {
      const itemFolder = item.folder_id || "inbox";
      // رسائل Teams تستخدم معرف المحادثة كمجلد — تظهر دائماً في عرض الوارد
      if (selectedFolder === "inbox" && item.source === "teams") {
        // تخطّي فلتر المجلد لرسائل Teams في عرض الوارد
      } else if (itemFolder !== selectedFolder) return false;
    }
    if (filterSource !== "all" && item.source !== filterSource) return false;
    if (accountFilter !== "all") {
      if (accountFilter === "teams") {
        if (item.source !== "teams") return false;
      } else {
        const acc = accounts.find((a) => a.id === accountFilter);
        if (acc && (item.external_account_email || "").toLowerCase() !== (acc.account_email || "").toLowerCase()) return false;
      }
    }
    if (readFilter === "unread" && item.status !== "new") return false;
    if (readFilter === "read" && item.status !== "read") return false;
    if (linkedFilter && !item.linked_task_id) return false;
    if (flaggedFilter && !item.is_starred) return false;
    // خيار مركّب: اتحاد (OR) بين غير مقروء ومعلم — أحدهما إن وُجد
    if (unreadOrFlagged && !(item.status === "new" || item.is_starred)) return false;
    if (search) {
      const q = search.toLowerCase();
      if (
      !item.subject?.toLowerCase().includes(q) &&
      !item.sender_name?.toLowerCase().includes(q) &&
      !item.content?.toLowerCase().includes(q))

      return false;
    }
    return true;
  });

  // بريد حساب Teams المرتبط (من بيانات listTeamsChats) — يجب أن يُعرّف قبل groupedItems
  const teamsAccountEmail = React.useMemo(() => {
    for (const chat of teamsChats) {
      if (chat.lastMessage?.senderEmail?.includes("@")) return chat.lastMessage.senderEmail;
    }
    return "";
  }, [teamsChats]);

  // دمج عناصر البريد (من قاعدة البيانات) مع محادثات Teams (مباشرة من Graph API)
  const groupedItems = (() => {
    const result = [];
    // عناصر البريد والمصادر الأخرى فقط (لا نعرض رسائل Teams المخزّنة قديماً)
    filteredItems.forEach((item) => {
      if (item.source !== "teams") result.push(item);
    });
    // محادثات Teams المباشرة (كل محادثة عنصر واحد) — فقط عند اختيار "الكل" أو "Teams"
    if (filterSource === "all" || filterSource === "teams") {
      teamsChats.forEach((chat) => {
        // فلترة فرعية حسب نوع المحادثة
        const chatType = chat.chatType || "group";
        if (teamsSubFilter !== "all") {
          if (teamsSubFilter === "oneOnOne" && chatType !== "oneOnOne") return;
          if (teamsSubFilter === "group" && chatType !== "group" && chatType !== "meeting") return;
          if (teamsSubFilter === "channel" && chatType !== "channel") return;
        }
        const lm = chat.lastMessage;
        const isOutgoing = lm?.senderEmail?.toLowerCase() === teamsAccountEmail.toLowerCase();
        // الطرف الآخر = اسم المحادثة (الأعضاء بدون المستخدم الحالي)
        const partnerName = chat.chatName || "محادثة Teams";
        result.push({
          id: `teams_chat_${chat.chatId}`,
          source: "teams",
          folder_id: chat.chatId,
          folder_name: chat.chatName,
          sender_name: partnerName,
          sender_email: isOutgoing ? "" : (lm?.senderEmail || ""),
          sender_external_id: chat.partnerExternalId || lm?.senderExternalId || "",
          subject: partnerName,
          content: lm?.preview || "",
          received_date: lm?.date || chat.lastUpdatedDateTime,
          external_account_email: teamsAccountEmail,
          status: chat._storedStatus || "new",
          is_starred: chat._storedStarred || false,
          linked_task_id: chat._storedLinkedTaskId || null,
          linked_task_number: chat._storedLinkedTaskNumber || null,
          attachments: [],
          _isTeamsChat: true,
          _teamsChatId: chat.chatId,
          _teamsChatType: chat.chatType || "group",
          _teamsMemberCount: chat.memberCount || 0,
        });
      });
    }
    return result;
  })();

  // تغيير القناة يُعيد ضبط الحساب المختار
  const handleChannelChange = (channel) => {
    setFilterSource(channel);
    setAccountFilter("all");
    setTeamsSubFilter("all");
  };

  // عدّاد حسب القناة والحساب المختار (للشارة بجانب "الوارد")
  const channelAccountCount = inboxItems.filter((item) => {
    if (filterSource !== "all" && item.source !== filterSource) return false;
    if (accountFilter !== "all") {
      if (accountFilter === "teams") {
        if (item.source !== "teams") return false;
      } else {
        const acc = accounts.find((a) => a.id === accountFilter);
        if (acc && (item.external_account_email || "").toLowerCase() !== (acc.account_email || "").toLowerCase()) return false;
      }
    }
    return true;
  }).length;

  // عدّاد الفلاتر المُفعّلة (التي يمكن لزر المسح إعادتها للوضع الافتراضي)
  const activeFiltersCount = [
    search !== "",
    filterSource !== "all",
    accountFilter !== "all",
    selectedFolder !== "inbox",
    readFilter !== "all",
    linkedFilter === true,
    flaggedFilter === true,
    unreadOrFlagged === true,
    !(sortBy.field === "date" && sortBy.dir === "desc")
  ].filter(Boolean).length;

  // تطبيق الفرز
  const sortedItems = [...groupedItems].sort((a, b) => {
    const dir = sortBy.dir === "asc" ? 1 : -1;
    switch (sortBy.field) {
      case "date":{
          const da = new Date(a.received_date || a.created_date || 0).getTime();
          const db = new Date(b.received_date || b.created_date || 0).getTime();
          return (da - db) * dir;
        }
      case "attachments":{
          return ((a.attachments?.length || 0) - (b.attachments?.length || 0)) * dir;
        }
      case "subject":{
          return (a.subject || "").localeCompare(b.subject || "", "ar") * dir;
        }
      case "sender":{
          const sa = a.sender_name || a.sender_email || "";
          const sb = b.sender_name || b.sender_email || "";
          return sa.localeCompare(sb, "ar") * dir;
        }
      case "starred":{
          return ((a.is_starred ? 1 : 0) - (b.is_starred ? 1 : 0)) * dir;
        }
      case "linked":{
          return (((a.linked_task_id ? 1 : 0)) - ((b.linked_task_id ? 1 : 0))) * dir;
        }
      default:
        return 0;
    }
  });

  const sortLabel = (() => {
    const labels = {
      date_desc: "الأحدث أولاً",
      date_asc: "الأقدم أولاً",
      attachments_desc: "مرفقات: الأكثر",
      attachments_asc: "مرفقات: الأقل",
      subject_asc: "العنوان: أبجدي",
      subject_desc: "العنوان: عكسي",
      sender_asc: "المرسل: أبجدي",
      sender_desc: "المرسل: عكسي",
      starred_desc: "المميّزة أولاً",
      linked_desc: "المرتبطة بمهمة أولاً",
      linked_asc: "غير المرتبطة أولاً"
    };
    return labels[`${sortBy.field}_${sortBy.dir}`] || "فرز";
  })();

  // أسماء المجلدات الافتراضية المعروفة في Outlook (لعرض الاسم العربي الصحيح بدل الاسم الداخلي)
  const WELL_KNOWN_FOLDER_NAMES = {
    inbox: "علبة الوارد",
    sentitems: "العناصر المرسلة",
    drafts: "المسودات",
    archive: "الأرشيف",
    deleteditems: "العناصر المحذوفة",
    junkemail: "بريد إلكتروني غير هام",
    outbox: "علبة الصادر",
    conversationhistory: "تاريخ المحادثة",
    syncissues: "مشاكل في المزامنة"
  };
  const selectedFolderObj = selectedFolder === "all" ? null : (
    folders.find((f) => f.id === selectedFolder) ||
    (WELL_KNOWN_FOLDER_NAMES[selectedFolder] ? folders.find((f) => f.displayName === WELL_KNOWN_FOLDER_NAMES[selectedFolder]) : null)
  );
  const folderLabel = selectedFolder === "all" ? "كل المجلدات" : (selectedFolderObj?.displayName || WELL_KNOWN_FOLDER_NAMES[selectedFolder] || selectedFolder);
  const selectedFolderCount = selectedFolderObj?.totalItemCount;

  const handleAddManual = async () => {
    if (!newSubject.trim()) return;
    try {
      const created = await base44.entities.Inbox.create({
        source: newSource,
        subject: newSubject.trim(),
        content: newContent.trim(),
        sender_name: currentUser?.full_name || currentUser?.email || "",
        sender_email: currentUser?.email || "",
        user_id: currentUser?.id || "",
        received_date: new Date().toISOString(),
        status: "new"
      });
      addInboxHistory(created.id, { action: "created", label: "إنشاء العنصر (يدوي)" }, currentUser);
      window.dispatchEvent(new CustomEvent("refreshInbox"));
      setNewSubject("");
      setNewContent("");
      setShowAddForm(false);
      toast({ title: "✓ تمت إضافة العنصر للوارد" });
    } catch (error) {
      toast({ title: "خطأ", description: "فشل إضافة العنصر", variant: "destructive" });
    }
  };

  const handleStar = async (item) => {
    const newStarred = !item.is_starred;
    if (item.external_message_id) {
      try {
        await base44.functions.invoke("outlookMailAction", {
          action: newStarred ? "flag" : "unflag",
          message_id: item.external_message_id,
          account_id: accountIdForItem(item),
          account_email: item.external_account_email
        });
      } catch (error) {
        const data = error?.response?.data || error;
        if (data?.not_connected) {
          toast({ title: "ربط Outlook أولاً", description: "من الإعدادات ← البريد الإلكتروني", variant: "destructive" });
        } else {
          toast({ title: "تعذّر تحديث العلم في Outlook", variant: "destructive" });
        }
        return;
      }
    }
    try {
      await base44.entities.Inbox.update(item.id, { is_starred: newStarred });
      addInboxHistory(item.id, { action: newStarred ? "starred" : "unstarred", label: newStarred ? "إضافة علامة" : "إزالة العلامة" }, currentUser);
      window.dispatchEvent(new CustomEvent("refreshInbox"));
    } catch {}
  };

  const handleMarkRead = async (item) => {
    if (item.status === "new") {
      try {
        await base44.entities.Inbox.update(item.id, { status: "read" });
        addInboxHistory(item.id, { action: "read", label: "تمييز كمقروء" }, currentUser);
        window.dispatchEvent(new CustomEvent("refreshInbox"));
      } catch {}
    }
  };

  const handleDelete = async (item) => {
    if (!confirm(`هل تريد حذف "${item.subject}" من الوارد؟`)) return;
    try {
      addInboxHistory(item.id, { action: "deleted", label: "حذف العنصر من الوارد" }, currentUser);
      await base44.entities.Inbox.delete(item.id);
      window.dispatchEvent(new CustomEvent("refreshInbox"));
      toast({ title: "✓ تم حذف العنصر" });
    } catch {}
  };

  // أرشفة عبر Outlook
  const handleArchive = async (item) => {
    if (!item.external_message_id) {
      try {
        await base44.entities.Inbox.update(item.id, { status: "archived" });
        addInboxHistory(item.id, { action: "archived", label: "أرشفة (محلي)" }, currentUser);
        window.dispatchEvent(new CustomEvent("refreshInbox"));
        toast({ title: "✓ تمت الأرشفة محلياً" });
      } catch {}
      return;
    }
    setActingId(item.id);
    try {
      await base44.functions.invoke("outlookMailAction", { action: "archive", message_id: item.external_message_id, account_id: accountIdForItem(item), account_email: item.external_account_email });
      await base44.entities.Inbox.update(item.id, { status: "archived", folder_id: "archive", folder_name: "الأرشيف" });
      addInboxHistory(item.id, { action: "archived", label: "أرشفة", details: "المجلد: الأرشيف" }, currentUser);
      window.dispatchEvent(new CustomEvent("refreshInbox"));
      toast({ title: "✓ تمت الأرشفة" });
    } catch (error) {
      const data = error?.response?.data || error;
      toast({ title: "خطأ في الأرشفة", description: data?.error || "", variant: "destructive" });
    } finally {
      setActingId(null);
    }
  };

  // حذف عبر Outlook (نقل للمحذوفات)
  const handleDeleteOutlook = async (item) => {
    if (!confirm(`هل تريد نقل "${item.subject}" إلى المحذوفات؟`)) return;
    setActingId(item.id);
    try {
      if (item.external_message_id) {
        await base44.functions.invoke("outlookMailAction", { action: "delete", message_id: item.external_message_id, account_id: accountIdForItem(item), account_email: item.external_account_email });
        await base44.entities.Inbox.update(item.id, { status: "deleted", folder_id: "deleteditems", folder_name: "المحذوفات" });
        addInboxHistory(item.id, { action: "deleted", label: "نقل للمحذوفات", details: "المجلد: المحذوفات" }, currentUser);
      } else {
        await base44.entities.Inbox.delete(item.id);
      }
      window.dispatchEvent(new CustomEvent("refreshInbox"));
      toast({ title: "✓ تم النقل للمحذوفات" });
    } catch (error) {
      const data = error?.response?.data || error;
      toast({ title: "خطأ في الحذف", description: data?.error || "", variant: "destructive" });
    } finally {
      setActingId(null);
    }
  };

  // نقل لمجلد مخصص
  const handleMoveToFolder = async (item, folderId, folderName) => {
    if (!item.external_message_id) {
      toast({ title: "لا يمكن نقل عنصر غير مرتبط بـ Outlook", variant: "destructive" });
      return;
    }
    setActingId(item.id);
    try {
      await base44.functions.invoke("outlookMailAction", { action: "move", message_id: item.external_message_id, folder_id: folderId, account_id: accountIdForItem(item), account_email: item.external_account_email });
      await base44.entities.Inbox.update(item.id, { folder_id: folderId, folder_name: folderName });
      addInboxHistory(item.id, { action: "moved", label: "نقل لمجلد", details: `إلى: ${folderName}` }, currentUser);
      window.dispatchEvent(new CustomEvent("refreshInbox"));
      toast({ title: `✓ تم النقل إلى ${folderName}` });
    } catch (error) {
      const data = error?.response?.data || error;
      toast({ title: "خطأ في النقل", description: data?.error || "", variant: "destructive" });
    } finally {
      setActingId(null);
    }
  };

  // تمييز كمقروء/غير مقروء عبر Outlook
  const handleToggleRead = async (item) => {
    if (!item.external_message_id) {
      try {
        const makeReadLocal = item.status === "new";
        await base44.entities.Inbox.update(item.id, { status: makeReadLocal ? "read" : "new" });
        addInboxHistory(item.id, { action: makeReadLocal ? "read" : "unread", label: makeReadLocal ? "تمييز كمقروء" : "تمييز كغير مقروء" }, currentUser);
        window.dispatchEvent(new CustomEvent("refreshInbox"));
      } catch {}
      return;
    }
    setActingId(item.id);
    const makeRead = item.status === "new";
    try {
      await base44.functions.invoke("outlookMailAction", { action: makeRead ? "markRead" : "markUnread", message_id: item.external_message_id, account_id: accountIdForItem(item), account_email: item.external_account_email });
      await base44.entities.Inbox.update(item.id, { status: makeRead ? "read" : "new" });
      addInboxHistory(item.id, { action: makeRead ? "read" : "unread", label: makeRead ? "تمييز كمقروء" : "تمييز كغير مقروء" }, currentUser);
      window.dispatchEvent(new CustomEvent("refreshInbox"));
    } catch (error) {
      const data = error?.response?.data || error;
      toast({ title: "خطأ", description: data?.error || "", variant: "destructive" });
    } finally {
      setActingId(null);
    }
  };

  if (isCollapsed) {
    return (
      <div
        className="bg-sky-50/80 rounded-lg p-3 md:p-4 shrink-0 flex flex-col border-2 border-dashed border-sky-300 min-w-[50px] md:min-w-[50px] w-[50px] md:w-[50px] max-w-[50px] md:max-w-[50px] cursor-pointer transition-all duration-300"
        style={{ minHeight: "auto" }}
        onClick={onToggleCollapse}
        title="فتح عمود الوارد">
        
        <div className="flex flex-col items-center gap-2 py-2 hover:opacity-75 transition-opacity">
          <Mail className="w-3 h-3 text-sky-600 shrink-0" />
          <div
            className="text-xs font-semibold text-sky-600"
            style={{
              writingMode: "vertical-rl",
              textOrientation: "mixed",
              transform: "rotate(180deg)",
              letterSpacing: "0.05em",
              maxHeight: "200px",
              overflow: "hidden"
            }}>
            
            الوارد
          </div>
          {inboxItems.length > 0 &&
          <span className="text-[10px] font-bold text-sky-600 bg-sky-100 rounded-full px-1 py-0.5 min-w-[18px] text-center">
              {inboxItems.length}
            </span>
          }
          <svg className="w-4 h-4 text-sky-400" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z" />
          </svg>
        </div>
      </div>);

  }

  return (
    <div
      className="bg-sky-50/80 dark:bg-gray-800 rounded-lg px-3 md:px-4 pt-2 pb-3 md:pb-4 shrink-0 flex flex-col border-2 border-dashed border-sky-300 min-w-[100vw] md:min-w-[420px] w-[100vw] md:w-[420px] max-w-[100vw] md:max-w-[420px] transition-all duration-300"
      style={{ minHeight: "calc(100vh - 200px)" }}>
      
      {/* رأس العمود */}
      <div className="mb-3">
        {/* الصف الأول: العنوان + القنوات + المزامنة */}
        <div className="border-b-2 border-sky-300 pb-1.5">
          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-2 cursor-pointer hover:opacity-75 transition-opacity shrink-0"
              onClick={onToggleCollapse}
              title="طي عمود الوارد">
              <Mail className="w-4 h-4 text-sky-600 shrink-0" />
              <span className="[font-family:'Albert_Sans',_sans-serif] text-[hsl(var(--foreground))] normal-case text-right text-sm font-bold">الوارد</span>
              <Badge variant="outline" className="border-sky-300 text-sky-700 shrink-0 h-5 min-w-5 flex items-center justify-center text-[10px] px-1.5">
                {channelAccountCount}
              </Badge>
            </div>
            {/* أزرار القنوات */}
            <div className="flex items-center gap-1">
              {[
                { key: "all", label: "الكل", Icon: Layers },
                { key: "teams", label: "Teams", Icon: TeamsIcon, show: !teamsNotConnected },
                { key: "email", label: "البريد", Icon: Mail, show: accounts && accounts.length > 0 },
              ].filter((b) => b.show !== false).map(({ key, label, Icon }) => (
                <button
                  key={key}
                  onClick={() => handleChannelChange(key)}
                  className={`h-7 flex items-center gap-1 px-2.5 text-xs font-medium rounded-md transition-all ${
                    filterSource === key
                      ? "bg-sky-500 text-white border border-sky-600 shadow-sm"
                      : "bg-white border border-gray-200 text-gray-500 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-600"
                  }`}>
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>

          </div>
        </div>

        {/* الفلاتر الفرعية لـ Teams */}
        {filterSource === "teams" && (
          <div className="border-b-2 border-sky-300 pb-1.5 mt-1.5">
            <div className="flex items-center gap-1">
              {[
                { key: "all", label: "كل المحادثات" },
                { key: "oneOnOne", label: "محادثات فردية" },
                { key: "group", label: "محادثات جماعية" },
                { key: "channel", label: "قنوات" },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setTeamsSubFilter(key)}
                  className={`h-6 flex items-center px-2 text-[11px] font-medium rounded-md transition-all ${
                    teamsSubFilter === key
                      ? "bg-violet-500 text-white border border-violet-600 shadow-sm"
                      : "bg-white border border-gray-200 text-gray-500 hover:bg-violet-50 hover:border-violet-300 hover:text-violet-600"
                  }`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* الصف الثاني: الحسابات + المزامنة */}
        <div className="border-b-2 border-sky-300 pb-1.5 mt-1.5">
          <div className="flex items-center gap-1.5">
            <div className="flex-1 min-w-0">
              <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="h-7 w-full flex items-center gap-1.5 px-2.5 text-xs bg-white border border-gray-200 rounded-md hover:bg-gray-50 transition-colors min-w-0"
                title="اختر الحساب">
                <Mail className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span className="truncate flex-1 text-right" dir="ltr">
                  {accountFilter === "all" ? "كل الحسابات" : accountFilter === "teams" ? (teamsAccountEmail || "Teams") : (accounts.find((a) => a.id === accountFilter)?.account_email || "كل الحسابات")}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-[220px] max-h-72 overflow-y-auto">
              <DropdownMenuItem
                onClick={() => setAccountFilter("all")}
                className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-sky-600" />
                  كل الحسابات
                </span>
                {accountFilter === "all" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              {filterSource !== "email" && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setAccountFilter("teams")}
                    className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <TeamsIcon className="w-3.5 h-3.5 shrink-0" />
                      <span className="flex flex-col min-w-0 leading-tight">
                        <span>Teams</span>
                        {teamsAccountEmail && (
                          <span className="text-[10px] text-gray-400 truncate" dir="ltr">{teamsAccountEmail}</span>
                        )}
                      </span>
                    </span>
                    {accountFilter === "teams" && <Check className="w-3.5 h-3.5 text-sky-600 shrink-0" />}
                  </DropdownMenuItem>
                </>
              )}
              {filterSource !== "teams" && accounts.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  {accounts.map((acc) => (
                    <DropdownMenuItem
                      key={acc.id}
                      onClick={() => setAccountFilter(acc.id)}
                      className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Mail className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span className="truncate" dir="ltr">{acc.account_email}</span>
                      </span>
                      {accountFilter === acc.id && <Check className="w-3.5 h-3.5 text-sky-600 shrink-0" />}
                    </DropdownMenuItem>
                  ))}
                </>
              )}
            </DropdownMenuContent>
            </DropdownMenu>
            </div>
            {/* مؤشر المزامنة - يعرض التوقيتات في صفين داخل الزر */}
            <button
              onClick={handleSyncAll}
              disabled={syncing}
              className="h-7 shrink-0 flex items-center gap-1.5 px-2 text-xs bg-white border border-gray-200 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50"
              title="مزامنة الكل">
              <RefreshCw className={`w-3.5 h-3.5 text-sky-600 shrink-0 ${syncing ? "animate-spin" : ""}`} />
              <div className="flex flex-col gap-0 leading-tight">
                {accounts && accounts.length > 0 && (() => {
                  const p = formatSyncParts(lastSync);
                  return (
                    <div className="flex items-center text-[9px] whitespace-nowrap">
                      <div className="flex items-center justify-center w-12 shrink-0">
                        <Mail className="w-2.5 h-2.5 text-sky-600 shrink-0" />
                        <span className="text-gray-500 mr-0.5">بريد</span>
                      </div>
                      <span className="text-gray-700" dir="ltr">{p.date}</span>
                      <span className="text-gray-400 mx-0.5">-</span>
                      <span className="text-gray-700" dir="ltr">{p.time}</span>
                      <span className="text-gray-700 mr-0.5">{p.ampm}</span>
                    </div>
                  );
                })()}
                {!teamsNotConnected && (() => {
                  const p = formatSyncParts(lastTeamsSync);
                  return (
                    <div className="flex items-center text-[9px] whitespace-nowrap">
                      <div className="flex items-center justify-center w-12 shrink-0">
                        <TeamsIcon className="w-2.5 h-2.5 shrink-0" />
                        <span className="text-gray-500 mr-0.5">Teams</span>
                      </div>
                      <span className="text-gray-700" dir="ltr">{p.date}</span>
                      <span className="text-gray-400 mx-0.5">-</span>
                      <span className="text-gray-700" dir="ltr">{p.time}</span>
                      <span className="text-gray-700 mr-0.5">{p.ampm}</span>
                    </div>
                  );
                })()}
              </div>
            </button>
          </div>
        </div>

        {/* الصف الثالث: شريط الأدوات */}
        <div className="flex items-center gap-1.5 mt-2">
          {/* رسالة جديدة — تُعرض فقط عند وجود حساب بريد مربوط */}
          {accounts && accounts.length > 0 && (
          <button
            onClick={() => { setComposeInitialData(null); setComposeTitle("رسالة جديدة"); setShowCompose(true); }}
            className="h-8 flex items-center gap-1 px-2 rounded-md bg-sky-500 text-white hover:bg-sky-600 transition-colors shrink-0 text-xs font-semibold"
            title="رسالة جديدة">
            <Plus className="w-3.5 h-3.5" />
            جديد
          </button>
          )}
          {/* البحث */}
          <Popover>
            <PopoverTrigger asChild>
              <button
                className={`h-8 shrink-0 flex items-center justify-center w-8 text-xs border rounded-md transition-colors ${search ? "bg-sky-500 text-white border-sky-600" : "bg-white text-sky-600 hover:bg-sky-50"}`}
                title="بحث في الوارد">
                <Search className="w-3.5 h-3.5" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64 p-2">
              <div className="flex items-center gap-1.5">
                <Input
                  autoFocus
                  placeholder="بحث في الوارد..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-8 text-xs flex-1" />
                {search &&
                <button
                  onClick={() => setSearch("")}
                  className="h-8 shrink-0 flex items-center justify-center w-8 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  title="مسح">
                  <X className="w-4 h-4" />
                </button>
                }
              </div>
            </PopoverContent>
          </Popover>
          {/* المجلدات - مخفية عند اختيار Teams */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className={`h-8 min-w-0 max-w-[140px] flex-1 flex items-center justify-between gap-1 px-2 text-xs bg-white border rounded-md hover:bg-gray-50 transition-colors ${filterSource === "teams" ? "hidden" : ""}`}
                title="اختر مجلد">
                <span className="flex items-center gap-1.5 min-w-0">
                  <FolderOpen className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span className="truncate min-w-0">{folderLabel}</span>
                  {selectedFolderCount != null && (
                    <span className="shrink-0 inline-flex items-center justify-center min-w-4 h-4 px-1 text-[10px] font-medium text-sky-600 bg-sky-50 rounded-full">{selectedFolderCount}</span>
                  )}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-[200px] max-h-72 overflow-y-auto">
              <DropdownMenuItem
                onClick={() => handleFolderChange("all")}
                className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5 text-sky-600" />
                  كل المجلدات
                </span>
                {selectedFolder === "all" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              {folders.length > 0 && <DropdownMenuSeparator />}
              {folders.map((f) => (
                <DropdownMenuItem
                  key={f.id}
                  onClick={() => handleFolderChange(f.id)}
                  className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <FolderOpen className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <span className="truncate">{f.displayName}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] text-gray-400">{f.totalItemCount || 0}</span>
                    {selectedFolder === f.id && <Check className="w-3.5 h-3.5 text-sky-600" />}
                  </span>
                </DropdownMenuItem>
              ))}
              {folders.length === 0 && !loadingFolders &&
              <div className="px-2 py-3 text-center text-[11px] text-gray-400">لا توجد مجلدات (اربط Outlook)</div>
              }
            </DropdownMenuContent>
          </DropdownMenu>
          {/* فلتر الحالة */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className={`h-8 shrink-0 flex items-center gap-1 px-2 text-xs font-medium border rounded-md transition-all ${(readFilter !== "all" || linkedFilter || flaggedFilter || unreadOrFlagged) ? "bg-sky-500 text-white border-sky-600 shadow-sm" : "bg-white border-gray-200 text-gray-500 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-600"}`}
                title="فلترة الحالة">
                <Filter className="w-3.5 h-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-[180px]">
              <DropdownMenuLabel className="text-[11px] text-gray-400 flex items-center justify-between">
                <span>حالة القراءة</span>
                {pinnedFilter && <span className="text-[10px] text-amber-500 flex items-center gap-0.5"><Pin className="w-2.5 h-2.5 fill-amber-500" />مُثبّت</span>}
              </DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setReadFilter("all")} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />الكل</span>
                <span className="flex items-center gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); togglePinFilter({ readFilter: "all" }); }}
                    className={`p-0.5 rounded hover:bg-amber-50 transition-colors ${pinnedFilter?.readFilter === "all" ? "text-amber-500" : "text-gray-300 hover:text-amber-400"}`}
                    title={pinnedFilter?.readFilter === "all" ? "إلغاء التثبيت" : "تثبيت كافتراضي"}>
                    <Pin className={`w-3 h-3 ${pinnedFilter?.readFilter === "all" ? "fill-amber-500" : ""}`} />
                  </button>
                  {readFilter === "all" && <Check className="w-3.5 h-3.5 text-sky-600" />}
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setReadFilter("unread")} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />غير مقروء</span>
                <span className="flex items-center gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); togglePinFilter({ readFilter: "unread" }); }}
                    className={`p-0.5 rounded hover:bg-amber-50 transition-colors ${pinnedFilter?.readFilter === "unread" ? "text-amber-500" : "text-gray-300 hover:text-amber-400"}`}
                    title={pinnedFilter?.readFilter === "unread" ? "إلغاء التثبيت" : "تثبيت كافتراضي"}>
                    <Pin className={`w-3 h-3 ${pinnedFilter?.readFilter === "unread" ? "fill-amber-500" : ""}`} />
                  </button>
                  {readFilter === "unread" && <Check className="w-3.5 h-3.5 text-sky-600" />}
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setReadFilter("read")} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><MailOpen className="w-3.5 h-3.5" />مقروء</span>
                <span className="flex items-center gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); togglePinFilter({ readFilter: "read" }); }}
                    className={`p-0.5 rounded hover:bg-amber-50 transition-colors ${pinnedFilter?.readFilter === "read" ? "text-amber-500" : "text-gray-300 hover:text-amber-400"}`}
                    title={pinnedFilter?.readFilter === "read" ? "إلغاء التثبيت" : "تثبيت كافتراضي"}>
                    <Pin className={`w-3 h-3 ${pinnedFilter?.readFilter === "read" ? "fill-amber-500" : ""}`} />
                  </button>
                  {readFilter === "read" && <Check className="w-3.5 h-3.5 text-sky-600" />}
                </span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setFlaggedFilter(!flaggedFilter)} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><Flag className="w-3.5 h-3.5" />{flaggedFilter ? "إلغاء: معلم" : "معلم فقط"}</span>
                <span className="flex items-center gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); togglePinFilter({ flaggedOnly: true }); }}
                    className={`p-0.5 rounded hover:bg-amber-50 transition-colors ${pinnedFilter?.flaggedOnly ? "text-amber-500" : "text-gray-300 hover:text-amber-400"}`}
                    title={pinnedFilter?.flaggedOnly ? "إلغاء التثبيت" : "تثبيت كافتراضي"}>
                    <Pin className={`w-3 h-3 ${pinnedFilter?.flaggedOnly ? "fill-amber-500" : ""}`} />
                  </button>
                  {flaggedFilter && <Check className="w-3.5 h-3.5 text-sky-600" />}
                </span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setUnreadOrFlagged(!unreadOrFlagged)} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><Layers className="w-3.5 h-3.5" />{unreadOrFlagged ? "إلغاء: غير مقروء أو معلم" : "غير مقروء أو معلم"}</span>
                <span className="flex items-center gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); togglePinFilter({ unreadOrFlagged: true }); }}
                    className={`p-0.5 rounded hover:bg-amber-50 transition-colors ${pinnedFilter?.unreadOrFlagged ? "text-amber-500" : "text-gray-300 hover:text-amber-400"}`}
                    title={pinnedFilter?.unreadOrFlagged ? "إلغاء التثبيت" : "تثبيت كافتراضي"}>
                    <Pin className={`w-3 h-3 ${pinnedFilter?.unreadOrFlagged ? "fill-amber-500" : ""}`} />
                  </button>
                  {unreadOrFlagged && <Check className="w-3.5 h-3.5 text-sky-600" />}
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setLinkedFilter(!linkedFilter)} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><ClipboardList className="w-3.5 h-3.5" />{linkedFilter ? "إلغاء: مرتبطة بمهمة" : "مرتبطة بمهمة فقط"}</span>
                <span className="flex items-center gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); togglePinFilter({ linkedOnly: true }); }}
                    className={`p-0.5 rounded hover:bg-amber-50 transition-colors ${pinnedFilter?.linkedOnly ? "text-amber-500" : "text-gray-300 hover:text-amber-400"}`}
                    title={pinnedFilter?.linkedOnly ? "إلغاء التثبيت" : "تثبيت كافتراضي"}>
                    <Pin className={`w-3 h-3 ${pinnedFilter?.linkedOnly ? "fill-amber-500" : ""}`} />
                  </button>
                  {linkedFilter && <Check className="w-3.5 h-3.5 text-sky-600" />}
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {/* الفرز */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="h-8 w-8 shrink-0 flex items-center justify-center bg-white border rounded-md hover:bg-gray-50 transition-colors"
                title={sortLabel}>
                <ArrowDownUp className="w-3.5 h-3.5 text-sky-600" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-[210px] max-h-64 overflow-y-auto [&::-webkit-scrollbar]:w-2.5 [&::-webkit-scrollbar-thumb]:bg-sky-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:hover:bg-sky-400 [&::-webkit-scrollbar-track]:bg-sky-50 [&::-webkit-scrollbar-track]:rounded-full">
              <DropdownMenuLabel className="text-[11px] text-gray-400">فرز حسب التاريخ</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setSortBy({ field: "date", dir: "desc" })} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />الأحدث أولاً</span>
                {sortBy.field === "date" && sortBy.dir === "desc" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy({ field: "date", dir: "asc" })} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />الأقدم أولاً</span>
                {sortBy.field === "date" && sortBy.dir === "asc" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[11px] text-gray-400">حسب المرفقات</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setSortBy({ field: "attachments", dir: "desc" })} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><Paperclip className="w-3.5 h-3.5" />الأكثر مرفقات أولاً</span>
                {sortBy.field === "attachments" && sortBy.dir === "desc" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy({ field: "attachments", dir: "asc" })} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><Paperclip className="w-3.5 h-3.5" />الأقل مرفقات أولاً</span>
                {sortBy.field === "attachments" && sortBy.dir === "asc" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[11px] text-gray-400">حسب العنوان</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setSortBy({ field: "subject", dir: "asc" })} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><ArrowDownAZ className="w-3.5 h-3.5" />أبجدي (أ → ي)</span>
                {sortBy.field === "subject" && sortBy.dir === "asc" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy({ field: "subject", dir: "desc" })} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><ArrowUpAZ className="w-3.5 h-3.5" />عكسي (ي → أ)</span>
                {sortBy.field === "subject" && sortBy.dir === "desc" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[11px] text-gray-400">حسب المرسل</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setSortBy({ field: "sender", dir: "asc" })} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><UserIcon className="w-3.5 h-3.5" />أبجدي (أ → ي)</span>
                {sortBy.field === "sender" && sortBy.dir === "asc" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy({ field: "sender", dir: "desc" })} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><UserIcon className="w-3.5 h-3.5" />عكسي (ي → أ)</span>
                {sortBy.field === "sender" && sortBy.dir === "desc" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[11px] text-gray-400">أخرى</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setSortBy({ field: "starred", dir: "desc" })} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><Star className="w-3.5 h-3.5" />المميّزة بنجمة أولاً</span>
                {sortBy.field === "starred" && sortBy.dir === "desc" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[11px] text-gray-400">حسب الارتباط</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setSortBy({ field: "linked", dir: "desc" })} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><ClipboardList className="w-3.5 h-3.5" />المرتبطة بمهمة أولاً</span>
                {sortBy.field === "linked" && sortBy.dir === "desc" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy({ field: "linked", dir: "asc" })} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5"><ClipboardList className="w-3.5 h-3.5" />غير المرتبطة أولاً</span>
                {sortBy.field === "linked" && sortBy.dir === "asc" && <Check className="w-3.5 h-3.5 text-sky-600" />}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {/* مسح الفلاتر */}
          <button
            onClick={() => { setSearch(""); setReadFilter("all"); setLinkedFilter(false); setFlaggedFilter(false); setUnreadOrFlagged(false); setFilterSource("all"); setAccountFilter("all"); setSelectedFolder("inbox"); setTeamsSubFilter("all"); setSortBy({ field: "date", dir: "desc" }); }}
            className={`relative h-8 w-8 shrink-0 flex items-center justify-center border rounded-md transition-colors ${activeFiltersCount > 0 ? "bg-sky-500 border-sky-600 text-white hover:bg-sky-600 shadow-sm" : "bg-white border-gray-200 text-gray-400 hover:bg-gray-50"}`}
            title={activeFiltersCount > 0 ? `مسح ${activeFiltersCount} فلتر مُفعّل` : "لا توجد فلاتر مُفعّلة"}>
            <FilterX className="w-3.5 h-3.5" />
            {activeFiltersCount > 0 && (
              <span className="absolute -top-1.5 -left-1.5 min-w-4 h-4 px-1 flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full border border-white">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* منطقة العناصر القابلة للسحب */}
      <Droppable droppableId={INBOX_COL} isDropDisabled={true} type="TASK">
        {(provided) =>
        <div
          ref={provided.innerRef}
          {...provided.droppableProps}
          style={{ overflowY: "visible", overflowX: "hidden", flex: 1 }}
          className="space-y-2 p-1 rounded-lg">
          
        {groupedItems.length === 0 && !showAddForm &&
          <div className="text-center py-8 px-2">
            <div className="flex justify-center gap-2 mb-4 opacity-60">
              {Object.values(sourceConfig).map((cfg, i) => {
                const Icon = cfg.icon;
                return (
                  <div
                    key={i}
                    className="w-8 h-8 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: cfg.color + "20" }}>
                    
                    <Icon className="w-4 h-4" style={{ color: cfg.color }} />
                  </div>);

              })}
            </div>
            <p className="text-sm font-semibold text-sky-700 mb-1">جمّع مهامك هنا</p>
            <p className="text-[11px] text-gray-500 mb-3">
              البريد، الرسائل، أو أي قناة — اجمعها في الوارد ثم اسحبها لمهمة
            </p>
            <div className="flex items-center justify-center gap-1 text-[10px] text-gray-400">
              <Lock className="w-3 h-3" />
              <span>الوارد مرئي لك أنت فقط</span>
            </div>
          </div>
          }

        {/* نموذج إضافة سريع */}
        {showAddForm &&
          <div className="bg-white rounded-lg p-3 border-2 border-sky-300 space-y-2 shadow-md">
            <Input
              placeholder="عنوان الرسالة..."
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              className="h-8 text-sm"
              autoFocus />
            
            <textarea
              placeholder="المحتوى (اختياري)..."
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              className="w-full text-sm border rounded p-2 min-h-[60px] resize-none" />
            
            <div className="flex items-center gap-1 flex-wrap">
              {Object.entries(sourceConfig).map(([key, cfg]) => {
                const Icon = cfg.icon;
                return (
                  <button
                    key={key}
                    onClick={() => setNewSource(key)}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium transition-all ${
                    newSource === key ?
                    "text-white" :
                    "bg-gray-50 text-gray-600 border border-gray-200"}`
                    }
                    style={newSource === key ? { backgroundColor: cfg.color } : {}}>
                    
                    <Icon className="w-2.5 h-2.5" />
                    {cfg.label}
                  </button>);

              })}
            </div>
            <div className="flex gap-2">
              <Button size="sm" className="h-8 text-xs" onClick={handleAddManual}>
                <Plus className="w-3 h-3 ml-1" />
                إضافة
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={() => {
                  setShowAddForm(false);
                  setNewSubject("");
                  setNewContent("");
                }}>
                
                إلغاء
              </Button>
            </div>
          </div>
          }

        {/* قائمة العناصر */}
        {sortedItems.map((item, index) => {
            // محادثات Teams: عرض كصف مبسّط يشبه قوائم المحادثات
            if (item._isTeamsChat) {
              return (
                <TeamsChatRow
                  key={item.id}
                  item={item}
                  index={index}
                  teamsPhotos={teamsPhotos}
                  moveMenu={moveMenu}
                  openMoveMenu={openMoveMenu}
                  onOpenInboxItem={onOpenInboxItem}
                  onConvertToTask={(inboxItem) => window.dispatchEvent(new CustomEvent("openNewTaskPanelWithInbox", { detail: { inboxItem } }))}
                  onDelete={(inboxItem) => {
                    if (!confirm(`هل تريد إزالة "${inboxItem.subject}" من القائمة؟ المحادثة لا تُحذف من Teams.`)) return;
                    // محادثات Teams مباشرة: لا يوجد سجل في قاعدة البيانات، فقط تُخفى مؤقتاً
                    toast({ title: "✓ تمت الإزالة من القائمة" });
                  }}
                  folders={folders}
                />
              );
            }
            const cfg = sourceConfig[item.source] || sourceConfig.manual;
            const Icon = cfg.icon;
            return (
              <Draggable key={item.id} draggableId={item.id} index={index}>
              {(provided, snapshot) =>
                <div
                  ref={provided.innerRef}
                  {...provided.draggableProps}
                  {...provided.dragHandleProps}
                  className={`group relative rounded-lg p-3 border shadow-sm hover:shadow-md transition-all cursor-grab active:cursor-grabbing ${
                  snapshot.isDragging ? "rotate-2 shadow-xl opacity-80 ring-2 ring-sky-400" : ""} ${
                  item.status === "new" ?
                  "bg-sky-50/70 border-r-4 border-r-sky-500 hover:bg-sky-100/80" :
                  "bg-white border-gray-200 hover:bg-gray-50"}`}
                  style={{ ...provided.draggableProps.style, transformOrigin: "center" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenInboxItem?.(item);
                  }}>
                  
                  <div className="flex items-start gap-2">
                    {fields.source_icon !== false &&
                    (() => {
                      const emailPhoto = item.source === "email" && item.sender_email ? senderPhotos[item.sender_email.toLowerCase()] : undefined;
                      const teamsPhoto = item.source === "teams" && item.sender_external_id ? teamsPhotos[item.sender_external_id] : undefined;
                      if (emailPhoto) {
                        return (
                          <img
                            src={`data:image/jpeg;base64,${emailPhoto}`}
                            className="w-7 h-7 rounded-full object-cover shrink-0 border border-gray-200"
                            alt={item.sender_name || ""} />);

                      }
                      if (teamsPhoto) {
                        return (
                          <img
                            src={teamsPhoto}
                            className="w-7 h-7 rounded-full object-cover shrink-0 border border-gray-200"
                            alt={item.sender_name || ""} />);

                      }
                      if (item.sender_name || item.sender_email) {
                        const initial = (item.sender_name || item.sender_email || "?").charAt(0).toUpperCase();
                        return (
                          <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-bold" style={{ backgroundColor: cfg.color }}>
                            {initial}
                          </div>);

                      }
                      return (
                        <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: cfg.color + "20" }}>
                          <Icon className="w-3.5 h-3.5" style={{ color: cfg.color }} />
                        </div>);

                    })()
                    }
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        {fields.subject !== false && (
                          <p className={`text-sm truncate pt-1 flex items-center gap-1 ${item.status === "new" ? "font-bold text-sky-900" : "font-medium text-gray-600"}`}>
                            <span className="truncate">{item._isTeamsChat ? (item.sender_name || item.subject) : item.subject}</span>
                            {item._isTeamsChat && (
                              <Badge className="bg-violet-100 text-violet-700 text-[10px] shrink-0 hover:bg-violet-100">
                                محادثة
                              </Badge>
                            )}
                            {item.subject && (
                              <button onClick={(e) => handleCopyField(e, item.subject, "العنوان")} className="p-0.5 text-gray-300 hover:text-sky-600 transition-colors shrink-0" title="نسخ">
                                <Copy className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </p>
                        )}
                        {fields.starred !== false && item.is_starred && <Flag className="w-3 h-3 text-red-500 fill-red-500 shrink-0" />}
                      </div>
                    </div>
                  </div>

                  {/* جدول الحقول - بنفس تنسيق بطاقة المهمة */}
                  <div className="mt-2 pt-2 border-t border-gray-100">
                    <table className="w-full table-fixed text-xs">
                      <colgroup>
                        <col style={{ width: '22%' }} />
                        <col />
                      </colgroup>
                      <tbody>
                        {fields.sender !== false && (item.sender_email || item.sender_name) &&
                        <tr className="border-b border-gray-100 last:border-b-0">
                            <td
                            className="py-1 pl-2 text-gray-400 whitespace-nowrap border-l border-gray-100 cursor-pointer hover:text-gray-600 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (item.sender_email && item.sender_name && item.sender_email !== item.sender_name) {
                                toggleSenderDisplay(item.id);
                              }
                            }}>
                            
                              المرسل
                            </td>
                            <td
                            className="py-1 pr-2 text-gray-600 truncate cursor-pointer hover:text-gray-800 transition-colors"
                            title={item.sender_email || item.sender_name || ''}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (item.sender_email && item.sender_name && item.sender_email !== item.sender_name) {
                                toggleSenderDisplay(item.id);
                              }
                            }}>
                            
                              <span className="inline-flex items-center gap-1">
                                {senderDisplay[item.id] === "name" ? item.sender_name || item.sender_email : item.sender_email || item.sender_name}
                                <button onClick={(e) => handleCopyField(e, senderDisplay[item.id] === "name" ? item.sender_name : item.sender_email, "بيانات المرسل")} className="p-0.5 text-gray-300 hover:text-sky-600 transition-colors shrink-0" title="نسخ">
                                  <Copy className="w-2.5 h-2.5" />
                                </button>
                              </span>
                            </td>
                          </tr>
                        }
                        {fields.recipient !== false && item.external_account_email &&
                        <tr className="border-b border-gray-100 last:border-b-0">
                            <td className="py-1 pl-2 text-gray-400 whitespace-nowrap border-l border-gray-100">المستلم</td>
                            <td className="py-1 pr-2 text-gray-600 truncate" title={item.external_account_email}>
                              <span className="inline-flex items-center gap-1">
                                {item.external_account_email}
                                <button onClick={(e) => handleCopyField(e, item.external_account_email, "بريد المستلم")} className="p-0.5 text-gray-300 hover:text-sky-600 transition-colors shrink-0" title="نسخ">
                                  <Copy className="w-2.5 h-2.5" />
                                </button>
                              </span>
                            </td>
                          </tr>
                        }
                        {fields.received_date !== false && item.received_date &&
                        <tr className="border-b border-gray-100 last:border-b-0">
                            <td className="py-1 pl-2 text-gray-400 whitespace-nowrap border-l border-gray-100">{item._isTeamsChat ? "تاريخ آخر رسالة" : "تاريخ الاستلام"}</td>
                            <td className="py-1 pr-2 text-gray-600"><InboxDateDisplay date={item.received_date} className="text-xs text-gray-600" /></td>
                          </tr>
                        }
                        {fields.content_preview !== false && item.content &&
                        <tr className="border-b border-gray-100 last:border-b-0">
                            <td className="py-1 pl-2 text-gray-400 whitespace-nowrap border-l border-gray-100 align-top">{item._isTeamsChat ? "نص آخر رسالة" : "الموضوع"}</td>
                            <td className="py-1 pr-2 text-gray-600">
                              <p className="line-clamp-2 whitespace-normal">{stripHtml(item.content)}</p>
                            </td>
                          </tr>
                        }
                        {fields.attachments_count !== false && item.attachments?.length > 0 &&
                        <tr className="border-b border-gray-100 last:border-b-0">
                            <td className="py-1 pl-2 text-gray-400 whitespace-nowrap border-l border-gray-100">المرفقات</td>
                            <td className="py-1 pr-2 text-gray-600">{item.attachments.length} مرفق</td>
                          </tr>
                        }
                        {fields.linked_task !== false && item.linked_task_number &&
                        <tr>
                            <td className="py-1 pl-2 text-gray-400 whitespace-nowrap border-l border-gray-100">المهمة المرتبطة</td>
                            <td className="py-1 pr-2 text-gray-600">
                              <span className="inline-flex items-center gap-1">
                                <Link
                                to={createPageUrl("TaskDetails") + `?id=${item.linked_task_id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex">
                                  <Badge className="text-[10px] bg-green-100 text-green-700 hover:bg-green-200 transition-colors cursor-pointer">
                                    <CheckCircle2 className="w-2.5 h-2.5 ml-1" />
                                    {item.linked_task_number}
                                  </Badge>
                                </Link>
                                <button onClick={(e) => handleCopyField(e, item.linked_task_number, "رقم المهمة")} className="p-0.5 text-gray-300 hover:text-sky-600 transition-colors shrink-0" title="نسخ">
                                  <Copy className="w-2.5 h-2.5" />
                                </button>
                              </span>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                  {/* شريط الإجراءات - يظهر عند المرور */}
                  <div className={`absolute top-1.5 left-1.5 z-10 items-center gap-0.5 bg-white border border-gray-200 rounded-lg shadow-md px-1 py-0.5 ${moveMenu?.id === item.id ? 'flex' : 'hidden group-hover:flex'}`}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        window.dispatchEvent(new CustomEvent("openNewTaskPanelWithInbox", { detail: { inboxItem: item } }));
                      }}
                      className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                      title="نقل إلى مهمة">
                      <ClipboardList className="w-3.5 h-3.5" />
                    </button>
                    <div className="w-px h-4 bg-gray-200" />
                    <button
                      onClick={(e) => {e.stopPropagation();handleStar(item);}}
                      className={`flex items-center justify-center rounded p-1 transition-colors ${item.is_starred ? "text-red-500 hover:bg-red-50" : "text-gray-500 hover:text-red-500 hover:bg-red-50"}`}
                      title={item.is_starred ? "إزالة العلامة" : "تمييز بعلامة"}>
                      <Flag className={`w-3.5 h-3.5 ${item.is_starred ? "fill-red-500 text-red-500" : ""}`} />
                    </button>
                    {item.external_message_id &&
                    <>
                        <div className="w-px h-4 bg-gray-200" />
                        <button
                        onClick={(e) => {e.stopPropagation();handleArchive(item);}}
                        disabled={actingId === item.id}
                        className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-sky-600 hover:bg-sky-50 transition-colors disabled:opacity-50"
                        title="أرشفة">
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <div className="w-px h-4 bg-gray-200" />
                        <button
                        onClick={(e) => {e.stopPropagation();handleToggleRead(item);}}
                        disabled={actingId === item.id}
                        className={`flex items-center justify-center rounded p-1 transition-colors disabled:opacity-50 ${
                        item.status === "new" ?
                        "text-sky-600 hover:bg-sky-50" :
                        "text-gray-500 hover:text-sky-600 hover:bg-sky-50"}`
                        }
                        title={item.status === "new" ? "تمييز كمقروء" : "تمييز كغير مقروء"}>
                          {item.status === "new" ?
                        <MailOpen className="w-3.5 h-3.5" /> :
                        <Mail className="w-3.5 h-3.5" />}
                        </button>
                        {item.sender_email && (
                          <>
                            <div className="w-px h-4 bg-gray-200" />
                            <button
                            onClick={(e) => openComposeFromItem(e, item, "reply")}
                            className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                            title="رد">
                              <Reply className="w-3.5 h-3.5" />
                            </button>
                            <div className="w-px h-4 bg-gray-200" />
                            <button
                            onClick={(e) => openComposeFromItem(e, item, "replyAll")}
                            className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                            title="رد على الكل">
                              <ReplyAll className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <div className="w-px h-4 bg-gray-200" />
                        <button
                        onClick={(e) => openComposeFromItem(e, item, "forward")}
                        className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                        title="إعادة توجيه">
                          <Forward className="w-3.5 h-3.5" />
                        </button>
                        <div className="w-px h-4 bg-gray-200" />
                        <div className="relative">
                          <button
                          onClick={(e) => openMoveMenu(e, item.id)}
                          className={`flex items-center justify-center rounded p-1 transition-colors ${moveMenu?.id === item.id ? "text-sky-600 bg-sky-50" : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"}`}
                          title="نقل إلى مجلد">
                            <Move className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    }
                    <div className="w-px h-4 bg-gray-200" />
                    <button
                      onClick={(e) => {e.stopPropagation();handleDeleteOutlook(item);}}
                      disabled={actingId === item.id}
                      className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                      title="حذف">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                }
            </Draggable>);

          })}

        {/* زر إضافة سريع */}
        {!showAddForm &&
          <button
            onClick={() => setShowAddForm(true)}
            className="w-full flex items-center justify-center gap-1 py-2 text-xs text-sky-600 border border-dashed border-sky-300 rounded-lg hover:bg-sky-100 transition-colors">
            
            <Plus className="w-3 h-3" />
            إضافة عنصر
          </button>
          }
            {provided.placeholder}
          </div>
        }
      </Droppable>

      <ComposeEmailDialog
        open={showCompose}
        onOpenChange={setShowCompose}
        currentUser={currentUser}
        initialData={composeInitialData}
        title={composeTitle} />

      {moveMenu && createPortal(
        <div
          ref={moveMenuRef}
          onClick={(e) => e.stopPropagation()}
          style={{ position: "fixed", top: moveMenu.top, left: moveMenu.left, zIndex: 9999 }}
          className="min-w-[14rem] bg-white border border-gray-200 rounded-md shadow-lg p-1 max-h-60 overflow-y-auto">
          <div className="px-2 py-1 text-xs text-gray-400 border-b border-gray-100 mb-1">نقل إلى مجلد</div>
          {folders.map((f) => (
            <button
              key={f.id}
              onClick={(e) => {
                e.stopPropagation();
                const target = inboxItems.find((it) => it.id === moveMenu.id);
                setMoveMenu(null);
                if (target) handleMoveToFolder(target, f.id, f.displayName);
              }}
              className="w-full flex items-center justify-between gap-2 px-2 py-1.5 text-xs text-gray-700 hover:bg-sky-50 hover:text-sky-700 rounded transition-colors text-right">
              <span className="truncate">{f.displayName}</span>
              <span className="text-[10px] text-gray-400 shrink-0">{f.totalItemCount || 0}</span>
            </button>
          ))}
          {folders.length === 0 && (
            <div className="px-2 py-1.5 text-xs text-gray-400">لا توجد مجلدات</div>
          )}
        </div>,
        document.body
      )}
      </div>);
}