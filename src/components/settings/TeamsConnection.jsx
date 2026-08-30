import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { MessageSquare, RefreshCw, Link2, Link2Off, CheckCircle2, AlertCircle } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

const CONNECTOR_ID = "6a54b8ef265a40fa67708ba7";

export default function TeamsConnection() {
  const { toast } = useToast();
  const [user, setUser] = useState(null);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState(null);
  const [teamsAccountEmail, setTeamsAccountEmail] = useState("");

  // التحقق من حالة الربط عبر وجود سجل TeamsAccount شخصي للمستخدم (متسق مع Outlook/OutlookAccount)
  const checkConnection = async () => {
    try {
      const accs = await base44.entities.TeamsAccount.filter({ is_active: true });
      if (accs && accs.length > 0) {
        setTeamsAccountEmail(accs[0].account_email || "");
        setConnected(true);
        return true;
      }
      setConnected(false);
      return false;
    } catch {
      setConnected(false);
      return false;
    }
  };

  useEffect(() => {
    (async () => {
      const authed = await base44.auth.isAuthenticated();
      if (authed) {
        const me = await base44.auth.me();
        setUser(me);
        await checkConnection();
      }
      setLoading(false);
    })();
  }, []);

  const handleConnect = async () => {
    try {
      const url = await base44.connectors.connectAppUser(CONNECTOR_ID);
      const popup = window.open(url, "_blank");
      const timer = setInterval(() => {
        if (!popup || popup.closed) {
          clearInterval(timer);
          setTimeout(async () => {
            try {
              // جلب بريد حساب Teams الفعلي بعد الربط (تجاوز فحص السجل لأن السجل لم يُنشأ بعد)
              const syncRes = await base44.functions.invoke("syncTeamsChats", { max_chats: 1, skip_account_check: true });
              const email = syncRes?.data?.account_email || user?.email || "";
              await base44.entities.TeamsAccount.create({
                user_id: user.id,
                user_email: user.email,
                account_email: email,
                status: "active",
                is_active: true,
              });
              await checkConnection();
              toast({ title: "✓ تم ربط حساب Teams بنجاح" });
            } catch (e) {
              toast({ title: "لم يتم الربط", description: "أغلقت نافذة المصادقة قبل إتمام الربط أو فشلت العملية", variant: "destructive" });
            }
          }, 1500);
        }
      }, 500);
    } catch (error) {
      toast({ title: "خطأ", description: "فشل بدء عملية الربط", variant: "destructive" });
    }
  };

  const handleDisconnect = async () => {
    if (!confirm("هل تريد فصل حساب Teams؟ لن يتم حذف الرسائل المزمّنة سابقاً.")) return;
    try {
      await base44.connectors.disconnectAppUser(CONNECTOR_ID);
      // تعطيل سجل TeamsAccount الشخصي
      const accs = await base44.entities.TeamsAccount.filter({ is_active: true });
      if (accs && accs.length > 0) {
        await Promise.all(accs.map((a) => base44.entities.TeamsAccount.update(a.id, { is_active: false, status: "pending" })));
      }
      setConnected(false);
      setTeamsAccountEmail("");
      setLastSyncResult(null);
      toast({ title: "✓ تم فصل الحساب" });
    } catch (error) {
      toast({ title: "خطأ", description: "فشل فصل الحساب", variant: "destructive" });
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setLastSyncResult(null);
    try {
      const res = await base44.functions.invoke("syncTeamsMessages", { max_chats: 30, max_messages: 10 });
      setLastSyncResult(res.data);
      if (res.data?.account_email) setTeamsAccountEmail(res.data.account_email);
      toast({ title: "✓ " + (res.data?.message || "تمت المزامنة") });
      window.dispatchEvent(new CustomEvent("refreshInbox"));
    } catch (error) {
      const data = error?.response?.data || error;
      if (data?.not_connected) {
        setConnected(false);
        toast({ title: "الحساب غير مربوط", description: "يرجى ربط حساب Teams أولاً", variant: "destructive" });
      } else {
        toast({ title: "خطأ", description: data?.error || "فشلت المزامنة", variant: "destructive" });
      }
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4" dir="rtl">
      <Card className="border-2">
        <CardHeader className="bg-violet-50 border-b">
          <CardTitle className="flex items-center gap-2 text-violet-800">
            <MessageSquare className="w-5 h-5" />
            ربط حساب Microsoft Teams
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {/* حالة الربط */}
          <div className={`flex items-center gap-3 p-4 rounded-lg border-2 ${connected ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"}`}>
            {connected ? (
              <>
                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6 text-green-600" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-green-800">الحساب مربوط</p>
                  <p className="text-xs text-green-600">
                    {(teamsAccountEmail || user?.email) ? `مرتبط بحساب: ${teamsAccountEmail || user.email}` : "جاهز للمزامنة"}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-6 h-6 text-gray-500" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-700">الحساب غير مربوط</p>
                  <p className="text-xs text-gray-500">اربط حساب Teams لسحب محادثاتك إلى صندوق الوارد</p>
                </div>
              </>
            )}
          </div>

          {/* أزرار الإجراءات */}
          <div className="flex flex-wrap gap-2">
            {!connected ? (
              <Button onClick={handleConnect} className="bg-violet-600 hover:bg-violet-700 text-white">
                <Link2 className="w-4 h-4 ml-2" />
                ربط حساب Teams
              </Button>
            ) : (
              <>
                <Button
                  onClick={handleSync}
                  disabled={syncing}
                  className="bg-violet-600 hover:bg-violet-700 text-white"
                >
                  <RefreshCw className={`w-4 h-4 ml-2 ${syncing ? "animate-spin" : ""}`} />
                  {syncing ? "جاري المزامنة..." : "مزامنة المحادثات الآن"}
                </Button>
                <Button onClick={handleDisconnect} variant="outline" className="border-red-300 text-red-600 hover:bg-red-50">
                  <Link2Off className="w-4 h-4 ml-2" />
                  فصل الحساب
                </Button>
              </>
            )}
          </div>

          {/* نتيجة آخر مزامنة */}
          {lastSyncResult && (
            <div className="p-3 bg-violet-50 rounded-lg border border-violet-200 text-sm text-violet-800">
              <p className="font-medium">{lastSyncResult.message}</p>
              {lastSyncResult.total_fetched > 0 && (
                <p className="text-xs text-violet-600 mt-1">
                  تم فحص {lastSyncResult.total_fetched} رسالة، تمت إضافة {lastSyncResult.synced} جديدة
                </p>
              )}
            </div>
          )}

          {/* ملاحظة */}
          <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg border border-gray-200">
            <p className="font-medium mb-1">معلومات:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>سيتم سحب آخر 10 رسائل من كل محادثة (حتى 30 محادثة) في كل مزامنة</li>
              <li>المحادثات تظهر في عمود "الوارد" ضمن نظام المهام</li>
              <li>كل مستخدم يربط حسابه الخاص، والرسائل مرئية له وحده</li>
              <li>يمكنك تحويل أي رسالة إلى مهمة مباشرة من صندوق الوارد</li>
              <li>الرد النصي على المحادثات متاح من داخل النظام</li>
              <li>المرفقات (صور ومستندات) يتم تنزيلها تلقائياً عند المزامنة</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}