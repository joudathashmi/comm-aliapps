import React, { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Users as UsersIcon, X, Mail, Hash, User as UserIcon } from "lucide-react";

// مكوّن إدخال المدعووين عبر تاجات: اختيار مستخدم من النظام (اسم + رقم وظيفي + بريد) أو إضافة بريد يدوي
export default function AttendeesTagInput({ value = [], onChange, placeholder = "" }) {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // جلب مستخدمي النظام
  const { data: allUsers = [] } = useQuery({
    queryKey: ["all-users-attendees"],
    queryFn: async () => {
      const res = await base44.functions.invoke("getAllUsers");
      return res?.data?.users || res?.users || [];
    },
  });

  // value = مصفوفة إيميلات (strings)
  const selectedEmails = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[,،؛\n]/).map((s) => s.trim()).filter(Boolean)
      : [];

  const addEmail = (email) => {
    const e = email.trim();
    if (!e || !/\S+@\S+\.\S+/.test(e)) return;
    if (selectedEmails.some((s) => s.toLowerCase() === e.toLowerCase())) return;
    onChange?.([...selectedEmails, e]);
    setInput("");
    inputRef.current?.focus();
  };

  const removeEmail = (email) => {
    onChange?.(selectedEmails.filter((s) => s !== email));
  };

  const handleKeyDown = (ev) => {
    if (ev.key === "Enter" || ev.key === "," || ev.key === "،") {
      ev.preventDefault();
      if (input.trim()) addEmail(input);
    } else if (ev.key === "Backspace" && !input && selectedEmails.length) {
      removeEmail(selectedEmails[selectedEmails.length - 1]);
    }
  };

  const query = input.trim().toLowerCase();
  const filtered = query
    ? allUsers.filter((u) => {
        const name = (u.display_name || u.full_name || "").toLowerCase();
        const email = (u.email || "").toLowerCase();
        const emp = (u.employee_number || "").toLowerCase();
        return name.includes(query) || email.includes(query) || emp.includes(query);
      })
    : allUsers;

  // المستخدم المختار حسب الإيميل (لعرض الاسم/الرقم في التاج)
  const userByEmail = (email) => allUsers.find((u) => (u.email || "").toLowerCase() === email.toLowerCase());

  // إغلاق القائمة عند النقر خارج الحاوية
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const showManualAdd = query && !filtered.some((u) => (u.email || "").toLowerCase() === query) && /\S+@\S+\.\S+/.test(query);

  return (
    <div className="w-full" ref={containerRef}>
      <div
        className="flex flex-wrap items-center gap-1.5 min-h-[40px] w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 focus-within:ring-1 focus-within:ring-indigo-400 cursor-text"
        onClick={() => inputRef.current?.focus()}
      >
        {selectedEmails.map((email) => {
          const u = userByEmail(email);
          return (
            <span key={email} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-xs">
              {u ? (
                <>
                  <span className="font-medium text-indigo-700 truncate max-w-[140px]">{u.display_name || u.full_name}</span>
                  {u.employee_number && <span className="text-indigo-400">#{u.employee_number}</span>}
                  <button type="button" onClick={(e) => { e.stopPropagation(); removeEmail(email); }} className="text-indigo-400 hover:text-red-500"><X className="w-3 h-3" /></button>
                </>
              ) : (
                <>
                  <Mail className="w-3 h-3 text-gray-400" />
                  <span className="text-gray-700 truncate max-w-[180px]">{email}</span>
                  <button type="button" onClick={(e) => { e.stopPropagation(); removeEmail(email); }} className="text-gray-400 hover:text-red-500"><X className="w-3 h-3" /></button>
                </>
              )}
            </span>
          );
        })}
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => { setInput(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={selectedEmails.length === 0 ? (placeholder || "ابحث بالاسم أو الرقم الوظيفي أو البريد...") : ""}
          className="flex-1 min-w-[120px] outline-none text-sm bg-transparent h-7"
        />
      </div>

      {open && (filtered.length > 0 || showManualAdd) && (
        <div
          ref={listRef}
          className="z-50 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg max-h-[260px] overflow-y-auto"
          style={{ scrollbarWidth: "thin" }}
        >
          {showManualAdd && (
            <button
              type="button"
              onMouseDown={(e) => { e.preventDefault(); addEmail(input); }}
              className="w-full px-3 py-2 text-sm hover:bg-indigo-50 flex items-center gap-2 border-b text-right"
            >
              <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <span className="text-gray-600">إضافة بريد يدوي: </span>
              <span className="font-medium text-indigo-700 truncate" dir="ltr">{input}</span>
            </button>
          )}
          {filtered.map((u) => (
            <button
              key={u.id}
              type="button"
              onMouseDown={(e) => { e.preventDefault(); addEmail(u.email); }}
              className="w-full px-3 py-2 text-sm hover:bg-indigo-50 flex items-center gap-2 border-b last:border-b-0 text-right"
            >
              <UserIcon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <div className="flex-1 min-w-0 text-right">
                <p className="font-medium text-gray-800 truncate">{u.display_name || u.full_name || "بدون اسم"}</p>
                <div className="text-[11px] text-gray-400 mt-0.5 leading-relaxed">
                  {u.employee_number && <span className="shrink-0"><Hash className="inline w-2.5 h-2.5" />{u.employee_number} </span>}
                  <span className="truncate" dir="ltr">{u.email}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <p className="text-[11px] text-gray-400 mt-1 flex items-center gap-1">
        <UsersIcon className="w-3 h-3" />
        اختر من مستخدمي النظام أو اكتب بريداً يدوياً واضغط Enter أو فاصلة
      </p>
    </div>
  );
}