import React, { useState, useEffect, useRef, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import NotesSidebar from '../components/notes/NotesSidebar.jsx';
import BlockEditor from '../components/notes/BlockEditor.jsx';
import { Plus, FileText } from 'lucide-react';

const MIN_WIDTH = 180;
const MAX_WIDTH = 520;
const DEFAULT_WIDTH = 260;

function ResizeHandle({ onMouseDown, onDoubleClick, isResizing }) {
  const [hovered, setHovered] = React.useState(false);
  const active = isResizing || hovered;
  return (
    <div
      onMouseDown={onMouseDown}
      onDoubleClick={onDoubleClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'absolute',
        top: 0,
        left: -6,
        width: 12,
        height: '100%',
        cursor: 'col-resize',
        zIndex: 30,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      title="اسحب لتغيير العرض | انقر مرتين للتمدد التلقائي"
    >
      {/* The visible line */}
      <div style={{
        width: active ? 3 : 2,
        height: '100%',
        background: active ? '#6366f1' : '#e5e7eb',
        transition: 'background 0.15s, width 0.15s',
        borderRadius: 2,
      }} />
      {/* Dots indicator in the middle */}
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        opacity: active ? 1 : 0,
        transition: 'opacity 0.15s',
        pointerEvents: 'none',
      }}>
        {[0,1,2,3,4].map(i => (
          <div key={i} style={{
            width: 3,
            height: 3,
            borderRadius: '50%',
            background: '#6366f1',
          }} />
        ))}
      </div>
    </div>
  );
}

export default function Notes() {
  const [selectedNoteId, setSelectedNoteId] = useState(() => {
    return localStorage.getItem('notes_last_selected_id') || null;
  });
  const [user, setUser] = useState(null);
  const [focusTitleOnLoad, setFocusTitleOnLoad] = useState(false);
  // Mobile: 'sidebar' | 'editor'
  const [mobileView, setMobileView] = useState(
    localStorage.getItem('notes_last_selected_id') ? 'editor' : 'sidebar'
  );
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [isResizingState, setIsResizingState] = useState(false);
  const isResizing = useRef(false);
  const saveTimer = useRef(null);
  const containerRef = useRef(null);
  const queryClient = useQueryClient();

  // Load saved sidebar width from user data
  useEffect(() => {
    base44.auth.me().then(u => {
      setUser(u);
      if (u?.notes_sidebar_width && u.notes_sidebar_width >= MIN_WIDTH && u.notes_sidebar_width <= MAX_WIDTH) {
        setSidebarWidth(u.notes_sidebar_width);
      }
    }).catch(() => {});
  }, []);

  const saveSidebarWidth = useCallback((width) => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      base44.auth.updateMe({ notes_sidebar_width: width }).catch(() => {});
    }, 600);
  }, []);

  // Mouse resize handlers — use container rect for accurate RTL calculation
  const handleResizeMouseDown = useCallback((e) => {
    e.preventDefault();
    isResizing.current = true;
    setIsResizingState(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const containerRect = containerRef.current?.getBoundingClientRect();

    const onMouseMove = (ev) => {
      if (!isResizing.current) return;
      // RTL: sidebar is on the right, its right edge = container right edge
      const rightEdge = containerRect ? containerRect.right : document.documentElement.clientWidth;
      const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, rightEdge - ev.clientX));
      setSidebarWidth(newWidth);
    };

    const onMouseUp = (ev) => {
      isResizing.current = false;
      setIsResizingState(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      const rightEdge = containerRect ? containerRect.right : document.documentElement.clientWidth;
      const finalWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, rightEdge - ev.clientX));
      setSidebarWidth(finalWidth);
      saveSidebarWidth(finalWidth);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [saveSidebarWidth]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const newNoteId = params.get('newNoteId');
    if (newNoteId) {
      handleSelectNote(newNoteId);
      setFocusTitleOnLoad(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['notes', user?.email],
    queryFn: () => user ? base44.entities.Note.filter({ created_by: user.email }, '-updated_date') : [],
    enabled: !!user
  });

  const selectedNote = notes.find(n => n.id === selectedNoteId);

  // حفظ الملاحظة المفتوحة في localStorage عند تغييرها
  const handleSelectNote = useCallback((id, openEditor = false) => {
    setSelectedNoteId(id);
    if (id) {
      localStorage.setItem('notes_last_selected_id', id);
      if (openEditor) setMobileView('editor');
    } else {
      localStorage.removeItem('notes_last_selected_id');
    }
  }, []);

  // Double-click: auto-fit sidebar to the longest note title
  const handleResizeDoubleClick = useCallback(() => {
    if (notes.length === 0) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.font = '500 13px Inter, -apple-system, sans-serif';
    let maxTextWidth = 0;
    notes.forEach(note => {
      // strip emoji prefix roughly (sidebar shows icon separately)
      const text = (note.title || 'بدون عنوان').trim();
      const w = ctx.measureText(text).width;
      if (w > maxTextWidth) maxTextWidth = w;
    });
    // padding: right outer(16) + icon(22) + expand-arrow(20) + gap(8) + left outer(16) + scrollbar(8) + hover-actions(52)
    const padding = 16 + 22 + 20 + 8 + 16 + 8 + 52;
    const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.ceil(maxTextWidth + padding)));
    setSidebarWidth(newWidth);
    saveSidebarWidth(newWidth);
  }, [notes, saveSidebarWidth]);

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Note.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notes'] })
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Note.create(data),
    onSuccess: (newNote) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      handleSelectNote(newNote.id);
      setFocusTitleOnLoad(true);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Note.delete(id),
    onSuccess: (_, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      if (selectedNoteId === deletedId) handleSelectNote(null);
    }
  });

  const handleCreate = (parentId = null) => {
    createMutation.mutate({
      title: '',
      icon: '📄',
      content: [],
      parent_id: parentId || null,
      order: notes.filter(n => n.parent_id === parentId).length
    });
  };

  const handleImport = async (importedNotes) => {
    // Topological sort: roots first, then children level by level
    const idMap = {};
    const sorted = [];
    let queue = importedNotes.filter(n => !n.original_parent_id);
    const remaining = importedNotes.filter(n => !!n.original_parent_id);

    while (queue.length > 0) {
      for (const n of queue) sorted.push(n);
      const processedIds = new Set(queue.map(n => n.original_id).filter(Boolean));
      queue = remaining.filter(n => processedIds.has(n.original_parent_id) && !sorted.includes(n));
    }
    // Any orphans (parent missing from export) go at the end as roots
    importedNotes.forEach(n => { if (!sorted.includes(n)) sorted.push(n); });

    let rootOrder = notes.filter(n => !n.parent_id).length;

    for (const n of sorted) {
      const isRoot = !n.original_parent_id || !idMap[n.original_parent_id];
      const newParentId = isRoot ? null : idMap[n.original_parent_id];
      const created = await base44.entities.Note.create({
        title: n.title || '',
        icon: n.icon || '📄',
        content: n.content || [],
        parent_id: newParentId,
        order: isRoot ? rootOrder++ : (n.order || 0),
        is_favorite: n.is_favorite || false,
      });
      if (n.original_id) idMap[n.original_id] = created.id;
    }

    queryClient.invalidateQueries({ queryKey: ['notes'] });
  };

  useEffect(() => {
    const handler = e => handleCreate(e.detail?.parentId || null);
    window.addEventListener('createSubPage', handler);
    return () => window.removeEventListener('createSubPage', handler);
  }, [notes]);

  const editorContent = (
    <div className="flex-1 overflow-y-auto min-w-0">
      {isLoading ? (
        <div className="flex items-center justify-center h-full">
          <div className="w-6 h-6 border-2 border-gray-200 border-t-indigo-500 rounded-full animate-spin" />
        </div>
      ) : selectedNote ? (
        <BlockEditor
          key={selectedNote.id}
          note={selectedNote}
          autoFocusTitle={focusTitleOnLoad}
          onTitleFocused={() => setFocusTitleOnLoad(false)}
          onUpdate={data => updateMutation.mutate({ id: selectedNote.id, data })}
        />
      ) : (
        <div className="flex flex-col items-center justify-center h-full select-none" dir="rtl">
          <div className="text-center max-w-xs">
            <div className="w-20 h-20 rounded-3xl bg-indigo-50 flex items-center justify-center mx-auto mb-5">
              <FileText className="w-10 h-10 text-indigo-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-800 mb-2">ابدأ كتابة ملاحظاتك</h3>
            <p className="text-sm text-gray-400 mb-6 leading-relaxed">
              أنشئ صفحات مرنة للكتابة والتخطيط. اضغط <kbd className="bg-gray-100 px-1.5 py-0.5 rounded text-xs font-mono">/</kbd> لإضافة عناصر متنوعة.
            </p>
            <button
              onClick={() => { handleCreate(null); setMobileView('editor'); }}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl font-medium text-sm transition-colors shadow-sm shadow-indigo-200"
            >
              <Plus className="w-4 h-4" />
              أنشئ صفحة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="flex overflow-hidden"
      style={{ height: 'calc(100vh - 4.5rem)', background: '#fff' }}
      dir="rtl"
    >
      {/* ── MOBILE LAYOUT ── */}
      <div className="md:hidden flex flex-col w-full h-full">
        {mobileView === 'sidebar' ? (
          <div className="flex flex-col h-full overflow-hidden">
            <NotesSidebar
              notes={notes}
              selectedId={selectedNoteId}
              onSelect={(id) => handleSelectNote(id, true)}
              onCreate={(parentId) => { handleCreate(parentId); setMobileView('editor'); }}
              onDelete={id => deleteMutation.mutate(id)}
              onUpdate={(id, data) => updateMutation.mutate({ id, data })}
              width={undefined}
              onImport={handleImport}
            />
          </div>
        ) : (
          <div className="flex flex-col h-full overflow-hidden">
            {/* Mobile editor header */}
            <div className="flex items-center gap-2 px-3 py-3 border-b bg-white shrink-0" dir="rtl">
              <button
                onClick={() => setMobileView('sidebar')}
                className="flex items-center gap-1 text-indigo-600 text-sm font-medium px-2 py-1 rounded-lg hover:bg-indigo-50 transition-colors"
              >
                <svg className="w-4 h-4 rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                القائمة
              </button>
              <span className="flex-1 text-sm font-semibold text-gray-700 truncate">
                {selectedNote?.title || 'ملاحظة جديدة'}
              </span>
            </div>
            {editorContent}
          </div>
        )}
      </div>

      {/* ── DESKTOP LAYOUT ── */}
      <div className="hidden md:flex w-full h-full overflow-hidden">
        {/* Sidebar with resizable width */}
        <div style={{ width: sidebarWidth, flexShrink: 0, position: 'relative', display: 'flex' }}>
          <NotesSidebar
            notes={notes}
            selectedId={selectedNoteId}
            onSelect={handleSelectNote}
            onCreate={handleCreate}
            onDelete={id => deleteMutation.mutate(id)}
            onUpdate={(id, data) => updateMutation.mutate({ id, data })}
            width={sidebarWidth}
            onImport={handleImport}
          />
          <ResizeHandle
            onMouseDown={handleResizeMouseDown}
            onDoubleClick={handleResizeDoubleClick}
            isResizing={isResizingState}
          />
        </div>
        {editorContent}
      </div>
    </div>
  );
}