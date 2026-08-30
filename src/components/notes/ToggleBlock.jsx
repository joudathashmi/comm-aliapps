import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronDown, Trash2 } from 'lucide-react';
import SlashMenu from './SlashMenu.jsx';
import { HexColorPicker } from 'react-colorful';

const genId = () => Math.random().toString(36).slice(2, 10);
const mkBlock = (type = 'paragraph', extra = {}) => ({ id: genId(), type, content: '', checked: false, ...extra });

// ─── Inner Block (simplified, no nesting) ─────────────────────────────────────
function InnerBlock({ block, index, isFocused, onFocus, onChange, onKeyDown, blockRef }) {
  const elRef = useRef(null);
  const isComposing = useRef(false);

  const setRef = el => {
    elRef.current = el;
    if (typeof blockRef === 'function') blockRef(el);
    else if (blockRef) blockRef.current = el;
  };

  useEffect(() => {
    const el = elRef.current;
    if (!el || document.activeElement === el) return;
    const newContent = block.content || '';
    if (el.innerHTML !== newContent) el.innerHTML = newContent;
  }, [block.content, block.id]);

  const emit = el => {
    let html = el.innerHTML || '';
    if (html.endsWith('<br>')) html = html.slice(0, -4);
    onChange(block.id, { content: html });
  };

  const handleInput = e => { if (!isComposing.current) emit(e.currentTarget); };
  const handleCompositionStart = () => { isComposing.current = true; };
  const handleCompositionEnd = e => { isComposing.current = false; emit(e.currentTarget); };
  const handlePaste = e => {
    const html = e.clipboardData?.getData('text/html') || '';
    const plain = e.clipboardData?.getData('text/plain') || '';
    if (html) {
      e.preventDefault();
      const text = plain || (() => { const tmp = document.createElement('div'); tmp.innerHTML = html; return tmp.innerText || ''; })();
      document.execCommand('insertText', false, text);
    }
  };

  const placeholder = isFocused ? {
    paragraph: "اكتب شيئاً، أو اضغط '/' للأوامر...",
    h1: 'عنوان كبير', h2: 'عنوان متوسط', h3: 'عنوان صغير',
    bullet: 'عنصر قائمة...', numbered: 'عنصر مرقم...', checkbox: 'مهمة جديدة...',
    code: 'أدخل الكود هنا...', quote: 'اكتب اقتباساً...',
  }[block.type] || '' : '';

  if (block.type === 'divider') {
    return <div className="py-2"><div className="h-px bg-gray-200 rounded" /></div>;
  }

  const typeStyles = {
    paragraph: 'text-[14px] text-gray-800 leading-7',
    h1: 'text-2xl font-bold text-gray-900 leading-tight pt-3 pb-1',
    h2: 'text-xl font-bold text-gray-800 leading-snug pt-2 pb-0.5',
    h3: 'text-lg font-semibold text-gray-700 pt-2',
    bullet: 'text-[14px] text-gray-800 leading-7',
    numbered: 'text-[14px] text-gray-800 leading-7',
    checkbox: `text-[14px] leading-7 ${block.checked ? 'text-gray-400 line-through' : 'text-gray-800'}`,
    code: 'font-mono text-sm text-emerald-400 leading-relaxed',
    quote: 'text-[14px] text-gray-600 italic leading-7',
  };

  const wrapStyles = {
    code: 'bg-gray-900 rounded-xl px-4 py-2 my-0.5',
    quote: 'border-r-4 border-indigo-300 pr-4 my-0.5 bg-indigo-50/40 rounded-l-lg py-1',
  }[block.type] || '';

  return (
    <div className={`flex items-start gap-2 rounded-lg px-1 py-0.5 transition-colors hover:bg-gray-100 ${wrapStyles}`}>
      {block.type === 'bullet' && <span className="flex-shrink-0 text-indigo-400 font-bold text-lg leading-7 mt-0">•</span>}
      {block.type === 'numbered' && <span className="flex-shrink-0 text-gray-400 text-sm font-medium leading-7 mt-0 min-w-[1.5rem]">{index}.</span>}
      {block.type === 'checkbox' && (
        <input type="checkbox" checked={block.checked || false}
          onChange={e => onChange(block.id, { checked: e.target.checked })}
          className="flex-shrink-0 mt-[6px] w-4 h-4 rounded accent-indigo-500 cursor-pointer"
        />
      )}
      <div
        ref={setRef}
        contentEditable
        suppressContentEditableWarning
        dir={block.dir || 'rtl'}
        onInput={handleInput}
        onCompositionStart={handleCompositionStart}
        onCompositionEnd={handleCompositionEnd}
        onKeyDown={e => onKeyDown(e, block.id, index)}
        onFocus={() => onFocus(block.id)}
        onPaste={handlePaste}
        data-placeholder={placeholder}
        className={`flex-1 outline-none bg-transparent break-words min-h-[1.5rem] inner-block ${typeStyles[block.type] || typeStyles.paragraph}`}
        style={{ caretColor: 'auto', textAlign: block.textAlign || 'right' }}
      />
    </div>
  );
}

// ─── Deep Nested Toggle (recursive — unlimited depth) ─────────────────────────
function DeepNestedToggle({ block, parentChildRefs, onChange, depth = 0 }) {
  const [open, setOpen] = React.useState(block.toggleOpen !== false);
  const [slash, setSlash] = React.useState({ visible: false, blockId: null, query: '', anchorRect: null });
  const headerRef = React.useRef(null);
  const isComposing = React.useRef(false);
  const innerChildRefs = React.useRef({});

  React.useEffect(() => {
    const el = headerRef.current;
    if (!el || document.activeElement === el) return;
    if (el.innerHTML !== (block.content || '')) el.innerHTML = block.content || '';
  }, [block.content, block.id]);

  const innerBlocks = Array.isArray(block.innerBlocks) && block.innerBlocks.length > 0
    ? block.innerBlocks
    : [mkBlock('paragraph')];

  const save = (next) => onChange(block.id, { innerBlocks: next, content: block.content, toggleOpen: open });

  const updateInner = (id, changes) => {
    const next = innerBlocks.map(b => b.id === id ? { ...b, ...changes } : b);
    save(next);
    // slash detection
    if (changes.content !== undefined) {
      const tmp = document.createElement('div');
      tmp.innerHTML = changes.content;
      const val = tmp.innerText || '';
      const si = val.lastIndexOf('/');
      if (si !== -1 && (si === 0 || /\s/.test(val[si - 1]))) {
        const query = val.slice(si + 1);
        if (!query.includes(' ')) {
          const el = innerChildRefs.current[id];
          const rect = el?.getBoundingClientRect();
          setSlash({ visible: true, blockId: id, query, anchorRect: rect || null });
        } else setSlash(s => ({ ...s, visible: false }));
      } else setSlash(s => ({ ...s, visible: false }));
    }
  };

  const addInner = (afterId, type = 'paragraph') => {
    const nb = mkBlock(type);
    const idx = innerBlocks.findIndex(b => b.id === afterId);
    const next = [...innerBlocks];
    next.splice(idx + 1, 0, nb);
    save(next);
    setTimeout(() => innerChildRefs.current[nb.id]?.focus(), 20);
  };

  const deleteInner = (id) => {
    if (innerBlocks.length <= 1) return;
    const idx = innerBlocks.findIndex(b => b.id === id);
    const next = innerBlocks.filter(b => b.id !== id);
    save(next);
    const target = next[Math.max(0, idx - 1)];
    if (target) setTimeout(() => innerChildRefs.current[target.id]?.focus(), 10);
  };

  const handleSlashSelect = (type) => {
    const { blockId } = slash;
    setSlash({ visible: false, blockId: null, query: '', anchorRect: null });
    if (!blockId) return;
    const el = innerChildRefs.current[blockId];
    if (el) {
      const tmp = document.createElement('div');
      tmp.innerHTML = el.innerHTML || '';
      const text = tmp.innerText || '';
      const slashPos = text.lastIndexOf('/');
      el.innerText = slashPos !== -1 ? text.slice(0, slashPos) : text;
    }
    if (type === 'toggle') {
      const next = innerBlocks.map(c => {
        if (c.id !== blockId) return c;
        const tmp = document.createElement('div');
        tmp.innerHTML = c.content || '';
        const text = tmp.innerText || '';
        const slashPos = text.lastIndexOf('/');
        const clean = slashPos !== -1 ? text.slice(0, slashPos) : text;
        return { ...c, type: 'toggle', content: clean, toggleOpen: true, innerBlocks: [mkBlock('paragraph')] };
      });
      save(next);
      // focus the new deep toggle header
      const focusHeader = (attempt = 0) => {
        const el = innerChildRefs.current[blockId + '_nestedheader'];
        if (el) {
          el.focus();
          try { const r = document.createRange(), s = window.getSelection(); r.selectNodeContents(el); r.collapse(false); s.removeAllRanges(); s.addRange(r); } catch {}
        } else if (attempt < 15) setTimeout(() => focusHeader(attempt + 1), 20);
      };
      setTimeout(() => focusHeader(), 20);
      return;
    }
    const next = innerBlocks.map(c => {
      if (c.id !== blockId) return c;
      const tmp = document.createElement('div'); tmp.innerHTML = c.content || '';
      const text = tmp.innerText || ''; const slashPos = text.lastIndexOf('/');
      return { ...c, type, content: slashPos !== -1 ? text.slice(0, slashPos) : text };
    });
    save(next);
    setTimeout(() => innerChildRefs.current[blockId]?.focus(), 20);
  };

  // colors cycle by depth
  const colors = [
    { border: 'border-purple-200', bg: 'bg-purple-50/40', header: 'bg-purple-50', text: 'text-purple-800', dot: 'text-purple-500', dotHover: 'hover:text-purple-700', divider: 'border-purple-200' },
    { border: 'border-pink-200', bg: 'bg-pink-50/40', header: 'bg-pink-50', text: 'text-pink-800', dot: 'text-pink-500', dotHover: 'hover:text-pink-700', divider: 'border-pink-200' },
    { border: 'border-fuchsia-200', bg: 'bg-fuchsia-50/40', header: 'bg-fuchsia-50', text: 'text-fuchsia-800', dot: 'text-fuchsia-500', dotHover: 'hover:text-fuchsia-700', divider: 'border-fuchsia-200' },
  ];
  const c = colors[depth % colors.length];

  return (
    <div className={`rounded-lg border ${c.border} ${c.bg} my-1`}>
      <SlashMenu
        visible={slash.visible}
        query={slash.query}
        anchorRect={slash.anchorRect}
        onSelect={handleSlashSelect}
        onClose={() => setSlash(s => ({ ...s, visible: false }))}
      />
      <div className={`flex items-center gap-2 px-2 py-1.5 rounded-t-lg ${c.header}`}>
        <button
          onClick={() => { const o = !open; setOpen(o); onChange(block.id, { toggleOpen: o, innerBlocks: block.innerBlocks }); }}
          className={`flex-shrink-0 w-5 h-5 flex items-center justify-center ${c.dot} ${c.dotHover}`}
        >
          <span style={{ display: 'inline-block', transition: 'transform 0.2s', transform: open ? 'rotate(90deg)' : 'rotate(0deg)', fontSize: '11px' }}>▶</span>
        </button>
        <div
          ref={el => {
            headerRef.current = el;
            if (parentChildRefs) parentChildRefs.current[block.id + '_nestedheader'] = el;
          }}
          contentEditable
          suppressContentEditableWarning
          dir="rtl"
          onInput={e => {
            if (!isComposing.current) {
              let html = e.currentTarget.innerHTML || '';
              if (html.endsWith('<br>')) html = html.slice(0, -4);
              onChange(block.id, { content: html, innerBlocks: block.innerBlocks, toggleOpen: open });
            }
          }}
          onCompositionStart={() => { isComposing.current = true; }}
          onCompositionEnd={e => {
            isComposing.current = false;
            let html = e.currentTarget.innerHTML || '';
            if (html.endsWith('<br>')) html = html.slice(0, -4);
            onChange(block.id, { content: html, innerBlocks: block.innerBlocks, toggleOpen: open });
          }}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (!open) { setOpen(true); onChange(block.id, { toggleOpen: true, innerBlocks: block.innerBlocks }); }
              setTimeout(() => innerChildRefs.current[innerBlocks[0]?.id]?.focus(), 30);
            }
          }}
          data-placeholder="عنوان البوكس الفرعي..."
          className={`flex-1 outline-none bg-transparent text-[13px] font-semibold ${c.text} leading-7 break-words min-h-[1.5rem]`}
          style={{ caretColor: 'auto', textAlign: 'right', unicodeBidi: 'plaintext', whiteSpace: 'pre-wrap', wordBreak: 'break-word', userSelect: 'text', cursor: 'text' }}
        />
      </div>
      {open && (
        <div className={`px-4 py-1.5 border-t ${c.divider} space-y-0.5`}>
          {innerBlocks.map((child, idx) => {
            const numberedIndex = child.type === 'numbered'
              ? innerBlocks.slice(0, idx).filter(b => b.type === 'numbered').length + 1
              : idx;
            return child.type === 'toggle' ? (
              <DeepNestedToggle
                key={child.id}
                block={child}
                parentChildRefs={innerChildRefs}
                depth={depth + 1}
                onChange={(id, changes) => {
                  const next = innerBlocks.map(b => b.id === id ? { ...b, ...changes } : b);
                  save(next);
                }}
              />
            ) : (
              <InnerBlock
                key={child.id}
                block={child}
                index={numberedIndex}
                isFocused={false}
                onFocus={() => {}}
                onChange={updateInner}
                onKeyDown={(e, childId) => {
                  if (e.key === 'Escape') { setSlash(s => ({ ...s, visible: false })); e.preventDefault(); headerRef.current?.focus(); return; }
                  if (e.key === 'Enter') {
                    if (slash.visible) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const b = innerBlocks.find(bl => bl.id === childId);
                    const text = e.currentTarget?.innerText || '';
                    // إذا كان النص فارغاً في قائمة → تحويل لـ paragraph
                    if (text.trim() === '' && b && ['bullet', 'numbered', 'checkbox'].includes(b.type)) {
                      updateInner(childId, { type: 'paragraph', content: '' });
                      if (innerChildRefs.current[childId]) innerChildRefs.current[childId].innerHTML = '';
                      return;
                    }
                    // أضف نفس النوع
                    const nextType = b && ['h1','h2','h3'].includes(b.type) ? 'paragraph' : (b?.type || 'paragraph');
                    addInner(childId, nextType);
                  } else if (e.key === 'Backspace') {
                    const text = (e.currentTarget?.innerText || '').replace(/\n$/, '');
                    if (text === '' && innerBlocks.length > 1) { e.preventDefault(); e.stopPropagation(); deleteInner(childId); }
                  }
                }}
                blockRef={el => { if (el) innerChildRefs.current[child.id] = el; }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Nested Toggle (Toggle داخل Toggle) ──────────────────────────────────────
function NestedToggle({ block, onChange, parentSaveInner, parentInnerBlocks, onAddAfterSelf, onDeleteSelf }) {
  const [open, setOpen] = React.useState(block.toggleOpen !== false);
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);
  const [slash, setSlash] = React.useState({ visible: false, blockId: null, query: '', anchorRect: null });
  const headerRef = React.useRef(null);
  const isComposing = React.useRef(false);
  const childRefs = React.useRef({});

  React.useEffect(() => {
    const el = headerRef.current;
    if (!el || document.activeElement === el) return;
    if (el.innerHTML !== (block.content || '')) el.innerHTML = block.content || '';
  }, [block.content, block.id]);

  const emitHeader = el => {
    let html = el.innerHTML || '';
    if (html.endsWith('<br>')) html = html.slice(0, -4);
    onChange(block.id, { content: html, innerBlocks: block.innerBlocks, toggleOpen: open });
  };

  const toggleOpen = () => {
    const newOpen = !open;
    setOpen(newOpen);
    onChange(block.id, { toggleOpen: newOpen, innerBlocks: block.innerBlocks });
  };

  const childBlocks = Array.isArray(block.innerBlocks) && block.innerBlocks.length > 0
    ? block.innerBlocks
    : [mkBlock('paragraph')];

  const updateChild = (id, changes) => {
    const newChildren = childBlocks.map(c => c.id === id ? { ...c, ...changes } : c);
    onChange(block.id, { innerBlocks: newChildren, content: block.content, toggleOpen: open });

    // Slash detection
    if (changes.content !== undefined) {
      const tmp = document.createElement('div');
      tmp.innerHTML = changes.content;
      const val = tmp.innerText || '';
      const si = val.lastIndexOf('/');
      if (si !== -1 && (si === 0 || /\s/.test(val[si - 1]))) {
        const query = val.slice(si + 1);
        if (!query.includes(' ')) {
          const el = childRefs.current[id];
          const rect = el?.getBoundingClientRect();
          setSlash({ visible: true, blockId: id, query, anchorRect: rect || null });
        } else {
          setSlash(s => s.blockId === id ? { ...s, visible: false } : s);
        }
      } else {
        setSlash(s => s.blockId === id ? { ...s, visible: false } : s);
      }
    }
  };

  const addChild = (afterId, type = 'paragraph') => {
    const nb = mkBlock(type);
    const idx = childBlocks.findIndex(c => c.id === afterId);
    const newChildren = [...childBlocks];
    newChildren.splice(idx + 1, 0, nb);
    onChange(block.id, { innerBlocks: newChildren, content: block.content, toggleOpen: open });
    setTimeout(() => childRefs.current[nb.id]?.focus(), 20);
  };

  const deleteChild = (id) => {
    if (childBlocks.length <= 1) return;
    const idx = childBlocks.findIndex(c => c.id === id);
    const newChildren = childBlocks.filter(c => c.id !== id);
    onChange(block.id, { innerBlocks: newChildren, content: block.content, toggleOpen: open });
    const target = newChildren[Math.max(0, idx - 1)];
    if (target) setTimeout(() => childRefs.current[target.id]?.focus(), 10);
  };

  const handleNestedSlashSelect = (type) => {
    const { blockId } = slash;
    setSlash({ visible: false, blockId: null, query: '', anchorRect: null });
    if (!blockId) return;
    const el = childRefs.current[blockId];
    if (el) {
      const tmp = document.createElement('div');
      tmp.innerHTML = el.innerHTML || '';
      const text = tmp.innerText || '';
      const slashPos = text.lastIndexOf('/');
      el.innerText = slashPos !== -1 ? text.slice(0, slashPos) : text;
    }

    if (type === 'toggle') {
      const newChildren = childBlocks.map(c => {
        if (c.id !== blockId) return c;
        const tmp = document.createElement('div');
        tmp.innerHTML = c.content || '';
        const text = tmp.innerText || '';
        const slashPos = text.lastIndexOf('/');
        const clean = slashPos !== -1 ? text.slice(0, slashPos) : text;
        return { ...c, type: 'toggle', content: clean, toggleOpen: true, innerBlocks: [mkBlock('paragraph')] };
      });
      onChange(block.id, { innerBlocks: newChildren, content: block.content, toggleOpen: open });
      // ركّز على عنوان الـ toggle الجديد مع retry
      const focusDeepHeader = (attempt = 0) => {
        const el = childRefs.current[blockId + '_nestedheader'];
        if (el) {
          el.focus();
          try {
            const r = document.createRange(), s = window.getSelection();
            r.selectNodeContents(el); r.collapse(false);
            s.removeAllRanges(); s.addRange(r);
          } catch {}
        } else if (attempt < 15) {
          setTimeout(() => focusDeepHeader(attempt + 1), 20);
        }
      };
      setTimeout(() => focusDeepHeader(), 20);
      return;
    }

    const newChildren = childBlocks.map(c => {
      if (c.id !== blockId) return c;
      const tmp = document.createElement('div');
      tmp.innerHTML = c.content || '';
      const text = tmp.innerText || '';
      const slashPos = text.lastIndexOf('/');
      const clean = slashPos !== -1 ? text.slice(0, slashPos) : text;
      return { ...c, type, content: clean };
    });
    onChange(block.id, { innerBlocks: newChildren, content: block.content, toggleOpen: open });
    setTimeout(() => childRefs.current[blockId]?.focus(), 20);
  };

  return (
    <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 my-1 group/nested" onContextMenu={e => { e.preventDefault(); e.stopPropagation(); }}>
      <SlashMenu
        visible={slash.visible}
        query={slash.query}
        anchorRect={slash.anchorRect}
        onSelect={handleNestedSlashSelect}
        onClose={() => setSlash(s => ({ ...s, visible: false }))}
      />
      <div className="flex items-center gap-2 px-2 py-1.5 rounded-t-lg bg-indigo-50">
        <button
          onClick={toggleOpen}
          className="flex-shrink-0 w-5 h-5 flex items-center justify-center text-indigo-500 hover:text-indigo-700 transition-all"
        >
          <span style={{ display: 'inline-block', transition: 'transform 0.2s', transform: open ? 'rotate(90deg)' : 'rotate(0deg)', fontSize: '11px' }}>▶</span>
        </button>
        <div
          ref={el => {
            headerRef.current = el;
            if (el) childRefs.current[block.id + '_header'] = el;
          }}
          contentEditable
          suppressContentEditableWarning
          dir="rtl"
          onInput={e => { if (!isComposing.current) emitHeader(e.currentTarget); }}
          onCompositionStart={() => { isComposing.current = true; }}
          onCompositionEnd={e => { isComposing.current = false; emitHeader(e.currentTarget); }}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              onAddAfterSelf?.();
            }
          }}
          data-placeholder="عنوان القسم الفرعي..."
          className="flex-1 outline-none bg-transparent text-[14px] font-semibold text-indigo-800 leading-7 break-words min-h-[1.5rem]"
          style={{ caretColor: 'auto', textAlign: 'right', unicodeBidi: 'plaintext', whiteSpace: 'pre-wrap', wordBreak: 'break-word', userSelect: 'text', cursor: 'text' }}
        />
        {!open && childBlocks.length > 0 && (
          <span className="text-xs text-indigo-400 opacity-0 group-hover/nested:opacity-100 max-w-0 group-hover/nested:max-w-[6rem] overflow-hidden transition-all duration-200 flex-shrink-0 whitespace-nowrap">{childBlocks.length} عنصر</span>
        )}
        {/* زر حذف البوكس الفرعي */}
        <div className="relative flex-shrink-0">
          <button
            onMouseDown={e => { e.preventDefault(); e.stopPropagation(); setShowDeleteConfirm(true); }}
            className="opacity-0 group-hover/nested:opacity-100 flex-shrink-0 w-5 h-5 flex items-center justify-center text-red-400 hover:text-red-600 transition-all rounded"
            title="حذف البوكس الفرعي"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          {showDeleteConfirm && (
            <>
              <div className="fixed inset-0 z-40" onMouseDown={() => setShowDeleteConfirm(false)} />
              <div className="absolute left-0 top-7 z-50 bg-white border border-red-200 rounded-xl shadow-xl p-3 w-44" dir="rtl">
                <p className="text-xs text-gray-700 mb-2 font-medium">حذف البوكس الفرعي؟</p>
                <div className="flex gap-2">
                  <button
                    onMouseDown={e => { e.preventDefault(); e.stopPropagation(); setShowDeleteConfirm(false); onDeleteSelf?.(); }}
                    className="flex-1 bg-red-500 hover:bg-red-600 text-white text-xs rounded-lg py-1.5 transition-colors"
                  >حذف</button>
                  <button
                    onMouseDown={e => { e.preventDefault(); e.stopPropagation(); setShowDeleteConfirm(false); }}
                    className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs rounded-lg py-1.5 transition-colors"
                  >إلغاء</button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      {open && (
        <div className="px-4 py-1.5 border-t border-indigo-200 space-y-0.5">
          {childBlocks.map((child, idx) => {
            const numberedIndex = child.type === 'numbered'
              ? childBlocks.slice(0, idx).filter(b => b.type === 'numbered').length + 1
              : idx;
            return child.type === 'toggle' ? (
              <DeepNestedToggle
                key={child.id}
                block={child}
                parentChildRefs={childRefs}
                depth={0}
                onChange={(id, changes) => {
                  const newChildren = childBlocks.map(c => c.id === id ? { ...c, ...changes } : c);
                  onChange(block.id, { innerBlocks: newChildren, content: block.content, toggleOpen: open });
                }}
              />
            ) : (
            <InnerBlock
              key={child.id}
              block={child}
              index={numberedIndex}
              isFocused={false}
              onFocus={() => {}}
              onChange={updateChild}
              onKeyDown={(e, childId) => {
                if (e.key === 'Escape') { setSlash(s => ({ ...s, visible: false })); e.preventDefault(); headerRef.current?.focus(); return; }
                if (e.key === 'Enter') {
                  if (slash.visible) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const b = childBlocks.find(bl => bl.id === childId);
                  const text = e.currentTarget?.innerText || '';
                  if (text.trim() === '' && b && ['bullet', 'numbered', 'checkbox'].includes(b.type)) {
                    updateChild(childId, { type: 'paragraph', content: '' });
                    if (childRefs.current[childId]) childRefs.current[childId].innerHTML = '';
                    return;
                  }
                  // إذا كان آخر بلوك وفارغ → اخرج من البوكس الفرعي
                  const realIdx = childBlocks.findIndex(bl => bl.id === childId);
                  const isLast = realIdx === childBlocks.length - 1;
                  if (isLast && text.trim() === '') {
                    onAddAfterSelf?.();
                    return;
                  }
                  const nextType = b && ['h1','h2','h3'].includes(b.type) ? 'paragraph' : (b?.type || 'paragraph');
                  addChild(childId, nextType);
                } else if (e.key === 'Backspace') {
                  const text = (e.currentTarget?.innerText || '').replace(/\n$/, '');
                  if (text === '' && childBlocks.length > 1) { e.preventDefault(); e.stopPropagation(); deleteChild(childId); }
                }
              }}
              blockRef={el => { if (el) childRefs.current[child.id] = el; }}
            />
            );
          })}
        </div>
      )}
      <style>{`
        [data-placeholder]:empty::before { content: attr(data-placeholder); color: #a5b4fc; pointer-events: none; font-weight: 400; }
      `}</style>
    </div>
  );
}

// ─── Toggle Block ─────────────────────────────────────────────────────────────
const COLOR_OPTIONS = [
  { label: 'بدون لون', bg: '', border: 'border-indigo-200', header: '' },
  { label: 'أزرق', bg: 'bg-blue-50', border: 'border-blue-300', header: 'bg-blue-100' },
  { label: 'أخضر', bg: 'bg-green-50', border: 'border-green-300', header: 'bg-green-100' },
  { label: 'أصفر', bg: 'bg-yellow-50', border: 'border-yellow-300', header: 'bg-yellow-100' },
  { label: 'برتقالي', bg: 'bg-orange-50', border: 'border-orange-300', header: 'bg-orange-100' },
  { label: 'أحمر', bg: 'bg-red-50', border: 'border-red-300', header: 'bg-red-100' },
  { label: 'بنفسجي', bg: 'bg-purple-50', border: 'border-purple-300', header: 'bg-purple-100' },
  { label: 'رمادي', bg: 'bg-gray-50', border: 'border-gray-300', header: 'bg-gray-100' },
];

export default function ToggleBlock({ block, isFocused, onFocus, onChange, onKeyDown, blockRef, onDragStart, onDragOver, onDrop, onDragEnd, isDragging, isDragOver, onAddAfter }) {
  const [open, setOpen] = useState(block.toggleOpen !== false);
  const [focusedInner, setFocusedInner] = useState(null);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [customHex, setCustomHex] = useState('#e0e7ff');
  const colorPickerRef = useRef(null);

  const currentColor = COLOR_OPTIONS.find(c => c.bg === (block.color || '')) || COLOR_OPTIONS[0];
  // إذا كان اللون مخصصاً (hex) يستخدم inline style
  const isCustomColor = block.color && block.color.startsWith('#');
  const customBgStyle = isCustomColor ? { backgroundColor: block.color + '22' } : {}; // شفافية 13%
  const dotColor = isCustomColor ? block.color : (currentColor.bg ? '' : '#d1d5db');

  // Close color picker on outside click
  useEffect(() => {
    if (!showColorPicker) return;
    const handler = e => {
      if (colorPickerRef.current && !colorPickerRef.current.contains(e.target)) {
        setShowColorPicker(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showColorPicker]);
  const innerRefs = useRef({});
  const headerRef = useRef(null);
  const isComposing = useRef(false);
  const [slash, setSlash] = useState({ visible: false, blockId: null, query: '', anchorRect: null });

  // Sync open state to block data
  useEffect(() => {
    setOpen(block.toggleOpen !== false);
  }, [block.id]);

  // Support both innerBlocks and children for backwards compatibility
  const rawInner = block.innerBlocks || block.children || [];
  const innerBlocks = Array.isArray(rawInner) && rawInner.length > 0
    ? rawInner
    : [mkBlock('paragraph')];

  const saveInner = useCallback((newInner, newHeader) => {
    onChange(block.id, {
      content: newHeader !== undefined ? newHeader : block.content,
      innerBlocks: newInner,
      children: newInner, // keep both fields in sync
      toggleOpen: open,
    });
  }, [block.id, block.content, open, onChange]);

  const toggleOpen = () => {
    const newOpen = !open;
    setOpen(newOpen);
    onChange(block.id, { toggleOpen: newOpen, innerBlocks: block.innerBlocks });
  };

  // Header editing
  const setHeaderRef = el => {
    headerRef.current = el;
    if (typeof blockRef === 'function') blockRef(el);
    else if (blockRef) blockRef.current = el;
  };

  useEffect(() => {
    const el = headerRef.current;
    if (!el || document.activeElement === el) return;
    const newContent = block.content || '';
    if (el.innerHTML !== newContent) el.innerHTML = newContent;
  }, [block.content, block.id]);

  const emitHeader = el => {
    let html = el.innerHTML || '';
    if (html.endsWith('<br>')) html = html.slice(0, -4);
    onChange(block.id, { content: html, innerBlocks: block.innerBlocks, toggleOpen: open });
  };

  // Inner blocks operations
  const updateInner = useCallback((id, changes) => {
    const next = innerBlocks.map(b => b.id === id ? { ...b, ...changes } : b);

    // Slash detection
    if (changes.content !== undefined) {
      const tmp = document.createElement('div');
      tmp.innerHTML = changes.content;
      const val = tmp.innerText || '';
      const si = val.lastIndexOf('/');
      if (si !== -1 && (si === 0 || /\s/.test(val[si - 1]))) {
        const query = val.slice(si + 1);
        if (!query.includes(' ')) {
          const el = innerRefs.current[id];
          const rect = el?.getBoundingClientRect();
          setSlash({ visible: true, blockId: id, query, anchorRect: rect || null });
        } else {
          setSlash(s => s.blockId === id ? { ...s, visible: false } : s);
        }
      } else {
        setSlash(s => s.blockId === id ? { ...s, visible: false } : s);
      }
    }

    saveInner(next);
  }, [innerBlocks, saveInner]);

  const addInner = useCallback((afterId, type = 'paragraph') => {
    const nb = mkBlock(type);
    const idx = innerBlocks.findIndex(b => b.id === afterId);
    const next = [...innerBlocks];
    next.splice(idx + 1, 0, nb);
    saveInner(next);
    setTimeout(() => innerRefs.current[nb.id]?.focus(), 20);
    return nb.id;
  }, [innerBlocks, saveInner]);

  const deleteInner = useCallback((id) => {
    if (innerBlocks.length <= 1) return;
    const idx = innerBlocks.findIndex(b => b.id === id);
    const next = innerBlocks.filter(b => b.id !== id);
    saveInner(next);
    const target = next[Math.max(0, idx - 1)];
    if (target) setTimeout(() => innerRefs.current[target.id]?.focus(), 10);
  }, [innerBlocks, saveInner]);

  const handleSlashSelect = useCallback((type) => {
    const { blockId } = slash;
    setSlash({ visible: false, blockId: null, query: '', anchorRect: null });
    if (!blockId) return;
    const el = innerRefs.current[blockId];
    if (el) {
      const tmp = document.createElement('div');
      tmp.innerHTML = el.innerHTML || '';
      const text = tmp.innerText || '';
      const slashPos = text.lastIndexOf('/');
      el.innerText = slashPos !== -1 ? text.slice(0, slashPos) : text;
    }

    if (type === 'toggle') {
      const next = innerBlocks.map(b => {
        if (b.id !== blockId) return b;
        const tmp = document.createElement('div');
        tmp.innerHTML = b.content;
        const text = tmp.innerText || '';
        const slashPos = text.lastIndexOf('/');
        const clean = slashPos !== -1 ? text.slice(0, slashPos) : text;
        return { ...b, type: 'toggle', content: clean, toggleOpen: true, innerBlocks: [mkBlock('paragraph')] };
      });
      saveInner(next);
      // ركّز على عنوان الـ toggle الفرعي الجديد مع retry
      const focusNestedHeader = (attempt = 0) => {
        const el = innerRefs.current[blockId];
        if (el) {
          el.focus();
          try {
            const r = document.createRange(), s = window.getSelection();
            r.selectNodeContents(el); r.collapse(false);
            s.removeAllRanges(); s.addRange(r);
          } catch {}
        } else if (attempt < 15) {
          setTimeout(() => focusNestedHeader(attempt + 1), 20);
        }
      };
      setTimeout(() => focusNestedHeader(), 20);
      return;
    }

    const next = innerBlocks.map(b => {
      if (b.id !== blockId) return b;
      const tmp = document.createElement('div');
      tmp.innerHTML = b.content;
      const text = tmp.innerText || '';
      const slashPos = text.lastIndexOf('/');
      return { ...b, type, content: slashPos !== -1 ? text.slice(0, slashPos) : text };
    });
    saveInner(next);
    setTimeout(() => innerRefs.current[blockId]?.focus(), 20);
  }, [slash, innerBlocks, saveInner]);

  // ── Inner Drag & Drop ────────────────────────────────────────────────────
  const [draggingInner, setDraggingInner] = useState(null);
  const [dragOverInner, setDragOverInner] = useState(null);

  const handleInnerDragStart = useCallback((id) => setDraggingInner(id), []);
  const handleInnerDragOver = useCallback((id) => setDragOverInner(id), []);
  const handleInnerDragEnd = useCallback(() => { setDraggingInner(null); setDragOverInner(null); }, []);
  const handleInnerDrop = useCallback((targetId) => {
    setDraggingInner(null);
    setDragOverInner(null);
    if (!draggingInner || draggingInner === targetId) return;
    const fromIdx = innerBlocks.findIndex(b => b.id === draggingInner);
    const toIdx = innerBlocks.findIndex(b => b.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...innerBlocks];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    saveInner(next);
  }, [draggingInner, innerBlocks, saveInner]);

  const handleInnerKeyDown = useCallback((e, blockId, index) => {
    const b = innerBlocks.find(bl => bl.id === blockId);
    if (!b) return;

    if (e.key === 'Enter') {
      if (slash.visible) return;
      e.preventDefault();
      e.stopPropagation();
      const text = e.currentTarget?.innerText || '';
      if (text.trim() === '' && ['bullet', 'numbered', 'checkbox'].includes(b.type)) {
        updateInner(blockId, { type: 'paragraph', content: '' });
        if (innerRefs.current[blockId]) innerRefs.current[blockId].innerHTML = '';
        return;
      }
      addInner(blockId, ['h1','h2','h3'].includes(b.type) ? 'paragraph' : b.type);
    } else if (e.key === 'Backspace') {
      const text = (e.currentTarget?.innerText || '').replace(/\n$/, '');
      if (text === '') {
        e.preventDefault();
        e.stopPropagation();
        if (b.type !== 'paragraph') updateInner(blockId, { type: 'paragraph' });
        else deleteInner(blockId);
      }
    } else if (e.key === 'ArrowUp' && index > 0) {
      e.preventDefault();
      innerRefs.current[innerBlocks[index - 1].id]?.focus();
    } else if (e.key === 'ArrowDown' && index < innerBlocks.length - 1) {
      e.preventDefault();
      innerRefs.current[innerBlocks[index + 1].id]?.focus();
    } else if (e.key === 'Escape') {
      // Escape from inner block → focus toggle header
      e.preventDefault();
      headerRef.current?.focus();
    }
  }, [innerBlocks, slash.visible, addInner, deleteInner, updateInner]);

  return (
    <div
      className={`relative group/block rounded-xl transition-all my-1 ${isCustomColor ? '' : currentColor.bg} ${isDragOver ? 'border-t-2 border-indigo-400' : ''} ${isDragging ? 'opacity-40' : ''}`}
      style={customBgStyle}
      onDragOver={e => { e.preventDefault(); onDragOver(block.id); }}
      onDrop={e => { e.preventDefault(); onDrop(block.id); }}
      onDragEnd={onDragEnd}
    >
      {/* Drag handle */}
      <span
        draggable
        onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; onDragStart(block.id); }}
        className="absolute -right-6 top-2 opacity-0 group-hover/block:opacity-100 flex items-center justify-center w-5 h-5 cursor-grab text-gray-400 hover:text-indigo-500 transition-opacity select-none z-10"
        title="اسحب لإعادة الترتيب"
      >⠿</span>

      {/* Slash menu for inner blocks */}
      <SlashMenu
        visible={slash.visible}
        query={slash.query}
        anchorRect={slash.anchorRect}
        onSelect={handleSlashSelect}
        onClose={() => setSlash(s => ({ ...s, visible: false }))}
      />

      {/* Toggle Header */}
      <div
        className={`flex items-center gap-2 rounded-xl px-3 py-2 cursor-pointer transition-colors hover:bg-gray-100 group/header ${isFocused ? 'bg-gray-50' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget || e.target.closest('.toggle-chevron')) {
            toggleOpen();
          }
        }}
      >
        {/* Color picker dot — داخل الـ header قبل السهم */}
        <div ref={colorPickerRef} className="relative flex-shrink-0" onClick={e => e.stopPropagation()}>
          <button
            onMouseDown={e => { e.preventDefault(); e.stopPropagation(); setShowColorPicker(v => !v); }}
            className="w-4 h-4 rounded-full border-2 border-white shadow-sm transition-transform hover:scale-125 flex-shrink-0"
            style={{ backgroundColor: dotColor || '#d1d5db' }}
            title="لون البوكس"
          />
          {showColorPicker && (
            <div className="absolute top-6 right-0 bg-white rounded-xl shadow-2xl border border-gray-100 p-3 z-50 w-56" dir="rtl">
              <p className="text-xs font-semibold text-gray-500 mb-2">لون البوكس</p>
              {/* ألوان جاهزة */}
              <div className="flex flex-wrap gap-2 mb-3">
                {COLOR_OPTIONS.map(opt => (
                  <button
                    key={opt.label}
                    onMouseDown={e => {
                      e.preventDefault();
                      onChange(block.id, { color: opt.bg, innerBlocks: block.innerBlocks, toggleOpen: open });
                      setShowColorPicker(false);
                    }}
                    title={opt.label}
                    className={`w-8 h-8 rounded-lg border-2 transition-all hover:scale-110 ${opt.bg || 'bg-white'} ${block.color === opt.bg ? 'border-indigo-500 scale-110' : 'border-gray-200'}`}
                  />
                ))}
              </div>
              {/* فاصل */}
              <div className="border-t border-gray-100 mb-3" />
              {/* منتقي لون مخصص */}
              <p className="text-xs text-gray-400 mb-2">لون مخصص</p>
              <HexColorPicker color={isCustomColor ? block.color : customHex} onChange={setCustomHex} style={{ width: '100%', height: 120 }} />
              <div className="flex items-center gap-2 mt-2 w-full">
                <input
                  type="text"
                  value={customHex}
                  onChange={e => setCustomHex(e.target.value)}
                  className="min-w-0 flex-1 border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-center font-mono outline-none focus:border-indigo-400"
                  maxLength={7}
                />
                <button
                  onMouseDown={e => {
                    e.preventDefault();
                    onChange(block.id, { color: customHex, innerBlocks: block.innerBlocks, toggleOpen: open });
                    setShowColorPicker(false);
                  }}
                  className="bg-indigo-500 text-white text-xs rounded-lg px-3 py-1.5 hover:bg-indigo-600 transition-colors flex-shrink-0"
                >تطبيق</button>
              </div>
            </div>
          )}
        </div>

        {/* Chevron */}
        <button
          className="toggle-chevron flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-md hover:bg-gray-200 transition-colors text-gray-500"
          onClick={e => { e.stopPropagation(); toggleOpen(); }}
        >
          {open
            ? <ChevronDown className="w-4 h-4 text-indigo-500" />
            : <ChevronLeft className="w-4 h-4 text-gray-500" />
          }
        </button>
        {/* Collapsed count - يظهر عند hover فقط بجانب السهم */}
        {!open && innerBlocks.length > 0 && (
          <span
            className="text-xs text-gray-400 opacity-0 group-hover/block:opacity-100 max-w-0 group-hover/block:max-w-[6rem] overflow-hidden transition-all duration-200 cursor-pointer hover:text-indigo-500 flex-shrink-0 whitespace-nowrap"
            onClick={e => { e.stopPropagation(); toggleOpen(); }}
          >
            {innerBlocks.length} عنصر
          </span>
        )}

        {/* Header text - editable */}
        <div
          ref={setHeaderRef}
          contentEditable
          suppressContentEditableWarning
          dir="rtl"
          onInput={e => {
            if (!isComposing.current) emitHeader(e.currentTarget);
          }}
          onCompositionStart={() => { isComposing.current = true; }}
          onCompositionEnd={e => { isComposing.current = false; emitHeader(e.currentTarget); }}
          onFocus={() => onFocus(block.id)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              // Enter على عنوان البوكس → أضف بوكساً أخاً بعده
              onAddAfter?.();
              return;
            }
            onKeyDown(e, block.id, 0);
          }}
          onPaste={e => {
            const html = e.clipboardData?.getData('text/html') || '';
            const plain = e.clipboardData?.getData('text/plain') || '';
            if (html) { e.preventDefault(); document.execCommand('insertText', false, plain); }
          }}
          data-placeholder={isFocused ? "عنوان القسم..." : "عنوان القسم..."}
          className="flex-1 outline-none bg-transparent text-[15px] font-semibold text-gray-800 leading-7 break-words min-h-[1.75rem] toggle-header-block"
          style={{ caretColor: 'auto', textAlign: 'right' }}
        />
      </div>

      {/* Inner content */}
      {open && (
        <div
          className={`mr-8 mt-0.5 mb-1 border-r-2 ${isCustomColor ? '' : currentColor.border} pr-3 space-y-0.5`}
          style={isCustomColor ? { borderColor: block.color } : {}}
          onClick={e => e.stopPropagation()}
        >
          {innerBlocks.map((innerBlock, idx) => {
            const numberedIndex = innerBlock.type === 'numbered'
              ? innerBlocks.slice(0, idx).filter(b => b.type === 'numbered').length + 1
              : idx;
            const isDraggingThis = draggingInner === innerBlock.id;
            const isDragOverThis = dragOverInner === innerBlock.id;
            return (
              <div
                key={innerBlock.id}
                className={`relative group/inner-item ${isDraggingThis ? 'opacity-40' : ''} ${isDragOverThis ? 'border-t-2 border-indigo-400' : ''}`}
                onDragOver={e => { e.preventDefault(); e.stopPropagation(); handleInnerDragOver(innerBlock.id); }}
                onDrop={e => { e.preventDefault(); e.stopPropagation(); handleInnerDrop(innerBlock.id); }}
                onDragEnd={handleInnerDragEnd}
              >
                {/* مقبض السحب */}
                <span
                  draggable
                  onDragStart={e => { e.stopPropagation(); e.dataTransfer.effectAllowed = 'move'; handleInnerDragStart(innerBlock.id); }}
                  className="absolute -right-5 top-1 opacity-0 group-hover/inner-item:opacity-100 flex items-center justify-center w-4 h-5 cursor-grab text-gray-300 hover:text-indigo-400 transition-opacity select-none z-10 text-xs"
                  title="اسحب لإعادة الترتيب"
                >⠿</span>
                {innerBlock.type === 'toggle' ? (
                  <NestedToggle
                    block={innerBlock}
                    onChange={updateInner}
                    parentSaveInner={saveInner}
                    parentInnerBlocks={innerBlocks}
                    onDeleteSelf={() => {
                      const next = innerBlocks.filter(b => b.id !== innerBlock.id);
                      saveInner(next.length > 0 ? next : [mkBlock('paragraph')]);
                    }}
                    onAddAfterSelf={() => {
                      const nb = mkBlock('paragraph');
                      const pos = innerBlocks.findIndex(b => b.id === innerBlock.id);
                      const next = [...innerBlocks];
                      next.splice(pos + 1, 0, nb);
                      saveInner(next);
                      const tryFocus = (attempt = 0) => {
                        const el = innerRefs.current[nb.id];
                        if (el) { el.focus(); try { const r = document.createRange(), s = window.getSelection(); r.selectNodeContents(el); r.collapse(false); s.removeAllRanges(); s.addRange(r); } catch {} }
                        else if (attempt < 10) setTimeout(() => tryFocus(attempt + 1), 30);
                      };
                      setTimeout(() => tryFocus(), 30);
                    }}
                  />
                ) : (
                  <InnerBlock
                    block={innerBlock}
                    index={numberedIndex}
                    isFocused={focusedInner === innerBlock.id}
                    onFocus={id => { setFocusedInner(id); onFocus(block.id); }}
                    onChange={updateInner}
                    onKeyDown={handleInnerKeyDown}
                    blockRef={el => { if (el) innerRefs.current[innerBlock.id] = el; }}
                  />
                )}
              </div>
            );
          })}
          {/* Click to add new inner block */}
          <div
            className="h-4 cursor-text"
            onClick={() => {
              const last = innerBlocks[innerBlocks.length - 1];
              if (last) {
                setTimeout(() => innerRefs.current[last.id]?.focus(), 10);
              }
            }}
          />
        </div>
      )}



      <style>{`
        .toggle-header-block {
          unicode-bidi: plaintext;
          white-space: pre-wrap;
          word-break: break-word;
          user-select: text !important;
          -webkit-user-select: text !important;
          cursor: text;
        }
        .toggle-header-block:empty::before {
          content: attr(data-placeholder);
          color: #c0c0c0;
          pointer-events: none;
          user-select: none;
          font-weight: 400;
        }
        .inner-block {
          unicode-bidi: plaintext;
          white-space: pre-wrap;
          word-break: break-word;
          user-select: text !important;
          -webkit-user-select: text !important;
          cursor: text;
        }
        .inner-block:empty::before {
          content: attr(data-placeholder);
          color: #c0c0c0;
          pointer-events: none;
          user-select: none;
        }
      `}</style>
    </div>
  );
}