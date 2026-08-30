import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * قائمة منسدلة مع حقل بحث داخلي للفلاتر في الجدول
 * تستخدم portal + fixed positioning لتجنب الانحصار داخل overflow
 */
export default function FilterDropdown({ value, onChange, options = [], placeholder = 'الكل' }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [pos, setPos] = useState({ top: 0, right: 0, width: 0 });
  const btnRef = useRef(null);

  // حساب موضع القائمة عند الفتح
  const handleOpen = () => {
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setPos({
        top: rect.bottom + window.scrollY + 2,
        right: window.innerWidth - rect.right - window.scrollX,
        width: Math.max(rect.width, 180),
      });
    }
    setOpen(o => !o);
    setSearch('');
  };

  // إغلاق عند النقر خارج
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (btnRef.current && !btnRef.current.contains(e.target)) {
        // تحقق أن النقر ليس على القائمة نفسها
        const menu = document.getElementById('filter-dropdown-menu');
        if (menu && menu.contains(e.target)) return;
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const filtered = options.filter(o => o.label.toLowerCase().includes(search.toLowerCase()));
  const selectedLabel = options.find(o => o.value === value)?.label || placeholder;

  const select = (val) => { onChange(val); setOpen(false); setSearch(''); };

  const menu = open ? (
    <div
      id="filter-dropdown-menu"
      style={{
        position: 'fixed',
        top: pos.top,
        right: pos.right,
        width: Math.max(pos.width, 200),
        zIndex: 99999,
        backgroundColor: '#fff',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
        overflow: 'hidden',
        maxWidth: '300px',
      }}
    >
      {/* حقل البحث */}
      <div style={{ padding: '6px', borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
        <input
          autoFocus
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="ابحث..."
          style={{
            width: '100%', height: '26px', fontSize: '12px',
            border: '1px solid #d1d5db', borderRadius: '4px',
            padding: '0 8px', outline: 'none', textAlign: 'right',
            color: '#111827', backgroundColor: '#fff',
            boxSizing: 'border-box',
          }}
          onClick={e => e.stopPropagation()}
        />
      </div>
      {/* الخيارات */}
      <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
        <div
          onMouseDown={() => select('')}
          style={{
            padding: '7px 10px', fontSize: '12px', cursor: 'pointer',
            textAlign: 'right', color: value === '' ? '#0d9488' : '#6b7280',
            fontWeight: value === '' ? '600' : '400',
            borderBottom: '1px solid #f3f4f6',
            backgroundColor: value === '' ? '#f0fdfb' : '#fff',
          }}
        >
          {placeholder}
        </div>
        {filtered.length === 0 && (
          <div style={{ padding: '8px', fontSize: '12px', color: '#9ca3af', textAlign: 'center' }}>لا توجد نتائج</div>
        )}
        {filtered.map(o => (
          <div
            key={o.value}
            onMouseDown={() => select(o.value)}
            style={{
              padding: '7px 10px', fontSize: '12px', cursor: 'pointer',
              textAlign: 'right',
              color: value === o.value ? '#0d9488' : '#111827',
              fontWeight: value === o.value ? '600' : '400',
              borderBottom: '1px solid #f3f4f6',
              backgroundColor: value === o.value ? '#f0fdfb' : '#fff',
              display: 'flex', alignItems: 'center', gap: '8px', flexDirection: 'row-reverse',
            }}
            onMouseEnter={e => { if (value !== o.value) e.currentTarget.style.backgroundColor = '#f9fafb'; }}
            onMouseLeave={e => { if (value !== o.value) e.currentTarget.style.backgroundColor = '#fff'; }}
          >
            {(o.image || o.initials) && (
              o.image ? (
                <img src={o.image} alt="" style={{ width: '24px', height: '24px', borderRadius: '50%', objectFit: 'cover', border: '1px solid #e5e7eb', flexShrink: 0 }} />
              ) : (
                <div style={{
                  width: '24px', height: '24px', borderRadius: '50%', flexShrink: 0,
                  background: 'linear-gradient(135deg, #0d9488, #2563eb)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#fff', fontSize: '10px', fontWeight: '700',
                }}>
                  {o.initials}
                </div>
              )
            )}
            <span style={{ flex: 1 }}>{o.label}</span>
          </div>
        ))}
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={handleOpen}
        style={{
          width: '100%', height: '28px', fontSize: '12px',
          border: '1px solid #d1d5db', borderRadius: '4px',
          backgroundColor: '#fff', color: '#111827',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 6px', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', flex: 1, textAlign: 'right' }}>
          {selectedLabel}
        </span>
        <span style={{ marginRight: '4px', color: '#9ca3af', fontSize: '10px' }}>{open ? '▲' : '▼'}</span>
      </button>

      {/* render القائمة خارج الجدول تماماً */}
      {menu && createPortal(menu, document.body)}
    </>
  );
}