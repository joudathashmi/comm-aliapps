import React, { useState, useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, DollarSign } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

const GaugeChart = ({ value, max = 100 }) => {
  const percentage = (value / max) * 100;
  const segments = 50;
  const segmentAngle = 180 / segments;
  
  return (
    <div className="relative w-full max-w-xs mx-auto" style={{ aspectRatio: "2/1" }}>
      <svg viewBox="0 0 200 100" className="w-full">
        {/* Background segments */}
        {Array.from({ length: segments }).map((_, i) => {
          const startAngle = 180 - (i * segmentAngle);
          const endAngle = startAngle - segmentAngle + 2;
          const isActive = i < (segments * percentage / 100);
          
          const startRad = (startAngle * Math.PI) / 180;
          const endRad = (endAngle * Math.PI) / 180;
          
          const innerRadius = 60;
          const outerRadius = 80;
          
          const x1 = 100 + innerRadius * Math.cos(startRad);
          const y1 = 100 - innerRadius * Math.sin(startRad);
          const x2 = 100 + outerRadius * Math.cos(startRad);
          const y2 = 100 - outerRadius * Math.sin(startRad);
          const x3 = 100 + outerRadius * Math.cos(endRad);
          const y3 = 100 - outerRadius * Math.sin(endRad);
          const x4 = 100 + innerRadius * Math.cos(endRad);
          const y4 = 100 - innerRadius * Math.sin(endRad);
          
          const path = `M ${x1} ${y1} L ${x2} ${y2} A ${outerRadius} ${outerRadius} 0 0 0 ${x3} ${y3} L ${x4} ${y4} A ${innerRadius} ${innerRadius} 0 0 1 ${x1} ${y1}`;
          
          return (
            <path
              key={i}
              d={path}
              fill={isActive ? "#3b82f6" : "#e5e7eb"}
              className="transition-all duration-300"
            />
          );
        })}
        
        {/* Center circle background */}
        <circle cx="100" cy="100" r="55" fill="white" />
        
        {/* Value text */}
        <text
          x="100"
          y="90"
          textAnchor="middle"
          className="text-5xl font-bold"
          fill="#1f2937"
        >
          {value}
        </text>
      </svg>
    </div>
  );
};

export default function FinancialKPIs({ requests = [], isLoading }) {
  const [selectedPeriod, setSelectedPeriod] = useState('all');
  
  const periods = [
    { key: 'all', label: 'الكل' },
    { key: 'today', label: 'اليوم' },
    { key: 'yesterday', label: 'أمس' },
    { key: 'week', label: 'هذا الأسبوع' },
    { key: 'month', label: 'هذا الشهر' },
    { key: 'year', label: 'هذا العام' },
  ];
  
  const { filteredCount, filteredAmount } = useMemo(() => {
    // تصفية الطلبات - استبعاد الطلبات الآلية من الإحصائيات المالية
    let filteredRequests = requests.filter(r => r.status !== 'automated_generated');
    
    if (selectedPeriod !== 'all') {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      
      filteredRequests = requests.filter(req => {
        const reqDate = new Date(req.created_date);
        
        switch (selectedPeriod) {
          case 'today':
            return reqDate >= today;
          
          case 'yesterday':
            const yesterday = new Date(today);
            yesterday.setDate(yesterday.getDate() - 1);
            return reqDate >= yesterday && reqDate < today;
          
          case 'week':
            const weekStart = new Date(today);
            weekStart.setDate(weekStart.getDate() - weekStart.getDay());
            return reqDate >= weekStart;
          
          case 'month':
            const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
            return reqDate >= monthStart;
          
          case 'year':
            const yearStart = new Date(now.getFullYear(), 0, 1);
            return reqDate >= yearStart;
          
          default:
            return true;
        }
      });
    }
    
    return {
      filteredCount: filteredRequests.length,
      filteredAmount: filteredRequests.reduce((sum, r) => sum + (r.amount || 0), 0)
    };
  }, [requests, selectedPeriod]);
  
  if (isLoading) {
    return (
      <Card className="shadow-lg">
        <CardContent className="p-8">
          <div className="animate-pulse">
            <div className="h-10 bg-gray-200 rounded mb-6"></div>
            <div className="h-64 bg-gray-200 rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card className="shadow-lg border-none rounded-2xl">
      <CardHeader className="border-b bg-white rounded-t-2xl">
        <CardTitle className="text-xl text-center">إجمالي الموافقات المالية</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {/* Period filters */}
        <div className="flex flex-wrap gap-2 justify-center mb-8">
          {periods.map(period => (
            <button
              key={period.key}
              onClick={() => setSelectedPeriod(period.key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                selectedPeriod === period.key
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {period.label}
            </button>
          ))}
        </div>
        
        {/* Gauge Chart */}
        <div className="mb-6">
          <GaugeChart value={filteredCount} max={Math.max(100, filteredCount)} />
        </div>
        
        {/* Amount Display */}
        <div className="bg-gradient-to-br from-indigo-600 via-blue-700 to-blue-900 rounded-xl p-6 mb-6 shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-sm font-medium mb-1">إجمالي المبالغ</p>
              <h2 className="text-3xl font-bold text-white">
                {filteredAmount.toLocaleString('ar-SA')}
                <span className="text-lg mr-2">ريال</span>
              </h2>
            </div>
            <div className="w-14 h-14 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
              <DollarSign className="w-7 h-7 text-white" />
            </div>
          </div>
        </div>
        
        {/* Details Button */}
        <Link to={createPageUrl("Requests")} className="block">
          <Button 
            variant="outline" 
            className="w-full bg-gray-50 hover:bg-gray-100 text-gray-700 border-gray-300"
          >
            التفاصيل
            <ArrowLeft className="w-4 h-4 mr-2" />
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}