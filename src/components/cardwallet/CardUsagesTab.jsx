import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { base44 } from '@/api/base44Client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Search, Plus, Pencil, Trash2, FileSpreadsheet, FileUp, GripVertical } from 'lucide-react';
import * as XLSX from 'xlsx';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import SlidePanel from './SlidePanel';
import ImportDialog from './ImportDialog';
import ConfirmDeleteDialog from './ConfirmDeleteDialog';

function exportToExcel(data, filename, headers) {
  const ws = XLSX.utils.json_to_sheet(data.map(row => {
    const obj = {};
    headers.forEach(h => { obj[h.label] = row[h.key] ?? ''; });
    return obj;
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  XLSX.writeFile(wb, filename + '.xlsx');
}

export default function CardUsagesTab({ companies = [], hasCwPerm, allowedItems }) {
  const [usages, setUsages] = useState([]);
  const [search, setSearch] = useState('');
  const [showPanel, setShowPanel] = useState(false);
  const [showBulkPanel, setShowBulkPanel] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', company_ids: [] });
  const [bulkText, setBulkText] = useState('');
  const [selected, setSelected] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const saveOrderTimer = useRef(null);

  const companiesMap = useMemo(() => Object.fromEntries(companies.map(c => [c.id, c.company_name])), [companies]);
  const canPerm = (key) => !hasCwPerm || hasCwPerm(key);

  const load = async () => {
    let data = await base44.entities.CardUsage.list();
    data.sort((a, b) => (a.order ?? 999999) - (b.order ?? 999999));
    setUsages(data);
    setSelected([]);
  };

  const displayedUsages = React.useMemo(() => {
    if (allowedItems === undefined) return usages;
    const allowedIds = new Set(allowedItems.map(i => i.id));
    return usages.filter(u => allowedIds.has(u.id));
  }, [usages, allowedItems]);

  useEffect(() => { load(); }, []);

  const handleDragEnd = (result) => {
    if (!result.destination || result.destination.index === result.source.index) return;
    const reordered = Array.from(displayedUsages);
    const [moved] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, moved);
    // نحدث usages الكاملة مع الحفاظ على العناصر المخفية بالصلاحيات
    setUsages(prev => {
      const hiddenUsages = prev.filter(u => !displayedUsages.some(d => d.id === u.id));
      return [...reordered, ...hiddenUsages];
    });
    if (saveOrderTimer.current) clearTimeout(saveOrderTimer.current);
    saveOrderTimer.current = setTimeout(() => {
      base44.functions.invoke('saveCardUsageOrder', { orderedIds: reordered.map(u => u.id) }).catch(() => {});
    }, 800);
  };

  const save = async () => {
    if (!form.name.trim() || form.company_ids.length === 0) return;
    if (editing) await base44.entities.CardUsage.update(editing.id, form);
    else await base44.entities.CardUsage.create(form);
    setShowPanel(false); setEditing(null); setForm({ name: '', description: '', company_ids: [] }); load();
  };

  const bulkCreate = async () => {
    const names = bulkText.split('\n').map(s => s.trim()).filter(Boolean);
    await Promise.all(names.map(name => base44.entities.CardUsage.create({ name, company_ids: form.company_ids })));
    setShowBulkPanel(false); setBulkText(''); load();
  };

  const del = async (id) => { await base44.entities.CardUsage.delete(id); load(); };
  const delSelected = async () => { await Promise.all(selected.map(id => base44.entities.CardUsage.delete(id))); load(); };
  const confirmAndDelete = (id, name) => setConfirmDelete({ id, message: `هل أنت متأكد من حذف الاستخدام "${name}"؟` });
  const confirmAndDeleteSelected = () => setConfirmDelete({ bulk: true, message: `هل أنت متأكد من حذف ${selected.length} عنصر محدد؟` });

  const filtered = displayedUsages.filter(u => u.name.includes(search) || (u.description || '').includes(search));
  const allSelected = filtered.length > 0 && filtered.every(u => selected.includes(u.id));
  const toggleAll = () => setSelected(allSelected ? [] : filtered.map(u => u.id));
  const toggleOne = (id) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  const handleImport = async (rows) => {
    const companiesData = await base44.entities.Company.list();
    const companyNameMap = Object.fromEntries(companiesData.map(c => [c.company_name, c.id]));
    await Promise.all(rows.map(row => {
      const companyIds = row['الشركة'] ? String(row['الشركة']).split(',').map(s => companyNameMap[s.trim()]).filter(Boolean) : [];
      return base44.entities.CardUsage.create({ name: row['الاسم'] || '', description: row['الوصف'] || '', company_ids: companyIds });
    }));
    load();
  };

  return (
    <div dir="rtl">
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {canPerm('card_wallet_usages_add') && (
          <Button size="sm" onClick={() => { setEditing(null); setForm({ name: '', description: '', company_ids: [] }); setShowPanel(true); }}>
            <Plus className="w-4 h-4 ml-1" /> إضافة استخدام جديد
          </Button>
        )}
        {canPerm('card_wallet_usages_bulk_add') && (
          <Button size="sm" variant="outline" onClick={() => setShowBulkPanel(true)}>
            <Plus className="w-4 h-4 ml-1" /> إضافة دفعة واحدة
          </Button>
        )}
        {canPerm('card_wallet_usages_import') && (
          <Button size="sm" variant="outline" onClick={() => setShowImport(true)} className="gap-1">
            <FileUp className="w-4 h-4" /> استيراد Excel
          </Button>
        )}
        {canPerm('card_wallet_usages_export') && (
          <Button size="sm" variant="outline" onClick={() => exportToExcel(usages.map(u => ({ 'الاسم': u.name, 'الوصف': u.description || '', 'الشركة': (Array.isArray(u.company_ids) ? u.company_ids : []).map(id => companiesMap[id]).filter(Boolean).join(', ') })), 'استخدامات_البطاقات', [{ key: 'الاسم', label: 'الاسم' }, { key: 'الوصف', label: 'الوصف' }, { key: 'الشركة', label: 'الشركة' }])} className="gap-1">
            <FileSpreadsheet className="w-4 h-4" /> تصدير Excel
          </Button>
        )}
        {selected.length > 0 && canPerm('card_wallet_usages_delete') && (
          <Button size="sm" variant="destructive" onClick={confirmAndDeleteSelected}>
            <Trash2 className="w-4 h-4 ml-1" /> حذف المحدد ({selected.length})
          </Button>
        )}
      </div>
      <div className="relative mb-3">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input placeholder="البحث..." value={search} onChange={e => setSearch(e.target.value)} className="pr-9 text-right" />
      </div>

      <ImportDialog open={showImport} onClose={() => setShowImport(false)} onImport={handleImport} title="استيراد استخدامات البطاقات"
        templateHeaders={['الاسم', 'الوصف', 'الشركة']}
        templateData={[{ 'الاسم': 'اشتراكات', 'الوصف': '', 'الشركة': '' }]}
      />

      <div className="border rounded-lg overflow-hidden">
        <div className="grid text-sm font-medium table-header-bg" style={{ gridTemplateColumns: '2rem 2.5rem 1fr 1fr 1fr 6rem' }}>
          <div className="p-3 border-l"></div>
          <div className="p-3 border-l text-center"><input type="checkbox" checked={allSelected} onChange={toggleAll} className="w-4 h-4 cursor-pointer" /></div>
          <div className="p-3 border-l text-center">الاسم</div>
          <div className="p-3 border-l text-center">الشركة</div>
          <div className="p-3 border-l text-center">الوصف</div>
          <div className="p-3 text-center">الإجراءات</div>
        </div>

        <DragDropContext onDragEnd={handleDragEnd}>
          <Droppable droppableId="usages-list">
            {(provided) => (
              <div ref={provided.innerRef} {...provided.droppableProps}>
                {filtered.length === 0 && <div className="p-6 text-gray-400 text-center text-sm">لا توجد استخدامات بطاقات معرفة.</div>}
                {filtered.map((u, index) => {
                  const companyIds = Array.isArray(u.company_ids) ? u.company_ids : (u.company_id ? [u.company_id] : []);
                  const isSel = selected.includes(u.id);
                  return (
                    <Draggable key={u.id} draggableId={u.id} index={index}>
                      {(provided, snapshot) => {
                        const child = (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            className={`grid border-t text-sm items-center ${snapshot.isDragging ? 'bg-teal-100 shadow-2xl border border-teal-400 rounded opacity-100' : isSel ? 'bg-teal-50' : 'hover:bg-gray-50 bg-white'}`}
                            style={{ gridTemplateColumns: '2rem 2.5rem 1fr 1fr 1fr 6rem', ...provided.draggableProps.style }}
                          >
                            <div className="p-3 border-l text-gray-400 flex justify-center" {...provided.dragHandleProps}><GripVertical className="w-4 h-4 cursor-grab active:cursor-grabbing" /></div>
                            <div className="p-3 border-l flex justify-center"><input type="checkbox" checked={isSel} onChange={() => toggleOne(u.id)} className="w-4 h-4 cursor-pointer" /></div>
                            <div className="p-3 border-l text-center">{u.name}</div>
                            <div className="p-3 border-l text-center text-gray-600"><div className="flex flex-wrap gap-1 justify-center">{companyIds.map(cid => <Badge key={cid} variant="secondary">{companiesMap[cid]}</Badge>)}{companyIds.length === 0 && '-'}</div></div>
                            <div className="p-3 border-l text-center text-gray-500">{u.description || '-'}</div>
                            <div className="p-3 flex items-center justify-center gap-1">
                              {canPerm('card_wallet_usages_edit') && <Button size="icon" variant="ghost" onClick={() => { setEditing(u); setForm({ name: u.name, description: u.description || '', company_ids: companyIds }); setShowPanel(true); }}><Pencil className="w-4 h-4" /></Button>}
                              {canPerm('card_wallet_usages_delete') && <Button size="icon" variant="ghost" className="text-red-500" onClick={() => confirmAndDelete(u.id, u.name)}><Trash2 className="w-4 h-4" /></Button>}
                            </div>
                          </div>
                        );
                        return snapshot.isDragging ? createPortal(child, document.body) : child;
                      }}
                    </Draggable>
                  );
                })}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      </div>

      <ConfirmDeleteDialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)} onConfirm={() => confirmDelete?.bulk ? delSelected() : del(confirmDelete?.id)} message={confirmDelete?.message} />

      <SlidePanel open={showPanel} onClose={() => { setShowPanel(false); setEditing(null); }} title={editing ? 'تعديل الاستخدام' : 'إضافة استخدام بطاقة جديد'}>
        <div className="space-y-4">
          <div><label className="text-sm font-medium block mb-1">الشركات</label><div className="space-y-2">{companies.map(c => (<label key={c.id} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={(form.company_ids || []).includes(c.id)} onChange={e => { if (e.target.checked) setForm(f => ({ ...f, company_ids: [...(f.company_ids || []), c.id] })); else setForm(f => ({ ...f, company_ids: (f.company_ids || []).filter(id => id !== c.id) })); }} className="w-4 h-4" /><span className="text-sm">{c.company_name}</span></label>))}</div></div>
          <div><label className="text-sm font-medium block mb-1">اسم الاستخدام</label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
          <div><label className="text-sm font-medium block mb-1">الوصف (اختياري)</label><Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
          <div className="flex gap-2 pt-2"><Button onClick={save}>حفظ</Button><Button variant="outline" onClick={() => { setShowPanel(false); setEditing(null); }}>إلغاء</Button></div>
        </div>
      </SlidePanel>

      <SlidePanel open={showBulkPanel} onClose={() => setShowBulkPanel(false)} title="إنشاء استخدامات بطاقات متعددة">
        <div className="space-y-4">
          <div><label className="text-sm font-medium block mb-1">الشركات (للكل)</label><div className="space-y-2">{companies.map(c => (<label key={c.id} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={(form.company_ids || []).includes(c.id)} onChange={e => { if (e.target.checked) setForm(f => ({ ...f, company_ids: [...(f.company_ids || []), c.id] })); else setForm(f => ({ ...f, company_ids: (f.company_ids || []).filter(id => id !== c.id) })); }} className="w-4 h-4" /><span className="text-sm">{c.company_name}</span></label>))}</div></div>
          <p className="text-sm text-gray-500">أدخل أسماء الاستخدامات، كل اسم في سطر منفصل.</p>
          <Textarea value={bulkText} onChange={e => setBulkText(e.target.value)} rows={8} placeholder={'اشتراكات\nإعلانات جوجل\nمصاريف سفر'} />
          <div className="flex gap-2"><Button onClick={bulkCreate}>إنشاء ({bulkText.split('\n').filter(s => s.trim()).length})</Button><Button variant="outline" onClick={() => setShowBulkPanel(false)}>إلغاء</Button></div>
        </div>
      </SlidePanel>
    </div>
  );
}