import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { X, Search, Building2, Users, ChevronDown } from "lucide-react";
import { getUserDisplayName } from "@/components/utils/userHelpers";

export default function TasksInputPermissions({ formData, setFormData }) {
  const [searchStates, setSearchStates] = React.useState({});

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-for-tasks'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getAllUsers');
      return response.data?.users || [];
    },
  });

  const { data: allCompanies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.filter({ is_active: true }),
  });

  const getFilteredUsers = (searchKey, sourceUsers = null) => {
    const pool = sourceUsers || allUsers;
    const search = searchStates[searchKey]?.toLowerCase() || "";
    if (!search) return pool;
    return pool.filter(u => {
      const displayName = getUserDisplayName(u).toLowerCase();
      const email = u.email?.toLowerCase() || '';
      const employeeNumber = u.employee_number?.toLowerCase() || '';
      return displayName.includes(search) || email.includes(search) || employeeNumber.includes(search);
    });
  };

  const toggleUserPermission = (userIdsKey, userId) => {
    const currentIds = formData.allowed_user_ids_for_tasks?.[userIdsKey] || [];
    const isSelected = currentIds.includes(userId);
    setFormData(prev => ({
      ...prev,
      allowed_user_ids_for_tasks: {
        ...prev.allowed_user_ids_for_tasks,
        [userIdsKey]: isSelected ? currentIds.filter(id => id !== userId) : [...currentIds, userId]
      }
    }));
  };

  const removeUserPermission = (userIdsKey, userId) => {
    const currentIds = formData.allowed_user_ids_for_tasks?.[userIdsKey] || [];
    setFormData(prev => ({
      ...prev,
      allowed_user_ids_for_tasks: {
        ...prev.allowed_user_ids_for_tasks,
        [userIdsKey]: currentIds.filter(id => id !== userId)
      }
    }));
  };

  // مكوّن اختيار الموظفين المدمج
  const UserSelector = ({ userIdsKey, permissionKey, sourceUsers = null, onTogglePermission }) => {
    const pool = sourceUsers || allUsers;
    const selectedUserIds = formData.allowed_user_ids_for_tasks?.[userIdsKey] || [];
    const selectedUsers = pool.filter(u => selectedUserIds.includes(u.id));
    const filteredUsers = getFilteredUsers(userIdsKey, pool);
    const isEnabled = formData.permissions?.[permissionKey] === true;

    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Switch
            checked={isEnabled}
            onCheckedChange={onTogglePermission}
          />
          <span className="text-sm text-gray-600">{isEnabled ? "مفعّل" : "غير مفعّل"}</span>
        </div>

        {isEnabled && (
          <div className="space-y-2">
            {selectedUsers.length > 0 && (
              <div className="flex flex-wrap gap-1 p-2 bg-gray-50 border rounded">
                {selectedUsers.map(user => (
                  <Badge key={user.id} variant="outline" className="gap-1 bg-white cursor-pointer hover:bg-red-50 text-xs"
                    onClick={() => removeUserPermission(userIdsKey, user.id)}>
                    {user.employee_number ? `${user.employee_number} - ` : ""}{getUserDisplayName(user)}
                    <X className="w-2.5 h-2.5 text-red-500" />
                  </Badge>
                ))}
              </div>
            )}

            <div className="flex gap-2 items-center">
              <div className="relative flex-1">
                <Search className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 w-3.5 h-3.5" />
                <Input
                  placeholder="ابحث..."
                  value={searchStates[userIdsKey] || ""}
                  onChange={(e) => setSearchStates(prev => ({ ...prev, [userIdsKey]: e.target.value }))}
                  className="pr-7 h-7 text-xs"
                />
              </div>
              <Button variant="ghost" size="sm" className="h-7 text-xs text-green-600 hover:bg-green-50 px-2"
                onClick={() => setFormData(prev => ({
                  ...prev,
                  allowed_user_ids_for_tasks: { ...prev.allowed_user_ids_for_tasks, [userIdsKey]: filteredUsers.map(u => u.id) }
                }))}>
                تحديد الكل
              </Button>
              {selectedUserIds.length > 0 && (
                <Button variant="ghost" size="sm" className="h-7 text-xs text-red-600 hover:bg-red-50 px-2"
                  onClick={() => setFormData(prev => ({
                    ...prev,
                    allowed_user_ids_for_tasks: { ...prev.allowed_user_ids_for_tasks, [userIdsKey]: [] }
                  }))}>
                  إلغاء الكل
                </Button>
              )}
            </div>

            <div className="border rounded max-h-48 overflow-y-auto">
              {filteredUsers.length === 0 ? (
                <div className="p-3 text-center text-gray-400 text-xs">
                  {pool.length === 0 ? "يجب تحديد موظفين في الصلاحية الأولى أولاً" : "لا توجد نتائج"}
                </div>
              ) : (
                <div className="divide-y">
                  {filteredUsers.map(user => {
                    const isSelected = selectedUserIds.includes(user.id);
                    return (
                      <div key={user.id} onClick={() => toggleUserPermission(userIdsKey, user.id)}
                        className={`flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-50 transition-colors ${isSelected ? "bg-blue-50" : ""}`}>
                        <input type="checkbox" checked={isSelected} onChange={() => {}} className="w-3.5 h-3.5 cursor-pointer" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-gray-900 truncate">
                            {user.employee_number ? `${user.employee_number} - ` : ""}{getUserDisplayName(user)}
                          </p>
                          <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
                        </div>
                        {user.role === 'admin' && <Badge variant="outline" className="text-[10px] px-1">أدمن</Badge>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="text-xs text-gray-500">
              تم تحديد {selectedUserIds.length} من {filteredUsers.length} موظف
            </div>
          </div>
        )}
      </div>
    );
  };

  // ---- صلاحيتا الإسناد ----
  // الشركات المختارة في الصلاحية الأولى
  const selectedTaskCompanyIds = formData.allowed_user_ids_for_tasks?.allowed_task_company_ids || [];
  // موظفو الشركات المختارة فقط
  const usersInSelectedTaskCompanies = React.useMemo(() => {
    if (selectedTaskCompanyIds.length === 0) return [];
    return allUsers.filter(u =>
      (u.company_ids || []).some(cId => selectedTaskCompanyIds.includes(cId))
    );
  }, [allUsers, selectedTaskCompanyIds]);

  const toggleTaskCompany = (companyId) => {
    const current = formData.allowed_user_ids_for_tasks?.allowed_task_company_ids || [];
    const isSelected = current.includes(companyId);
    const newIds = isSelected ? current.filter(id => id !== companyId) : [...current, companyId];
    // عند إزالة شركة، أزل موظفيها من القائمة الثانية أيضاً
    const removedCompanyUsers = isSelected
      ? allUsers.filter(u => (u.company_ids || []).includes(companyId) &&
          !(u.company_ids || []).some(c => c !== companyId && newIds.includes(c))).map(u => u.id)
      : [];
    const currentAssignees = formData.allowed_user_ids_for_tasks?.allowed_task_assignee_ids || [];
    setFormData(prev => ({
      ...prev,
      allowed_user_ids_for_tasks: {
        ...prev.allowed_user_ids_for_tasks,
        allowed_task_company_ids: newIds,
        allowed_task_assignee_ids: isSelected
          ? currentAssignees.filter(id => !removedCompanyUsers.includes(id))
          : currentAssignees,
      }
    }));
  };

  const toggleTaskAssignee = (userId) => {
    const current = formData.allowed_user_ids_for_tasks?.allowed_task_assignee_ids || [];
    const isSelected = current.includes(userId);
    setFormData(prev => ({
      ...prev,
      allowed_user_ids_for_tasks: {
        ...prev.allowed_user_ids_for_tasks,
        allowed_task_assignee_ids: isSelected ? current.filter(id => id !== userId) : [...current, userId],
      }
    }));
  };

  // ---- باقي الصلاحيات ----
  const primaryWorkloadEnabled = formData.permissions?.view_workload_for_employees === true;
  // الصلاحية الثانية تعتمد على الموظفين المختارين في الأولى
  const workloadSelectedUsers = allUsers.filter(u =>
    (formData.allowed_user_ids_for_tasks?.view_workload_for_employees_users || []).includes(u.id)
  );

  const permissions = [
    {
      key: "view_tasks_created_by_user_assigned",
      userIdsKey: "view_tasks_created_by_user_assigned_users",
      title: "مهام أنشأها المستخدم (أسندها لغيره)",
      description: "حدد الموظفين الذين تريد أن ترى هذه المجموعة المهام التي أنشأوها وأسندوها لآخرين",
    },
    {
      key: "view_tasks_created_by_user_personal",
      userIdsKey: "view_tasks_created_by_user_personal_users",
      title: "مهام أنشأها المستخدم (شخصية)",
      description: "حدد الموظفين الذين تريد أن ترى هذه المجموعة مهامهم الشخصية",
    },
    {
      key: "view_tasks_assigned_to_user",
      userIdsKey: "view_tasks_assigned_to_user_users",
      title: "مهام أسندت إليه",
      description: "حدد الموظفين الذين تريد أن ترى هذه المجموعة المهام المسندة لهم",
    },
    {
      key: "view_workload_for_employees",
      userIdsKey: "view_workload_for_employees_users",
      title: "يستطيع مشاهدة ضغط العمل للموظفين",
      description: "اختر الموظفين الذين يستطيع المستخدم مشاهدة ضغط عملهم",
      customToggle: (checked) => {
        setFormData(prev => ({
          ...prev,
          permissions: {
            ...prev.permissions,
            view_workload_for_employees: checked,
            view_workload_task_details: checked ? prev.permissions?.view_workload_task_details : false
          },
          allowed_user_ids_for_tasks: !checked ? {
            ...prev.allowed_user_ids_for_tasks,
            view_workload_for_employees_users: [],
            view_workload_task_details_users: []
          } : prev.allowed_user_ids_for_tasks
        }));
      }
    },
    {
      key: "view_workload_task_details",
      userIdsKey: "view_workload_task_details_users",
      title: "يستطيع مشاهدة عنوان المهمة واستعراضها في ضغط العمل",
      description: "اختر من الموظفين أعلاه الذين يستطيع المستخدم رؤية تفاصيل مهامهم (مشروطة بالصلاحية أعلاه)",
      dependsOnPrimary: true,
    },
  ];

  const [companyDropdownOpen, setCompanyDropdownOpen] = React.useState(false);
  const [assigneeDropdownOpen, setAssigneeDropdownOpen] = React.useState(false);
  const [companySearch, setCompanySearch] = React.useState("");
  const [assigneeSearch, setAssigneeSearch] = React.useState("");

  const companyDropdownRef = React.useRef(null);
  const assigneeDropdownRef = React.useRef(null);

  React.useEffect(() => {
    const handleClick = (e) => {
      if (companyDropdownRef.current && !companyDropdownRef.current.contains(e.target)) setCompanyDropdownOpen(false);
      if (assigneeDropdownRef.current && !assigneeDropdownRef.current.contains(e.target)) setAssigneeDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const filteredCompanies = allCompanies.filter(c =>
    !companySearch || c.company_name?.toLowerCase().includes(companySearch.toLowerCase())
  );
  const filteredTaskAssignees = usersInSelectedTaskCompanies.filter(u => {
    if (!assigneeSearch) return true;
    const name = getUserDisplayName(u).toLowerCase();
    return name.includes(assigneeSearch.toLowerCase()) || u.email?.toLowerCase().includes(assigneeSearch.toLowerCase());
  });
  const selectedTaskAssigneeIds = formData.allowed_user_ids_for_tasks?.allowed_task_assignee_ids || [];

  return (
    <div className="p-2" dir="rtl">
      <div className="overflow-x-auto">
        <table className="w-full border border-gray-300 bg-white">
          <thead>
            <tr className="bg-gray-100">
              <th className="px-3 py-2 text-right font-semibold text-gray-700 border-l border-gray-300 w-2/5">الصلاحية</th>
              <th className="px-3 py-2 text-right font-semibold text-gray-700">تحديد الموظفين</th>
            </tr>
          </thead>
          <tbody>
            {/* ===== الصلاحية الأولى: الشركات المسموح بها ===== */}
            <tr className="border-t border-gray-300 align-top bg-blue-50">
              <td className="px-3 py-3 border-l border-gray-300">
                <div className="flex items-center gap-2 mb-1">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  <p className="font-semibold text-gray-900 text-sm">الشركات المسموح لمجموعة الصلاحيات بالتعامل فيها في نظام المهام</p>
                </div>
                <p className="text-xs text-gray-500">حدد الشركات التي تستطيع هذه المجموعة إسناد مهام لموظفيها - إذا تُركت فارغة فلا يمكن إسناد أي مهمة</p>
              </td>
              <td className="px-3 py-3">
                {/* الشركات المختارة كـ badges */}
                {selectedTaskCompanyIds.length > 0 && (
                  <div className="flex flex-wrap gap-1 p-2 bg-white border rounded mb-2">
                    {allCompanies.filter(c => selectedTaskCompanyIds.includes(c.id)).map(c => (
                      <Badge key={c.id} variant="outline" className="gap-1 bg-blue-50 text-blue-700 border-blue-300 text-xs cursor-pointer hover:bg-red-50"
                        onClick={() => toggleTaskCompany(c.id)}>
                        {c.company_name}
                        <X className="w-2.5 h-2.5 text-red-500" />
                      </Badge>
                    ))}
                  </div>
                )}
                {/* Dropdown */}
                <div className="relative" ref={companyDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setCompanyDropdownOpen(v => !v)}
                    className="w-full flex items-center justify-between gap-2 border rounded px-3 h-8 bg-white text-xs text-gray-700 hover:bg-gray-50 focus:outline-none"
                  >
                    <span className="text-gray-400">اختر شركة...</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${companyDropdownOpen ? "rotate-180" : ""}`} />
                  </button>
                  {companyDropdownOpen && (
                    <div className="absolute z-50 top-full right-0 w-full bg-white border border-gray-200 rounded shadow-lg mt-1">
                      <div className="p-1.5 border-b">
                        <div className="relative">
                          <Search className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 w-3.5 h-3.5" />
                          <input
                            autoFocus
                            placeholder="ابحث عن شركة..."
                            value={companySearch}
                            onChange={(e) => setCompanySearch(e.target.value)}
                            className="w-full pr-7 pl-2 h-7 text-xs border rounded focus:outline-none focus:ring-1 focus:ring-blue-400"
                          />
                        </div>
                      </div>
                      <div className="max-h-48 overflow-y-auto divide-y">
                        {filteredCompanies.length === 0 ? (
                          <div className="p-3 text-center text-gray-400 text-xs">لا توجد شركات</div>
                        ) : filteredCompanies.map(company => {
                          const isSelected = selectedTaskCompanyIds.includes(company.id);
                          return (
                            <div key={company.id} onClick={() => toggleTaskCompany(company.id)}
                              className={`flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-50 transition-colors ${isSelected ? "bg-blue-50" : ""}`}>
                              <input type="checkbox" checked={isSelected} onChange={() => {}} className="w-3.5 h-3.5 cursor-pointer" />
                              <span className="text-xs font-medium text-gray-900">{company.company_name}</span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="px-3 py-1.5 border-t bg-gray-50 text-xs text-gray-500">
                        تم تحديد {selectedTaskCompanyIds.length} شركة
                      </div>
                    </div>
                  )}
                </div>
              </td>
            </tr>

            {/* ===== الصلاحية الثانية: الموظفون المسموح بإسناد مهام لهم ===== */}
            <tr className="border-t border-gray-300 align-top bg-teal-50">
              <td className="px-3 py-3 border-l border-gray-300">
                <div className="flex items-center gap-2 mb-1">
                  <Users className="w-4 h-4 text-teal-600" />
                  <p className="font-semibold text-gray-900 text-sm">الموظفون المسموح لمجموعة الصلاحيات بإسناد مهام لهم</p>
                </div>
                <p className="text-xs text-gray-500">
                  {selectedTaskCompanyIds.length === 0
                    ? "⚠ يجب تحديد الشركات أولاً في الصلاحية أعلاه"
                    : "اختر من موظفي الشركات المحددة - إذا تُركت فارغة فلا يمكن إسناد أي مهمة"}
                </p>
              </td>
              <td className="px-3 py-3">
                {selectedTaskCompanyIds.length === 0 ? (
                  <div className="text-xs text-amber-600 bg-amber-50 p-3 rounded border border-amber-200">
                    يجب تحديد شركة واحدة على الأقل في الصلاحية أعلاه أولاً
                  </div>
                ) : (
                  <>
                    {/* الموظفون المختارون كـ badges */}
                    {selectedTaskAssigneeIds.length > 0 && (
                      <div className="flex flex-wrap gap-1 p-2 bg-white border rounded mb-2">
                        {allUsers.filter(u => selectedTaskAssigneeIds.includes(u.id)).map(u => (
                          <Badge key={u.id} variant="outline" className="gap-1 bg-teal-50 text-teal-700 border-teal-300 text-xs cursor-pointer hover:bg-red-50"
                            onClick={() => toggleTaskAssignee(u.id)}>
                            {u.employee_number ? `${u.employee_number} - ` : ""}{getUserDisplayName(u)}
                            <X className="w-2.5 h-2.5 text-red-500" />
                          </Badge>
                        ))}
                      </div>
                    )}
                    {/* Dropdown */}
                    <div className="relative" ref={assigneeDropdownRef}>
                      <button
                        type="button"
                        onClick={() => setAssigneeDropdownOpen(v => !v)}
                        className="w-full flex items-center justify-between gap-2 border rounded px-3 h-8 bg-white text-xs text-gray-700 hover:bg-gray-50 focus:outline-none"
                      >
                        <span className="text-gray-400">اختر موظفاً...</span>
                        <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${assigneeDropdownOpen ? "rotate-180" : ""}`} />
                      </button>
                      {assigneeDropdownOpen && (
                        <div className="absolute z-50 top-full right-0 w-full bg-white border border-gray-200 rounded shadow-lg mt-1">
                          <div className="p-1.5 border-b flex gap-1 items-center">
                            <div className="relative flex-1">
                              <Search className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 w-3.5 h-3.5" />
                              <input
                                autoFocus
                                placeholder="ابحث..."
                                value={assigneeSearch}
                                onChange={(e) => setAssigneeSearch(e.target.value)}
                                className="w-full pr-7 pl-2 h-7 text-xs border rounded focus:outline-none focus:ring-1 focus:ring-teal-400"
                              />
                            </div>
                            <button type="button" className="text-xs text-green-600 hover:bg-green-50 px-2 h-7 rounded whitespace-nowrap"
                              onClick={() => setFormData(prev => ({
                                ...prev,
                                allowed_user_ids_for_tasks: { ...prev.allowed_user_ids_for_tasks, allowed_task_assignee_ids: filteredTaskAssignees.map(u => u.id) }
                              }))}>
                              تحديد الكل
                            </button>
                            {selectedTaskAssigneeIds.length > 0 && (
                              <button type="button" className="text-xs text-red-600 hover:bg-red-50 px-2 h-7 rounded whitespace-nowrap"
                                onClick={() => setFormData(prev => ({
                                  ...prev,
                                  allowed_user_ids_for_tasks: { ...prev.allowed_user_ids_for_tasks, allowed_task_assignee_ids: [] }
                                }))}>
                                إلغاء الكل
                              </button>
                            )}
                          </div>
                          <div className="max-h-48 overflow-y-auto divide-y">
                            {filteredTaskAssignees.length === 0 ? (
                              <div className="p-3 text-center text-gray-400 text-xs">لا توجد موظفون في الشركات المختارة</div>
                            ) : filteredTaskAssignees.map(user => {
                              const isSelected = selectedTaskAssigneeIds.includes(user.id);
                              return (
                                <div key={user.id} onClick={() => toggleTaskAssignee(user.id)}
                                  className={`flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-50 transition-colors ${isSelected ? "bg-teal-50" : ""}`}>
                                  <input type="checkbox" checked={isSelected} onChange={() => {}} className="w-3.5 h-3.5 cursor-pointer" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-medium text-gray-900 truncate">
                                      {user.employee_number ? `${user.employee_number} - ` : ""}{getUserDisplayName(user)}
                                    </p>
                                    <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          <div className="px-3 py-1.5 border-t bg-gray-50 text-xs text-gray-500">
                            تم تحديد {selectedTaskAssigneeIds.length} من {filteredTaskAssignees.length} موظف
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </td>
            </tr>

            {/* ===== باقي الصلاحيات ===== */}
            {permissions.map((perm) => {
              // الصلاحية الثانية لضغط العمل تظهر فقط إذا كانت الأولى مفعّلة
              if (perm.dependsOnPrimary && !primaryWorkloadEnabled) return null;

              const sourceUsers = perm.dependsOnPrimary ? workloadSelectedUsers : null;
              const onToggle = perm.customToggle
                ? perm.customToggle
                : (checked) => {
                    setFormData(prev => ({
                      ...prev,
                      permissions: { ...prev.permissions, [perm.key]: checked },
                      allowed_user_ids_for_tasks: !checked ? {
                        ...prev.allowed_user_ids_for_tasks,
                        [perm.userIdsKey]: []
                      } : prev.allowed_user_ids_for_tasks
                    }));
                  };

              return (
                <tr key={perm.key} className="border-t border-gray-300 align-top">
                  <td className="px-3 py-3 border-l border-gray-300">
                    <p className="font-medium text-gray-900 text-sm">{perm.title}</p>
                    <p className="text-xs text-gray-500 mt-1">{perm.description}</p>
                  </td>
                  <td className="px-3 py-3">
                    <UserSelector
                      userIdsKey={perm.userIdsKey}
                      permissionKey={perm.key}
                      sourceUsers={sourceUsers}
                      onTogglePermission={onToggle}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}