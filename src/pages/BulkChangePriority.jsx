import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function BulkChangePriority() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedPriorityId, setSelectedPriorityId] = useState("");
  const [taskIds, setTaskIds] = useState([]);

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

  const { data: priorities = [] } = useQuery({
    queryKey: ["task-priorities"],
    queryFn: async () => {
      const data = await base44.entities.TaskPriority.filter({ is_active: true });
      return data.sort((a, b) => (a.order || 0) - (b.order || 0));
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      await Promise.all(
        taskIds.map((id) => base44.entities.Task.update(id, { priority_id: selectedPriorityId }))
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      localStorage.removeItem("bulk_task_ids");
      toast({
        title: "✓ تم التحديث",
        description: `تم تحديث الأولوية لـ ${taskIds.length} مهمة`,
      });
      navigate(createPageUrl("TasksList"));
    },
    onError: (error) => {
      console.error("Error updating priorities:", error);
      toast({
        title: "خطأ",
        description: "فشل تحديث الأولوية",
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
          <h1 className="text-2xl font-bold text-gray-900">تغيير الأولوية الجماعي</h1>
          <Badge className="mr-auto">{taskIds.length} مهمة محددة</Badge>
        </div>

        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">اختر الأولوية الجديدة</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {priorities.map((priority) => (
              <button
                key={priority.id}
                onClick={() => setSelectedPriorityId(priority.id)}
                className={`p-4 border-2 rounded-lg transition-all hover:shadow-md ${
                  selectedPriorityId === priority.id
                    ? "border-teal-500 bg-teal-50"
                    : "border-gray-200"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Badge
                    style={{
                      backgroundColor: priority.color + "20",
                      color: priority.color,
                      borderColor: priority.color,
                    }}
                  >
                    {priority.name}
                  </Badge>
                  {selectedPriorityId === priority.id && (
                    <CheckCircle2 className="w-5 h-5 text-teal-600" />
                  )}
                </div>
              </button>
            ))}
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
            disabled={!selectedPriorityId || updateMutation.isPending}
            className="bg-teal-600 hover:bg-teal-700"
          >
            {updateMutation.isPending ? "جاري التحديث..." : "تحديث الأولوية"}
          </Button>
        </div>
      </div>
    </div>
  );
}