import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { RefreshCw, CheckCircle2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function BulkUpdateDigits() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [updateResult, setUpdateResult] = useState(null);

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  // Count types that need update (have 5 digits)
  const typesNeedingUpdate = requestTypes.filter(t => 
    t.request_number_digits === 5 || !t.request_number_digits
  );

  const updateMutation = useMutation({
    mutationFn: async () => {
      const results = {
        total: typesNeedingUpdate.length,
        updated: 0,
        failed: 0,
        errors: []
      };

      for (const type of typesNeedingUpdate) {
        try {
          await base44.entities.RequestType.update(type.id, {
            ...type,
            request_number_digits: 6
          });
          results.updated++;
        } catch (error) {
          results.failed++;
          results.errors.push({ type: type.type_name_ar, error: error.message });
        }
      }

      return results;
    },
    onSuccess: (results) => {
      queryClient.invalidateQueries({ queryKey: ['request-types'] });
      setUpdateResult(results);
      toast({ 
        title: "تم التحديث بنجاح ✓", 
        description: `تم تحديث ${results.updated} نوع من أصل ${results.total}` 
      });
    },
    onError: (error) => {
      toast({ 
        title: "خطأ في التحديث", 
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const handleUpdate = () => {
    setUpdateResult(null);
    updateMutation.mutate();
  };

  if (typesNeedingUpdate.length === 0) {
    return null; // Don't show if no updates needed
  }

  return (
    <>
      <Alert className="border-amber-300 bg-amber-50 mb-4">
        <RefreshCw className="h-4 w-4 text-amber-600" />
        <AlertDescription className="text-amber-800">
          <div className="flex items-center justify-between">
            <div>
              <strong>تحديث متاح:</strong> لديك {typesNeedingUpdate.length} نوع طلب يستخدم 5 خانات. هل تريد تحديثها إلى 6 خانات؟
            </div>
            <Button 
              onClick={() => setShowDialog(true)}
              className="bg-amber-600 hover:bg-amber-700 mr-4"
              size="sm"
            >
              تحديث الآن
            </Button>
          </div>
        </AlertDescription>
      </Alert>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>تحديث عدد الخانات</DialogTitle>
            <DialogDescription>
              سيتم تحديث جميع أنواع الطلبات التي تستخدم 5 خانات إلى 6 خانات
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-3">
            <p className="text-sm text-gray-700">
              <strong>الأنواع التي سيتم تحديثها ({typesNeedingUpdate.length}):</strong>
            </p>
            <div className="max-h-48 overflow-y-auto space-y-2 bg-gray-50 rounded-lg p-3">
              {typesNeedingUpdate.map((type) => (
                <div key={type.id} className="flex items-center justify-between text-sm">
                  <span>{type.type_name_ar}</span>
                  <span className="text-gray-500 font-mono">
                    {type.request_number_digits || 5} ← 6 خانات
                  </span>
                </div>
              ))}
            </div>

            {updateResult && (
              <Alert className="border-green-300 bg-green-50 mt-4">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800">
                  <div className="space-y-1">
                    <div><strong>تم بنجاح:</strong> {updateResult.updated} نوع</div>
                    {updateResult.failed > 0 && (
                      <div className="text-red-600">
                        <strong>فشل:</strong> {updateResult.failed} نوع
                      </div>
                    )}
                  </div>
                </AlertDescription>
              </Alert>
            )}
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setShowDialog(false)}
              disabled={updateMutation.isPending}
            >
              إلغاء
            </Button>
            <Button 
              onClick={handleUpdate}
              disabled={updateMutation.isPending || updateResult !== null}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {updateMutation.isPending ? 'جاري التحديث...' : 'تحديث الجميع'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}