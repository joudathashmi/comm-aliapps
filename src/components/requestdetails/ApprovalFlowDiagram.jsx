import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowDown, Bell, User, CheckCircle, XCircle, Clock, AlertCircle } from "lucide-react";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import { format } from "date-fns";
import { ar } from "date-fns/locale";

export default function ApprovalFlowDiagram({ request, approvalSettings, users, currentUser, approvals = [] }) {
  const relevantSettings = approvalSettings
    .filter(s => s.request_type_id === request.request_type_id)
    .filter(s => !s.amount_threshold || request.amount >= s.amount_threshold)
    .sort((a, b) => a.level - b.level);

  const creator = users.find(u => u.email === request.created_by);

  const getUserNames = (userIds) => {
    if (!userIds || userIds.length === 0) return 'غير معروف';
    return userIds.map(id => {
      const user = users.find(u => u.id === id);
      return getUserDisplayName(user);
    }).join(' أو ');
  };

  const getApprovalForLevel = (level) => {
    return approvals.find(a => a.level === level);
  };

  const isLevelCompleted = (level) => {
    const approval = getApprovalForLevel(level);
    return approval && approval.status === 'approved';
  };

  const isLevelRejected = (level) => {
    const approval = getApprovalForLevel(level);
    return approval && approval.status === 'rejected';
  };

  const isCurrentLevel = (level) => request.current_level + 1 === level && request.status === 'pending';
  const isFutureLevel = (level) => request.current_level + 1 < level;

  return (
    <Card className="shadow-lg border-none bg-gradient-to-br from-blue-50 to-indigo-50">
      <CardHeader className="border-b bg-white/80">
        <CardTitle className="text-xl flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-blue-600" />
          رحلة الطلب - المسار الكامل
        </CardTitle>
        <p className="text-sm text-gray-600 mt-2">
          مسار الاعتماد والإشعارات
        </p>
      </CardHeader>
      <CardContent className="p-6">
        <div className="space-y-6">
          {/* Step 1: Request Creation */}
          <div className="relative">
            <div className="bg-white rounded-xl p-5 border-2 border-blue-300 shadow-md">
              <div className="relative">
                {/* علامة التأكيد الخضراء على اليسار */}
                <div className="absolute left-4 top-0">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                </div>

                {/* أيقونة المستخدم الزرقاء في أقصى اليمين */}
                <div className="absolute right-2 -top-2">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center">
                    <User className="w-6 h-6 text-white" />
                  </div>
                </div>

                {/* المحتوى */}
                <div className="pt-2 pb-4">
                  <h3 className="font-bold text-gray-900 text-lg mb-4 text-center">إنشاء الطلب</h3>
                  
                  {/* جدول معلومات الطلب */}
                  <table className="w-full text-sm" dir="rtl">
                    <tbody>
                      <tr className="border-b border-gray-100">
                        <td className="py-2 text-gray-600 whitespace-nowrap text-right font-medium w-28">منشئ الطلب:</td>
                        <td className="py-2 font-semibold text-gray-900 text-right">
                          {getUserDisplayName(creator) || request.created_by}
                        </td>
                      </tr>
                      <tr className="border-b border-gray-100">
                        <td className="py-2 text-gray-600 whitespace-nowrap text-right font-medium">رقم الطلب:</td>
                        <td className="py-2 font-bold text-blue-700 font-mono text-right">
                          {request.request_number}
                        </td>
                      </tr>
                      <tr className="border-b border-gray-100">
                        <td className="py-2 text-gray-600 whitespace-nowrap text-right font-medium">المبلغ:</td>
                        <td className="py-2 font-semibold text-gray-900 text-right">
                          {request.amount?.toLocaleString('ar-SA')} ريال
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 text-gray-600 whitespace-nowrap text-right font-medium">التاريخ:</td>
                        <td className="py-2 text-gray-700 text-right">
                          {format(new Date(request.created_date), 'dd MMMM yyyy', { locale: ar })} - {format(new Date(request.created_date), 'hh:mm a', { locale: ar })}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SMS Notifications on creation */}
              {relevantSettings.length > 0 && relevantSettings[0].notify_approver_on_arrival && (
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <div className="flex items-center gap-2 text-sm mb-2">
                    <Bell className="w-4 h-4 text-blue-600" />
                    <span className="font-semibold text-blue-700">إشعار SMS:</span>
                  </div>
                  <div className="bg-blue-50 rounded-lg p-3 text-xs">
                    <div className="flex items-center gap-2 mb-1">
                      <User className="w-3 h-3" />
                      <span className="font-semibold">إلى: {getUserNames(relevantSettings[0].approver_user_ids || [])}</span>
                    </div>
                    <p className="text-gray-700 pr-5">"{relevantSettings[0].sms_template_to_approver}"</p>
                  </div>
                </div>
              )}
            </div>

            {/* Arrow Down */}
            {relevantSettings.length > 0 && (
              <div className="flex justify-center py-3">
                <ArrowDown className="w-6 h-6 text-blue-600 animate-bounce" />
              </div>
            )}
          </div>

          {/* Approval Levels */}
          {relevantSettings.map((setting, index) => {
            const approval = getApprovalForLevel(setting.level);
            const isCompleted = isLevelCompleted(setting.level);
            const isRejected = isLevelRejected(setting.level);
            const isCurrent = isCurrentLevel(setting.level);
            const isFuture = isFutureLevel(setting.level);
            const isLastLevel = index === relevantSettings.length - 1;

            return (
              <div key={setting.id} className="relative">
                {/* Level Box */}
                <div className={`rounded-xl p-4 border-2 shadow-md transition-all ${
                  isCompleted ? 'bg-green-50 border-green-300' :
                  isRejected ? 'bg-red-50 border-red-300' :
                  isCurrent ? 'bg-amber-50 border-amber-400 ring-4 ring-amber-200' :
                  'bg-gray-50 border-gray-300'
                }`}>
                  <div className="flex items-start gap-4 mb-3">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${
                      isCompleted ? 'bg-gradient-to-br from-green-500 to-green-700' :
                      isRejected ? 'bg-gradient-to-br from-red-500 to-red-700' :
                      isCurrent ? 'bg-gradient-to-br from-amber-500 to-amber-700' :
                      'bg-gradient-to-br from-gray-400 to-gray-600'
                    }`}>
                      {isCompleted ? (
                        <CheckCircle className="w-6 h-6 text-white" />
                      ) : isRejected ? (
                        <XCircle className="w-6 h-6 text-white" />
                      ) : isCurrent ? (
                        <Clock className="w-6 h-6 text-white" />
                      ) : (
                        <span className="text-white font-bold">{setting.level}</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-bold text-gray-900">المستوى {setting.level}</h3>
                        <Badge className={
                          isCompleted ? 'bg-green-600 text-white' :
                          isRejected ? 'bg-red-600 text-white' :
                          isCurrent ? 'bg-amber-600 text-white' :
                          'bg-gray-400 text-white'
                        }>
                          {isCompleted ? 'تم الاعتماد' : isRejected ? 'مرفوض' : isCurrent ? 'قيد المراجعة' : 'بانتظار'}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-700 mb-2">
                        {setting.description || `مستوى الاعتماد ${setting.level}`}
                      </p>
                      <div className="flex flex-wrap gap-2 items-center">
                        <span className="text-xs text-gray-600">المعتمدون:</span>
                        {(setting.approver_user_ids || []).map(userId => {
                          const user = users.find(u => u.id === userId);
                          return (
                            <Badge key={userId} variant="outline" className="bg-white text-xs">
                              <User className="w-3 h-3 ml-1" />
                              {getUserDisplayName(user)}
                              {user?.employee_number && (
                                <span className="text-[10px] opacity-70 mr-1 font-mono">({user.employee_number})</span>
                              )}
                            </Badge>
                          );
                        })}
                      </div>
                      {setting.amount_threshold > 0 && (
                        <p className="text-xs text-gray-500 mt-1">
                          الحد الأدنى: {setting.amount_threshold.toLocaleString('ar-SA')} ريال
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actual Approval Details */}
                  {approval && (
                    <div className={`mb-3 p-3 rounded-lg border-2 ${
                      approval.status === 'approved' ? 'bg-green-100 border-green-300' : 'bg-red-100 border-red-300'
                    }`}>
                      <div className="flex items-center gap-2 mb-2">
                        {approval.status === 'approved' ? (
                          <CheckCircle className="w-4 h-4 text-green-700" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-700" />
                        )}
                        <span className={`font-bold text-sm ${
                          approval.status === 'approved' ? 'text-green-800' : 'text-red-800'
                        }`}>
                          {approval.status === 'approved' ? 'تم الاعتماد من قبل:' : 'تم الرفض من قبل:'}
                        </span>
                      </div>
                      <div className="space-y-1 text-xs">
                        <p className="text-gray-700">
                          <span className="font-semibold">المعتمد:</span> {approval.approver_email}
                        </p>
                        {approval.action_date && (
                          <p className="text-gray-700">
                            <span className="font-semibold">التاريخ:</span>{' '}
                            {format(new Date(approval.action_date), 'dd MMM yyyy - hh:mm a', { locale: ar })}
                          </p>
                        )}
                        {approval.comment && (
                          <div className="mt-2 bg-white p-2 rounded border border-gray-300">
                            <span className="font-semibold block mb-1">التعليق:</span>
                            <p className="text-gray-800">{approval.comment}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* SMS Notifications */}
                  <div className="pt-3 border-t border-gray-200 space-y-2">
                    {setting.notify_approver_on_arrival && !approval && (
                      <div className="bg-blue-50 rounded-lg p-2">
                        <div className="flex items-center gap-2 text-xs mb-1">
                          <Bell className="w-3 h-3 text-blue-600" />
                          <span className="font-semibold text-blue-700">عند وصول الطلب لهذا المستوى:</span>
                        </div>
                        <div className="text-xs text-gray-700 pr-5">
                          SMS ← {getUserNames(setting.approver_user_ids || [])}
                        </div>
                      </div>
                    )}
                    
                    {setting.notify_creator_on_approve && (
                      <div className="bg-green-50 rounded-lg p-2">
                        <div className="flex items-center gap-2 text-xs mb-1">
                          <Bell className="w-3 h-3 text-green-600" />
                          <span className="font-semibold text-green-700">عند اعتماد هذا المستوى:</span>
                        </div>
                        <div className="text-xs text-gray-700 pr-5">
                          SMS ← {getUserDisplayName(creator) || 'المنشئ'}
                        </div>
                      </div>
                    )}
                    
                    {setting.notify_creator_on_reject && (
                      <div className="bg-red-50 rounded-lg p-2">
                        <div className="flex items-center gap-2 text-xs mb-1">
                          <Bell className="w-3 h-3 text-red-600" />
                          <span className="font-semibold text-red-700">عند رفض هذا المستوى:</span>
                        </div>
                        <div className="text-xs text-gray-700 pr-5">
                          SMS ← {getUserDisplayName(creator) || 'المنشئ'} (مع سبب الرفض)
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Arrow Down to next level or final state */}
                {!isLastLevel && (
                  <div className="flex justify-center py-3">
                    <ArrowDown className={`w-6 h-6 ${
                      isCompleted ? 'text-green-600' : 
                      isRejected ? 'text-red-600' : 
                      'text-gray-400'
                    }`} />
                  </div>
                )}

                {/* Final State after last level */}
                {isLastLevel && request.status !== 'pending' && (
                  <>
                    <div className="flex justify-center py-3">
                      <ArrowDown className={`w-6 h-6 ${request.status === 'approved' ? 'text-green-600' : 'text-red-600'}`} />
                    </div>
                    <div className={`rounded-xl p-4 border-2 shadow-md ${
                      request.status === 'approved' 
                        ? 'bg-gradient-to-br from-green-100 to-green-200 border-green-400' 
                        : 'bg-gradient-to-br from-red-100 to-red-200 border-red-400'
                    }`}>
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${
                          request.status === 'approved' 
                            ? 'bg-gradient-to-br from-green-500 to-green-700' 
                            : 'bg-gradient-to-br from-red-500 to-red-700'
                        }`}>
                          {request.status === 'approved' ? (
                            <CheckCircle className="w-6 h-6 text-white" />
                          ) : (
                            <XCircle className="w-6 h-6 text-white" />
                          )}
                        </div>
                        <div className="flex-1">
                          <h3 className="font-bold text-gray-900 text-lg">
                            {request.status === 'approved' ? '🎉 تم اعتماد الطلب بالكامل!' : '❌ تم رفض الطلب'}
                          </h3>
                          <p className="text-sm text-gray-700 mt-1">
                            {request.status === 'approved' 
                              ? 'جميع مستويات الاعتماد قامت بالموافقة على الطلب'
                              : 'تم رفض الطلب من أحد المستويات'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}

          {/* Empty State */}
          {relevantSettings.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <AlertCircle className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p className="font-medium">لم يتم تكوين مسار اعتماد لهذا النوع</p>
              <p className="text-sm">يرجى التواصل مع المسؤول لإضافة مستويات الاعتماد</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}