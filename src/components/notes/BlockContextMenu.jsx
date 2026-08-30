import React, { useState } from 'react';
import { HexColorPicker } from 'react-colorful';
import {
  Bold, Italic, Underline, AlignRight, AlignLeft, AlignCenter,
  Type, Trash2, Scissors, Copy, Clipboard, Undo2, Redo2, Image,
  ChevronLeft, Palette, ArrowLeftRight
} from 'lucide-react';

const TEXT_COLORS = [
  { color: '#111827', label: 'أسود' },
  { color: '#6b7280', label: 'رمادي' },
  { color: '#ef4444', label: 'أحمر' },
  { color: '#f97316', label: 'برتقالي' },
  { color: '#eab308', label: 'أصفر' },
  { color: '#22c55e', label: 'أخضر' },
  { color: '#3b82f6', label: 'أزرق' },
  { color: '#8b5cf6', label: 'بنفسجي' },
  { color: '#ec4899', label: 'وردي' },
];

const BLOCK_TYPES = [
  { key: 'paragraph', label: 'نص عادي' },
  { key: 'h1', label: 'عنوان 1' },
  { key: 'h2', label: 'عنوان 2' },
  { key: 'h3', label: 'عنوان 3' },
  { key: 'bullet', label: 'قائمة نقطية' },
  { key: 'numbered', label: 'قائمة مرقمة' },
  { key: 'checkbox', label: 'مهمة' },
  { key: 'quote', label: 'اقتباس' },
  { key: 'code', label: 'كود' },
  { key: 'divider', label: 'فاصل' },
];

function MenuItem({ icon: IconComp, label, shortcut, onClick, danger, active }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-3 px-3 py-1.5 text-sm transition-colors rounded-md mx-1 ${
        danger ? 'text-red-600 hover:bg-red-50' : active ? 'text-indigo-700 bg-indigo-50' : 'text-gray-700 hover:bg-gray-100'
      }`}
      style={{ width: 'calc(100% - 8px)' }}
    >
      <span className="flex items-center gap-2.5">
        {IconComp && <IconComp className={`w-3.5 h-3.5 flex-shrink-0 ${danger ? 'text-red-500' : active ? 'text-indigo-500' : 'text-gray-400'}`} />}
        {label}
      </span>
      {shortcut && <span className="text-xs text-gray-400 font-mono">{shortcut}</span>}
    </button>
  );
}

function Divider() {
  return <div className="h-px bg-gray-100 my-1 mx-0" />;
}

function SectionLabel({ label }) {
  return <div className="px-3 pt-2 pb-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{label}</div>;
}

function CustomColorPicker({ onSelect, onClose }) {
  const [color, setColor] = useState('#000000');
  return (
    <div className="px-3 pb-3 pt-1" dir="ltr" onClick={e => e.stopPropagation()}>
      <HexColorPicker color={color} onChange={setColor} style={{ width: '100%' }} />
      <div className="flex items-center gap-2 mt-2">
        <div className="w-7 h-7 rounded-lg border border-gray-200 shadow-sm flex-shrink-0" style={{ backgroundColor: color }} />
        <input
          type="text"
          value={color}
          onChange={e => setColor(e.target.value)}
          className="flex-1 text-sm border border-gray-200 rounded-lg px-2 py-1 outline-none font-mono"
        />
        <button
          onClick={() => { onSelect(color); onClose(); }}
          className="px-3 py-1 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors flex-shrink-0"
        >
          تطبيق
        </button>
      </div>
    </div>
  );
}

export default function BlockContextMenu({
  x, y, block,
  onClose,
  onUndo, onRedo,
  onCut, onCopy, onPasteText, onPasteImage, uploadingPaste,
  onFormat, onTextColor, onDirection, onAlign,
  onChangeType, onDelete
}) {
  const [showColors, setShowColors] = useState(false);
  const [showTypes, setShowTypes] = useState(false);
  const [showCustomPicker, setShowCustomPicker] = useState(false);

  // Smart positioning: always below click point, scroll if needed
  const menuWidth = 230;
  const spaceBelow = window.innerHeight - y - 8;
  const maxMenuHeight = Math.min(spaceBelow, window.innerHeight * 0.75, 480);
  const menuLeft = x + menuWidth > window.innerWidth ? x - menuWidth : x;
  const menuTop = y;

  if (showColors) {
    return (
      <>
        <div className="fixed inset-0 z-40" onClick={onClose} />
        <div
          className="fixed z-50 bg-white rounded-xl shadow-2xl border border-gray-100 py-2 overflow-y-auto"
          style={{ top: menuTop, left: menuLeft, minWidth: menuWidth, maxHeight: maxMenuHeight }}
          dir="rtl"
          onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setShowColors(false)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700 w-full hover:bg-gray-50 rounded-md mx-1"
            style={{ width: 'calc(100% - 8px)' }}
          >
            <ChevronLeft className="w-3.5 h-3.5" /> رجوع
          </button>
          <Divider />
          <SectionLabel label="لون النص" />
          <div className="px-3 pb-2 grid grid-cols-5 gap-1.5">
            {TEXT_COLORS.map(({ color, label }) => (
              <button
                key={color}
                title={label}
                onClick={() => { onTextColor(color); onClose(); }}
                className="w-8 h-8 rounded-lg border-2 border-white shadow hover:scale-110 transition-transform ring-1 ring-gray-200"
                style={{ backgroundColor: color }}
              />
            ))}
            {/* Custom color picker button */}
            <button
              title="لون مخصص"
              onClick={() => setShowCustomPicker(v => !v)}
              className="w-8 h-8 rounded-lg border-2 border-dashed border-gray-400 shadow hover:scale-110 transition-transform cursor-pointer"
              style={{ background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}
            />
          </div>
          {showCustomPicker && (
            <CustomColorPicker
              onSelect={onTextColor}
              onClose={() => { setShowCustomPicker(false); onClose(); }}
            />
          )}
        </div>
      </>
    );
  }

  if (showTypes) {
    return (
      <>
        <div className="fixed inset-0 z-40" onClick={onClose} />
        <div
          className="fixed z-50 bg-white rounded-xl shadow-2xl border border-gray-100 py-2 overflow-y-auto"
          style={{ top: menuTop, left: menuLeft, minWidth: menuWidth, maxHeight: maxMenuHeight }}
          dir="rtl"
          onClick={e => e.stopPropagation()}
        >
          <button
            onClick={() => setShowTypes(false)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700 w-full hover:bg-gray-50 rounded-md mx-1"
            style={{ width: 'calc(100% - 8px)' }}
          >
            <ChevronLeft className="w-3.5 h-3.5" /> رجوع
          </button>
          <Divider />
          <SectionLabel label="نوع البلوك" />
          {BLOCK_TYPES.map(({ key, label }) => (
            <MenuItem
              key={key}
              label={label}
              active={block?.type === key}
              onClick={() => { onChangeType(key); onClose(); }}
            />
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        className="fixed z-50 bg-white rounded-xl shadow-2xl border border-gray-100 py-2 overflow-y-auto"
        style={{ top: menuTop, left: menuLeft, minWidth: menuWidth, maxHeight: maxMenuHeight }}
        dir="rtl"
        onClick={e => e.stopPropagation()}
      >
        {/* Undo / Redo */}
        <MenuItem icon={Undo2} label="تراجع" shortcut="Ctrl+Z" onClick={() => { onUndo(); onClose(); }} />
        <MenuItem icon={Redo2} label="إعادة" shortcut="Ctrl+Y" onClick={() => { onRedo(); onClose(); }} />

        <Divider />

        {/* Cut / Copy / Paste */}
        <MenuItem icon={Scissors} label="قص" shortcut="Ctrl+X" onClick={() => { onCut(); onClose(); }} />
        <MenuItem icon={Copy} label="نسخ" shortcut="Ctrl+C" onClick={() => { onCopy(); onClose(); }} />
        <MenuItem icon={Clipboard} label="لصق نص" shortcut="Ctrl+V" onClick={() => { onPasteText(); onClose(); }} />
        <MenuItem icon={Image} label={uploadingPaste ? 'جاري الرفع...' : 'لصق صورة'} onClick={() => { onPasteImage(); }} />

        <Divider />

        {/* Formatting */}
        <SectionLabel label="تنسيق النص" />
        <MenuItem icon={Bold} label="عريض" shortcut="Ctrl+B" onClick={() => { onFormat('bold'); onClose(); }} />
        <MenuItem icon={Italic} label="مائل" shortcut="Ctrl+I" onClick={() => { onFormat('italic'); onClose(); }} />
        <MenuItem icon={Underline} label="تسطير" shortcut="Ctrl+U" onClick={() => { onFormat('underline'); onClose(); }} />

        <Divider />

        {/* Direction */}
        <SectionLabel label="اتجاه النص" />
        <MenuItem
          icon={AlignRight}
          label="يمين لليسار (RTL)"
          active={!block?.dir || block?.dir === 'rtl'}
          onClick={() => onDirection('rtl')}
        />
        <MenuItem
          icon={AlignLeft}
          label="يسار لليمين (LTR)"
          active={block?.dir === 'ltr'}
          onClick={() => onDirection('ltr')}
        />

        <Divider />

        {/* Alignment */}
        <SectionLabel label="محاذاة" />
        <div className="flex gap-1 px-3 pb-1">
          <button
            onClick={() => { onAlign('right'); onClose(); }}
            title="يمين"
            className={`flex-1 flex items-center justify-center py-1.5 rounded-lg transition-colors ${block?.textAlign === 'right' || (!block?.textAlign && (!block?.dir || block?.dir === 'rtl')) ? 'bg-indigo-100 text-indigo-700' : 'hover:bg-gray-100 text-gray-500'}`}
          >
            <AlignRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => { onAlign('center'); onClose(); }}
            title="وسط"
            className={`flex-1 flex items-center justify-center py-1.5 rounded-lg transition-colors ${block?.textAlign === 'center' ? 'bg-indigo-100 text-indigo-700' : 'hover:bg-gray-100 text-gray-500'}`}
          >
            <AlignCenter className="w-4 h-4" />
          </button>
          <button
            onClick={() => { onAlign('left'); onClose(); }}
            title="يسار"
            className={`flex-1 flex items-center justify-center py-1.5 rounded-lg transition-colors ${block?.textAlign === 'left' || (!block?.textAlign && block?.dir === 'ltr') ? 'bg-indigo-100 text-indigo-700' : 'hover:bg-gray-100 text-gray-500'}`}
          >
            <AlignLeft className="w-4 h-4" />
          </button>
        </div>

        <Divider />

        {/* Block type + Color + Delete */}
        <MenuItem
          icon={Type}
          label={`النوع: ${BLOCK_TYPES.find(t => t.key === block?.type)?.label || 'نص عادي'}`}
          onClick={() => setShowTypes(true)}
        />
        <MenuItem
          icon={Palette}
          label="لون النص"
          onClick={() => setShowColors(true)}
        />

        <Divider />

        <MenuItem icon={Trash2} label="حذف البلوك" onClick={onDelete} danger />
      </div>
    </>
  );
}