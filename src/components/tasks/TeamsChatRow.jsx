import React from "react";
import { Draggable } from "@hello-pangea/dnd";
import {
  ClipboardList,
  Reply,
  Trash2,
  Archive,
  MailOpen,
  Mail,
  Flag,
  Send,
  CheckCircle2,
  ArrowDownLeft,
} from "lucide-react";

const TeamsIcon = ({ className, style }) => (
  <svg className={className} style={style} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="3" width="14" height="14" rx="2" fill="#5059C9" />
    <path d="M6 8h6M9 8v6.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="18" cy="7" r="3.5" fill="#7B83EB" />
    <circle cx="18" cy="7" r="2" fill="white" />
    <path d="M15.5 16.5c0-1.4 1-2.5 2.5-2.5s2.5 1.1 2.5 2.5v2h-5v-2z" fill="#7B83EB" />
  </svg>
);

// تنسيق التاريخ والوقت بأسلوب قوائم المحادثات
const formatChatDate = (iso) => {
  if (!iso) return { dateStr: "", timeStr: "" };
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { dateStr: "", timeStr: "" };
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  let h = d.getHours();
  const ampm = h < 12 ? "ص" : "م";
  h = h % 12 || 12;
  const hh = String(h).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return { dateStr: `${yyyy}/${mm}/${dd}`, timeStr: `${hh}:${min} ${ampm}` };
};

export default function TeamsChatRow({
  item,
  index,
  teamsPhotos,
  moveMenu,
  openMoveMenu,
  onOpenInboxItem,
  onConvertToTask,
  onDelete,
  folders = [],
}) {
  const photo = item.sender_external_id ? teamsPhotos[item.sender_external_id] : undefined;
  const { dateStr, timeStr } = formatChatDate(item.received_date);
  // هل آخر رسالة مُرسلة من المستخدم الحالي أم مُستلمة؟
  const isOutgoing = item.sender_email === "";
  const partnerName = item.sender_name || item.subject || "محادثة Teams";
  const isGroupChat = item._teamsChatType === "group" || (item._teamsMemberCount && item._teamsMemberCount > 2);

  return (
    <Draggable key={item.id} draggableId={item.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={`group relative rounded-lg px-3 py-2.5 border shadow-sm hover:shadow-md transition-all cursor-grab active:cursor-grabbing ${
            snapshot.isDragging ? "rotate-1 shadow-xl opacity-80 ring-2 ring-violet-400" : ""
          } bg-white border-gray-100 hover:bg-violet-50/40`}
          style={{ ...provided.draggableProps.style, transformOrigin: "center" }}
          onClick={(e) => {
            e.stopPropagation();
            onOpenInboxItem?.(item);
          }}
        >
          <div className="flex items-start gap-2.5">
            {/* الأفاتار (يمين) */}
            <div className="shrink-0 relative">
              {photo ? (
                <img
                  src={photo}
                  className="w-9 h-9 rounded-full object-cover border border-gray-200"
                  alt={partnerName}
                />
              ) : (
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold bg-gradient-to-br from-violet-500 to-indigo-600">
                  {partnerName.charAt(0).toUpperCase()}
                </div>
              )}
              {/* مؤشر إرسال/استقبال صغير أسفل الأفاتار */}
              <div
                className={`absolute -bottom-0.5 -left-0.5 w-4 h-4 rounded-full flex items-center justify-center border-2 border-white ${
                  isOutgoing ? "bg-violet-500" : "bg-emerald-500"
                }`}
                title={isOutgoing ? "آخر رسالة: مُرسلة" : "آخر رسالة: مُستلمة"}
              >
                {isOutgoing ? (
                  <Send className="w-2 h-2 text-white" />
                ) : (
                  <ArrowDownLeft className="w-2.5 h-2.5 text-white" />
                )}
              </div>
            </div>

            {/* الاسم (وسط) */}
            <div className="flex-1 min-w-0 pt-0.5">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-semibold text-gray-800 truncate">{partnerName}</p>
                <span className="text-[10px] text-violet-600 bg-violet-50 px-1.5 py-0.5 rounded-full shrink-0">
                  Teams
                </span>
                {isGroupChat && (
                  <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-full shrink-0" title={`محادثة جماعية (${item._teamsMemberCount} أعضاء)`}>
                    جماعية
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-400 truncate mt-0.5 line-clamp-1">
                {item.content || "—"}
              </p>
            </div>

            {/* التاريخ والوقت (يسار) */}
            <div className="shrink-0 flex flex-col items-end gap-0.5 pt-0.5">
              {dateStr && <span className="text-[10px] text-gray-400 font-medium">{dateStr}</span>}
              {timeStr && <span className="text-[10px] text-gray-400">{timeStr}</span>}
            </div>
          </div>

          {/* شريط الإجراءات - يظهر عند المرور */}
          <div
            className={`absolute top-1.5 left-1.5 z-10 items-center gap-0.5 bg-white border border-gray-200 rounded-lg shadow-md px-1 py-0.5 ${
              moveMenu?.id === item.id ? "flex" : "hidden group-hover:flex"
            }`}
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                onConvertToTask(item);
              }}
              className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-violet-600 hover:bg-violet-50 transition-colors"
              title="نقل إلى مهمة"
            >
              <ClipboardList className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-4 bg-gray-200" />
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenInboxItem?.(item);
              }}
              className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-violet-600 hover:bg-violet-50 transition-colors"
              title="رد على المحادثة"
            >
              <Reply className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-4 bg-gray-200" />
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(item);
              }}
              className="flex items-center justify-center rounded p-1 text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
              title="حذف"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </Draggable>
  );
}