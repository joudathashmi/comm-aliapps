import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ArrowRight } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function BulkAddComment() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [taskIds, setTaskIds] = useState([]);
  const [commentText, setCommentText] = useState("");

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
      // Add comment to each task
      await Promise.all(
        taskIds.map(async (id) => {
          await base44.entities.TaskComment.create({
            task_id: id,
            comment_text: commentText,
          });
          await base44.entities.TaskHistory.create({
            task_id: id,
            action_type: "comment_added",
            new_value: commentText,
          });
        })
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["task-comments"] });
      queryClient.invalidateQueries({ queryKey: ["task-history"] });
      localStorage.removeItem("bulk_task_ids");
      toast({
        title: "✓ تم التحديث",
        description: `تم إضافة التعليق لـ ${taskIds.length} مهمة`,
      });
      navigate(createPageUrl("TasksList"));
    },
    onError: (error) => {
      console.error("Error adding comment:", error);
      toast({
        title: "خطأ",
        description: "فشل إضافة التعليق",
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
          <h1 className="text-2xl font-bold text-gray-900">إضافة تعليق جماعي</h1>
          <Badge className="mr-auto">{taskIds.length} مهمة محددة</Badge>
        </div>

        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">نص التعليق</h2>
          <div>
            <Label>أدخل التعليق الذي سيتم إضافته لجميع المهام المحددة</Label>
            <Textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="اكتب تعليقك هنا..."
              rows={6}
              className="mt-2"
            />
            <p className="text-xs text-gray-500 mt-2">
              سيتم إضافة هذا التعليق لجميع المهام المحددة ({taskIds.length} مهمة)
            </p>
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
            disabled={!commentText.trim() || updateMutation.isPending}
            className="bg-teal-600 hover:bg-teal-700"
          >
            {updateMutation.isPending ? "جاري الإضافة..." : "إضافة التعليق"}
          </Button>
        </div>
      </div>
    </div>
  );
}