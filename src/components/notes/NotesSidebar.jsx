import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Plus, Search, FileText, Star, Trash2, ChevronDown, ChevronLeft, MoreHorizontal, Hash, GripVertical, Download, Upload, FileJson, FileType, CheckSquare, Square, Minus } from 'lucide-react';
import {
  exportNoteAsJSON,
  exportNoteAsMarkdown,
  exportAllNotesAsJSON,
  exportAllNotesAsMarkdown,
  parseImportJSON,
} from './noteImportExport';

// ─── Drag & Drop context ──────────────────────────────────────────────────────
// We implement a lightweight native HTML5 DnD to avoid library issues.
// Drag state is stored in a module-level ref passed via context.

function NoteItem({
  note, allNotes, depth, selectedId,
  onSelect, onDelete, onUpdate, onCreate,
  expandedIds, toggleExpand,
  draggingId, dragStateRef, onDragStart, onDragOver, onDrop, onDragEnd,
  selectionMode, selectedNoteIds, onToggleSelect
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, right: 0 });
  const [dropZone, setDropZone] = useState(null); // 'before' | 'inside' | 'after'
  const menuBtnRef = useRef(null);

  const children = allNotes
    .filter(n => n.parent_id === note.id)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const isExpanded = expandedIds.has(note.id);
  const isSelected = selectedId === note.id;
  const isDragging = draggingId === note.id;
  const isChecked = selectedNoteIds?.has(note.id) || false;

  const handleDragStart = e => {
    e.stopPropagation();
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', note.id);
    onDragStart(note.id);
  };

  const handleDragOver = e => {
    e.preventDefault();
    e.stopPropagation();
    if (dragStateRef?.current?.draggingId === note.id) return;
    // Detect zone based on vertical position
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const h = rect.height;
    if (y < h * 0.25) setDropZone('before');
    else if (y > h * 0.75) setDropZone('after');
    else setDropZone('inside');
    onDragOver(note.id);
  };

  const handleDragLeave = e => {
    e.stopPropagation();
    setDropZone(null);
  };

  const handleDrop = e => {
    e.preventDefault();
    e.stopPropagation();
    onDrop(note.id, dropZone);
    setDropZone(null);
  };

  const handleDragEnd = e => {
    setDropZone(null);
    onDragEnd();
  };

  // Drop indicator styles
  const dropBorderClass =
    dropZone === 'before' ? 'border-t-2 border-indigo-400' :
    dropZone === 'after'  ? 'border-b-2 border-indigo-400' :
    dropZone === 'inside' ? 'bg-indigo-50 ring-1 ring-indigo-300' : '';

  return (
    <div>
      <div
        draggable
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onDragEnd={handleDragEnd}
        className={`group flex items-center gap-1 rounded-lg cursor-pointer select-none transition-all duration-100 ${
          isDragging ? 'opacity-40' : ''
        } ${isSelected ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'} ${dropBorderClass}`}
        style={{ paddingRight: `${10 + depth * 16}px`, paddingLeft: 6, paddingTop: 5, paddingBottom: 5 }}
        onClick={() => selectionMode ? onToggleSelect(note.id) : onSelect(note.id)}
      >
        {/* Checkbox in selection mode, drag handle otherwise */}
        {selectionMode ? (
          <span
            className="w-4 h-4 flex items-center justify-center flex-shrink-0 cursor-pointer"
            onClick={e => { e.stopPropagation(); onToggleSelect(note.id); }}
          >
            {isChecked
              ? <CheckSquare className="w-4 h-4 text-indigo-500" />
              : <Square className="w-4 h-4 text-gray-300" />}
          </span>
        ) : (
          <>
            <span className="hidden group-hover:flex w-4 h-4 items-center justify-center text-gray-300 cursor-grab flex-shrink-0">
              <GripVertical className="w-3 h-3" />
            </span>
            <span className="flex group-hover:hidden w-4 h-4 flex-shrink-0" />
          </>
        )}

        {/* Expand toggle */}
        {children.length > 0 ? (
          <button
            className="w-5 h-5 flex items-center justify-center flex-shrink-0 rounded hover:bg-gray-200 text-gray-400 mr-1"
            onClick={e => { e.stopPropagation(); toggleExpand(note.id); }}
          >
            {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
          </button>
        ) : (
          <span className="w-5 h-5 flex-shrink-0 mr-1" />
        )}

        {note.icon && note.icon.startsWith('img:')
          ? <img src={note.icon.replace('img:', '')} alt="" className="w-5 h-5 object-cover rounded-md flex-shrink-0" />
          : note.icon && note.icon.startsWith('🏳️:')
          ? <img src={`https://flagcdn.com/w40/${note.icon.replace('🏳️:','')}.png`} alt="" className="w-5 h-3.5 object-cover rounded-sm flex-shrink-0" />
          : <span className="text-base flex-shrink-0 leading-none">{note.icon || '📄'}</span>
        }

        <span className={`flex-1 text-sm truncate font-medium ${isSelected ? 'text-indigo-700' : ''}`}>
          {note.title || <span className="text-gray-400 font-normal">بدون عنوان</span>}
        </span>

        {/* Hover actions */}
        <div className="hidden group-hover:flex items-center gap-0.5 flex-shrink-0 pl-1">
          <button
            className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-gray-200 text-gray-400 hover:text-gray-600 transition-colors"
            title="صفحة فرعية"
            onClick={e => { e.stopPropagation(); if (!isExpanded) toggleExpand(note.id); onCreate(note.id); }}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            ref={menuBtnRef}
            className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-gray-200 text-gray-400 hover:text-gray-600 transition-colors"
            onClick={e => {
              e.stopPropagation();
              const rect = menuBtnRef.current.getBoundingClientRect();
              setMenuPos({ top: rect.bottom + 4, left: rect.left });
              setMenuOpen(v => !v);
            }}
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>

        {menuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
            <div className="fixed z-50 bg-white rounded-xl shadow-xl border border-gray-100 w-52 py-1.5 overflow-hidden" style={{ top: menuPos.top, left: menuPos.left }} dir="rtl">
              <button
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-gray-50 text-gray-700 text-right"
                onClick={e => { e.stopPropagation(); onUpdate(note.id, { is_favorite: !note.is_favorite }); setMenuOpen(false); }}
              >
                <Star className={`w-4 h-4 ${note.is_favorite ? 'text-yellow-400 fill-yellow-400' : 'text-gray-400'}`} />
                {note.is_favorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
              </button>
              <div className="h-px bg-gray-100 my-1" />
              <div className="px-3 py-1 text-xs text-gray-400 font-medium">تصدير الصفحة</div>
              <button
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-blue-50 text-gray-700 text-right"
                onClick={e => { e.stopPropagation(); exportNoteAsJSON(note); setMenuOpen(false); }}
              >
                <FileJson className="w-4 h-4 text-blue-500" />
                تصدير JSON
              </button>
              <button
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-purple-50 text-gray-700 text-right"
                onClick={e => { e.stopPropagation(); exportNoteAsMarkdown(note); setMenuOpen(false); }}
              >
                <FileType className="w-4 h-4 text-purple-500" />
                تصدير Markdown
              </button>
              <div className="h-px bg-gray-100 my-1" />
              <button
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-red-50 text-red-500 text-right"
                onClick={e => { e.stopPropagation(); onDelete(note.id); setMenuOpen(false); }}
              >
                <Trash2 className="w-4 h-4" />
                حذف الصفحة
              </button>
            </div>
          </>
        )}
      </div>

      {/* Children */}
      {isExpanded && children.length > 0 && (
        <div>
          {children.map(child => (
            <NoteItem
              key={child.id}
              note={child}
              allNotes={allNotes}
              depth={depth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
              onDelete={onDelete}
              onUpdate={onUpdate}
              onCreate={onCreate}
              expandedIds={expandedIds}
              toggleExpand={toggleExpand}
              draggingId={draggingId}
              dragStateRef={dragStateRef}
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDrop={onDrop}
              onDragEnd={onDragEnd}
              selectionMode={selectionMode}
              selectedNoteIds={selectedNoteIds}
              onToggleSelect={onToggleSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────

export default function NotesSidebar({ notes, selectedId, onSelect, onCreate, onDelete, onUpdate, width, onImport }) {
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState(new Set());
  // Use ref for drag state to avoid re-renders on every dragover event
  const dragStateRef = useRef(null);
  const [draggingId, setDraggingId] = useState(null); // only for opacity indicator
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [importError, setImportError] = useState('');
  const importInputRef = useRef(null);
  const notesRef = useRef(notes);
  useEffect(() => { notesRef.current = notes; }, [notes]);

  // Selection mode
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedNoteIds, setSelectedNoteIds] = useState(new Set());

  const toggleSelectNote = (id) => {
    setSelectedNoteIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const allNoteIds = notes.map(n => n.id);
  const allSelected = allNoteIds.length > 0 && allNoteIds.every(id => selectedNoteIds.has(id));
  const someSelected = selectedNoteIds.size > 0 && !allSelected;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedNoteIds(new Set());
    } else {
      setSelectedNoteIds(new Set(allNoteIds));
    }
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedNoteIds(new Set());
  };

  // Use externally controlled width (passed from parent)
  const sidebarWidth = width || 260;

  const toggleExpand = (id) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        // إذا كان العنصر رئيسياً (depth 0) أغلق جميع العناصر الرئيسية الأخرى المفتوحة
        const note = notes.find(n => n.id === id);
        const isRoot = !note?.parent_id;
        if (isRoot) {
          const rootIds = notes.filter(n => !n.parent_id).map(n => n.id);
          // احذف جميع العناصر الرئيسية وأبناءها من expandedIds
          rootIds.forEach(rid => {
            if (rid !== id) {
              // احذف العنصر الرئيسي وكل أبنائه المتداخلين
              const removeAllDescendants = (parentId) => {
                next.delete(parentId);
                notes.filter(n => n.parent_id === parentId).forEach(child => removeAllDescendants(child.id));
              };
              removeAllDescendants(rid);
            }
          });
        }
        next.add(id);
      }
      return next;
    });
  };

  const rootNotes = notes
    .filter(n => !n.parent_id)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const favorites = notes.filter(n => n.is_favorite);

  const searchResults = search.trim()
    ? notes.filter(n =>
        (n.title || '').toLowerCase().includes(search.toLowerCase()) ||
        (n.title || '').includes(search)
      )
    : null;

  // ── Drag handlers (ref-based for performance) ─────────────────────────────

  const handleDragStart = (id) => {
    dragStateRef.current = { draggingId: id };
    setDraggingId(id);
  };

  const handleDragOver = (overId) => {
    if (dragStateRef.current) dragStateRef.current.overId = overId;
    // No setState here — avoids re-render on every mousemove
  };

  const handleDrop = (targetId, zone) => {
    const ds = dragStateRef.current;
    if (!ds?.draggingId || ds.draggingId === targetId) return;

    const currentNotes = notesRef.current;
    const draggingNote = currentNotes.find(n => n.id === ds.draggingId);
    const targetNote = currentNotes.find(n => n.id === targetId);
    if (!draggingNote || !targetNote) return;

    // Prevent dropping onto own descendant
    const isDescendant = (parentId, checkId) => {
      const children = currentNotes.filter(n => n.parent_id === parentId);
      return children.some(c => c.id === checkId || isDescendant(c.id, checkId));
    };
    if (isDescendant(draggingNote.id, targetId)) return;

    if (zone === 'inside') {
      const siblings = currentNotes
        .filter(n => n.parent_id === targetId)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      onUpdate(draggingNote.id, {
        parent_id: targetId,
        order: siblings.length
      });
      setExpandedIds(prev => new Set([...prev, targetId]));
    } else {
      const newParentId = targetNote.parent_id || null;
      const siblings = currentNotes
        .filter(n => n.parent_id === newParentId && n.id !== draggingNote.id)
        .sort((a, b) => (a.order || 0) - (b.order || 0));

      const targetIdx = siblings.findIndex(n => n.id === targetId);
      const insertIdx = zone === 'before' ? targetIdx : targetIdx + 1;

      siblings.splice(insertIdx, 0, draggingNote);

      siblings.forEach((n, i) => {
        if (n.id === draggingNote.id) {
          onUpdate(draggingNote.id, { parent_id: newParentId, order: i });
        } else if ((n.order || 0) !== i) {
          onUpdate(n.id, { order: i });
        }
      });
    }
  };

  const handleDragEnd = () => {
    dragStateRef.current = null;
    setDraggingId(null);
  };

  // Pass draggingId (state) for visual indicator, dragStateRef for logic
  const sharedDragProps = { draggingId, dragStateRef, onDragStart: handleDragStart, onDragOver: handleDragOver, onDrop: handleDrop, onDragEnd: handleDragEnd };

  return (
    <aside className="flex flex-col h-full border-l border-gray-200" style={{ background: '#f9f9f7', width: '100%' }} dir="rtl">

      {/* Top bar */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-indigo-500 flex items-center justify-center">
            <Hash className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="text-sm font-semibold text-gray-700">ملاحظاتي</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onCreate(null)}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-200 transition-colors text-gray-500 hover:text-gray-700"
            title="صفحة جديدة"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      

      {/* Search */}
      <div className="px-3 pb-2">
        <div className="relative">
          <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="بحث سريع..."
            dir="rtl"
            className="w-full pr-8 pl-3 py-1.5 text-sm bg-white border border-gray-200 rounded-lg outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-100 transition placeholder-gray-400"
          />
        </div>
      </div>

      {/* Import/Export toolbar */}
      <div className="flex items-center gap-1 px-3 pb-2">
        {/* Toggle selection mode */}
        <button
          onClick={() => selectionMode ? exitSelectionMode() : setSelectionMode(true)}
          className={`flex items-center justify-center w-8 h-8 rounded-lg transition-colors flex-shrink-0 ${selectionMode ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 hover:bg-indigo-50 text-gray-500 hover:text-indigo-600'}`}
          title={selectionMode ? 'إلغاء التحديد' : 'تحديد الصفحات'}
        >
          <CheckSquare className="w-3.5 h-3.5" />
        </button>
        {/* Import */}
        <button
          onClick={() => { setImportError(''); importInputRef.current?.click(); }}
          className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs text-gray-600 hover:text-indigo-600 bg-gray-100 hover:bg-indigo-50 rounded-lg transition-colors"
          title="استيراد JSON"
        >
          <Upload className="w-3.5 h-3.5" />
          استيراد
        </button>
        <input
          ref={importInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            e.target.value = '';
            try {
              const imported = await parseImportJSON(file);
              onImport && onImport(imported);
            } catch (err) {
              setImportError(err.message);
              setTimeout(() => setImportError(''), 4000);
            }
          }}
        />
        {/* Export all */}
        <div className="relative flex-1">
          <button
            onClick={() => setShowExportMenu(v => !v)}
            className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs text-gray-600 hover:text-indigo-600 bg-gray-100 hover:bg-indigo-50 rounded-lg transition-colors"
            title="تصدير الكل"
          >
            <Download className="w-3.5 h-3.5" />
            تصدير الكل
          </button>
          {showExportMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowExportMenu(false)} />
              <div className="absolute bottom-full mb-1 right-0 z-50 bg-white rounded-xl shadow-xl border border-gray-100 w-48 py-1.5" dir="rtl">
                <button
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-blue-50 text-gray-700 text-right"
                  onClick={() => { exportAllNotesAsJSON(notes); setShowExportMenu(false); }}
                >
                  <FileJson className="w-4 h-4 text-blue-500" />
                  تصدير JSON
                </button>
                <button
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-purple-50 text-gray-700 text-right"
                  onClick={() => { exportAllNotesAsMarkdown(notes); setShowExportMenu(false); }}
                >
                  <FileType className="w-4 h-4 text-purple-500" />
                  تصدير Markdown
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      {importError && (
        <div className="mx-3 mb-2 px-3 py-2 bg-red-50 text-red-600 text-xs rounded-lg border border-red-100">{importError}</div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {searchResults ? (
          <div>
            <div className="px-2 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">
              نتائج البحث ({searchResults.length})
            </div>
            {searchResults.length === 0 ? (
              <div className="text-center py-8 text-sm text-gray-400">لا توجد نتائج</div>
            ) : searchResults.map(n => (
              <button
                key={n.id}
                onClick={() => { onSelect(n.id); setSearch(''); }}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-gray-100 transition-colors ${selectedId === n.id ? 'bg-indigo-50 text-indigo-700' : 'text-gray-700'}`}
              >
                {n.icon && n.icon.startsWith('img:')
                  ? <img src={n.icon.replace('img:', '')} alt="" className="w-5 h-5 object-cover rounded-md flex-shrink-0" />
                  : <span className="flex-shrink-0">{n.icon || '📄'}</span>}
                <span className="flex-1 text-right truncate">{n.title || 'بدون عنوان'}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            {/* Favorites */}
            {favorites.length > 0 && (
              <div className="mb-3">
                <div className="px-2 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1.5">
                  <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" /> المفضلة
                </div>
                {favorites.map(n => (
                  <button
                    key={n.id}
                    onClick={() => onSelect(n.id)}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-gray-100 transition-colors ${selectedId === n.id ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600'}`}
                  >
                    {n.icon && n.icon.startsWith('img:')
                      ? <img src={n.icon.replace('img:', '')} alt="" className="w-5 h-5 object-cover rounded-md flex-shrink-0" />
                      : <span>{n.icon || '📄'}</span>}
                    <span className="flex-1 text-right truncate">{n.title || 'بدون عنوان'}</span>
                    </button>
                    ))}
                    <div className="h-px bg-gray-200 my-2 mx-2" />
              </div>
            )}

            {/* Pages */}
            <div className="px-2 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1.5">
              {selectionMode && (
                <>
                  <button
                    onClick={toggleSelectAll}
                    className="flex items-center justify-center w-5 h-5 flex-shrink-0"
                    title="تحديد الكل"
                  >
                    {allSelected
                      ? <CheckSquare className="w-4 h-4 text-indigo-500" />
                      : someSelected
                      ? <Minus className="w-4 h-4 text-indigo-400" />
                      : <Square className="w-4 h-4 text-gray-400" />}
                  </button>
                  {selectedNoteIds.size > 0 && (
                    <>
                      <span className="text-indigo-500 font-normal normal-case flex-shrink-0">{selectedNoteIds.size} محدد</span>
                      <button
                        onClick={() => {
                          const selected = notes.filter(n => selectedNoteIds.has(n.id));
                          exportAllNotesAsJSON(selected, notes);
                        }}
                        className="flex items-center justify-center w-5 h-5 rounded hover:bg-blue-50 text-blue-400 transition-colors flex-shrink-0"
                        title="تصدير المحدد"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`حذف ${selectedNoteIds.size} صفحة؟`)) {
                            selectedNoteIds.forEach(id => onDelete(id));
                            exitSelectionMode();
                          }
                        }}
                        className="flex items-center justify-center w-5 h-5 rounded hover:bg-red-50 text-red-400 transition-colors flex-shrink-0"
                        title="حذف المحدد"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </>
              )}
              <span className={selectionMode ? 'flex-1 text-center' : ''}>الصفحات</span>
            </div>
            {rootNotes.length === 0 ? (
              <div className="text-center py-10 px-4">
                <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto mb-3">
                  <FileText className="w-6 h-6 text-gray-400" />
                </div>
                <p className="text-sm text-gray-500 mb-1">لا توجد صفحات</p>
                <p className="text-xs text-gray-400 mb-4">ابدأ بإنشاء صفحتك الأولى</p>
                <button
                  onClick={() => onCreate(null)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-500 text-white text-sm rounded-lg hover:bg-indigo-600 transition-colors font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  صفحة جديدة
                </button>
              </div>
            ) : rootNotes.map(note => (
              <NoteItem
                key={note.id}
                note={note}
                allNotes={notes}
                depth={0}
                selectedId={selectedId}
                onSelect={onSelect}
                onDelete={onDelete}
                onUpdate={onUpdate}
                onCreate={onCreate}
                expandedIds={expandedIds}
                toggleExpand={toggleExpand}
                selectionMode={selectionMode}
                selectedNoteIds={selectedNoteIds}
                onToggleSelect={toggleSelectNote}
                {...sharedDragProps}
              />
            ))}
          </>
        )}
      </div>
    </aside>
  );
}