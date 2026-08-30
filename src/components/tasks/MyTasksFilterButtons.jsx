import { User, Users, Search, ChevronDown, Check, ListTodo, CalendarCheck } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import ReactDOM from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import { Input } from "@/components/ui/input";

function Portal({ children }) {
  return ReactDOM.createPortal(children, document.body);
}

export default function MyTasksFilterButtons() {
  const location = useLocation();
  const navigate = useNavigate();

  const urlParams = new URLSearchParams(location.search);
  const currentFilter = urlParams.get("myTasksFilter") || null;
  const currentClassification = urlParams.get("classificationFilter") || null;
  const selectedUserIds = (() => {
    const ids = urlParams.get("assignedToUserIds");
    return ids ? ids.split(',') : [];
  })();
  const teamFilterType = urlParams.get("teamFilterType") || null;

  const [teamSearchQuery, setTeamSearchQuery] = useState("");
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [hoveredType, setHoveredType] = useState(null);
  const [showUserSubmenu, setShowUserSubmenu] = useState(false);
  const [submenuPos, setSubmenuPos] = useState({ top: 0, left: 0 });
  const hideSubmenuTimer = useRef(null);

  // التحديد المحلي (قبل التطبيق)
  const [localSelectedIds, setLocalSelectedIds] = useState([]);
  const [localFilterType, setLocalFilterType] = useState(null);

  const teamBtnRef = useRef(null);
  const arrowBtnRef = useRef(null);
  const menuRef = useRef(null);
  const submenuRef = useRef(null);

  // فلتر افتراضي
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    let changed = false;
    if (!params.get("myTasksFilter")) {
      params.set("myTasksFilter", "assigned_to_me");
      changed = true;
    }
    // زامن unreadSubFilter مع myTasksFilter عند التحميل إذا كان commentsFilter نشطاً
    const commentsFilter = params.get("commentsFilter");
    const unreadSubFilter = params.get("unreadSubFilter");
    const myTasksFilter = params.get("myTasksFilter") || "assigned_to_me";
    if ((commentsFilter === "unread" || commentsFilter === "read") && !unreadSubFilter) {
      params.set("unreadSubFilter", myTasksFilter);
      changed = true;
    }
    if (changed) {
      navigate(`${location.pathname}?${params.toString()}`, { replace: true });
    }
  }, []);

  // إغلاق عند الضغط خارج
  useEffect(() => {
    const handler = (e) => {
      const clickedMenu = menuRef.current?.contains(e.target);
      const clickedSubmenu = submenuRef.current?.contains(e.target);
      const clickedBtn = teamBtnRef.current?.contains(e.target) || arrowBtnRef.current?.contains(e.target);
      if (!clickedMenu && !clickedSubmenu && !clickedBtn) {
        setShowContextMenu(false);
        setShowUserSubmenu(false);
        setHoveredType(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-for-filter'],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke('getAllUsers');
        return response.data?.users || [];
      } catch { return []; }
    },
  });

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ['permission-groups-for-filter'],
    queryFn: () => base44.entities.PermissionGroup.list(),
  });

  const { data: currentUser = null } = useQuery({
    queryKey: ['current-user-for-filter'],
    queryFn: () => base44.auth.me(),
  });

  const userPermissions = useMemo(() => {
    if (!currentUser || allUsers.length === 0) return { assigned: false, personal: false, assigned_to: false };
    if (currentUser.role === 'admin') return { assigned: true, personal: true, assigned_to: true };
    const currentUserData = allUsers.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    let assigned = false, personal = false, assigned_to = false;
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (group?.permissions?.view_tasks_created_by_user_assigned) assigned = true;
      if (group?.permissions?.view_tasks_created_by_user_personal) personal = true;
      if (group?.permissions?.view_tasks_assigned_to_user) assigned_to = true;
    }
    return { assigned, personal, assigned_to };
  }, [currentUser, allUsers, permissionGroups]);

  const getUsersForType = useCallback((type) => {
    if (!currentUser || allUsers.length === 0) return [];
    if (currentUser.role === 'admin') return allUsers.filter(u => u.id !== currentUser.id);
    const currentUserData = allUsers.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    const allowedIds = new Set();
    for (const groupId of userGroupIds) {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (!group) continue;
      let ids = [];
      if (type === "assigned") ids = group.allowed_user_ids_for_tasks?.view_tasks_created_by_user_assigned_users || [];
      if (type === "personal") ids = group.allowed_user_ids_for_tasks?.view_tasks_created_by_user_personal_users || [];
      if (type === "assigned_to") ids = group.allowed_user_ids_for_tasks?.view_tasks_assigned_to_user_users || [];
      ids.forEach(id => allowedIds.add(id));
    }
    // إذا لم يُحدد أحد في الصلاحيات = لا يرى أحداً
    if (allowedIds.size === 0) return [];
    return allUsers.filter(u => allowedIds.has(u.id));
  }, [currentUser, allUsers, permissionGroups]);

  const applyFilter = (params) => {
    const url = new URLSearchParams(location.search);
    Object.entries(params).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') url.delete(key);
      else url.set(key, value);
    });
    navigate(`${location.pathname}?${url.toString()}`, { replace: false });
  };

  const handleFilterChange = (filter) => {
    setShowContextMenu(false);
    setShowUserSubmenu(false);
    const params = new URLSearchParams(location.search);
    const commentsFilter = params.get("commentsFilter");
    const shouldSyncSubFilter = commentsFilter === "unread" || commentsFilter === "read";
    if (currentFilter === filter) {
      applyFilter({ myTasksFilter: null, assignedToUserIds: null, teamFilterType: null, ...(shouldSyncSubFilter ? { unreadSubFilter: null } : {}) });
    } else {
      // إذا كان فلتر التعليقات نشطاً (مقروء أو غير مقروء)، نزامن unreadSubFilter
      const subFilterMap = { assigned_to_me: "assigned_to_me", personal: "personal", team: "team" };
      applyFilter({
        myTasksFilter: filter,
        assignedToUserIds: null,
        teamFilterType: null,
        ...(shouldSyncSubFilter ? { unreadSubFilter: subFilterMap[filter] || null } : {}),
      });
    }
  };

  const openMenu = (btnRef) => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuWidth = 260;
    let left = rect.right - menuWidth;
    if (left < 8) left = 8;
    setMenuPos({ top: rect.bottom + 4, left });
    setShowContextMenu(true);
    setShowUserSubmenu(false);
    setHoveredType(null);
    setTeamSearchQuery("");
  };

  const handleTypeHover = (type, itemEl) => {
    if (hideSubmenuTimer.current) clearTimeout(hideSubmenuTimer.current);
    setHoveredType(type);
    setTeamSearchQuery("");
    // تهيئة التحديد المحلي بناءً على الـ URL الحالي
    setLocalSelectedIds(type === teamFilterType ? [...selectedUserIds] : []);
    setLocalFilterType(type);

    const menuRect = menuRef.current?.getBoundingClientRect();
    const itemRect = itemEl.getBoundingClientRect();
    const submenuWidth = 260;
    const topPos = itemRect.top;
    let left = (menuRect?.left ?? itemRect.left) - submenuWidth - 4;
    if (left < 8) left = (menuRect?.right ?? itemRect.right) + 4;
    setSubmenuPos({ top: topPos, left });
    setShowUserSubmenu(true);
  };

  // تحديد/إلغاء تحديد موظف محلياً فقط (بدون تغيير الـ URL)
  const handleToggleUser = (userId) => {
    setLocalSelectedIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  // تطبيق الفلتر على الـ URL
  const handleApplyFilter = () => {
    if (localSelectedIds.length > 0) {
      applyFilter({
        myTasksFilter: "team",
        teamFilterType: localFilterType,
        assignedToUserIds: localSelectedIds.join(','),
      });
    } else {
      applyFilter({ myTasksFilter: "team", assignedToUserIds: null, teamFilterType: null });
    }
    setShowContextMenu(false);
    setShowUserSubmenu(false);
    setHoveredType(null);
  };

  const handleClearSelection = () => {
    setLocalSelectedIds([]);
  };

  const usersForHovered = useMemo(
    () => getUsersForType(hoveredType),
    [hoveredType, getUsersForType]
  );

  const filteredSubmenuUsers = usersForHovered.filter(user =>
    getUserDisplayName(user).toLowerCase().includes(teamSearchQuery.toLowerCase())
  );

  const typeLabels = {
    assigned: "مهام أنشأها المستخدم (أسندها لغيره)",
    personal: "مهام أنشأها المستخدم (شخصية)",
    assigned_to: "مهام أسندت إليه",
  };

  const typeIcons = {
    assigned: <Users className="w-4 h-4 text-blue-500 shrink-0" />,
    personal: <User className="w-4 h-4 text-green-500 shrink-0" />,
    assigned_to: <User className="w-4 h-4 text-purple-500 shrink-0" />,
  };

  const isTeamActive = currentFilter === "team";
  const hasAnyPermission = userPermissions.assigned || userPermissions.personal || userPermissions.assigned_to;

  const menuOptions = [
    userPermissions.assigned && "assigned",
    userPermissions.personal && "personal",
    userPermissions.assigned_to && "assigned_to",
  ].filter(Boolean);

  const displayCount = isTeamActive && selectedUserIds.length > 0 ? selectedUserIds.length : 0;

  const handleClassificationChange = (cls) => {
    const url = new URLSearchParams(location.search);
    if (currentClassification === cls) {
      url.delete("classificationFilter");
    } else {
      url.set("classificationFilter", cls);
    }
    navigate(`${location.pathname}?${url.toString()}`, { replace: false });
  };

  return (
    <>
      <div className="flex items-center gap-2" dir="rtl">
        <div className="flex border rounded-lg overflow-hidden h-10">
          {/* مسندة لي */}
          <button
            onClick={() => handleFilterChange("assigned_to_me")}
            className={`px-3 py-2 text-sm font-medium transition-colors border-l flex items-center gap-1.5 ${
              currentFilter === "assigned_to_me" ? "primary-bg text-white" : "bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            <User className="w-4 h-4" />
            مسندة لي
          </button>

          {/* شخصية */}
          <button
            onClick={() => handleFilterChange("personal")}
            className={`px-3 py-2 text-sm font-medium transition-colors border-l flex items-center gap-1.5 ${
              currentFilter === "personal" ? "primary-bg text-white" : "bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            <User className="w-4 h-4" />
            شخصية
          </button>

          {/* مهام الفريق */}
          <button
            ref={teamBtnRef}
            onClick={() => handleFilterChange("team")}
            onContextMenu={(e) => { e.preventDefault(); openMenu(teamBtnRef); }}
            className={`px-3 py-2 text-sm font-medium transition-colors flex items-center gap-1.5 ${
              isTeamActive ? "primary-bg text-white" : "bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            <Users className="w-4 h-4" />
            مهام الفريق
            {displayCount > 0 && (
              <span className="bg-white text-teal-700 rounded-full text-xs px-1.5 font-bold">
                {displayCount}
              </span>
            )}
          </button>

          {/* سهم */}
          {hasAnyPermission && (
            <button
              ref={arrowBtnRef}
              onClick={() => openMenu(arrowBtnRef)}
              className={`px-2 py-2 text-sm font-medium transition-colors border-r flex items-center ${
                isTeamActive ? "primary-bg text-white" : "bg-white text-gray-500 hover:bg-gray-50"
              }`}
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* فلتر مهمة / اجتماع */}
        <div className="flex border rounded-lg overflow-hidden h-10">
          <button
            onClick={() => handleClassificationChange("task")}
            className={`px-3 py-2 text-sm font-medium transition-colors border-l flex items-center gap-1.5 ${
              currentClassification === "task" ? "primary-bg text-white" : "bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            <ListTodo className="w-4 h-4" />
            مهمة
          </button>
          <button
            onClick={() => handleClassificationChange("meeting")}
            className={`px-3 py-2 text-sm font-medium transition-colors flex items-center gap-1.5 ${
              currentClassification === "meeting" ? "primary-bg text-white" : "bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            اجتماع
          </button>
        </div>
      </div>

      {/* القائمة الرئيسية - Portal */}
      {showContextMenu && (
        <Portal>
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
              {menuOptions.map((type) => (
                <div
                  key={type}
                  onMouseEnter={(e) => handleTypeHover(type, e.currentTarget)}
                  onMouseLeave={() => {
                    hideSubmenuTimer.current = setTimeout(() => {
                      if (!submenuRef.current?.matches(':hover')) {
                        setShowUserSubmenu(false);
                        setHoveredType(null);
                      }
                    }, 200);
                  }}
                  className={`flex items-center gap-2 px-3 py-2.5 cursor-pointer text-sm text-gray-700 ${
                    hoveredType === type ? "bg-teal-50" : "hover:bg-gray-50"
                  }`}
                >
                  {typeIcons[type]}
                  <span className="flex-1 text-right">{typeLabels[type]}</span>
                  <ChevronDown className="w-3 h-3 text-gray-400 -rotate-90" />
                </div>
              ))}
              {menuOptions.length === 0 && (
                <div className="px-3 py-3 text-sm text-gray-400 text-center">لا توجد صلاحيات</div>
              )}
            </div>
          </div>
        </Portal>
      )}

      {/* Submenu الموظفين - Portal */}
      {showUserSubmenu && hoveredType && (
        <Portal>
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
            onMouseEnter={() => {
              if (hideSubmenuTimer.current) clearTimeout(hideSubmenuTimer.current);
            }}
            onMouseLeave={() => {
              hideSubmenuTimer.current = setTimeout(() => {
                // لا نغلق إذا كان المستخدم لا يزال داخل القائمة الرئيسية
              }, 200);
            }}
          >
            {/* Header */}
            <div className="px-3 py-2 border-b bg-gray-50 rounded-t-xl">
              <p className="text-xs font-semibold text-gray-700">{typeLabels[hoveredType]}</p>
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
                  value={teamSearchQuery}
                  onChange={(e) => setTeamSearchQuery(e.target.value)}
                  className="pr-7 h-7 text-xs"
                  autoFocus
                />
              </div>
            </div>

            {/* Select All */}
            {filteredSubmenuUsers.length > 0 && (
              <div
                onMouseDown={(e) => {
                  e.preventDefault();
                  const allIds = filteredSubmenuUsers.map(u => u.id);
                  const allSelected = allIds.every(id => localSelectedIds.includes(id));
                  if (allSelected) {
                    setLocalSelectedIds(prev => prev.filter(id => !allIds.includes(id)));
                  } else {
                    setLocalSelectedIds(prev => [...new Set([...prev, ...allIds])]);
                  }
                }}
                className="flex items-center gap-2 px-3 py-2 cursor-pointer select-none border-b bg-gray-50 hover:bg-gray-100 transition-colors"
              >
                {(() => {
                  const allIds = filteredSubmenuUsers.map(u => u.id);
                  const allSelected = allIds.length > 0 && allIds.every(id => localSelectedIds.includes(id));
                  const someSelected = allIds.some(id => localSelectedIds.includes(id)) && !allSelected;
                  return (
                    <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                      allSelected ? "bg-teal-600 border-teal-600" : someSelected ? "bg-teal-200 border-teal-400" : "border-gray-300 bg-white"
                    }`}>
                      {(allSelected || someSelected) && <Check className="w-3 h-3 text-white" />}
                    </div>
                  );
                })()}
                <span className="text-sm font-medium text-gray-700">تحديد الكل</span>
                <span className="text-xs text-gray-400 mr-auto">({filteredSubmenuUsers.length})</span>
              </div>
            )}

            {/* Users List */}
            <div className="overflow-y-auto py-1" style={{ maxHeight: "220px" }}>
              {filteredSubmenuUsers.length > 0 ? (
                filteredSubmenuUsers.map((user) => {
                  const isSelected = localSelectedIds.includes(user.id);
                  return (
                    <div
                      key={user.id}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleToggleUser(user.id);
                      }}
                      className={`flex items-center gap-2 px-3 py-2 cursor-pointer select-none transition-colors ${
                        isSelected ? "bg-teal-50" : "hover:bg-gray-50"
                      }`}
                    >
                      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? "bg-teal-600 border-teal-600" : "border-gray-300 bg-white"
                      }`}>
                        {isSelected && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <div className="w-6 h-6 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-xs font-bold shrink-0">
                        {getUserDisplayName(user).charAt(0)}
                      </div>
                      <span className="text-sm text-gray-700 truncate flex-1">{getUserDisplayName(user)}</span>
                    </div>
                  );
                })
              ) : (
                <div className="px-3 py-3 text-xs text-gray-400 text-center">لا يوجد موظفون</div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-2 py-2 border-t bg-gray-50 rounded-b-xl flex gap-2">
              {/* زر تطبيق الفلتر */}
              <button
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleApplyFilter();
                }}
                className="flex-1 text-xs bg-teal-600 text-white rounded-lg py-1.5 hover:bg-teal-700 transition-colors font-medium flex items-center justify-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                تطبيق الفلتر
              </button>

              {/* زر إلغاء التحديد */}
              {localSelectedIds.length > 0 && (
                <button
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleClearSelection();
                  }}
                  className="flex-1 text-xs text-red-500 border border-red-200 rounded-lg py-1.5 hover:bg-red-50 transition-colors"
                >
                  إلغاء التحديد
                </button>
              )}
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}