import React, { useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Zap, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function FastestApprovers({ approvals = [], users = [], isLoading }) {
  const fastestApprovers = useMemo(() => {
    const approversMap = new Map();
    
    approvals.forEach(approval => {
      if ((approval.status === 'approved' || approval.status === 'rejected') && 
          approval.start_date && approval.action_date) {
        const email = approval.approver_email;
        
        if (!approversMap.has(email)) {
          approversMap.set(email, {
            email,
            totalTime: 0,
            count: 0,
            times: []
          });
        }
        
        const approver = approversMap.get(email);
        const start = new Date(approval.start_date);
        const end = new Date(approval.action_date);
        const minutes = (end - start) / (1000 * 60);
        
        approver.totalTime += minutes;
        approver.count++;
        approver.times.push(minutes);
      }
    });
    
    return Array.from(approversMap.values())
      .filter(a => a.count >= 3) // على الأقل 3 موافقات
      .map(approver => {
        const user = users.find(u => u.email === approver.email);
        return {
          ...approver,
          name: user?.display_name || user?.full_name || approver.email,
          employeeNumber: user?.employee_number || '',
          avgMinutes: Math.round(approver.totalTime / approver.count)
        };
      })
      .sort((a, b) => a.avgMinutes - b.avgMinutes);
  }, [approvals, users]);
  
  if (isLoading) {
    return (
      <Card className="shadow-lg border-none rounded-2xl">
        <CardContent className="p-8">
          <div className="animate-pulse">
            <div className="h-10 bg-gray-200 rounded mb-6"></div>
            <div className="space-y-4">
              {Array(5).fill(0).map((_, i) => (
                <div key={i} className="h-16 bg-gray-200 rounded"></div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }
  
  const formatTime = (minutes) => {
    if (minutes < 60) return `${minutes} دقيقة`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (mins === 0) return `${hours} ساعة`;
    return `${hours} ساعة ${mins} دقيقة`;
  };
  
  return (
    <Card className="shadow-lg border-none rounded-2xl">
      <CardHeader className="border-b bg-white rounded-t-2xl">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-green-500" />
          <CardTitle className="text-xl">أسرع الموظفين في الاعتماد</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        {fastestApprovers.length === 0 ? (
          <p className="text-center text-gray-500 py-8">لا توجد بيانات كافية</p>
        ) : (
          <div className="space-y-3 max-h-[600px] overflow-y-auto pl-2">
            {fastestApprovers.map((approver, index) => (
              <Link 
                key={approver.email}
                to={`${createPageUrl("RequestsReport")}?approverEmail=${encodeURIComponent(approver.email)}`}
                className="block"
              >
                <div className="flex items-center gap-4 p-4 rounded-xl hover:bg-gradient-to-l hover:from-green-50 hover:to-white transition-all cursor-pointer border border-transparent hover:border-green-200">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-white ${
                    index === 0 ? 'bg-gradient-to-br from-green-400 to-green-600' :
                    index === 1 ? 'bg-gradient-to-br from-teal-400 to-teal-600' :
                    index === 2 ? 'bg-gradient-to-br from-blue-400 to-blue-600' :
                    'bg-gradient-to-br from-indigo-400 to-indigo-600'
                  }`}>
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-gray-900">{approver.name}</span>
                      {approver.employeeNumber && (
                        <Badge variant="outline" className="text-xs">
                          {approver.employeeNumber}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-gray-500">{approver.email}</p>
                  </div>
                  <div className="text-left">
                    <div className="flex items-center gap-2 mb-1">
                      <Clock className="w-4 h-4 text-green-600" />
                      <span className="font-bold text-green-700">
                        {formatTime(approver.avgMinutes)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">
                      متوسط من {approver.count} موافقة
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}