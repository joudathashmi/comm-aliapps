import React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertTriangle } from "lucide-react";

export default function DeleteAccountDialog({ 
  isOpen, 
  onClose, 
  onConfirm, 
  userEmail 
}) {
  const [confirmText, setConfirmText] = React.useState("");
  const isValid = confirmText === "احذف حسابي";

  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent className="max-w-md" dir="rtl">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="w-5 h-5" />
            حذف الحساب نهائياً
          </AlertDialogTitle>
          <AlertDialogDescription className="text-right space-y-3">
            <p className="font-semibold text-gray-900">
              هذا الإجراء لا يمكن التراجع عنه!
            </p>
            <p className="text-gray-700">
              سيتم حذف جميع بياناتك بشكل نهائي بما في ذلك:
            </p>
            <ul className="list-disc list-inside text-sm text-gray-600 space-y-1">
              <li>ملفك الشخصي</li>
              <li>جميع الطلبات المرتبطة بك</li>
              <li>التعليقات والمرفقات</li>
              <li>سجل الموافقات</li>
            </ul>
            <div className="mt-4 space-y-2">
              <Label className="text-sm font-medium">
                للتأكيد، اكتب: <span className="font-bold">احذف حسابي</span>
              </Label>
              <Input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="احذف حسابي"
                className="text-center font-semibold"
                dir="rtl"
              />
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row-reverse gap-2">
          <AlertDialogCancel 
            onClick={() => {
              setConfirmText("");
              onClose();
            }}
            className="select-none touch-manipulation min-h-[44px]"
          >
            إلغاء
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (isValid) {
                onConfirm();
                setConfirmText("");
              }
            }}
            disabled={!isValid}
            className="bg-red-600 hover:bg-red-700 text-white select-none touch-manipulation min-h-[44px]"
          >
            حذف الحساب نهائياً
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}