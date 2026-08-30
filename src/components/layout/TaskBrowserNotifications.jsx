import { useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { playTone } from '@/components/settings/NotificationSettingsTab';

function getNotificationSettings() {
  try {
    const fromStorage = localStorage.getItem('notification_settings');
    if (fromStorage) return JSON.parse(fromStorage);
  } catch {}
  return { sound_enabled: true, volume: 0.3, tone: 'five_beeps' };
}

export default function TaskBrowserNotifications({ user }) {
  // مزامنة إعدادات المستخدم مع localStorage عند التحميل
  useEffect(() => {
    if (!user?.notification_settings) return;
    const existing = localStorage.getItem('notification_settings');
    if (!existing) {
      localStorage.setItem('notification_settings', JSON.stringify(user.notification_settings));
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;

    // طلب إذن الإشعارات
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    // الاشتراك في التغييرات على entity Task
    const unsubscribe = base44.entities.Task.subscribe((event) => {
      const task = event.data;
      if (!task) return;

      let shouldNotify = false;

      if (event.type === 'create') {
        // مهمة جديدة مباشرة (غير مسودة)
        if (task.is_draft) return;
        shouldNotify = true;
      } else if (event.type === 'update') {
        // مسودة تحوّلت لحالة ابتدائية: is_draft أصبح false
        // نتحقق فقط إذا كان الحدث يحتوي على is_draft=false صراحةً
        if (task.is_draft === false) {
          shouldNotify = true;
        } else {
          return;
        }
      } else {
        return;
      }

      if (!shouldNotify) return;

      // تحقق إذا كان المستخدم الحالي ضمن المسندين إليهم
      const assigneeIds = task.assignee_ids || [];
      if (!assigneeIds.includes(user.id)) return;

      // لا تُظهر إشعاراً إذا كان المستخدم هو نفسه من أنشأ المهمة
      if (task.assigner_id === user.id) return;

      // إظهار إشعار المتصفح
      if ('Notification' in window && Notification.permission === 'granted') {
        const notification = new Notification('📋 مهمة جديدة أُسندت إليك', {
          body: task.title || 'بدون عنوان',
          icon: '/favicon.ico',
          dir: 'rtl',
          lang: 'ar',
          tag: `task-${task.id}`,
        });
        setTimeout(() => notification.close(), 8000);
        notification.onclick = () => { window.focus(); notification.close(); };
      }

      // تشغيل الصوت - يقرأ الإعدادات الحالية من localStorage في كل مرة
      const s = getNotificationSettings();
      if (s.sound_enabled) {
        playTone(s.tone, s.volume);
      }
    });

    return () => { try { unsubscribe(); } catch {} };
  }, [user]);

  return null;
}