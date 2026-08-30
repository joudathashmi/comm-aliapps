import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Eye, EyeOff, Pencil, Trash2, FileSpreadsheet, FileUp } from 'lucide-react';
import FilterDropdown from './FilterDropdown';

export default function CardsTabContent({
  filtered, loading, selectedCards, allCardsSelected, toggleAllCards, toggleOneCard,
  revealedCards, toggleReveal, maskCard,
  companiesMap, typesMap, categoriesMap, usagesMap, usersMap,
  filters, setFilters,
  cardCompanyOptions, cardTypeOptions, cardCategoryOptions, cardCustodianOptions, cardUsageOptions,
  onAdd, onEdit, onDelete, onDeleteSelected, onImport, onExport,
  showCardsImport, setShowCardsImport,
  hasCwPerm,
  ImportDialog, importDialogProps,
  ConfirmDeleteDialog, confirmDelete, setConfirmDelete, delSelectedCards
}) {
  return (
    <>
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {hasCwPerm('card_wallet_cards_add') && (
          <Button onClick={onAdd}>
            <Plus className="w-4 h-4 ml-1" /> إضافة بطاقة
          </Button>
        )}
        {hasCwPerm('card_wallet_cards_import') && (
          <Button variant="outline" size="sm" onClick={() => setShowCardsImport(true)} className="gap-1">
            <FileUp className="w-4 h-4" /> استيراد Excel
          </Button>
        )}
        {hasCwPerm('card_wallet_cards_export') && (
          <Button variant="outline" size="sm" onClick={onExport} className="gap-1">
            <FileSpreadsheet className="w-4 h-4" /> تصدير Excel
          </Button>
        )}
        {selectedCards.length > 0 && hasCwPerm('card_wallet_cards_delete') && (
          <Button variant="destructive" size="sm" onClick={onDeleteSelected}>
            <Trash2 className="w-4 h-4 ml-1" /> حذف المحدد ({selectedCards.length})
          </Button>
        )}
      </div>

      {hasCwPerm('card_wallet_cards_import') && (
        <ImportDialog open={showCardsImport} onClose={() => setShowCardsImport(false)} {...importDialogProps} />
      )}

      <div className="border rounded-lg overflow-x-auto">
        <table className="w-full text-sm text-center">
          <thead>
            <tr className="table-header-bg">
              <th className="p-2 border-l w-10">
                <input type="checkbox" checked={allCardsSelected} onChange={toggleAllCards} className="w-4 h-4 cursor-pointer" />
              </th>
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
              <td className="p-1 border-l border-b">
                <FilterDropdown value={filters.company} onChange={v => setFilters(f => ({ ...f, company: v }))} options={cardCompanyOptions} placeholder="الكل" />
              </td>
              <td className="p-1 border-l border-b">
                <input placeholder="بحث..." value={filters.name} onChange={e => setFilters(f => ({ ...f, name: e.target.value }))} style={{ color: '#111827', backgroundColor: '#fff', border: '1px solid #d1d5db', borderRadius: '4px', padding: '0 6px', height: '28px', width: '100%', fontSize: '12px', textAlign: 'right' }} />
              </td>
              <td className="p-1 border-l border-b"></td>
              <td className="p-1 border-l border-b">
                <input placeholder="بحث..." value={filters.issuer} onChange={e => setFilters(f => ({ ...f, issuer: e.target.value }))} style={{ color: '#111827', backgroundColor: '#fff', border: '1px solid #d1d5db', borderRadius: '4px', padding: '0 6px', height: '28px', width: '100%', fontSize: '12px', textAlign: 'right' }} />
              </td>
              <td className="p-1 border-l border-b">
                <FilterDropdown value={filters.type} onChange={v => setFilters(f => ({ ...f, type: v }))} options={cardTypeOptions} placeholder="الكل" />
              </td>
              <td className="p-1 border-l border-b">
                <FilterDropdown value={filters.category} onChange={v => setFilters(f => ({ ...f, category: v }))} options={cardCategoryOptions} placeholder="الكل" />
              </td>
              <td className="p-1 border-l border-b">
                <FilterDropdown value={filters.custodian} onChange={v => setFilters(f => ({ ...f, custodian: v }))} options={cardCustodianOptions} placeholder="الكل" />
              </td>
              <td className="p-1 border-l border-b">
                <FilterDropdown value={filters.usage} onChange={v => setFilters(f => ({ ...f, usage: v }))} options={cardUsageOptions} placeholder="الكل" />
              </td>
              <td className="p-1 border-l border-b"></td>
              <td className="p-1 border-b sticky left-0" style={{ backgroundColor: '#f3f4f6' }}>
                <button onClick={() => setFilters({ name: '', issuer: '', type: '', category: '', custodian: '', usage: '', company: '' })} style={{ color: '#ef4444', fontSize: '12px', whiteSpace: 'nowrap' }}>مسح الكل</button>
              </td>
            </tr>
            {loading && <tr><td colSpan={11} className="p-8 text-gray-400">جاري التحميل...</td></tr>}
            {!loading && filtered.length === 0 && <tr><td colSpan={11} className="p-8 text-gray-400">لم يتم العثور على بطاقات.</td></tr>}
            {filtered.map(card => (
              <tr key={card.id} className={`border-t hover:bg-gray-50 ${selectedCards.includes(card.id) ? 'bg-teal-50' : ''}`}>
                <td className="p-3 border-l">
                  <input type="checkbox" checked={selectedCards.includes(card.id)} onChange={() => toggleOneCard(card.id)} className="w-4 h-4 cursor-pointer" />
                </td>
                <td className="p-3 border-l text-gray-600">{companiesMap[card.company_id] || '-'}</td>
                <td className="p-3 border-l font-medium">{card.full_name_on_card}</td>
                <td className="p-3 border-l font-mono">
                  <div className="flex items-center justify-center gap-1">
                    <span>{revealedCards[card.id] ? card.card_number : maskCard(card.card_number)}</span>
                    <button onClick={() => toggleReveal(card.id)} className="text-gray-400 hover:text-gray-700">
                      {revealedCards[card.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </td>
                <td className="p-3 border-l">{card.issuer_name || '-'}</td>
                <td className="p-3 border-l">{card.card_type_id ? <Badge variant="outline">{typesMap[card.card_type_id] || '...'}</Badge> : '-'}</td>
                <td className="p-3 border-l">{card.card_category_id ? <Badge variant="secondary">{categoriesMap[card.card_category_id] || '...'}</Badge> : '-'}</td>
                <td className="p-3 border-l">{usersMap[card.custodian_id] || '-'}</td>
                <td className="p-3 border-l">
                  <div className="flex flex-wrap gap-1 justify-center">
                    {(card.card_usage_ids || []).map(id => <Badge key={id} variant="secondary">{usagesMap[id] || '...'}</Badge>)}
                    {(!card.card_usage_ids || card.card_usage_ids.length === 0) && '-'}
                  </div>
                </td>
                <td className="p-3 border-l">{card.expiry_date || '-'}</td>
                <td className="p-3 sticky left-0 bg-white border-r">
                  <div className="flex items-center justify-center gap-1">
                    {hasCwPerm('card_wallet_cards_edit') && (
                      <Button size="icon" variant="ghost" onClick={() => onEdit(card)}><Pencil className="w-4 h-4" /></Button>
                    )}
                    {hasCwPerm('card_wallet_cards_delete') && (
                      <Button size="icon" variant="ghost" className="text-red-500" onClick={() => onDelete(card.id, card.full_name_on_card)}><Trash2 className="w-4 h-4" /></Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}