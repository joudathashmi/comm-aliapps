import React, { useMemo, useState, useEffect, useRef } from "react";
import { Building2, X, ChevronDown, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

// الحد الأقصى لعدد الصفوف المعروضة دفعة واحدة (بدون بحث) لتسريع فتح القائمة
const MAX_VISIBLE_WITHOUT_SEARCH = 100;

export default function AssigneesList({
  assigneeIds,
  users,
  companies,
  isViewMode,
  taskCategory,
  taskType,
  onToggleAssignee,
}) {
  const isIndividual = !taskType || taskType === "individual";
  const [searchQuery, setSearchQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  // خرائط بحث سريعة O(1) بدلاً من find في كل صف
  const companyMap = useMemo(() => {
    const m = new Map();
    (companies || []).forEach((c) => m.set(c.id, c));
    return m;
  }, [companies]);

  const usersById = useMemo(() => {
    const m = new Map();
    (users || []).forEach((u) => m.set(u.id, u));
    return m;
  }, [users]);

  // نسخة محسّنة من قائمة المستخدمين مع شركاتهم مسبقة الحساب
  const usersWithCompanies = useMemo(() => {
    return (users || []).map((u) => ({
      ...u,
      _companies: (u.company_ids || []).map((cId) => companyMap.get(cId)).filter(Boolean),
    }));
  }, [users, companyMap]);

  const filteredUsers = useMemo(() => {
    if (!searchQuery.trim()) return usersWithCompanies;
    const query = searchQuery.toLowerCase();
    return usersWithCompanies.filter(
      (user) =>
        (user.display_name || "").toLowerCase().includes(query) ||
        (user.email || "").toLowerCase().includes(query)
    );
  }, [searchQuery, usersWithCompanies]);

  // تحديد عدد الصفوف المعروضة (حتى لا يُعاد رسم مئات الصفوف عند الفتح)
  const visibleUsers = useMemo(() => {
    if (!searchQuery.trim() && filteredUsers.length > MAX_VISIBLE_WITHOUT_SEARCH) {
      return filteredUsers.slice(0, MAX_VISIBLE_WITHOUT_SEARCH);
    }
    return filteredUsers;
  }, [filteredUsers, searchQuery]);

  const hiddenCount = filteredUsers.length - visibleUsers.length;

  const renderUserRow = (user) => {
    const userCompanies = user._companies || [];
    const isSelected = assigneeIds.includes(user.id);
    return (
      <div
        key={user.id}
        className={`flex items-center gap-2 px-3 py-2 transition-colors ${
          isSelected ? "bg-teal-50" :
          (isIndividual && assigneeIds.length > 0 && !isSelected) ? "opacity-40 cursor-not-allowed" : "hover:bg-gray-50 cursor-pointer"
        }`}
        onClick={() => {
          if (isIndividual && assigneeIds.length > 0 && !isSelected) return;
          onToggleAssignee(user.id);
        }}
      >
        <Checkbox
          checked={isSelected}
          onCheckedChange={() => {
            if (isIndividual && assigneeIds.length > 0 && !isSelected) return;
            onToggleAssignee(user.id);
          }}
          className="rounded"
          disabled={isIndividual && assigneeIds.length > 0 && !isSelected}
        />
        {user.profile_image ? (
          <img
            src={user.profile_image}
            alt={user.display_name || user.email}
            className="w-6 h-6 rounded-full object-cover border border-gray-200 shrink-0"
          />
        ) : (
          <div className="w-6 h-6 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-xs font-medium shrink-0">
            {(user.display_name || user.email || "؟").charAt(0)}
          </div>
        )}
        <div className="flex-1 flex items-center gap-1">
          <span className="text-sm">{user.display_name || user.email}</span>
          {userCompanies.length > 0 && (
            <div className="flex items-center gap-0.5">
              {userCompanies.map((company) => (
                <div
                  key={company.id}
                  title={company.company_name}
                >
                  {company.logo_url ? (
                    <img
                      src={company.logo_url}
                      alt={company.company_name}
                      className="w-4 h-4 rounded-full object-cover"
                    />
                  ) : (
                    <Building2 className="w-3 h-3 text-green-600" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderSelectedChip = (id) => {
    const user = usersById.get(id);
    const userCompanies = (user?.company_ids || []).map((cId) => companyMap.get(cId)).filter(Boolean);
    return (
      <div
        key={id}
        className="flex items-center gap-1.5 bg-white px-2 py-1 rounded border border-teal-200"
      >
        {user?.profile_image ? (
          <img
            src={user.profile_image}
            alt={user?.display_name || user?.email}
            className="w-6 h-6 rounded-full object-cover"
            style={{ minWidth: "24px", minHeight: "24px" }}
          />
        ) : (
          <div className="w-6 h-6 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-xs font-medium">
            {(user?.display_name || user?.email || "؟").charAt(0)}
          </div>
        )}
        <div className="flex items-center gap-1 flex-1">
          <span className="text-sm">{user?.display_name || user?.email}</span>
          {userCompanies.length > 0 && (
            <div className="flex items-center gap-0.5">
              {userCompanies.map((company) => (
                <div key={company.id} title={company.company_name}>
                  {company.logo_url ? (
                    <img
                      src={company.logo_url}
                      alt={company.company_name}
                      className="w-4 h-4 rounded-full object-cover"
                    />
                  ) : (
                    <Building2 className="w-3 h-3 text-green-600" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <Badge variant="outline" className="text-xs bg-teal-50 text-teal-700 border-teal-300 shrink-0">
          <Users className="w-3 h-3 ml-1" />
          مسند إليه
        </Badge>
        <button
          onClick={() => onToggleAssignee(id)}
          disabled={(taskCategory || "assigned") === "personal"}
          className="hover:text-red-600 disabled:opacity-50"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  };

  if (isViewMode) {
    return (
      <div className="space-y-2">
        {assigneeIds.length === 0 ? (
          <p className="text-gray-400 text-sm">لا يوجد</p>
        ) : (
          assigneeIds.map((id) => {
            const user = usersById.get(id);
            const userCompanies = (user?.company_ids || [])
              .map((cId) => companyMap.get(cId))
              .filter(Boolean);
            return (
              <div key={id} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                {user?.profile_image ? (
                  <img
                    src={user.profile_image}
                    alt={user?.display_name || user?.email}
                    className="w-8 h-8 rounded-full object-cover border border-gray-200 shrink-0"
                    style={{ minWidth: "32px", minHeight: "32px" }}
                  />
                ) : (
                  <div
                    className="w-8 h-8 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-sm font-medium shrink-0"
                    style={{ minWidth: "32px", minHeight: "32px" }}
                  >
                    {(user?.display_name || user?.email || "؟").charAt(0)}
                  </div>
                )}
                <div className="flex items-center gap-1">
                  <span className="text-sm">{user?.display_name || user?.email}</span>
                  {userCompanies.length > 0 && (
                    <div className="flex items-center gap-1 mr-1">
                      {userCompanies.map((company) => (
                        <div key={company.id} title={company.company_name}>
                          {company.logo_url ? (
                            <img
                              src={company.logo_url}
                              alt={company.company_name}
                              className="w-5 h-5 rounded-full object-cover"
                            />
                          ) : (
                            <Building2 className="w-3.5 h-3.5 text-green-600" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {(taskCategory || "assigned") === "personal" && (
        <p className="text-xs text-purple-500 bg-purple-50 p-2 rounded border border-purple-200">
          المهمة الشخصية تُسند لك تلقائياً ولا يمكن تغيير المكلف
        </p>
      )}
      {(taskCategory || "assigned") === "assigned" && isIndividual && (
        <p className="text-xs text-teal-600 bg-teal-50 p-2 rounded border border-teal-200">
          المهمة الفردية تقتصر على موظف واحد فقط
        </p>
      )}

      {/* Selected Assignees Display */}
      {assigneeIds.length > 0 && (
        <div className="flex flex-wrap gap-2 p-2 bg-teal-50 rounded border border-teal-200">
          {assigneeIds.map(renderSelectedChip)}
        </div>
      )}

      {/* Dropdown Menu */}
      <div className="relative" ref={dropdownRef}>
        <Button
          variant="outline"
          className="w-full justify-between h-auto min-h-10"
          disabled={(taskCategory || "assigned") === "personal"}
          onClick={() => setIsOpen(!isOpen)}
        >
          <span className="text-gray-500">اختر المسندين...</span>
          <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </Button>

        {isOpen && (
          <div className="absolute top-full right-0 left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
            <div className="p-2 border-b">
              <Input
                placeholder="ابحث عن موظف..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8"
                autoFocus
              />
            </div>
            <div className="max-h-64 overflow-y-auto">
              {visibleUsers.length === 0 ? (
                <div className="p-3 text-center text-sm text-gray-500">
                  لا توجد نتائج
                </div>
              ) : (
                visibleUsers.map(renderUserRow)
              )}
              {hiddenCount > 0 && (
                <div className="p-2 text-center text-xs text-gray-500 border-t">
                  اكتب في البحث لعرض {filteredUsers.length - MAX_VISIBLE_WITHOUT_SEARCH} موظف آخر
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}