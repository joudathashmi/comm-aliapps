import React from "react";
import { format } from "date-fns";
import QuickTimeButtons from "./QuickTimeButtons";

export default function StartDateInput({
  startDate,
  mode,
  taskSettings,
  onStartDateChange,
  defaultStartTimeOption,
  setDefaultStartTimeOption,
  saveDefaultTimeOption,
}) {
  const minDate =
    mode === "create" && !taskSettings?.allow_past_start_date
      ? format(new Date(), "yyyy-MM-dd'T'HH:mm")
      : undefined;

  return (
    <div className="flex gap-2">
      <input
        type="datetime-local"
        value={startDate ? format(new Date(startDate), "yyyy-MM-dd'T'HH:mm") : ""}
        min={minDate}
        onChange={(e) => {
          if (!e.target.value) { onStartDateChange(""); return; }
          const selected = new Date(e.target.value);
          if (mode === "create" && !taskSettings?.allow_past_start_date && selected < new Date()) return;
          onStartDateChange(selected.toISOString());
        }}
        className="w-0 min-w-0 flex-1 h-8 px-1 text-xs border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent cursor-pointer"
        style={{ maxWidth: '160px' }}
      />
      <QuickTimeButtons
        onSelect={(val) => {
          const now = new Date();
          let newDate;
          switch (val) {
            case 'now': newDate = now; break;
            case '1min': newDate = new Date(now.getTime() + 60000); break;
            case '15min': newDate = new Date(now.getTime() + 900000); break;
            case '30min': newDate = new Date(now.getTime() + 1800000); break;
            case '1hour': newDate = new Date(now.getTime() + 3600000); break;
            case 'next-hour-start': {
              const nh = new Date(now); nh.setHours(nh.getHours() + 1, 0, 0, 0); newDate = nh; break;
            }
            case '2hours': newDate = new Date(now.getTime() + 7200000); break;
            case 'tomorrow': newDate = new Date(now.getTime() + 86400000); break;
            case 'after-tomorrow': newDate = new Date(now.getTime() + 172800000); break;
            case 'week': newDate = new Date(now.getTime() + 604800000); break;
            case 'month': { const m = new Date(now); m.setMonth(m.getMonth() + 1); newDate = m; break; }
            default: newDate = now;
          }
          onStartDateChange(newDate.toISOString());
        }}
        defaultOption={defaultStartTimeOption}
        onSetDefault={(val) => {
          setDefaultStartTimeOption(val);
          saveDefaultTimeOption('start', val);
        }}
        placeholder="سريع"
      />
    </div>
  );
}