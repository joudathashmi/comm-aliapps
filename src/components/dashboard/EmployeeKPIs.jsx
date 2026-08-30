import React, { useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { CheckCircle2, Clock, XCircle, TrendingUp, Users, Info } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const KPICard = ({ title, value, icon: Icon, gradient, subtitle, tooltip, linkTo }) => {
  const content = (
    <div className="flex items-start justify-between mb-4">
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <p className="text-white/80 text-sm font-medium">{title}</p>
          {tooltip && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="w-4 h-4 text-white/60 cursor-help" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs bg-gray-900 text-white p-3">
                  <p className="text-sm">{tooltip}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        <h3 className="text-4xl font-bold">{value}</h3>
        {subtitle && <p className="text-white/70 text-xs mt-2">{subtitle}</p>}
      </div>
      <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
        <Icon className="w-6 h-6" />
      </div>
    </div>
  );

  if (linkTo) {
    return (
      <Link to={linkTo} className={`bg-gradient-to-br ${gradient} rounded-xl p-6 text-white shadow-lg hover:shadow-xl transition-all hover:scale-105 block`}>
        {content}
      </Link>
    );
  }

  return (
    <div className={`bg-gradient-to-br ${gradient} rounded-xl p-6 text-white shadow-lg hover:shadow-xl transition-all`}>
      {content}
    </div>
  );
};

export default function EmployeeKPIs({ requests = [], approvals = [], isLoading }) {
  const stats = useMemo(() => {
    // إحصائيات الاعتمادات
    const totalApprovals = approvals.length;
    const approvedCount = approvals.filter(a => a.status === 'approved').length;
    const pendingCount = approvals.filter(a => a.status === 'pending').length;
    const rejectedCount = approvals.filter(a => a.status === 'rejected').length;
    
    // حساب متوسط وقت الاعتماد (بالساعات)
    const completedApprovals = approvals.filter(a => 
      a.status === 'approved' && a.start_date && a.action_date
    );
    
    let avgApprovalTime = 0;
    if (completedApprovals.length > 0) {
      const totalMinutes = completedApprovals.reduce((sum, approval) => {
        const start = new Date(approval.start_date);
        const end = new Date(approval.action_date);
        const minutes = (end - start) / (1000 * 60);
        return sum + minutes;
      }, 0);
      
      avgApprovalTime = Math.round(totalMinutes / completedApprovals.length / 60); // تحويل إلى ساعات
    }
    
    // معدل الموافقة
    const completedCount = approvedCount + rejectedCount;
    const approvalRate = completedCount > 0 ? Math.round((approvedCount / completedCount) * 100) : 0;
    
    // عدد المعتمدين الفريدين
    const uniqueApprovers = new Set(approvals.map(a => a.approver_email)).size;
    
    return {
      totalApprovals,
      approvedCount,
      pendingCount,
      rejectedCount,
      avgApprovalTime,
      approvalRate,
      uniqueApprovers
    };
  }, [approvals]);
  
  if (isLoading) {
    return (
      <Card className="shadow-lg">
        <CardContent className="p-8">
          <div className="animate-pulse">
            <div className="h-10 bg-gray-200 rounded mb-6"></div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Array(4).fill(0).map((_, i) => (
                <div key={i} className="h-32 bg-gray-200 rounded-xl"></div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card className="shadow-lg border-none">
      <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
        <CardTitle className="text-xl">مؤشرات أداء الموظفين</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <KPICard
            title="الاعتمادات المكتملة"
            value={stats.approvedCount}
            icon={CheckCircle2}
            gradient="from-green-500 to-emerald-600"
            subtitle={`من إجمالي ${stats.totalApprovals} موافقة فردية - اضغط للتفاصيل`}
            tooltip={`المصدر: جدول Approval (سجلات الموافقات)\n\nالحساب:\n• الرقم ${stats.approvedCount} = عدد السجلات التي حالتها 'approved'\n• الرقم ${stats.totalApprovals} = إجمالي عدد سجلات الموافقات في النظام\n\nمثال توضيحي: إذا كان لديك 10 طلبات، وكل طلب يمر بـ 3 مستويات اعتماد، سيكون لديك 30 سجل موافقة في الجدول. إذا تمت الموافقة على 24 منها، فالرقم سيكون 24 من 34 (إذا كان هناك 4 موافقات إضافية لطلبات أخرى).\n\nملاحظة: الرقم في التقرير قد يختلف قليلاً حسب التصفية المطبقة أو صلاحيات المستخدم. الرقم هنا يعرض جميع السجلات في جدول Approval بدون تصفية.\n\nللمراجعة التفصيلية: اضغط على البطاقة للانتقال إلى تقرير أداء الموافقات حيث يمكنك رؤية كل موافقة وحالتها بالتفصيل.`}
            linkTo={createPageUrl("RequestsReport")}
          />
          
          <KPICard
            title="الاعتمادات المعلقة"
            value={stats.pendingCount}
            icon={Clock}
            gradient="from-amber-500 to-orange-600"
            subtitle="موافقة بانتظار القرار - اضغط للتفاصيل"
            tooltip="عدد الموافقات الفردية التي لم يتم البت فيها بعد. هذه هي الموافقات التي وصلت للمعتمدين ولم يتخذوا قراراً بشأنها بعد (موافقة أو رفض). كل طلب قد يحتوي على عدة موافقات حسب عدد مستويات الاعتماد المطلوبة."
            linkTo={createPageUrl("Requests") + "?approvalStatus=pending"}
          />
          
          <KPICard
            title="متوسط وقت الاعتماد"
            value={stats.avgApprovalTime}
            icon={TrendingUp}
            gradient="from-blue-500 to-indigo-600"
            subtitle="ساعة"
            tooltip="متوسط الوقت الذي يستغرقه المعتمد لاتخاذ قرار الموافقة أو الرفض. يتم حسابه من خلال: (مجموع الفرق بين تاريخ البدء وتاريخ اتخاذ القرار لجميع الاعتمادات المكتملة) ÷ (عدد الاعتمادات المكتملة)."
          />
          
          <KPICard
            title="معدل الموافقة"
            value={`${stats.approvalRate}%`}
            icon={TrendingUp}
            gradient="from-purple-500 to-violet-600"
            subtitle={`${stats.approvedCount} من ${stats.approvedCount + stats.rejectedCount}`}
            tooltip="نسبة الاعتمادات المقبولة من إجمالي الاعتمادات المكتملة (مقبولة + مرفوضة). الصيغة: (عدد الموافقات ÷ (عدد الموافقات + عدد الرفضات)) × 100"
          />
        </div>
        
        {/* معلومات إضافية */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-50 rounded-lg p-4 text-center border">
            <Users className="w-6 h-6 text-gray-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-gray-900">{stats.uniqueApprovers}</p>
            <p className="text-sm text-gray-600">عدد المعتمدين</p>
          </div>
          
          <div className="bg-red-50 rounded-lg p-4 text-center border border-red-100">
            <XCircle className="w-6 h-6 text-red-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-red-900">{stats.rejectedCount}</p>
            <p className="text-sm text-red-600">طلبات مرفوضة</p>
          </div>
          
          <div className="bg-blue-50 rounded-lg p-4 text-center border border-blue-100">
            <CheckCircle2 className="w-6 h-6 text-blue-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-blue-900">{requests.filter(r => r.status === 'completed').length}</p>
            <p className="text-sm text-blue-600">طلبات مكتملة</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}