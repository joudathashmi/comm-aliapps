import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { User, Users, Search, ChevronDown, Check } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import { Input } from "@/components/ui/input";

const TYPE_LABELS = {
  assigned:    "مهام أنشأها المستخدم (أسندها لغيره)",
  personal:    "مهام أنشأها المستخدم (شخصية)",
  assigned_to: "مهام أسندت إليه",
};

const TYPE_ICONS = {
  assigned:    <Users className="w-4 h-4 text-blue-500 shrink-0" />,
  personal:    <User  className="w-4 h-4 text-green-500 shrink-0" />,
  assigned_to: <User  className="w-4 h-4 text-purple-500 shrink-0" />,
};

/**
 * منتقي فلتر الفريق (مستقل عن URL)
 * Props:
 *   filterType       : "assigned" | "personal" | "assigned_to" | null
 *   selectedUserIds  : string[]
 *   onChange(filterType, userIds) : callback عند تطبيق الفلتر
 *   currentUser      : كائن المستخدم الحالي
 */
export default function TeamFilterPicker({ filterType, selectedUserIds, onChange, currentUser, usersByType, forceShowAllTypes }) {
  const [showMenu, setShowMenu]           = useState(false);
  const [hoveredType, setHoveredType]     = useState(null);
  const [showSubmenu, setShowSubmenu]     = useState(false);
  const [submenuPos, setSubmenuPos]       = useState({ top: 0, left: 0 });
  const [menuPos, setMenuPos]             = useState({ top: 0, left: 0 });
  const [localSelectedIds, setLocalSelectedIds] = useState([]);
  const [localFilterType, setLocalFilterType]   = useState(null);
  const [searchQuery, setSearchQuery]     = useState("");
  const hideTimer = useRef(null);
  const btnRef    = useRef(null);
  const menuRef   = useRef(null);
  const submenuRef= useRef(null);

  // إذا تمرر usersByType (قوائم جاهزة)، استخدمه بدل الجلب الداخلي
  const hasOverride = !!(usersByType && (usersByType.assigned || usersByType.personal || usersByType.assigned_to));

  const { data: allUsers = [] } = useQuery({
    queryKey: ["all-users-team-picker"],
    queryFn: async () => {
      const res = await base44.functions.invoke("getAllUsers");
      return res.data?.users || [];
    },
    enabled: !hasOverride,
  });

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ["permission-groups-team-picker"],
    queryFn: () => base44.entities.PermissionGroup.list(),
    enabled: !hasOverride,
  });

  // إغلاق عند الضغط خارج
  useEffect(() => {
    const handler = (e) => {
      if (
        !menuRef.current?.contains(e.target) &&
        !submenuRef.current?.contains(e.target) &&
        !btnRef.current?.contains(e.target)
      ) {
        setShowMenu(false);
        setShowSubmenu(false);
        setHoveredType(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // الصلاحيات المتاحة
  const userPermissions = useMemo(() => {
    if (hasOverride) {
      return {
        assigned:    !!(usersByType.assigned && usersByType.assigned.length > 0)    || forceShowAllTypes,
        personal:    !!(usersByType.personal && usersByType.personal.length > 0)    || forceShowAllTypes,
        assigned_to: !!(usersByType.assigned_to && usersByType.assigned_to.length > 0) || forceShowAllTypes,
      };
    }
    if (!currentUser || allUsers.length === 0) return { assigned: false, personal: false, assigned_to: false };
    if (currentUser.role === "admin") return { assigned: true, personal: true, assigned_to: true };
    const userData = allUsers.find(u => u.id === currentUser.id);
    const groupIds = userData?.permission_group_ids || [];
    let assigned = false, personal = false, assigned_to = false;
    for (const gid of groupIds) {
      const g = permissionGroups.find(g => g.id === gid && g.is_active);
      if (g?.permissions?.view_tasks_created_by_user_assigned)  assigned    = true;
      if (g?.permissions?.view_tasks_created_by_user_personal)  personal    = true;
      if (g?.permissions?.view_tasks_assigned_to_user)          assigned_to = true;
    }
    return { assigned, personal, assigned_to };
  }, [hasOverride, usersByType, forceShowAllTypes, currentUser, allUsers, permissionGroups]);

  // المستخدمون المسموح بهم لكل نوع
  const getUsersForType = useCallback((type) => {
    if (hasOverride) {
      return usersByType[type] || [];
    }
    if (!currentUser || allUsers.length === 0) return [];
    if (currentUser.role === "admin") return allUsers.filter(u => u.id !== currentUser.id);
    const userData = allUsers.find(u => u.id === currentUser.id);
    const groupIds = userData?.permission_group_ids || [];
    const allowed = new Set();
    for (const gid of groupIds) {
      const g = permissionGroups.find(g => g.id === gid && g.is_active);
      if (!g) continue;
      let ids = [];
      if (type === "assigned")    ids = g.allowed_user_ids_for_tasks?.view_tasks_created_by_user_assigned_users || [];
      if (type === "personal")    ids = g.allowed_user_ids_for_tasks?.view_tasks_created_by_user_personal_users || [];
      if (type === "assigned_to") ids = g.allowed_user_ids_for_tasks?.view_tasks_assigned_to_user_users || [];
      ids.forEach(id => allowed.add(id));
    }
    if (allowed.size === 0) return [];
    return allUsers.filter(u => allowed.has(u.id));
  }, [hasOverride, usersByType, currentUser, allUsers, permissionGroups]);

  const menuOptions = [
    userPermissions.assigned    && "assigned",
    userPermissions.personal    && "personal",
    userPermissions.assigned_to && "assigned_to",
  ].filter(Boolean);

  const openMenu = () => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuWidth = 260;
    let left = rect.right - menuWidth;
    if (left < 8) left = 8;
    setMenuPos({ top: rect.bottom + 4, left });
    setShowMenu(true);
    setShowSubmenu(false);
    setHoveredType(null);
    setSearchQuery("");
  };

  const handleTypeHover = (type, el) => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    setHoveredType(type);
    setSearchQuery("");
    setLocalSelectedIds(type === filterType ? [...selectedUserIds] : []);
    setLocalFilterType(type);

    const menuRect = menuRef.current?.getBoundingClientRect();
    const itemRect = el.getBoundingClientRect();
    const submenuWidth = 280;
    const topPos = itemRect.top;
    let left = (menuRect?.left ?? itemRect.left) - submenuWidth - 4;
    if (left < 8) left = (menuRect?.right ?? itemRect.right) + 4;
    setSubmenuPos({ top: topPos, left });
    setShowSubmenu(true);
  };

  const usersForType = useMemo(() => getUsersForType(hoveredType), [hoveredType, getUsersForType]);
  const filteredUsers = usersForType.filter(u =>
    getUserDisplayName(u).toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleToggleUser = (uid) => {
    setLocalSelectedIds(prev => prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]);
  };

  const handleApply = () => {
    onChange(localFilterType, localSelectedIds);
    setShowMenu(false);
    setShowSubmenu(false);
    setHoveredType(null);
  };

  // الأنواع التي لا تتطلب اختيار مستخدم فرعي (تُطبّق مباشرة)
  const DIRECT_APPLY_TYPES = ["personal"];

  const handleTypeClick = (type) => {
    if (DIRECT_APPLY_TYPES.includes(type)) {
      onChange(type, []);
      setShowMenu(false);
      setShowSubmenu(false);
      setHoveredType(null);
    }
  };

  // تسمية زر الفريق
  const activeLabelShort = filterType ? TYPE_LABELS[filterType]?.split("(")[0].trim() : null;

  return (
    <>
      <button
        ref={btnRef}
        onClick={openMenu}
        className={`w-full flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-semibold transition-all ${
          filterType ? "bg-gray-900 text-white shadow" : "text-gray-600 hover:bg-gray-200"
        }`}
      >
        <Users className="w-3.5 h-3.5 shrink-0" />
        {activeLabelShort || "مهام الفريق"}
        {selectedUserIds.length > 0 && (
          <span className="bg-white text-gray-900 rounded-full text-[10px] px-1.5 font-bold">
            {selectedUserIds.length}
          </span>
        )}
        <ChevronDown className="w-3 h-3" />
      </button>

      {/* القائمة الرئيسية */}
      {showMenu && (
        <div
          ref={menuRef}
          dir="rtl"
          style={{ position: "fixed", top: menuPos.top, left: menuPos.left, zIndex: 99999, minWidth: "260px" }}
          className="bg-white border border-gray-200 rounded-xl shadow-2xl"
        >
          <div className="px-3 py-2 border-b bg-gray-50 rounded-t-xl">
            <p className="text-xs font-semibold text-gray-500">اختر نوع الفلتر</p>
          </div>
          <div className="py-1">
            {menuOptions.map((type) => {
              const isDirect = DIRECT_APPLY_TYPES.includes(type);
              return (
              <div
                key={type}
                onClick={() => isDirect && handleTypeClick(type)}
                onMouseEnter={(e) => !isDirect && handleTypeHover(type, e.currentTarget)}
                onMouseLeave={() => {
                  if (isDirect) return;
                  hideTimer.current = setTimeout(() => {
                    if (!submenuRef.current?.matches(":hover")) {
                      setShowSubmenu(false);
                      setHoveredType(null);
                    }
                  }, 200);
                }}
                className={`flex items-center gap-2 px-3 py-2.5 cursor-pointer text-sm text-gray-700 ${
                  hoveredType === type ? "bg-teal-50" : "hover:bg-gray-50"
                }`}
              >
                {TYPE_ICONS[type]}
                <span className="flex-1 text-right">{TYPE_LABELS[type]}</span>
                {!isDirect && <ChevronDown className="w-3 h-3 text-gray-400 -rotate-90" />}
              </div>
              );
            })}
            {menuOptions.length === 0 && (
              <div className="px-3 py-3 text-sm text-gray-400 text-center">لا توجد صلاحيات</div>
            )}
          </div>
        </div>
      )}

      {/* Submenu الموظفين */}
      {showSubmenu && hoveredType && (
        <div
          ref={submenuRef}
          dir="rtl"
          style={{
            position: "fixed",
            top: submenuPos.top,
            left: submenuPos.left,
            zIndex: 100000,
            width: "280px",
            maxHeight: `calc(100vh - ${submenuPos.top}px - 8px)`,
          }}
          className="bg-white border border-gray-200 rounded-xl shadow-2xl flex flex-col"
          onMouseEnter={() => { if (hideTimer.current) clearTimeout(hideTimer.current); }}
        >
          {/* Header */}
          <div className="px-3 py-2 border-b bg-gray-50 rounded-t-xl">
            <p className="text-xs font-semibold text-gray-700">{TYPE_LABELS[hoveredType]}</p>
            {localSelectedIds.length > 0 && (
              <p className="text-xs text-teal-600">{localSelectedIds.length} محدد</p>
            )}
          </div>

          {/* Search */}
          <div className="px-2 py-2 border-b">
            <div className="relative">
              <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <Input
                placeholder="بحث..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pr-7 h-7 text-xs"
                autoFocus
              />
            </div>
          </div>

          {/* Select All */}
          {filteredUsers.length > 0 && (
            <div
              onMouseDown={(e) => {
                e.preventDefault();
                const allIds = filteredUsers.map(u => u.id);
                const allSel = allIds.every(id => localSelectedIds.includes(id));
                if (allSel) setLocalSelectedIds(prev => prev.filter(id => !allIds.includes(id)));
                else        setLocalSelectedIds(prev => [...new Set([...prev, ...allIds])]);
              }}
              className="flex items-center gap-2 px-3 py-2 cursor-pointer select-none border-b bg-gray-50 hover:bg-gray-100 transition-colors"
            >
              {(() => {
                const allIds = filteredUsers.map(u => u.id);
                const allSel  = allIds.length > 0 && allIds.every(id => localSelectedIds.includes(id));
                const someSel = allIds.some(id => localSelectedIds.includes(id)) && !allSel;
                return (
                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                    allSel ? "bg-teal-600 border-teal-600" : someSel ? "bg-teal-200 border-teal-400" : "border-gray-300 bg-white"
                  }`}>
                    {(allSel || someSel) && <Check className="w-3 h-3 text-white" />}
                  </div>
                );
              })()}
              <span className="text-sm font-medium text-gray-700">تحديد الكل</span>
              <span className="text-xs text-gray-400 mr-auto">({filteredUsers.length})</span>
            </div>
          )}

          {/* Users List */}
          <div className="overflow-y-auto py-1" style={{ maxHeight: "220px" }}>
            {filteredUsers.length > 0 ? filteredUsers.map((user) => {
              const isSel = localSelectedIds.includes(user.id);
              return (
                <div
                  key={user.id}
                  onMouseDown={(e) => { e.preventDefault(); handleToggleUser(user.id); }}
                  className={`flex items-center gap-2 px-3 py-2 cursor-pointer select-none transition-colors ${isSel ? "bg-teal-50" : "hover:bg-gray-50"}`}
                >
                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${isSel ? "bg-teal-600 border-teal-600" : "border-gray-300 bg-white"}`}>
                    {isSel && <Check className="w-3 h-3 text-white" />}
                  </div>
                  <div className="w-6 h-6 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-xs font-bold shrink-0">
                    {getUserDisplayName(user).charAt(0)}
                  </div>
                  <span className="text-sm text-gray-700 truncate flex-1">{getUserDisplayName(user)}</span>
                </div>
              );
            }) : (
              <div className="px-3 py-3 text-xs text-gray-400 text-center">لا يوجد موظفون</div>
            )}
          </div>

          {/* Footer */}
          <div className="px-2 py-2 border-t bg-gray-50 rounded-b-xl flex gap-2">
            <button
              onMouseDown={(e) => { e.preventDefault(); handleApply(); }}
              className="flex-1 text-xs bg-teal-600 text-white rounded-lg py-1.5 hover:bg-teal-700 transition-colors font-medium flex items-center justify-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              تطبيق الفلتر
            </button>
            {localSelectedIds.length > 0 && (
              <button
                onMouseDown={(e) => { e.preventDefault(); setLocalSelectedIds([]); }}
                className="flex-1 text-xs text-red-500 border border-red-200 rounded-lg py-1.5 hover:bg-red-50 transition-colors"
              >
                إلغاء التحديد
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}