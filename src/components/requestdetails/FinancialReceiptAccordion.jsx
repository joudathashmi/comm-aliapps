import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ChevronDown, ChevronUp, Paperclip } from "lucide-react";
import SecureAttachmentBox from "../attachments/SecureAttachmentBox";
import { base44 } from "@/api/base44Client";

export default function FinancialReceiptAccordion({ 
  request, 
  requestId, 
  permissionGroups, 
  requestCompanyId,
  requestTypeId,
  canViewAttachmentHistory,
  currentUser,
  requestCreatorEmail,
  canAccessRestrictedAttachment
}) {
  const [isOpen, setIsOpen] = useState(true);

  const hasReceipts = request?.financial_execution_receipt && 
    ((Array.isArray(request.financial_execution_receipt) && request.financial_execution_receipt.length > 0) || 
     (!Array.isArray(request.financial_execution_receipt) && request.financial_execution_receipt.url));

  if (!hasReceipts) return null;

  // التحقق من صلاحية التعديل (أدمن أو منشئ الطلب أو من قام برفع المرفق)
  const canEdit = currentUser?.role === 'admin' || currentUser?.email === requestCreatorEmail;
  
  // السماح بتقييد الوصول لمن قام برفع المرفق حتى لو لم يكن له صلاحية التعديل الكاملة
  const canManageRestrictions = canEdit || (Array.isArray(request.financial_execution_receipt) && 
    request.financial_execution_receipt.some(att => att.uploaded_by === currentUser?.email));

  return (
    <Card className="shadow-lg border-none rounded-xl bg-white">
      <CardHeader 
        className={`bg-white cursor-pointer hover:bg-gray-50 transition-colors rounded-t-xl ${!isOpen ? 'rounded-b-xl border-none' : 'border-b'}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Paperclip className="w-5 h-5" />
            إيصال التنفيذ المالي
          </CardTitle>
          {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </div>
      </CardHeader>
      {isOpen && (
        <CardContent className="p-6">
          <SecureAttachmentBox
            key={`financial-receipt-${requestId}`}
            attachments={Array.isArray(request.financial_execution_receipt) ? request.financial_execution_receipt : [request.financial_execution_receipt]}
            onChange={canEdit ? async (newAttachments) => {
              try {
                await base44.entities.Request.update(requestId, {
                  financial_execution_receipt: newAttachments
                });
                // إعادة تحميل الطلب لتحديث الواجهة
                window.dispatchEvent(new CustomEvent('refresh-request'));
              } catch (error) {
                console.error('Error updating financial receipt:', error);
              }
            } : () => {}}
            parentEntityType="request"
            parentEntityId={requestId}
            permissionGroups={permissionGroups}
            requestCompanyId={requestCompanyId}
            requestTypeId={requestTypeId}
            readOnly={!canEdit}
            allowRestrictionsManagement={canManageRestrictions}
            showHistory={canViewAttachmentHistory}
            currentUser={currentUser}
            requestCreatorEmail={requestCreatorEmail}
            canAccessAttachment={canAccessRestrictedAttachment}
          />
        </CardContent>
      )}
    </Card>
  );
}