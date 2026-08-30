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
import { ArrowRight, Plus, X } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function BulkManageTags() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [taskIds, setTaskIds] = useState([]);
  const [action, setAction] = useState("add"); // "add" or "remove"
  const [newTag, setNewTag] = useState("");
  const [selectedTags, setSelectedTags] = useState([]);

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

  // Get all unique tags from selected tasks
  const existingTags = [...new Set(tasks.flatMap((t) => t.tags || []))];

  const updateMutation = useMutation({
    mutationFn: async () => {
      await Promise.all(
        taskIds.map((id) => {
          const task = tasks.find((t) => t.id === id);
          const currentTags = task?.tags || [];
          let newTags;

          if (action === "add") {
            newTags = [...new Set([...currentTags, ...selectedTags])];
          } else {
            newTags = currentTags.filter((tag) => !selectedTags.includes(tag));
          }

          return base44.entities.Task.update(id, { tags: newTags });
        })
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      localStorage.removeItem("bulk_task_ids");
      toast({
        title: "✓ تم التحديث",
        description: `تم ${action === "add" ? "إضافة" : "إزالة"} الوسوم لـ ${taskIds.length} مهمة`,
      });
      navigate(createPageUrl("TasksList"));
    },
    onError: (error) => {
      console.error("Error updating tags:", error);
      toast({
        title: "خطأ",
        description: "فشل تحديث الوسوم",
        variant: "destructive",
      });
    },
  });

  const handleAddTag = () => {
    if (newTag.trim() && !selectedTags.includes(newTag.trim())) {
      setSelectedTags([...selectedTags, newTag.trim()]);
      setNewTag("");
    }
  };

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
          <h1 className="text-2xl font-bold text-gray-900">إدارة الوسوم</h1>
          <Badge className="mr-auto">{taskIds.length} مهمة محددة</Badge>
        </div>

        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">نوع الإجراء</h2>
          <div className="flex gap-4 mb-6">
            <button
              onClick={() => setAction("add")}
              className={`flex-1 p-4 border-2 rounded-lg transition-all ${
                action === "add" ? "border-teal-500 bg-teal-50" : "border-gray-200"
              }`}
            >
              إضافة وسوم
            </button>
            <button
              onClick={() => setAction("remove")}
              className={`flex-1 p-4 border-2 rounded-lg transition-all ${
                action === "remove" ? "border-red-500 bg-red-50" : "border-gray-200"
              }`}
            >
              إزالة وسوم
            </button>
          </div>

          {action === "add" && (
            <div className="mb-4">
              <Label>إضافة وسم جديد</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="اسم الوسم..."
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && handleAddTag()}
                />
                <Button onClick={handleAddTag} size="icon" className="shrink-0">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {action === "remove" && existingTags.length > 0 && (
            <div className="mb-4">
              <Label>الوسوم الموجودة في المهام المحددة</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {existingTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => {
                      if (selectedTags.includes(tag)) {
                        setSelectedTags(selectedTags.filter((t) => t !== tag));
                      } else {
                        setSelectedTags([...selectedTags, tag]);
                      }
                    }}
                    className={`px-3 py-1 rounded-full border-2 transition-all ${
                      selectedTags.includes(tag)
                        ? "border-red-500 bg-red-50 text-red-700"
                        : "border-gray-300 bg-white"
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {selectedTags.length > 0 && (
            <div className="p-4 bg-gray-100 rounded-lg">
              <Label className="mb-2 block">الوسوم المحددة للـ{action === "add" ? "إضافة" : "إزالة"}</Label>
              <div className="flex flex-wrap gap-2">
                {selectedTags.map((tag) => (
                  <Badge
                    key={tag}
                    className={action === "add" ? "bg-teal-600" : "bg-red-600"}
                  >
                    {tag}
                    <button onClick={() => setSelectedTags(selectedTags.filter((t) => t !== tag))} className="mr-2">
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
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
                <div className="flex-1">
                  <p className="font-medium">{task.title}</p>
                  <p className="text-xs text-gray-500">{task.task_number}</p>
                </div>
                {task.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {task.tags.slice(0, 3).map((tag, idx) => (
                      <Badge key={idx} variant="outline" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                    {task.tags.length > 3 && (
                      <span className="text-xs text-gray-500">+{task.tags.length - 3}</span>
                    )}
                  </div>
                )}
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
            disabled={selectedTags.length === 0 || updateMutation.isPending}
            className={action === "add" ? "bg-teal-600 hover:bg-teal-700" : "bg-red-600 hover:bg-red-700"}
          >
            {updateMutation.isPending
              ? "جاري التحديث..."
              : action === "add"
              ? "إضافة الوسوم"
              : "إزالة الوسوم"}
          </Button>
        </div>
      </div>
    </div>
  );
}