import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';

export default function ImportDialog({ open, onClose, onImport, templateHeaders, templateData, title }) {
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
        setError('تعذر قراءة الملف. تأكد أنه ملف Excel صحيح.');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleImport = async () => {
    const input = document.getElementById('import-file-input');
    const rows = input?._parsedRows;
    if (!rows || rows.length === 0) { setError('لم يتم تحميل ملف صحيح.'); return; }
    setImporting(true);
    try {
      await onImport(rows);
      onClose();
      setPreview([]);
    } catch (err) {
      setError('حدث خطأ أثناء الاستيراد: ' + err.message);
    } finally { setImporting(false); }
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
          <Button variant="outline" size="sm" onClick={downloadTemplate} className="gap-2">
            <Download className="w-4 h-4" /> تحميل قالب Excel
          </Button>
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