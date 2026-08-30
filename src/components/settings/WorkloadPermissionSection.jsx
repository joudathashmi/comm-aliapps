import React from "react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { X, Search } from "lucide-react";
import { getUserDisplayName } from "@/components/utils/userHelpers";

export default function WorkloadPermissionSection({
  allUsers,
  formData,
  setFormData,
  searchStates,
  setSearchStates,
  getFilteredUsers,
  toggleUserPermission,
  removeUserPermission,
}) {
  const primaryPermissionEnabled = formData.permissions?.view_workload_for_employees === true;
  const primarySelectedUserIds = formData.allowed_user_ids_for_tasks?.view_workload_for_employees_users || [];
  const secondarySelectedUserIds = formData.allowed_user_ids_for_tasks?.view_workload_task_details_users || [];
  
  const primarySelectedUsers = allUsers.filter(u => primarySelectedUserIds.includes(u.id));
  const secondarySelectedUsers = allUsers.filter(u => secondarySelectedUserIds.includes(u.id));
  
  const primaryFilteredUsers = getFilteredUsers('view_workload_for_employees_users');
  const secondaryFilteredUsers = primarySelectedUsers; // قائمة الموظفين المختارين في الأولى فقط

  const colorClasses = {
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    text: 'text-orange-800',
    subtext: 'text-orange-600',
    badge: 'bg-orange-100'
  };

  return (
    <div className="space-y-4">
      {/* الصلاحية الأولى */}
      <div className="border rounded-lg p-4 bg-white">
        <div className="space-y-4">
          {/* المفتاح والوصف */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-gray-900">يستطيع مشاهدة ضغط العمل للموظفين</h3>
              <p className="text-sm text-gray-500 mt-1">اختر الموظفين الذين يستطيع المستخدم مشاهدة ضغط عملهم</p>
            </div>
            {primarySelectedUserIds.length > 0 && (
              <Badge variant="secondary" className="text-xs">
                {primarySelectedUserIds.length} موظف
              </Badge>
            )}
          </div>

          {/* مفتاح التفعيل */}
          <div className={`flex items-center gap-3 p-3 ${colorClasses.bg} rounded-lg border ${colorClasses.border}`}>
            <Switch
              checked={primaryPermissionEnabled}
              onCheckedChange={(checked) => {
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
              }}
            />
            <div>
              <p className={`text-sm font-semibold ${colorClasses.text}`}>تفعيل هذه الصلاحية</p>
              <p className={`text-xs ${colorClasses.subtext} mt-0.5`}>تفعيل للسماح برؤية ضغط العمل للموظفين المختارين</p>
            </div>
          </div>

          {/* عرض قائمة الموظفين إذا تم التفعيل */}
          {primaryPermissionEnabled && (
            <div className="space-y-3">
              {/* الموظفين المحددين */}
              {primarySelectedUsers.length > 0 && (
                <div className="border rounded-lg p-3 bg-gray-50">
                  <p className="text-sm font-medium text-gray-700 mb-2">الموظفين المختارين:</p>
                  <div className="flex flex-wrap gap-2">
                    {primarySelectedUsers.map(user => {
                      const displayName = getUserDisplayName(user);
                      const userLabel = user.employee_number 
                        ? `${user.employee_number} - ${displayName}`
                        : displayName;
                      
                      return (
                        <Badge 
                          key={user.id}
                          variant="outline" 
                          className={`gap-2 bg-white hover:bg-red-50 cursor-pointer ${colorClasses.badge}`}
                          onClick={() => {
                            removeUserPermission('view_workload_for_employees_users', user.id);
                            // إزالة من الصلاحية الثانية أيضاً إذا كان موجود
                            const secondaryIds = formData.allowed_user_ids_for_tasks?.view_workload_task_details_users || [];
                            if (secondaryIds.includes(user.id)) {
                              setFormData(prev => ({
                                ...prev,
                                allowed_user_ids_for_tasks: {
                                  ...prev.allowed_user_ids_for_tasks,
                                  view_workload_task_details_users: secondaryIds.filter(id => id !== user.id)
                                }
                              }));
                            }
                          }}
                        >
                          {userLabel}
                          <X className="w-3 h-3 text-red-500" />
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* حقل البحث */}
              <div className="relative">
                <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="ابحث عن موظف..."
                  value={searchStates['view_workload_for_employees_users'] || ""}
                  onChange={(e) => setSearchStates(prev => ({ ...prev, 'view_workload_for_employees_users': e.target.value }))}
                  className="pr-10"
                />
              </div>
              
              <div className="flex justify-between items-center p-2 bg-gray-50 rounded text-sm">
                <span className="text-gray-700">تم تحديد {primarySelectedUserIds.length} من {primaryFilteredUsers.length} موظف</span>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const allIds = primaryFilteredUsers.map(u => u.id);
                      setFormData(prev => ({
                        ...prev,
                        allowed_user_ids_for_tasks: {
                          ...prev.allowed_user_ids_for_tasks,
                          view_workload_for_employees_users: allIds
                        }
                      }));
                    }}
                    className="text-green-600 hover:text-green-700 hover:bg-green-50 h-7"
                  >
                    تحديد الكل
                  </Button>
                  {primarySelectedUserIds.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setFormData(prev => ({
                        ...prev,
                        allowed_user_ids_for_tasks: {
                          ...prev.allowed_user_ids_for_tasks,
                          view_workload_for_employees_users: [],
                          view_workload_task_details_users: []
                        }
                      }))}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 h-7"
                    >
                      <X className="w-4 h-4 ml-1" />
                      إلغاء الكل
                    </Button>
                  )}
                </div>
              </div>

              {/* قائمة الموظفين */}
              <div className="border rounded-lg max-h-64 overflow-y-auto">
                {primaryFilteredUsers.length === 0 ? (
                  <div className="p-4 text-center text-gray-500 text-sm">
                    لا توجد نتائج
                  </div>
                ) : (
                  <div className="divide-y">
                    {primaryFilteredUsers.map(user => {
                      const isSelected = primarySelectedUserIds.includes(user.id);
                      const displayName = getUserDisplayName(user);
                      const userLabel = user.employee_number 
                        ? `${user.employee_number} - ${displayName}`
                        : displayName;
                      
                      return (
                        <div
                          key={user.id}
                          onClick={() => toggleUserPermission('view_workload_for_employees_users', user.id)}
                          className={`p-3 hover:bg-gray-50 cursor-pointer transition-colors ${
                            isSelected ? colorClasses.badge : ''
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {}}
                                className="w-4 h-4 rounded cursor-pointer"
                              />
                              <div>
                                <p className="text-sm font-medium text-gray-900">{userLabel}</p>
                                <p className="text-xs text-gray-500">{user.email}</p>
                              </div>
                            </div>
                            {user.role === 'admin' && (
                              <Badge variant="outline" className="text-xs">أدمن</Badge>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* الصلاحية الثانية - مشروطة على الأولى */}
      {primaryPermissionEnabled && (
        <div className="border rounded-lg p-4 bg-white">
          <div className="space-y-4">
            {/* المفتاح والوصف */}
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-gray-900">يستطيع مشاهدة عنوان المهمة واستعراضها في ضغط العمل</h3>
                <p className="text-sm text-gray-500 mt-1">اختر من الموظفين أعلاه الذين يستطيع المستخدم رؤية تفاصيل مهامهم</p>
              </div>
              {secondarySelectedUserIds.length > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {secondarySelectedUserIds.length} موظف
                </Badge>
              )}
            </div>

            {/* مفتاح التفعيل */}
            <div className={`flex items-center gap-3 p-3 bg-blue-50 rounded-lg border border-blue-200`}>
              <Switch
                checked={formData.permissions?.view_workload_task_details === true}
                onCheckedChange={(checked) => {
                  setFormData(prev => ({ 
                    ...prev, 
                    permissions: { 
                      ...prev.permissions, 
                      view_workload_task_details: checked
                    },
                    allowed_user_ids_for_tasks: !checked ? {
                      ...prev.allowed_user_ids_for_tasks,
                      view_workload_task_details_users: []
                    } : prev.allowed_user_ids_for_tasks
                  }));
                }}
              />
              <div>
                <p className="text-sm font-semibold text-blue-800">تفعيل هذه الصلاحية</p>
                <p className="text-xs text-blue-600 mt-0.5">السماح برؤية عنوان وتفاصيل المهام المختارة</p>
              </div>
            </div>

            {/* عرض قائمة الموظفين إذا تم التفعيل */}
            {formData.permissions?.view_workload_task_details === true && (
              <div className="space-y-3">
                {primarySelectedUsers.length === 0 ? (
                  <div className="p-4 text-center text-gray-500 text-sm bg-gray-50 rounded-lg">
                    <p>لم يتم اختيار أي موظفين في الصلاحية الأولى</p>
                    <p className="text-xs mt-1">الرجاء اختيار موظفين أعلاه أولاً</p>
                  </div>
                ) : (
                  <>
                    {/* الموظفين المحددين */}
                    {secondarySelectedUsers.length > 0 && (
                      <div className="border rounded-lg p-3 bg-gray-50">
                        <p className="text-sm font-medium text-gray-700 mb-2">الموظفين المختارين:</p>
                        <div className="flex flex-wrap gap-2">
                          {secondarySelectedUsers.map(user => {
                            const displayName = getUserDisplayName(user);
                            const userLabel = user.employee_number 
                              ? `${user.employee_number} - ${displayName}`
                              : displayName;
                            
                            return (
                              <Badge 
                                key={user.id}
                                variant="outline" 
                                className="gap-2 bg-white hover:bg-red-50 cursor-pointer bg-blue-100"
                                onClick={() => removeUserPermission('view_workload_task_details_users', user.id)}
                              >
                                {userLabel}
                                <X className="w-3 h-3 text-red-500" />
                              </Badge>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex justify-between items-center p-2 bg-gray-50 rounded text-sm">
                        <span className="text-gray-700">تم تحديد {secondarySelectedUserIds.length} من {secondaryFilteredUsers.length} موظف</span>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              const allIds = secondaryFilteredUsers.map(u => u.id);
                              setFormData(prev => ({
                                ...prev,
                                allowed_user_ids_for_tasks: {
                                  ...prev.allowed_user_ids_for_tasks,
                                  view_workload_task_details_users: allIds
                                }
                              }));
                            }}
                            className="text-green-600 hover:text-green-700 hover:bg-green-50 h-7"
                          >
                            تحديد الكل
                          </Button>
                          {secondarySelectedUserIds.length > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setFormData(prev => ({
                                ...prev,
                                allowed_user_ids_for_tasks: {
                                  ...prev.allowed_user_ids_for_tasks,
                                  view_workload_task_details_users: []
                                }
                              }))}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50 h-7"
                            >
                              <X className="w-4 h-4 ml-1" />
                              إلغاء الكل
                            </Button>
                          )}
                        </div>
                      </div>

                    {/* قائمة الموظفين المختارين من الأولى فقط */}
                    <div className="border rounded-lg max-h-64 overflow-y-auto">
                      {secondaryFilteredUsers.length === 0 ? (
                        <div className="p-4 text-center text-gray-500 text-sm">
                          لم يتم اختيار أي موظفين
                        </div>
                      ) : (
                        <div className="divide-y">
                          {secondaryFilteredUsers.map(user => {
                            const isSelected = secondarySelectedUserIds.includes(user.id);
                            const displayName = getUserDisplayName(user);
                            const userLabel = user.employee_number 
                              ? `${user.employee_number} - ${displayName}`
                              : displayName;
                            
                            return (
                              <div
                                key={user.id}
                                onClick={() => toggleUserPermission('view_workload_task_details_users', user.id)}
                                className={`p-3 hover:bg-gray-50 cursor-pointer transition-colors ${
                                  isSelected ? 'bg-blue-100' : ''
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-3">
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => {}}
                                      className="w-4 h-4 rounded cursor-pointer"
                                    />
                                    <div>
                                      <p className="text-sm font-medium text-gray-900">{userLabel}</p>
                                      <p className="text-xs text-gray-500">{user.email}</p>
                                    </div>
                                  </div>
                                  {user.role === 'admin' && (
                                    <Badge variant="outline" className="text-xs">أدمن</Badge>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}