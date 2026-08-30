import React, { useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Award, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function TopCreators({ requests = [], users = [], isLoading }) {
  const topCreators = useMemo(() => {
    const creatorsMap = new Map();
    
    requests.forEach(request => {
      const email = request.created_by;
      if (!creatorsMap.has(email)) {
        creatorsMap.set(email, {
          email,
          count: 0,
          totalAmount: 0
        });
      }
      
      const creator = creatorsMap.get(email);
      creator.count++;
      creator.totalAmount += request.amount || 0;
    });
    
    return Array.from(creatorsMap.values())
      .map(creator => {
        const user = users.find(u => u.email === creator.email);
        return {
          ...creator,
          name: user?.display_name || user?.full_name || creator.email,
          employeeNumber: user?.employee_number || ''
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [requests, users]);
  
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
  
  return (
    <Card className="shadow-lg border-none rounded-2xl">
      <CardHeader className="border-b bg-white rounded-t-2xl">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-500" />
          <CardTitle className="text-xl">أعلى الموظفين إنشاءً للموافقات</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        {topCreators.length === 0 ? (
          <p className="text-center text-gray-500 py-8">لا توجد بيانات</p>
        ) : (
          <div className="space-y-3 max-h-[600px] overflow-y-auto pl-2">
            {topCreators.map((creator, index) => (
              <Link 
                key={creator.email}
                to={`${createPageUrl("Requests")}?creatorEmail=${encodeURIComponent(creator.email)}`}
                className="block"
              >
                <div className="flex items-center gap-4 p-4 rounded-xl hover:bg-gradient-to-l hover:from-amber-50 hover:to-white transition-all cursor-pointer border border-transparent hover:border-amber-200">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-white ${
                    index === 0 ? 'bg-gradient-to-br from-amber-400 to-amber-600' :
                    index === 1 ? 'bg-gradient-to-br from-gray-300 to-gray-500' :
                    index === 2 ? 'bg-gradient-to-br from-orange-400 to-orange-600' :
                    'bg-gradient-to-br from-blue-400 to-blue-600'
                  }`}>
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-gray-900">{creator.name}</span>
                      {creator.employeeNumber && (
                        <Badge variant="outline" className="text-xs">
                          {creator.employeeNumber}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-gray-500">{creator.email}</p>
                  </div>
                  <div className="text-left">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className="bg-green-100 text-green-700 border-green-200">
                        {creator.count} طلب
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500">
                      {creator.totalAmount.toLocaleString('ar-SA')} ريال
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