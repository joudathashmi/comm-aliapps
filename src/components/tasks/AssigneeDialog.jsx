import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Check } from "lucide-react";

export default function AssigneeDialog({ open, onClose, currentAssignees, allUsers, onSave }) {
  const [selectedIds, setSelectedIds] = useState(currentAssignees);

  React.useEffect(() => {
    setSelectedIds(currentAssignees);
  }, [currentAssignees, open]);

  const toggleUser = (userId) => {
    setSelectedIds(prev => {
      if (prev.includes(userId)) {
        return prev.filter(id => id !== userId);
      } else {
        return [...prev, userId];
      }
    });
  };

  const setPersonalTask = () => {
    setSelectedIds([]);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl" dir="rtl">
        <DialogHeader>
          <DialogTitle>اختيار المسند إليهم</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <Button
            variant={selectedIds.length === 0 ? "default" : "outline"}
            className="w-full justify-start"
            onClick={setPersonalTask}
          >
            <Check className="w-4 h-4 ml-2" />
            مهمة شخصية (بدون تعيين مسند إليه)
          </Button>

          <div className="border rounded-lg overflow-hidden">
            <div className="bg-gray-50 px-4 py-2 border-b">
              <p className="text-sm font-semibold text-gray-700">
                اختر المستخدمين المسند إليهم
                {selectedIds.length > 0 && (
                  <span className="mr-2 text-teal-600">
                    ({selectedIds.length} محدد)
                  </span>
                )}
              </p>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {allUsers.map(user => {
                const isSelected = selectedIds.includes(user.id);
                
                return (
                  <div 
                    key={user.id}
                    onClick={() => toggleUser(user.id)}
                    className={`flex items-center gap-3 px-4 py-3 border-b last:border-b-0 transition-colors cursor-pointer ${isSelected ? 'bg-teal-50' : 'hover:bg-gray-50'}`}
                  >
                    <div className={`w-5 h-5 border-2 rounded flex items-center justify-center transition-all ${isSelected ? 'bg-teal-600 border-teal-600' : 'border-gray-300 bg-white'}`}>
                      {isSelected && <Check className="w-4 h-4 text-white" />}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{user.display_name || user.full_name || user.email}</p>
                      <p className="text-sm text-gray-500">{user.email}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button 
            onClick={() => {
              console.log('Saving selectedIds:', selectedIds);
              onSave([...selectedIds]);
            }} 
            className="bg-teal-600 hover:bg-teal-700"
          >
            حفظ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}