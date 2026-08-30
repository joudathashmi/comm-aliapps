import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Building2, FileText, Filter, ArrowUpDown, ArrowUp, ArrowDown, ChevronRight } from "lucide-react";
import {
  FileText as FileIcon,
  DollarSign,
  Users,
  CreditCard,
  Wallet,
  Receipt,
  TrendingUp,
  Tag,
  Briefcase,
} from "lucide-react";

// Icon mapping
const iconMap = {
  FileText: FileIcon,
  DollarSign,
  Users,
  CreditCard,
  Wallet,
  Receipt,
  TrendingUp,
  Tag,
  Briefcase,
};

// Default gradients for cards
const defaultGradients = [
  "from-blue-500 to-blue-700",
  "from-green-500 to-green-700",
  "from-purple-500 to-purple-700",
  "from-orange-500 to-orange-700",
  "from-pink-500 to-pink-700",
  "from-indigo-500 to-indigo-700",
  "from-red-500 to-red-700",
  "from-teal-500 to-teal-700",
];

export default function RequestTypeSelector({ onSelectType, requestTypes: propRequestTypes }) {
  const [selectedCompany, setSelectedCompany] = useState("all");
  const [selectedDepartment, setSelectedDepartment] = useState("all");
  const [sortOrder, setSortOrder] = useState("asc"); // 'asc' or 'desc'

  const { data: fetchedRequestTypes = [], isLoading: typesLoading } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
    enabled: !propRequestTypes // Only fetch if not provided via props
  });

  const { data: companies = [], isLoading: companiesLoading } = useQuery({
    queryKey: ['companies'],
    queryFn: () => base44.entities.Company.list('created_date'),
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: () => base44.entities.Department.list(),
  });

  // Use prop request types if provided, otherwise use fetched ones
  const requestTypes = propRequestTypes || fetchedRequestTypes;
  const activeRequestTypes = requestTypes.filter(t => t.is_active !== false);
  const activeCompanies = companies.filter(c => c.is_active !== false);

  // Filter request types by selected company and department
  const filteredRequestTypes = activeRequestTypes
    .filter(t => {
      const companyMatch = selectedCompany === "all" || t.company_id === selectedCompany;
      const departmentMatch = selectedDepartment === "all" || 
                             (selectedDepartment === "none" && !t.department_id) ||
                             t.department_id === selectedDepartment;
      return companyMatch && departmentMatch;
    })
    .sort((a, b) => {
      const orderA = a.display_order ?? 0;
      const orderB = b.display_order ?? 0;
      return sortOrder === "asc" ? orderA - orderB : orderB - orderA;
    });

  // Count types per company
  const companyCounts = {
    all: activeRequestTypes.length,
    ...activeCompanies.reduce((acc, company) => {
      acc[company.id] = activeRequestTypes.filter(t => t.company_id === company.id).length;
      return acc;
    }, {})
  };

  // Filter companies to only show those with at least one request type
  const companiesWithTypes = activeCompanies.filter(company => 
    (companyCounts[company.id] || 0) > 0
  );

  const isLoading = !propRequestTypes && (typesLoading || companiesLoading);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array(6).fill(0).map((_, i) => (
          <Skeleton key={i} className="h-48 rounded-xl" />
        ))}
      </div>
    );
  }

  if (activeRequestTypes.length === 0) {
    return (
      <Card className="p-12 text-center shadow-lg border-none">
        <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          لا توجد أنواع طلبات متاحة
        </h3>
        <p className="text-gray-600">
          يرجى التواصل مع المسؤول لإضافة أنواع الطلبات
        </p>
      </Card>
    );
  }

  const activeDepartments = departments
    .filter(d => d.is_active !== false)
    .sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
  
  const filteredDepartments = selectedCompany === "all" 
    ? activeDepartments
    : activeDepartments.filter(d => d.company_id === selectedCompany);

  // Count request types per department
  const departmentCounts = {
    all: activeRequestTypes.filter(t => selectedCompany === "all" || t.company_id === selectedCompany).length,
    none: activeRequestTypes.filter(t => {
      const companyMatch = selectedCompany === "all" || t.company_id === selectedCompany;
      return companyMatch && !t.department_id;
    }).length,
    ...filteredDepartments.reduce((acc, dept) => {
      acc[dept.id] = activeRequestTypes.filter(t => {
        const companyMatch = selectedCompany === "all" || t.company_id === selectedCompany;
        return companyMatch && t.department_id === dept.id;
      }).length;
      return acc;
    }, {})
  };

  return (
    <div className="space-y-4" dir="rtl">
      {/* Companies and Departments Header */}
      <div className="flex items-center gap-3 pb-3 border-b border-gray-200 overflow-x-auto" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        <style>{`
          div::-webkit-scrollbar {
            display: none;
          }
        `}</style>

        {/* Show Companies when no company is selected */}
        {selectedCompany === "all" && (
          <div className="flex items-center gap-2 flex-nowrap">
            <Building2 className="w-4 h-4 text-gray-600 flex-shrink-0" />
            <div className="flex gap-2 flex-nowrap">
              {companiesWithTypes.map((company) => (
                <button
                  key={company.id}
                  onClick={() => { 
                    setSelectedCompany(company.id); 
                    setSelectedDepartment("all");
                  }}
                  className={`px-3 py-1.5 rounded-lg transition-all text-sm font-medium flex items-center gap-1.5 whitespace-nowrap ${
                    selectedCompany === company.id
                      ? "bg-indigo-600 text-white shadow-md"
                      : "bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200"
                  }`}
                >
                  {company.logo_url ? (
                    <img 
                      src={company.logo_url} 
                      alt={company.company_name}
                      className="w-4 h-4 object-contain rounded"
                    />
                  ) : (
                    <Building2 className="w-4 h-4" />
                  )}
                  <span>{company.company_name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Show Departments when company is selected */}
        {selectedCompany !== "all" && filteredDepartments.length > 0 && (
          <div className="flex items-center gap-2 flex-nowrap">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedCompany("all");
                setSelectedDepartment("all");
              }}
              className="h-6 w-6 p-0 flex-shrink-0"
              title="رجوع"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
            <div className="flex gap-2 flex-nowrap">
              <button
                onClick={() => setSelectedDepartment("all")}
                className={`px-3 py-1.5 rounded-lg transition-all text-sm font-medium whitespace-nowrap ${
                  selectedDepartment === "all"
                    ? "bg-teal-600 text-white shadow-md"
                    : "bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200"
                }`}
              >
                جميع الأقسام
              </button>
              <button
                onClick={() => setSelectedDepartment("none")}
                className={`px-3 py-1.5 rounded-lg transition-all text-sm font-medium whitespace-nowrap ${
                  selectedDepartment === "none"
                    ? "bg-gray-600 text-white shadow-md"
                    : "bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200"
                }`}
              >
                بدون قسم
              </button>
              {filteredDepartments.map((dept) => (
                <button
                  key={dept.id}
                  onClick={() => setSelectedDepartment(dept.id)}
                  className={`px-3 py-1.5 rounded-lg transition-all text-sm font-medium whitespace-nowrap flex items-center gap-2 ${
                    selectedDepartment === dept.id
                      ? "bg-purple-600 text-white shadow-md"
                      : "bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200"
                  }`}
                >
                  <span>{dept.department_name_ar}</span>
                  <Badge variant="secondary" className={`${
                    selectedDepartment === dept.id 
                      ? "bg-white/20 text-white" 
                      : "bg-gray-200 text-gray-700"
                  } border-0`}>
                    {departmentCounts[dept.id] || 0}
                  </Badge>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Request Types Grid */}
      {filteredRequestTypes.length === 0 ? (
        <Card className="p-12 text-center shadow-lg border-none">
          <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            لا توجد أنواع طلبات متاحة
          </h3>
          <p className="text-gray-600">
            جرب اختيار فلاتر أخرى أو تواصل مع المسؤول
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredRequestTypes.map((type, index) => {
            const Icon = iconMap[type.icon] || FileIcon;
            const gradient = defaultGradients[index % defaultGradients.length];
            const company = companies.find(c => c.id === type.company_id);

            return (
              <Card
                key={type.id}
                className="cursor-pointer hover:shadow-2xl transition-all duration-300 hover-lift border-none overflow-hidden group relative"
                onClick={() => onSelectType(type.id)}
              >
                <div className={`h-2 bg-gradient-to-r ${gradient}`} />
                <div className="absolute top-3 left-3 text-xs text-gray-400 font-medium">
                  #{type.display_order ?? 0}
                </div>
                <CardHeader className="pb-4">
                 <div className="flex items-start justify-between mb-3">
                   <div className={`w-14 h-14 bg-gradient-to-br ${gradient} rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                     <Icon className="w-7 h-7 text-white" />
                   </div>
                   {activeCompanies.length > 1 && company && (
                     <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 flex items-center gap-1">
                       {company.logo_url ? (
                         <img 
                           src={company.logo_url} 
                           alt={company.company_name}
                           className="w-4 h-4 object-contain"
                         />
                       ) : (
                         <Building2 className="w-3 h-3" />
                       )}
                       {company.company_name}
                     </Badge>
                   )}
                 </div>
                 <CardTitle className="text-lg mb-2 group-hover:text-blue-600 transition-colors">
                   {type.type_name_ar}
                 </CardTitle>
                  {type.subtitle_ar && (
                    <p className="text-sm text-gray-500 font-normal mb-2">
                      {type.subtitle_ar}
                    </p>
                  )}
                  {type.description && (
                    <p className="text-sm text-gray-600 line-clamp-2">
                      {type.description}
                    </p>
                  )}
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}