import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import FilterDropdown from '../components/cardwallet/FilterDropdown';
import { base44 } from '@/api/base44Client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Search, Plus, Pencil, Trash2, Eye, EyeOff, Download, Maximize2, CreditCard, X, Upload, GripVertical, FileSpreadsheet, FileUp } from 'lucide-react';
import * as XLSX from 'xlsx';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import OverviewTab from '@/components/cardwallet/OverviewTab';
import CardTypesTab from '@/components/cardwallet/CardTypesTab';
import CardCategoriesTab from '@/components/cardwallet/CardCategoriesTab';
import CardUsagesTab from '@/components/cardwallet/CardUsagesTab';
import CardIssuersTab from '@/components/cardwallet/CardIssuersTab';

// ===== مساعد: تصدير إلى Excel =====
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

// ===== مساعد: استيراد من Excel =====
function ImportDialog({ open, onClose, onImport, templateHeaders, templateData, title }) {
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState([]);
  const [error, setError] = useState('');

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setError('');
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
        setPreview(rows.slice(0, 5));
        e.target._parsedRows = rows;
      } catch {
        setError('تعذر قراءة الملف.');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleImport = async () => {
    const input = document.getElementById('import-file-input');
    const rows = input?._parsedRows;
    if (!rows || rows.length === 0) { setError('لم يتم تحميل ملف صحيح.'); return; }
    setImporting(true);
    try { await onImport(rows); onClose(); setPreview([]); }
    catch (err) { setError('حدث خطأ: ' + err.message); }
    finally { setImporting(false); }
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet(templateData || [Object.fromEntries(templateHeaders.map(h => [h, '']))]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, 'template.xlsx');
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent dir="rtl" className="max-w-lg">
        <DialogHeader><DialogTitle className="text-right">{title || 'استيراد من Excel'}</DialogTitle></DialogHeader>
        <div className="space-y-3 text-sm">
          <Button variant="outline" size="sm" onClick={downloadTemplate} className="gap-2"><Download className="w-4 h-4" /> تحميل قالب Excel</Button>
          <div>
            <label className="block mb-1 font-medium">اختر ملف Excel</label>
            <input id="import-file-input" type="file" accept=".xlsx,.xls" onChange={handleFile} className="w-full border rounded p-2 text-sm" />
          </div>
          {error && <p className="text-red-500 text-xs">{error}</p>}
          {preview.length > 0 && (
            <div className="border rounded overflow-auto max-h-40">
              <p className="text-xs text-gray-500 p-2 border-b">معاينة أول {preview.length} صفوف:</p>
              <table className="w-full text-xs">
                <thead className="bg-gray-50"><tr>{Object.keys(preview[0]).map(k => <th key={k} className="p-1 border-l text-center">{k}</th>)}</tr></thead>
                <tbody>{preview.map((r, i) => <tr key={i} className="border-t">{Object.values(r).map((v, j) => <td key={j} className="p-1 border-l text-center">{String(v)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
        <DialogFooter className="flex gap-2 flex-row-reverse">
          <Button onClick={handleImport} disabled={importing || preview.length === 0}>{importing ? 'جاري الاستيراد...' : 'استيراد'}</Button>
          <Button variant="outline" onClick={onClose}>إلغاء</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ===== حوار تأكيد الحذف =====
function ConfirmDeleteDialog({ open, onClose, onConfirm, message }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent dir="rtl" className="max-w-sm">
        <DialogHeader><DialogTitle className="text-right text-red-600">تأكيد الحذف</DialogTitle></DialogHeader>
        <p className="text-sm text-gray-600 text-right py-2">{message || 'هل أنت متأكد من الحذف؟'}</p>
        <DialogFooter className="flex gap-2 flex-row-reverse">
          <Button variant="destructive" onClick={() => { onConfirm(); onClose(); }}><Trash2 className="w-4 h-4 ml-1" /> نعم، احذف</Button>
          <Button variant="outline" onClick={onClose}>إلغاء</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ===== تنسيق رقم البطاقة =====
function maskCard(num) {
  if (!num) return '****';
  const clean = num.replace(/\s/g, '');
  if (clean.length <= 4) return clean;
  return '**** **** **** ' + clean.slice(-4);
}

// ===== شاشة منزلقة =====
function SlidePanel({ open, onClose, title, children }) {
  return (
    <>
      {open && <div className="fixed inset-0 bg-black/40 z-40 transition-opacity" onClick={onClose} />}
      <div dir="rtl" className={`fixed top-0 left-0 bg-white shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-in-out ${open ? 'translate-x-0' : '-translate-x-full'} w-full`} style={{ height: '100dvh', width: '90vw', maxWidth: '900px' }}>
        <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b bg-gray-50">
          <h2 className="text-lg font-bold text-gray-800">{title}</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-200 rounded-full"><X className="w-5 h-5 text-gray-600" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </>
  );
}

// ===== معاينة الملف =====
function FilePreviewModal({ file, onClose }) {
  if (!file) return null;
  const isImage = file.type?.startsWith('image/');
  const isPdf = file.type === 'application/pdf';
  return (
    <Dialog open={!!file} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-auto" dir="rtl">
        <DialogHeader><DialogTitle>{file.name}</DialogTitle></DialogHeader>
        <div className="flex items-center justify-center bg-gray-100 rounded min-h-[300px]">
          {isImage && <img src={file.url} alt={file.name} className="max-w-full max-h-[65vh] object-contain" />}
          {isPdf && <iframe src={file.url} title={file.name} className="w-full h-[65vh]" />}
          {!isImage && !isPdf && <div className="text-center p-8"><p className="text-gray-500 mb-3">لا يمكن معاينة هذا الملف</p><a href={file.url} download={file.name} className="text-teal-600 underline">تحميل الملف</a></div>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ===== مربع المرفقات =====
function AttachmentsBox({ attachments = [], onChange, readOnly = false }) {
  const [previewing, setPreviewing] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      onChange([...attachments, { name: file.name, url: file_url, type: file.type, size: file.size }]);
    } finally { setUploading(false); }
  };

  const remove = (idx) => onChange(attachments.filter((_, i) => i !== idx));

  return (
    <div className="border rounded-lg overflow-hidden">
      {!readOnly && (
        <div className="border-b p-2 flex items-center gap-2 bg-gray-50">
          <label className="flex items-center gap-1 cursor-pointer text-sm text-teal-700 hover:text-teal-900">
            <Upload className="w-4 h-4" />
            {uploading ? 'جاري الرفع...' : 'رفع ملف'}
            <input type="file" className="hidden" onChange={handleUpload} disabled={uploading} />
          </label>
        </div>
      )}
      {attachments.length === 0 && <div className="p-4 text-center text-sm text-gray-400">لا توجد مرفقات</div>}
      {attachments.map((att, idx) => (
        <div key={idx} className={`flex items-center gap-2 px-3 py-2 text-sm ${idx < attachments.length - 1 ? 'border-b' : ''}`}>
          <span className="flex-1 truncate">{att.name}</span>
          <div className="flex items-center border-r pr-2 gap-1"><button onClick={() => setPreviewing(att)} className="p-1 hover:text-teal-600"><Maximize2 className="w-4 h-4" /></button></div>
          <div className="flex items-center border-r pr-2 gap-1"><a href={att.url} download={att.name} className="p-1 hover:text-blue-600"><Download className="w-4 h-4" /></a></div>
          {!readOnly && <div className="flex items-center pr-2 gap-1"><button onClick={() => remove(idx)} className="p-1 hover:text-red-600"><X className="w-4 h-4" /></button></div>}
        </div>
      ))}
      <FilePreviewModal file={previewing} onClose={() => setPreviewing(null)} />
    </div>
  );
}

// ===== Dropdown متعدد الاختيار للاستخدامات =====
function UsageDropdown({ cardUsages, selectedIds, onToggle }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(o => !o)} className="w-full border rounded-md px-3 py-2 text-sm text-right flex items-center justify-between bg-white hover:bg-gray-50">
        <span className={selectedIds.length === 0 ? 'text-gray-400' : 'text-gray-800'}>{selectedIds.length === 0 ? 'اختر الاستخدامات...' : `${selectedIds.length} استخدام محدد`}</span>
        <span className="text-gray-400 text-xs">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="absolute top-full right-0 left-0 z-50 bg-white border rounded-md shadow-lg mt-1 max-h-52 overflow-y-auto">
          {cardUsages.length === 0 && <div className="p-3 text-sm text-gray-400 text-center">لا توجد استخدامات معرفة</div>}
          {cardUsages.map(u => {
            const sel = selectedIds.includes(u.id);
            return (
              <label key={u.id} className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-50 border-b last:border-b-0 ${sel ? 'bg-teal-50' : ''}`}>
                <input type="checkbox" checked={sel} onChange={() => onToggle(u.id)} className="w-4 h-4 accent-teal-600" />
                <span className={`text-sm flex-1 ${sel ? 'font-medium text-teal-700' : 'text-gray-700'}`}>{u.name}</span>
                {sel && <span className="text-teal-500 text-xs">✓</span>}
              </label>
            );
          })}
        </div>
      )}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {selectedIds.map(id => {
            const u = cardUsages.find(x => x.id === id);
            return u ? (<Badge key={id} variant="secondary" className="gap-1">{u.name}<button onClick={() => onToggle(id)} type="button"><X className="w-3 h-3" /></button></Badge>) : null;
          })}
        </div>
      )}
    </div>
  );
}

// ===== Dropdown قابل للبحث =====
function SearchableDropdown({ value, onChange, options, placeholder, disabled = false, getLabel, getValue }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);
  const selectedOption = options.find(o => getValue(o) === value);
  const filtered = options.filter(o => getLabel(o).includes(search));
  return (
    <div ref={ref} className="relative">
      <button type="button" disabled={disabled} onClick={() => { if (!disabled) { setOpen(o => !o); setSearch(''); } }} className={`w-full border rounded-md px-3 py-2 text-sm text-right flex items-center justify-between bg-white transition-colors ${disabled ? 'opacity-50 cursor-not-allowed bg-gray-50' : 'hover:bg-gray-50 cursor-pointer'} ${open ? 'border-teal-500 ring-1 ring-teal-500' : ''}`}>
        <span className={selectedOption ? 'text-gray-800' : 'text-gray-400'}>{selectedOption ? getLabel(selectedOption) : placeholder}</span>
        <span className="text-gray-400 text-xs mr-2">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="absolute top-full right-0 left-0 z-[100] bg-white border rounded-md shadow-xl mt-1 overflow-hidden">
          <div className="p-2 border-b bg-white sticky top-0"><input autoFocus type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="ابحث..." className="w-full border rounded-md px-3 py-1.5 text-sm text-right outline-none focus:border-teal-500" onClick={e => e.stopPropagation()} /></div>
          <div className="max-h-52 overflow-y-auto">
            <div className="px-3 py-2 text-sm text-gray-400 hover:bg-gray-50 cursor-pointer border-b" onClick={() => { onChange(''); setOpen(false); setSearch(''); }}>{placeholder}</div>
            {filtered.length === 0 && <div className="p-3 text-sm text-gray-400 text-center">لا توجد نتائج</div>}
            {filtered.map(o => {
              const val = getValue(o);
              const sel = val === value;
              return (
                <div key={val} onClick={() => { onChange(val); setOpen(false); setSearch(''); }} className={`px-3 py-2.5 text-sm text-right cursor-pointer border-b last:border-b-0 flex items-center justify-between ${sel ? 'bg-teal-50 text-teal-700 font-medium' : 'hover:bg-gray-50 text-gray-800'}`}>
                  <span>{getLabel(o)}</span>
                  {sel && <span className="text-teal-500 text-xs">✓</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ===== نموذج البطاقة =====
function CardFormPanel({ open, onClose, card, cardTypes, cardUsages, cardIssuers, cardCategories, users, companies, onSaved }) {
  const empty = { full_name_on_card: '', card_number: '', single_number: '', issuer_name: '', card_type_id: '', card_category_id: '', custodian_id: '', company_id: '', card_usage_ids: [], expiry_date: '', cvv: '', notes: '', attachments: [] };
  const [form, setForm] = useState(empty);
  const [cardNumberError, setCardNumberError] = useState('');
  const [cvvError, setCvvError] = useState('');
  const cardNumberRef = useRef(null);
  const expiryMonthRef = useRef(null);
  const expiryYearRef = useRef(null);
  const cvvRef = useRef(null);

  useEffect(() => {
    if (card) {
      const expiry = card.expiry_date || '';
      let month = '', year = '';
      if (expiry.includes('/')) { const parts = expiry.split('/'); year = parts[0]?.slice(-2) || ''; month = parts[1] || ''; }
      else if (expiry.includes('-')) { const parts = expiry.split('-'); year = parts[1]?.slice(-2) || ''; month = parts[2] || parts[1] || ''; }
      setForm({ ...empty, ...card, expiry_month: month, expiry_year: year });
    } else { setForm(empty); }
  }, [card, open]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleCardNumberChange = (value) => {
    set('card_number', value);
    const selectedType = cardTypes.find(t => t.id === form.card_type_id);
    if (!selectedType) { setCardNumberError(''); return; }
    const digits = value.replace(/\s/g, '').length;
    const min = selectedType.card_number_min_length; const max = selectedType.card_number_max_length;
    if (min && max && (digits < min || digits > max)) setCardNumberError(`عدد أرقام البطاقة يجب أن يكون بين ${min} و ${max} رقماً (الحالي: ${digits})`);
    else if (min && !max && digits < min) setCardNumberError(`عدد أرقام البطاقة يجب ألا يقل عن ${min} رقماً (الحالي: ${digits})`);
    else if (!min && max && digits > max) setCardNumberError(`عدد أرقام البطاقة يجب ألا يتجاوز ${max} رقماً (الحالي: ${digits})`);
    else setCardNumberError('');
  };

  const filteredCardTypes = form.company_id ? cardTypes.filter(t => (t.company_ids || []).includes(form.company_id)) : [];
  const filteredCardUsages = form.company_id ? cardUsages.filter(u => (u.company_ids || []).includes(form.company_id)) : [];
  const filteredCardIssuers = form.company_id ? cardIssuers.filter(i => (i.company_ids || []).includes(form.company_id)) : [];
  const filteredCardCategories = form.company_id ? cardCategories.filter(c => !c.company_ids || c.company_ids.length === 0 || c.company_ids.includes(form.company_id)) : cardCategories;

  const save = async () => {
    if (!form.full_name_on_card.trim() || !form.card_number.trim()) return;
    if (cardNumberError) return;
    const selectedType = cardTypes.find(t => t.id === form.card_type_id);
    if (selectedType) {
      const digits = form.card_number.replace(/\s/g, '').length;
      const min = selectedType.card_number_min_length; const max = selectedType.card_number_max_length;
      let err = '';
      if (min && max && (digits < min || digits > max)) err = `عدد أرقام البطاقة يجب أن يكون بين ${min} و ${max} رقماً (الحالي: ${digits})`;
      else if (min && !max && digits < min) err = `عدد أرقام البطاقة يجب ألا يقل عن ${min} رقماً (الحالي: ${digits})`;
      else if (!min && max && digits > max) err = `عدد أرقام البطاقة يجب ألا يتجاوز ${max} رقماً (الحالي: ${digits})`;
      if (err) { setCardNumberError(err); return; }
      const cvvDigits = (form.cvv || '').replace(/\s/g, '').length;
      if (cvvDigits > 0) {
        const cvvMin = selectedType.cvv_min_length; const cvvMax = selectedType.cvv_max_length;
        let cvvErr = '';
        if (cvvMin && cvvMax && (cvvDigits < cvvMin || cvvDigits > cvvMax)) cvvErr = `عدد أرقام CVV يجب أن يكون بين ${cvvMin} و ${cvvMax} (الحالي: ${cvvDigits})`;
        else if (cvvMin && !cvvMax && cvvDigits < cvvMin) cvvErr = `عدد أرقام CVV يجب ألا يقل عن ${cvvMin} (الحالي: ${cvvDigits})`;
        else if (!cvvMin && cvvMax && cvvDigits > cvvMax) cvvErr = `عدد أرقام CVV يجب ألا يتجاوز ${cvvMax} (الحالي: ${cvvDigits})`;
        if (cvvErr) { setCvvError(cvvErr); return; }
      }
    }
    if (card) await base44.entities.Card.update(card.id, form);
    else await base44.entities.Card.create(form);
    onSaved();
  };

  const toggleUsage = (id) => { const ids = form.card_usage_ids || []; set('card_usage_ids', ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]); };
  const sortedUsers = [...users].sort((a, b) => parseInt(a.employee_number || '9999999', 10) - parseInt(b.employee_number || '9999999', 10));
  const getUserLabel = (u) => ((u.employee_number || u.employee_id) ? `[${u.employee_number || u.employee_id}] ` : '') + (u.display_name || u.full_name || u.email);

  return (
    <SlidePanel open={open} onClose={onClose} title={card ? 'تعديل البطاقة' : 'إضافة بطاقة جديدة'}>
      <div className="space-y-4">
        <div><label className="text-sm font-medium block mb-1">الشركة</label><SearchableDropdown value={form.company_id} onChange={v => { set('company_id', v); set('card_type_id', ''); set('issuer_name', ''); set('card_usage_ids', []); }} options={companies} placeholder="اختر الشركة..." getLabel={c => c.company_name} getValue={c => c.id} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="text-sm font-medium block mb-1">نوع البطاقة</label><SearchableDropdown value={form.card_type_id} onChange={v => { set('card_type_id', v); const t = cardTypes.find(t => t.id === v); if (!t || !form.card_number) { setCardNumberError(''); return; } const d = form.card_number.replace(/\s/g,'').length, min = t.card_number_min_length, max = t.card_number_max_length; if(min && max && (d<min||d>max)) setCardNumberError(`عدد أرقام البطاقة يجب أن يكون بين ${min} و ${max} رقماً`); else if(min&&!max&&d<min) setCardNumberError(`عدد أرقام البطاقة يجب ألا يقل عن ${min}`); else if(!min&&max&&d>max) setCardNumberError(`عدد أرقام البطاقة يجب ألا يتجاوز ${max}`); else setCardNumberError(''); }} options={filteredCardTypes} placeholder={form.company_id ? 'اختر نوع البطاقة...' : 'اختر الشركة أولاً'} disabled={!form.company_id} getLabel={t => t.name} getValue={t => t.id} /></div>
          <div><label className="text-sm font-medium block mb-1">تصنيف البطاقة</label><SearchableDropdown value={form.card_category_id} onChange={v => set('card_category_id', v)} options={filteredCardCategories} placeholder="اختر التصنيف..." getLabel={c => c.name_en ? `${c.name} (${c.name_en})` : c.name} getValue={c => c.id} /></div>
          <div><label className="text-sm font-medium block mb-1">الجهة المصدرة / البنك</label><SearchableDropdown value={form.issuer_name} onChange={v => set('issuer_name', v)} options={filteredCardIssuers} placeholder={form.company_id ? 'اختر الجهة المصدرة...' : 'اختر الشركة أولاً'} disabled={!form.company_id} getLabel={i => i.name} getValue={i => i.name} /></div>
        </div>
        <div><label className="text-sm font-medium block mb-1">في عهدة</label><SearchableDropdown value={form.custodian_id} onChange={v => set('custodian_id', v)} options={sortedUsers} placeholder="اختر المسؤول عن البطاقة..." getLabel={getUserLabel} getValue={u => u.id} /></div>
        <div><label className="text-sm font-medium block mb-1">تستخدم في <span className="text-gray-400 font-normal text-xs">(اختر واحداً أو أكثر)</span></label><UsageDropdown cardUsages={filteredCardUsages} selectedIds={form.card_usage_ids || []} onToggle={toggleUsage} /></div>
        <div><label className="text-sm font-medium block mb-1">الاسم على البطاقة</label><Input value={form.full_name_on_card} onChange={e => set('full_name_on_card', e.target.value)} /></div>
        <div className="grid grid-cols-4 gap-2">
          <div><label className="text-xs font-medium block mb-1">الرقم الواحد</label><Input value={form.single_number || ''} onChange={e => { const val = e.target.value.slice(0,1); set('single_number', val); if(val.length===1) setTimeout(()=>cardNumberRef.current?.focus(),0); }} maxLength={1} placeholder="0" className="text-sm h-8 text-center" /></div>
          <div>
            <label className="text-xs font-medium block mb-1">رقم البطاقة</label>
            <Input ref={cardNumberRef} value={form.card_number} onChange={e => { const t = cardTypes.find(t=>t.id===form.card_type_id); const max = t?.card_number_max_length; if(max){const d=e.target.value.replace(/\s/g,''); if(d.length>max) return;} handleCardNumberChange(e.target.value); if(max){const d=e.target.value.replace(/\s/g,'').length; if(d>=max) setTimeout(()=>expiryMonthRef.current?.focus(),0);} }} placeholder="رقم البطاقة" className={`text-sm h-8 ${cardNumberError?'border-red-500':''}`} />
            {cardNumberError && <p className="text-red-500 text-xs mt-1">{cardNumberError}</p>}
          </div>
          <div>
            <label className="text-xs font-medium block mb-1">تاريخ الانتهاء (MM/YY)</label>
            <div className="flex gap-1 items-center">
              <Input ref={expiryMonthRef} value={form.expiry_month||''} onChange={e=>{const v=e.target.value.replace(/\D/g,'').slice(0,2); set('expiry_month',v); set('expiry_date',`${form.expiry_year||''}/${v}`); if(v.length===2) setTimeout(()=>expiryYearRef.current?.focus(),0);}} placeholder="MM" maxLength={2} className="text-center text-sm h-8" />
              <span className="text-gray-500 font-bold">/</span>
              <Input ref={expiryYearRef} value={form.expiry_year||''} onChange={e=>{const v=e.target.value.replace(/\D/g,'').slice(0,2); set('expiry_year',v); set('expiry_date',`${v}/${form.expiry_month||''}`); if(v.length===2) setTimeout(()=>cvvRef.current?.focus(),0);}} placeholder="YY" maxLength={2} className="text-center text-sm h-8" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium block mb-1">CVV</label>
            <Input ref={cvvRef} value={form.cvv} onChange={e=>{const t=cardTypes.find(t=>t.id===form.card_type_id); const max=t?.cvv_max_length; const v=e.target.value.replace(/\D/g,''); if(max&&v.length>max) return; set('cvv',v); const min=t?.cvv_min_length; if(min&&max&&v.length>0&&(v.length<min||v.length>max)) setCvvError(`عدد أرقام CVV يجب أن يكون بين ${min} و ${max}`); else if(min&&!max&&v.length>0&&v.length<min) setCvvError(`عدد أرقام CVV يجب ألا يقل عن ${min}`); else setCvvError('');}} placeholder="CVV" className={`text-sm h-8 text-center ${cvvError?'border-red-500':''}`} />
            {cvvError && <p className="text-red-500 text-xs mt-1">{cvvError}</p>}
          </div>
        </div>
        <div><label className="text-sm font-medium block mb-1">ملاحظات</label><Textarea value={form.notes} onChange={e => set('notes', e.target.value)} /></div>
        <div><label className="text-sm font-medium block mb-1">المرفقات</label><AttachmentsBox attachments={form.attachments || []} onChange={v => set('attachments', v)} /></div>
        <div className="flex gap-2 pt-2 border-t"><Button onClick={save}>حفظ</Button><Button variant="outline" onClick={onClose}>إلغاء</Button></div>
      </div>
    </SlidePanel>
  );
}

// ===== الصفحة الرئيسية =====
export default function CardWallet() {
  const [cards, setCards] = useState([]);
  const [cardTypes, setCardTypes] = useState([]);
  const [cardUsages, setCardUsages] = useState([]);
  const [cardIssuers, setCardIssuers] = useState([]);
  const [cardCategories, setCardCategories] = useState([]);
  const [users, setUsers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userPermissions, setUserPermissions] = useState(undefined); // undefined = loading, null = admin, {} = user perms
  const [cwPermsMap, setCwPermsMap] = useState(undefined);
  const [allowedScreens, setAllowedScreens] = useState(undefined);
  const [filters, setFilters] = useState({ name: '', issuer: '', type: '', category: '', custodian: '', usage: '', company: '' });
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [revealedCards, setRevealedCards] = useState({});
  const [selectedCards, setSelectedCards] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [showCardsImport, setShowCardsImport] = useState(false);

  const load = async () => {
    setLoading(true);
    const [c, t, us, iss, comp, cats, usersResp] = await Promise.all([
      base44.entities.Card.list('-created_date', 1000),
      base44.entities.CardType.list('name', 1000),
      base44.entities.CardUsage.list('order', 1000),
      base44.entities.CardIssuer.list('name', 1000),
      base44.entities.Company.list('company_name', 1000),
      base44.entities.CardCategory.list('name', 1000),
      base44.functions.invoke('getAllUsers'),
    ]);
    const u = usersResp?.data?.users || [];
    us.sort((a, b) => (a.order ?? 999999) - (b.order ?? 999999));
    setCards(c); setCardTypes(t); setUsers(u); setCardUsages(us); setCardIssuers(iss); setCompanies(comp); setCardCategories(cats);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const loadPermissions = async () => {
      try {
        const me = await base44.auth.me();
        if (me.role === 'admin') {
          setUserPermissions(null);
          setCwPermsMap(null);
          setAllowedScreens(null);
          return;
        }
        const [allUsersResp, groups] = await Promise.all([base44.functions.invoke('getAllUsers'), base44.entities.PermissionGroup.list()]);
        const allUsers = allUsersResp.data?.users || [];
        const meData = allUsers.find(u => u.id === me.id);
        // استخدام permission_group_ids من مصادر متعددة بالترتيب
        const groupIds = meData?.permission_group_ids || me.permission_group_ids || [];
        
        // إذا لم تُوجد أي مجموعات، لا توجد صلاحيات
        if (groupIds.length === 0) {
          setUserPermissions({});
          setCwPermsMap({ cards: {}, types: {}, categories: {}, usages: {}, issuers: {} });
          setAllowedScreens([]);
          return;
        }
        const perms = {};
        let cwCards = { allow_all: false, allowed_ids: [] };
        let cwTypes = { allow_all: false, allowed_ids: [] };
        let cwCategories = { allow_all: false, allowed_ids: [] };
        let cwUsages = { allow_all: false, allowed_ids: [] };
        let cwIssuers = { allow_all: false, allowed_ids: [] };
        const screens = new Set();
        for (const gid of groupIds) {
          const g = groups.find(g => g.id === gid && g.is_active);
          if (g?.permissions) Object.assign(perms, g.permissions);
          
          // إذا كانت إحدى المجموعات لديها صلاحيات allow_all، تُعطي الوصول الكامل
          if (g?.cw_cards_permissions?.allow_all) cwCards.allow_all = true;
          else if (!cwCards.allow_all && g?.cw_cards_permissions?.allowed_ids) {
            cwCards.allowed_ids = [...new Set([...cwCards.allowed_ids, ...g.cw_cards_permissions.allowed_ids])];
          }
          
          if (g?.cw_types_permissions?.allow_all) cwTypes.allow_all = true;
          else if (!cwTypes.allow_all && g?.cw_types_permissions?.allowed_ids) {
            cwTypes.allowed_ids = [...new Set([...cwTypes.allowed_ids, ...g.cw_types_permissions.allowed_ids])];
          }
          
          if (g?.cw_categories_permissions?.allow_all) cwCategories.allow_all = true;
          else if (!cwCategories.allow_all && g?.cw_categories_permissions?.allowed_ids) {
            cwCategories.allowed_ids = [...new Set([...cwCategories.allowed_ids, ...g.cw_categories_permissions.allowed_ids])];
          }
          
          if (g?.cw_usages_permissions?.allow_all) cwUsages.allow_all = true;
          else if (!cwUsages.allow_all && g?.cw_usages_permissions?.allowed_ids) {
            cwUsages.allowed_ids = [...new Set([...cwUsages.allowed_ids, ...g.cw_usages_permissions.allowed_ids])];
          }
          
          if (g?.cw_issuers_permissions?.allow_all) cwIssuers.allow_all = true;
          else if (!cwIssuers.allow_all && g?.cw_issuers_permissions?.allowed_ids) {
            cwIssuers.allowed_ids = [...new Set([...cwIssuers.allowed_ids, ...g.cw_issuers_permissions.allowed_ids])];
          }
          
          if (g?.allowed_screens) g.allowed_screens.forEach(s => screens.add(s));
        }
        setUserPermissions(perms);
        setCwPermsMap({ cards: cwCards, types: cwTypes, categories: cwCategories, usages: cwUsages, issuers: cwIssuers });
        setAllowedScreens([...screens]);
      } catch {
        setUserPermissions({});
        setCwPermsMap({ cards: {}, types: {}, categories: {}, usages: {}, issuers: {} });
        setAllowedScreens([]);
      }
    };
    loadPermissions();
  }, []);

  const hasCwPerm = useCallback((key) => {
    if (userPermissions === null) return true; // admin
    if (userPermissions === undefined) return false; // still loading
    return userPermissions[key] === true;
  }, [userPermissions]);

  const typesMap = useMemo(() => Object.fromEntries(cardTypes.map(t => [t.id, t.name])), [cardTypes]);
  const usagesMap = useMemo(() => Object.fromEntries(cardUsages.map(u => [u.id, u.name])), [cardUsages]);
  const categoriesMap = useMemo(() => Object.fromEntries(cardCategories.map(c => [c.id, c.name])), [cardCategories]);
  const usersMap = useMemo(() => Object.fromEntries(users.map(u => [u.id, u.display_name || u.full_name || u.email])), [users]);
  const companiesMap = useMemo(() => Object.fromEntries(companies.map(c => [c.id, c.company_name])), [companies]);

  const filterByPerm = useCallback((items, perm, viewPermKey) => {
    if (cwPermsMap === null) return items; // admin
    if (cwPermsMap === undefined) return []; // still loading
    if (!perm) return [];
    // إذا كان allow_all مفعّلاً أو المستخدم لديه صلاحية العرض العامة => عرض الكل
    if (perm.allow_all === true) return items;
    // إذا كان لدى المستخدم صلاحية العرض (مثل card_wallet_cards_view) فنعرض الكل
    if (viewPermKey && userPermissions && userPermissions[viewPermKey] === true) return items;
    const ids = perm.allowed_ids || [];
    if (ids.length === 0) return [];
    return items.filter(i => ids.includes(i.id));
  }, [cwPermsMap, userPermissions]);

  // انتظر انتهاء تحميل الصلاحيات قبل حساب البيانات المسموحة
  // إذا كان المستخدم أدمن (cwPermsMap === null) => عرّض كل البيانات
  const allowedCards = useMemo(() => {
    if (cwPermsMap === null) return cards; // admin
    if (cwPermsMap === undefined) return []; // loading
    return filterByPerm(cards, cwPermsMap?.cards, 'card_wallet_cards_view');
  }, [cards, cwPermsMap, filterByPerm]);
  
  const allowedCardTypes = useMemo(() => {
    if (cwPermsMap === null) return cardTypes;
    if (cwPermsMap === undefined) return [];
    return filterByPerm(cardTypes, cwPermsMap?.types, 'card_wallet_types_view');
  }, [cardTypes, cwPermsMap, filterByPerm]);
  
  const allowedCardCategories = useMemo(() => {
    if (cwPermsMap === null) return cardCategories;
    if (cwPermsMap === undefined) return [];
    return filterByPerm(cardCategories, cwPermsMap?.categories, 'card_wallet_categories_view');
  }, [cardCategories, cwPermsMap, filterByPerm]);
  
  const allowedCardUsages = useMemo(() => {
    if (cwPermsMap === null) return cardUsages;
    if (cwPermsMap === undefined) return [];
    return filterByPerm(cardUsages, cwPermsMap?.usages, 'card_wallet_usages_view');
  }, [cardUsages, cwPermsMap, filterByPerm]);
  
  const allowedCardIssuers = useMemo(() => {
    if (cwPermsMap === null) return cardIssuers;
    if (cwPermsMap === undefined) return [];
    return filterByPerm(cardIssuers, cwPermsMap?.issuers, 'card_wallet_issuers_view');
  }, [cardIssuers, cwPermsMap, filterByPerm]);

  const filtered = useMemo(() => allowedCards.filter(c => {
    const nameMatch = !filters.name || (c.full_name_on_card || '').includes(filters.name);
    const issuerMatch = !filters.issuer || (c.issuer_name || '').includes(filters.issuer);
    const typeMatch = !filters.type || c.card_type_id === filters.type;
    const categoryMatch = !filters.category || c.card_category_id === filters.category;
    const custodianMatch = !filters.custodian || c.custodian_id === filters.custodian;
    const usageMatch = !filters.usage || (c.card_usage_ids || []).includes(filters.usage);
    const companyMatch = !filters.company || c.company_id === filters.company;
    return nameMatch && issuerMatch && typeMatch && categoryMatch && custodianMatch && usageMatch && companyMatch;
  }), [allowedCards, filters]);

  const del = async (id) => { await base44.entities.Card.delete(id); load(); };
  const delSelectedCards = async () => { await Promise.all(selectedCards.map(id => base44.entities.Card.delete(id))); setSelectedCards([]); load(); };
  const confirmAndDelete = (id, name) => setConfirmDelete({ id, message: `هل أنت متأكد من حذف بطاقة "${name}"؟` });
  const confirmAndDeleteSelected = () => setConfirmDelete({ bulk: true, message: `هل أنت متأكد من حذف ${selectedCards.length} بطاقة محددة؟` });
  const toggleReveal = (id) => setRevealedCards(p => ({ ...p, [id]: !p[id] }));
  const allCardsSelected = filtered.length > 0 && filtered.every(c => selectedCards.includes(c.id));
  const toggleAllCards = () => setSelectedCards(allCardsSelected ? [] : filtered.map(c => c.id));
  const toggleOneCard = (id) => setSelectedCards(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  const sortedUsers = [...users].sort((a, b) => parseInt(a.employee_number || '9999999', 10) - parseInt(b.employee_number || '9999999', 10));
  const cardCompanyOptions = companies.map(c => ({ value: c.id, label: c.company_name }));
  const cardTypeOptions = allowedCardTypes.map(t => ({ value: t.id, label: t.name }));
  const cardCategoryOptions = allowedCardCategories.map(c => ({ value: c.id, label: c.name }));
  const cardCustodianOptions = sortedUsers.map(u => ({ value: u.id, label: (u.employee_number ? `[${u.employee_number}] ` : '') + (u.display_name || u.full_name || u.email), image: u.profile_image || null, initials: (u.display_name || u.full_name || u.email || '?').charAt(0).toUpperCase() }));
  const cardUsageOptions = allowedCardUsages.map(u => ({ value: u.id, label: u.name }));



  const canSeeTab = (screenKey) => {
    if (allowedScreens === null) return true; // admin
    if (allowedScreens === undefined) return false; // loading
    return allowedScreens.includes(screenKey);
  };

  // خريطة التبويبات: tabValue => screenKey
  const TAB_SCREEN_MAP = {
    overview: 'cw_overview',
    cards: 'cw_cards',
    types: 'cw_types',
    categories: 'cw_categories',
    usages: 'cw_usages',
    issuers: 'cw_issuers',
  };

  const firstVisibleTab = ['overview','cards','types','categories','usages','issuers'].find(t => canSeeTab(TAB_SCREEN_MAP[t])) || 'overview';

  // عرض التبويب من معامل الرابط (?tab=) لجعله صفحة مستقلة في القائمة الجانبية
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab = (requestedTab && canSeeTab(TAB_SCREEN_MAP[requestedTab])) ? requestedTab : firstVisibleTab;

  if (userPermissions === undefined || allowedScreens === undefined) {
    return (
      <div dir="rtl" className="p-8 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6">
      <h1 className="text-2xl font-bold mb-5 flex items-center gap-2"><CreditCard className="w-6 h-6 text-teal-600" /> محفظة البطاقات</h1>

      {activeTab === 'overview' && canSeeTab(TAB_SCREEN_MAP.overview) && (
        <OverviewTab cards={allowedCards} cardTypes={allowedCardTypes} cardUsages={allowedCardUsages} cardCategories={allowedCardCategories} users={users} companies={companies}
          onEdit={(card) => { setEditing(card); setShowForm(true); }}
          onDelete={(id, name) => setConfirmDelete({ id, message: `هل أنت متأكد من حذف بطاقة "${name}"؟` })}
        />
      )}

      {activeTab === 'cards' && canSeeTab(TAB_SCREEN_MAP.cards) && (
        <>
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            {hasCwPerm('card_wallet_cards_add') && (
              <Button onClick={() => { setEditing(null); setShowForm(true); }}><Plus className="w-4 h-4 ml-1" /> إضافة بطاقة</Button>
            )}
            {hasCwPerm('card_wallet_cards_import') && (
              <Button variant="outline" size="sm" onClick={() => setShowCardsImport(true)} className="gap-1"><FileUp className="w-4 h-4" /> استيراد Excel</Button>
            )}
            {hasCwPerm('card_wallet_cards_export') && (
              <Button variant="outline" size="sm" onClick={() => exportToExcel(filtered.map(c => ({ 'اسم حامل البطاقة': c.full_name_on_card, 'الرقم الواحد': c.single_number || '', 'رقم البطاقة': c.card_number, 'الجهة المصدرة': c.issuer_name || '', 'تاريخ الانتهاء': c.expiry_date || '', 'CVV': c.cvv || '', 'الشركة': companiesMap[c.company_id] || '', 'في عهدة': usersMap[c.custodian_id] || '', 'ملاحظات': c.notes || '' })), 'البطاقات', [{ key: 'اسم حامل البطاقة', label: 'اسم حامل البطاقة' },{ key: 'الرقم الواحد', label: 'الرقم الواحد' },{ key: 'رقم البطاقة', label: 'رقم البطاقة' },{ key: 'الجهة المصدرة', label: 'الجهة المصدرة' },{ key: 'تاريخ الانتهاء', label: 'تاريخ الانتهاء' },{ key: 'CVV', label: 'CVV' },{ key: 'الشركة', label: 'الشركة' },{ key: 'في عهدة', label: 'في عهدة' },{ key: 'ملاحظات', label: 'ملاحظات' }])} className="gap-1"><FileSpreadsheet className="w-4 h-4" /> تصدير Excel</Button>
            )}
            {selectedCards.length > 0 && hasCwPerm('card_wallet_cards_delete') && (
              <Button variant="destructive" size="sm" onClick={confirmAndDeleteSelected}><Trash2 className="w-4 h-4 ml-1" /> حذف المحدد ({selectedCards.length})</Button>
            )}
          </div>

          {hasCwPerm('card_wallet_cards_import') && (
            <ImportDialog open={showCardsImport} onClose={() => setShowCardsImport(false)} title="استيراد البطاقات"
              templateHeaders={['اسم حامل البطاقة', 'الرقم الواحد', 'رقم البطاقة', 'الجهة المصدرة', 'تاريخ الانتهاء', 'CVV', 'ملاحظات']}
              templateData={[{ 'اسم حامل البطاقة': 'ALI AHMED', 'الرقم الواحد': '', 'رقم البطاقة': '1234567890123456', 'الجهة المصدرة': 'بنك الراجحي', 'تاريخ الانتهاء': '12/26', 'CVV': '123', 'ملاحظات': '' }]}
              onImport={async (rows) => {
                const companiesData = await base44.entities.Company.list();
                const companyNameMap = Object.fromEntries(companiesData.map(c => [c.company_name, c.id]));
                await Promise.all(rows.map(row => base44.entities.Card.create({ full_name_on_card: row['اسم حامل البطاقة'] || '', single_number: row['الرقم الواحد'] || '', card_number: row['رقم البطاقة'] || '', issuer_name: row['الجهة المصدرة'] || '', expiry_date: row['تاريخ الانتهاء'] || '', cvv: row['CVV'] || '', notes: row['ملاحظات'] || '', company_id: companyNameMap[row['الشركة']] || '' })));
                load();
              }}
            />
          )}

          <div className="border rounded-lg overflow-x-auto">
            <table className="w-full text-sm text-center">
              <thead>
                <tr className="table-header-bg">
                  <th className="p-2 border-l w-10"><input type="checkbox" checked={allCardsSelected} onChange={toggleAllCards} className="w-4 h-4 cursor-pointer" /></th>
                  <th className="p-2 border-l">الشركة</th>
                  <th className="p-2 border-l">اسم حامل البطاقة</th>
                  <th className="p-2 border-l">رقم البطاقة</th>
                  <th className="p-2 border-l">الجهة المصدرة</th>
                  <th className="p-2 border-l">النوع</th>
                  <th className="p-2 border-l">التصنيف</th>
                  <th className="p-2 border-l">في عهدة</th>
                  <th className="p-2 border-l">الاستخدامات</th>
                  <th className="p-2 border-l">تاريخ الانتهاء</th>
                  <th className="p-2 sticky left-0 table-header-bg w-28">الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ backgroundColor: '#f3f4f6' }}>
                  <td className="p-1 border-l border-b"></td>
                  <td className="p-1 border-l border-b"><FilterDropdown value={filters.company} onChange={v => setFilters(f => ({ ...f, company: v }))} options={cardCompanyOptions} placeholder="الكل" /></td>
                  <td className="p-1 border-l border-b"><input placeholder="بحث..." value={filters.name} onChange={e => setFilters(f => ({ ...f, name: e.target.value }))} style={{ color: '#111827', backgroundColor: '#fff', border: '1px solid #d1d5db', borderRadius: '4px', padding: '0 6px', height: '28px', width: '100%', fontSize: '12px', textAlign: 'right' }} /></td>
                  <td className="p-1 border-l border-b"></td>
                  <td className="p-1 border-l border-b"><input placeholder="بحث..." value={filters.issuer} onChange={e => setFilters(f => ({ ...f, issuer: e.target.value }))} style={{ color: '#111827', backgroundColor: '#fff', border: '1px solid #d1d5db', borderRadius: '4px', padding: '0 6px', height: '28px', width: '100%', fontSize: '12px', textAlign: 'right' }} /></td>
                  <td className="p-1 border-l border-b"><FilterDropdown value={filters.type} onChange={v => setFilters(f => ({ ...f, type: v }))} options={cardTypeOptions} placeholder="الكل" /></td>
                  <td className="p-1 border-l border-b"><FilterDropdown value={filters.category} onChange={v => setFilters(f => ({ ...f, category: v }))} options={cardCategoryOptions} placeholder="الكل" /></td>
                  <td className="p-1 border-l border-b"><FilterDropdown value={filters.custodian} onChange={v => setFilters(f => ({ ...f, custodian: v }))} options={cardCustodianOptions} placeholder="الكل" /></td>
                  <td className="p-1 border-l border-b"><FilterDropdown value={filters.usage} onChange={v => setFilters(f => ({ ...f, usage: v }))} options={cardUsageOptions} placeholder="الكل" /></td>
                  <td className="p-1 border-l border-b"></td>
                  <td className="p-1 border-b sticky left-0" style={{ backgroundColor: '#f3f4f6' }}><button onClick={() => setFilters({ name: '', issuer: '', type: '', category: '', custodian: '', usage: '', company: '' })} style={{ color: '#ef4444', fontSize: '12px', whiteSpace: 'nowrap' }}>مسح الكل</button></td>
                </tr>
                {loading && <tr><td colSpan={11} className="p-8 text-gray-400">جاري التحميل...</td></tr>}
                {!loading && filtered.length === 0 && <tr><td colSpan={11} className="p-8 text-gray-400">لم يتم العثور على بطاقات.</td></tr>}
                {filtered.map(card => (
                  <tr key={card.id} className={`border-t hover:bg-gray-50 ${selectedCards.includes(card.id) ? 'bg-teal-50' : ''}`}>
                    <td className="p-3 border-l"><input type="checkbox" checked={selectedCards.includes(card.id)} onChange={() => toggleOneCard(card.id)} className="w-4 h-4 cursor-pointer" /></td>
                    <td className="p-3 border-l text-gray-600">{companiesMap[card.company_id] || '-'}</td>
                    <td className="p-3 border-l font-medium">{card.full_name_on_card}</td>
                    <td className="p-3 border-l font-mono">
                      <div className="flex items-center justify-center gap-1">
                        <span>{revealedCards[card.id] ? card.card_number : maskCard(card.card_number)}</span>
                        <button onClick={() => toggleReveal(card.id)} className="text-gray-400 hover:text-gray-700">{revealedCards[card.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                      </div>
                    </td>
                    <td className="p-3 border-l">{card.issuer_name || '-'}</td>
                    <td className="p-3 border-l">{card.card_type_id ? <Badge variant="outline">{typesMap[card.card_type_id] || '...'}</Badge> : '-'}</td>
                    <td className="p-3 border-l">{card.card_category_id ? <Badge variant="secondary">{categoriesMap[card.card_category_id] || '...'}</Badge> : '-'}</td>
                    <td className="p-3 border-l">{usersMap[card.custodian_id] || '-'}</td>
                    <td className="p-3 border-l"><div className="flex flex-wrap gap-1 justify-center">{(card.card_usage_ids || []).map(id => <Badge key={id} variant="secondary">{usagesMap[id] || '...'}</Badge>)}{(!card.card_usage_ids || card.card_usage_ids.length === 0) && '-'}</div></td>
                    <td className="p-3 border-l">{card.expiry_date || '-'}</td>
                    <td className="p-3 sticky left-0 bg-white border-r">
                      <div className="flex items-center justify-center gap-1">
                        {hasCwPerm('card_wallet_cards_edit') && <Button size="icon" variant="ghost" onClick={() => { setEditing(card); setShowForm(true); }}><Pencil className="w-4 h-4" /></Button>}
                        {hasCwPerm('card_wallet_cards_delete') && <Button size="icon" variant="ghost" className="text-red-500" onClick={() => confirmAndDelete(card.id, card.full_name_on_card)}><Trash2 className="w-4 h-4" /></Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeTab === 'types' && canSeeTab(TAB_SCREEN_MAP.types) && <CardTypesTab companies={companies} hasCwPerm={hasCwPerm} allowedItems={cwPermsMap === null ? undefined : allowedCardTypes} />}
      {activeTab === 'categories' && canSeeTab(TAB_SCREEN_MAP.categories) && <CardCategoriesTab companies={companies} hasCwPerm={hasCwPerm} allowedItems={cwPermsMap === null ? undefined : allowedCardCategories} />}
      {activeTab === 'usages' && canSeeTab(TAB_SCREEN_MAP.usages) && <CardUsagesTab companies={companies} hasCwPerm={hasCwPerm} allowedItems={cwPermsMap === null ? undefined : allowedCardUsages} />}
      {activeTab === 'issuers' && canSeeTab(TAB_SCREEN_MAP.issuers) && <CardIssuersTab companies={companies} hasCwPerm={hasCwPerm} allowedItems={cwPermsMap === null ? undefined : allowedCardIssuers} />}

      <ConfirmDeleteDialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)} onConfirm={() => confirmDelete?.bulk ? delSelectedCards() : del(confirmDelete?.id)} message={confirmDelete?.message} />

      <CardFormPanel open={showForm} onClose={() => setShowForm(false)} card={editing} cardTypes={allowedCardTypes} cardUsages={allowedCardUsages} cardIssuers={allowedCardIssuers} cardCategories={allowedCardCategories} users={users} companies={companies} onSaved={() => { setShowForm(false); load(); }} />
    </div>
  );
}