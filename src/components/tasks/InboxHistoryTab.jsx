import React from "react";
import { InboxDateDisplay } from "@/components/utils/dateHelpers";
import {
  Plus,
  MailOpen,
  Mail,
  Flag,
  Archive,
  Trash2,
  FolderInput,
  Send,
  ClipboardList,
  Clock,
} from "lucide-react";

const actionConfig = {
  created:    { label: "إنشاء العنصر",       icon: Plus,          color: "text-gray-600",  bg: "bg-gray-50",   border: "border-gray-200" },
  read:       { label: "تمييز كمقروء",       icon: MailOpen,      color: "text-blue-600",  bg: "bg-blue-50",  border: "border-blue-200" },
  unread:     { label: "تمييز كغير مقروء",   icon: Mail,          color: "text-gray-600",  bg: "bg-gray-50",  border: "border-gray-200" },
  starred:    { label: "إضافة علامة",        icon: Flag,           color: "text-red-600",   bg: "bg-red-50",    border: "border-red-200" },
  unstarred:  { label: "إزالة العلامة",      icon: Flag,           color: "text-gray-500",  bg: "bg-gray-50",  border: "border-gray-200" },
  archived:   { label: "أرشفة",             icon: Archive,        color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200" },
  deleted:    { label: "نقل للمحذوفات",      icon: Trash2,         color: "text-red-600",   bg: "bg-red-50",    border: "border-red-200" },
  moved:      { label: "نقل لمجلد",          icon: FolderInput,    color: "text-sky-600",   bg: "bg-sky-50",    border: "border-sky-200" },
  replied:    { label: "رد على الرسالة",     icon: Send,           color: "text-green-600", bg: "bg-green-50", border: "border-green-200" },
  converted:  { label: "تحويل لمهمة",        icon: ClipboardList,  color: "text-green-600", bg: "bg-green-50", border: "border-green-200" },
};

export default function InboxHistoryTab({ history = [] }) {
  if (!history || history.length === 0) {
    return (
      <div className="text-center py-10">
        <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
        <p className="text-sm text-gray-400">لا يوجد سجل لهذه الرسالة</p>
      </div>
    );
  }

  const sorted = [...history].sort(
    (a, b) => new Date(b.date || 0) - new Date(a.date || 0)
  );

  return (
    <div className="space-y-2" dir="rtl">
      {sorted.map((entry, i) => {
        const cfg = actionConfig[entry.action] || actionConfig.created;
        const Icon = cfg.icon;
        return (
          <div
            key={i}
            className={`flex items-start gap-3 p-3 rounded-lg border ${cfg.bg} ${cfg.border}`}
          >
            <div className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-white border ${cfg.border}`}>
              <Icon className={`w-4 h-4 ${cfg.color}`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-sm font-medium text-gray-800">
                  {entry.label || cfg.label}
                </p>
                <InboxDateDisplay date={entry.date} className="text-xs text-gray-400" />
              </div>
              {entry.details && (
                <p className="text-xs text-gray-600 mt-1 bg-white/60 rounded px-2 py-1 border border-gray-100">
                  {entry.details}
                </p>
              )}
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="text-xs text-gray-400">بواسطة:</span>
                <span className="text-xs text-gray-700 font-medium">
                  {entry.user_name || entry.user_email || "—"}
                </span>
                {entry.user_email && entry.user_name && (
                  <span className="text-xs text-gray-400">({entry.user_email})</span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}