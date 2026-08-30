import React from "react";
import { ChevronLeft, ChevronDown } from "lucide-react";

/**
 * شجرة تصنيفات القسم: تعرض التصنيفات متداخلة حسب parent_id
 * props:
 *   categories: قائمة التصنيفات التابعة لقسم معين (تتضمن parent_id)
 *   activeCategory: id التصنيف النشط حالياً
 *   onSelect: (categoryId) => void
 */
export default function DeptCategoryTree({ categories, activeCategory, onSelect }) {
  // بناء خريطة الأبناء لكل أب
  const childrenMap = React.useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      const pid = c.parent_id || "root";
      if (!map[pid]) map[pid] = [];
      map[pid].push(c);
    });
    return map;
  }, [categories]);

  const [expanded, setExpanded] = React.useState({});
  const toggle = (id) => setExpanded((p) => ({ ...p, [id]: !p[id] }));

  const renderNode = (node, depth = 0) => {
    const kids = (childrenMap[node.id] || []).filter((k) => k.is_active !== false);
    const hasKids = kids.length > 0;
    const isOpen = expanded[node.id];
    const isActive = activeCategory === node.id;

    return (
      <div key={node.id}>
        <div
          className="flex items-center rounded-md transition-colors"
          style={{ paddingRight: `${depth * 14}px` }}
        >
          {hasKids ? (
            <button
              onClick={() => toggle(node.id)}
              className="p-1 hover:bg-gray-100 rounded shrink-0"
              type="button"
            >
              {isOpen ? (
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5 text-gray-400" />
              )}
            </button>
          ) : (
            <span className="w-[22px] shrink-0" />
          )}
          <button
            onClick={() => onSelect(node.id)}
            className={`flex-1 text-right px-2 py-1.5 rounded-md text-sm transition-colors ${
              isActive
                ? "bg-blue-50 text-blue-700 font-medium"
                : "hover:bg-gray-50 text-gray-600"
            }`}
          >
            {node.name}
          </button>
        </div>
        {hasKids && isOpen && (
          <div className="border-r border-gray-200 mr-2">
            {kids.map((k) => renderNode(k, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const roots = (childrenMap["root"] || []).filter((r) => r.is_active !== false);
  return <div className="space-y-0.5">{roots.map((n) => renderNode(n, 0))}</div>;
}