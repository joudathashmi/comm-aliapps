import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronUp, FileText, XCircle, Paperclip, Maximize2, Download, History, Lock, Unlock } from "lucide-react";
import SecureAttachmentBox from "../attachments/SecureAttachmentBox";

export default function RequestDetailsAccordion({ 
  request, 
  requestType, 
  customFields, 
  requestDetails, 
  renderFieldValue,
  requestAttachments,
  requiredAttachments,
  canAccessRestrictedAttachment,
  handleMagnify,
  handleDownload,
  recordingView,
  canViewAttachmentHistory,
  setHistoryAttachment,
  permissionGroups,
  showAccountingInfo = true,
  company,
  banks = [],
  currentUser,
  allUsers,
  onAttachmentsChange,
  requestId,
  allowedViewerUsers = [],
}) {
  const [isDetailsOpen, setIsDetailsOpen] = useState(true);

  const canViewBankDetails = React.useMemo(() => {
    if (!currentUser || !allUsers) return true;
    if (currentUser.role === 'admin') return true;
    
    const currentUserData = allUsers.find(u => u.id === currentUser.id);
    const userGroupIds = currentUserData?.permission_group_ids || [];
    
    return userGroupIds.some(groupId => {
      const group = permissionGroups.find(g => g.id === groupId && g.is_active);
      return group?.permissions?.view_request_bank_details === true;
    });
  }, [currentUser, allUsers, permissionGroups]);

  const getFileTypeLabel = (type) => {
    if (type?.startsWith("image/")) return "صورة";
    if (type?.startsWith("video/")) return "فيديو";
    if (type?.startsWith("audio/")) return "صوت";
    if (type === "application/pdf") return "PDF";
    return "ملف";
  };

  const formatFileSize = (size) => {
    if (!size) return "---";
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getGroupName = (groupId) => {
    const group = permissionGroups.find(g => g.id === groupId);
    return group?.group_name || groupId;
  };

  return (
    <div className="space-y-4">
      {/* التبويبة الأولى: تفاصيل الطلب */}
      <Card className="shadow-lg border-none rounded-xl bg-white">
        <CardHeader 
          className={`bg-white cursor-pointer hover:bg-gray-50 transition-colors ${!isDetailsOpen ? 'rounded-xl border-none' : 'rounded-t-xl border-b'}`}
          onClick={() => setIsDetailsOpen(!isDetailsOpen)}
        >
          <div className="flex items-center justify-between">
            <CardTitle>تفاصيل الطلب</CardTitle>
            {isDetailsOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </div>
        </CardHeader>
        {isDetailsOpen && (
          <CardContent className="p-4 space-y-4">
            {/* المعلومات الأساسية */}
            <Card className="shadow-md border border-gray-200 rounded-xl">
              <CardContent className="p-5">
                <div className="space-y-2.5">
                  <div className="flex items-center py-2.5 border-b border-gray-200">
                    <span className="font-bold text-gray-900">المبلغ الإجمالي (ريال سعودي)</span>
                    <span className="mx-1 text-gray-400">:</span>
                    <span className="text-lg font-bold text-gray-900">
                      {request.amount?.toLocaleString('ar-SA')} ريال
                    </span>
                  </div>

                  <div className="flex items-center py-2.5 border-b border-gray-200">
                    <span className="font-bold text-gray-900">نوع الطلب</span>
                    <span className="mx-1 text-gray-400">:</span>
                    <span className="text-gray-700">{requestType?.type_name_ar || request.request_type}</span>
                  </div>

                  {canViewBankDetails && (requestType?.from_bank_id || requestType?.to_bank_id) && (
                    <div className="space-y-3 py-4 border-b border-gray-200">
                      {requestType?.from_bank_id && (
                        <div className="flex items-center px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg">
                          <span className="font-bold text-gray-900 ml-2">من حساب</span>
                          <span className="mx-1 text-gray-400">:</span>
                          <span className="text-gray-700 font-semibold">
                            {banks.find(b => b.id === requestType?.from_bank_id)?.bank_name_ar || 'غير محدد'} 
                          </span>
                        </div>
                      )}

                      {requestType?.to_bank_id && (
                        <div className="flex items-center px-4 py-3 bg-cyan-50 border border-cyan-200 rounded-lg">
                          <span className="font-bold text-gray-900 ml-2">الى حساب</span>
                          <span className="mx-1 text-gray-400">:</span>
                          <span className="text-gray-700 font-semibold">
                            {requestType.to_bank_id === 'jihatu_alsarf' ? 'جهة الصرف' : (banks.find(b => b.id === requestType?.to_bank_id)?.bank_name_ar || 'غير محدد')}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {company && (
                    <div className="flex items-center py-2.5 border-b border-gray-200">
                      <span className="font-bold text-gray-900">اسم الشركة</span>
                      <span className="mx-1 text-gray-400">:</span>
                      <span className="text-gray-700">{company.company_name}</span>
                    </div>
                  )}

                  <div className="flex items-center py-2.5 border-b border-gray-200">
                    <span className="font-bold text-gray-900">مصدر الطلب</span>
                    <span className="mx-1 text-gray-400">:</span>
                    <Badge className={request.request_source === 'automated' ? 'bg-blue-100 text-blue-800 border border-blue-300' : 'bg-gray-100 text-gray-800 border border-gray-300'}>
                      {request.request_source === 'automated' ? '🔄 آلي من قالب' : '✍️ يدوي'}
                    </Badge>
                  </div>
                  
                  {request.supplier_name && (
                    <div className="flex items-center py-2.5 border-b border-gray-200">
                      <span className="font-bold text-gray-900">اسم المورد</span>
                      <span className="mx-1 text-gray-400">:</span>
                      <span className="text-gray-700">{request.supplier_name}</span>
                    </div>
                  )}
                  
                  {request.employee_name && (
                    <div className="flex items-center py-2.5 border-b border-gray-200">
                      <span className="font-bold text-gray-900">اسم الموظف</span>
                      <span className="mx-1 text-gray-400">:</span>
                      <span className="text-gray-700">{request.employee_name}</span>
                    </div>
                  )}
                  
                  {request.purpose && (
                    <div className="flex items-start py-2.5">
                      <span className="font-bold text-gray-900">الغرض</span>
                      <span className="mx-1 text-gray-400">:</span>
                      <span className="text-gray-700">{request.purpose}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* معلومات إضافية */}
            {customFields.length > 0 && (
              <Card className="shadow-md border border-gray-200 rounded-xl">
                <CardContent className="p-5">
                  <h3 className="text-base font-bold text-gray-800 mb-4 pb-2 border-b-2 border-gray-300">معلومات إضافية</h3>
                  <div className="space-y-2.5">
                    {customFields.map((field, index) => (
                      <div key={field.id} className={`flex items-start py-2.5 ${index < customFields.length - 1 ? 'border-b border-gray-200' : ''}`}>
                        <span className="font-bold text-gray-900">{field.label}</span>
                        <span className="mx-1 text-gray-400">:</span>
                        <div className="text-gray-700 flex-1">
                          {renderFieldValue(field, requestDetails[field.id])}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* المرفقات */}
            {(requestAttachments.length > 0 || requiredAttachments.length > 0) && (
              <Card className="shadow-md border border-gray-200 rounded-xl">
                <CardContent className="p-5">
                  <h3 className="text-base font-bold text-gray-800 mb-4 pb-2 border-b-2 border-gray-300 flex items-center gap-2">
                    <Paperclip className="w-5 h-5" />
                    المرفقات
                  </h3>
                  <div className="space-y-4">
                    {(() => {
                      const displayedUrls = new Set();

                      return (
                        <>
                          {requiredAttachments.map((attConfig) => {
                            let matchingAttachments = requestAttachments.filter(a => 
                              a.id === attConfig.id || a.type === attConfig.id
                            );

                            if (matchingAttachments.length === 0 && requiredAttachments.length === 1 && requestAttachments.length > 0) {
                              matchingAttachments = requestAttachments;
                            }

                            matchingAttachments.forEach(att => displayedUrls.add(att.url));

                            return (
                              <div key={attConfig.id} className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-gray-900">{attConfig.name}</span>
                                  {attConfig.required && (
                                    <Badge variant="outline" className="text-xs">مطلوب</Badge>
                                  )}
                                </div>

                                {matchingAttachments.length > 0 ? (
                                  <SecureAttachmentBox
                                  attachments={matchingAttachments}
                                  onChange={onAttachmentsChange}
                                  parentEntityType="request"
                                  parentEntityId={requestId}
                                  permissionGroups={permissionGroups}
                                  readOnly={!onAttachmentsChange}
                                  showHistory={canViewAttachmentHistory}
                                  canAccessAttachment={canAccessRestrictedAttachment}
                                  currentUser={currentUser}
                                  requestCreatorEmail={request?.created_by}
                                  allowedViewerUsers={allowedViewerUsers}
                                  />
                                  ) : (
                                  <div className="border-2 border-dashed border-red-300 rounded-lg bg-red-50 py-4 text-center">
                                    <span className="text-sm text-red-600 flex items-center justify-center gap-1">
                                      <XCircle className="w-4 h-4" />
                                      لم يتم الرفع
                                    </span>
                                  </div>
                                )}
                                </div>
                                );
                                })}

                                {requestAttachments
                                .filter(att => !displayedUrls.has(att.url))
                                .length > 0 && (
                                <div className="space-y-2">
                                <span className="font-semibold text-gray-900">مرفقات إضافية</span>
                                <SecureAttachmentBox
                                   attachments={requestAttachments.filter(att => !displayedUrls.has(att.url))}
                                   onChange={onAttachmentsChange}
                                   parentEntityType="request"
                                   parentEntityId={request?.id}
                                   permissionGroups={permissionGroups}
                                   readOnly={!onAttachmentsChange}
                                   showHistory={canViewAttachmentHistory}
                                   canAccessAttachment={canAccessRestrictedAttachment}
                                   currentUser={currentUser}
                                   requestCreatorEmail={request?.created_by}
                                   allowedViewerUsers={allowedViewerUsers}
                                 />
                                </div>
                                )}
                                </>
                                );
                                })()}
                                </div>
                                </CardContent>
                                </Card>
                                )}
                                </CardContent>
                                )}
                                </Card>
                                </div>
                                );
                                }