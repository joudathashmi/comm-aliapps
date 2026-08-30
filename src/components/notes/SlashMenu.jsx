import React, { useState, useEffect, useRef } from 'react';

const COMMANDS = [
  { group: 'النص الأساسي' },
  { type: 'paragraph', label: 'نص عادي', icon: '📝', desc: 'ابدأ بنص عادي' },
  { type: 'h1', label: 'عنوان كبير', icon: 'H1', desc: 'عنوان رئيسي' },
  { type: 'h2', label: 'عنوان متوسط', icon: 'H2', desc: 'عنوان فرعي' },
  { type: 'h3', label: 'عنوان صغير', icon: 'H3', desc: 'عنوان من المستوى 3' },
  { group: 'القوائم' },
  { type: 'bullet', label: 'قائمة نقطية', icon: '•', desc: 'قائمة ببنود' },
  { type: 'numbered', label: 'قائمة مرقمة', icon: '1.', desc: 'قائمة بأرقام' },
  { type: 'checkbox', label: 'قائمة مهام', icon: '☑', desc: 'مهام قابلة للتحديد' },
  { group: 'تنسيق' },
  { type: 'quote', label: 'اقتباس', icon: '"', desc: 'نص مقتبس' },
  { type: 'code', label: 'كود برمجي', icon: '</>', desc: 'كتلة كود' },
  { type: 'divider', label: 'خط فاصل', icon: '─', desc: 'فاصل أفقي' },
  { type: 'toggle', label: 'بوكس قابل للطي', icon: '▶', desc: 'قسم ملون قابل للفتح والإغلاق' },
  { group: 'وسائط' },
  { type: 'image', label: 'صورة', icon: '🖼', desc: 'رفع صورة' },
  { type: 'video', label: 'فيديو', icon: '🎥', desc: 'رفع فيديو ومشاهدته مباشرة' },
  { type: 'excel', label: 'ملف Excel', icon: '📊', desc: 'رفع وعرض ملف Excel أو CSV' },
];

export default function SlashMenu({ visible, query, anchorRect, onSelect, onClose }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const ref = useRef(null);
  const activeRef = useRef(null);

  const filtered = COMMANDS.filter(item => {
    if (item.group) return true;
    if (!query) return true;
    return item.label.includes(query) || (item.desc || '').includes(query);
  });

  const selectable = filtered.filter(i => !i.group);

  useEffect(() => setActiveIdx(0), [query]);

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIdx]);

  useEffect(() => {
    if (!visible) return;
    const handler = e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); setActiveIdx(i => Math.min(i + 1, selectable.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); setActiveIdx(i => Math.max(i - 1, 0)); }
      else if (e.key === 'PageDown') { e.preventDefault(); e.stopPropagation(); setActiveIdx(i => Math.min(i + 5, selectable.length - 1)); }
      else if (e.key === 'PageUp') { e.preventDefault(); e.stopPropagation(); setActiveIdx(i => Math.max(i - 5, 0)); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); selectable[activeIdx] && onSelect(selectable[activeIdx].type); }
      else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    };
    document.addEventListener('keydown', handler, true);
    return () => document.removeEventListener('keydown', handler, true);
  }, [visible, activeIdx, selectable, onSelect, onClose]);

  if (!visible) return null;

  const viewportH = window.innerHeight;
  const menuH = 320;
  const fallbackRect = anchorRect || { top: viewportH / 2, bottom: viewportH / 2, left: 20 };
  const top = fallbackRect.bottom + 6 + menuH > viewportH
    ? fallbackRect.top - menuH - 6
    : fallbackRect.bottom + 6;

  let sIdx = -1;

  return (
    <div
      ref={ref}
      style={{ position: 'fixed', top, left: fallbackRect.left, zIndex: 99999, minWidth: 260 }}
      className="bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden"
      dir="rtl"
    >
      {/* Header */}
      <div className="px-3 py-2 border-b border-gray-100 bg-gray-50">
        <span className="text-xs font-semibold text-gray-400 tracking-wide">أوامر الكتلة</span>
        {query && <span className="text-xs text-gray-400 mr-2">— {query}</span>}
      </div>
      <div className="max-h-72 overflow-y-auto">
        {filtered.map((item, i) => {
          if (item.group) return (
            <div key={`g${i}`} className="px-3 pt-3 pb-1 text-xs font-semibold text-gray-400 uppercase tracking-wider">
              {item.group}
            </div>
          );
          sIdx++;
          const idx = sIdx;
          const isActive = activeIdx === idx;
          return (
            <div key={item.type} ref={isActive ? activeRef : null}>
              <button
                onMouseDown={e => { e.preventDefault(); onSelect(item.type); }}
                onMouseEnter={() => setActiveIdx(idx)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-right transition-colors ${isActive ? 'bg-indigo-50' : 'hover:bg-gray-50'}`}
              >
                <span className={`w-9 h-9 flex items-center justify-center rounded-xl text-sm font-bold flex-shrink-0 ${isActive ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 text-gray-600'}`}>
                  {item.icon}
                </span>
                <div className="flex-1 text-right">
                  <div className={`text-sm font-medium ${isActive ? 'text-indigo-700' : 'text-gray-800'}`}>{item.label}</div>
                  <div className="text-xs text-gray-400">{item.desc}</div>
                </div>
              </button>
            </div>
          );
        })}
        {selectable.length === 0 && (
          <div className="px-4 py-6 text-center text-sm text-gray-400">لا توجد نتائج لـ "{query}"</div>
        )}
      </div>
    </div>
  );
}