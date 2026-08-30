import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Upload, X, FileText } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function SupplierPaymentForm({ onSubmit, isLoading }) {
  const [formData, setFormData] = useState({
    supplier_name: '',
    invoice_number: '',
    amount: '',
    currency: 'SAR',
    payment_method: 'bank_transfer',
    due_date: '',
    purpose: '',
    project: '',
    branch: '',
    attachments: []
  });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    setUploading(true);
    setError(null);

    try {
      const uploadedFiles = await Promise.all(
        files.map(async (file) => {
          const { file_url } = await base44.integrations.Core.UploadFile({ file });
          return {
            name: file.name,
            url: file_url,
            type: file.type
          };
        })
      );

      setFormData(prev => ({
        ...prev,
        attachments: [...prev.attachments, ...uploadedFiles]
      }));
    } catch (err) {
      setError('حدث خطأ أثناء رفع الملفات');
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = (index) => {
    setFormData(prev => ({
      ...prev,
      attachments: prev.attachments.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.supplier_name || !formData.amount) {
      setError('يرجى تعبئة الحقول المطلوبة');
      return;
    }
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <Label htmlFor="supplier_name">اسم المورد *</Label>
          <Input
            id="supplier_name"
            value={formData.supplier_name}
            onChange={(e) => handleChange('supplier_name', e.target.value)}
            placeholder="اسم المورد"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="invoice_number">رقم الفاتورة</Label>
          <Input
            id="invoice_number"
            value={formData.invoice_number}
            onChange={(e) => handleChange('invoice_number', e.target.value)}
            placeholder="رقم الفاتورة"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="amount">المبلغ *</Label>
          <Input
            id="amount"
            type="number"
            step="0.01"
            value={formData.amount}
            onChange={(e) => handleChange('amount', parseFloat(e.target.value))}
            placeholder="0.00"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="currency">العملة</Label>
          <Select value={formData.currency} onValueChange={(value) => handleChange('currency', value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="SAR">ريال سعودي</SelectItem>
              <SelectItem value="USD">دولار أمريكي</SelectItem>
              <SelectItem value="EUR">يورو</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="payment_method">طريقة الدفع</Label>
          <Select value={formData.payment_method} onValueChange={(value) => handleChange('payment_method', value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="bank_transfer">حوالة بنكية</SelectItem>
              <SelectItem value="check">شيك</SelectItem>
              <SelectItem value="cash">نقداً</SelectItem>
              <SelectItem value="payment_gateway">منصة دفع</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="due_date">تاريخ الاستحقاق</Label>
          <Input
            id="due_date"
            type="date"
            value={formData.due_date}
            onChange={(e) => handleChange('due_date', e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project">المشروع</Label>
          <Input
            id="project"
            value={formData.project}
            onChange={(e) => handleChange('project', e.target.value)}
            placeholder="اسم المشروع (اختياري)"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="branch">الفرع</Label>
          <Input
            id="branch"
            value={formData.branch}
            onChange={(e) => handleChange('branch', e.target.value)}
            placeholder="اسم الفرع (اختياري)"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="purpose">الغرض</Label>
        <Textarea
          id="purpose"
          value={formData.purpose}
          onChange={(e) => handleChange('purpose', e.target.value)}
          placeholder="وصف الغرض من الدفع..."
          rows={3}
        />
      </div>

      {/* Attachments */}
      <div className="space-y-3">
        <Label>المرفقات</Label>
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
          <input
            type="file"
            id="file-upload"
            multiple
            onChange={handleFileUpload}
            className="hidden"
            disabled={uploading}
          />
          <label htmlFor="file-upload" className="cursor-pointer">
            <Upload className="w-10 h-10 mx-auto mb-2 text-gray-400" />
            <p className="text-sm text-gray-600">
              {uploading ? 'جاري الرفع...' : 'اضغط لرفع الملفات أو اسحبها هنا'}
            </p>
          </label>
        </div>

        {formData.attachments.length > 0 && (
          <div className="space-y-2">
            {formData.attachments.map((file, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-600" />
                  <span className="text-sm">{file.name}</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeAttachment(index)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button
          type="submit"
          disabled={isLoading}
          className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
        >
          {isLoading ? 'جاري الإرسال...' : 'إرسال الطلب'}
        </Button>
      </div>
    </form>
  );
}