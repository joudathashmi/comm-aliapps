import React from "react";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Send, AlertTriangle } from "lucide-react";
import { base44 } from "@/api/base44Client";

/**
 * smsAssignments: [{ assignee_id, company_id }]
 * لكل موظف يختار شركة واحدة فقط للإرسال منها
 */
export default function TaskSMSSection({
  smsEnabled,
  smsAssignments = [],
  assigneeIds = [],
  users = [],
  companies = [],
  mode,
  task,
  taskTitle,
  taskNumber,
  onSmsEnabledChange,
  onSmsAssignmentsChange,
}) {
  const [sendingSMS, setSendingSMS] = React.useState(false);

  // اختيار تلقائي للشركة إذا كان الموظف في شركة واحدة فقط
  React.useEffect(() => {
    if (!smsEnabled || !assigneeIds.length || !users.length || !companies.length) return;
    let changed = false;
    let newAssignments = [...smsAssignments];
    assigneeIds.forEach((assigneeId) => {
      const assigneeUser = users.find(u => u.id === assigneeId);
      if (!assigneeUser) return;
      const assigneeCompanies = (assigneeUser.company_ids || [])
        .map(cId => companies.find(c => c.id === cId))
        .filter(Boolean);
      const alreadySelected = newAssignments.find(a => a.assignee_id === assigneeId)?.company_id;
      if (assigneeCompanies.length === 1 && !alreadySelected) {
        newAssignments = newAssignments.filter(a => a.assignee_id !== assigneeId);
        newAssignments.push({ assignee_id: assigneeId, company_id: assigneeCompanies[0].id });
        changed = true;
      }
    });
    if (changed) onSmsAssignmentsChange(newAssignments);
  }, [smsEnabled, assigneeIds.join(','), users.length, companies.length]);

  // تحديث الشركة المختارة لموظف معين
  const updateAssigneeCompany = (assigneeId, companyId) => {
    const filtered = smsAssignments.filter(a => a.assignee_id !== assigneeId);
    if (companyId) {
      onSmsAssignmentsChange([...filtered, { assignee_id: assigneeId, company_id: companyId }]);
    } else {
      onSmsAssignmentsChange(filtered);
    }
  };

  const getSelectedCompany = (assigneeId) => {
    return smsAssignments.find(a => a.assignee_id === assigneeId)?.company_id || "";
  };

  const handleSend = async () => {
    setSendingSMS(true);
    try {
      const resp = await base44.functions.invoke('sendTaskSMS', {
        taskId: task.id,
        taskTitle,
        taskNumber,
        smsAssignments,
      });
      const data = resp.data;
      alert(`تم الإرسال: ${data.successCount} نجح، ${data.failCount} فشل`);
    } catch (e) {
      alert('خطأ في الإرسال: ' + e.message);
    }
    setSendingSMS(false);
  };

  return (
    <Card className="p-4 shadow-lg border-none rounded-2xl" dir="rtl">
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold text-gray-700 flex items-center gap-2">
          <Send className="w-4 h-4 text-orange-500" />
          إرسال رسالة SMS
        </h3>
        <Switch
          checked={smsEnabled || false}
          onCheckedChange={(checked) => {
            onSmsEnabledChange(checked);
            if (!checked) onSmsAssignmentsChange([]);
          }}
        />
      </div>

      {smsEnabled && (
        <div className="mt-3 space-y-3 border-t pt-3">
          <p className="text-xs text-gray-500">اختر الشركة التي تريد إرسال الرسالة منها لكل موظف</p>

          {assigneeIds.length === 0 ? (
            <p className="text-xs text-orange-500 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              يجب اختيار المسندين إليهم أولاً
            </p>
          ) : (
            <div className="space-y-2">
              {assigneeIds.map((assigneeId) => {
                const assigneeUser = users.find(u => u.id === assigneeId);
                if (!assigneeUser) return null;

                // الشركات التي يعمل فيها الموظف
                const assigneeCompanies = (assigneeUser.company_ids || [])
                  .map(cId => companies.find(c => c.id === cId))
                  .filter(Boolean);

                const selectedCompanyId = getSelectedCompany(assigneeId);

                return (
                  <div key={assigneeId} className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                    {/* اسم الموظف */}
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-full bg-orange-200 text-orange-700 flex items-center justify-center text-xs font-bold shrink-0">
                        {(assigneeUser.display_name || assigneeUser.email || "؟").charAt(0)}
                      </div>
                      <span className="text-sm font-semibold text-gray-800">
                        {assigneeUser.display_name || assigneeUser.email}
                      </span>
                    </div>

                    {/* قائمة اختيار الشركة */}
                    {assigneeCompanies.length === 0 ? (
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        لا توجد شركات مرتبطة بهذا الموظف
                      </p>
                    ) : (
                      <Select
                        value={selectedCompanyId}
                        onValueChange={(val) => updateAssigneeCompany(assigneeId, val)}
                      >
                        <SelectTrigger className={`w-full h-8 text-sm ${!selectedCompanyId ? 'border-orange-300' : 'border-green-300'}`}>
                          <SelectValue placeholder="اختر الشركة للإرسال منها..." />
                        </SelectTrigger>
                        <SelectContent align="end">
                          {assigneeCompanies.map(company => (
                            <SelectItem key={company.id} value={company.id} className="text-sm">
                              {company.company_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* زر الإرسال في وضع التعديل */}
          {mode === "edit" && task?.id && smsAssignments.length > 0 && (
            <Button
              type="button"
              disabled={sendingSMS}
              onClick={handleSend}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white"
            >
              <Send className="w-4 h-4 ml-2" />
              {sendingSMS ? "جاري الإرسال..." : `إرسال SMS (${smsAssignments.length} موظف)`}
            </Button>
          )}

          {/* تنبيه في وضع الإنشاء */}
          {mode === "create" && (
            <p className="text-xs text-blue-600 bg-blue-50 p-2 rounded flex items-center gap-1.5">
              <Send className="w-3 h-3 shrink-0" />
              سيتم إرسال SMS تلقائياً عند حفظ المهمة
            </p>
          )}
        </div>
      )}
    </Card>
  );
}