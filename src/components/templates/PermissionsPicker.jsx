import React from "react";
import { Search, Check } from "lucide-react";

/**
 * منتقي المستخدمين للصلاحيات (عرض / تنزيل / إدارة)
 * يسمح بتعيين الصلاحيات يدوياً لكل مستخدم مع خيارات تحديد الكل.
 */
export default function PermissionsPicker({ users = [], value = {}, onChange, readOnly = false }) {
  // value: { view: [ids], download: [ids], manage: [ids] }
  const { view = [], download = [], manage = [] } = value;
  const [localSearch, setLocalSearch] = React.useState("");
  const search = readOnly ? localSearch : (value._search || "");

  const PERMS = [["view", "عرض"], ["download", "تنزيل"], ["manage", "إدارة"]];

  const filteredUsers = React.useMemo(() => {
    const q = (search || "").toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const dn = u.display_name || u.full_name || "";
      return dn.toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q);
    });
  }, [users, search]);

  const toggle = (perm, id) => {
    if (readOnly) return;
    const list = value[perm] || [];
    const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
    onChange({ ...value, [perm]: next });
  };

  const has = (perm, id) => (value[perm] || []).includes(id);

  // تحديد الكل عمودياً (لكل عمود صلاحية)
  const isColumnAll = (perm) =>
    filteredUsers.length > 0 && filteredUsers.every((u) => (value[perm] || []).includes(u.id));

  const isColumnSome = (perm) => filteredUsers.some((u) => (value[perm] || []).includes(u.id));

  const toggleColumn = (perm) => {
    if (readOnly) return;
    const current = value[perm] || [];
    const allOn = filteredUsers.every((u) => current.includes(u.id));
    const next = allOn
      ? current.filter((id) => !filteredUsers.some((u) => u.id === id))
      : Array.from(new Set([...current, ...filteredUsers.map((u) => u.id)]));
    onChange({ ...value, [perm]: next });
  };

  // تحديد الكل أفقياً (لكل مستخدم - كل الصلاحيات)
  const isRowAll = (userId) => PERMS.every(([perm]) => (value[perm] || []).includes(userId));
  const isRowSome = (userId) => PERMS.some(([perm]) => (value[perm] || []).includes(userId));

  const toggleRow = (userId) => {
    if (readOnly) return;
    const allOn = isRowAll(userId);
    const next = {};
    PERMS.forEach(([perm]) => {
      const list = value[perm] || [];
      next[perm] = allOn ? list.filter((x) => x !== userId) : Array.from(new Set([...list, userId]));
    });
    onChange({ ...value, ...next });
  };

  // تحديد الكل (كل الأعمدة وكل الصفوف)
  const isAllAll = () =>
    filteredUsers.length > 0 &&
    filteredUsers.every((u) => PERMS.every(([perm]) => (value[perm] || []).includes(u.id)));

  const isAllSome = () => filteredUsers.some((u) => PERMS.some(([perm]) => (value[perm] || []).includes(u.id)));

  const toggleAll = () => {
    if (readOnly) return;
    const allOn = isAllAll();
    const next = {};
    PERMS.forEach(([perm]) => {
      const list = value[perm] || [];
      next[perm] = allOn
        ? list.filter((id) => !filteredUsers.some((u) => u.id === id))
        : Array.from(new Set([...list, ...filteredUsers.map((u) => u.id)]));
    });
    onChange({ ...value, ...next });
  };

  const renderCheckbox = (checked, indeterminate = false, size = "w-4 h-4") =>
    checked ? (
      <span className={`${size} rounded bg-green-500 flex items-center justify-center`}>
        <Check className="w-3 h-3 text-white" />
      </span>
    ) : indeterminate ? (
      <span className={`${size} rounded border border-gray-300 bg-gray-200 flex items-center justify-center`}>
        <span className="w-2 h-0.5 bg-gray-500 rounded" />
      </span>
    ) : (
      <span className={`${size} rounded border border-gray-300`} />
    );

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden" dir="rtl">
      {/* رأس الجدول مع خيارات تحديد الكل */}
      <div className="grid grid-cols-[1fr_70px_70px_70px_70px] bg-gray-50 border-b border-gray-200">
        <div className="px-3 py-2 text-sm font-semibold text-gray-700 text-center border-l border-gray-200">
          المستخدم
        </div>
        <button
          type="button"
          onClick={toggleAll}
          disabled={readOnly}
          className={`flex flex-col items-center justify-center gap-1 px-2 py-1.5 text-sm font-semibold text-gray-700 border-l border-gray-200 ${
            readOnly ? "cursor-default" : "hover:bg-gray-100 cursor-pointer"
          }`}
          title="تحديد الكل (كل الأعمدة وكل الصفوف)"
        >
          <span>الكل</span>
          {!readOnly && renderCheckbox(isAllAll(), isAllSome() && !isAllAll(), "w-4 h-4")}
        </button>
        {PERMS.map(([perm, label], idx) => (
          <button
            key={perm}
            type="button"
            onClick={() => toggleColumn(perm)}
            disabled={readOnly}
            className={`flex flex-col items-center justify-center gap-1 px-2 py-1.5 text-sm font-semibold text-gray-700 border-l border-gray-200 ${
              readOnly ? "cursor-default" : "hover:bg-gray-100 cursor-pointer"
            }`}
            title={`تحديد الكل: ${label}`}
          >
            <span>{label}</span>
            {!readOnly && renderCheckbox(isColumnAll(perm), isColumnSome(perm) && !isColumnAll(perm), "w-4 h-4")}
          </button>
        ))}
      </div>

      {/* البحث */}
      <div className="p-2 border-b border-gray-200 bg-white">
        <div className="relative">
          <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="بحث عن مستخدم..."
            className="w-full pr-8 pl-3 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:border-blue-400"
            value={search}
            onChange={(e) => (readOnly ? setLocalSearch(e.target.value) : onChange({ ...value, _search: e.target.value }))}
          />
        </div>
      </div>

      {/* قائمة المستخدمين */}
      <div className="max-h-64 overflow-y-auto">
        {users.length === 0 && (
          <div className="text-center text-gray-400 py-6 text-sm">لا يوجد مستخدمون</div>
        )}
        {filteredUsers.map((u) => (
          <div
            key={u.id}
            className="grid grid-cols-[1fr_70px_70px_70px_70px] border-b border-gray-100 hover:bg-gray-50"
          >
            <div className="px-3 py-2 text-sm text-gray-800 flex items-center gap-2 border-l border-gray-100">
              <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-600 shrink-0">
                {(u.display_name || u.full_name || u.email || "؟").charAt(0)}
              </div>
              <div className="min-w-0">
                <p className="truncate">{u.display_name || u.full_name || "بدون اسم"}</p>
                <p className="text-xs text-gray-400 truncate">{u.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleRow(u.id)}
              disabled={readOnly}
              className={`flex items-center justify-center transition-colors border-l border-gray-100 ${
                isRowAll(u.id) ? "bg-green-50 hover:bg-green-100" : isRowSome(u.id) ? "bg-gray-50 hover:bg-gray-100" : readOnly ? "" : "hover:bg-gray-50"
              } ${readOnly ? "cursor-default" : "cursor-pointer"}`}
              title="تحديد كل الصلاحيات لهذا المستخدم"
            >
              {renderCheckbox(isRowAll(u.id), isRowSome(u.id) && !isRowAll(u.id), "w-4 h-4")}
            </button>
            {PERMS.map(([perm, label]) => (
              <button
                key={perm}
                type="button"
                onClick={() => toggle(perm, u.id)}
                disabled={readOnly}
                className={`flex items-center justify-center border-l border-gray-100 transition-colors ${
                  has(perm, u.id) ? "bg-green-50 hover:bg-green-100" : readOnly ? "" : "hover:bg-gray-50"
                } ${readOnly ? "cursor-default" : "cursor-pointer"}`}
                title={label}
              >
                {renderCheckbox(has(perm, u.id), false, "w-4 h-4")}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}