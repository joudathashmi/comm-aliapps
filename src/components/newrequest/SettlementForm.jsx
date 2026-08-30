import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function SettlementForm({ onSubmit, isLoading }) {
  const [formData, setFormData] = useState({
    employee_name: '',
    amount: '',
    currency: 'SAR',
    purpose: '',
  });
  const [error, setError] = useState(null);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.employee_name || !formData.amount) {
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
          <Label htmlFor="employee_name">اسم الموظف *</Label>
          <Input
            id="employee_name"
            value={formData.employee_name}
            onChange={(e) => handleChange('employee_name', e.target.value)}
            placeholder="اسم الموظف"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="amount">المبلغ المسترجع/المطلوب *</Label>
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
      </div>

      <div className="space-y-2">
        <Label htmlFor="purpose">تفاصيل التسوية *</Label>
        <Textarea
          id="purpose"
          value={formData.purpose}
          onChange={(e) => handleChange('purpose', e.target.value)}
          placeholder="تفاصيل تسوية العهدة..."
          rows={4}
          required
        />
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button
          type="submit"
          disabled={isLoading}
          className="bg-gradient-to-r from-blue-600 to-blue-700"
        >
          {isLoading ? 'جاري الإرسال...' : 'إرسال الطلب'}
        </Button>
      </div>
    </form>
  );
}