import React, { useState, useRef, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { useOutlookAccounts } from "@/hooks/useOutlookAccounts";
import {
  Send,
  Paperclip,
  X,
  FileText,
  ChevronDown,
  ChevronUp,
  Loader2,
  Mail,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

function bytesToBase64(bytes) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      const base64 = String(result).split(",")[1] || "";
      resolve(base64);
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(new Blob([bytes]));
  });
}

export default function ComposeEmailDialog({ open, onOpenChange, currentUser, initialData, title }) {
  const { toast } = useToast();
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [sending, setSending] = useState(false);
  const [fromAccountId, setFromAccountId] = useState("");
  const fileRef = useRef(null);
  const { accounts, defaultAccount } = useOutlookAccounts();

  const reset = () => {
    setTo("");
    setCc("");
    setBcc("");
    setSubject("");
    setBody("");
    setShowCcBcc(false);
    setAttachments([]);
    setFromAccountId("");
  };

  React.useEffect(() => {
    if (open && initialData) {
      setTo(initialData.to || "");
      setCc(initialData.cc || "");
      setBcc(initialData.bcc || "");
      setSubject(initialData.subject || "");
      setBody(initialData.body || "");
      setShowCcBcc(!!(initialData.cc || initialData.bcc));
      setAttachments([]);
      // تحديد حساب الإرسال: من initialData، أو الحساب الافتراضي
      const initId = initialData.account_id || (defaultAccount?.id ?? "");
      setFromAccountId(initId);
    } else if (open && !initialData) {
      reset();
      setFromAccountId(defaultAccount?.id || "");
    }
  }, [open, initialData, defaultAccount]);

  const handleFiles = async (files) => {
    const newAtts = [];
    for (const file of Array.from(files || [])) {
      if (file.size > 4 * 1024 * 1024) {
        toast({
          title: "ملف كبير",
          description: `${file.name} يتجاوز 4MB`,
          variant: "destructive",
        });
        continue;
      }
      const contentBytes = await bytesToBase64(file);
      newAtts.push({
        name: file.name,
        contentType: file.type || "application/octet-stream",
        contentBytes,
        size: file.size,
      });
    }
    setAttachments((prev) => [...prev, ...newAtts]);
  };

  const removeAttachment = (idx) => {
    setAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleSend = async () => {
    if (!to.trim()) {
      toast({ title: "أدخل المرسل إليه (To)", variant: "destructive" });
      return;
    }
    if (!subject.trim()) {
      toast({ title: "أدخل موضوع الرسالة", variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      const htmlBody = body
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 0 || true)
        .join("<br>");
      const payload = {
        to: to.split(",").map((s) => s.trim()).filter(Boolean),
        cc: cc ? cc.split(",").map((s) => s.trim()).filter(Boolean) : [],
        bcc: bcc ? bcc.split(",").map((s) => s.trim()).filter(Boolean) : [],
        subject: subject.trim(),
        content: htmlBody,
        contentType: "HTML",
        attachments,
        account_id: fromAccountId || undefined,
      };
      const res = await base44.functions.invoke("sendOutlookEmail", payload);
      const data = res?.data || {};
      if (data.not_connected) {
        toast({
          title: "ربط Outlook أولاً",
          description: "من الإعدادات ← البريد الإلكتروني",
          variant: "destructive",
        });
        return;
      }
      if (data.permission_issue) {
        toast({
          title: "صلاحية الإرسال غير ممنوحة",
          description: "أعد ربط الحساب مع منح صلاحية Mail.Send",
          variant: "destructive",
        });
        return;
      }
      if (data.error) {
        toast({ title: "فشل الإرسال", description: data.error, variant: "destructive" });
        return;
      }
      toast({ title: "✓ تم إرسال البريد بنجاح" });
      reset();
      onOpenChange?.(false);
      window.dispatchEvent(new CustomEvent("refreshInbox"));
    } catch (error) {
      const data = error?.response?.data || error;
      toast({
        title: "فشل الإرسال",
        description: data?.error || "خطأ غير متوقع",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange?.(o);
      }}
    >
      <SheetContent side="left" className="w-full sm:max-w-2xl overflow-y-auto" style={{ maxWidth: "90vw" }} dir="rtl">
        <SheetHeader className="text-right">
          <SheetTitle className="flex items-center gap-2">
            <Send className="w-4 h-4 text-sky-600" />
            {title || "رسالة جديدة"}
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-3 pt-4">
          {/* From account selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500 w-12 shrink-0">من</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-9 text-sm flex-1 flex items-center justify-between gap-2 px-3 border rounded-md bg-white hover:bg-gray-50 transition-colors"
                  disabled={accounts.length === 0}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Mail className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="truncate" dir="ltr">
                      {accounts.find((a) => a.id === fromAccountId)?.account_email
                        || defaultAccount?.account_email
                        || currentUser?.email
                        || "اختر الحساب"}
                    </span>
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-[16rem]">
                {accounts.length === 0 && (
                  <div className="px-3 py-2 text-xs text-gray-400">لا توجد حسابات مربوطة</div>
                )}
                {accounts.map((a) => (
                  <DropdownMenuItem
                    key={a.id}
                    onClick={() => setFromAccountId(a.id)}
                    className="flex items-center gap-2 justify-between"
                  >
                    <span dir="ltr" className="text-xs truncate">{a.account_email || a.display_name}</span>
                    {a.is_default_send && <span className="text-[10px] text-amber-600">افتراضي</span>}
                    {a.id === fromAccountId && <span className="text-[10px] text-green-600">✓</span>}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* To */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500 w-12 shrink-0">إلى</span>
            <Input
              placeholder="example@domain.com (افصل بين العناوين بفاصلة)"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-9 text-sm flex-1"
            />
            <button
              type="button"
              onClick={() => setShowCcBcc(!showCcBcc)}
              className="text-[11px] text-sky-600 hover:text-sky-700 flex items-center gap-1 shrink-0 px-1"
            >
              {showCcBcc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              نسخة
            </button>
          </div>

          {/* Cc / Bcc */}
          {showCcBcc && (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-500 w-12 shrink-0">نسخة</span>
                <Input
                  placeholder="cc@example.com"
                  value={cc}
                  onChange={(e) => setCc(e.target.value)}
                  className="h-9 text-sm flex-1"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-500 w-12 shrink-0">نسخة مخفية</span>
                <Input
                  placeholder="bcc@example.com"
                  value={bcc}
                  onChange={(e) => setBcc(e.target.value)}
                  className="h-9 text-sm flex-1"
                />
              </div>
            </>
          )}

          {/* Subject */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500 w-12 shrink-0">الموضوع</span>
            <Input
              placeholder="موضوع الرسالة"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-9 text-sm flex-1"
            />
          </div>

          {/* Body */}
          <textarea
            placeholder="نص الرسالة..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full text-sm border rounded-md p-2.5 min-h-[160px] resize-y focus:outline-none focus:ring-2 focus:ring-sky-300"
          />

          {/* Attachments */}
          <div className="border rounded-md">
            <div className="flex items-center gap-2 p-2 border-b bg-gray-50">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => fileRef.current?.click()}
              >
                <Paperclip className="w-3.5 h-3.5 ml-1" />
                إضافة مرفق
              </Button>
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              {attachments.length > 0 && (
                <span className="text-[11px] text-gray-500">{attachments.length} مرفق</span>
              )}
            </div>
            {attachments.length > 0 && (
              <div className="p-2 space-y-1">
                {attachments.map((att, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 bg-white border rounded px-2 py-1.5"
                  >
                    <FileText className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="text-xs font-medium truncate flex-1">{att.name}</span>
                    <span className="text-[10px] text-gray-400 shrink-0">{formatSize(att.size)}</span>
                    <div className="w-px h-4 bg-gray-200" />
                    <button
                      type="button"
                      onClick={() => removeAttachment(idx)}
                      className="text-gray-400 hover:text-red-600 transition-colors p-0.5"
                      title="إزالة"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="text-[11px] text-gray-400">
              {accounts.find((a) => a.id === fromAccountId)?.account_email
                ? <span>الإرسال عبر: {accounts.find((a) => a.id === fromAccountId)?.account_email}</span>
                : (currentUser?.email && <span>من: {currentUser.email}</span>)}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                disabled={sending}
                onClick={() => {
                  reset();
                  onOpenChange?.(false);
                }}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-9 btn-primary text-white"
                disabled={sending}
                onClick={handleSend}
              >
                {sending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 ml-1 animate-spin" />
                    جاري الإرسال...
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5 ml-1" />
                    إرسال
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}