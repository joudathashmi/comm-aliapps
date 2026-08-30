import React, { useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Printer, ArrowRight, Building2, Shield, User, Phone } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function ApprovalPolicyReport() {
  const navigate = useNavigate();
  const printRef = useRef();

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list(),
  });

  const { data: requestTypes = [], isLoading: typesLoading } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: approvalSettings = [], isLoading: settingsLoading } = useQuery({
    queryKey: ['approval-settings-all'],
    queryFn: () => base44.entities.ApprovalSettings.list(),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
  });

  const handlePrint = () => {
    window.print();
  };

  const getCompanyName = (companyId) => {
    return companies.find(c => c.id === companyId)?.company_name || '-';
  };

  const getUserName = (userId) => {
    return users.find(u => u.id === userId)?.full_name || 'غير معروف';
  };

  const getUserPhone = (userId) => {
    return users.find(u => u.id === userId)?.phone_number || '-';
  };

  const activeRequestTypes = requestTypes.filter(t => t.is_active !== false);
  const isLoading = typesLoading || settingsLoading;

  const currentDate = new Date().toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <div className="min-h-screen bg-gray-50 p-6" dir="rtl">
      {/* No-Print Header */}
      <div className="max-w-7xl mx-auto mb-6 print:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate(createPageUrl("Settings"))} className="hover:bg-gray-100">
              <ArrowRight className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">سياسات الاعتماد</h1>
              <p className="text-gray-600">تقرير شامل لجميع أنواع الموافقات ومستويات الاعتماد</p>
            </div>
          </div>
          <Button onClick={handlePrint} className="bg-gradient-to-r from-blue-600 to-blue-700">
            <Printer className="w-5 h-5 ml-2" />
            طباعة التقرير
          </Button>
        </div>
      </div>

      {/* Print Content */}
      <div ref={printRef} className="max-w-7xl mx-auto bg-white shadow-lg print:shadow-none">
        {isLoading ? (
          <div className="p-12 space-y-6">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : (
          <div className="p-8 print:p-12">
            {/* Header */}
            <div className="border-b-4 border-blue-600 pb-6 mb-8">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-blue-800 rounded-xl flex items-center justify-center">
                    <Shield className="w-10 h-10 text-white" />
                  </div>
                  <div>
                    <h1 className="text-3xl font-bold text-gray-900">سياسات الاعتماد المالي</h1>
                    <p className="text-gray-600 text-lg mt-1">نظام إدارة الموافقات والصلاحيات</p>
                  </div>
                </div>
                <div className="text-left">
                  <p className="text-sm text-gray-500">تاريخ الطباعة</p>
                  <p className="font-semibold text-gray-900">{currentDate}</p>
                </div>
              </div>
              
              {companies.length > 0 && (
                <div className="flex items-center gap-2 text-gray-700 mt-4">
                  <Building2 className="w-5 h-5" />
                  <span className="font-semibold">الشركة:</span>
                  <span>{companies[0].company_name}</span>
                </div>
              )}
            </div>

            {/* Empty State */}
            {activeRequestTypes.length === 0 ? (
              <div className="text-center py-16">
                <Shield className="w-20 h-20 mx-auto text-gray-300 mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  لا توجد سياسات اعتماد محددة
                </h3>
                <p className="text-gray-600">
                  يرجى إضافة أنواع الموافقات ومستويات الاعتماد من صفحة الإعدادات
                </p>
              </div>
            ) : (
              <div className="space-y-12">
                {activeRequestTypes.map((requestType, typeIndex) => {
                  const typeLevels = approvalSettings
                    .filter(s => s.request_type_id === requestType.id)
                    .sort((a, b) => a.level - b.level);

                  return (
                    <div key={requestType.id} className="page-break-inside-avoid">
                      {/* Request Type Header */}
                      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6 mb-6 border-2 border-blue-200">
                        <div className="flex items-center justify-between mb-3">
                          <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                            <span className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">
                              {typeIndex + 1}
                            </span>
                            {requestType.type_name_ar}
                          </h2>
                          <div className="text-sm text-gray-600">
                            <span className="font-semibold">الشركة:</span> {getCompanyName(requestType.company_id)}
                          </div>
                        </div>
                        {requestType.description && (
                          <p className="text-gray-700 mr-14">{requestType.description}</p>
                        )}
                      </div>

                      {/* Approval Levels Table */}
                      {typeLevels.length > 0 ? (
                        <div className="overflow-hidden border border-gray-300 rounded-lg">
                          <table className="w-full">
                            <thead>
                              <tr className="bg-gray-100">
                                <th className="px-4 py-3 text-right font-bold text-gray-900 border-b border-gray-300 w-24">
                                  المستوى
                                </th>
                                <th className="px-4 py-3 text-right font-bold text-gray-900 border-b border-gray-300">
                                  الوصف
                                </th>
                                <th className="px-4 py-3 text-right font-bold text-gray-900 border-b border-gray-300">
                                  المعتمدون
                                </th>
                                <th className="px-4 py-3 text-right font-bold text-gray-900 border-b border-gray-300 w-40">
                                  الحد الأدنى للمبلغ
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {typeLevels.map((level, index) => (
                                <tr 
                                  key={level.id} 
                                  className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}
                                >
                                  <td className="px-4 py-4 border-b border-gray-200">
                                    <div className="flex items-center justify-center w-10 h-10 bg-blue-600 text-white rounded-full font-bold">
                                      {level.level}
                                    </div>
                                  </td>
                                  <td className="px-4 py-4 border-b border-gray-200">
                                    <p className="font-semibold text-gray-900">
                                      {level.description || `مستوى الاعتماد ${level.level}`}
                                    </p>
                                  </td>
                                  <td className="px-4 py-4 border-b border-gray-200">
                                    <div className="space-y-2">
                                      {(level.approver_user_ids || []).map((userId) => (
                                        <div key={userId} className="flex items-center gap-2 text-sm">
                                          <User className="w-4 h-4 text-gray-500 flex-shrink-0" />
                                          <div className="flex-1">
                                            <span className="font-medium text-gray-900">{getUserName(userId)}</span>
                                            <div className="flex items-center gap-1 text-gray-600 text-xs mt-0.5">
                                              <Phone className="w-3 h-3" />
                                              {getUserPhone(userId)}
                                            </div>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </td>
                                  <td className="px-4 py-4 border-b border-gray-200 text-center">
                                    {level.amount_threshold > 0 ? (
                                      <div>
                                        <p className="font-bold text-lg text-gray-900">
                                          {level.amount_threshold.toLocaleString('ar-SA')}
                                        </p>
                                        <p className="text-xs text-gray-600">ريال سعودي</p>
                                      </div>
                                    ) : (
                                      <span className="text-gray-500 text-sm">جميع المبالغ</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="text-center py-8 bg-gray-50 rounded-lg border border-gray-200">
                          <p className="text-gray-600">لم يتم تكوين مستويات اعتماد لهذا النوع</p>
                        </div>
                      )}

                      {/* Notes Section */}
                      {typeLevels.length > 0 && (
                        <div className="mt-4 p-4 bg-amber-50 rounded-lg border border-amber-200">
                          <p className="text-sm text-amber-900">
                            <strong>ملاحظة:</strong> يتم اعتماد الطلبات بالتسلسل من المستوى الأول حتى المستوى الأخير.
                            {typeLevels.some(l => l.amount_threshold > 0) && ' الحدود المالية تُطبق تلقائياً حسب مبلغ الطلب.'}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Footer */}
            <div className="mt-12 pt-6 border-t-2 border-gray-300">
              <div className="grid grid-cols-3 gap-8 text-sm">
                <div>
                  <p className="font-semibold text-gray-900 mb-1">المُعِد:</p>
                  <p className="text-gray-600">نظام الموافقات المالية</p>
                </div>
                <div>
                  <p className="font-semibold text-gray-900 mb-1">التاريخ:</p>
                  <p className="text-gray-600">{currentDate}</p>
                </div>
                <div>
                  <p className="font-semibold text-gray-900 mb-1">رقم الإصدار:</p>
                  <p className="text-gray-600">1.0</p>
                </div>
              </div>
              <div className="mt-6 text-center text-xs text-gray-500">
                <p>هذا المستند تم إنشاؤه آلياً من نظام إدارة الموافقات المالية</p>
                <p className="mt-1">يُرجى مراجعة الإعدادات بشكل دوري للتأكد من دقة البيانات</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Print Styles */}
      <style>{`
        @media print {
          body {
            background: white !important;
          }
          
          .print\\:hidden {
            display: none !important;
          }
          
          .print\\:shadow-none {
            box-shadow: none !important;
          }
          
          .page-break-inside-avoid {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          
          @page {
            margin: 2cm;
            size: A4;
          }
        }
      `}</style>
    </div>
  );
}