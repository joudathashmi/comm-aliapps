import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { FileSpreadsheet, Upload, Download, Maximize2, X, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import * as XLSX from 'xlsx';

function ExcelModal({ data, headers, fileName, onClose }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const filtered = data.filter(row =>
    headers.some(h => String(row[h] ?? '').toLowerCase().includes(search.toLowerCase()))
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="fixed inset-0 z-[99999] bg-black/60 flex items-center justify-center p-4" dir="rtl">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 bg-gray-50 flex-shrink-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-green-600" />
            <span className="font-semibold text-gray-800 text-sm">{fileName || 'ملف Excel'}</span>
            <span className="text-xs text-gray-400">({filtered.length} صف)</span>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-200 transition-colors">
            <X className="w-4 h-4 text-gray-600" />
          </button>
        </div>

        {/* Search */}
        <div className="px-5 py-2 border-b border-gray-100 flex-shrink-0">
          <div className="relative max-w-xs">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="بحث..."
              className="w-full pr-9 pl-3 py-1.5 text-sm border border-gray-200 rounded-lg outline-none focus:border-indigo-300"
              dir="rtl"
            />
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-sm border-collapse min-w-max">
            <thead className="sticky top-0 z-10">
              <tr className="bg-green-600 text-white">
                <th className="border border-green-500 px-3 py-2 text-center font-semibold w-12">#</th>
                {headers.map(h => (
                  <th key={h} className="border border-green-500 px-3 py-2 text-center font-semibold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paged.map((row, i) => (
                <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                  <td className="border border-gray-200 px-3 py-1.5 text-center text-gray-400 text-xs">{(page - 1) * pageSize + i + 1}</td>
                  {headers.map(h => (
                    <td key={h} className="border border-gray-200 px-3 py-1.5 text-center whitespace-nowrap">{String(row[h] ?? '')}</td>
                  ))}
                </tr>
              ))}
              {paged.length === 0 && (
                <tr><td colSpan={headers.length + 1} className="text-center py-8 text-gray-400">لا توجد نتائج</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 px-5 py-2 border-t border-gray-100 flex-shrink-0">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-100 disabled:opacity-40">
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="text-xs text-gray-600">{page} / {totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-100 disabled:opacity-40">
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ExcelBlock({ block, isFocused, onFocus, onChange, onDragStart, onDragOver, onDrop, onDragEnd, isDragging, isDragOver }) {
  const [uploading, setUploading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const fileInputRef = useRef(null);

  // Parse stored data
  const stored = block.excelData || null; // { url, fileName, headers, rows }

  const handleFileChange = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      // Read file for preview
      const arrayBuffer = await file.arrayBuffer();
      const wb = XLSX.read(arrayBuffer, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      const headers = json.length > 0 ? Object.keys(json[0]) : [];

      // Upload file for download
      const { file_url } = await base44.integrations.Core.UploadFile({ file });

      onChange(block.id, {
        excelData: {
          url: file_url,
          fileName: file.name,
          headers,
          rows: json.slice(0, 500), // store max 500 rows for preview
          totalRows: json.length,
        }
      });
    } catch (err) {
      console.error(err);
    }
    setUploading(false);
  };

  return (
    <>
      {showModal && stored && (
        <ExcelModal
          data={stored.rows}
          headers={stored.headers}
          fileName={stored.fileName}
          onClose={() => setShowModal(false)}
        />
      )}

      <div
        className={`relative group/block my-2 rounded-xl border transition-all ${isFocused ? 'border-green-400 ring-2 ring-green-100' : 'border-gray-200 hover:border-gray-300'} ${isDragOver ? 'border-t-2 border-indigo-400' : ''} ${isDragging ? 'opacity-40' : ''}`}
        onClick={() => onFocus(block.id)}
        onDragOver={e => { e.preventDefault(); onDragOver(block.id); }}
        onDrop={e => { e.preventDefault(); onDrop(block.id); }}
        onDragEnd={onDragEnd}
      >
        {/* Drag handle */}
        <span
          draggable
          onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; onDragStart(block.id); }}
          className="absolute -right-6 top-2 opacity-0 group-hover/block:opacity-100 flex items-center justify-center w-5 h-5 cursor-grab text-gray-400 hover:text-indigo-500 transition-opacity select-none z-10"
          title="اسحب لإعادة الترتيب"
        >
          ⠿
        </span>

        {!stored ? (
          /* Upload area */
          <label className={`flex flex-col items-center justify-center gap-2 p-8 cursor-pointer rounded-xl transition-all ${uploading ? 'bg-green-50' : 'hover:bg-green-50'}`}>
            {uploading ? (
              <>
                <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                <span className="text-sm text-green-600 font-medium">جاري رفع الملف...</span>
              </>
            ) : (
              <>
                <div className="w-14 h-14 rounded-2xl bg-green-100 flex items-center justify-center">
                  <FileSpreadsheet className="w-7 h-7 text-green-600" />
                </div>
                <span className="text-sm font-medium text-gray-700">انقر لرفع ملف Excel أو CSV</span>
                <span className="text-xs text-gray-400">.xlsx, .xls, .csv</span>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              disabled={uploading}
              onChange={e => handleFileChange(e.target.files[0])}
            />
          </label>
        ) : (
          /* Preview area */
          <div className="overflow-hidden rounded-xl" dir="rtl">
            {/* Toolbar */}
            <div className="flex items-center gap-0 border-b border-gray-200 bg-gray-50 rounded-t-xl divide-x divide-x-reverse divide-gray-200">
              <div className="flex items-center gap-2 px-3 py-2 flex-1 min-w-0">
                <FileSpreadsheet className="w-4 h-4 text-green-600 flex-shrink-0" />
                <span className="text-sm font-medium text-gray-700 truncate">{stored.fileName}</span>
                <span className="text-xs text-gray-400 flex-shrink-0">({stored.totalRows} صف)</span>
              </div>
              {/* Expand */}
              <button
                onClick={e => { e.stopPropagation(); setShowModal(true); }}
                className="px-3 py-2 hover:bg-gray-100 transition-colors flex items-center gap-1.5 text-xs text-gray-600 flex-shrink-0"
                title="تكبير"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                عرض كامل
              </button>
              {/* Divider */}
              <div className="w-px h-8 bg-gray-200" />
              {/* Download */}
              <a
                href={stored.url}
                download={stored.fileName}
                onClick={e => e.stopPropagation()}
                className="px-3 py-2 hover:bg-gray-100 transition-colors flex items-center gap-1.5 text-xs text-gray-600 flex-shrink-0"
                title="تنزيل"
              >
                <Download className="w-3.5 h-3.5" />
                تنزيل
              </a>
              {/* Divider */}
              <div className="w-px h-8 bg-gray-200" />
              {/* Replace */}
              <label className="px-3 py-2 hover:bg-gray-100 transition-colors flex items-center gap-1.5 text-xs text-gray-600 flex-shrink-0 cursor-pointer" title="استبدال">
                <Upload className="w-3.5 h-3.5" />
                استبدال
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={e => handleFileChange(e.target.files[0])}
                />
              </label>
            </div>

            {/* Inline preview table (first 10 rows) */}
            <div className="overflow-x-auto max-h-48">
              <table className="w-full text-xs border-collapse min-w-max">
                <thead>
                  <tr className="bg-green-600 text-white sticky top-0">
                    {stored.headers.map(h => (
                      <th key={h} className="border border-green-500 px-3 py-1.5 text-center font-semibold whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {stored.rows.slice(0, 10).map((row, i) => (
                    <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      {stored.headers.map(h => (
                        <td key={h} className="border border-gray-200 px-3 py-1.5 text-center whitespace-nowrap">{String(row[h] ?? '')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {stored.totalRows > 10 && (
              <div className="text-center py-2 text-xs text-gray-400 border-t border-gray-100 bg-gray-50">
                يُعرض 10 من أصل {stored.totalRows} صف —{' '}
                <button onClick={e => { e.stopPropagation(); setShowModal(true); }} className="text-indigo-500 hover:underline">
                  عرض الكل
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}