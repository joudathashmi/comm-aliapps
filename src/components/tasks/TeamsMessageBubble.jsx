import React, { useState } from "react";
import { ClipboardList } from "lucide-react";
import TeamsAttachmentCard from "@/components/tasks/TeamsAttachmentCard";

const isHTML = (str) => /<[a-z][\s\S]*>/i.test(str);

const stripHtml = (html) => {
  if (!html) return "";
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<\/?[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

// تقسيم النص إلى أجزاء نصية وروابط قابلة للنقر (تفتح في نافذة جديدة)
const URL_RE = /(https?:\/\/[^\s<>"']+)/gi;
const renderTextWithLinks = (text) => {
  if (!text) return text;
  const parts = text.split(URL_RE);
  return parts.map((part, i) => {
    if (URL_RE.test(part)) {
      URL_RE.lastIndex = 0;
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-600 underline break-all hover:text-sky-700"
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

function formatTeamsDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  let h = d.getHours();
  const ampm = h < 12 ? "ص" : "م";
  h = h % 12 || 12;
  const hh = String(h).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  const sec = String(d.getSeconds()).padStart(2, "0");
  return `${yyyy}/${mm}/${dd} - ${hh}:${min}:${sec} ${ampm}`;
}

const TeamsMessageBubble = React.memo(function TeamsMessageBubble({
  msg,
  index,
  total,
  accountEmailLower,
  photo,
  onCreateTask,
}) {
  const [showBtn, setShowBtn] = useState(false);
  const senderIsMe = (msg.sender_email || "").toLowerCase() === accountEmailLower;
  const msgNumber = index + 1;
  const senderName = msg.sender_name || msg.sender_email || "مستخدم";
  const rawContent = msg.content || "";
  const content = isHTML(rawContent) ? stripHtml(rawContent) : rawContent;
  const dateStr = formatTeamsDate(msg.received_date || msg.created_date);
  const initial = (senderName || "?").charAt(0).toUpperCase();

  return (
    <div
      className={`group/msg flex gap-2.5 ${senderIsMe ? "justify-end" : "justify-start"}`}
      onMouseEnter={() => setShowBtn(true)}
      onMouseLeave={() => setShowBtn(false)}
    >
      {photo ? (
        <img
          src={photo}
          alt={senderName}
          className="w-8 h-8 rounded-full shrink-0 object-cover"
        />
      ) : (
        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white text-sm font-bold ${senderIsMe ? "bg-violet-600" : "bg-gray-400"}`}>
          {initial}
        </div>
      )}
      <div className="max-w-[75%] relative">
        {/* زر إنشاء مهمة من هذه الرسالة — يظهر عند المرور */}
        {onCreateTask && (
          <button
            onClick={() => onCreateTask(msg)}
            className={`absolute -top-1 ${senderIsMe ? "left-0" : "right-0"} z-10 flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-violet-600 text-white shadow-md hover:bg-violet-700 transition-all ${
              showBtn ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
            title="إنشاء مهمة من هذه الرسالة"
          >
            <ClipboardList className="w-3 h-3" />
            مهمة
          </button>
        )}
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[10px] font-bold text-white bg-violet-500 rounded-full min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center shrink-0" title={`رسالة رقم ${msgNumber} من ${total} في المحادثة`}>
            {msgNumber}
          </span>
          <span className="text-xs font-semibold text-gray-700">{senderName}</span>
          <span className="text-[10px] text-gray-400 whitespace-nowrap">{dateStr}</span>
        </div>
        {content ? (
          <div
            className={`rounded-lg px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap select-text ${
              senderIsMe ? "bg-violet-100 text-gray-800" : "bg-gray-100 text-gray-800"
            }`}
          >
            {renderTextWithLinks(content)}
          </div>
        ) : null}
        {msg.attachments && msg.attachments.length > 0 ? (
          <div className="space-y-2 mt-1.5">
            {msg.attachments.map((att, ai) => (
              <TeamsAttachmentCard key={att.url || ai} attachment={att} />
            ))}
          </div>
        ) : !content ? (
          <div
            className={`rounded-lg px-3 py-2 text-sm ${
              senderIsMe ? "bg-violet-100" : "bg-gray-100"
            }`}
          >
            <span className="text-gray-400 italic">—</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}, (prev, next) => {
  return (
    prev.msg.id === next.msg.id &&
    prev.msg.content === next.msg.content &&
    prev.msg.attachments === next.msg.attachments &&
    prev.msg.is_starred === next.msg.is_starred &&
    prev.msg.status === next.msg.status &&
    prev.photo === next.photo &&
    prev.accountEmailLower === next.accountEmailLower &&
    prev.total === next.total &&
    prev.index === next.index &&
    prev.onCreateTask === next.onCreateTask
  );
});

export default TeamsMessageBubble;