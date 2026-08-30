import React from "react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowRight } from "lucide-react";
import PermissionGroupEditor from "@/components/settings/PermissionGroupEditor";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

export default function EditPermissionGroup() {
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(window.location.search);
  const groupId = urlParams.get('id');
  const isNew = urlParams.get('new') === 'true';
  const copyFromId = urlParams.get('copyFrom');

  // جلب المجموعة المطلوب تعديلها أو نسخها - مرة واحدة فقط عند الدخول
  const { data: group, isLoading } = useQuery({
    queryKey: ['permission-group', groupId || copyFromId],
    queryFn: async () => {
      if (groupId) {
        const groups = await base44.entities.PermissionGroup.filter({ id: groupId });
        return groups[0] || null;
      }
      if (copyFromId) {
        const groups = await base44.entities.PermissionGroup.filter({ id: copyFromId });
        if (groups[0]) {
          return {
            ...groups[0],
            id: undefined,
            group_name: `نسخة من ${groups[0].group_name}`
          };
        }
        return null;
      }
      return null;
    },
    enabled: !!(groupId || copyFromId),
    staleTime: Infinity,      // لا تعتبر البيانات قديمة أبداً
    refetchOnWindowFocus: false, // لا تعيد الجلب عند العودة للنافذة
    refetchOnMount: false,    // لا تعيد الجلب عند إعادة تحميل المكون
  });

  const handleSave = () => {
    // البقاء في نفس الصفحة بعد الحفظ
  };

  const handleCancel = () => {
    navigate(createPageUrl("Settings") + "?tab=users&subtab=groups");
  };

  // مجموعة جديدة فارغة
  const emptyGroup = {
    group_name: '',
    description: '',
    allowed_company_ids: [],
    allowed_request_type_ids: [],
    allowed_accounting_document_type_ids: [],
    allowed_systems: ['approvals'],
    permissions: {},
    is_active: true
  };

  if ((groupId || copyFromId) && isLoading) {
    return (
      <div className="p-6 min-h-screen" dir="rtl">
        <div className="max-w-5xl mx-auto space-y-6">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  const currentGroup = group || emptyGroup;
  const isNewGroup = isNew || !!copyFromId;
  const pageTitle = isNewGroup 
    ? (copyFromId ? 'نسخ مجموعة صلاحيات' : 'إضافة مجموعة صلاحيات جديدة')
    : 'تعديل مجموعة الصلاحيات';

  return (
    <div className="p-4 min-h-screen bg-gray-50" dir="rtl">
      <div className="w-full px-2">
        {/* Header */}
        <div className="flex items-center gap-4 mb-4">
          <Button 
            variant="outline" 
            onClick={handleCancel}
            className="gap-2"
          >
            <ArrowRight className="w-4 h-4" />
            رجوع
          </Button>
          <h1 className="text-2xl font-bold text-gray-900">{pageTitle}</h1>
        </div>

        {/* Editor */}
        <Card className="p-4 shadow-lg border-none">
          <PermissionGroupEditor
            group={currentGroup}
            onSave={handleSave}
            onCancel={handleCancel}
            showWarning={!!groupId}
            isNewGroup={isNewGroup}
            onCreateNew={handleSave}
          />
        </Card>
      </div>
    </div>
  );
}