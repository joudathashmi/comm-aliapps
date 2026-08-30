import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';

export default function ConfirmDeleteDialog({ open, onClose, onConfirm, message }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent dir="rtl" className="max-w-sm">
        <DialogHeader><DialogTitle className="text-right text-red-600">تأكيد الحذف</DialogTitle></DialogHeader>
        <p className="text-sm text-gray-600 text-right py-2">{message || 'هل أنت متأكد من الحذف؟ لا يمكن التراجع عن هذا الإجراء.'}</p>
        <DialogFooter className="flex gap-2 flex-row-reverse">
          <Button variant="destructive" onClick={() => { onConfirm(); onClose(); }}>
            <Trash2 className="w-4 h-4 ml-1" /> نعم، احذف
          </Button>
          <Button variant="outline" onClick={onClose}>إلغاء</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}