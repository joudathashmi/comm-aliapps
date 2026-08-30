import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ChevronDown, ChevronUp, Upload, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import SecureAttachmentBox from "../attachments/SecureAttachmentBox";
import { base44 } from "@/api/base44Client";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";

export default function InvoiceAccordion({ 
  request, 
  requestId,
  permissionGroups,
  canViewAttachmentHistory,
  readOnly,
  canUploadInvoice,
  relevantSettings,
  accountingEntrySetting,
  approvals,
  users,
  currentUser,
  requestCreatorEmail,
  canAccessRestrictedAttachment
}) {
  const [isOpen, setIsOpen] = React.useState(true);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // استخدام state محلي لتتبع المرفقات بشكل مباشر
  const [invoiceAttachments, setInvoiceAttachments] = React.useState([]);

  // تحديث المرفقات عند تغير request
  React.useEffect(() => {
    console.log('📋 InvoiceAccordion: request.details changed');
    console.log('request?.details?.final_invoice:', request?.details?.final_invoice);
    
    const finalInvoice = request?.details?.final_invoice || [];
    console.log('Setting invoice attachments to:', finalInvoice);
    setInvoiceAttachments(finalInvoice);
  }, [request?.details?.final_invoice, request?.details]);

  const hasInvoice = invoiceAttachments.length > 0;

  console.log('InvoiceAccordion render - attachments:', invoiceAttachments);
  console.log('InvoiceAccordion render - readOnly:', readOnly);
  console.log('InvoiceAccordion render - canUploadInvoice:', canUploadInvoice);
  console.log('InvoiceAccordion render - requestId:', requestId);

  return (
    <Card className="shadow-lg border-none rounded-xl bg-white">
      <CardHeader 
        className={`bg-white cursor-pointer hover:bg-gray-50 transition-colors ${!isOpen ? 'rounded-xl border-none' : 'rounded-t-xl border-b'}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5" />
            الفاتورة النهائية
          </CardTitle>
          {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </div>
      </CardHeader>
      {isOpen && (
        <CardContent className="p-6">
            {!hasInvoice && readOnly ? (
              <div className="text-center text-gray-500 py-8">
                <Upload className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p className="text-sm">لم يتم رفع الفاتورة بعد</p>
              </div>
            ) : (
              <>
                <SecureAttachmentBox
                  attachments={invoiceAttachments}
                  onChange={async (newAttachments) => {
                    if (readOnly) return;
                    
                    console.log('🔧 InvoiceAccordion onChange called');
                    console.log('Current attachments:', invoiceAttachments);
                    console.log('New attachments:', newAttachments);
                    
                    // تحديث الواجهة فوراً
                    setInvoiceAttachments(newAttachments);
                    
                    try {
                      await base44.entities.Request.update(requestId, {
                        details: {
                          ...request.details,
                          final_invoice: newAttachments
                        }
                      });
                      await queryClient.invalidateQueries({ queryKey: ['request', requestId] });
                      await queryClient.refetchQueries({ queryKey: ['request', requestId] });
                      toast({ title: "✓ تم حفظ الفاتورة بنجاح" });
                    } catch (error) {
                      console.error('Error updating invoice:', error);
                      // إرجاع البيانات للحالة السابقة في حالة الخطأ
                      setInvoiceAttachments(request?.details?.final_invoice || []);
                      toast({ 
                        title: "❌ خطأ في الحفظ", 
                        description: error.message,
                        variant: "destructive" 
                      });
                    }
                  }}
                  parentEntityType="request"
                  parentEntityId={requestId}
                  permissionGroups={permissionGroups}
                  readOnly={readOnly}
                  showHistory={canViewAttachmentHistory}
                  currentUser={currentUser}
                  requestCreatorEmail={requestCreatorEmail}
                  canAccessAttachment={canAccessRestrictedAttachment}
                />
                
                {canUploadInvoice && (
                  <div className="mt-4 pt-4 border-t">
                    <p className="text-gray-700 mb-4">
                      تم التنفيذ المالي ورفع الفاتورة. اضغط على الزر أدناه لتأكيد الانتقال للمرحلة التالية.
                    </p>
                    <Button
                      onClick={async () => {
                        if (!hasInvoice) {
                          toast({ 
                            title: "خطأ", 
                            description: "يجب رفع الفاتورة النهائية أولاً",
                            variant: "destructive" 
                          });
                          return;
                        }

                        try {
                          const now = new Date().toISOString();
                          
                          // حساب مستوى رفع الفاتورة = مستوى التنفيذ المالي + 0.5
                          const financialLevel = relevantSettings.find(s => s.is_financial_execution_stage)?.level;
                          const invoiceLevel = financialLevel ? financialLevel + 0.5 : null;
                          
                          console.log('📋 Invoice Approval Update:');
                          console.log('Financial Level:', financialLevel);
                          console.log('Invoice Level:', invoiceLevel);
                          console.log('Relevant Settings:', relevantSettings);
                          
                          if (invoiceLevel) {
                            // إعادة تحميل الموافقات من قاعدة البيانات
                            const latestApprovals = await base44.entities.Approval.filter({ request_id: requestId });
                            console.log('Latest Approvals:', latestApprovals);
                            
                            const invoiceApprovals = latestApprovals.filter(a => {
                              console.log(`Checking approval level: ${a.level} === ${invoiceLevel}? Status: ${a.status}`);
                              return a.level === invoiceLevel && (a.status === 'pending' || a.status === 'awaiting_arrival');
                            });
                            
                            console.log('Invoice Approvals to Update:', invoiceApprovals);
                            
                            if (invoiceApprovals.length === 0) {
                              console.warn('⚠️ No invoice approvals found to update!');
                            } else {
                              for (const approval of invoiceApprovals) {
                                console.log('Updating approval:', approval.id, 'to approved');
                                await base44.entities.Approval.update(approval.id, {
                                  status: 'approved',
                                  action_date: now,
                                  end_date: now
                                });
                              }
                              console.log('✓ Invoice approvals updated');
                            }
                          } else {
                            console.error('❌ Invoice level not calculated - financial level:', financialLevel);
                          }
                          
                          const hasAccountingEntry = relevantSettings.some(s => s.is_accounting_entry_stage);
                          const newStatus = hasAccountingEntry ? 'accounting_recorded' : 'completed';

                          await base44.entities.Request.update(requestId, {
                            status: newStatus
                          });

                          // تحديث أو إنشاء موافقات التقييد المحاسبي
                          if (hasAccountingEntry && accountingEntrySetting) {
                            const existingApprovals = await base44.entities.Approval.filter({
                              request_id: requestId,
                              level: accountingEntrySetting.level,
                              status: 'awaiting_arrival'
                            });

                            if (existingApprovals.length > 0) {
                              for (const approval of existingApprovals) {
                                await base44.entities.Approval.update(approval.id, {
                                  status: 'pending',
                                  start_date: now
                                });
                              }
                            } else {
                              for (const approverId of accountingEntrySetting.approver_user_ids || []) {
                                const approver = users.find(u => u.id === approverId);
                                if (approver) {
                                  await base44.entities.Approval.create({
                                    request_id: requestId,
                                    request_number: request.request_number,
                                    level: accountingEntrySetting.level,
                                    approver_email: approver.email,
                                    status: 'pending',
                                    start_date: now
                                  });
                                }
                              }
                            }
                          }

                          queryClient.invalidateQueries({ queryKey: ['request', requestId] });
                          queryClient.invalidateQueries({ queryKey: ['approvals', requestId] });
                          queryClient.invalidateQueries({ queryKey: ['pending-tasks-count'] });
                          toast({ 
                            title: "تم تأكيد رفع الفاتورة ✓", 
                            description: hasAccountingEntry 
                              ? "تم الانتقال إلى مرحلة التقييد المحاسبي" 
                              : "تم إكمال الطلب بنجاح"
                          });
                        } catch (error) {
                          toast({ 
                            title: "خطأ", 
                            description: error.message,
                            variant: "destructive" 
                          });
                        }
                      }}
                      disabled={!hasInvoice}
                      className="bg-indigo-600 hover:bg-indigo-700"
                    >
                      <CheckCircle2 className="w-5 h-5 ml-2" />
                      تأكيد رفع الفاتورة
                    </Button>
                  </div>
                )}
              </>
            )}
        </CardContent>
      )}
    </Card>
  );
}