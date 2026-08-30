import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Mail, Key, Copy, Check, ExternalLink, Info, ShieldCheck } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";

const REDIRECT_URIS = [
  "https://preview-690fe28d8800dbfd38a39b22.base44.app/api/external-auth/callback",
  "https://preview-sandbox-690fe28d8800dbfd38a39b22.base44.app/api/external-auth/callback",
  "https://preview-sandbox--690fe28d8800dbfd38a39b22.base44.app/api/external-auth/callback",
  "https://auth.base44.com/callback",
];

export default function OutlookOAuthSettings() {
  const { toast } = useToast();
  const [copiedUri, setCopiedUri] = useState(null);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [savedId, setSavedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const settings = await base44.entities.WorkspaceSettings.list();
        const ws = settings[0] || {};
        setClientId(ws.outlook_client_id || "");
        setSavedId(ws.outlook_client_id || "");
      } catch (e) {
        console.error(e);
      }
      setLoading(false);
    })();
  }, []);

  const handleCopy = (uri) => {
    navigator.clipboard.writeText(uri);
    setCopiedUri(uri);
    setTimeout(() => setCopiedUri(null), 2000);
  };

  const handleSave = async () => {
    if (!clientId.trim() || !clientSecret.trim()) {
      toast({ title: "بيانات ناقصة", description: "أدخل Client ID و Client Secret", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const settings = await base44.entities.WorkspaceSettings.list();
      const ws = settings[0];
      const updateData = {
        outlook_client_id: clientId.trim(),
        outlook_client_secret: clientSecret.trim(),
      };
      if (ws?.id) {
        await base44.entities.WorkspaceSettings.update(ws.id, updateData);
      } else {
        await base44.entities.WorkspaceSettings.create(updateData);
      }
      setSavedId(clientId.trim());
      setClientSecret("");
      toast({ title: "✓ تم حفظ بيانات الموصل", description: "سيتم تطبيقها عند إعادة تسجيل الموصل" });
    } catch (e) {
      toast({ title: "خطأ", description: "فشل حفظ البيانات", variant: "destructive" });
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      {/* مقدمة */}
      <Card className="border-2 border-blue-200">
        <CardHeader className="bg-blue-50 border-b">
          <CardTitle className="flex items-center gap-2 text-blue-800">
            <Mail className="w-5 h-5" />
            إعدادات ربط Outlook (OAuth)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
            <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium mb-1">إعداد Microsoft Azure</p>
              <p className="text-xs leading-relaxed">
                هذه الإعدادات خاصة بالأدمن. يتم تسجيل بيانات تطبيق Azure (Client ID و Client Secret) هنا،
                ثم يربط كل مستخدم حسابه الخاص من الملف الشخصي.
              </p>
            </div>
          </div>

          {/* خطوة 1: Redirect URIs */}
          <div>
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center">1</span>
              أضف Redirect URIs في Azure Portal
            </h3>
            <p className="text-xs text-gray-500 mb-3">
              في Azure Portal ← App registrations ← تطبيقك ← Authentication ← Add Redirect URI
            </p>
            <div className="space-y-2">
              {REDIRECT_URIS.map((uri) => (
                <div key={uri} className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg p-2.5">
                  <code className="flex-1 text-xs text-gray-700 break-all">{uri}</code>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 h-8 w-8"
                    onClick={() => handleCopy(uri)}
                  >
                    {copiedUri === uri ? (
                      <Check className="w-4 h-4 text-green-600" />
                    ) : (
                      <Copy className="w-4 h-4 text-gray-500" />
                    )}
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* خطوة 2: بيانات الموصل */}
          <div>
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center">2</span>
              أدخل بيانات التطبيق
            </h3>
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-1.5 flex items-center gap-1">
                  <Key className="w-4 h-4" />
                  Client ID
                </Label>
                <Input
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="6df8d165-76ec-464b-b7f6-e80c9aceaaf9"
                  className="font-mono text-sm"
                  dir="ltr"
                />
                {savedId && clientId === savedId && (
                  <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    محفوظ
                  </p>
                )}
              </div>
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-1.5 flex items-center gap-1">
                  <Key className="w-4 h-4" />
                  Client Secret
                </Label>
                <Input
                  type="password"
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder="••••••••••••••••"
                  className="font-mono text-sm"
                  dir="ltr"
                />
                <p className="text-xs text-gray-500 mt-1">
                  من Azure Portal ← Certificates & secrets ← New client secret
                </p>
              </div>
            </div>
          </div>

          {/* زر الحفظ */}
          <div className="flex items-center gap-3 pt-2">
            <Button onClick={handleSave} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
              {saving ? "جاري الحفظ..." : "حفظ بيانات الموصل"}
            </Button>
            <p className="text-xs text-gray-500">
              بعد الحفظ، سيتم تطبيق البيانات على الموصل وإعادة تسجيله تلقائياً
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}