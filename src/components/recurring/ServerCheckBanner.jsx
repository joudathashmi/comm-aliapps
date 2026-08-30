import React from "react";
import { Clock, RefreshCw } from "lucide-react";

export default function ServerCheckBanner() {
  const [info, setInfo] = React.useState(null);

  React.useEffect(() => {
    const update = () => {
      const now = new Date();
      const cycleMs = 5 * 60 * 1000;
      const msInCycle = now.getTime() % cycleMs;
      const msUntilNext = cycleMs - msInCycle;
      setInfo({
        lastCheck: new Date(now.getTime() - msInCycle),
        nextCheck: new Date(now.getTime() + msUntilNext),
        msUntilNext,
      });
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!info) return null;

  const fmt = (d) =>
    d.toLocaleTimeString('ar-SA', {
      timeZone: 'Asia/Riyadh',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

  const mm = String(Math.floor(info.msUntilNext / 60000)).padStart(2, '0');
  const ss = String(Math.floor((info.msUntilNext % 60000) / 1000)).padStart(2, '0');

  return (
    <div className="bg-blue-50 border-b border-blue-200 px-6 py-2 flex items-center gap-4 flex-wrap text-xs" dir="rtl">
      {/* آخر تحقق */}
      <div className="flex items-center gap-1.5">
        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
        <span className="text-gray-500">آخر تحقق للسيرفر:</span>
        <span className="font-bold text-gray-800">{fmt(info.lastCheck)}</span>
      </div>

      <div className="w-px h-4 bg-blue-200"></div>

      {/* التحقق القادم */}
      <div className="flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5 text-blue-500" />
        <span className="text-gray-500">التحقق القادم:</span>
        <span className="font-bold text-blue-700">{fmt(info.nextCheck)}</span>
      </div>

      <div className="w-px h-4 bg-blue-200"></div>

      {/* العداد التنازلي */}
      <div className="flex items-center gap-1.5">
        <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
        <span className="text-gray-500">التحقق القادم خلال:</span>
        <span className="font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-0.5 tabular-nums">
          {mm}:{ss}
        </span>
      </div>

      {/* تنبيه توضيحي */}
      <div className="w-px h-4 bg-blue-200"></div>
      <div className="flex items-center gap-1 text-gray-400 italic">
        <span>⚡ السيرفر يتحقق كل 5 دقائق — إذا حان موعد التوليد سيتم تنفيذه تلقائياً</span>
      </div>
    </div>
  );
}