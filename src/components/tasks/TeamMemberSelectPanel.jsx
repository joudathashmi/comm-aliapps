import React, { useState, useEffect, useRef } from "react";
import { Search, X, Check, CheckCheck, Users, User, UserPlus } from "lucide-react";

/**
 * لوحة موحدة لاختيار نوع الفلتر + الموظفين (multi-select)
 * تظهر خيارات الفئة على اليمين وقائمة الموظفين على اليسار في نافذة واحدة
 */
export default function TeamMemberSelectPanel({
  open,
  users,
  selectedIds,
  onApply,
  onClose,
  teamOptions = [],
  activeOption,
  onSelectOption,
  title = "اختر نوع الفلتر",
}) {
  const [search, setSearch] = useState("");
  const [localSel, setLocalSel] = useState([]);
  const panelRef = useRef(null);

  useEffect(() => {
    if (open) {
      setLocalSel([...(selectedIds || [])]);
      setSearch("");
    }
  }, [open, selectedIds, activeOption]);

  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (panelRef.current && !panelRef.current.contains(e.target)) onClose(); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open, onClose]);

  if (!open) return null;

  const filtered = users.filter(u =>
    (u.full_name || u.email || "").toLowerCase().includes(search.toLowerCase())
  );

  const isAll = localSel.length === 0;
  const allCount = users.length;

  const toggleUser = (id) => {
    setLocalSel(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const selectAll = () => setLocalSel([]);

  // لون أخضر متناسق مع التصميم
  const greenShades = ["#27ae60", "#2e7d32", "#16a34a", "#15803d", "#22c55e", "#10b981"];
  const getAvatarColor = (name) => {
    if (!name) return greenShades[0];
    const sum = (name.charCodeAt(0) || 0) + (name.length || 0);
    return greenShades[sum % greenShades.length];
  };
  const getInitial = (name) => (name ? name.charAt(0) : "؟");

  const activeOpt = teamOptions.find(o => o.key === activeOption);

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/30" dir="rtl">
      <div
        ref={panelRef}
        className="bg-white rounded-2xl shadow-2xl w-[560px] max-w-[95vw] overflow-hidden flex flex-col"
        style={{ maxHeight: "85vh" }}
      >
        {/* ─── رأس اللوحة ─── */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <h3 className="text-sm font-bold text-gray-800">{title}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ─── الجسم: خيارات الفئة + قائمة الموظفين ─── */}
        <div className="flex flex-1 overflow-hidden">
          {/* خيارات الفئة (على اليمين في RTL) */}
          {teamOptions.length > 0 && (
            <div className="w-[180px] shrink-0 border-l border-gray-100 bg-gray-50/50 p-2 overflow-y-auto">
              {teamOptions.map(opt => {
                const Icon = opt.icon;
                const isActive = opt.key === activeOption;
                return (
                  <button
                    key={opt.key}
                    onClick={() => { onSelectOption(opt.key); setLocalSel([]); }}
                    className={`w-full flex items-center gap-2 px-2.5 py-2.5 rounded-lg text-xs font-medium transition-all text-right mb-1 ${
                      isActive
                        ? "bg-teal-100 text-teal-800"
                        : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                      isActive ? "bg-teal-600 text-white" : opt.bgColor + " " + opt.color
                    }`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="flex-1 leading-tight">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* قائمة الموظفين (على اليسار في RTL) */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* بحث */}
            <div className="p-3 border-b border-gray-100">
              <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                <Search className="w-4 h-4 text-gray-400 shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="بحث..."
                  className="flex-1 bg-transparent text-xs outline-none text-right"
                  dir="rtl"
                  autoFocus
                />
                {search && (
                  <button onClick={() => setSearch("")}>
                    <X className="w-3.5 h-3.5 text-gray-400" />
                  </button>
                )}
              </div>
            </div>

            {/* تحديد الكل */}
            <div className="px-3 py-2 border-b border-gray-100">
              <button
                onClick={selectAll}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                  isAll ? "bg-gray-900 text-white" : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                  isAll ? "bg-white border-white" : "border-gray-300"
                }`}>
                  {isAll && <Check className="w-3 h-3 text-gray-900" />}
                </div>
                تحديد الكل
                <span className="text-[10px] opacity-70">({allCount})</span>
              </button>
            </div>

            {/* قائمة المستخدمين */}
            <div className="flex-1 overflow-y-auto p-2 min-h-[160px]">
              {filtered.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-6">لا نتائج</p>
              ) : (
                filtered.map(u => {
                  const name = u.full_name || u.email || "—";
                  const selected = localSel.includes(u.id);
                  const color = getAvatarColor(name);
                  return (
                    <button
                      key={u.id}
                      onClick={() => toggleUser(u.id)}
                      className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-xs text-right transition-all ${
                        selected ? "bg-teal-50" : "hover:bg-gray-50"
                      }`}
                    >
                      <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        selected ? "bg-teal-600 border-teal-600" : "border-gray-300"
                      }`}>
                        {selected && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-bold"
                        style={{ backgroundColor: color }}
                      >
                        {getInitial(name)}
                      </div>
                      <span className={`flex-1 truncate ${selected ? "text-teal-700 font-semibold" : "text-gray-700"}`}>
                        {name}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* ─── زر التطبيق ─── */}
        <div className="p-3 border-t border-gray-100">
          <button
            onClick={() => { onApply(localSel); onClose(); }}
            className="w-full flex items-center justify-center gap-2 bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold py-2.5 rounded-lg transition-all"
          >
            <CheckCheck className="w-4 h-4" />
            تطبيق الفلتر
            {localSel.length > 0 && (
              <span className="bg-white/20 px-1.5 py-0.5 rounded text-[10px]">{localSel.length}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}