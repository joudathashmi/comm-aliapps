import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Loader2, CheckCircle2, Link2 } from "lucide-react";

export default function LinkToTaskDialog({ open, onOpenChange, inboxItem, currentUser, onLinked }) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [linking, setLinking] = useState(false);

  // بحث مؤجّل عن المهام
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    const q = search.trim().toLowerCase();
    const timer = setTimeout(async () => {
      try {
        const tasks = await base44.entities.Task.list("-updated_date", 50);
        if (cancelled) return;
        const filtered = (tasks || []).filter((t) => {
          if (!q) return true;
          const title = (t.title || "").toLowerCase();
          const num = (t.task_number || "").toLowerCase();
          return title.includes(q) || num.includes(q);
        });
        setResults(filtered);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [search, open]);

  useEffect(() => {
    if (!open) {
      setSearch("");
      setSelected(null);
      setResults([]);
    }
  }, [open]);

  const handleLink = useCallback(async () => {
    if (!selected || !inboxItem || !inboxItem.id) return;
    setLinking(true);
    try {
      // تحديث عنصر الوارد بربط المهمة
      await base44.entities.Inbox.update(inboxItem.id, {
        status: "converted",
        linked_task_id: selected.id,
        linked_task_number: selected.task_number,
      });
      // ربط المهمة بعنصر الوارد
      await base44.entities.Task.update(selected.id, {
        inbox_item_id: inboxItem.id,
      });
      onLinked?.(selected);
      onOpenChange(false);
    } catch {
      // الأخطاء تظهر تلقائياً
    } finally {
      setLinking(false);
    }
  }, [selected, inboxItem, onLinked, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-sky-600" />
            إسناد الرسالة لمهمة موجودة
          </DialogTitle>
        </DialogHeader>

        {/* بحث */}
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث برقم المهمة أو العنوان..."
            className="pr-9"
            autoFocus
          />
        </div>

        {/* قائمة النتائج */}
        <div className="max-h-72 overflow-y-auto border rounded-lg divide-y divide-gray-100">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
            </div>
          ) : results.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">لا توجد مهام مطابقة</p>
          ) : (
            results.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelected(t)}
                className={`w-full text-right px-3 py-2.5 flex items-center gap-2 transition-colors ${
                  selected?.id === t.id
                    ? "bg-sky-50 border-r-2 border-sky-500"
                    : "hover:bg-gray-50"
                }`}
              >
                {selected?.id === t.id ? (
                  <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-gray-300 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {t.task_number && (
                      <span className="text-xs font-mono font-bold text-gray-500 shrink-0">
                        {t.task_number}
                      </span>
                    )}
                    <span className="text-sm font-medium text-gray-900 truncate">
                      {t.title || "بدون عنوان"}
                    </span>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {inboxItem && !inboxItem.id && (
          <p className="text-xs text-amber-600">
            لا يمكن إسناد محادثات Teams المباشرة (غير مخزّنة في قاعدة البيانات)
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            إلغاء
          </Button>
          <Button
            onClick={handleLink}
            disabled={!selected || linking || !inboxItem?.id}
            className="bg-sky-600 hover:bg-sky-700 text-white"
          >
            {linking ? (
              <Loader2 className="w-4 h-4 ml-1.5 animate-spin" />
            ) : (
              <Link2 className="w-4 h-4 ml-1.5" />
            )}
            إسناد للمهمة
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}