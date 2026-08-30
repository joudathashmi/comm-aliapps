import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle, XCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

export default function ApprovalActions({ onApprove, onReject, isLoading }) {
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectComment, setRejectComment] = useState("");
  const [approveComment, setApproveComment] = useState("");

  const handleReject = async () => {
    await onReject(rejectComment);
    setShowRejectDialog(false);
    setRejectComment("");
  };

  return (
    <>
      <Card className="shadow-lg border-none bg-gradient-to-br from-blue-50 to-indigo-50">
        <CardContent className="p-6">
          <h3 className="font-bold text-lg mb-4 text-gray-900">إجراءات الاعتماد</h3>
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-gray-700">
                ملاحظة الاعتماد (اختياري)
              </label>
              <p className="text-xs text-gray-500">هذه الملاحظة ستظهر في مسار الاعتماد فقط</p>
              <Textarea
                value={approveComment}
                onChange={(e) => setApproveComment(e.target.value)}
                placeholder="أضف ملاحظة للاعتماد..."
                rows={3}
                className="resize-none"
              />
            </div>
            <Button
              onClick={() => onApprove(approveComment)}
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-green-600 to-emerald-700 hover:from-green-700 hover:to-emerald-800"
            >
              <CheckCircle className="w-5 h-5 ml-2" />
              اعتماد الطلب
            </Button>
            <Button
              onClick={() => setShowRejectDialog(true)}
              disabled={isLoading}
              variant="outline"
              className="w-full border-red-300 text-red-700 hover:bg-red-50"
            >
              <XCircle className="w-5 h-5 ml-2" />
              رفض الطلب
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>رفض الطلب</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-gray-600">
              يرجى توضيح سبب رفض الطلب
            </p>
            <Textarea
              value={rejectComment}
              onChange={(e) => setRejectComment(e.target.value)}
              placeholder="اكتب السبب هنا..."
              rows={4}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setShowRejectDialog(false)}
            >
              إلغاء
            </Button>
            <Button
              onClick={handleReject}
              disabled={!rejectComment.trim() || isLoading}
              className="bg-red-600 hover:bg-red-700"
            >
              تأكيد الرفض
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}