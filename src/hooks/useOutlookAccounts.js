import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";

export function useOutlookAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await base44.functions.invoke("outlookAccountsList", {});
        if (mounted) setAccounts(res?.data?.accounts || []);
      } catch {
        if (mounted) setAccounts([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [refreshKey]);

  const defaultAccount = accounts.find((a) => a.is_default_send) || accounts[0] || null;

  return { accounts, loading, refresh, defaultAccount };
}