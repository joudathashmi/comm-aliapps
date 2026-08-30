import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowRight } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function BulkSetRecurrence() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [taskIds, setTaskIds] = useState([]);
  const [enabled, setEnabled] = useState(true);
  const [pattern, setPattern] = useState("weekly");
  const [interval, setInterval] = useState(1);
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    const ids = JSON.parse(localStorage.getItem("bulk_task_ids") || "[]");
    if (ids.length === 0) {
      navigate(createPageUrl("TasksList"));
    }
    setTaskIds(ids);
  }, [navigate]);

  const { data: tasks = [] } = useQuery({
    queryKey: ["bulk-tasks", taskIds],
    queryFn: async () => {
      const allTasks = await base44.entities.Task.list();
      return allTasks.filter((t) => taskIds.includes(t.id));
    },
    enabled: taskIds.length > 0,
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      const recurrenceSettings = enabled
        ? {
            enabled: true,
            pattern,
            interval: parseInt(interval),
            end_date: endDate || null,
          }
        : { enabled: false };

      await Promise.all(
        taskIds.map((id) => base44.entities.Task.update(id, { recurrence: recurrenceSettings }))
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      localStorage.removeItem("bulk_task_ids");
      toast({
        title: "✓ تم التحديث",
        description: `تم ${enabled ? "إعداد" : "إلغاء"} التكرار لـ ${taskIds.length} مهمة`,
      });
      navigate(createPageUrl("TasksList"));
    },
    onError: (error) => {
      console.error("Error updating recurrence:", error);
      toast({
        title: "خطأ",
        description: "فشل إعداد التكرار",
        variant: "destructive",
      });
    },
  });

  return (
    <div className="p-6 min-h-screen bg-gray-50" dir="rtl">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="ghost"
            onClick={() => {
              localStorage.removeItem("bulk_task_ids");
              navigate(createPageUrl("TasksList"));
            }}
          >
            <ArrowRight className="w-5 h-5" />
          </Button>
          <h1 className="text-2xl font-bold text-gray-900">إعداد التكرار</h1>
          <Badge className="mr-auto">{taskIds.length} مهمة محددة</Badge>
        </div>

        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">إعدادات التكرار</h2>
          
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="w-5 h-5 rounded border-gray-300"
              />
              <Label>تفعيل التكرار</Label>
            </div>

            {enabled && (
              <>
                <div>
                  <Label>نمط التكرار</Label>
                  <Select value={pattern} onValueChange={setPattern}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">يومي</SelectItem>
                      <SelectItem value="weekly">أسبوعي</SelectItem>
                      <SelectItem value="biweekly">كل أسبوعين</SelectItem>
                      <SelectItem value="monthly">شهري</SelectItem>
                      <SelectItem value="yearly">سنوي</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>التكرار كل (عدد)</Label>
                  <Input
                    type="number"
                    min="1"
                    value={interval}
                    onChange={(e) => setInterval(e.target.value)}
                    placeholder="مثال: 1"
                  />
                </div>

                <div>
                  <Label>تاريخ الانتهاء (اختياري)</Label>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>
        </Card>

        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">المهام المحددة ({tasks.length})</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {tasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
              >
                <div>
                  <p className="font-medium">{task.title}</p>
                  <p className="text-xs text-gray-500">{task.task_number}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="flex gap-3 justify-end">
          <Button
            variant="outline"
            onClick={() => {
              localStorage.removeItem("bulk_task_ids");
              navigate(createPageUrl("TasksList"));
            }}
          >
            إلغاء
          </Button>
          <Button
            onClick={() => updateMutation.mutate()}
            disabled={updateMutation.isPending}
            className="bg-teal-600 hover:bg-teal-700"
          >
            {updateMutation.isPending ? "جاري التحديث..." : "حفظ الإعدادات"}
          </Button>
        </div>
      </div>
    </div>
  );
}