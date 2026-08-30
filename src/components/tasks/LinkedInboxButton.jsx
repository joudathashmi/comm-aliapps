import React, { useState } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import InboxSlidePanel from "./InboxSlidePanel";

/**
 * زر يفتح البريد المرتبط بالمهمة (عنصر الوارد) في لوحة منزلقة.
 * يظهر فقط عند وجود inbox_item_id على المهمة.
 */
export default function LinkedInboxButton({ inboxItemId, currentUser, size = "sm" }) {
  const [open, setOpen] = useState(false);
  if (!inboxItemId) return null;

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="border-blue-300 text-blue-700 hover:bg-blue-50 select-none touch-manipulation min-h-[44px] rounded-xl"
        style={{ fontSize: "14px" }}
        size={size}
        title="فتح البريد المرتبط"
      >
        <Mail className="w-4 h-4 ml-2" />
        البريد المرتبط
      </Button>
      <InboxSlidePanel
        inboxId={inboxItemId}
        open={open}
        onOpenChange={setOpen}
        currentUser={currentUser}
      />
    </>
  );
}