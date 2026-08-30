import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

/**
 * يجلب اجتماعات Outlook لموظف معيّن (المختار في القائمة المنسدلة فقط).
 * يُستخدم في عرض ضغط العمل لدمج الاجتماعات ضمن المهام.
 */
export function useUserMeetings(userId, enabled = true) {
  return useQuery({
    queryKey: ["user-meetings", userId],
    queryFn: async () => {
      if (!userId) return [];
      try {
        const events = await base44.entities.OutlookEvent.filter({ user_id: userId });
        return events || [];
      } catch {
        return [];
      }
    },
    enabled: !!userId && enabled,
    staleTime: 60000,
  });
}

/**
 * يحوّل اجتماع Outlook إلى شكل موحّد يشبه المهمة لدمجه في جداول ضغط العمل.
 */
/**
 * يجلب اجتماعات Outlook لعدة موظفين (للمعاينة عند الإسناد).
 */
export function useUsersMeetings(userIds = [], enabled = true) {
  const key = (userIds || []).slice().sort().join(",");
  return useQuery({
    queryKey: ["users-meetings", key],
    queryFn: async () => {
      if (!userIds || userIds.length === 0) return [];
      try {
        const all = [];
        for (const uid of userIds) {
          const evs = await base44.entities.OutlookEvent.filter({ user_id: uid });
          if (Array.isArray(evs)) all.push(...evs);
        }
        return all;
      } catch {
        return [];
      }
    },
    enabled: enabled && userIds.length > 0,
    staleTime: 60000,
  });
}

export function normalizeMeeting(ev) {
  return {
    isMeeting: true,
    id: ev.id,
    title: ev.subject || "اجتماع",
    start_date: ev.start,
    due_date: ev.end,
    location: ev.location,
    organizer_name: ev.organizer_name,
    is_all_day: !!ev.is_all_day,
    web_link: ev.web_link,
  };
}