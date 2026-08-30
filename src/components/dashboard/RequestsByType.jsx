import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const typeLabels = {
  supplier_payment: "دفع لمورد",
  cash_advance: "صرف نقدي",
  employee_advance: "سلفة موظف",
  settlement: "تسوية",
  bank_transfer: "تحويل بنكي",
  invoice_approval: "اعتماد فاتورة",
  credit_limit: "حد ائتماني",
  customer_discount: "خصم عميل"
};

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

export default function RequestsByType({ requests, isLoading }) {
  if (isLoading) {
    return (
      <Card className="shadow-lg border-none">
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64" />
        </CardContent>
      </Card>
    );
  }

  const typeCount = {};
  requests.forEach(req => {
    typeCount[req.request_type] = (typeCount[req.request_type] || 0) + 1;
  });

  const data = Object.entries(typeCount)
    .map(([type, count], index) => ({
      type,
      name: typeLabels[type] || type,
      value: count,
      color: COLORS[index % COLORS.length]
    }))
    .sort((a, b) => b.value - a.value);

  const totalRequests = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <Card className="shadow-lg border-none rounded-2xl">
      <CardHeader className="border-b bg-white rounded-t-2xl">
        <CardTitle className="text-xl">الطلبات حسب النوع</CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        {data.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <p>لا توجد بيانات للعرض</p>
          </div>
        ) : (
          <TooltipProvider>
            <div className="mb-4 text-center">
              <span className="text-sm text-gray-500">إجمالي عدد الطلبات: </span>
              <span className="text-lg font-bold text-gray-900">{totalRequests}</span>
            </div>
            <div className="space-y-3">
              {data.map((item, index) => {
                const percentage = ((item.value / totalRequests) * 100).toFixed(1);
                return (
                  <Tooltip key={index}>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer">
                        <div 
                          className="w-12 h-12 rounded-md shadow-sm flex items-center justify-center text-white font-bold"
                          style={{ backgroundColor: item.color }}
                        >
                          {item.value}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-medium text-gray-900">{item.name}</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className="h-2 rounded-full transition-all"
                              style={{ 
                                width: `${percentage}%`,
                                backgroundColor: item.color
                              }}
                            ></div>
                          </div>
                        </div>
                        <span className="text-sm text-gray-500 font-medium">{percentage}%</span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-sm">العدد: {item.value} ({percentage}%)</p>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </TooltipProvider>
        )}
      </CardContent>
    </Card>
  );
}