import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { createPageUrl } from "@/utils";
import { ClipboardList, ChevronDown, ChevronUp, Loader2, MessageCircle } from "lucide-react";
import TeamsMessageBubble from "@/components/tasks/TeamsMessageBubble";

export default function TeamsConversationView({ chatId, accountEmail, currentUser, onCountChange, onAttachmentsChange, total, inboxItem }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextPageToken, setNextPageToken] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [selection, setSelection] = useState(null);
  const [photos, setPhotos] = useState({});
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const containerRef = useRef(null);
  const initialScrollDone = useRef(false);

  const PAGE_SIZE = 30;

  const mapMessage = (m) => ({
    id: m.id,
    content: m.content,
    contentType: m.contentType,
    received_date: m.createdDateTime,
    sender_name: m.senderName,
    sender_email: m.senderEmail,
    sender_external_id: m.senderExternalId,
    attachments: m.attachments || [],
    isOutgoing: m.isOutgoing,
  });

  // إيجاد أقرب حاوية قابلة للتمرير
  const getScrollContainer = () => {
    const el = containerRef.current;
    if (!el) return null;
    let scroller = el.parentElement;
    while (scroller) {
      const style = getComputedStyle(scroller);
      if (style.overflowY === "auto" || style.overflowY === "scroll") return scroller;
      scroller = scroller.parentElement;
    }
    return null;
  };

  // مراقبة التمرير لإظهار/إخفاء سهم الانتقال لأسفل
  useEffect(() => {
    const scroller = getScrollContainer();
    if (!scroller) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const dist = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
        setShowScrollBtn(dist > 250);
        ticking = false;
      });
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [messages]);

  // جلب الصفحة الأولى من الرسائل من Teams مباشرة (الأحدث أولاً في Graph API)
  const fetchFirstPage = useCallback(() => {
    if (!chatId) return Promise.resolve();
    setLoading(true);
    setErrorMsg(null);
    return base44.functions.invoke("getTeamsChatMessages", { chat_id: chatId, page_size: PAGE_SIZE })
      .then((res) => {
        const data = res?.data || {};
        if (data.error) throw new Error(data.error);
        // Graph API يعيد الأحدث أولاً — نعكسها لتصبح الأقدم في الأعلى
        const msgs = [...(data.messages || [])].reverse().map(mapMessage);
        setMessages(msgs);
        setHasMore(!!data.has_more);
        setNextPageToken(data.next_page_token || null);
        if (onCountChange) onCountChange(msgs.length);
      })
      .catch((err) => {
        setMessages([]);
        setHasMore(false);
        const errData = err?.response?.data || err;
        setErrorMsg(errData?.error || errData?.message || "تعذّر جلب الرسائل");
      })
      .finally(() => setLoading(false));
  }, [chatId, onCountChange]);

  // تحميل رسائل أقدم (الصفحة التالية) وإضافتها في الأعلى
  const handleLoadMore = useCallback((customCount) => {
    if (!hasMore || loadingMore || !nextPageToken) return;
    const pageSize = customCount || PAGE_SIZE;
    const scroller = getScrollContainer();
    const prevHeight = scroller ? scroller.scrollHeight : 0;
    setLoadingMore(true);
    base44.functions.invoke("getTeamsChatMessages", { chat_id: chatId, page_token: nextPageToken, page_size: pageSize })
      .then((res) => {
        const data = res?.data || {};
        const olderMsgs = [...(data.messages || [])].reverse().map(mapMessage);
        // إضافة الرسائل الأقدم في الأعلى (قبل الرسائل الحالية)
        setMessages((prev) => [...olderMsgs, ...prev]);
        setHasMore(!!data.has_more);
        setNextPageToken(data.next_page_token || null);
        if (onCountChange) onCountChange(messages.length + olderMsgs.length);
        // الحفاظ على موضع التمرير
        requestAnimationFrame(() => {
          if (scroller && scroller.scrollHeight > prevHeight) {
            scroller.scrollTop = scroller.scrollHeight - prevHeight;
          }
        });
      })
      .catch(() => {})
      .finally(() => setLoadingMore(false));
  }, [chatId, nextPageToken, hasMore, loadingMore, messages.length, onCountChange]);

  // تحميل كل الرسائل المتبقية دفعة واحدة
  const handleLoadAll = useCallback(async () => {
    if (!hasMore || loadingMore || !nextPageToken) return;
    const scroller = getScrollContainer();
    const prevHeight = scroller ? scroller.scrollHeight : 0;
    setLoadingMore(true);
    let currentToken = nextPageToken;
    let allOlderMsgs = [];
    let more = true;
    while (more && currentToken) {
      try {
        const res = await base44.functions.invoke("getTeamsChatMessages", { chat_id: chatId, page_token: currentToken, page_size: PAGE_SIZE });
        const data = res?.data || {};
        allOlderMsgs = [...allOlderMsgs, ...[...(data.messages || [])].reverse().map(mapMessage)];
        more = !!data.has_more;
        currentToken = data.next_page_token || null;
      } catch {
        break;
      }
    }
    setMessages((prev) => [...allOlderMsgs, ...prev]);
    setHasMore(false);
    setNextPageToken(null);
    if (onCountChange) onCountChange(messages.length + allOlderMsgs.length);
    requestAnimationFrame(() => {
      if (scroller && scroller.scrollHeight > prevHeight) {
        scroller.scrollTop = scroller.scrollHeight - prevHeight;
      }
    });
    setLoadingMore(false);
  }, [chatId, nextPageToken, hasMore, loadingMore, messages.length, onCountChange]);

  // جمع المرفقات من الرسائل المحمّلة وإبلاغ المكوّن الأب
  useEffect(() => {
    if (!onAttachmentsChange) return;
    const atts = [];
    const seen = new Set();
    for (const m of messages) {
      for (const a of m.attachments || []) {
        if (a?.url && !seen.has(a.url)) {
          seen.add(a.url);
          atts.push({ ...a, uploaded_date: a.uploaded_date || m.received_date });
        }
      }
    }
    onAttachmentsChange(atts);
  }, [messages, onAttachmentsChange]);

  useEffect(() => {
    fetchFirstPage();
  }, [fetchFirstPage]);

  // إعادة ضبط الحالة عند تغيّر المحادثة
  useEffect(() => {
    setMessages([]);
    setHasMore(false);
    setNextPageToken(null);
    initialScrollDone.current = false;
  }, [chatId]);

  // التمرير لأسفل تلقائياً عند أول تحميل
  useEffect(() => {
    if (loading || messages.length === 0) return;
    if (initialScrollDone.current) return;
    const scroller = getScrollContainer();
    if (!scroller) return;
    requestAnimationFrame(() => {
      scroller.scrollTop = scroller.scrollHeight;
      initialScrollDone.current = true;
    });
  }, [loading, messages]);

  // إعادة التحميل عند الطلب
  useEffect(() => {
    const handler = (e) => {
      if (!e?.detail?.chatId || e.detail.chatId === chatId) fetchFirstPage();
    };
    window.addEventListener("refreshTeamsConversation", handler);
    return () => window.removeEventListener("refreshTeamsConversation", handler);
  }, [fetchFirstPage, chatId]);

  // جلب صور المرسلين
  useEffect(() => {
    if (messages.length === 0) return;
    const userIds = [...new Set(messages.map((m) => m.sender_external_id).filter(Boolean))];
    if (userIds.length === 0) return;
    base44.functions.invoke("getTeamsUserPhotos", { userIds })
      .then((res) => setPhotos(res?.data?.photos || {}))
      .catch(() => {});
  }, [messages]);

  // مراقبة تحديد النص لعرض زر "إنشاء مهمة"
  useEffect(() => {
    const handleSelectionChange = () => {
      const sel = window.getSelection();
      const text = sel?.toString().trim();
      if (text && text.length > 2 && containerRef.current && sel.anchorNode && containerRef.current.contains(sel.anchorNode)) {
        const range = sel.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        setSelection({ text, x: rect.left + rect.width / 2, y: rect.top });
      } else {
        setSelection(null);
      }
    };
    const clearOnScroll = () => setSelection(null);
    document.addEventListener("selectionchange", handleSelectionChange);
    window.addEventListener("scroll", clearOnScroll, true);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
      window.removeEventListener("scroll", clearOnScroll, true);
    };
  }, []);

  const handleCreateTaskFromSelection = () => {
    if (!selection) return;
    window.dispatchEvent(new CustomEvent("openNewTaskPanelWithInbox", {
      detail: {
        inboxItem: {
          subject: selection.text.substring(0, 100),
          content: selection.text,
        }
      }
    }));
    window.getSelection()?.removeAllRanges();
    setSelection(null);
  };

  const handleCreateTaskFromConversation = () => {
    window.dispatchEvent(new CustomEvent("openNewTaskPanelWithInbox", {
      detail: { inboxItem: inboxItem || {} }
    }));
  };

  // إنشاء مهمة من رسالة محددة داخل المحادثة
  const handleCreateTaskFromMessage = (msg) => {
    const content = (() => {
      const raw = msg.content || "";
      if (raw && /<[a-z][\s\S]*>/i.test(raw)) {
        return raw.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
          .replace(/<\/?[^>]+>/g, "")
          .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
          .trim();
      }
      return raw;
    })();
    window.dispatchEvent(new CustomEvent("openNewTaskPanelWithInbox", {
      detail: {
        inboxItem: {
          id: inboxItem?.id,
          subject: (content || msg.sender_name || "").substring(0, 100),
          content: content,
          sender_name: msg.sender_name,
          sender_email: msg.sender_email,
          source: "teams",
          folder_id: chatId,
          attachments: (msg.attachments || []).map((a) => ({ name: a.name, url: a.url, type: a.type, size: a.size })),
        }
      }
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 text-violet-600 animate-spin" />
      </div>
    );
  }

  if (messages.length === 0) {
    if (errorMsg) {
      const isNotConnected = /لم يتم ربط|not_connected/i.test(errorMsg);
      return (
        <div className="text-center py-8 px-4">
          <p className="text-sm font-medium text-red-500 mb-1">تعذّر جلب الرسائل</p>
          <p className="text-xs text-gray-500">{errorMsg}</p>
          {isNotConnected && (
            <Link to={createPageUrl("Settings") + "?tab=profile"} className="inline-block mt-3 text-xs text-violet-600 hover:underline">
              ربط Teams من الإعدادات
            </Link>
          )}
        </div>
      );
    }
    return (
      <p className="text-sm text-gray-400 italic text-center py-8">لا توجد رسائل في هذه المحادثة</p>
    );
  }

  const accountEmailLower = (accountEmail || currentUser?.email || "").toLowerCase();

  return (
    <div ref={containerRef} className="space-y-3 relative" dir="rtl">
      {hasMore && (
        <div className="flex items-center justify-center gap-2 py-2 mb-1 flex-wrap">
          <span className="text-xs text-gray-500 flex items-center gap-1 shrink-0">
            <MessageCircle className="w-3.5 h-3.5" />
            {messages.length} من أصل {total ?? "؟"}
          </span>
          <button
            onClick={() => handleLoadMore(PAGE_SIZE)}
            disabled={loadingMore}
            className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 transition-colors disabled:opacity-50"
          >
            {loadingMore ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ChevronUp className="w-3.5 h-3.5" />}
            تحميل 30 رسالة أقدم
          </button>
          <button
            onClick={handleLoadAll}
            disabled={loadingMore}
            className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors disabled:opacity-50"
          >
            {loadingMore ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ChevronUp className="w-3.5 h-3.5" />}
            تحميل الكل
          </button>
        </div>
      )}
      {messages.map((msg, i) => (
        <TeamsMessageBubble
          key={msg.id}
          msg={msg}
          index={i}
          total={messages.length}
          accountEmailLower={accountEmailLower}
          photo={photos[msg.sender_external_id] || null}
          onCreateTask={handleCreateTaskFromMessage}
        />
      ))}

      {/* صندوق أسهم التمرير للأعلى والأسفل */}
      {showScrollBtn && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center bg-white rounded-full shadow-lg border border-gray-200 overflow-hidden">
          <button
            onClick={() => {
              const scroller = getScrollContainer();
              if (scroller) scroller.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="w-11 h-11 flex items-center justify-center bg-violet-600 text-white hover:bg-violet-700 transition-colors"
            title="انتقل للأعلى"
          >
            <ChevronUp className="w-6 h-6" />
          </button>
          <div className="w-px h-6 bg-violet-200" />
          <button
            onClick={() => {
              const scroller = getScrollContainer();
              if (scroller) scroller.scrollTo({ top: scroller.scrollHeight, behavior: "smooth" });
            }}
            className="w-11 h-11 flex items-center justify-center bg-violet-600 text-white hover:bg-violet-700 transition-colors"
            title="انتقل لأسفل"
          >
            <ChevronDown className="w-6 h-6" />
          </button>
        </div>
      )}

      {/* زر إنشاء مهمة من النص المحدد */}
      {selection && (
        <button
          onClick={handleCreateTaskFromSelection}
          style={{
            position: "fixed",
            top: `${selection.y - 45}px`,
            left: `${selection.x}px`,
            transform: "translateX(-50%)",
            zIndex: 9999,
          }}
          className="bg-violet-600 text-white text-xs font-medium px-3 py-1.5 rounded-lg shadow-lg flex items-center gap-1.5 hover:bg-violet-700 transition-colors"
        >
          <ClipboardList className="w-3.5 h-3.5" />
          إنشاء مهمة من النص
        </button>
      )}
    </div>
  );
}