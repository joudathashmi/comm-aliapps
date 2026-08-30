import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Clock, DollarSign, Users, ArrowDown, Banknote, FileCheck, UserPlus, Eye, FileUp } from "lucide-react";
import { getUserDisplayName } from "@/components/utils/userHelpers";

export default function ApprovalFlowPreview({ 
  requestType, 
  approvalSettings, 
  users,
  amount,
  currentUser,
  enableInvoiceUpload = false,
  permissionGroups = []
}) {
  // Filter and sort settings based on request type and amount
  const relevantSettings = approvalSettings
    .filter(s => s.request_type_id === requestType?.id)
    .filter(s => !s.amount_threshold || (amount && amount >= s.amount_threshold))
    .sort((a, b) => a.level - b.level);

  const formatTime = (minutes) => {
    if (!minutes && minutes !== 0) return null;
    
    const totalSeconds = minutes * 60;
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    
    const hh = String(hours).padStart(2, '0');
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    
    return `${hh}:${mm}:${ss}`;
  };

  // فصل مستويات الاعتماد عن مستويات التنفيذ والتقييد
  const approvalLevels = relevantSettings.filter(s => !s.is_financial_execution_stage && !s.is_accounting_entry_stage);
  const financialExecutionLevel = relevantSettings.find(s => s.is_financial_execution_stage);
  const accountingEntryLevel = relevantSettings.find(s => s.is_accounting_entry_stage);

  // دالة لعرض مستوى رفع الفاتورة
  const renderInvoiceUploadStage = () => {
    if (!enableInvoiceUpload || !requestType.requires_invoice_upload_before_accounting) return null;

    return (
      <div>
        <div className="flex justify-center py-1">
          <ArrowDown className="w-4 h-4 text-gray-400" />
        </div>
        <div className="rounded-lg border-2 border-green-200 bg-green-50/50 p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center bg-green-500 text-white">
                <FileUp className="w-3.5 h-3.5" />
              </div>
              <p className="font-semibold text-sm text-gray-900">رفع الفاتورة النهائية</p>
            </div>
          </div>

          <div className="space-y-1 mb-2">
            <div className="flex items-center gap-1 text-xs text-gray-600">
              <Users className="w-3 h-3" />
              <span className="font-semibold">المسؤول:</span>
            </div>
            <Badge variant="secondary" className="text-xs">
              {getUserDisplayName(currentUser)} (أنت)
            </Badge>
          </div>

          <p className="text-xs text-gray-600 mt-2">
            يجب رفع الفاتورة النهائية بعد التنفيذ المالي وقبل التقييد المحاسبي
          </p>
        </div>
      </div>
    );
  };

  // دالة لعرض مستوى التنفيذ المالي
  const renderFinancialExecutionStage = () => {
    if (!financialExecutionLevel) return null;

    const requiredTime = financialExecutionLevel.time_limit_minutes > 0 ? formatTime(financialExecutionLevel.time_limit_minutes) : null;

    return (
      <div>
        <div className="flex justify-center py-1">
          <ArrowDown className="w-4 h-4 text-gray-400" />
        </div>
        <div className="rounded-lg border-2 border-blue-200 bg-blue-50/50 p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center bg-blue-500 text-white">
                <Banknote className="w-3.5 h-3.5" />
              </div>
              <p className="font-semibold text-sm text-gray-900">التنفيذ المالي</p>
            </div>
          </div>

          <div className="space-y-1 mb-2">
            <div className="flex items-center gap-1 text-xs text-gray-600">
              <Users className="w-3 h-3" />
              <span className="font-semibold">المسؤولون:</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {(financialExecutionLevel.approver_user_ids || []).map(userId => {
                const user = users.find(u => u.id === userId);
                return (
                  <Badge key={userId} variant="secondary" className="text-xs">
                    {getUserDisplayName(user)}
                  </Badge>
                );
              })}
            </div>
          </div>

          {requiredTime && (
            <div className="flex items-center gap-1 text-xs bg-white/70 rounded p-1.5 border border-blue-200">
              <Clock className="w-3 h-3 text-blue-600" />
              <span className="font-semibold text-blue-700">الحد الأقصى:</span>
              <span className="text-blue-800 font-bold font-mono">{requiredTime}</span>
            </div>
          )}

          {financialExecutionLevel.description && (
            <p className="text-xs text-gray-600 mt-2">
              {financialExecutionLevel.description}
            </p>
          )}
        </div>
      </div>
    );
  };

  // دالة لعرض مستوى التقييد المحاسبي
  const renderAccountingEntryStage = () => {
    if (!accountingEntryLevel) return null;

    const requiredTime = accountingEntryLevel.time_limit_minutes > 0 ? formatTime(accountingEntryLevel.time_limit_minutes) : null;

    return (
      <div>
        <div className="flex justify-center py-1">
          <ArrowDown className="w-4 h-4 text-gray-400" />
        </div>
        <div className="rounded-lg border-2 border-purple-200 bg-purple-50/50 p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center bg-purple-500 text-white">
                <FileCheck className="w-3.5 h-3.5" />
              </div>
              <p className="font-semibold text-sm text-gray-900">التقييد المحاسبي</p>
            </div>
          </div>

          <div className="space-y-1 mb-2">
            <div className="flex items-center gap-1 text-xs text-gray-600">
              <Users className="w-3 h-3" />
              <span className="font-semibold">المسؤولون:</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {(accountingEntryLevel.approver_user_ids || []).map(userId => {
                const user = users.find(u => u.id === userId);
                return (
                  <Badge key={userId} variant="secondary" className="text-xs">
                    {getUserDisplayName(user)}
                  </Badge>
                );
              })}
            </div>
          </div>

          {requiredTime && (
            <div className="flex items-center gap-1 text-xs bg-white/70 rounded p-1.5 border border-purple-200">
              <Clock className="w-3 h-3 text-purple-600" />
              <span className="font-semibold text-purple-700">الحد الأقصى:</span>
              <span className="text-purple-800 font-bold font-mono">{requiredTime}</span>
            </div>
          )}

          {accountingEntryLevel.description && (
            <p className="text-xs text-gray-600 mt-2">
              {accountingEntryLevel.description}
            </p>
          )}
        </div>
      </div>
    );
  };

  if (!requestType) {
    return null;
  }

  // حساب قائمة المشاهدين المتوقعين
  const getExpectedViewers = () => {
    const userRoles = new Map();

    // الأدمن
    users.filter(u => u.role === 'admin').forEach(admin => {
      if (!userRoles.has(admin.email)) {
        userRoles.set(admin.email, { user: admin, roles: [], priority: 1 });
      }
      userRoles.get(admin.email).roles.push({ label: 'مسؤول', color: 'red' });
    });

    // من لديه صلاحية view_all_requests
    users.forEach(u => {
      if (u.role === 'admin') return;
      const userGroupIds = u.permission_group_ids || [];
      const hasViewAll = userGroupIds.some(groupId => {
        const group = permissionGroups?.find(g => g.id === groupId && g.is_active);
        return group?.permissions?.view_all_requests === true;
      });
      if (hasViewAll) {
        if (!userRoles.has(u.email)) {
          userRoles.set(u.email, { user: u, roles: [], priority: 2 });
        }
        userRoles.get(u.email).roles.push({ label: 'صلاحية عرض شاملة', color: 'purple' });
      }
    });

    // منشئ الطلب (أنت)
    if (currentUser) {
      if (!userRoles.has(currentUser.email)) {
        userRoles.set(currentUser.email, { user: currentUser, roles: [], priority: 3 });
      }
      userRoles.get(currentUser.email).roles.push({ label: 'منشئ الطلب (أنت)', color: 'blue' });
    }

    // المعتمدون
    relevantSettings.forEach(setting => {
      (setting.approver_user_ids || []).forEach(userId => {
        const user = users.find(u => u.id === userId);
        if (user) {
          if (!userRoles.has(user.email)) {
            userRoles.set(user.email, { user: user, roles: [], priority: 4 });
          }
          userRoles.get(user.email).roles.push({ label: `معتمد - المستوى ${setting.level}`, color: 'teal' });
        }
      });
    });

    return Array.from(userRoles.values()).sort((a, b) => a.priority - b.priority);
  };

  const badgeColorMap = { red: 'bg-red-500', purple: 'bg-purple-500', blue: 'bg-blue-500', teal: 'bg-teal-500' };
  const avatarColorMap = { red: 'bg-red-500', purple: 'bg-purple-500', blue: 'bg-blue-500', teal: 'bg-teal-500' };

  const flowContent = (
    <div className="space-y-2">
      {/* مرحلة إنشاء الطلب */}
      <div className="rounded-lg border-2 border-blue-300 bg-blue-50 p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full flex items-center justify-center bg-blue-600 text-white">
              <UserPlus className="w-3.5 h-3.5" />
            </div>
            <p className="font-semibold text-sm text-gray-900">إنشاء الطلب</p>
          </div>
          <Badge className="bg-blue-600 text-white text-xs">أنت</Badge>
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-1 text-xs text-gray-600">
            <Users className="w-3 h-3" />
            <span className="font-semibold">منشئ الطلب:</span>
          </div>
          <Badge variant="secondary" className="text-xs">
            {getUserDisplayName(currentUser)}
          </Badge>
        </div>
      </div>

      {approvalLevels.length === 0 && !financialExecutionLevel && !accountingEntryLevel ? (
        <div className="text-center py-6 text-gray-500">
          <p className="text-sm">لا توجد مستويات اعتماد محددة</p>
          <p className="text-xs text-gray-400 mt-1">
            {amount ? 'لهذا المبلغ' : 'أدخل المبلغ لعرض المسار'}
          </p>
        </div>
      ) : (
        <>
          <div className="flex justify-center py-1">
            <ArrowDown className="w-4 h-4 text-gray-400" />
          </div>

          {approvalLevels.map((setting, index) => {
            const requiredTime = setting.time_limit_minutes > 0 ? formatTime(setting.time_limit_minutes) : null;
            return (
              <div key={setting.id}>
                <div className="rounded-lg border-2 border-amber-200 bg-amber-50/50 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs bg-amber-500 text-white">
                        {setting.level}
                      </div>
                      <p className="font-semibold text-sm text-gray-900">
                        {setting.description || `المستوى ${setting.level}`}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1 mb-2">
                    <div className="flex items-center gap-1 text-xs text-gray-600">
                      <Users className="w-3 h-3" />
                      <span className="font-semibold">المعتمدون:</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(setting.approver_user_ids || []).map(userId => {
                        const user = users.find(u => u.id === userId);
                        return (
                          <Badge key={userId} variant="secondary" className="text-xs">
                            {getUserDisplayName(user)}
                          </Badge>
                        );
                      })}
                    </div>
                  </div>
                  {requiredTime && (
                    <div className="flex items-center gap-1 text-xs bg-white/70 rounded p-1.5 border border-amber-200">
                      <Clock className="w-3 h-3 text-amber-600" />
                      <span className="font-semibold text-amber-700">الحد الأقصى:</span>
                      <span className="text-amber-800 font-bold font-mono">{requiredTime}</span>
                    </div>
                  )}
                  {setting.amount_threshold > 0 && (
                    <div className="flex items-center gap-1 text-xs text-amber-700 bg-amber-100 px-2 py-1 rounded mt-2">
                      <DollarSign className="w-3 h-3" />
                      <span>يُفعّل عند ≥ {setting.amount_threshold.toLocaleString('ar-SA')} ر.س</span>
                    </div>
                  )}
                </div>
                {index < approvalLevels.length - 1 && (
                  <div className="flex justify-center py-1">
                    <ArrowDown className="w-4 h-4 text-gray-400" />
                  </div>
                )}
              </div>
            );
          })}

          {renderFinancialExecutionStage()}
          {renderInvoiceUploadStage()}
          {renderAccountingEntryStage()}
        </>
      )}
    </div>
  );

  const viewersContent = (
    <div className="space-y-2">
      {getExpectedViewers().map((item, index) => {
        const primaryColor = item.roles[0]?.color || 'teal';
        return (
          <div key={index} className={`p-3 rounded-lg border-2 ${
            primaryColor === 'red' ? 'border-red-200 bg-red-50' :
            primaryColor === 'purple' ? 'border-purple-200 bg-purple-50' :
            primaryColor === 'blue' ? 'border-blue-200 bg-blue-50' :
            'border-teal-200 bg-teal-50'
          }`}>
            <div className="flex items-start gap-2">
              <div className={`w-8 h-8 rounded-full ${avatarColorMap[primaryColor]} flex items-center justify-center flex-shrink-0 overflow-hidden`}>
                {item.user.profile_image ? (
                  <img src={item.user.profile_image} alt={getUserDisplayName(item.user)} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-white font-bold text-xs">{getUserDisplayName(item.user).charAt(0)}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-xs text-gray-900 truncate">{getUserDisplayName(item.user)}</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {item.roles.map((role, ri) => (
                    <Badge key={ri} className={`${badgeColorMap[role.color]} text-white text-xs px-1.5 py-0`}>
                      {role.label}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <Card className="sticky top-6 shadow-lg border-none">
      <CardHeader className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Eye className="w-4 h-4" />
          مسار الاعتماد المتوقع
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 max-h-[calc(100vh-200px)] overflow-y-auto">
        <Tabs defaultValue="flow" dir="rtl">
          <TabsList className="grid w-full grid-cols-2 mb-3 h-9">
            <TabsTrigger value="flow" className="text-xs">مسار الاعتماد</TabsTrigger>
            <TabsTrigger value="viewers" className="text-xs">من يظهر لهم الطلب</TabsTrigger>
          </TabsList>
          <TabsContent value="flow" className="mt-0">{flowContent}</TabsContent>
          <TabsContent value="viewers" className="mt-0">{viewersContent}</TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}