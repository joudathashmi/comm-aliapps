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

export default function CardIssuersTab({ companies = [], hasCwPerm, allowedItems }) {
  const [issuers, setIssuers] = useState([]);
  const [search, setSearch] = useState('');
  const [showPanel, setShowPanel] = useState(false);
  const [showBulkPanel, setShowBulkPanel] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', company_ids: [] });
  const [bulkText, setBulkText] = useState('');
  const [selected, setSelected] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const companiesMap = useMemo(() => Object.fromEntries(companies.map(c => [c.id, c.company_name])), [companies]);
  const canPerm = (key) => !hasCwPerm || hasCwPerm(key);

  const load = async () => {
    const data = await base44.entities.CardIssuer.list();
    setIssuers(data);
    setSelected([]);
  };

  const displayedIssuers = React.useMemo(() => {
    if (allowedItems === undefined) return issuers;
    const allowedIds = new Set(allowedItems.map(i => i.id));
    return issuers.filter(i => allowedIds.has(i.id));
  }, [issuers, allowedItems]);

  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.name.trim() || form.company_ids.length === 0) return;
    if (editing) await base44.entities.CardIssuer.update(editing.id, form);
    else await base44.entities.CardIssuer.create(form);
    setShowPanel(false); setEditing(null); setForm({ name: '', description: '', company_ids: [] }); load();
  };

  const bulkCreate = async () => {
    const names = bulkText.split('\n').map(s => s.trim()).filter(Boolean);
    await Promise.all(names.map(name => base44.entities.CardIssuer.create({ name, company_ids: form.company_ids })));
    setShowBulkPanel(false); setBulkText(''); load();
  };

  const del = async (id) => { await base44.entities.CardIssuer.delete(id); load(); };
  const delSelected = async () => { await Promise.all(selected.map(id => base44.entities.CardIssuer.delete(id))); load(); };
  const confirmAndDelete = (id, name) => setConfirmDelete({ id, message: `هل أنت متأكد من حذف الجهة المصدرة "${name}"؟` });
  const confirmAndDeleteSelected = () => setConfirmDelete({ bulk: true, message: `هل أنت متأكد من حذف ${selected.length} عنصر محدد؟` });

  const filtered = displayedIssuers.filter(i => i.name.includes(search) || (i.description || '').includes(search));
  const allSelected = filtered.length > 0 && filtered.every(i => selected.includes(i.id));
  const toggleAll = () => setSelected(allSelected ? [] : filtered.map(i => i.id));
  const toggleOne = (id) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  const handleImport = async (rows) => {
    const companiesData = await base44.entities.Company.list();
    const companyNameMap = Object.fromEntries(companiesData.map(c => [c.company_name, c.id]));
    await Promise.all(rows.map(row => {
      const companyIds = row['الشركة'] ? String(row['الشركة']).split(',').map(s => companyNameMap[s.trim()]).filter(Boolean) : [];
      return base44.entities.CardIssuer.create({ name: row['الاسم'] || '', description: row['الوصف'] || '', company_ids: companyIds });
    }));
    load();
  };

  return (
    <div dir="rtl">
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {canPerm('card_wallet_issuers_add') && (
          <Button size="sm" onClick={() => { setEditing(null); setForm({ name: '', description: '', company_ids: [] }); setShowPanel(true); }}>
            <Plus className="w-4 h-4 ml-1" /> إضافة جهة مصدرة
          </Button>
        )}
        {canPerm('card_wallet_issuers_bulk_add') && (
          <Button size="sm" variant="outline" onClick={() => setShowBulkPanel(true)}>
            <Plus className="w-4 h-4 ml-1" /> إضافة دفعة واحدة
          </Button>
        )}
        {canPerm('card_wallet_issuers_import') && (
          <Button size="sm" variant="outline" onClick={() => setShowImport(true)} className="gap-1">
            <FileUp className="w-4 h-4" /> استيراد Excel
          </Button>
        )}
        {canPerm('card_wallet_issuers_export') && (
          <Button size="sm" variant="outline" onClick={() => exportToExcel(issuers.map(i => ({ 'الاسم': i.name, 'الوصف': i.description || '', 'الشركة': (Array.isArray(i.company_ids) ? i.company_ids : []).map(id => companiesMap[id]).filter(Boolean).join(', ') })), 'الجهات_المصدرة', [{ key: 'الاسم', label: 'الاسم' }, { key: 'الوصف', label: 'الوصف' }, { key: 'الشركة', label: 'الشركة' }])} className="gap-1">
            <FileSpreadsheet className="w-4 h-4" /> تصدير Excel
          </Button>
        )}
        {selected.length > 0 && canPerm('card_wallet_issuers_delete') && (
          <Button size="sm" variant="destructive" onClick={confirmAndDeleteSelected}>
            <Trash2 className="w-4 h-4 ml-1" /> حذف المحدد ({selected.length})
          </Button>
        )}
      </div>
      <div className="relative mb-3">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input placeholder="البحث..." value={search} onChange={e => setSearch(e.target.value)} className="pr-9 text-right" />
      </div>

      <ImportDialog open={showImport} onClose={() => setShowImport(false)} onImport={handleImport} title="استيراد الجهات المصدرة"
        templateHeaders={['الاسم', 'الوصف', 'الشركة']}
        templateData={[{ 'الاسم': 'بنك الراجحي', 'الوصف': '', 'الشركة': '' }]}
      />

      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm text-center">
          <thead className="table-header-bg">
            <tr>
              <th className="p-3 border-l w-10"><input type="checkbox" checked={allSelected} onChange={toggleAll} className="w-4 h-4 cursor-pointer" /></th>
              <th className="p-3 border-l">الاسم</th>
              <th className="p-3 border-l">الشركة</th>
              <th className="p-3 border-l">الوصف</th>
              <th className="p-3 w-24 sticky left-0 bg-inherit">الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && <tr><td colSpan={5} className="p-6 text-gray-400">لا توجد جهات مصدرة معرفة.</td></tr>}
            {filtered.map(item => {
              const companyIds = Array.isArray(item.company_ids) ? item.company_ids : (item.company_id ? [item.company_id] : []);
              const isSel = selected.includes(item.id);
              return (
                <tr key={item.id} className={`border-t hover:bg-gray-50 ${isSel ? 'bg-teal-50' : ''}`}>
                  <td className="p-3 border-l"><input type="checkbox" checked={isSel} onChange={() => toggleOne(item.id)} className="w-4 h-4 cursor-pointer" /></td>
                  <td className="p-3 border-l">{item.name}</td>
                  <td className="p-3 border-l text-gray-600"><div className="flex flex-wrap gap-1 justify-center">{companyIds.map(cid => <Badge key={cid} variant="secondary">{companiesMap[cid]}</Badge>)}{companyIds.length === 0 && '-'}</div></td>
                  <td className="p-3 border-l text-gray-500">{item.description || '-'}</td>
                  <td className="p-3 sticky left-0 bg-white border-r">
                    <div className="flex items-center justify-center gap-1">
                      {canPerm('card_wallet_issuers_edit') && <Button size="icon" variant="ghost" onClick={() => { setEditing(item); setForm({ name: item.name, description: item.description || '', company_ids: companyIds }); setShowPanel(true); }}><Pencil className="w-4 h-4" /></Button>}
                      {canPerm('card_wallet_issuers_delete') && <Button size="icon" variant="ghost" className="text-red-500" onClick={() => confirmAndDelete(item.id, item.name)}><Trash2 className="w-4 h-4" /></Button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ConfirmDeleteDialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)} onConfirm={() => confirmDelete?.bulk ? delSelected() : del(confirmDelete?.id)} message={confirmDelete?.message} />

      <SlidePanel open={showPanel} onClose={() => { setShowPanel(false); setEditing(null); }} title={editing ? 'تعديل الجهة المصدرة' : 'إضافة جهة مصدرة جديدة'}>
        <div className="space-y-4">
          <div><label className="text-sm font-medium block mb-1">الشركات</label><div className="space-y-2">{companies.map(c => (<label key={c.id} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={(form.company_ids || []).includes(c.id)} onChange={e => { if (e.target.checked) setForm(f => ({ ...f, company_ids: [...(f.company_ids || []), c.id] })); else setForm(f => ({ ...f, company_ids: (f.company_ids || []).filter(id => id !== c.id) })); }} className="w-4 h-4" /><span className="text-sm">{c.company_name}</span></label>))}</div></div>
          <div><label className="text-sm font-medium block mb-1">اسم الجهة / البنك</label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
          <div><label className="text-sm font-medium block mb-1">الوصف (اختياري)</label><Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
          <div className="flex gap-2 pt-2"><Button onClick={save}>حفظ</Button><Button variant="outline" onClick={() => { setShowPanel(false); setEditing(null); }}>إلغاء</Button></div>
        </div>
      </SlidePanel>

      <SlidePanel open={showBulkPanel} onClose={() => setShowBulkPanel(false)} title="إنشاء جهات مصدرة متعددة">
        <div className="space-y-4">
          <div><label className="text-sm font-medium block mb-1">الشركات (للكل)</label><div className="space-y-2">{companies.map(c => (<label key={c.id} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={(form.company_ids || []).includes(c.id)} onChange={e => { if (e.target.checked) setForm(f => ({ ...f, company_ids: [...(f.company_ids || []), c.id] })); else setForm(f => ({ ...f, company_ids: (f.company_ids || []).filter(id => id !== c.id) })); }} className="w-4 h-4" /><span className="text-sm">{c.company_name}</span></label>))}</div></div>
          <p className="text-sm text-gray-500">أدخل أسماء الجهات، كل اسم في سطر منفصل.</p>
          <Textarea value={bulkText} onChange={e => setBulkText(e.target.value)} rows={8} placeholder={'بنك الراجحي\nالبنك الأهلي\nبنك الرياض'} />
          <div className="flex gap-2"><Button onClick={bulkCreate}>إنشاء ({bulkText.split('\n').filter(s => s.trim()).length})</Button><Button variant="outline" onClick={() => setShowBulkPanel(false)}>إلغاء</Button></div>
        </div>
      </SlidePanel>
    </div>
  );
}