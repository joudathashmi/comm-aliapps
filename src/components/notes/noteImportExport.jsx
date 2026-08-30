// ─── Export/Import utilities for Notes ───────────────────────────────────────

function htmlToText(html) {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.innerText || div.textContent || '';
}

function blockToMarkdown(block) {
  const text = htmlToText(block.content || '');
  switch (block.type) {
    case 'h1': return `# ${text}`;
    case 'h2': return `## ${text}`;
    case 'h3': return `### ${text}`;
    case 'bullet': return `- ${text}`;
    case 'numbered': return `1. ${text}`;
    case 'checkbox': return `- [${block.checked ? 'x' : ' '}] ${text}`;
    case 'quote': return `> ${text}`;
    case 'code': return `\`\`\`\n${text}\n\`\`\``;
    case 'divider': return `---`;
    case 'image': return block.content ? `![صورة](${block.content})` : '';
    case 'video': return block.content ? `[فيديو](${block.content})` : '';
    default: return text;
  }
}

export function exportNoteAsJSON(note) {
  const data = {
    exportVersion: 1,
    exportDate: new Date().toISOString(),
    note: {
      title: note.title || '',
      icon: note.icon || '📄',
      content: note.content || [],
    }
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${note.title || 'ملاحظة'}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportAllNotesAsJSON(notes, allNotes) {
  // When exporting a subset, also include all ancestor notes to preserve hierarchy
  let exportSet = [...notes];
  if (allNotes && allNotes.length > notes.length) {
    const exportIds = new Set(notes.map(n => n.id));
    // Walk up the parent chain for each note and include missing ancestors
    const addAncestors = (note) => {
      if (!note.parent_id) return;
      if (!exportIds.has(note.parent_id)) {
        const parent = allNotes.find(n => n.id === note.parent_id);
        if (parent) {
          exportIds.add(parent.id);
          exportSet.push(parent);
          addAncestors(parent);
        }
      }
    };
    notes.forEach(addAncestors);
  }

  const data = {
    exportVersion: 1,
    exportDate: new Date().toISOString(),
    notes: exportSet.map(n => ({
      id: n.id,
      title: n.title || '',
      icon: n.icon || '📄',
      content: n.content || [],
      parent_id: n.parent_id || null,
      order: n.order || 0,
      is_favorite: n.is_favorite || false,
    }))
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ملاحظاتي_${new Date().toLocaleDateString('ar')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportNoteAsMarkdown(note) {
  const lines = [];
  lines.push(`# ${note.title || 'بدون عنوان'}`);
  lines.push('');
  (note.content || []).forEach(block => {
    const md = blockToMarkdown(block);
    if (md !== '') lines.push(md);
    lines.push('');
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown; charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${note.title || 'ملاحظة'}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportAllNotesAsMarkdown(notes) {
  const lines = [];
  notes.forEach((note, idx) => {
    if (idx > 0) { lines.push(''); lines.push('---'); lines.push(''); }
    lines.push(`# ${note.title || 'بدون عنوان'}`);
    lines.push('');
    (note.content || []).forEach(block => {
      const md = blockToMarkdown(block);
      if (md !== '') lines.push(md);
      lines.push('');
    });
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown; charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ملاحظاتي_${new Date().toLocaleDateString('ar')}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function parseImportJSON(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (data.exportVersion !== 1) {
          reject(new Error('صيغة الملف غير مدعومة'));
          return;
        }
        if (data.note) {
          resolve([{ title: data.note.title, icon: data.note.icon, content: data.note.content }]);
        } else if (Array.isArray(data.notes)) {
          // Pass original_id and original_parent_id so the importer can rebuild hierarchy
          resolve(data.notes.map(n => ({
            original_id: n.id || null,
            original_parent_id: n.parent_id || null,
            title: n.title,
            icon: n.icon || '📄',
            content: n.content || [],
            order: n.order || 0,
            is_favorite: n.is_favorite || false,
          })));
        } else {
          reject(new Error('بنية الملف غير صحيحة'));
        }
      } catch {
        reject(new Error('خطأ في قراءة الملف'));
      }
    };
    reader.onerror = () => reject(new Error('خطأ في قراءة الملف'));
    reader.readAsText(file, 'utf-8');
  });
}