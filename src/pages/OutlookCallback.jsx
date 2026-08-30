import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

export default function OutlookCallback() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState("loading"); // loading | success | error
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    const code = params.get("code");
    const state = params.get("state");
    const err = params.get("error");
    const redirectUri = window.location.origin + window.location.pathname;

    if (err) {
      setStatus("error");
      setMessage(params.get("error_description") || err);
      return;
    }
    if (!code || !state) {
      setStatus("error");
      setMessage("بيانات غير مكتملة");
      return;
    }

    (async () => {
      try {
        const res = await base44.functions.invoke("outlookOAuthCallback", {
          code,
          state,
          redirect_uri: redirectUri,
        });
        const data = res?.data || {};
        if (data.success) {
          setStatus("success");
          setEmail(data.account_email || "");
          setMessage("تم ربط الحساب بنجاح");
          try {
            window.opener?.postMessage({ type: "outlook_oauth_result", success: true, email: data.account_email }, "*");
          } catch {}
          setTimeout(() => { try { window.close(); } catch {} }, 2000);
        } else {
          setStatus("error");
          setMessage(data.error || data.details || "فشل الربط");
          try {
            window.opener?.postMessage({ type: "outlook_oauth_result", success: false, error: data.error }, "*");
          } catch {}
        }
      } catch (e) {
        const d = e?.response?.data || {};
        setStatus("error");
        setMessage(d.error || e?.message || "فشل الربط");
        try {
          window.opener?.postMessage({ type: "outlook_oauth_result", success: false, error: d.error }, "*");
        } catch {}
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50" dir="rtl">
      <div className="text-center bg-white rounded-2xl shadow-xl p-8 max-w-sm w-full mx-4">
        {status === "loading" && (
          <>
            <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
            <h2 className="text-lg font-bold text-gray-800">جاري ربط الحساب...</h2>
          </>
        )}
        {status === "success" && (
          <>
            <CheckCircle2 className="w-14 h-14 text-green-600 mx-auto mb-4" />
            <h2 className="text-lg font-bold text-gray-800 mb-1">تم الربط بنجاح</h2>
            {email && <p className="text-sm text-blue-600 mb-2">{email}</p>}
            <p className="text-xs text-gray-400">يمكنك إغلاق هذه النافذة</p>
          </>
        )}
        {status === "error" && (
          <>
            <AlertCircle className="w-14 h-14 text-red-500 mx-auto mb-4" />
            <h2 className="text-lg font-bold text-gray-800 mb-1">فشل الربط</h2>
            <p className="text-sm text-red-600 break-words">{message}</p>
            <p className="text-xs text-gray-400 mt-3">يمكنك إغلاق هذه النافذة</p>
          </>
        )}
      </div>
    </div>
  );
}