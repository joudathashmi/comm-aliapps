import React, { useState, useEffect, useRef } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Bell, Volume2, VolumeX, Play } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

const TONES = [
  {
    id: "five_beeps",
    label: "خمس نبضات متصاعدة (افتراضي)",
    emoji: "⚡",
    play: (ctx, volume) => {
      [440, 550, 660, 770, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = "square";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.12);
        gain.gain.setValueAtTime(volume * 0.4, ctx.currentTime + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.1);
        osc.start(ctx.currentTime + i * 0.12);
        osc.stop(ctx.currentTime + i * 0.12 + 0.1);
      });
    },
  },
  {
    id: "double_beep",
    label: "نبضتان",
    emoji: "🔔",
    play: (ctx, volume) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(660, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.4);
    },
  },
  {
    id: "urgent_alarm",
    label: "إنذار عاجل 🔴",
    emoji: "🚨",
    play: (ctx, volume) => {
      // نغمة إنذار قوية ومتكررة بسرعة
      [0, 0.18, 0.36, 0.54, 0.72].forEach((delay, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(i % 2 === 0 ? 1200 : 800, ctx.currentTime + delay);
        gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.15);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.15);
      });
    },
  },
  {
    id: "phone_ring",
    label: "رنين هاتف",
    emoji: "📱",
    play: (ctx, volume) => {
      // محاكاة رنين هاتف - قوي وواضح
      const ring = (startTime) => {
        [0, 0.1].forEach(offset => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain); gain.connect(ctx.destination);
          osc.type = "sine";
          osc.frequency.setValueAtTime(1000, startTime + offset);
          gain.gain.setValueAtTime(volume, startTime + offset);
          gain.gain.exponentialRampToValueAtTime(0.001, startTime + offset + 0.08);
          osc.start(startTime + offset);
          osc.stop(startTime + offset + 0.08);
        });
      };
      ring(ctx.currentTime);
      ring(ctx.currentTime + 0.4);
      ring(ctx.currentTime + 0.8);
    },
  },
  {
    id: "whatsapp_style",
    label: "واتساب (نغمة صاعدة)",
    emoji: "💬",
    play: (ctx, volume) => {
      const freqs = [784, 1047, 1319];
      freqs.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.1);
        gain.gain.setValueAtTime(volume * 0.8, ctx.currentTime + i * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.25);
        osc.start(ctx.currentTime + i * 0.1);
        osc.stop(ctx.currentTime + i * 0.1 + 0.25);
      });
    },
  },
  {
    id: "siren",
    label: "صفارة تنبيه",
    emoji: "🚒",
    play: (ctx, volume) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(500, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(1200, ctx.currentTime + 0.4);
      osc.frequency.linearRampToValueAtTime(500, ctx.currentTime + 0.8);
      osc.frequency.linearRampToValueAtTime(1200, ctx.currentTime + 1.2);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.setValueAtTime(volume, ctx.currentTime + 1.1);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.3);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 1.3);
    },
  },
  {
    id: "ding_dong",
    label: "دينغ دونغ",
    emoji: "🔕",
    play: (ctx, volume) => {
      [[587, 0], [523, 0.35]].forEach(([freq, delay]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
        gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.8);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.8);
      });
    },
  },
  {
    id: "soft_chime",
    label: "جرس ناعم",
    emoji: "🎵",
    play: (ctx, volume) => {
      [0, 0.15, 0.3].forEach((delay, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime([523, 659, 784][i], ctx.currentTime + delay);
        gain.gain.setValueAtTime(volume * 0.6, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.5);
        osc.start(ctx.currentTime + delay); osc.stop(ctx.currentTime + delay + 0.5);
      });
    },
  },
  {
    id: "rising",
    label: "تصاعدي",
    emoji: "📈",
    play: (ctx, volume) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(400, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(900, ctx.currentTime + 0.5);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.6);
    },
  },
];

function playTone(toneId, volume) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const tone = TONES.find(t => t.id === toneId) || TONES[0];
    tone.play(ctx, volume);
  } catch {}
}

export { playTone, TONES };

export default function NotificationSettingsTab({ currentUser }) {
  const { toast } = useToast();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [volume, setVolume] = useState(0.3);
  const [selectedTone, setSelectedTone] = useState("five_beeps"); // الافتراضي
  const [saving, setSaving] = useState(false);

  // تحميل الإعدادات المحفوظة (localStorage أولاً ثم من بيانات المستخدم)
  useEffect(() => {
    const fromStorage = localStorage.getItem('notification_settings');
    if (fromStorage) {
      try {
        const saved = JSON.parse(fromStorage);
        if (saved.sound_enabled !== undefined) setSoundEnabled(saved.sound_enabled);
        if (saved.volume !== undefined) setVolume(saved.volume);
        if (saved.tone) setSelectedTone(saved.tone);
        return;
      } catch {}
    }
    if (!currentUser) return;
    const saved = currentUser.notification_settings;
    if (saved) {
      if (saved.sound_enabled !== undefined) setSoundEnabled(saved.sound_enabled);
      if (saved.volume !== undefined) setVolume(saved.volume);
      if (saved.tone) setSelectedTone(saved.tone);
      // مزامنة مع localStorage
      localStorage.setItem('notification_settings', JSON.stringify(saved));
    }
  }, [currentUser]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const settings = { sound_enabled: soundEnabled, volume, tone: selectedTone };
      await base44.auth.updateMe({ notification_settings: settings });
      // حفظ في localStorage لاستخدامه الفوري بدون إعادة تحميل
      localStorage.setItem('notification_settings', JSON.stringify(settings));
      toast({ title: "✓ تم حفظ الإعدادات" });
    } catch {
      toast({ title: "حدث خطأ أثناء الحفظ", variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6" dir="rtl">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5" />
            إعدادات الإشعارات
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">

          {/* تفعيل/تعطيل الصوت */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-200">
            <div className="flex items-center gap-3">
              {soundEnabled
                ? <Volume2 className="w-5 h-5 text-teal-600" />
                : <VolumeX className="w-5 h-5 text-gray-400" />
              }
              <div>
                <p className="font-medium text-gray-800">صوت الإشعارات</p>
                <p className="text-xs text-gray-500">تشغيل صوت عند وصول مهمة جديدة</p>
              </div>
            </div>
            <button
              onClick={() => setSoundEnabled(v => !v)}
              className={`relative w-12 h-6 rounded-full transition-colors duration-200 ${soundEnabled ? 'bg-teal-500' : 'bg-gray-300'}`}
            >
              <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all duration-200 ${soundEnabled ? 'right-0.5' : 'left-0.5'}`} />
            </button>
          </div>

          {/* مستوى الصوت */}
          <div className={`space-y-3 ${!soundEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
            <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <Volume2 className="w-4 h-4" />
              مستوى الصوت: <span className="text-teal-600 font-bold">{Math.round(volume * 100)}%</span>
            </label>
            <input
              type="range"
              min="0.05"
              max="1"
              step="0.05"
              value={volume}
              onChange={e => setVolume(parseFloat(e.target.value))}
              style={{ direction: 'rtl' }}
              className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-teal-500"
            />
            <div className="flex justify-between text-xs text-gray-400">
              <span>100%</span>
              <span>50%</span>
              <span>0%</span>
            </div>
          </div>

          {/* اختيار النغمة */}
          <div className={`space-y-3 ${!soundEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
            <label className="text-sm font-medium text-gray-700">اختيار النغمة</label>
            <div className="grid grid-cols-1 gap-2">
              {TONES.map(tone => (
                <div
                  key={tone.id}
                  onClick={() => setSelectedTone(tone.id)}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedTone === tone.id
                      ? 'border-teal-500 bg-teal-50'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      selectedTone === tone.id ? 'border-teal-500' : 'border-gray-300'
                    }`}>
                      {selectedTone === tone.id && <div className="w-2 h-2 rounded-full bg-teal-500" />}
                    </div>
                    <span className="text-lg">{tone.emoji}</span>
                    <span className={`text-sm font-medium ${selectedTone === tone.id ? 'text-teal-700' : 'text-gray-700'}`}>
                      {tone.label}
                    </span>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); playTone(tone.id, volume); }}
                    className="flex items-center gap-1 text-xs text-white bg-teal-500 hover:bg-teal-600 px-3 py-1.5 rounded-lg transition-colors shrink-0"
                  >
                    <Play className="w-3 h-3" />
                    تجربة
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* زر الحفظ */}
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-medium transition-colors disabled:opacity-60"
          >
            {saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
          </button>

        </CardContent>
      </Card>
    </div>
  );
}