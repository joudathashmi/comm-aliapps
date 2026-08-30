import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, PenTool, Download, Eye, Filter, Copy, Check } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import TaskSlidePanel from '@/components/tasks/TaskSlidePanel';

const formatDate = (ts) => {
  if (!ts) return '—';
  const d = new Date(ts), pad = n => String(n).padStart(2, '0');
  const h = d.getHours(), ampm = h >= 12 ? 'م' : 'ص', h12 = h % 12 || 12;
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} - ${pad(h12)}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${ampm}`;
};

const docTypeLabel = (type) => {
  if (type === 'stamp') return { label: 'ختم', color: 'bg-purple-100 text-purple-800' };
  if (type === 'both') return { label: 'توقيع وختم', color: 'bg-blue-100 text-blue-800' };
  return { label: 'توقيع', color: 'bg-teal-100 text-teal-800' };
};

const sourceTypeLabel = (type) => {
  if (type === 'internal') return { label: 'داخلي', color: 'bg-orange-100 text-orange-800' };
  return { label: 'خارجي', color: 'bg-gray-100 text-gray-700' };
};

const otpMethodLabel = (method) => {
  if (method === 'email') return { label: 'بريد إلكتروني', icon: '✉️' };
  if (method === 'sms') return { label: 'رسالة نصية', icon: '📱' };
  return { label: '—', icon: '' };
};

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button onClick={handleCopy} title="نسخ" className="text-gray-400 hover:text-teal-600 transition-colors shrink-0">
      {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

function PreviewSlide({ doc, onClose }) {
  const fileUrl = doc.signed_file_url || doc.original_file_url;
  const isPdf = fileUrl?.toLowerCase().includes('.pdf');
  return (
    <Sheet open={!!doc} onOpenChange={() => onClose()}>
      <SheetContent side="left" className="p-0 flex flex-col" style={{ width: '70vw', maxWidth: '70vw' }} dir="rtl">
        <SheetHeader className="px-5 py-4 border-b border-gray-200 shrink-0">
          <SheetTitle className="text-sm font-semibold text-gray-800 truncate">{doc.original_file_name}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-auto bg-gray-100">
          {isPdf
            ? <iframe src={fileUrl} style={{ width: '100%', height: '100%', minHeight: '80vh', border: 'none' }} title={doc.original_file_name} />
            : <div className="flex items-center justify-center h-full p-4">
                <img src={fileUrl} alt={doc.original_file_name} className="max-w-full max-h-full object-contain" />
              </div>
          }
        </div>
      </SheetContent>
    </Sheet>
  );
}

function FilterInput({ value, onChange, placeholder }) {
  return (
    <div className="relative">
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pr-2 pl-2 py-1 text-xs border border-gray-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-teal-400"
        style={{ minWidth: 80 }}
      />
    </div>
  );
}

function FilterSelect({ value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="w-full py-1 px-2 text-xs border border-gray-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-teal-400"
      dir="rtl"
    >
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export default function SignatureHistory() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => { base44.auth.me().then(setCurrentUser).catch(() => {}); }, []);

  // Filters
  const [fFileName, setFFileName] = useState('');
  const [fDocType, setFDocType] = useState('');
  const [fSourceType, setFSourceType] = useState('');
  const [fOtpMethod, setFOtpMethod] = useState('');
  const [fSigner, setFSigner] = useState('');
  const [fRequester, setFRequester] = useState('');
  const [fTaskNumber, setFTaskNumber] = useState('');
  const [fHash, setFHash] = useState('');
  const [fCompany, setFCompany] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const me = await base44.auth.me();
      const docs = await base44.entities.SignedDocument.filter({ signer_id: me.id });
      setHistory(docs.sort((a, b) => new Date(b.sign_timestamp) - new Date(a.sign_timestamp)));
      setLoading(false);
    };
    load();
  }, []);

  const filtered = useMemo(() => {
    return history.filter(d => {
      if (fFileName && !d.original_file_name?.toLowerCase().includes(fFileName.toLowerCase())) return false;
      if (fDocType && d.document_type !== fDocType) return false;
      if (fSourceType && (d.source_type || 'external') !== fSourceType) return false;
      if (fOtpMethod && d.otp_method !== fOtpMethod) return false;
      if (fSigner && !d.signer_name?.toLowerCase().includes(fSigner.toLowerCase())) return false;
      if (fRequester && !d.requested_by_name?.toLowerCase().includes(fRequester.toLowerCase())) return false;
      if (fTaskNumber && !d.task_number?.toLowerCase().includes(fTaskNumber.toLowerCase())) return false;
      if (fHash && !d.verification_hash?.toLowerCase().includes(fHash.toLowerCase())) return false;
      if (fCompany && !d.company_name?.toLowerCase().includes(fCompany.toLowerCase())) return false;
      return true;
    });
  }, [history, fFileName, fDocType, fSourceType, fOtpMethod, fSigner, fRequester, fTaskNumber, fHash]);

  const hasActiveFilter = fFileName || fDocType || fSourceType || fOtpMethod || fSigner || fRequester || fTaskNumber || fHash || fCompany;

  const clearFilters = () => {
    setFFileName(''); setFDocType(''); setFSourceType('');
    setFOtpMethod(''); setFSigner(''); setFRequester(''); setFTaskNumber(''); setFHash(''); setFCompany('');
  };

  return (
    <div className="p-4 md:p-6 max-w-full" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-teal-100 rounded-xl flex items-center justify-center">
            <RefreshCw className="w-5 h-5 text-teal-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">سجل التوقيعات والأختام</h1>
            <p className="text-sm text-gray-500">جميع المستندات التي قمت بتوقيعها أو تختيمها</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge className="bg-teal-100 text-teal-800 text-sm px-3 py-1">
            {filtered.length} من {history.length}
          </Badge>
          {hasActiveFilter && (
            <button onClick={clearFilters} className="text-xs text-red-500 hover:text-red-700 border border-red-200 rounded px-2 py-1 flex items-center gap-1">
              <Filter className="w-3 h-3" /> مسح التصفية
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
          </div>
        ) : history.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <PenTool className="w-16 h-16 mx-auto mb-3 text-gray-200" />
            <p>لا توجد مستندات موقّعة أو مختومة بعد</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse" style={{ minWidth: 1400 }}>
              <thead>
                <tr className="table-header-bg text-white">
                  <th className="px-3 py-3 text-center border-l border-white/20 w-10">#</th>
                  <th className="px-3 py-3 text-center border-l border-white/20">الشركة المرتبطة</th>
                  <th className="px-3 py-3 text-center border-l border-white/20">الملف</th>
                  <th className="px-3 py-3 text-center border-l border-white/20">تاريخ وصول الرسالة</th>
                  <th className="px-3 py-3 text-center border-l border-white/20">تاريخ التوقيع</th>
                  <th className="px-3 py-3 text-center border-l border-white/20">نوع العملية</th>
                  <th className="px-3 py-3 text-center border-l border-white/20">نوع التوقيع</th>
                  <th className="px-3 py-3 text-center border-l border-white/20">طالب التوقيع</th>
                  <th className="px-3 py-3 text-center border-l border-white/20">المخول بالتوقيع</th>
                  <th className="px-3 py-3 text-center border-l border-white/20">رقم المهمة / المستند</th>
                  <th className="px-3 py-3 text-center border-l border-white/20">طريقة الإرسال</th>
                  <th className="px-2 py-3 text-center border-l border-white/20 w-16">رمز التحقق</th>
                  <th className="px-3 py-3 text-center border-l border-white/20">المستلم</th>
                  <th className="px-3 py-3 text-center sticky left-0 bg-current z-10">الإجراءات</th>
                </tr>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <td className="px-2 py-1.5 border-l border-gray-200"></td>
                  <td className="px-2 py-1.5 border-l border-gray-200">
                   <FilterInput value={fCompany} onChange={setFCompany} placeholder="بحث..." />
                  </td>
                  <td className="px-2 py-1.5 border-l border-gray-200">
                   <FilterInput value={fFileName} onChange={setFFileName} placeholder="بحث..." />
                  </td>
                  <td className="px-2 py-1.5 border-l border-gray-200"></td>
                  <td className="px-2 py-1.5 border-l border-gray-200"></td>
                  <td className="px-2 py-1.5 border-l border-gray-200">
                    <FilterSelect value={fDocType} onChange={setFDocType} options={[
                      { value: '', label: 'الكل' },
                      { value: 'signature', label: 'توقيع' },
                      { value: 'stamp', label: 'ختم' },
                      { value: 'both', label: 'توقيع وختم' },
                    ]} />
                  </td>
                  <td className="px-2 py-1.5 border-l border-gray-200">
                    <FilterSelect value={fSourceType} onChange={setFSourceType} options={[
                      { value: '', label: 'الكل' },
                      { value: 'internal', label: 'داخلي' },
                      { value: 'external', label: 'خارجي' },
                    ]} />
                  </td>
                  <td className="px-2 py-1.5 border-l border-gray-200">
                    <FilterInput value={fRequester} onChange={setFRequester} placeholder="بحث..." />
                  </td>
                  <td className="px-2 py-1.5 border-l border-gray-200">
                    <FilterInput value={fSigner} onChange={setFSigner} placeholder="بحث..." />
                  </td>
                  <td className="px-2 py-1.5 border-l border-gray-200">
                    <FilterInput value={fTaskNumber} onChange={setFTaskNumber} placeholder="بحث..." />
                  </td>
                  <td className="px-2 py-1.5 border-l border-gray-200">
                    <FilterSelect value={fOtpMethod} onChange={setFOtpMethod} options={[
                      { value: '', label: 'الكل' },
                      { value: 'sms', label: 'رسالة نصية' },
                      { value: 'email', label: 'بريد إلكتروني' },
                    ]} />
                  </td>
                  <td className="px-2 py-1.5 border-l border-gray-200">
                    <FilterInput value={fHash} onChange={setFHash} placeholder="بحث..." />
                  </td>
                  <td className="px-2 py-1.5 border-l border-gray-200"></td>
                  <td className="px-2 py-1.5 sticky left-0 bg-gray-50 z-10"></td>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="text-center py-10 text-gray-400">لا توجد نتائج مطابقة للتصفية</td>
                  </tr>
                ) : filtered.map((doc, i) => {
                  const fileUrl = doc.signed_file_url || doc.original_file_url;
                  const dtInfo = docTypeLabel(doc.document_type);
                  const srcInfo = sourceTypeLabel(doc.source_type || 'external');
                  const otpInfo = otpMethodLabel(doc.otp_method);
                  const isInternal = (doc.source_type || 'external') === 'internal';

                  return (
                    <tr key={doc.id} className={i % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-gray-50 hover:bg-gray-100'}>
                      <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-500 text-xs">{i + 1}</td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 text-xs text-gray-700">
                        {doc.company_name || '—'}
                      </td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 max-w-[180px]">
                        <span className="truncate block text-xs" title={doc.original_file_name}>{doc.original_file_name}</span>
                      </td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 whitespace-nowrap text-xs">{formatDate(doc.otp_sent_at)}</td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 whitespace-nowrap text-xs">{formatDate(doc.sign_timestamp)}</td>
                      <td className="px-3 py-3 text-center border-l border-gray-200">
                        <Badge className={`text-xs ${dtInfo.color}`}>{dtInfo.label}</Badge>
                      </td>
                      <td className="px-3 py-3 text-center border-l border-gray-200">
                        <Badge className={`text-xs ${srcInfo.color}`}>{srcInfo.label}</Badge>
                      </td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 text-xs">
                        {isInternal
                          ? (doc.requested_by_name || '—')
                          : (doc.signer_name || doc.signer_email || '—')}
                      </td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 text-xs">{doc.signer_name || doc.signer_email || '—'}</td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 text-xs">
                        {isInternal ? (
                          <div className="flex flex-col items-center gap-0.5">
                            {doc.task_number && doc.task_id ? (
                              <button
                                onClick={() => setSelectedTaskId(doc.task_id)}
                                className="font-medium text-orange-600 hover:text-orange-800 hover:underline cursor-pointer"
                              >{doc.task_number}</button>
                            ) : doc.task_number ? (
                              <span className="font-medium text-orange-700">{doc.task_number}</span>
                            ) : null}
                            {doc.attachment_index != null && <span className="text-gray-500">مستند #{doc.attachment_index + 1}</span>}
                          </div>
                        ) : <span className="text-gray-400">—</span>}
                      </td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 text-xs">
                        {doc.otp_method ? (
                          <span className="flex items-center justify-center gap-1">
                            <span>{otpInfo.icon}</span>
                            <span>{otpInfo.label}</span>
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-2 py-3 text-center border-l border-gray-200 font-mono text-xs text-gray-500 w-16">
                       <span className="font-bold tracking-widest">{doc.otp_code || '—'}</span>
                      </td>
                      <td className="px-3 py-3 text-center border-l border-gray-200 text-xs text-gray-600">
                       {doc.otp_sent_to ? (
                         <div className="flex items-center justify-center gap-1.5">
                           <span className="font-mono">{doc.otp_sent_to}</span>
                           <CopyButton text={doc.otp_sent_to} />
                         </div>
                       ) : '—'}
                      </td>
                      <td className="px-3 py-3 text-center sticky left-0 z-10" style={{ background: i % 2 === 0 ? '#ffffff' : '#f9fafb' }}>
                        <div className="flex items-center justify-center border border-gray-200 rounded-lg overflow-hidden divide-x divide-x-reverse divide-gray-200">
                          <button
                            title="عرض المستند"
                            onClick={() => setPreviewDoc(doc)}
                            className="flex items-center gap-1 px-2 py-1.5 text-xs text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <div className="w-px bg-gray-200 self-stretch" />
                          <a
                            href={fileUrl}
                            download
                            target="_blank"
                            rel="noreferrer"
                            title="تنزيل"
                            className="flex items-center gap-1 px-2 py-1.5 text-xs text-teal-600 hover:bg-teal-50 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {previewDoc && <PreviewSlide doc={previewDoc} onClose={() => setPreviewDoc(null)} />}

      <TaskSlidePanel
        taskId={selectedTaskId}
        open={!!selectedTaskId}
        onOpenChange={(open) => { if (!open) setSelectedTaskId(null); }}
        currentUser={currentUser}
      />
    </div>
  );
}