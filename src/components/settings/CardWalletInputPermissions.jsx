import React, { useState, useRef, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Search, ChevronDown } from "lucide-react";

// Dropdown مع بحث وتحديد الكل
function MultiSelectDropdown({ items, selectedIds, onChange, labelKey = 'name', emptyText = 'لا توجد عناصر', placeholder }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = items.filter(i => (i[labelKey] || i.name || '').includes(search));
  const allSelected = items.length > 0 && items.every(i => selectedIds.includes(i.id));
  const someSelected = selectedIds.length > 0;

  const toggle = (id) => {
    if (selectedIds.includes(id)) onChange(selectedIds.filter(x => x !== id));
    else onChange([...selectedIds, id]);
  };

  const toggleAll = () => {
    if (allSelected) onChange([]);
    else onChange(items.map(i => i.id));
  };

  const label = someSelected
    ? `${selectedIds.length} عنصر محدد`
    : (placeholder || 'لم يتم اختيار أي عنصر (لن يُعرض شيء)');

  return (
    <div ref={ref} className="relative" dir="rtl">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between border rounded-lg px-3 py-2.5 bg-white hover:bg-gray-50 transition-colors text-sm"
      >
        <span className={someSelected ? 'text-gray-800 font-medium' : 'text-gray-400'}>{label}</span>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute top-full right-0 left-0 z-50 bg-white border rounded-lg shadow-xl mt-1 overflow-hidden">
          <div className="p-2 border-b bg-gray-50">
            <div className="relative">
              <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                autoFocus
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="بحث..."
                className="w-full border rounded-md pr-8 pl-3 py-1.5 text-sm text-right outline-none focus:border-teal-500 bg-white"
                onClick={e => e.stopPropagation()}
              />
            </div>
          </div>

          <div
            className={`flex items-center gap-3 px-3 py-2.5 border-b cursor-pointer hover:bg-gray-50 ${allSelected ? 'bg-teal-50' : ''}`}
            onClick={toggleAll}
          >
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleAll}
              className="w-4 h-4 accent-teal-600 cursor-pointer"
              onClick={e => e.stopPropagation()}
            />
            <span className={`text-sm font-semibold ${allSelected ? 'text-teal-700' : 'text-gray-700'}`}>تحديد الكل</span>
            {allSelected && <span className="text-teal-500 text-xs mr-auto">✓</span>}
          </div>

          <div className="max-h-52 overflow-y-auto">
            {filtered.length === 0 && (
              <div className="p-4 text-center text-sm text-gray-400">{emptyText}</div>
            )}
            {filtered.map(item => {
              const selected = selectedIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => toggle(item.id)}
                  className={`flex items-center gap-3 px-3 py-2.5 border-b last:border-b-0 cursor-pointer hover:bg-gray-50 ${selected ? 'bg-teal-50' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggle(item.id)}
                    className="w-4 h-4 accent-teal-600 cursor-pointer"
                    onClick={e => e.stopPropagation()}
                  />
                  <span className={`text-sm flex-1 ${selected ? 'font-medium text-teal-700' : 'text-gray-700'}`}>
                    {item[labelKey] || item.name}
                  </span>
                  {selected && <span className="text-teal-500 text-xs">✓</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// قسم صلاحية واحد
function PermissionSection({ title, colorClass, bgClass, borderClass, switchChecked, onSwitchChange, badge, children }) {
  return (
    <div className="border rounded-lg p-4 bg-white">
      <div className="grid grid-cols-2 gap-6 items-start">
        <div className="text-right space-y-3">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-base font-semibold text-gray-900">{title}</h3>
            <Badge variant="secondary" className="text-xs">{badge}</Badge>
          </div>
          <div className={`flex items-center gap-3 p-3 rounded-lg border ${bgClass} ${borderClass}`}>
            <Switch checked={switchChecked} onCheckedChange={onSwitchChange} />
            <div>
              <p className={`text-sm font-semibold ${colorClass}`}>إظهار الكل (بما في ذلك الحاضر والمستقبل)</p>
              <p className={`text-xs mt-0.5 ${colorClass} opacity-75`}>منح الصلاحية لجميع العناصر الحالية والمستقبلية تلقائياً</p>
            </div>
          </div>
          {!switchChecked && (
            <p className="text-sm text-red-500 font-medium">إذا لم تختر أي عنصر، لن يتمكن المستخدمون من رؤية أي عنصر</p>
          )}
        </div>
        <div className={switchChecked ? 'opacity-50 pointer-events-none' : ''}>
          {children}
        </div>
      </div>
    </div>
  );
}

// خريطة الشاشة -> إعدادات القسم
const SCREEN_CONFIG = {
  cw_cards: {
    title: 'البطاقات المسموح برؤيتها',
    permKey: 'cw_cards_permissions',
    dataKey: 'cards',
    labelKey: 'full_name_on_card',
    colorClass: 'text-teal-800',
    bgClass: 'bg-teal-50',
    borderClass: 'border-teal-200',
  },
  cw_types: {
    title: 'أنواع البطاقات المسموح بها',
    permKey: 'cw_types_permissions',
    dataKey: 'cardTypes',
    labelKey: 'name',
    colorClass: 'text-blue-800',
    bgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
  },
  cw_categories: {
    title: 'تصنيفات البطاقات المسموح بها',
    permKey: 'cw_categories_permissions',
    dataKey: 'cardCategories',
    labelKey: 'name',
    colorClass: 'text-purple-800',
    bgClass: 'bg-purple-50',
    borderClass: 'border-purple-200',
  },
  cw_usages: {
    title: 'استخدامات البطاقات المسموح بها',
    permKey: 'cw_usages_permissions',
    dataKey: 'cardUsages',
    labelKey: 'name',
    colorClass: 'text-orange-800',
    bgClass: 'bg-orange-50',
    borderClass: 'border-orange-200',
  },
  cw_issuers: {
    title: 'الجهات المصدرة / البنوك المسموح بها',
    permKey: 'cw_issuers_permissions',
    dataKey: 'cardIssuers',
    labelKey: 'name',
    colorClass: 'text-green-800',
    bgClass: 'bg-green-50',
    borderClass: 'border-green-200',
  },
  // شاشة card_wallet (الرئيسية) - تعرض جميع الأقسام
  card_wallet: null,
};

export default function CardWalletInputPermissions({ formData, setFormData, selectedScreen = 'card_wallet' }) {
  const { data: cards = [] } = useQuery({
    queryKey: ['cards-for-permissions'],
    queryFn: () => base44.entities.Card.list('-created_date'),
  });
  const { data: cardTypes = [] } = useQuery({
    queryKey: ['card-types-for-permissions'],
    queryFn: () => base44.entities.CardType.list(),
  });
  const { data: cardCategories = [] } = useQuery({
    queryKey: ['card-categories-for-permissions'],
    queryFn: () => base44.entities.CardCategory.list(),
  });
  const { data: cardUsages = [] } = useQuery({
    queryKey: ['card-usages-for-permissions'],
    queryFn: () => base44.entities.CardUsage.list(),
  });
  const { data: cardIssuers = [] } = useQuery({
    queryKey: ['card-issuers-for-permissions'],
    queryFn: () => base44.entities.CardIssuer.list(),
  });

  const dataMap = { cards, cardTypes, cardCategories, cardUsages, cardIssuers };

  const updatePerm = (permKey, key, value) => {
    setFormData(prev => ({
      ...prev,
      [permKey]: { ...(prev[permKey] || {}), [key]: value }
    }));
  };

  // تحديد الأقسام التي ستُعرض
  const config = SCREEN_CONFIG[selectedScreen];

  // إذا شاشة فرعية محددة، اعرض قسمها فقط
  if (config) {
    const items = dataMap[config.dataKey] || [];
    const perm = formData[config.permKey] || {};
    return (
      <div className="p-4" dir="rtl">
        <PermissionSection
          title={config.title}
          colorClass={config.colorClass}
          bgClass={config.bgClass}
          borderClass={config.borderClass}
          switchChecked={perm.allow_all === true}
          onSwitchChange={(checked) => updatePerm(config.permKey, 'allow_all', checked)}
          badge={perm.allow_all ? 'الكل' : `${items.length}/${(perm.allowed_ids || []).length}`}
        >
          <MultiSelectDropdown
            items={items}
            selectedIds={perm.allow_all ? [] : (perm.allowed_ids || [])}
            onChange={(ids) => updatePerm(config.permKey, 'allowed_ids', ids)}
            labelKey={config.labelKey}
            emptyText="لا توجد عناصر معرّفة"
          />
        </PermissionSection>
      </div>
    );
  }

  // شاشة card_wallet الرئيسية - اعرض جميع الأقسام
  const allSections = [
    { ...SCREEN_CONFIG.cw_cards, items: cards },
    { ...SCREEN_CONFIG.cw_types, items: cardTypes },
    { ...SCREEN_CONFIG.cw_categories, items: cardCategories },
    { ...SCREEN_CONFIG.cw_usages, items: cardUsages },
    { ...SCREEN_CONFIG.cw_issuers, items: cardIssuers },
  ];

  return (
    <div className="p-4 space-y-4" dir="rtl">
      {allSections.map(s => {
        const perm = formData[s.permKey] || {};
        return (
          <PermissionSection
            key={s.permKey}
            title={s.title}
            colorClass={s.colorClass}
            bgClass={s.bgClass}
            borderClass={s.borderClass}
            switchChecked={perm.allow_all === true}
            onSwitchChange={(checked) => updatePerm(s.permKey, 'allow_all', checked)}
            badge={perm.allow_all ? 'الكل' : `${s.items.length}/${(perm.allowed_ids || []).length}`}
          >
            <MultiSelectDropdown
              items={s.items}
              selectedIds={perm.allow_all ? [] : (perm.allowed_ids || [])}
              onChange={(ids) => updatePerm(s.permKey, 'allowed_ids', ids)}
              labelKey={s.labelKey}
              emptyText="لا توجد عناصر معرّفة"
            />
          </PermissionSection>
        );
      })}
    </div>
  );
}