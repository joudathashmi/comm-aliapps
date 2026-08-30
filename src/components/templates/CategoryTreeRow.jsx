import React from "react";
import { ChevronDown, ChevronLeft, Edit, Trash2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";

/**
 * صف تصنيف يعرض نفسه وأبناءه بشكل متكرر (تعشيش لانهائي).
 * numberRef: كائن { current } لترقيم تسلسلي عبر الشجرة كاملة.
 * expanded / onToggleExpand: حالة التوسيع مُدارة من الأب لضمان ثبات الترقيم.
 */
export default function CategoryTreeRow({
  node,
  depth,
  numberRef,
  allNodes,
  onEdit,
  onDelete,
  onToggle,
  onReorder,
  siblings,
  siblingIndex,
  isExpanded,
  onToggleExpand,
  canEdit = true,
  canDelete = true,
  selectable = false,
  selectedIds,
  onToggleSelect,
}) {
  const children = allNodes.filter((n) => n.parent_id === node.id);
  const hasChildren = children.length > 0;
  const expanded = isExpanded(node.id);
  const num = ++numberRef.current;
  const isChecked = selectable && selectedIds && selectedIds.has(node.id);

  return (
    <>
      <tr className="border-b border-gray-100 hover:bg-gray-50">
        {selectable && (
          <td className="px-3 py-3 text-center border-l border-gray-200">
            <Checkbox
              checked={isChecked}
              onCheckedChange={() => onToggleSelect && onToggleSelect(node.id)}
            />
          </td>
        )}
        <td className="px-3 py-3 text-center text-gray-500 border-l border-gray-200">{num}</td>
        <td className="px-3 py-3 text-center font-medium text-gray-800 border-l border-gray-200">
          <div className="flex items-center" style={{ paddingRight: `${depth * 22}px` }}>
            {hasChildren ? (
              <button
                onClick={() => onToggleExpand(node.id)}
                className="p-0.5 rounded hover:bg-gray-200 ml-1 shrink-0"
                title={expanded ? "طي" : "توسيع"}
              >
                {expanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronLeft className="w-4 h-4 rotate-90" />
                )}
              </button>
            ) : (
              <span className="inline-block w-5 ml-1 shrink-0" />
            )}
            <span className="truncate">{node.name}</span>
          </div>
        </td>
        <td className="px-3 py-3 text-center text-gray-600 border-l border-gray-200">{node.company_name || "-"}</td>
        <td className="px-3 py-3 text-center text-gray-600 border-l border-gray-200">{node.department_name || "-"}</td>
        <td className="px-3 py-3 text-center border-l border-gray-200">
          <div className="flex items-center justify-center gap-1">
            <button
              onClick={() => onReorder({ id: node.id, direction: "up", list: siblings })}
              disabled={siblingIndex === 0 || !canEdit}
              className="p-1 rounded hover:bg-gray-200 disabled:opacity-30"
              title="تحريك لأعلى"
            >
              <ChevronDown className="w-4 h-4 rotate-180" />
            </button>
            <span className="text-gray-600 w-6">{node.order ?? siblingIndex}</span>
            <button
              onClick={() => onReorder({ id: node.id, direction: "down", list: siblings })}
              disabled={siblingIndex === siblings.length - 1 || !canEdit}
              className="p-1 rounded hover:bg-gray-200 disabled:opacity-30"
              title="تحريك لأسفل"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </td>
        <td className="px-3 py-3 text-center border-l border-gray-200">
          <div className="flex items-center justify-center">
            <Switch
              checked={node.is_active !== false}
              disabled={!canEdit}
              onCheckedChange={() => {
                const turningActive = node.is_active === false;
                if (turningActive && node.parent_id) {
                  const parent = allNodes.find((n) => n.id === node.parent_id);
                  if (parent && parent.is_active === false) {
                    alert("يجب تفعيل التصنيف الأب أولاً قبل تفعيل هذا التصنيف.");
                    return;
                  }
                }
                onToggle({ id: node.id, isActive: !(node.is_active !== false) });
              }}
              className="data-[state=checked]:bg-green-500 data-[state=unchecked]:bg-gray-300"
            />
          </div>
        </td>
        <td className="px-3 py-3 text-center sticky left-0 bg-white z-10">
          <div className="flex items-center justify-center gap-1">
            {canEdit && (
              <button onClick={() => onEdit(node)} className="p-1.5 rounded hover:bg-blue-50 text-blue-600" title="تعديل">
                <Edit className="w-4 h-4" />
              </button>
            )}
            {canDelete && (
              <button
                onClick={() => onDelete(node)}
                className="p-1.5 rounded hover:bg-red-50 text-red-600"
                title="حذف"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            {!canEdit && !canDelete && <span className="text-gray-300 text-xs">—</span>}
          </div>
        </td>
      </tr>
      {expanded && hasChildren && (
        <>
          {children.map((child, i) => (
            <CategoryTreeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              numberRef={numberRef}
              allNodes={allNodes}
              onEdit={onEdit}
              onDelete={onDelete}
              onToggle={onToggle}
              onReorder={onReorder}
              siblings={children}
              siblingIndex={i}
              isExpanded={isExpanded}
              onToggleExpand={onToggleExpand}
              canEdit={canEdit}
              canDelete={canDelete}
              selectable={selectable}
              selectedIds={selectedIds}
              onToggleSelect={onToggleSelect}
            />
          ))}
        </>
      )}
    </>
  );
}