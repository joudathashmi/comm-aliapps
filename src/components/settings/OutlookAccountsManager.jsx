import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useOutlookAccounts } from "@/hooks/useOutlookAccounts";
import { Mail, Plus, Copy, Check, Star, Trash2, RefreshCw, Info, GripVertical, ChevronDown } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

export default function OutlookAccountsManager() {
  const { toast } = useToast();
  const { accounts: hookAccounts, loading, refresh } = useOutlookAccounts();
  const [localAccounts, setLocalAccounts] = useState([]);
  const [connecting, setConnecting] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [syncingId, setSyncingId] = useState(null);
  const [showAzureSetup, setShowAzureSetup] = useState(false);
  const popupRef = useRef(null);

  useEffect(() => {
    setLocalAccounts(hookAccounts);
  }, [hookAccounts]);

  const redirectUri = (typeof window !== "undefined" ? window.location.origin : "") + "/OutlookCallback";

  useEffect(() => {
    const handler = (e) => {
      const d = e.data || {};
      if (d.type !== "outlook_oauth_result") return;
      setConnecting(false);
      if (d.success) {
        toast({ title: "✓ تم ربط الحساب بنجاح", description: d.email || "" });
      } else {
        toast({ title: "فشل الربط", description: d.error || "", variant: "destructive" });
      }
      setTimeout(refresh, 600);
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [refresh, toast]);

  const handleAddAccount = async () => {
    setConnecting(true);
    try {
      const res = await base44.functions.invoke("outlookOAuthStart", { redirect_uri: redirectUri });
      const data = res?.data || {};
      if (data.error) {
        toast({ title: "خطأ", description: data.error, variant: "destructive" });
        setConnecting(false);
        return;
      }
      const popup = window.open(data.auth_url, "_blank", "width=560,height=720");
      popupRef.current = popup;
      const timer = setInterval(() => {
        if (!popup || popup.closed) {
          clearInterval(timer);
          setConnecting(false);
          setTimeout(refresh, 800);
        }
      }, 600);
    } catch (e) {
      toast({ title: "خطأ", description: "فشل بدء عملية الربط", variant: "destructive" });
      setConnecting(false);
    }
  };

  const handleCopyUri = () => {
    navigator.clipboard?.writeText(redirectUri).then(() => {
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 2000);
    }).catch(() => {});
  };

  const handleSetDefault = async (id) => {
    try {
      await base44.functions.invoke("outlookAccountsManage", { action: "set_default", account_id: id });
      toast({ title: "✓ تم تعيين حساب الإرسال الافتراضي" });
      refresh();
    } catch (e) {
      toast({ title: "خطأ", variant: "destructive" });
    }
  };

  const handleSaveRename = async (id) => {
    try {
      await base44.functions.invoke("outlookAccountsManage", { action: "rename", account_id: id, display_name: editName });
      toast({ title: "✓ تم حفظ الاسم" });
      setEditingId(null);
      refresh();
    } catch (e) {
      toast({ title: "خطأ", variant: "destructive" });
    }
  };

  const handleDisconnect = async (id, email) => {
    if (!confirm(`هل تريد فصل الحساب ${email}؟ لن تُحذف الرسائل المزمّنة سابقاً.`)) return;
    try {
      await base44.functions.invoke("outlookAccountsManage", { action: "disconnect", account_id: id });
      toast({ title: "✓ تم فصل الحساب" });
      refresh();
    } catch (e) {
      toast({ title: "خطأ", variant: "destructive" });
    }
  };

  const handleSync = async (id) => {
    setSyncingId(id);
    try {
      const res = await base44.functions.invoke("syncOutlookEmails", { account_id: id, max: 30 });
      toast({ title: "✓ " + (res?.data?.message || "تمت المزامنة") });
      window.dispatchEvent(new CustomEvent("refreshInbox"));
    } catch (e) {
      const d = e?.response?.data || {};
      toast({ title: d.not_connected ? "الحساب يحتاج إعادة ربط" : "فشلت المزامنة", description: d.error || "", variant: "destructive" });
    } finally {
      setSyncingId(null);
    }
  };

  const handleDragEnd = async (result) => {
    if (!result.destination) return;
    const fromIdx = result.source.index;
    const toIdx = result.destination.index;
    if (fromIdx === toIdx) return;
    const reordered = Array.from(localAccounts);
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setLocalAccounts(reordered);
    const orderedIds = reordered.map((a) => a.id);
    try {
      await base44.functions.invoke("outlookAccountsManage", { action: "reorder", ordered_ids: orderedIds });
      toast({ title: "✓ تم تحديث ترتيب الحسابات" });
      refresh();
    } catch (e) {
      toast({ title: "خطأ في تحديث الترتيب", variant: "destructive" });
      setLocalAccounts(hookAccounts);
    }
  };

  const fmtDate = (iso) => {
    if (!iso) return <span className="text-gray-300 text-xs" dir="ltr">—</span>;
    try {
      const d = new Date(iso);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      let h = d.getHours();
      const min = String(d.getMinutes()).padStart(2, "0");
      const sec = String(d.getSeconds()).padStart(2, "0");
      const ampm = h < 12 ? "ص" : "م";
      h = h % 12 || 12;
      const hh = String(h).padStart(2, "0");
      // صفان: التاريخ فوق، الوقت (مع المؤشر) أسفل — بخط صغير ليبدو كصف واحد
      return (
        <div className="flex flex-col items-center leading-tight" dir="ltr">
          <span className="text-gray-700 text-[10px] font-medium whitespace-nowrap">{yyyy}/{mm}/{dd}</span>
          <span className="text-gray-500 text-[10px] whitespace-nowrap">{hh}:{min}:{sec} {ampm}</span>
        </div>
      );
    } catch {
      return <span className="text-gray-400 text-[10px]" dir="ltr">{iso}</span>;
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <Card className="border-2 border-blue-200">
        <CardHeader className="bg-blue-50 border-b">
          <CardTitle className="flex items-center gap-2 text-blue-800">
            <Mail className="w-5 h-5" />
            حسابات البريد (Outlook)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          {/* Redirect URI + إعداد Azure - قابل للطي */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAzureSetup(!showAzureSetup)}
              className="w-full flex items-center gap-2 p-3 hover:bg-amber-100/60 transition-colors">
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-xs font-medium text-amber-800 flex-1 text-right">
                إعداد مطلوب مرة واحدة (أدمن Azure)
              </span>
              <ChevronDown className={`w-4 h-4 text-amber-600 shrink-0 transition-transform ${showAzureSetup ? "rotate-180" : ""}`} />
            </button>
            {showAzureSetup && (
              <div className="px-3 pb-3 space-y-2">
                <div className="text-xs text-amber-800 leading-relaxed pr-1">
                  <p>في Azure Portal ← App registrations ← تطبيقك ← Authentication ← Add Redirect URI، أضف الرابط التالي:</p>
                </div>
                <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg p-2">
                  <code className="flex-1 text-xs text-gray-700 break-all" dir="ltr">{redirectUri}</code>
                  <Button variant="ghost" size="icon" className="shrink-0 h-7 w-7" onClick={handleCopyUri}>
                    {copiedUri ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5 text-gray-500" />}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* قائمة الحسابات */}
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : localAccounts.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Mail className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p className="text-sm">لا توجد حسابات مربوطة بعد</p>
              <p className="text-xs text-gray-400 mt-1">أضف حسابك الأول للبدء بمزامنة الرسائل</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                <GripVertical className="w-3.5 h-3.5" />
                <span>اسحب صف الحساب لإعادة ترتيبه. ينعكس الترتيب على قائمة الوارد.</span>
              </div>
              <DragDropContext onDragEnd={handleDragEnd}>
                <Droppable droppableId="outlook-accounts">
                  {(provided) => (
                    <div ref={provided.innerRef} {...provided.droppableProps} className="border border-gray-200 rounded-lg overflow-hidden overflow-x-auto">
                      {/* رأس الجدول */}
                      <div className="grid grid-cols-[32px_28px_minmax(0,1fr)_148px_70px_140px] bg-gray-50 border-b-2 border-gray-200 text-[11px] font-semibold text-gray-600">
                        <div className="py-2 px-1 text-center border-l border-gray-200"></div>
                        <div className="py-2 px-1 text-center border-l border-gray-200">الحالة</div>
                        <div className="py-2 px-2 text-center border-l border-gray-200">البريد الإلكتروني</div>
                        <div className="py-2 px-2 text-center border-l border-gray-200">آخر مزامنة</div>
                        <div className="py-2 px-1 text-center border-l border-gray-200">الافتراضي</div>
                        <div className="py-2 px-2 text-center">الإجراءات</div>
                      </div>
                      {/* صفوف الحسابات */}
                      {localAccounts.map((a, index) => (
                        <Draggable key={a.id} draggableId={a.id} index={index}>
                          {(prov, snapshot) => (
                            <div
                              ref={prov.innerRef}
                              {...prov.draggableProps}
                              className={`grid grid-cols-[32px_28px_minmax(0,1fr)_148px_70px_140px] border-b border-gray-100 last:border-b-0 text-xs ${a.is_active ? "bg-white" : "bg-red-50/60"} ${snapshot.isDragging ? "shadow-lg ring-2 ring-blue-300 z-10" : ""} hover:bg-blue-50/40 transition-colors`}>
                              {/* مقبض السحب */}
                              <div {...prov.dragHandleProps} className="flex items-center justify-center cursor-grab active:cursor-grabbing text-gray-300 hover:text-gray-500 border-l border-gray-100 py-2 px-1">
                                <GripVertical className="w-4 h-4" />
                              </div>
                              {/* الحالة */}
                              <div className="flex items-center justify-center border-l border-gray-100 py-2">
                                <span className={`w-2.5 h-2.5 rounded-full ${a.is_active ? "bg-green-500" : "bg-red-400"}`} title={a.is_active ? "نشط" : "غير نشط"} />
                              </div>
                              {/* البريد الإلكتروني */}
                              <div className="flex items-center justify-center border-l border-gray-100 py-2 px-2 min-w-0">
                                {editingId === a.id ? (
                                  <Input
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === "Enter") handleSaveRename(a.id); if (e.key === "Escape") setEditingId(null); }}
                                    placeholder="الاسم المعروض"
                                    className="h-7 text-xs text-center w-full"
                                    autoFocus />
                                ) : (
                                  <span className="font-medium text-gray-900 truncate w-full text-center" dir="ltr" title={a.account_email}>{a.account_email}</span>
                                )}
                              </div>
                              {/* آخر مزامنة */}
                              <div className="flex items-center justify-center border-l border-gray-100 py-1.5 px-2">
                                {fmtDate(a.last_sync_at)}
                              </div>
                              {/* الافتراضي */}
                              <div className="flex items-center justify-center border-l border-gray-100 py-2 px-1">
                                {a.is_default_send ? (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full whitespace-nowrap"><Star className="w-2.5 h-2.5 fill-current" />افتراضي</span>
                                ) : (
                                  <span className="text-gray-300">—</span>
                                )}
                              </div>
                              {/* الإجراءات - عمود ثابت */}
                              <div className="flex items-center justify-center gap-0.5 py-1.5 px-1">
                                {editingId === a.id ? (
                                  <>
                                    <Button size="sm" className="h-7 px-2 text-xs" onClick={() => handleSaveRename(a.id)}>حفظ</Button>
                                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setEditingId(null)}>إلغاء</Button>
                                  </>
                                ) : (
                                  <>
                                    <Button variant="ghost" size="icon" className="h-7 w-7" title="مزامنة الآن" onClick={() => handleSync(a.id)} disabled={syncingId === a.id}>
                                      <RefreshCw className={`w-3.5 h-3.5 ${syncingId === a.id ? "animate-spin" : ""}`} />
                                    </Button>
                                    {!a.is_default_send && a.is_active && (
                                      <Button variant="ghost" size="icon" className="h-7 w-7" title="تعيين كافتراضي للإرسال" onClick={() => handleSetDefault(a.id)}>
                                        <Star className="w-3.5 h-3.5 text-gray-400" />
                                      </Button>
                                    )}
                                    <Button variant="ghost" size="icon" className="h-7 w-7" title="إعادة تسمية" onClick={() => { setEditingId(a.id); setEditName(a.display_name || ""); }}>
                                      <span className="text-xs">✎</span>
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-7 w-7 hover:bg-red-50" title="فصل الحساب" onClick={() => handleDisconnect(a.id, a.account_email)}>
                                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </DragDropContext>
            </>
          )}

          {/* زر إضافة حساب */}
          <Button onClick={handleAddAccount} disabled={connecting} className="bg-blue-600 hover:bg-blue-700 text-white w-full">
            {connecting ? (
              <>
                <RefreshCw className="w-4 h-4 ml-2 animate-spin" />
                جاري فتح نافذة الربط...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 ml-2" />
                إضافة حساب بريد جديد
              </>
            )}
          </Button>

          <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg border border-gray-200">
            <p className="font-medium mb-1">معلومات:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>المزامنة التلقائية لجميع الحسابات كل 10 دقائق</li>
              <li>كل رسالة تُوسم بحسابها وتظهر في عمود "الوارد"</li>
              <li>يمكنك اختيار حساب الإرسال عند الرد أو تأليف رسالة جديدة</li>
              <li>الحساب الافتراضي يُستخدم تلقائياً عند الإرسال</li>
              <li>يمكنك إعادة ترتيب الحسابات بالسحب، وينعكس الترتيب على قائمة الوارد</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}