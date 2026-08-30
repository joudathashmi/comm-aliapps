import React from "react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import CompanyMultiSelect from "./CompanyMultiSelect";
import RequestTypeMultiSelect from "./RequestTypeMultiSelect";
import AccountingDocMultiSelect from "./AccountingDocMultiSelect";

export default function RequestsInputPermissions({ 
  formData, 
  setFormData, 
  companies, 
  requestTypes, 
  accountingDocTypes,
  filteredRequestTypes,
  filteredAccountingDocTypes 
}) {
  return (
    <div className="p-4">
      <div className="space-y-4">
        {/* الشركات المسموح بها */}
        <div className="grid grid-cols-2 gap-6 items-start border rounded-lg p-4 bg-white">
         <div className="text-right space-y-3">
           <div className="flex items-center justify-between mb-2">
             <h3 className="text-base font-semibold text-gray-900">الشركات المسموح برؤيتها</h3>
             <Badge variant="secondary" className="text-xs">
               {formData.allow_all_companies ? 'الكل' : `${companies.length}/${formData.allowed_company_ids?.length || 0}`}
             </Badge>
           </div>
           <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
             <Switch
               checked={formData.allow_all_companies === true}
               onCheckedChange={(checked) => {
                 setFormData(prev => ({ 
                   ...prev, 
                   allow_all_companies: checked,
                   allowed_company_ids: checked ? [] : prev.allowed_company_ids
                 }));
               }}
             />
             <div>
               <p className="text-sm font-semibold text-green-800">إظهار الكل (بما في ذلك الحاضر والمستقبل)</p>
               <p className="text-xs text-green-600 mt-0.5">منح الصلاحية لجميع الشركات الحالية والمستقبلية تلقائياً</p>
             </div>
           </div>
           {!formData.allow_all_companies && (
             <p className="text-sm text-gray-500">إذا لم تختر أي شركة، سيتمكن المستخدمون من رؤية جميع الشركات</p>
           )}
         </div>
         <div className={formData.allow_all_companies ? 'opacity-50 pointer-events-none' : ''}>
           <CompanyMultiSelect
             companies={companies}
             selectedIds={formData.allow_all_companies ? [] : (formData.allowed_company_ids || [])}
             onChange={(ids) => setFormData(prev => ({ ...prev, allowed_company_ids: ids }))}
           />
         </div>
        </div>

        {/* أنواع الطلبات المسموح بها */}
        <div className="grid grid-cols-2 gap-6 items-start border rounded-lg p-4 bg-white">
         <div className="text-right space-y-3">
           <div className="flex items-center justify-between mb-2">
             <h3 className="text-base font-semibold text-gray-900">أنواع الطلبات المسموح بها</h3>
             <Badge variant="secondary" className="text-xs">
               {formData.allow_all_request_types ? 'الكل' : `${requestTypes.length}/${formData.allowed_request_type_ids?.length || 0}`}
             </Badge>
           </div>
           <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
             <Switch
               checked={formData.allow_all_request_types === true}
               onCheckedChange={(checked) => {
                 setFormData(prev => ({ 
                   ...prev, 
                   allow_all_request_types: checked,
                   allowed_request_type_ids: checked ? [] : prev.allowed_request_type_ids
                 }));
               }}
             />
             <div>
               <p className="text-sm font-semibold text-blue-800">إظهار الكل (بما في ذلك الحاضر والمستقبل)</p>
               <p className="text-xs text-blue-600 mt-0.5">منح الصلاحية لجميع أنواع الطلبات الحالية والمستقبلية تلقائياً</p>
             </div>
           </div>
           {!formData.allow_all_request_types && (
             <p className="text-sm text-gray-500">
               {(formData.allowed_company_ids || []).length > 0 
                 ? 'تظهر فقط أنواع الطلبات المرتبطة بالشركات المحددة'
                 : 'إذا لم تختر أي نوع، سيتمكن المستخدمون من استخدام جميع أنواع الطلبات'
               }
             </p>
           )}
         </div>
         <div className={formData.allow_all_request_types ? 'opacity-50 pointer-events-none' : ''}>
           <RequestTypeMultiSelect
             requestTypes={filteredRequestTypes}
             companies={companies}
             selectedIds={formData.allow_all_request_types ? [] : (formData.allowed_request_type_ids || [])}
             onChange={(ids) => setFormData(prev => ({ ...prev, allowed_request_type_ids: ids }))}
           />
         </div>
        </div>

        {/* وثائق التقييد المحاسبي */}
        <div className="grid grid-cols-2 gap-6 items-start border rounded-lg p-4 bg-white">
         <div className="text-right space-y-3">
           <div className="flex items-center justify-between mb-2">
             <h3 className="text-base font-semibold text-gray-900">وثائق التقييد المحاسبي المسموح بها</h3>
             <Badge variant="secondary" className="text-xs">
               {formData.allow_all_accounting_docs ? 'الكل' : `${accountingDocTypes.length}/${formData.allowed_accounting_document_type_ids?.length || 0}`}
             </Badge>
           </div>
           <div className="flex items-center gap-3 p-3 bg-purple-50 rounded-lg border border-purple-200">
             <Switch
               checked={formData.allow_all_accounting_docs === true}
               onCheckedChange={(checked) => {
                 setFormData(prev => ({ 
                   ...prev, 
                   allow_all_accounting_docs: checked,
                   allowed_accounting_document_type_ids: checked ? [] : prev.allowed_accounting_document_type_ids
                 }));
               }}
             />
             <div>
               <p className="text-sm font-semibold text-purple-800">إظهار الكل (بما في ذلك الحاضر والمستقبل)</p>
               <p className="text-xs text-purple-600 mt-0.5">منح الصلاحية لجميع وثائق التقييد الحالية والمستقبلية تلقائياً</p>
             </div>
           </div>
           {!formData.allow_all_accounting_docs && (
             <p className="text-sm text-gray-500">
               {(formData.allowed_company_ids || []).length > 0 
                 ? 'تظهر فقط وثائق التقييد المرتبطة بالشركات المحددة'
                 : 'إذا لم تختر أي نوع، سيتمكن المستخدمون من استخدام جميع أنواع الوثائق'
               }
             </p>
           )}
         </div>
         <div className={formData.allow_all_accounting_docs ? 'opacity-50 pointer-events-none' : ''}>
           <AccountingDocMultiSelect
             accountingDocTypes={filteredAccountingDocTypes}
             companies={companies}
             selectedIds={formData.allow_all_accounting_docs ? [] : (formData.allowed_accounting_document_type_ids || [])}
             onChange={(ids) => setFormData(prev => ({ ...prev, allowed_accounting_document_type_ids: ids }))}
           />
         </div>
        </div>
      </div>
    </div>
  );
}