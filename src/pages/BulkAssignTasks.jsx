import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ArrowRight, Search, X } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function BulkAssignTasks() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [taskIds, setTaskIds] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [action, setAction] = useState("add"); // "add" or "replace"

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

  const { data: users = [] } = useQuery({
    queryKey: ["all-users"],
    queryFn: async () => {
      const response = await base44.functions.invoke("getAllUsers");
      return response.data?.users || [];
    },
  });

  const filteredUsers = users.filter(
    (u) =>
      u.display_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Get all currently assigned users from selected tasks
  const currentAssignees = [...new Set(tasks.flatMap((t) => t.assignee_ids || []))];
  const currentAssigneeUsers = users.filter((u) => currentAssignees.includes(u.id));
  
  // Get all mentioned users from selected tasks
  const mentionedAssignees = [...new Set(tasks.flatMap((t) => t.mentioned_assignee_ids || []))];
  const mentionedAssigneeUsers = users.filter((u) => mentionedAssignees.includes(u.id));

  const updateMutation = useMutation({
    mutationFn: async () => {
      await Promise.all(
        taskIds.map((id) => {
          const task = tasks.find((t) => t.id === id);
          let newAssigneeIds;
          if (action === "replace") {
            newAssigneeIds = selectedUserIds;
          } else {
            const existingIds = task?.assignee_ids || [];
            newAssigneeIds = [...new Set([...existingIds, ...selectedUserIds])];
          }
          return base44.entities.Task.update(id, { assignee_ids: newAssigneeIds });
        })
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      localStorage.removeItem("bulk_task_ids");
      toast({
        title: "✓ تم التحديث",
        description: `تم تعيين المسند إليه لـ ${taskIds.length} مهمة`,
      });
      navigate(createPageUrl("TasksList"));
    },
    onError: (error) => {
      console.error("Error updating assignees:", error);
      toast({
        title: "خطأ",
        description: "فشل تعيين المسند إليه",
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
          <h1 className="text-2xl font-bold text-gray-900">تعيين المسند إليه</h1>
          <Badge className="mr-auto">{taskIds.length} مهمة محددة</Badge>
        </div>

        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">نوع الإجراء</h2>
          <div className="flex gap-4 mb-4">
            <button
              onClick={() => setAction("add")}
              className={`flex-1 p-4 border-2 rounded-lg transition-all ${
                action === "add" ? "border-teal-500 bg-teal-50" : "border-gray-200"
              }`}
            >
              إضافة إلى الموجودين
            </button>
            <button
              onClick={() => setAction("replace")}
              className={`flex-1 p-4 border-2 rounded-lg transition-all ${
                action === "replace" ? "border-teal-500 bg-teal-50" : "border-gray-200"
              }`}
            >
              استبدال الموجودين
            </button>
          </div>
        </Card>

        {(currentAssigneeUsers.length > 0 || mentionedAssigneeUsers.length > 0) && (
          <Card className="p-6 mb-6 bg-blue-50 border-blue-200">
            <h2 className="text-lg font-semibold mb-4 text-blue-900">المسند إليهم حالياً</h2>
            
            {currentAssigneeUsers.length > 0 && (
              <div className="mb-4">
                <p className="text-sm font-medium text-blue-800 mb-2">مسند إليهم مباشرة:</p>
                <div className="flex flex-wrap gap-3">
                  {currentAssigneeUsers.map((user) => (
                    <div
                      key={user.id}
                      className="flex items-center gap-2 bg-white px-4 py-2 rounded-lg border border-blue-200"
                    >
                      {user.profile_image ? (
                        <img
                          src={user.profile_image}
                          alt={user.display_name}
                          className="w-8 h-8 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-semibold text-sm">
                          {(user.display_name || user.email || "؟").charAt(0)}
                        </div>
                      )}
                      <div>
                        <p className="font-medium text-sm">{user.display_name || user.email}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {mentionedAssigneeUsers.length > 0 && (
              <div>
                <p className="text-sm font-medium text-purple-800 mb-2">مذكورين بـ @:</p>
                <div className="flex flex-wrap gap-3">
                  {mentionedAssigneeUsers.map((user) => (
                    <div
                      key={user.id}
                      className="flex items-center gap-2 bg-white px-4 py-2 rounded-lg border-2 border-purple-300"
                    >
                      {user.profile_image ? (
                        <img
                          src={user.profile_image}
                          alt={user.display_name}
                          className="w-8 h-8 rounded-full object-cover border-2 border-purple-400"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-semibold text-sm border-2 border-purple-400">
                          {(user.display_name || user.email || "؟").charAt(0)}
                        </div>
                      )}
                      <div>
                        <p className="font-medium text-sm">{user.display_name || user.email}</p>
                        <p className="text-xs text-purple-600">@</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">اختر المستخدمين</h2>
          <div className="relative mb-4">
            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <Input
              placeholder="بحث بالاسم أو البريد الإلكتروني..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pr-10"
            />
          </div>

          {selectedUserIds.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4 p-3 bg-teal-50 rounded-lg">
              {selectedUserIds.map((userId) => {
                const user = users.find((u) => u.id === userId);
                return (
                  <Badge key={userId} className="bg-teal-600 text-white">
                    {user?.display_name || user?.email}
                    <button
                      onClick={() =>
                        setSelectedUserIds(selectedUserIds.filter((id) => id !== userId))
                      }
                      className="mr-2"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                );
              })}
            </div>
          )}

          <div className="space-y-2 max-h-96 overflow-y-auto">
            {filteredUsers.map((user) => (
              <button
                key={user.id}
                onClick={() => {
                  if (selectedUserIds.includes(user.id)) {
                    setSelectedUserIds(selectedUserIds.filter((id) => id !== user.id));
                  } else {
                    setSelectedUserIds([...selectedUserIds, user.id]);
                  }
                }}
                className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-all ${
                  selectedUserIds.includes(user.id)
                    ? "border-teal-500 bg-teal-50"
                    : "border-gray-200 hover:border-gray-300"
                }`}
              >
                {user.profile_image ? (
                  <img
                    src={user.profile_image}
                    alt={user.display_name}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center font-semibold">
                    {(user.display_name || user.email || "؟").charAt(0)}
                  </div>
                )}
                <div className="text-right">
                  <p className="font-medium">{user.display_name || user.email}</p>
                  <p className="text-xs text-gray-500">{user.email}</p>
                </div>
              </button>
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
            disabled={selectedUserIds.length === 0 || updateMutation.isPending}
            className="bg-teal-600 hover:bg-teal-700"
          >
            {updateMutation.isPending ? "جاري التعيين..." : "تعيين المستخدمين"}
          </Button>
        </div>
      </div>
    </div>
  );
}