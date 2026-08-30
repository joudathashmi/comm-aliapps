import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { Upload, X, FileText, Paperclip, AlertCircle, Download, Maximize2, RefreshCw, Trash2, Lock, Unlock, Settings2, History, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatDateTime } from "@/components/utils/dateHelpers";

export default function DynamicRequestForm({ requestType, onSubmit, onSaveAsDraft, isLoading, initialData, initialAttachments, onAmountChange, formData: externalFormData, onFormDataChange, errors: externalErrors, isRecurringTemplate, templateType = "fixed" }) {
  const [formData, setFormData] = useState({
    amount: initialData?.amount || ''
  });
  const [attachments, setAttachments] = useState(initialAttachments || []);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  // إذا كان يتم استخدام المكون كـ controlled component (للطلبات المتكررة)
  const isControlled = externalFormData !== undefined && onFormDataChange !== undefined;
  const currentFormData = isControlled ? externalFormData : formData;
  const currentErrors = externalErrors || {};
  const [previewFile, setPreviewFile] = useState(null);
  const [settingsAttachment, setSettingsAttachment] = useState(null);
  const [historyAttachment, setHistoryAttachment] = useState(null);

  // جلب مجموعات الصلاحيات
  const { data: permissionGroups = [] } = useQuery({
    queryKey: ['permission-groups'],
    queryFn: () => base44.entities.PermissionGroup.list(),
  });

  // جلب إعدادات الاعتماد لهذا النوع من الطلبات
  const { data: approvalSettings = [] } = useQuery({
    queryKey: ['approval-settings', requestType?.id],
    queryFn: async () => {
      const all = await base44.entities.ApprovalSettings.list();
      return all.filter(s => s.request_type_id === requestType.id);
    },
    enabled: !!requestType?.id,
  });

  // جلب جميع المستخدمين
  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getAllUsers');
      return response.data?.users || [];
    },
  });

  // جلب المستخدم الحالي
  const [currentUser, setCurrentUser] = React.useState(null);
  React.useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  // بناء قائمة المستخدمين الذين يمكنهم رؤية الطلب (لعرضهم في نافذة تقييد الوصول)
  const allowedViewerUsers = React.useMemo(() => {
    if (allUsers.length === 0 || !currentUser) return [];

    const userMap = new Map(); // email -> { user, roles }

    // 1. الأدمن
    allUsers.filter(u => u.role === 'admin').forEach(u => {
      if (!userMap.has(u.email)) userMap.set(u.email, { user: u, roles: [] });
      userMap.get(u.email).roles.push('مسؤول');
    });

    // 2. من لديه view_all_requests
    allUsers.forEach(u => {
      if (u.role === 'admin') return;
      const hasViewAll = (u.permission_group_ids || []).some(gid => {
        const g = permissionGroups.find(pg => pg.id === gid && pg.is_active);
        return g?.permissions?.view_all_requests === true;
      });
      if (hasViewAll) {
        if (!userMap.has(u.email)) userMap.set(u.email, { user: u, roles: [] });
        userMap.get(u.email).roles.push('صلاحية عرض شاملة');
      }
    });

    // 3. منشئ الطلب (المستخدم الحالي)
    if (currentUser) {
      if (!userMap.has(currentUser.email)) userMap.set(currentUser.email, { user: currentUser, roles: [] });
      userMap.get(currentUser.email).roles.push('منشئ الطلب');
    }

    // 4. المعتمدون من جميع مستويات الاعتماد
    approvalSettings.forEach(setting => {
      (setting.approver_user_ids || []).forEach(uid => {
        const u = allUsers.find(x => x.id === uid);
        if (!u) return;
        if (!userMap.has(u.email)) userMap.set(u.email, { user: u, roles: [] });
        userMap.get(u.email).roles.push(`معتمد - المستوى ${setting.level}`);
      });
    });

    return Array.from(userMap.values());
  }, [allUsers, currentUser, approvalSettings, permissionGroups]);

  // جلب سجل المشاهدات للمرفق المحدد
  const { data: viewHistory = [], isLoading: loadingHistory } = useQuery({
    queryKey: ['attachment-view-history', historyAttachment?.url],
    queryFn: () => base44.entities.AttachmentViewHistory.filter({
      attachment_id: historyAttachment?.file_uri || historyAttachment?.url
    }, '-view_timestamp'),
    enabled: !!historyAttachment,
  });

  const getGroupName = (groupId) => {
    const group = permissionGroups.find(g => g.id === groupId);
    return group?.group_name || groupId;
  };

  const handleUpdateRestriction = (index, updates) => {
    const newAttachments = [...attachments];
    newAttachments[index] = { ...newAttachments[index], ...updates };
    setAttachments(newAttachments);
    
    // تحديث المكون الأب إذا كان controlled
    if (isControlled) {
      onFormDataChange({ ...currentFormData, attachments: newAttachments });
    }
    
    setSettingsAttachment(null);
  };

  const fields = requestType.form_fields || [];
  const attachmentsConfig = requestType.attachments_config || [];

  useEffect(() => {
    if (initialData) {
      setFormData(prev => ({ ...prev, ...initialData }));
    }
  }, [initialData]);

  useEffect(() => {
    // Always set initial attachments, even on first render
    if (initialAttachments) {
      console.log('Setting initial attachments:', initialAttachments);
      setAttachments(initialAttachments);
    }
  }, [JSON.stringify(initialAttachments)]);

  const handleChange = (fieldId, value) => {
    if (isControlled) {
      onFormDataChange({ ...currentFormData, [fieldId]: value, attachments });
    } else {
      setFormData(prev => ({ ...prev, [fieldId]: value }));
    }
    
    // إرسال المبلغ للمكون الأب لعرض مسار الاعتماد المتوقع
    if (fieldId === 'amount' && onAmountChange) {
      onAmountChange(value || 0);
    }
  };

  const handleFileUpload = async (e, attachmentId) => {
    const files = Array.from(e.target.files);
    setUploading(true);
    setError(null);

    try {
      const uploadedFiles = await Promise.all(
        files.map(async (file) => {
          const { file_url } = await base44.integrations.Core.UploadFile({ file });
          return {
            id: attachmentId,
            attachment_type: attachmentId,
            name: file.name,
            url: file_url,
            type: file.type,
            size: file.size
          };
        })
      );

      const newAttachments = [...attachments, ...uploadedFiles];
      setAttachments(newAttachments);
      
      // تحديث المكون الأب إذا كان controlled
      if (isControlled) {
        onFormDataChange({ ...currentFormData, attachments: newAttachments });
      }
    } catch (err) {
      setError('حدث خطأ أثناء رفع الملفات');
    } finally {
      setUploading(false);
    }
  };

  const handleReplaceFile = async (e, index) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const updatedAttachments = [...attachments];
      const originalAttachment = updatedAttachments[index];
      updatedAttachments[index] = {
        ...originalAttachment,
        name: file.name,
        url: file_url,
        type: file.type,
        size: file.size,
        attachment_type: originalAttachment.id || originalAttachment.attachment_type
      };
      setAttachments(updatedAttachments);
      
      // تحديث المكون الأب إذا كان controlled
      if (isControlled) {
        onFormDataChange({ ...currentFormData, attachments: updatedAttachments });
      }
    } catch (err) {
      setError('حدث خطأ أثناء استبدال الملف');
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = (index) => {
    const newAttachments = attachments.filter((_, i) => i !== index);
    setAttachments(newAttachments);
    
    // تحديث المكون الأب إذا كان controlled
    if (isControlled) {
      onFormDataChange({ ...currentFormData, attachments: newAttachments });
    }
  };

  const validateField = (field, value) => {
    if (field.required && !value) {
      return false;
    }

    if (field.type === 'text' && field.validation?.enabled && value) {
      const { type, value: validationValue } = field.validation;
      if (type === 'contains' && !value.includes(validationValue)) {
        return false;
      }
      if (type === 'notContains' && value.includes(validationValue)) {
        return false;
      }
    }

    if (field.lengthValidation?.enabled && value) {
      const length = value.toString().length;
      if (field.lengthValidation.minLength && length < field.lengthValidation.minLength) {
        return false;
      }
      if (field.lengthValidation.maxLength && length > field.lengthValidation.maxLength) {
        return false;
      }
    }

    if (field.type === 'number' && field.validation?.enabled && value) {
      const numValue = parseFloat(value);
      const { type, value: validationValue, value2 } = field.validation;
      
      switch (type) {
        case 'greaterThan':
          if (numValue <= parseFloat(validationValue)) return false;
          break;
        case 'lessThan':
          if (numValue >= parseFloat(validationValue)) return false;
          break;
        case 'greaterThanOrEqual':
          if (numValue < parseFloat(validationValue)) return false;
          break;
        case 'lessThanOrEqual':
          if (numValue > parseFloat(validationValue)) return false;
          break;
        case 'equals':
          if (numValue !== parseFloat(validationValue)) return false;
          break;
        case 'notEquals':
          if (numValue === parseFloat(validationValue)) return false;
          break;
        case 'between':
          if (numValue < parseFloat(validationValue) || numValue > parseFloat(value2)) return false;
          break;
        case 'notBetween':
          if (numValue >= parseFloat(validationValue) && numValue <= parseFloat(value2)) return false;
          break;
        case 'isInteger':
          if (!Number.isInteger(numValue)) return false;
          break;
      }
    }

    return true;
  };

  const handleSubmit = (e, isDraft = false) => {
    e.preventDefault();
    setError(null);
    
    if (isDraft) {
      if (!formData.amount) {
        setError('يرجى إدخال المبلغ');
        return;
      }
      onSaveAsDraft({
        ...formData,
        attachments
      });
      return;
    }

    // التحقق من الحقول الإجبارية
    for (const field of fields) {
      // في القوالب المتغيرة - لا شيء إجباري
      if (isRecurringTemplate && templateType === 'variable') {
        continue;
      }
      
      if (field.required && !formData[field.id]) {
        setError(`الحقل "${field.label}" مطلوب`);
        return;
      }
      if (!validateField(field, formData[field.id])) {
        setError(`قيمة الحقل "${field.label}" غير صحيحة`);
        return;
      }
    }

    // التحقق من المرفقات الإجبارية
    for (const att of attachmentsConfig) {
      // في القوالب المتغيرة - المرفقات اختيارية
      if (isRecurringTemplate && templateType === 'variable') {
        continue;
      }
      
      if (att.required) {
        const hasAttachment = attachments.some(a => a.id === att.id);
        if (!hasAttachment) {
          setError(`المرفق "${att.name}" مطلوب`);
          return;
        }
      }
    }

    // التحقق من المبلغ - إجباري دائماً في الطلبات العادية وإجباري في القوالب الثابتة فقط
    if (!isRecurringTemplate || templateType === 'fixed') {
      if (!formData.amount) {
        setError('يرجى إدخال المبلغ');
        return;
      }
    }

    onSubmit({
      ...formData,
      attachments
    });
  };

  const renderField = (field) => {
    switch (field.type) {
      case 'choice':
        if (field.allowMultiple) {
          return (
            <div className="space-y-3" dir="rtl">
              {field.options.map((option, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <Checkbox
                    id={`${field.id}-${idx}`}
                    checked={(currentFormData[field.id] || []).includes(option)}
                    onCheckedChange={(checked) => {
                      const current = currentFormData[field.id] || [];
                      const newValue = checked
                        ? [...current, option]
                        : current.filter(v => v !== option);
                      handleChange(field.id, newValue);
                    }}
                  />
                  <label htmlFor={`${field.id}-${idx}`} className="text-sm cursor-pointer">
                    {option}
                  </label>
                </div>
              ))}
              {field.allowOther && (
                <div className="flex items-center gap-3">
                  <Checkbox
                    id={`${field.id}-other`}
                    checked={(currentFormData[field.id] || []).includes('__other__')}
                    onCheckedChange={(checked) => {
                      const current = currentFormData[field.id] || [];
                      const newValue = checked
                        ? [...current, '__other__']
                        : current.filter(v => v !== '__other__');
                      handleChange(field.id, newValue);
                    }}
                  />
                  <label htmlFor={`${field.id}-other`} className="text-sm cursor-pointer">
                    غير ذلك
                  </label>
                </div>
              )}
            </div>
          );
        } else {
          return (
            <RadioGroup
              value={currentFormData[field.id]}
              onValueChange={(value) => handleChange(field.id, value)}
              className="space-y-3"
              dir="rtl"
            >
              {field.options.map((option, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <RadioGroupItem value={option} id={`${field.id}-${idx}`} />
                  <label htmlFor={`${field.id}-${idx}`} className="text-sm cursor-pointer">
                    {option}
                  </label>
                </div>
              ))}
              {field.allowOther && (
                <div className="flex items-center gap-3">
                  <RadioGroupItem value="__other__" id={`${field.id}-other`} />
                  <label htmlFor={`${field.id}-other`} className="text-sm cursor-pointer">
                    غير ذلك
                  </label>
                </div>
              )}
            </RadioGroup>
          );
        }

      case 'text':
        if (field.longAnswer) {
          return (
            <Textarea
              value={currentFormData[field.id] || ''}
              onChange={(e) => handleChange(field.id, e.target.value)}
              placeholder="أدخل إجابتك..."
              rows={4}
              required={field.required}
            />
          );
        } else {
          return (
            <Input
              value={currentFormData[field.id] || ''}
              onChange={(e) => handleChange(field.id, e.target.value)}
              placeholder="أدخل إجابتك"
              required={field.required}
            />
          );
        }

      case 'number':
        return (
          <Input
            type="number"
            value={currentFormData[field.id] || ''}
            onChange={(e) => handleChange(field.id, e.target.value)}
            placeholder="أدخل رقم"
            required={field.required}
          />
        );

      case 'email':
        return (
          <Input
            type="email"
            value={currentFormData[field.id] || ''}
            onChange={(e) => handleChange(field.id, e.target.value)}
            placeholder="example@domain.com"
            required={field.required}
          />
        );

      case 'phone':
        return (
          <Input
            type="tel"
            value={currentFormData[field.id] || ''}
            onChange={(e) => handleChange(field.id, e.target.value)}
            placeholder="05xxxxxxxx"
            dir="ltr"
            required={field.required}
          />
        );

      case 'url':
        return (
          <Input
            type="url"
            value={currentFormData[field.id] || ''}
            onChange={(e) => handleChange(field.id, e.target.value)}
            placeholder="https://example.com"
            dir="ltr"
            required={field.required}
          />
        );

      case 'date':
        return (
          <Input
            type="date"
            value={currentFormData[field.id] || ''}
            onChange={(e) => handleChange(field.id, e.target.value)}
            required={field.required}
          />
        );

      case 'date_range':
        const rangeValue = currentFormData[field.id] || {};
        return (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-gray-600 mb-1">من</Label>
              <Input
                type="date"
                value={rangeValue.from || ''}
                onChange={(e) => handleChange(field.id, { ...rangeValue, from: e.target.value })}
                required={field.required}
              />
            </div>
            <div>
              <Label className="text-xs text-gray-600 mb-1">إلى</Label>
              <Input
                type="date"
                value={rangeValue.to || ''}
                onChange={(e) => handleChange(field.id, { ...rangeValue, to: e.target.value })}
                required={field.required}
              />
            </div>
          </div>
        );

      default:
        return <p className="text-red-500">نوع حقل غير مدعوم: {field.type}</p>;
    }
  };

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

  // إخفاء أزرار الإرسال والحفظ كمسودة في وضع القالب المتكرر
  const showSubmitButtons = !isRecurringTemplate;

  return (
    <div className="space-y-6">
      {/* File Preview Dialog */}
      <Dialog open={!!previewFile} onOpenChange={() => setPreviewFile(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-0 overflow-hidden">
          {previewFile && (
            <div className="p-4">
              <h3 className="font-semibold mb-4 text-right">{previewFile.name}</h3>
              <div className="flex justify-center items-center bg-gray-100 rounded-lg min-h-[400px]">
                {previewFile.type?.startsWith("image/") ? (
                  <img
                    src={previewFile.url}
                    alt={previewFile.name}
                    className="max-w-full max-h-[70vh] object-contain"
                  />
                ) : previewFile.type?.startsWith("video/") ? (
                  <video
                    src={previewFile.url}
                    controls
                    className="max-w-full max-h-[70vh]"
                  />
                ) : previewFile.type === "application/pdf" ? (
                  <iframe
                    src={previewFile.url}
                    className="w-full h-[70vh]"
                    title={previewFile.name}
                  />
                ) : (
                  <div className="text-center p-8">
                    <FileText className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                    <p className="text-gray-600">لا يمكن عرض هذا الملف</p>
                    <a
                      href={previewFile.url}
                      download={previewFile.name}
                      className="mt-4 inline-block text-teal-600 hover:underline"
                    >
                      تحميل الملف
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Amount Field - Always show for regular requests */}
      {!isRecurringTemplate && (
        <div className="space-y-2">
          <Label htmlFor="amount">
            المبلغ الإجمالي (بالريال السعودي)
            <span className="text-red-500 mr-1">*</span>
          </Label>
          <Input
            id="amount"
            type="number"
            value={currentFormData.amount || ''}
            onChange={(e) => handleChange('amount', e.target.value)}
            placeholder="0.00"
            min="0"
            step="0.01"
            required
          />
        </div>
      )}

      {/* Dynamic Fields */}
      {fields.length > 0 && (
        <div className="border-t pt-4">
          <h3 className="font-semibold text-lg mb-4">معلومات إضافية</h3>
          {fields.map((field) => (
            <div key={field.id} className="space-y-2 mb-4">
              <Label htmlFor={field.id}>
                {field.label}
                {field.required && !(isRecurringTemplate && templateType === 'variable') && <span className="text-red-500 mr-1">*</span>}
              </Label>
              {field.subtitle && (
                <p className="text-xs text-gray-500">{field.subtitle}</p>
              )}
              {renderField(field)}
            </div>
          ))}
        </div>
      )}

      {/* Dynamic Attachments */}
      {attachmentsConfig.length > 0 && (
        <div className="space-y-4 pt-4 border-t">
          <h3 className="font-semibold text-lg flex items-center gap-2">
            <Paperclip className="w-5 h-5" />
            المرفقات {isRecurringTemplate && templateType === 'variable' ? '' : '*'}
          </h3>
          

          
          {attachmentsConfig.map((attConfig, configIndex) => {
            // Match attachments by id or type (for backwards compatibility)
            let configAttachments = attachments.filter(a => a.id === attConfig.id || a.type === attConfig.id);
            
            // Fallback: if no match and this is the only config, show all attachments
            if (configAttachments.length === 0 && attachmentsConfig.length === 1 && attachments.length > 0) {
              configAttachments = attachments;
            }
            
            // Another fallback: match by config index for old data
            if (configAttachments.length === 0 && attachments.length > 0) {
              configAttachments = attachments.filter((a, i) => {
                // Check if this attachment doesn't match any config
                const matchesAnyConfig = attachmentsConfig.some(cfg => a.id === cfg.id || a.type === cfg.id);
                if (!matchesAnyConfig && configIndex === 0) {
                  return true; // Assign unmatched attachments to first config
                }
                return false;
              });
            }
            
            const canAddMore = attConfig.allowMultiple || configAttachments.length === 0;
            
            return (
              <div key={attConfig.id} className="space-y-2">
                <Label>
                  {attConfig.name}
                  {attConfig.required && !(isRecurringTemplate && templateType === 'variable') && <span className="text-red-500 mr-1">*</span>}
                </Label>
                
                <div>
                  {/* Upload Tab Button */}
                  {canAddMore && (
                    <label className="inline-flex items-center gap-1 px-3 py-1.5 bg-teal-500 text-white text-sm rounded-t-lg cursor-pointer hover:bg-teal-600 transition-colors">
                      <Upload className="w-4 h-4" />
                      <span>{uploading ? "جاري الرفع..." : "إضافة مرفق"}</span>
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => handleFileUpload(e, attConfig.id)}
                        disabled={uploading}
                      />
                    </label>
                  )}
                  
                  {/* Attachments List */}
                  {configAttachments.length > 0 ? (
                    <div className={`border-2 border-dashed border-teal-400 rounded-lg ${canAddMore ? 'rounded-tr-none' : ''} bg-white overflow-hidden`}>
                      {configAttachments.map((file, idx) => {
                        const globalIndex = attachments.findIndex(a => a.url === file.url);
                        return (
                          <div
                            key={idx}
                            className={`flex items-stretch ${idx > 0 ? 'border-t border-gray-300' : ''}`}
                          >
                            {/* File Number */}
                            <div className="flex items-center justify-center p-3 border-l border-gray-300 bg-gray-50 min-w-[40px]">
                              <span className="text-sm font-medium text-gray-600">{idx + 1}</span>
                            </div>
                            
                            {/* Settings Button */}
                            <button
                              type="button"
                              onClick={() => setSettingsAttachment({ ...file, index: globalIndex })}
                              className="flex items-center justify-center p-3 hover:bg-gray-50 border-r border-gray-300"
                              title="إعدادات التقييد"
                            >
                              <Settings2 className="w-5 h-5 text-gray-600" />
                            </button>
                            
                            {/* Lock Icon */}
                            <div className={`flex items-center justify-center p-3 border-r border-gray-300 min-w-[50px] ${file.is_restricted && file.allowed_permission_group_ids?.length > 0 ? 'bg-red-50' : ''}`}>
                              {file.is_restricted && file.allowed_permission_group_ids?.length > 0 ? (
                                <div className="bg-red-100 p-1.5 rounded-full" title="مرفق مقيد">
                                  <Lock className="w-4 h-4 text-red-600" />
                                </div>
                              ) : (
                                <div className="bg-green-100 p-1.5 rounded-full" title="مرفق عام">
                                  <Unlock className="w-4 h-4 text-green-600" />
                                </div>
                              )}
                            </div>
                            
                            {/* File Name */}
                            <div className="flex items-center p-3 min-w-0 flex-1 border-r border-gray-300">
                              <span className="text-sm text-gray-700 truncate">{file.name}</span>
                            </div>
                            
                            {/* File Type */}
                            <div className="flex items-center justify-center p-3 border-r border-gray-300 min-w-[60px]">
                              <span className="text-xs text-gray-500">{getFileTypeLabel(file.type)}</span>
                            </div>
                            
                            {/* File Extension */}
                            <div className="flex items-center justify-center p-3 border-r border-gray-300 min-w-[60px]">
                              <span className="text-xs text-gray-500 font-mono uppercase">
                                {file.name?.split('.').pop() || "---"}
                              </span>
                            </div>
                            
                            {/* File Size */}
                            <div className="flex items-center justify-center p-3 border-r border-gray-300 min-w-[80px]">
                              <span className="text-xs text-gray-500 font-mono">
                                {formatFileSize(file.size)}
                              </span>
                            </div>
                            
                            {/* Thumbnail/Icon */}
                            <div className="flex items-center justify-center p-3 border-r border-gray-300">
                              {file.type?.startsWith("image/") ? (
                                <img
                                  src={file.url}
                                  alt={file.name}
                                  className="w-10 h-10 object-cover rounded"
                                />
                              ) : (
                                <div className="w-10 h-10 bg-gray-100 rounded flex items-center justify-center">
                                  <FileText className="w-5 h-5 text-gray-500" />
                                </div>
                              )}
                            </div>
                            
                            {/* Replace Button */}
                            <label className="flex items-center justify-center p-3 hover:bg-teal-50 cursor-pointer border-r border-gray-300" title="استبدال">
                              <RefreshCw className="w-5 h-5 text-teal-600" />
                              <input
                                type="file"
                                className="hidden"
                                onChange={(e) => handleReplaceFile(e, globalIndex)}
                                disabled={uploading}
                              />
                            </label>
                            
                            {/* View Button - Opens in popup */}
                            <button
                              type="button"
                              onClick={() => setPreviewFile(file)}
                              className="flex items-center justify-center p-3 hover:bg-gray-50 border-r border-gray-300"
                              title="تكبير"
                            >
                              <Maximize2 className="w-5 h-5 text-gray-600" />
                            </button>
                            
                            {/* Download Button */}
                            <a
                              href={file.url}
                              download={file.name}
                              className="flex items-center justify-center p-3 hover:bg-gray-50 border-r border-gray-300"
                              title="تحميل"
                            >
                              <Download className="w-5 h-5 text-gray-600" />
                            </a>
                            
                            {/* History Button */}
                            <button
                              type="button"
                              onClick={() => setHistoryAttachment(file)}
                              className="flex items-center justify-center p-3 hover:bg-gray-50 border-r border-gray-300"
                              title="سجل المشاهدات"
                            >
                              <History className="w-5 h-5 text-gray-600" />
                            </button>
                            
                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={() => removeAttachment(globalIndex)}
                              className="flex items-center justify-center p-3 hover:bg-red-50 border-r border-gray-300"
                              title="حذف"
                            >
                              <Trash2 className="w-5 h-5 text-red-500" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : canAddMore ? (
                    <div className="border-2 border-dashed border-teal-400 rounded-lg rounded-tr-none bg-white py-4 text-center text-gray-400">
                      لا توجد مرفقات
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showSubmitButtons && (
        <div className="flex justify-end gap-3 pt-6 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={(e) => handleSubmit(e, true)}
            disabled={isLoading}
            className="border-gray-300 text-gray-700 hover:bg-gray-50 px-6 py-3"
          >
            {isLoading ? 'جاري الحفظ...' : 'حفظ الطلب'}
          </Button>
          <Button
            type="button"
            onClick={(e) => handleSubmit(e, false)}
            disabled={isLoading}
            className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 px-8 py-3 text-lg"
          >
            {isLoading ? 'جاري الإرسال...' : 'إرسال الطلب'}
          </Button>
        </div>
      )}

      {/* نافذة إعدادات التقييد */}
      <Dialog open={!!settingsAttachment} onOpenChange={() => setSettingsAttachment(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-right">إعدادات تقييد الوصول</DialogTitle>
          </DialogHeader>
          <div className="space-y-4" dir="rtl">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="font-medium">تقييد الوصول</span>
              <Button
                type="button"
                variant={settingsAttachment?.is_restricted ? "destructive" : "outline"}
                size="sm"
                onClick={() => setSettingsAttachment({
                  ...settingsAttachment,
                  is_restricted: !settingsAttachment?.is_restricted,
                  allowed_permission_group_ids: !settingsAttachment?.is_restricted ? [] : settingsAttachment?.allowed_permission_group_ids
                })}
              >
                {settingsAttachment?.is_restricted ? (
                  <>
                    <Lock className="w-4 h-4 ml-2" />
                    مقيد
                  </>
                ) : (
                  <>
                    <Unlock className="w-4 h-4 ml-2" />
                    عام
                  </>
                )}
              </Button>
            </div>

            {settingsAttachment?.is_restricted && (
              <div className="space-y-2">
                <Label>المستخدمون المسموح لهم بالوصول</Label>
                <p className="text-xs text-gray-500">جميع من يمكنهم رؤية هذا الطلب - اختر من يُسمح له برؤية هذا المرفق</p>
                <div className="space-y-2 max-h-56 overflow-y-auto border rounded-lg p-2">
                  {allowedViewerUsers.length === 0 ? (
                    <p className="text-center text-gray-400 py-4 text-sm">لا يوجد مستخدمون في مسار هذا الطلب</p>
                  ) : (
                    allowedViewerUsers.map(({ user, roles }) => {
                      const allowedEmails = settingsAttachment?.allowed_viewer_emails || [];
                      const isChecked = allowedEmails.includes(user.email);
                      return (
                        <label
                          key={user.email}
                          className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const current = settingsAttachment?.allowed_viewer_emails || [];
                              const newEmails = e.target.checked
                                ? [...current, user.email]
                                : current.filter(em => em !== user.email);
                              setSettingsAttachment({
                                ...settingsAttachment,
                                allowed_viewer_emails: newEmails
                              });
                            }}
                            className="rounded"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-800 truncate">
                              {user.display_name || user.full_name || user.email}
                            </p>
                            <p className="text-xs text-gray-500 truncate">{roles.join(' • ')}</p>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-4">
              <Button
                type="button"
                onClick={() => handleUpdateRestriction(settingsAttachment.index, {
                  is_restricted: settingsAttachment.is_restricted,
                  allowed_viewer_emails: settingsAttachment.allowed_viewer_emails || [],
                  allowed_permission_group_ids: settingsAttachment.allowed_permission_group_ids || []
                })}
                className="flex-1"
              >
                حفظ
              </Button>
              <Button type="button" variant="outline" onClick={() => setSettingsAttachment(null)}>
                إلغاء
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* نافذة سجل المشاهدات */}
      <Dialog open={!!historyAttachment} onOpenChange={() => setHistoryAttachment(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-right">سجل مشاهدات المرفق</DialogTitle>
          </DialogHeader>
          <div className="space-y-2" dir="rtl">
            <p className="text-sm text-gray-600 mb-4">
              {historyAttachment?.name}
            </p>
            
            {loadingHistory ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
              </div>
            ) : viewHistory.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <History className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>لا توجد مشاهدات مسجلة</p>
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto space-y-2">
                {viewHistory.map((record) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <span className="text-blue-700 font-medium">
                          {(record.viewer_name || record.viewer_email || "؟").charAt(0)}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-sm">{record.viewer_name || record.viewer_email}</p>
                        <p className="text-xs text-gray-500">
                          {record.action_type === 'viewed' && 'عرض'}
                          {record.action_type === 'downloaded' && 'تنزيل'}
                          {record.action_type === 'magnified' && 'تكبير'}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-gray-500">
                      {formatDateTime(record.view_timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}