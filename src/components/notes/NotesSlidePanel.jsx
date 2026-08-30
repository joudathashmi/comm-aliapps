import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import NotesSidebar from './NotesSidebar.jsx';
import BlockEditor from './BlockEditor.jsx';
import { Plus, FileText, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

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
      <div style={{
        width: active ? 3 : 2,
        height: '100%',
        background: active ? '#6366f1' : '#e5e7eb',
        transition: 'background 0.15s, width 0.15s',
        borderRadius: 2,
      }} />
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
          <div key={i} style={{ width: 3, height: 3, borderRadius: '50%', background: '#6366f1' }} />
        ))}
      </div>
    </div>
  );
}

export default function NotesSlidePanel({ open, onOpenChange, user }) {
  const [selectedNoteId, setSelectedNoteId] = useState(() => {
    return localStorage.getItem('notes_last_selected_id') || null;
  });
  const [focusTitleOnLoad, setFocusTitleOnLoad] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [isResizingState, setIsResizingState] = useState(false);
  const isResizing = useRef(false);
  const saveTimer = useRef(null);
  const containerRef = useRef(null);
  const queryClient = useQueryClient();

  // الاستماع لحدث فتح ملاحظة محددة (من right-click السريع)
  React.useEffect(() => {
    const handler = (e) => {
      const { id, focusTitle } = e.detail || {};
      if (id) {
        handleSelectNote(id);
        if (focusTitle) setFocusTitleOnLoad(true);
        queryClient.invalidateQueries({ queryKey: ['notes-panel'] });
      }
    };
    window.addEventListener('openNoteById', handler);
    return () => window.removeEventListener('openNoteById', handler);
  }, []);

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['notes-panel', user?.email],
    queryFn: () => user ? base44.entities.Note.filter({ created_by: user.email }, '-updated_date') : [],
    enabled: !!user && open,
  });

  // Load saved sidebar width from user data when panel opens
  React.useEffect(() => {
    if (open && user?.notes_sidebar_width) {
      const w = user.notes_sidebar_width;
      if (w >= MIN_WIDTH && w <= MAX_WIDTH) setSidebarWidth(w);
    }
  }, [open]);

  const saveSidebarWidth = useCallback((width) => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      base44.auth.updateMe({ notes_sidebar_width: width }).catch(() => {});
    }, 600);
  }, []);

  const handleResizeMouseDown = useCallback((e) => {
    e.preventDefault();
    isResizing.current = true;
    setIsResizingState(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const containerRect = containerRef.current?.getBoundingClientRect();

    const onMouseMove = (ev) => {
      if (!isResizing.current) return;
      // RTL: sidebar is on the right side of the panel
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

  const handleResizeDoubleClick = useCallback(() => {
    if (notes.length === 0) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.font = '500 13px Inter, -apple-system, sans-serif';
    let maxTextWidth = 0;
    notes.forEach(note => {
      const text = (note.title || 'بدون عنوان').trim();
      const w = ctx.measureText(text).width;
      if (w > maxTextWidth) maxTextWidth = w;
    });
    const padding = 16 + 22 + 20 + 8 + 16 + 8 + 52;
    const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.ceil(maxTextWidth + padding)));
    setSidebarWidth(newWidth);
    saveSidebarWidth(newWidth);
  }, [notes, saveSidebarWidth]);

  const selectedNote = notes.find(n => n.id === selectedNoteId);

  const handleSelectNote = useCallback((id) => {
    setSelectedNoteId(id);
    if (id) localStorage.setItem('notes_last_selected_id', id);
    else localStorage.removeItem('notes_last_selected_id');
  }, []);

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Note.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notes-panel'] }),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Note.create(data),
    onSuccess: (newNote) => {
      queryClient.invalidateQueries({ queryKey: ['notes-panel'] });
      handleSelectNote(newNote.id);
      setFocusTitleOnLoad(true);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Note.delete(id),
    onSuccess: (_, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['notes-panel'] });
      if (selectedNoteId === deletedId) handleSelectNote(null);
    },
  });

  const handleCreate = (parentId = null) => {
    createMutation.mutate({
      title: '',
      icon: '📄',
      content: [],
      parent_id: parentId || null,
      order: notes.filter(n => n.parent_id === parentId).length,
    });
  };

  const handleImport = async (importedNotes) => {
    for (let i = 0; i < importedNotes.length; i++) {
      const n = importedNotes[i];
      await base44.entities.Note.create({
        title: n.title || '',
        icon: n.icon || '📄',
        content: n.content || [],
        parent_id: null,
        order: notes.length + i,
        is_favorite: n.is_favorite || false,
      });
    }
    queryClient.invalidateQueries({ queryKey: ['notes-panel'] });
  };

  // Mobile: track whether we're showing the sidebar or the editor
  const [mobileView, setMobileView] = useState('sidebar'); // 'sidebar' | 'editor'

  // When a note is selected on mobile, switch to editor view
  const handleSelectNoteMobile = useCallback((id) => {
    handleSelectNote(id);
    setMobileView('editor');
  }, [handleSelectNote]);

  // When panel closes, reset mobile view
  useEffect(() => {
    if (!open) setMobileView('sidebar');
  }, [open]);

  const editorContent = (
    <div className="flex-1 overflow-y-auto min-w-0 bg-white">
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
            <div className="w-16 h-16 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-indigo-400" />
            </div>
            <h3 className="text-lg font-bold text-gray-800 mb-2">اختر ملاحظة أو أنشئ جديدة</h3>
            <p className="text-sm text-gray-400 mb-5 leading-relaxed">
              اضغط <kbd className="bg-gray-100 px-1.5 py-0.5 rounded text-xs font-mono">/</kbd> لإضافة عناصر متنوعة.
            </p>
            <button
              onClick={() => handleCreate(null)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl font-medium text-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              صفحة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="p-0 overflow-hidden flex flex-col [&>button]:hidden"
        style={{ width: '97vw', maxWidth: '97vw' }}
      >
        {/* ── MOBILE LAYOUT ── */}
        <div className="md:hidden flex flex-col h-full">
          {mobileView === 'sidebar' ? (
            <>
              {/* Mobile Sidebar Header */}
              <div className="flex items-center justify-between px-4 border-b bg-white shrink-0" dir="rtl"
                style={{ paddingTop: 'max(env(safe-area-inset-top, 44px), 44px)', paddingBottom: '12px' }}>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onOpenChange(false)}
                    className="flex items-center justify-center w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-700 transition-colors border border-gray-200"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                  <div className="w-7 h-7 rounded-lg bg-indigo-500 flex items-center justify-center">
                    <FileText className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-semibold text-gray-800">ملاحظاتي</span>
                </div>
                <Link
                  to={createPageUrl('Notes')}
                  onClick={() => onOpenChange(false)}
                  className="flex items-center gap-1.5 text-xs text-indigo-600 font-medium px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  فتح كاملاً
                </Link>
              </div>
              {/* Full-width sidebar */}
              <div className="flex-1 overflow-hidden">
                <NotesSidebar
                  notes={notes}
                  selectedId={selectedNoteId}
                  onSelect={handleSelectNoteMobile}
                  onCreate={(parentId) => { handleCreate(parentId); setMobileView('editor'); }}
                  onDelete={id => deleteMutation.mutate(id)}
                  onUpdate={(id, data) => updateMutation.mutate({ id, data })}
                  width={undefined}
                  onImport={handleImport}
                />
              </div>
            </>
          ) : (
            <>
              {/* Mobile Editor Header with back button */}
              <div className="flex items-center px-3 border-b bg-white shrink-0 gap-3" dir="rtl"
                style={{ paddingTop: 'max(env(safe-area-inset-top, 44px), 44px)', paddingBottom: '12px' }}>
                <button
                  onClick={() => setMobileView('sidebar')}
                  className="flex items-center gap-1.5 text-indigo-600 text-sm font-medium px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 transition-colors shrink-0"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  القائمة
                </button>
                <span className="text-sm font-semibold text-gray-800 truncate">
                  {selectedNote?.icon && !selectedNote.icon.startsWith('img:') && !selectedNote.icon.startsWith('🏳️:')
                    ? <span className="ml-1">{selectedNote.icon}</span>
                    : null}
                  {selectedNote?.title || 'ملاحظة جديدة'}
                </span>
              </div>
              {editorContent}
            </>
          )}
        </div>

        {/* ── DESKTOP LAYOUT ── */}
        <div className="hidden md:flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b bg-white shrink-0 pr-12" dir="rtl">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-500" />
              <span className="font-semibold text-gray-800">ملاحظاتي</span>
            </div>
            <Link
              to={createPageUrl('Notes')}
              onClick={() => onOpenChange(false)}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-indigo-600 transition-colors px-2 py-1 rounded-lg hover:bg-indigo-50"
              title="فتح في صفحة كاملة"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              فتح كاملاً
            </Link>
          </div>

          {/* Body */}
          <div ref={containerRef} className="flex flex-1 overflow-hidden" dir="rtl">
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
      </SheetContent>
    </Sheet>
  );
}