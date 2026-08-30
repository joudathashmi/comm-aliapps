import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Search, Plus, Pencil, Trash2, FileSpreadsheet, FileUp } from 'lucide-react';
import * as XLSX from 'xlsx';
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

export default function CardTypesTab({ companies = [], hasCwPerm, allowedItems }) {
  const [types, setTypes] = useState([]);
  const [search, setSearch] = useState('');
  const [showPanel, setShowPanel] = useState(false);
  const [showBulkPanel, setShowBulkPanel] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', company_ids: [], card_number_min_length: '', card_number_max_length: '', cvv_min_length: '', cvv_max_length: '' });
  const [bulkText, setBulkText] = useState('');
  const [selected, setSelected] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const companiesMap = useMemo(() => Object.fromEntries(companies.map(c => [c.id, c.company_name])), [companies]);
  const canPerm = (key) => !hasCwPerm || hasCwPerm(key);

  const load = async () => {
    const data = await base44.entities.CardType.list();
    setTypes(data);
    setSelected([]);
  };

  // فلترة حسب الصلاحيات - تعمل فقط للمستخدمين غير الأدمن
  const displayedTypes = React.useMemo(() => {
    // allowedItems === undefined => أدمن => عرض الكل
    if (allowedItems === undefined) return types;
    // allowedItems هي مصفوفة من الصلاحيات => فلترة
    const allowedIds = new Set(allowedItems.map(i => i.id));
    return types.filter(t => allowedIds.has(t.id));
  }, [types, allowedItems]);

  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.name.trim() || form.company_ids.length === 0) return;
    const dataToSave = {
      ...form,
      card_number_min_length: form.card_number_min_length !== '' ? Number(form.card_number_min_length) : null,
      card_number_max_length: form.card_number_max_length !== '' ? Number(form.card_number_max_length) : null,
      cvv_min_length: form.cvv_min_length !== '' ? Number(form.cvv_min_length) : null,
      cvv_max_length: form.cvv_max_length !== '' ? Number(form.cvv_max_length) : null,
    };
    if (editing) await base44.entities.CardType.update(editing.id, dataToSave);
    else await base44.entities.CardType.create(dataToSave);
    setShowPanel(false); setEditing(null); setForm({ name: '', description: '', company_ids: [], card_number_min_length: '', card_number_max_length: '' }); load();
  };

  const bulkCreate = async () => {
    const names = bulkText.split('\n').map(s => s.trim()).filter(Boolean);
    await Promise.all(names.map(name => base44.entities.CardType.create({ name, company_ids: form.company_ids })));
    setShowBulkPanel(false); setBulkText(''); load();
  };

  const del = async (id) => { await base44.entities.CardType.delete(id); load(); };
  const delSelected = async () => { await Promise.all(selected.map(id => base44.entities.CardType.delete(id))); load(); };
  const confirmAndDelete = (id, name) => setConfirmDelete({ id, message: `هل أنت متأكد من حذف نوع البطاقة "${name}"؟` });
  const confirmAndDeleteSelected = () => setConfirmDelete({ bulk: true, message: `هل أنت متأكد من حذف ${selected.length} عنصر محدد؟` });

  const filtered = displayedTypes.filter(t => t.name.includes(search) || (t.description || '').includes(search));
  const allSelected = filtered.length > 0 && filtered.every(t => selected.includes(t.id));
  const toggleAll = () => setSelected(allSelected ? [] : filtered.map(t => t.id));
  const toggleOne = (id) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  const handleImportTypes = async (rows) => {
    const companiesData = await base44.entities.Company.list();
    const companyNameMap = Object.fromEntries(companiesData.map(c => [c.company_name, c.id]));
    await Promise.all(rows.map(row => {
      const companyIds = row['الشركة'] ? String(row['الشركة']).split(',').map(s => companyNameMap[s.trim()]).filter(Boolean) : [];
      return base44.entities.CardType.create({ name: row['الاسم'] || '', description: row['الوصف'] || '', company_ids: companyIds });
    }));
    load();
  };

  return (
    <div dir="rtl">
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {canPerm('card_wallet_types_add') && (
          <Button size="sm" onClick={() => { setEditing(null); setForm({ name: '', description: '', company_ids: [] }); setShowPanel(true); }}>
            <Plus className="w-4 h-4 ml-1" /> إضافة نوع جديد
          </Button>
        )}
        {canPerm('card_wallet_types_bulk_add') && (
          <Button size="sm" variant="outline" onClick={() => setShowBulkPanel(true)}>
            <Plus className="w-4 h-4 ml-1" /> إضافة دفعة واحدة
          </Button>
        )}
        {canPerm('card_wallet_types_import') && (
          <Button size="sm" variant="outline" onClick={() => setShowImport(true)} className="gap-1">
            <FileUp className="w-4 h-4" /> استيراد Excel
          </Button>
        )}
        {canPerm('card_wallet_types_export') && (
          <Button size="sm" variant="outline" onClick={() => exportToExcel(types.map(t => ({ 'الاسم': t.name, 'الوصف': t.description || '', 'الشركة': (Array.isArray(t.company_ids) ? t.company_ids : []).map(id => companiesMap[id]).filter(Boolean).join(', ') })), 'أنواع_البطاقات', [{ key: 'الاسم', label: 'الاسم' }, { key: 'الوصف', label: 'الوصف' }, { key: 'الشركة', label: 'الشركة' }])} className="gap-1">
            <FileSpreadsheet className="w-4 h-4" /> تصدير Excel
          </Button>
        )}
        {selected.length > 0 && canPerm('card_wallet_types_delete') && (
          <Button size="sm" variant="destructive" onClick={confirmAndDeleteSelected}>
            <Trash2 className="w-4 h-4 ml-1" /> حذف المحدد ({selected.length})
          </Button>
        )}
      </div>
      <div className="relative mb-3">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input placeholder="البحث..." value={search} onChange={e => setSearch(e.target.value)} className="pr-9 text-right" />
      </div>

      <ImportDialog open={showImport} onClose={() => setShowImport(false)} onImport={handleImportTypes} title="استيراد أنواع البطاقات"
        templateHeaders={['الاسم', 'الوصف', 'الشركة']}
        templateData={[{ 'الاسم': 'بطاقة بنكية', 'الوصف': '', 'الشركة': '' }]}
      />

      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm text-center">
          <thead className="table-header-bg">
            <tr>
              <th className="p-3 border-l w-10"><input type="checkbox" checked={allSelected} onChange={toggleAll} className="w-4 h-4 cursor-pointer" /></th>
              <th className="p-3 border-l">الاسم</th>
              <th className="p-3 border-l">الشركة</th>
              <th className="p-3 border-l">الوصف</th>
              <th className="p-3 border-l">حد أدنى رقم البطاقة</th>
              <th className="p-3 border-l">حد أعلى رقم البطاقة</th>
              <th className="p-3 border-l">حد أدنى CVV</th>
              <th className="p-3 border-l">حد أعلى CVV</th>
              <th className="p-3 w-24 sticky left-0 bg-inherit">الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && <tr><td colSpan={9} className="p-6 text-gray-400">لا توجد أنواع بطاقات معرفة.</td></tr>}
            {filtered.map(t => {
              const companyIds = Array.isArray(t.company_ids) ? t.company_ids : (t.company_id ? [t.company_id] : []);
              const isSel = selected.includes(t.id);
              return (
                <tr key={t.id} className={`border-t hover:bg-gray-50 ${isSel ? 'bg-teal-50' : ''}`}>
                  <td className="p-3 border-l"><input type="checkbox" checked={isSel} onChange={() => toggleOne(t.id)} className="w-4 h-4 cursor-pointer" /></td>
                  <td className="p-3 border-l">{t.name}</td>
                  <td className="p-3 border-l text-gray-600"><div className="flex flex-wrap gap-1 justify-center">{companyIds.map(cid => <Badge key={cid} variant="secondary">{companiesMap[cid]}</Badge>)}{companyIds.length === 0 && '-'}</div></td>
                  <td className="p-3 border-l text-gray-500">{t.description || '-'}</td>
                  <td className="p-3 border-l text-center">{t.card_number_min_length ?? '-'}</td>
                  <td className="p-3 border-l text-center">{t.card_number_max_length ?? '-'}</td>
                  <td className="p-3 border-l text-center">{t.cvv_min_length ?? '-'}</td>
                  <td className="p-3 border-l text-center">{t.cvv_max_length ?? '-'}</td>
                  <td className="p-3 sticky left-0 bg-white border-r">
                    <div className="flex items-center justify-center gap-1">
                      {canPerm('card_wallet_types_edit') && <Button size="icon" variant="ghost" onClick={() => { setEditing(t); setForm({ name: t.name, description: t.description || '', company_ids: companyIds, card_number_min_length: t.card_number_min_length ?? '', card_number_max_length: t.card_number_max_length ?? '', cvv_min_length: t.cvv_min_length ?? '', cvv_max_length: t.cvv_max_length ?? '' }); setShowPanel(true); }}><Pencil className="w-4 h-4" /></Button>}
                      {canPerm('card_wallet_types_delete') && <Button size="icon" variant="ghost" className="text-red-500" onClick={() => confirmAndDelete(t.id, t.name)}><Trash2 className="w-4 h-4" /></Button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ConfirmDeleteDialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)} onConfirm={() => confirmDelete?.bulk ? delSelected() : del(confirmDelete?.id)} message={confirmDelete?.message} />

      <SlidePanel open={showPanel} onClose={() => { setShowPanel(false); setEditing(null); }} title={editing ? 'تعديل نوع البطاقة' : 'إضافة نوع بطاقة جديد'}>
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium block mb-1">الشركات</label>
            <div className="space-y-2">{companies.map(c => (<label key={c.id} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={(form.company_ids || []).includes(c.id)} onChange={e => { if (e.target.checked) setForm(f => ({ ...f, company_ids: [...(f.company_ids || []), c.id] })); else setForm(f => ({ ...f, company_ids: (f.company_ids || []).filter(id => id !== c.id) })); }} className="w-4 h-4" /><span className="text-sm">{c.company_name}</span></label>))}</div>
          </div>
          <div><label className="text-sm font-medium block mb-1">اسم النوع</label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
          <div><label className="text-sm font-medium block mb-1">الوصف (اختياري)</label><Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-sm font-medium block mb-1">الحد الأدنى لأرقام البطاقة</label><Input type="number" min={1} max={30} value={form.card_number_min_length} onChange={e => setForm(f => ({ ...f, card_number_min_length: e.target.value }))} placeholder="مثال: 13" /></div>
            <div><label className="text-sm font-medium block mb-1">الحد الأعلى لأرقام البطاقة</label><Input type="number" min={1} max={30} value={form.card_number_max_length} onChange={e => setForm(f => ({ ...f, card_number_max_length: e.target.value }))} placeholder="مثال: 19" /></div>
            <div><label className="text-sm font-medium block mb-1">الحد الأدنى لأرقام CVV</label><Input type="number" min={1} max={10} value={form.cvv_min_length} onChange={e => setForm(f => ({ ...f, cvv_min_length: e.target.value }))} placeholder="مثال: 3" /></div>
            <div><label className="text-sm font-medium block mb-1">الحد الأعلى لأرقام CVV</label><Input type="number" min={1} max={10} value={form.cvv_max_length} onChange={e => setForm(f => ({ ...f, cvv_max_length: e.target.value }))} placeholder="مثال: 4" /></div>
          </div>
          <div className="flex gap-2 pt-2"><Button onClick={save}>حفظ</Button><Button variant="outline" onClick={() => { setShowPanel(false); setEditing(null); }}>إلغاء</Button></div>
        </div>
      </SlidePanel>

      <SlidePanel open={showBulkPanel} onClose={() => setShowBulkPanel(false)} title="إنشاء أنواع بطاقات متعددة">
        <div className="space-y-4">
          <div><label className="text-sm font-medium block mb-1">الشركات (للكل)</label><div className="space-y-2">{companies.map(c => (<label key={c.id} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={(form.company_ids || []).includes(c.id)} onChange={e => { if (e.target.checked) setForm(f => ({ ...f, company_ids: [...(f.company_ids || []), c.id] })); else setForm(f => ({ ...f, company_ids: (f.company_ids || []).filter(id => id !== c.id) })); }} className="w-4 h-4" /><span className="text-sm">{c.company_name}</span></label>))}</div></div>
          <p className="text-sm text-gray-500">أدخل أسماء الأنواع، كل اسم في سطر منفصل.</p>
          <Textarea value={bulkText} onChange={e => setBulkText(e.target.value)} rows={8} placeholder={'بطاقة هوية\nرخصة قيادة\nبطاقة بنكية'} />
          <div className="flex gap-2"><Button onClick={bulkCreate}>إنشاء ({bulkText.split('\n').filter(s => s.trim()).length})</Button><Button variant="outline" onClick={() => setShowBulkPanel(false)}>إلغاء</Button></div>
        </div>
      </SlidePanel>
    </div>
  );
}