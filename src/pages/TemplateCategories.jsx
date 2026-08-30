import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight, Plus, Search, FolderTree, Edit, Trash2,
  Settings2, X, Save, ChevronDown, Layers, Download, Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose,
} from "@/components/ui/dialog";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { useToast } from "@/components/ui/use-toast";
import CategoryTreeRow from "@/components/templates/CategoryTreeRow";
import BulkAddCategoriesDialog from "@/components/categories/BulkAddCategoriesDialog";
import CopyCategoriesDialog from "@/components/categories/CopyCategoriesDialog";
import { exportCategoriesToExcel } from "@/components/categories/categoryBulkUtils";
import CompanyLogoSelect from "@/components/categories/CompanyLogoSelect";
import useHasPermission from "@/hooks/useHasPermission";

export default function TemplateCategories() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { hasPermission } = useHasPermission();
  const canCreate = hasPermission("templates_categories_create");
  const canEdit = hasPermission("templates_categories_edit");
  const canDelete = hasPermission("templates_categories_delete");
  const canBulkAdd = hasPermission("templates_categories_bulk_add");
  const canCopy = hasPermission("templates_categories_copy");
  const canExport = hasPermission("templates_categories_export");

  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [deptFilter, setDeptFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [expandedNodes, setExpandedNodes] = useState({});
  const toggleExpand = (id) => setExpandedNodes((p) => ({ ...p, [id]: p[id] === false }));
  const isNodeExpanded = (id) => expandedNodes[id] !== false;
  const [form, setForm] = useState({ name: "", company_id: "", company_name: "", department_id: "", department_name: "", order: 0, icon: "", is_active: true, parent_id: "" });
  const [bulkOpen, setBulkOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ["template-categories"],
    queryFn: () => base44.entities.TemplateCategory.list("order"),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ["companies-list-categories-mgmt"],
    queryFn: () => base44.entities.Company.list("created_date"),
  });

  // افتراضياً: عرض التصنيفات لأول شركة فقط (بدل "كل الشركات") لتجنّب إيهام المستخدم بالتكرار
  const companyFilterInitialized = React.useRef(false);
  React.useEffect(() => {
    if (!companyFilterInitialized.current && companies.length > 0) {
      const firstId = companies[0].id;
      if (firstId) {
        setCompanyFilter(firstId);
      }
      companyFilterInitialized.current = true;
    }
  }, [companies]);

  const { data: departments = [] } = useQuery({
    queryKey: ["departments-list-categories-mgmt"],
    queryFn: () => base44.entities.Department.list("created_date"),
  });

  // الأقسام المتاحة للشركة المختارة في النموذج
  const formDepartments = React.useMemo(() => {
    if (!form.company_id) return departments;
    return departments.filter((d) => d.company_id === form.company_id);
  }, [departments, form.company_id]);

  // أسماء الشركات الفريدة للفلترة
  const companyNames = React.useMemo(() => {
    return companies.map((c) => c.name || c.company_name).filter(Boolean);
  }, [companies]);

  // أسماء الأقسام الفريدة المرتبطة بالتصنيفات + الأقسام من كيان Department
  const departmentNames = React.useMemo(() => {
    const fromCats = categories.filter((c) => c.type === "category").map((c) => c.department_name).filter(Boolean);
    const fromDeps = departments.map((d) => d.department_name_ar).filter(Boolean);
    return Array.from(new Set([...fromDeps, ...fromCats])).sort((a, b) => a.localeCompare(b, "ar"));
  }, [categories, departments]);

  const filtered = React.useMemo(() => {
    return categories
      .filter((c) => c.type === "category")
      .filter((c) => {
        const matchesSearch = (c.name || "").toLowerCase().includes(search.trim().toLowerCase());
        const matchesCompany = companyFilter === "all" || c.company_id === companyFilter || c.company_name === companyFilter;
        const matchesDept = deptFilter === "all" || c.department_name === deptFilter;
        return matchesSearch && matchesCompany && matchesDept;
      })
      .sort((a, b) => {
        const byOrder = (a.order || 0) - (b.order || 0);
        if (byOrder !== 0) return byOrder;
        // عند تساوي الترتيب: الأقدم (created_date) في الأعلى، الأحدث في الأسفل
        return new Date(a.created_date || 0).getTime() - new Date(b.created_date || 0).getTime();
      });
  }, [categories, search, companyFilter, deptFilter]);

  // أقسام القائمة الجانبية مع عدّاد لكل قسم (ضمن الشركة المختارة)
  const sidebarDepartments = React.useMemo(() => {
    const base = categories.filter((c) => c.type === "category");
    const scoped = companyFilter === "all"
      ? base
      : base.filter((c) => c.company_id === companyFilter || c.company_name === companyFilter);
    const counts = {};
    scoped.forEach((c) => {
      const dn = c.department_name;
      if (dn) counts[dn] = (counts[dn] || 0) + 1;
    });
    const names = companyFilter === "all"
      ? departmentNames
      : departments.filter((d) => d.company_id === companyFilter).map((d) => d.department_name_ar).filter(Boolean);
    return Array.from(new Set(names))
      .sort((a, b) => a.localeCompare(b, "ar"))
      .map((n) => ({ name: n, count: counts[n] || 0 }));
  }, [categories, companyFilter, departmentNames, departments]);

  // عقد الجذر (التصنيفات بدون أب) ضمن المصفىة
  const rootCategories = React.useMemo(() => {
    return filtered.filter((c) => !c.parent_id);
  }, [filtered]);

  // قائمة الآباء المتاحة في النموذج: استثناء التصنيف الجاري تعديله وكل ذريّتيه لتجنّب الدورات
  const parentOptions = React.useMemo(() => {
    const getDescendantIds = (id) => {
      const ids = [id];
      let changed = true;
      while (changed) {
        changed = false;
        categories.forEach((c) => {
          if (c.parent_id && ids.includes(c.parent_id) && !ids.includes(c.id)) {
            ids.push(c.id);
            changed = true;
          }
        });
      }
      return ids;
    };
    const excluded = editing ? getDescendantIds(editing.id) : [];
    return categories
      .filter((c) => c.type === "category")
      .filter((c) => !excluded.includes(c.id))
      .filter((c) => !form.company_id || c.company_id === form.company_id);
  }, [categories, editing, form.company_id]);

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.TemplateCategory.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["template-categories"] });
      toast({ title: "✓ تمت الإضافة", description: "تمت إضافة التصنيف بنجاح" });
      setDialogOpen(false);
    },
    onError: (e) => toast({ title: "خطأ", description: e.message || "فشل الإضافة", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.TemplateCategory.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["template-categories"] });
      toast({ title: "✓ تم التعديل", description: "تم تحديث التصنيف بنجاح" });
      setDialogOpen(false);
    },
    onError: (e) => toast({ title: "خطأ", description: e.message || "فشل التعديل", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.TemplateCategory.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["template-categories"] });
      toast({ title: "✓ تم الحذف", description: "تم حذف التصنيف" });
      setDeleteTarget(null);
    },
    onError: (e) => toast({ title: "خطأ", description: e.message || "فشل الحذف", variant: "destructive" }),
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids) => {
      // جمع كل الأبناء (الذرية) للتصنيفات المحدادة لتجنّب أن تصبح يتيمة
      const allIds = new Set(ids);
      let changed = true;
      while (changed) {
        changed = false;
        categories.forEach((c) => {
          if (c.parent_id && allIds.has(c.parent_id) && !allIds.has(c.id)) {
            allIds.add(c.id);
            changed = true;
          }
        });
      }
      const arr = Array.from(allIds);
      // حذف دفعي
      for (let i = 0; i < arr.length; i += 100) {
        const batch = arr.slice(i, i + 100);
        await base44.entities.TemplateCategory.deleteMany({ id: { $in: batch } });
      }
      return { count: arr.length };
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["template-categories"] });
      toast({ title: "✓ تم الحذف", description: `تم حذف ${res.count} تصنيف` });
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
    },
    onError: (e) => toast({ title: "خطأ", description: e.message || "فشل الحذف", variant: "destructive" }),
  });

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // الصفوف الظاهرة فعلياً في الجدول (الجذر + الأبناء الموسّعة فقط)
  const visibleNodeIds = React.useMemo(() => {
    const result = [];
    const collect = (nodes) => {
      nodes.forEach((n) => {
        result.push(n.id);
        if (isNodeExpanded(n.id)) {
          collect(filtered.filter((c) => c.parent_id === n.id));
        }
      });
    };
    collect(rootCategories);
    return result;
  }, [rootCategories, filtered, expandedNodes]);

  const toggleSelectAllVisible = () => {
    const allSelected = visibleNodeIds.length > 0 && visibleNodeIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        visibleNodeIds.forEach((id) => next.delete(id));
      } else {
        visibleNodeIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const allVisibleSelected = visibleNodeIds.length > 0 && visibleNodeIds.every((id) => selectedIds.has(id));

  // تنظيف المعرّفات المختارة من أي معرّف لم يعد موجوداً (محو الأشباح)
  React.useEffect(() => {
    const validIds = new Set(categories.map((c) => c.id));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [categories]);

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }) => {
      // تحديث التصنيف نفسه
      await base44.entities.TemplateCategory.update(id, { is_active: isActive });

      // عند التعطيل فقط: تعطيل كل التصنيفات الفرعية التابعة تلقائياً
      if (isActive === false) {
        const getDescendantIds = (rootId) => {
          const ids = [];
          let changed = true;
          const current = [rootId];
          while (changed) {
            changed = false;
            categories.forEach((c) => {
              if (c.parent_id && current.includes(c.parent_id) && !current.includes(c.id)) {
                current.push(c.id);
                ids.push(c.id);
                changed = true;
              }
            });
          }
          return ids;
        };
        const childIds = getDescendantIds(id);
        if (childIds.length > 0) {
          await base44.entities.TemplateCategory.bulkUpdate(
            childIds.map((cid) => ({ id: cid, is_active: false }))
          );
        }
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["template-categories"] }),
    onError: (e) => toast({ title: "خطأ", description: e.message || "فشل التحديث", variant: "destructive" }),
  });

  const reorderMutation = useMutation({
    mutationFn: async ({ id, direction, list }) => {
      const idx = list.findIndex((x) => x.id === id);
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= list.length) return;
      const a = list[idx];
      const b = list[swapIdx];
      await Promise.all([
        base44.entities.TemplateCategory.update(a.id, { order: b.order || swapIdx }),
        base44.entities.TemplateCategory.update(b.id, { order: a.order || idx }),
      ]);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["template-categories"] }),
    onError: (e) => toast({ title: "خطأ", description: e.message || "فشل إعادة الترتيب", variant: "destructive" }),
  });

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: "",
      company_id: companyFilter !== "all" ? companyFilter : "",
      company_name: "",
      department_id: "",
      department_name: deptFilter !== "all" ? deptFilter : "",
      order: filtered.length,
      icon: "",
      is_active: true,
      parent_id: "",
    });
    setDialogOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      name: cat.name || "",
      company_id: cat.company_id || "",
      company_name: cat.company_name || "",
      department_id: cat.department_id || "",
      department_name: cat.department_name || "",
      order: cat.order || 0,
      icon: cat.icon || "",
      is_active: cat.is_active !== false,
      parent_id: cat.parent_id || "",
    });
    setDialogOpen(true);
  };

  // عند اختيار أب: وراثة الشركة والقسم منه تلقائياً
  const handleParentChange = (parentId) => {
    if (!parentId) {
      setForm((f) => ({ ...f, parent_id: "" }));
      return;
    }
    const parent = categories.find((c) => c.id === parentId);
    if (!parent) return;
    const selectedCompany = companies.find((c) => c.id === parent.company_id);
    const selectedDept = departments.find((d) => d.id === parent.department_id);
    setForm((f) => ({
      ...f,
      parent_id: parentId,
      company_id: parent.company_id || "",
      company_name: selectedCompany?.name || selectedCompany?.company_name || parent.company_name || "",
      department_id: parent.department_id || "",
      department_name: selectedDept?.department_name_ar || parent.department_name || "",
    }));
  };

  const handleSubmit = () => {
    if (!form.name.trim()) {
      toast({ title: "تنبيه", description: "اسم التصنيف مطلوب", variant: "destructive" });
      return;
    }
    if (!form.company_id) {
      toast({ title: "تنبيه", description: "الشركة المرتبطة مطلوبة", variant: "destructive" });
      return;
    }
    if (!form.department_id) {
      toast({ title: "تنبيه", description: "القسم المرتبط مطلوب", variant: "destructive" });
      return;
    }
    const selectedCompany = companies.find((c) => c.id === form.company_id);
    const selectedDept = departments.find((d) => d.id === form.department_id);
    const payload = {
      name: form.name.trim(),
      type: "category",
      company_id: form.company_id,
      company_name: selectedCompany?.name || selectedCompany?.company_name || form.company_name || "",
      department_id: form.department_id,
      department_name: selectedDept?.department_name_ar || form.department_name || "",
      parent_id: form.parent_id || null,
      order: Number(form.order) || 0,
      icon: form.icon || "",
      is_active: form.is_active,
    };
    if (editing) {
      updateMutation.mutate({ id: editing.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-4" dir="rtl">
      {/* الرأس */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => navigate(createPageUrl("TemplatesList"))} className="h-10">
            <ArrowRight className="w-5 h-5 ml-2" /> عودة
          </Button>
          <div>
            <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
              <Settings2 className="w-5 h-5" /> إدارة التصنيفات الفرعية
            </h1>
            <p className="text-sm text-gray-500">إضافة وتعديل وترتيب تصنيفات النماذج تحت كل قسم</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canCreate && (
            <Button onClick={openAdd} className="bg-blue-600 hover:bg-blue-700 text-white h-10">
              <Plus className="w-5 h-5 ml-2" /> تصنيف جديد
            </Button>
          )}
          {canDelete && selectedIds.size > 0 && (
            <Button onClick={() => setBulkDeleteOpen(true)} variant="outline" className="h-10 border-red-300 text-red-600 hover:bg-red-50">
              <Trash2 className="w-4 h-4 ml-2" /> حذف المحدد ({selectedIds.size})
            </Button>
          )}
          {canBulkAdd && (
            <Button variant="outline" onClick={() => setBulkOpen(true)} className="h-10">
              <Layers className="w-4 h-4 ml-2" /> إضافة دفعة
            </Button>
          )}
          {canCopy && (
            <Button variant="outline" onClick={() => setCopyOpen(true)} className="h-10">
              <Copy className="w-4 h-4 ml-2" /> نسخ لشركة
            </Button>
          )}
          {canExport && (
            <Button variant="outline" onClick={() => exportCategoriesToExcel(filtered, "template-categories.xlsx")} className="h-10">
              <Download className="w-4 h-4 ml-2" /> تصدير
            </Button>
          )}
        </div>
      </div>

      {/* البحث + الفلترة */}
      <div className="bg-white rounded-lg border border-gray-200 p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم التصنيف..."
            className="pr-9 h-10"
          />
        </div>
        <CompanyLogoSelect
          companies={companies}
          value={companyFilter}
          onChange={(v) => { setCompanyFilter(v); setDeptFilter("all"); }}
        />
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="h-10 px-3 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:border-blue-400"
        >
          <option value="all">كل الأقسام</option>
          {(companyFilter === "all" ? departmentNames : departments.filter((d) => d.company_id === companyFilter).map((d) => d.department_name_ar).filter(Boolean)).map((d, i) => (
            <option key={d || i} value={d}>{d}</option>
          ))}
        </select>
      </div>

      {/* القائمة الجانبية للأقسام + الجدول */}
      <div className="flex gap-4">
        <aside className="w-60 shrink-0 hidden md:block">
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden sticky top-4">
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
              <h3 className="font-semibold text-sm text-gray-700 flex items-center gap-2">
                <FolderTree className="w-4 h-4" /> الأقسام
              </h3>
            </div>
            <div className="p-2 max-h-[70vh] overflow-y-auto">
              <button
                onClick={() => setDeptFilter("all")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors mb-1 ${
                  deptFilter === "all" ? "bg-blue-50 text-blue-700 font-medium" : "hover:bg-gray-50 text-gray-600"
                }`}
              >
                <span>جميع الأقسام</span>
                <span className="text-xs text-gray-400">{categories.filter((c) => c.type === "category").length}</span>
              </button>
              {sidebarDepartments.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-4">لا توجد أقسام</p>
              ) : (
                sidebarDepartments.map((d) => (
                  <button
                    key={d.name}
                    onClick={() => setDeptFilter(d.name)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors mb-1 ${
                      deptFilter === d.name ? "bg-blue-50 text-blue-700 font-medium" : "hover:bg-gray-50 text-gray-600"
                    }`}
                  >
                    <span className="truncate text-right">{d.name}</span>
                    <span className="text-xs text-gray-400 shrink-0 mr-2">{d.count}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>
        <div className="flex-1 min-w-0">
      {/* الجدول */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="text-center py-12 text-gray-400">جاري التحميل...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12">
            <FolderTree className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">لا توجد تصنيفات</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b-2 border-gray-200">
                  {canDelete && (
                    <th className="px-3 py-3 font-semibold text-gray-600 text-center border-l border-gray-200">
                      <Checkbox
                        checked={allVisibleSelected}
                        onCheckedChange={toggleSelectAllVisible}
                        aria-label="تحديد الكل"
                      />
                    </th>
                  )}
                  {["م", "اسم التصنيف", "الشركة", "القسم المرتبط", "الترتيب", "الحالة", "إجراءات"].map((h, i) => (
                    <th
                      key={i}
                      className={`px-3 py-3 font-semibold text-gray-600 text-center border-l border-gray-200 last:border-l-0 ${
                        i === 6 ? "sticky left-0 bg-gray-50 z-10" : ""
                      }`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const numberRef = { current: 0 };
                  return rootCategories.map((cat, i) => (
                    <CategoryTreeRow
                      key={cat.id}
                      node={cat}
                      depth={0}
                      numberRef={numberRef}
                      allNodes={filtered}
                      onEdit={openEdit}
                      onDelete={setDeleteTarget}
                      onToggle={toggleActiveMutation.mutate}
                      onReorder={reorderMutation.mutate}
                      siblings={rootCategories}
                      siblingIndex={i}
                      isExpanded={isNodeExpanded}
                      onToggleExpand={toggleExpand}
                      canEdit={canEdit}
                      canDelete={canDelete}
                      selectable={canDelete}
                      selectedIds={selectedIds}
                      onToggleSelect={toggleSelect}
                    />
                  ));
                })()}
              </tbody>
            </table>
          </div>
        )}
        </div>
        </div>
      </div>

      {/* لوحة الإضافة/التعديل المنزلقة */}
      <Sheet open={dialogOpen} onOpenChange={setDialogOpen}>
        <SheetContent
          side="left"
          hideClose
          className="w-full sm:max-w-md p-0 overflow-y-auto flex flex-col"
        >
          {/* الرأس */}
          <SheetHeader className="flex flex-row items-center justify-between p-4 border-b border-gray-200 space-y-0">
            <SheetTitle className="text-base font-bold text-gray-800">
              {editing ? "تعديل التصنيف" : "تصنيف جديد"}
            </SheetTitle>
            <button
              onClick={() => setDialogOpen(false)}
              className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </SheetHeader>

          {/* الجسم */}
          <div className="flex-1 p-4 space-y-4" dir="rtl">
            <div>
              <Label className="mb-1.5 block">اسم التصنيف *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="مثال: نماذج الموارد البشرية"
                className="h-10"
              />
            </div>
            <div>
              <Label className="mb-1.5 block">التصنيف الأب (اختياري)</Label>
              <select
                value={form.parent_id}
                onChange={(e) => handleParentChange(e.target.value)}
                className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white focus:outline-none focus:border-blue-400 text-right"
              >
                <option value="">بدون (تصنيف رئيسي)</option>
                {parentOptions.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label className="mb-1.5 block">الشركة المرتبطة {!form.parent_id ? "*" : ""}</Label>
              <select
                value={form.company_id}
                onChange={(e) => setForm({ ...form, company_id: e.target.value, department_id: "", department_name: "" })}
                disabled={!!form.parent_id}
                className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white focus:outline-none focus:border-blue-400 text-right disabled:bg-gray-50 disabled:cursor-not-allowed"
              >
                <option value="">اختر الشركة</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>{c.name || c.company_name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label className="mb-1.5 block">القسم المرتبط {!form.parent_id ? "*" : ""}</Label>
              <select
                value={form.department_id}
                onChange={(e) => setForm({ ...form, department_id: e.target.value })}
                disabled={!form.company_id || !!form.parent_id}
                className="w-full h-10 px-3 border border-gray-200 rounded-md bg-white focus:outline-none focus:border-blue-400 text-right disabled:bg-gray-50 disabled:cursor-not-allowed"
              >
                <option value="">اختر القسم</option>
                {formDepartments.map((d) => (
                  <option key={d.id} value={d.id}>{d.department_name_ar}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="mb-1.5 block">ترتيب العرض</Label>
                <Input
                  type="number"
                  value={form.order}
                  onChange={(e) => setForm({ ...form, order: e.target.value })}
                  className="h-10"
                />
              </div>
              <div>
                <Label className="mb-1.5 block">الأيقونة (اختياري)</Label>
                <Input
                  value={form.icon}
                  onChange={(e) => setForm({ ...form, icon: e.target.value })}
                  placeholder="اسم الأيقونة"
                  className="h-10"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="cat-active"
                checked={form.is_active}
                onCheckedChange={(checked) => setForm({ ...form, is_active: checked })}
                className="data-[state=checked]:bg-green-500 data-[state=unchecked]:bg-gray-300"
              />
              <Label htmlFor="cat-active" className="text-sm cursor-pointer">نشط</Label>
            </div>
          </div>

          {/* التذييل */}
          <div className="p-4 border-t border-gray-200 flex items-center justify-end gap-2 bg-white">
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="h-10">
              إلغاء
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700 text-white h-10"
            >
              <Save className="w-4 h-4 ml-2" /> حفظ
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* تأكيد الحذف */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>تأكيد الحذف</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600 py-2">
            هل أنت متأكد من حذف التصنيف "{deleteTarget?.name}"؟ لا يمكن التراجع عن هذا الإجراء.
          </p>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" className="h-10">إلغاء</Button>
            </DialogClose>
            <Button
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              disabled={deleteMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white h-10"
            >
              <Trash2 className="w-4 h-4 ml-2" /> حذف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* تأكيد الحذف الجماعي */}
      <Dialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>تأكيد الحذف الجماعي</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600 py-2">
            هل أنت متأكد من حذف {selectedIds.size} تصنيف؟ سيتم حذف جميع التصنيفات الفرعية التابعة لها أيضاً. لا يمكن التراجع عن هذا الإجراء.
          </p>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" className="h-10">إلغاء</Button>
            </DialogClose>
            <Button
              onClick={() => bulkDeleteMutation.mutate(Array.from(selectedIds))}
              disabled={bulkDeleteMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white h-10"
            >
              <Trash2 className="w-4 h-4 ml-2" /> حذف ({selectedIds.size})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* إضافة دفعة */}
      <BulkAddCategoriesDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        entityName="TemplateCategory"
        queryKey={["template-categories"]}
        companies={companies}
        departments={departments}
        categories={categories}
      />

      {/* نسخ لشركة */}
      <CopyCategoriesDialog
        open={copyOpen}
        onOpenChange={setCopyOpen}
        entityName="TemplateCategory"
        queryKey={["template-categories"]}
        companies={companies}
        departments={departments}
        categories={categories}
      />
    </div>
  );
}