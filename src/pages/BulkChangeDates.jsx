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
import { ArrowRight } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function BulkChangeDates() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [taskIds, setTaskIds] = useState([]);
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [postponeDays, setPostponeDays] = useState("");
  const [action, setAction] = useState("set"); // "set" or "postpone"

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
      await Promise.all(
        taskIds.map((id) => {
          const task = tasks.find((t) => t.id === id);
          let updates = {};

          if (action === "set") {
            if (startDate) updates.start_date = new Date(startDate).toISOString();
            if (dueDate) updates.due_date = new Date(dueDate).toISOString();
          } else {
            const days = parseInt(postponeDays);
            if (task.start_date) {
              const newStart = new Date(task.start_date);
              newStart.setDate(newStart.getDate() + days);
              updates.start_date = newStart.toISOString();
            }
            if (task.due_date) {
              const newDue = new Date(task.due_date);
              newDue.setDate(newDue.getDate() + days);
              updates.due_date = newDue.toISOString();
            }
          }

          return base44.entities.Task.update(id, updates);
        })
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      localStorage.removeItem("bulk_task_ids");
      toast({
        title: "✓ تم التحديث",
        description: `تم تحديث التواريخ لـ ${taskIds.length} مهمة`,
      });
      navigate(createPageUrl("TasksList"));
    },
    onError: (error) => {
      console.error("Error updating dates:", error);
      toast({
        title: "خطأ",
        description: "فشل تحديث التواريخ",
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
          <h1 className="text-2xl font-bold text-gray-900">تعديل التواريخ</h1>
          <Badge className="mr-auto">{taskIds.length} مهمة محددة</Badge>
        </div>

        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">نوع الإجراء</h2>
          <div className="flex gap-4 mb-6">
            <button
              onClick={() => setAction("set")}
              className={`flex-1 p-4 border-2 rounded-lg transition-all ${
                action === "set" ? "border-teal-500 bg-teal-50" : "border-gray-200"
              }`}
            >
              تعيين تواريخ جديدة
            </button>
            <button
              onClick={() => setAction("postpone")}
              className={`flex-1 p-4 border-2 rounded-lg transition-all ${
                action === "postpone" ? "border-teal-500 bg-teal-50" : "border-gray-200"
              }`}
            >
              تأجيل التواريخ الحالية
            </button>
          </div>

          {action === "set" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>تاريخ البداية</Label>
                <Input
                  type="datetime-local"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div>
                <Label>تاريخ الاستحقاق</Label>
                <Input
                  type="datetime-local"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div>
              <Label>عدد الأيام للتأجيل</Label>
              <Input
                type="number"
                placeholder="مثال: 7 (أيام)"
                value={postponeDays}
                onChange={(e) => setPostponeDays(e.target.value)}
              />
              <p className="text-xs text-gray-500 mt-2">
                سيتم تأجيل تاريخ البدء والاستحقاق لجميع المهام بعدد الأيام المحدد
              </p>
            </div>
          )}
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
            disabled={
              (action === "set" && !startDate && !dueDate) ||
              (action === "postpone" && !postponeDays) ||
              updateMutation.isPending
            }
            className="bg-teal-600 hover:bg-teal-700"
          >
            {updateMutation.isPending ? "جاري التحديث..." : "تحديث التواريخ"}
          </Button>
        </div>
      </div>
    </div>
  );
}