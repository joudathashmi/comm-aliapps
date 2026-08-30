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

export default function CardCategoriesTab({ companies = [], hasCwPerm, allowedItems }) {
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [showPanel, setShowPanel] = useState(false);
  const [showBulkPanel, setShowBulkPanel] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', name_en: '', description: '', company_ids: [] });
  const [bulkText, setBulkText] = useState('');
  const [selected, setSelected] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const companiesMap = useMemo(() => Object.fromEntries(companies.map(c => [c.id, c.company_name])), [companies]);
  const canPerm = (key) => !hasCwPerm || hasCwPerm(key);

  const load = async () => {
    const data = await base44.entities.CardCategory.list();
    setCategories(data);
    setSelected([]);
  };

  const displayedCategories = React.useMemo(() => {
    if (allowedItems === undefined) return categories;
    const allowedIds = new Set(allowedItems.map(i => i.id));
    return categories.filter(c => allowedIds.has(c.id));
  }, [categories, allowedItems]);

  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.name.trim()) return;
    if (editing) await base44.entities.CardCategory.update(editing.id, form);
    else await base44.entities.CardCategory.create(form);
    setShowPanel(false); setEditing(null); setForm({ name: '', name_en: '', description: '', company_ids: [] }); load();
  };

  const bulkCreate = async () => {
    const lines = bulkText.split('\n').map(s => s.trim()).filter(Boolean);
    await Promise.all(lines.map(line => {
      const [name, name_en] = line.split('|').map(s => s.trim());
      return base44.entities.CardCategory.create({ name, name_en: name_en || '', company_ids: form.company_ids });
    }));
    setShowBulkPanel(false); setBulkText(''); load();
  };

  const del = async (id) => { await base44.entities.CardCategory.delete(id); load(); };
  const delSelected = async () => { await Promise.all(selected.map(id => base44.entities.CardCategory.delete(id))); load(); };
  const confirmAndDelete = (id, name) => setConfirmDelete({ id, message: `هل أنت متأكد من حذف التصنيف "${name}"؟` });
  const confirmAndDeleteSelected = () => setConfirmDelete({ bulk: true, message: `هل أنت متأكد من حذف ${selected.length} عنصر محدد؟` });

  const filtered = displayedCategories.filter(c => c.name.includes(search) || (c.name_en || '').toLowerCase().includes(search.toLowerCase()) || (c.description || '').includes(search));
  const allSelected = filtered.length > 0 && filtered.every(c => selected.includes(c.id));
  const toggleAll = () => setSelected(allSelected ? [] : filtered.map(c => c.id));
  const toggleOne = (id) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  const handleImport = async (rows) => {
    const companiesData = await base44.entities.Company.list();
    const companyNameMap = Object.fromEntries(companiesData.map(c => [c.company_name, c.id]));
    await Promise.all(rows.map(row => {
      const companyIds = row['الشركة'] ? String(row['الشركة']).split(',').map(s => companyNameMap[s.trim()]).filter(Boolean) : [];
      return base44.entities.CardCategory.create({ name: row['الاسم بالعربية'] || '', name_en: row['الاسم بالإنجليزية'] || '', description: row['الوصف'] || '', company_ids: companyIds });
    }));
    load();
  };

  return (
    <div dir="rtl">
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {canPerm('card_wallet_categories_add') && (
          <Button size="sm" onClick={() => { setEditing(null); setForm({ name: '', name_en: '', description: '', company_ids: [] }); setShowPanel(true); }}>
            <Plus className="w-4 h-4 ml-1" /> إضافة تصنيف جديد
          </Button>
        )}
        {canPerm('card_wallet_categories_bulk_add') && (
          <Button size="sm" variant="outline" onClick={() => setShowBulkPanel(true)}>
            <Plus className="w-4 h-4 ml-1" /> إضافة دفعة واحدة
          </Button>
        )}
        {canPerm('card_wallet_categories_import') && (
          <Button size="sm" variant="outline" onClick={() => setShowImport(true)} className="gap-1">
            <FileUp className="w-4 h-4" /> استيراد Excel
          </Button>
        )}
        {canPerm('card_wallet_categories_export') && (
          <Button size="sm" variant="outline" onClick={() => exportToExcel(categories.map(c => ({ 'الاسم بالعربية': c.name, 'الاسم بالإنجليزية': c.name_en || '', 'الوصف': c.description || '', 'الشركة': (c.company_ids || []).map(id => companiesMap[id]).filter(Boolean).join(', ') })), 'تصنيفات_البطاقات', [{ key: 'الاسم بالعربية', label: 'الاسم بالعربية' }, { key: 'الاسم بالإنجليزية', label: 'الاسم بالإنجليزية' }, { key: 'الوصف', label: 'الوصف' }, { key: 'الشركة', label: 'الشركة' }])} className="gap-1">
            <FileSpreadsheet className="w-4 h-4" /> تصدير Excel
          </Button>
        )}
        {selected.length > 0 && canPerm('card_wallet_categories_delete') && (
          <Button size="sm" variant="destructive" onClick={confirmAndDeleteSelected}>
            <Trash2 className="w-4 h-4 ml-1" /> حذف المحدد ({selected.length})
          </Button>
        )}
      </div>
      <div className="relative mb-3">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input placeholder="البحث..." value={search} onChange={e => setSearch(e.target.value)} className="pr-9 text-right" />
      </div>

      <ImportDialog open={showImport} onClose={() => setShowImport(false)} onImport={handleImport} title="استيراد تصنيفات البطاقات"
        templateHeaders={['الاسم بالعربية', 'الاسم بالإنجليزية', 'الوصف', 'الشركة']}
        templateData={[{ 'الاسم بالعربية': 'بطاقة ائتمانية', 'الاسم بالإنجليزية': 'Credit Card', 'الوصف': '', 'الشركة': '' }]}
      />

      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm text-center">
          <thead className="table-header-bg">
            <tr>
              <th className="p-3 border-l w-10"><input type="checkbox" checked={allSelected} onChange={toggleAll} className="w-4 h-4 cursor-pointer" /></th>
              <th className="p-3 border-l">الاسم بالعربية</th>
              <th className="p-3 border-l">الاسم بالإنجليزية</th>
              <th className="p-3 border-l">الشركة</th>
              <th className="p-3 border-l">الوصف</th>
              <th className="p-3 w-24 sticky left-0 bg-inherit">الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && <tr><td colSpan={6} className="p-6 text-gray-400">لا توجد تصنيفات بطاقات معرفة.</td></tr>}
            {filtered.map(cat => {
              const companyIds = Array.isArray(cat.company_ids) ? cat.company_ids : [];
              const isSel = selected.includes(cat.id);
              return (
                <tr key={cat.id} className={`border-t hover:bg-gray-50 ${isSel ? 'bg-teal-50' : ''}`}>
                  <td className="p-3 border-l"><input type="checkbox" checked={isSel} onChange={() => toggleOne(cat.id)} className="w-4 h-4 cursor-pointer" /></td>
                  <td className="p-3 border-l font-medium">{cat.name}</td>
                  <td className="p-3 border-l text-gray-500">{cat.name_en || '-'}</td>
                  <td className="p-3 border-l text-gray-600"><div className="flex flex-wrap gap-1 justify-center">{companyIds.map(cid => <Badge key={cid} variant="secondary">{companiesMap[cid]}</Badge>)}{companyIds.length === 0 && <span className="text-gray-400">الكل</span>}</div></td>
                  <td className="p-3 border-l text-gray-500">{cat.description || '-'}</td>
                  <td className="p-3 sticky left-0 bg-white border-r">
                    <div className="flex items-center justify-center gap-1">
                      {canPerm('card_wallet_categories_edit') && <Button size="icon" variant="ghost" onClick={() => { setEditing(cat); setForm({ name: cat.name, name_en: cat.name_en || '', description: cat.description || '', company_ids: companyIds }); setShowPanel(true); }}><Pencil className="w-4 h-4" /></Button>}
                      {canPerm('card_wallet_categories_delete') && <Button size="icon" variant="ghost" className="text-red-500" onClick={() => confirmAndDelete(cat.id, cat.name)}><Trash2 className="w-4 h-4" /></Button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ConfirmDeleteDialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)} onConfirm={() => confirmDelete?.bulk ? delSelected() : del(confirmDelete?.id)} message={confirmDelete?.message} />

      <SlidePanel open={showPanel} onClose={() => { setShowPanel(false); setEditing(null); }} title={editing ? 'تعديل التصنيف' : 'إضافة تصنيف بطاقة جديد'}>
        <div className="space-y-4">
          <div><label className="text-sm font-medium block mb-1">الشركات <span className="text-gray-400 text-xs font-normal">(اتركه فارغاً للكل)</span></label><div className="space-y-2">{companies.map(c => (<label key={c.id} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={(form.company_ids || []).includes(c.id)} onChange={e => { if (e.target.checked) setForm(f => ({ ...f, company_ids: [...(f.company_ids || []), c.id] })); else setForm(f => ({ ...f, company_ids: (f.company_ids || []).filter(id => id !== c.id) })); }} className="w-4 h-4" /><span className="text-sm">{c.company_name}</span></label>))}</div></div>
          <div><label className="text-sm font-medium block mb-1">الاسم بالعربية</label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="مثال: بطاقة ائتمانية" /></div>
          <div><label className="text-sm font-medium block mb-1">الاسم بالإنجليزية (اختياري)</label><Input value={form.name_en} onChange={e => setForm(f => ({ ...f, name_en: e.target.value }))} placeholder="مثال: Credit Card" dir="ltr" /></div>
          <div><label className="text-sm font-medium block mb-1">الوصف (اختياري)</label><Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
          <div className="flex gap-2 pt-2"><Button onClick={save}>حفظ</Button><Button variant="outline" onClick={() => { setShowPanel(false); setEditing(null); }}>إلغاء</Button></div>
        </div>
      </SlidePanel>

      <SlidePanel open={showBulkPanel} onClose={() => setShowBulkPanel(false)} title="إنشاء تصنيفات متعددة">
        <div className="space-y-4">
          <div><label className="text-sm font-medium block mb-1">الشركات (للكل)</label><div className="space-y-2">{companies.map(c => (<label key={c.id} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={(form.company_ids || []).includes(c.id)} onChange={e => { if (e.target.checked) setForm(f => ({ ...f, company_ids: [...(f.company_ids || []), c.id] })); else setForm(f => ({ ...f, company_ids: (f.company_ids || []).filter(id => id !== c.id) })); }} className="w-4 h-4" /><span className="text-sm">{c.company_name}</span></label>))}</div></div>
          <p className="text-sm text-gray-500">أدخل كل تصنيف في سطر. يمكن إضافة الاسم الإنجليزي بفاصل | مثال: <span dir="ltr" className="font-mono">بطاقة ائتمانية | Credit Card</span></p>
          <Textarea value={bulkText} onChange={e => setBulkText(e.target.value)} rows={8} placeholder={'بطاقة ائتمانية | Credit Card\nبطاقة خصم مباشر | Debit Card'} />
          <div className="flex gap-2"><Button onClick={bulkCreate}>إنشاء ({bulkText.split('\n').filter(s => s.trim()).length})</Button><Button variant="outline" onClick={() => setShowBulkPanel(false)}>إلغاء</Button></div>
        </div>
      </SlidePanel>
    </div>
  );
}