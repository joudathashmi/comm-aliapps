import React, { useState, useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Eye, EyeOff, Pencil, Trash2 } from 'lucide-react';
import FilterDropdown from './FilterDropdown';

function maskCard(num) {
  if (!num) return '****';
  const clean = num.replace(/\s/g, '');
  if (clean.length <= 4) return clean;
  return '**** **** **** ' + clean.slice(-4);
}

const filterInputStyle = {
  color: '#111827',
  backgroundColor: '#ffffff',
  border: '1px solid #d1d5db',
  borderRadius: '4px',
  padding: '0 6px',
  height: '28px',
  width: '100%',
  fontSize: '12px',
  textAlign: 'right',
  outline: 'none',
};

export default function OverviewTab({
  cards = [],
  cardTypes = [],
  cardUsages = [],
  cardCategories = [],
  users = [],
  companies = [],
  onEdit,
  onDelete,
}) {
  const [revealedCards, setRevealedCards] = useState({});
  const [filters, setFilters] = useState({
    company: '', name: '', card_number: '', issuer: '',
    type: '', category: '', custodian: '', usage: '', expiry: ''
  });

  const typesMap = useMemo(() => Object.fromEntries(cardTypes.map(t => [t.id, t.name])), [cardTypes]);
  const usagesMap = useMemo(() => Object.fromEntries(cardUsages.map(u => [u.id, u.name])), [cardUsages]);
  const categoriesMap = useMemo(() => Object.fromEntries(cardCategories.map(c => [c.id, c.name])), [cardCategories]);
  const usersMap = useMemo(() => Object.fromEntries(users.map(u => [u.id, u.display_name || u.full_name || u.email])), [users]);
  const usersImageMap = useMemo(() => Object.fromEntries(users.map(u => [u.id, u.profile_image || null])), [users]);
  const companiesMap = useMemo(() => Object.fromEntries(companies.map(c => [c.id, c.company_name])), [companies]);

  const expandedRows = useMemo(() => {
    const rows = [];
    for (const card of cards) {
      const usageIds = card.card_usage_ids && card.card_usage_ids.length > 0
        ? card.card_usage_ids
        : [null];
      for (const usageId of usageIds) {
        rows.push({ ...card, _usageId: usageId });
      }
    }
    return rows;
  }, [cards]);

  const filtered = useMemo(() => expandedRows.filter(row => {
    if (filters.company && row.company_id !== filters.company) return false;
    if (filters.name && !(row.full_name_on_card || '').includes(filters.name)) return false;
    if (filters.card_number && !(row.card_number || '').includes(filters.card_number)) return false;
    if (filters.issuer && !(row.issuer_name || '').toLowerCase().includes(filters.issuer.toLowerCase())) return false;
    if (filters.type && row.card_type_id !== filters.type) return false;
    if (filters.category && row.card_category_id !== filters.category) return false;
    if (filters.custodian && row.custodian_id !== filters.custodian) return false;
    if (filters.usage && row._usageId !== filters.usage) return false;
    if (filters.expiry && !(row.expiry_date || '').includes(filters.expiry)) return false;
    return true;
  }), [expandedRows, filters]);

  const setFilter = (key, val) => setFilters(f => ({ ...f, [key]: val }));
  const clearFilters = () => setFilters({ company: '', name: '', card_number: '', issuer: '', type: '', category: '', custodian: '', usage: '', expiry: '' });

  const sortedUsers = [...users].sort((a, b) =>
    parseInt(a.employee_number || '9999999', 10) - parseInt(b.employee_number || '9999999', 10)
  );

  // خيارات القوائم المنسدلة
  const companyOptions = companies.map(c => ({ value: c.id, label: c.company_name }));
  const typeOptions = cardTypes.map(t => ({ value: t.id, label: t.name }));
  const categoryOptions = cardCategories.map(c => ({ value: c.id, label: c.name }));
  const custodianOptions = sortedUsers.map(u => ({
    value: u.id,
    label: (u.employee_number ? `[${u.employee_number}] ` : '') + (u.display_name || u.full_name || u.email),
    image: u.profile_image || null,
    initials: (u.display_name || u.full_name || u.email || '?').charAt(0).toUpperCase(),
  }));
  const usageOptions = cardUsages.map(u => ({ value: u.id, label: u.name }));

  return (
    <div dir="rtl">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-gray-500">إجمالي السجلات: <strong>{filtered.length}</strong></p>
        <Button variant="outline" size="sm" onClick={clearFilters}>مسح الفلاتر</Button>
      </div>

      <div className="border rounded-lg overflow-x-auto">
        <table className="w-full text-sm text-center">
          <thead>
            <tr className="table-header-bg">
              <th className="p-3 border-l">#</th>
              <th className="p-3 border-l">الشركة</th>
              <th className="p-3 border-l">اسم حامل البطاقة</th>
              <th className="p-3 border-l">رقم البطاقة</th>
              <th className="p-3 border-l">الجهة المصدرة</th>
              <th className="p-3 border-l">النوع</th>
              <th className="p-3 border-l">التصنيف</th>
              <th className="p-3 border-l">في عهدة</th>
              <th className="p-3 border-l">الاستخدامات</th>
              <th className="p-3 border-l">تاريخ الانتهاء</th>
              <th className="p-3 sticky left-0 table-header-bg w-24">الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            {/* صف الفلاتر */}
            <tr style={{ backgroundColor: '#f3f4f6' }}>
              <td className="p-1 border-l border-b"></td>
              <td className="p-1 border-l border-b">
                <FilterDropdown value={filters.company} onChange={v => setFilter('company', v)} options={companyOptions} placeholder="الكل" />
              </td>
              <td className="p-1 border-l border-b">
                <input placeholder="بحث..." value={filters.name} onChange={e => setFilter('name', e.target.value)} style={filterInputStyle} />
              </td>
              <td className="p-1 border-l border-b">
                <input placeholder="بحث..." value={filters.card_number} onChange={e => setFilter('card_number', e.target.value)} style={filterInputStyle} />
              </td>
              <td className="p-1 border-l border-b">
                <input placeholder="بحث..." value={filters.issuer} onChange={e => setFilter('issuer', e.target.value)} style={filterInputStyle} />
              </td>
              <td className="p-1 border-l border-b">
                <FilterDropdown value={filters.type} onChange={v => setFilter('type', v)} options={typeOptions} placeholder="الكل" />
              </td>
              <td className="p-1 border-l border-b">
                <FilterDropdown value={filters.category} onChange={v => setFilter('category', v)} options={categoryOptions} placeholder="الكل" />
              </td>
              <td className="p-1 border-l border-b">
                <FilterDropdown value={filters.custodian} onChange={v => setFilter('custodian', v)} options={custodianOptions} placeholder="الكل" />
              </td>
              <td className="p-1 border-l border-b">
                <FilterDropdown value={filters.usage} onChange={v => setFilter('usage', v)} options={usageOptions} placeholder="الكل" />
              </td>
              <td className="p-1 border-l border-b">
                <input placeholder="بحث..." value={filters.expiry} onChange={e => setFilter('expiry', e.target.value)} style={filterInputStyle} />
              </td>
              <td className="p-1 border-b sticky left-0" style={{ backgroundColor: '#f3f4f6' }}></td>
            </tr>

            {/* بيانات الجدول */}
            {filtered.length === 0 && (
              <tr><td colSpan={11} className="p-8 text-gray-400">لا توجد بيانات مطابقة للفلاتر المحددة.</td></tr>
            )}
            {filtered.map((row, idx) => (
              <tr key={`${row.id}-${row._usageId || 'none'}-${idx}`} className="border-t hover:bg-gray-50">
                <td className="p-3 border-l text-gray-400 text-xs">{idx + 1}</td>
                <td className="p-3 border-l">{companiesMap[row.company_id] || '-'}</td>
                <td className="p-3 border-l font-medium">{row.full_name_on_card}</td>
                <td className="p-3 border-l font-mono">
                  <div className="flex items-center justify-center gap-1">
                    <span>{revealedCards[`${row.id}-${row._usageId}`] ? row.card_number : maskCard(row.card_number)}</span>
                    <button onClick={() => setRevealedCards(p => ({ ...p, [`${row.id}-${row._usageId}`]: !p[`${row.id}-${row._usageId}`] }))}
                      className="text-gray-400 hover:text-gray-700">
                      {revealedCards[`${row.id}-${row._usageId}`] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </td>
                <td className="p-3 border-l">{row.issuer_name || '-'}</td>
                <td className="p-3 border-l">
                  {row.card_type_id ? <Badge variant="outline">{typesMap[row.card_type_id] || '...'}</Badge> : '-'}
                </td>
                <td className="p-3 border-l">
                  {row.card_category_id ? <Badge variant="secondary">{categoriesMap[row.card_category_id] || '...'}</Badge> : '-'}
                </td>
                <td className="p-3 border-l">
                  {row.custodian_id ? (
                    <div className="flex items-center justify-center gap-2">
                      {usersImageMap[row.custodian_id] ? (
                        <img src={usersImageMap[row.custodian_id]} alt="" className="w-7 h-7 rounded-full object-cover shrink-0 border border-gray-200" />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-teal-500 to-blue-600 flex items-center justify-center shrink-0 text-white text-xs font-bold">
                          {(usersMap[row.custodian_id] || '?').charAt(0)}
                        </div>
                      )}
                      <span className="text-sm">{usersMap[row.custodian_id] || '-'}</span>
                    </div>
                  ) : '-'}
                </td>
                <td className="p-3 border-l">
                  {row._usageId ? (
                    <Badge variant="secondary" className="bg-teal-50 text-teal-700 border-teal-200">
                      {usagesMap[row._usageId] || '...'}
                    </Badge>
                  ) : '-'}
                </td>
                <td className="p-3 border-l">{row.expiry_date || '-'}</td>
                <td className="p-3 sticky left-0 bg-white border-r">
                  <div className="flex items-center justify-center gap-1">
                    <Button size="icon" variant="ghost" onClick={() => onEdit(row)}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" className="text-red-500" onClick={() => onDelete(row.id, row.full_name_on_card)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}