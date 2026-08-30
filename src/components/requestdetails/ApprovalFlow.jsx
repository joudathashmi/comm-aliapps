import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle, XCircle, Clock, ArrowDown } from "lucide-react";
import ApprovalFlowTime from "./ApprovalFlowTime";
import { formatDateTime } from "@/components/utils/dateHelpers";

const roleLabels = {
  accountant: "محاسب",
  senior_accountant: "رئيس حسابات",
  cfo: "مدير مالي",
  ceo: "مدير عام"
};

export default function ApprovalFlow({ approvals, settings, request, isLoading }) {
  if (isLoading) {
    return (
      <Card className="shadow-lg border-none">
        <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
          <CardTitle className="text-xl">مسار الاعتماد</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <Skeleton className="h-64" />
        </CardContent>
      </Card>
    );
  }

  const relevantSettings = settings
    .filter(s => s.request_type_id === request.request_type_id)
    .filter(s => !s.amount_threshold || request.amount >= s.amount_threshold)
    .sort((a, b) => a.level - b.level);

  const getApprovalForLevel = (level) => {
    return approvals.find(a => a.level === level);
  };

  return (
    <Card className="shadow-lg border-none">
      <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
        <CardTitle className="text-xl">مسار الاعتماد</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="space-y-4">
          {relevantSettings.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p className="text-sm">لم يتم تكوين مسار اعتماد لهذا النوع</p>
            </div>
          ) : (
            relevantSettings.map((setting, index) => {
              const approval = getApprovalForLevel(setting.level);
              const isCurrentLevel = request.current_level + 1 === setting.level && request.status === 'pending';
              const isPending = !approval && setting.level <= request.current_level + 1;
              const isFuture = setting.level > request.current_level + 1;

              return (
                <div key={setting.id}>
                  <div className={`p-4 rounded-lg border-2 ${
                    approval?.status === 'approved' ? 'bg-green-50 border-green-200' :
                    approval?.status === 'rejected' ? 'bg-red-50 border-red-200' :
                    isCurrentLevel ? 'bg-amber-50 border-amber-300 animate-pulse' :
                    isFuture ? 'bg-gray-50 border-gray-200' :
                    'bg-blue-50 border-blue-200'
                  }`}>
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {approval?.status === 'approved' ? (
                          <CheckCircle className="w-5 h-5 text-green-600" />
                        ) : approval?.status === 'rejected' ? (
                          <XCircle className="w-5 h-5 text-red-600" />
                        ) : isCurrentLevel ? (
                          <Clock className="w-5 h-5 text-amber-600" />
                        ) : (
                          <div className="w-5 h-5 rounded-full border-2 border-gray-400" />
                        )}
                        <span className="font-semibold text-gray-900">
                          المستوى {setting.level}
                        </span>
                      </div>
                      {approval?.status === 'approved' ? (
                        <Badge className="bg-green-100 text-green-800">معتمد</Badge>
                      ) : approval?.status === 'rejected' ? (
                        <Badge className="bg-red-100 text-red-800">مرفوض</Badge>
                      ) : isCurrentLevel ? (
                        <Badge className="bg-amber-100 text-amber-800">قيد المراجعة</Badge>
                      ) : (
                        <Badge className="bg-gray-100 text-gray-800">بانتظار</Badge>
                      )}
                    </div>

                    <p className="text-sm text-gray-700 mb-1">
                      {roleLabels[setting.role_required] || setting.description || 'مستوى اعتماد'}
                    </p>

                    {setting.amount_threshold && (
                      <p className="text-xs text-gray-500">
                        الحد: {setting.amount_threshold.toLocaleString('ar-SA')} ريال
                      </p>
                    )}

                    {/* Time tracking */}
                    {approval && (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <ApprovalFlowTime approval={approval} levelSettings={setting} />
                        
                        <p className="text-xs text-gray-600 mb-1 mt-2">
                          <span className="font-semibold">المعتمد:</span> {approval.approver_email}
                        </p>
                        {approval.action_date && (
                          <p className="text-xs text-gray-600 mb-1">
                            <span className="font-semibold">التاريخ:</span>{' '}
                            {formatDateTime(approval.action_date)}
                          </p>
                        )}
                        {approval.comment && (
                          <p className="text-xs text-gray-700 mt-2 bg-white p-2 rounded">
                            {approval.comment}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {index < relevantSettings.length - 1 && (
                    <div className="flex justify-center py-2">
                      <ArrowDown className="w-5 h-5 text-gray-400" />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}