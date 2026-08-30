import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckSquare } from "lucide-react";

export default function Tasks() {
  return (
    <div className="p-6 md:p-8 min-h-screen" dir="rtl">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
              نظام إدارة المهام
            </h1>
            <p className="text-gray-600">
              إدارة ومتابعة المهام
            </p>
          </div>
        </div>

        <Card className="shadow-lg border-none">
          <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
            <CardTitle className="flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-blue-600" />
              المهام
            </CardTitle>
          </CardHeader>
          <CardContent className="p-12">
            <div className="text-center text-gray-500">
              <CheckSquare className="w-16 h-16 mx-auto mb-4 text-gray-300" />
              <p className="text-lg">سيتم إضافة محتوى نظام المهام قريباً</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}