import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

const statusLabels = {
  automated_generated: "طلب آلي يحتاج تأكيد",
  draft: "مسودة",
  returned_for_edit: "معادة للتعديل",
  pending: "قيد الاعتماد",
  approved: "معتمد",
  rejected: "مرفوض",
  cancelled: "ملغي",
  financially_executed: "بإنتظار التنفيذ المالي",
  accounting_recorded: "بإنتظار التقييد المحاسبي",
  completed: "مكتمل"
};

export default function ApprovalStats({ requests, isLoading }) {
  if (isLoading) {
    return (
      <Card className="shadow-lg border-none">
        <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
          <CardTitle>إحصائيات الاعتماد</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <Skeleton className="h-64" />
        </CardContent>
      </Card>
    );
  }

  const statusCounts = Object.keys(statusLabels).reduce((acc, status) => {
    const count = requests.filter(r => r.status === status).length;
    if (count > 0) {
      acc.push({ status: statusLabels[status], count });
    }
    return acc;
  }, []);

  if (statusCounts.length === 0) {
    return (
      <Card className="shadow-lg border-none">
        <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
          <CardTitle>إحصائيات الاعتماد</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <p className="text-center text-gray-500 py-8">لا توجد بيانات لعرضها</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-lg border-none">
      <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
        <CardTitle>إحصائيات الاعتماد</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={statusCounts}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="status" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="count" fill="#3b82f6" name="عدد الطلبات" />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}