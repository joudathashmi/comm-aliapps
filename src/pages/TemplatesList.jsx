import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Plus, Search, Star, TrendingUp, FileText, FileSpreadsheet, FileImage,
  FileVideo, File as FileIcon, Filter, ChevronLeft, ChevronDown,
  Download, Edit, Trash2, Upload, Clock, CheckCircle2, Archive, XCircle, FileEdit,
  Building2, FolderTree, History, PanelRightOpen, ArrowUp, ArrowDown, ChevronsUpDown, LayoutGrid, CheckSquare
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTime, formatDate } from "@/components/utils/dateHelpers";
import { detectFileType, getTypeMeta } from "@/components/templates/AttachmentBox";
import { downloadFile } from "@/components/utils/downloadFile";
import { getUserDisplayName } from "@/components/utils/userHelpers";
import TemplatePreviewSheet from "@/components/templates/TemplatePreviewSheet";
import NewTemplateSlidePanel from "@/components/templates/NewTemplateSlidePanel";
import TemplateDetailsSlidePanel from "@/components/templates/TemplateDetailsSlidePanel";
import DeptCategoryTree from "@/components/templates/DeptCategoryTree";
import CompanySelect from "@/components/templates/CompanySelect";
import BulkEditTemplatesDialog from "@/components/templates/BulkEditTemplatesDialog";
import { exportTemplatesToExcel } from "@/components/templates/templatesExport";
import useHasPermission from "@/hooks/useHasPermission";

const VERSION_STATUS_META = {
  approved: { label: "معتمد", color: "#16a34a", bg: "#f0fdf4" },
  pending: { label: "بانتظار الاعتماد", color: "#d97706", bg: "#fffbeb" },
  rejected: { label: "مرفوض", color: "#dc2626", bg: "#fef2f2" },
};

const STATUS_META = {
  draft: { label: "مسودة", color: "#64748b", bg: "#f1f5f9", icon: FileEdit },
  pending_approval: { label: "بانتظار الاعتماد", color: "#d97706", bg: "#fffbeb", icon: Clock },
  approved: { label: "معتمد", color: "#16a34a", bg: "#f0fdf4", icon: CheckCircle2 },
  archived: { label: "مؤرشف", color: "#7c3aed", bg: "#f5f3ff", icon: Archive },
  rejected: { label: "مرفوض", color: "#dc2626", bg: "#fef2f2", icon: XCircle },
};

export default function TemplatesList() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useHasPermission();
  const [search, setSearch] = React.useState("");
  const [showNewTemplatePanel, setShowNewTemplatePanel] = React.useState(false);
  const [editingTemplateId, setEditingTemplateId] = React.useState(null);
  const [selectedCompany, setSelectedCompany] = React.useState("all");
  const [activeDept, setActiveDept] = React.useState("all");
  const [activeCategory, setActiveCategory] = React.useState(null);
  const [fileTypeFilter, setFileTypeFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("approved");
  const [activeTab, setActiveTab] = React.useState("all"); // all / favorites / most_used
  const [user, setUser] = React.useState(null);
  const [categoriesOpen, setCategoriesOpen] = React.useState({});
  const [expandedId, setExpandedId] = React.useState(null);
  const [previewFile, setPreviewFile] = React.useState(null);
  const [detailsTemplateId, setDetailsTemplateId] = React.useState(null);
  const [sortConfig, setSortConfig] = React.useState({ key: null, direction: null });
  const [selectedIds, setSelectedIds] = React.useState(new Set());
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false);
  const [categoryViewMode, setCategoryViewMode] = React.useState(() => {
    return localStorage.getItem("templates_category_view") || "tree";
  });
  React.useEffect(() => {
    base44.auth.me().then((u) => {
      setUser(u);
      if (u?.templates_category_view) {
        setCategoryViewMode(u.templates_category_view);
        localStorage.setItem("templates_category_view", u.templates_category_view);
      }
    }).catch(() => {});
  }, []);

  const handleCategoryViewModeChange = async (mode) => {
    setCategoryViewMode(mode);
    localStorage.setItem("templates_category_view", mode);
    try { await base44.auth.updateMe({ templates_category_view: mode }); } catch {}
  };

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ["templates-list"],
    queryFn: () => base44.entities.Template.list("-updated_date", 500),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["template-categories"],
    queryFn: () => base44.entities.TemplateCategory.list("order"),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ["companies-list-templates"],
    queryFn: () => base44.entities.Company.list("created_date"),
  });

  const { data: allDepartments = [] } = useQuery({
    queryKey: ["departments-list-templates"],
    queryFn: () => base44.entities.Department.list("created_date"),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ["all-users-templates"],
    queryFn: async () => {
      try {
        const res = await base44.functions.invoke("getAllUsers");
        return res.data?.users || [];
      } catch { return []; }
    },
  });

  // خريطة المستخدمين لعرض اسم العرض بدلاً من اسم المستخدم
  const usersById = React.useMemo(() => {
    const m = {};
    allUsers.forEach((u) => { m[u.id] = u; });
    return m;
  }, [allUsers]);

  // جلب إصدارات النماذج لإظهار آخر إصدار معتمد عند كون الحالي قيد الاعتماد
  const { data: versions = [] } = useQuery({
    queryKey: ["template-versions-list"],
    queryFn: () => base44.entities.TemplateVersion.list("-uploaded_date", 1000),
  });

  // خريطة: معرف النموذج -> آخر إصدار معتمد
  const lastApprovedByTemplate = React.useMemo(() => {
    const map = {};
    versions.forEach((v) => {
      if (v.approval_status !== "approved") return;
      const existing = map[v.template_id];
      if (!existing || new Date(v.uploaded_date || 0) > new Date(existing.uploaded_date || 0)) {
        map[v.template_id] = v;
      }
    });
    return map;
  }, [versions]);

  // خريطة: معرف النموذج -> إصداراته مرتبة تنازلياً
  const versionsByTemplate = React.useMemo(() => {
    const map = {};
    versions.forEach((v) => {
      if (!map[v.template_id]) map[v.template_id] = [];
      map[v.template_id].push(v);
    });
    Object.values(map).forEach((arr) =>
      arr.sort((a, b) => new Date(b.uploaded_date || 0) - new Date(a.uploaded_date || 0))
    );
    return map;
  }, [versions]);

  const isAdmin = user?.role === "admin";
  const canDownloadArchived = isAdmin || hasPermission('templates_download_archived');

  // تحديد ما إذا كان يُسمح بتنزيل إصدار معين ضمن نموذج معين:
  // - الإصدار "مؤرشف" إذا كان is_archived=true أو إذا كانت حالة النموذج "archived"
  // - المؤرشف يتطلب صلاحية templates_download_archived
  // - المعتمد غير المؤرشف يتطلب أن يكون المستخدم ضمن download_user_ids للنموذج
  const canDownloadVersion = (v, t) => {
    if (!v || !v.file_url) return false;
    const isArchived = v.is_archived === true || t?.status === "archived";
    if (isArchived) return canDownloadArchived;
    const canDl = isAdmin || (t?.download_user_ids || []).includes(user?.id);
    return v.approval_status === "approved" && canDl;
  };

  // تصفية حسب الصلاحيات للمستخدم العادي
  const visibleTemplates = React.useMemo(() => {
    if (!user) return [];
    if (isAdmin) return templates;
    return templates.filter((t) => {
      // المسودات: فقط لمن يملك صلاحية الإدارة
      if (t.status === "draft") return (t.manage_user_ids || []).includes(user.id);
      // بقية الحالات (معتمد / بانتظار الاعتماد): يتطلب صلاحية وصول (عرض أو تنزيل أو إدارة)
      const canView = (t.view_user_ids || []).includes(user.id);
      const canDownload = (t.download_user_ids || []).includes(user.id);
      const canManage = (t.manage_user_ids || []).includes(user.id);
      return canView || canDownload || canManage;
    });
  }, [templates, user, isAdmin]);

  // بناء شجرة الأقسام من كيان Department المرتبط بالشركة المختارة (أو جميع الشركات)
  const departments = React.useMemo(() => {
    if (selectedCompany === "all") {
      // جميع الأقسام عبر جميع الشركات
      const allDeps = allDepartments
        .filter((d) => d.is_active !== false)
        .map((d) => ({
          name: d.department_name_ar,
          id: d.id,
          categories: categories.filter(
            (c) => c.type === "category" && c.department_name === d.department_name_ar && c.is_active !== false
          ),
        }));
      // إزالة التكرار حسب اسم القسم (في حال وجود قسم بنفس الاسم في شركات مختلفة)
      const seen = new Set();
      return allDeps.filter((d) => {
        if (seen.has(d.name)) return false;
        seen.add(d.name);
        return true;
      });
    }
    if (!selectedCompany) return [];
    const companyDeps = allDepartments
      .filter((d) => d.company_id === selectedCompany && d.is_active !== false)
      .map((d) => ({
        name: d.department_name_ar,
        id: d.id,
        categories: categories.filter(
          (c) => c.type === "category" && c.company_id === selectedCompany && c.department_name === d.department_name_ar && c.is_active !== false
        ),
      }));
    return companyDeps;
  }, [allDepartments, categories, selectedCompany]);

  const filtered = React.useMemo(() => {
    let result = visibleTemplates;
    if (selectedCompany && selectedCompany !== "all") {
      result = result.filter((t) => t.company_id === selectedCompany);
    }
    if (activeDept && activeDept !== "all") {
      result = result.filter((t) => t.department_name === activeDept);
    }
    if (activeCategory) {
      result = result.filter((t) => t.category_id === activeCategory);
    }
    if (fileTypeFilter !== "all") {
      result = result.filter((t) => (t.file_type || detectFileType(t.current_file_name)) === fileTypeFilter);
    }
    if (statusFilter === "drafts") {
      result = result.filter((t) =>
        t.status === "draft"
        || (t.status === "approved" && t.has_pending_version === true && (isAdmin || (t.manage_user_ids || []).includes(user?.id)))
      );
    } else {
      // إخفاء المسودات من باقي العروض
      result = result.filter((t) => t.status !== "draft");
      if (statusFilter === "pending_approval") {
        // نماذج بانتظار الاعتماد: فقط ما status=pending_approval (أُرسل فعلياً للاعتماد)
        result = result.filter((t) => t.status === "pending_approval");
      } else if (statusFilter === "approved") {
        // المعتمد: كل ما status=approved، بالإضافة إلى المرسل للاعتماد الذي لا يزال لديه إصدار معتمد ساري
        result = result.filter((t) => t.status === "approved" || (t.status === "pending_approval" && t.current_file_url));
      } else if (statusFilter !== "all") {
        result = result.filter((t) => t.status === statusFilter);
      }
    }
    if (activeTab === "favorites") {
      result = result.filter((t) => t.is_favorite);
    }
    if (activeTab === "most_used") {
      result = [...result].sort((a, b) => (b.view_count || 0) - (a.view_count || 0));
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (t) =>
          (t.title || "").toLowerCase().includes(q) ||
          (t.template_number || "").toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q) ||
          (t.keywords || []).some((k) => k.toLowerCase().includes(q))
      );
    }
    if (sortConfig.key && sortConfig.direction) {
      const dir = sortConfig.direction === "asc" ? 1 : -1;
      const key = sortConfig.key;
      result = [...result].sort((a, b) => {
        let av, bv;
        if (key === "type") {
          av = (a.file_type || detectFileType(a.current_file_name) || "").toLowerCase();
          bv = (b.file_type || detectFileType(b.current_file_name) || "").toLowerCase();
        } else if (key === "version") {
          av = a.current_version || "0";
          bv = b.current_version || "0";
        } else if (key === "created_date" || key === "updated_date") {
          av = a[key] ? new Date(a[key]).getTime() : 0;
          bv = b[key] ? new Date(b[key]).getTime() : 0;
        } else {
          av = (a[key] || "").toString().toLowerCase();
          bv = (b[key] || "").toString().toLowerCase();
        }
        if (av < bv) return -1 * dir;
        if (av > bv) return 1 * dir;
        return 0;
      });
    }
    return result;
  }, [visibleTemplates, selectedCompany, activeDept, activeCategory, fileTypeFilter, statusFilter, activeTab, search, sortConfig]);

  const selectedTemplates = React.useMemo(() => filtered.filter((t) => selectedIds.has(t.id)), [filtered, selectedIds]);

  // عدادات حالات الاعتماد (ضمن الشركة المختارة فقط أو كل الشركات)
  const statusCounts = React.useMemo(() => {
    const base = (selectedCompany && selectedCompany !== "all") ? visibleTemplates.filter((t) => t.company_id === selectedCompany) : visibleTemplates;
    return {
      all: base.filter((t) => t.status !== "draft").length,
      drafts: base.filter((t) => t.status === "draft" || (t.status === "approved" && t.has_pending_version === true)).length,
      approved: base.filter((t) => t.status === "approved" || (t.status === "pending_approval" && t.current_file_url)).length,
      pending_approval: base.filter((t) => t.status === "pending_approval").length,
      rejected: base.filter((t) => t.status === "rejected").length,
    };
  }, [visibleTemplates, selectedCompany]);

  const handleDelete = async (id) => {
    if (!confirm("هل أنت متأكد من حذف هذا النموذج؟")) return;
    try {
      await base44.entities.Template.delete(id);
      queryClient.invalidateQueries(["templates-list"]);
    } catch (e) {
      alert("خطأ في الحذف");
    }
  };

  const toggleFavorite = async (t) => {
    try {
      await base44.entities.Template.update(t.id, { is_favorite: !t.is_favorite });
      queryClient.invalidateQueries(["templates-list"]);
    } catch {}
  };

  const toggleCategory = (dept) => {
    setCategoriesOpen((p) => ({ ...p, [dept]: !p[dept] }));
  };

  return (
    <div className="p-4 md:p-6" dir="rtl">
      <div className="flex gap-4">
        {/* الشريط الجانبي: شجرة الإدارات */}
        <aside className="w-64 shrink-0 hidden md:block space-y-4">
          {/* اختيار الشركة */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
              <h3 className="font-semibold text-sm text-gray-700 flex items-center gap-2">
                <Building2 className="w-4 h-4" /> اختيار الشركة
              </h3>
            </div>
            <div className="p-3">
              <CompanySelect
                companies={companies}
                value={selectedCompany}
                allowAll
                allLabel="كل الشركات"
                onChange={(c) => { setSelectedCompany(c.id); setActiveDept("all"); setActiveCategory(null); }}
                placeholder={companies.length === 0 ? "لا توجد شركات" : "اختر الشركة"}
              />
            </div>
          </div>

          {/* الأقسام */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
              <h3 className="font-semibold text-sm text-gray-700 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <FolderTree className="w-4 h-4" /> الأقسام
                </span>
                {/* زر تبديل طريقة عرض التصنيفات */}
                <div className="flex items-center gap-0.5 bg-white rounded-md border border-gray-200 p-0.5">
                  <button
                    onClick={() => handleCategoryViewModeChange("tree")}
                    title="عرض شجري للتصنيفات (تحت كل قسم)"
                    className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${
                      categoryViewMode === "tree" ? "bg-teal-600 text-white" : "text-gray-400 hover:bg-gray-100"
                    }`}
                  >
                    <FolderTree className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleCategoryViewModeChange("tabs")}
                    title="عرض التصنيفات كتبويبات فوق الجدول"
                    className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${
                      categoryViewMode === "tabs" ? "bg-teal-600 text-white" : "text-gray-400 hover:bg-gray-100"
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                </div>
              </h3>
            </div>
            <div className="p-2 max-h-[70vh] overflow-y-auto">
              <button
                onClick={() => { setActiveDept("all"); setActiveCategory(null); }}
                className={`w-full text-right px-3 py-2 rounded-md text-sm transition-colors mb-1 ${
                  activeDept === "all" ? "bg-blue-50 text-blue-700 font-medium" : "hover:bg-gray-50 text-gray-600"
                }`}
              >
                جميع الأقسام
              </button>
              {departments.map((dept) => {
                const isActive = activeDept === dept.name && !activeCategory;
                const hasCats = (dept.categories || []).some((c) => c.is_active !== false);
                const showCatsInTree = categoryViewMode === "tree" && hasCats;
                return (
                  <div key={dept.name}>
                    <div className="flex items-center">
                      <button
                        onClick={() => { setActiveDept(dept.name); setActiveCategory(null); }}
                        className={`flex-1 text-right px-3 py-2 rounded-md text-sm transition-colors ${
                          isActive ? "bg-blue-50 text-blue-700 font-medium" : "hover:bg-gray-50 text-gray-600"
                        }`}
                      >
                        {dept.name}
                      </button>
                      {showCatsInTree && (
                        <button
                          onClick={() => toggleCategory(dept.name)}
                          className="p-1.5 hover:bg-gray-100 rounded"
                        >
                          {categoriesOpen[dept.name] ? (
                            <ChevronDown className="w-4 h-4 text-gray-400" />
                          ) : (
                            <ChevronLeft className="w-4 h-4 text-gray-400" />
                          )}
                        </button>
                      )}
                    </div>
                    {showCatsInTree && categoriesOpen[dept.name] && (
                      <div className="mr-4 border-r border-gray-200 pr-2 my-1">
                        <DeptCategoryTree
                          categories={dept.categories}
                          activeCategory={activeCategory}
                          onSelect={(catId) => { setActiveDept(dept.name); setActiveCategory(catId); }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* المحتوى الرئيسي */}
        <div className="flex-1 min-w-0">
          {/* شريط البحث + الفلاتر + تبويبات الحالات */}
          <div className="bg-white rounded-lg border border-gray-200 p-3 mb-4 flex flex-wrap items-center gap-3">
            {hasPermission('templates_create') && (
            <Button
              onClick={() => { setEditingTemplateId(null); setShowNewTemplatePanel(true); }}
              className="bg-blue-600 hover:bg-blue-700 text-white h-10"
            >
              <Plus className="w-5 h-5 ml-2" /> نموذج جديد
            </Button>
            )}
            {/* تبويبات حالات الاعتماد */}
            <div className="flex gap-2">
              {[
                { key: "approved", label: "معتمد", icon: CheckCircle2, color: "#16a34a" },
                { key: "drafts", label: "مسوداتي", icon: FileEdit, color: "#64748b" },
                { key: "pending_approval", label: "بانتظار الاعتماد", icon: Clock, color: "#d97706" },
                { key: "rejected", label: "مرفوضة", icon: XCircle, color: "#dc2626" },
              ].map((tab) => {
                const count = statusCounts[tab.key] || 0;
                const isActive = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setStatusFilter(tab.key)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors border ${
                      isActive ? "text-white" : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                    }`}
                    style={isActive ? { backgroundColor: tab.color, borderColor: tab.color } : {}}
                  >
                    <tab.icon className="w-4 h-4" /> {tab.label}
                    <span className={`px-1.5 py-0.5 rounded-md text-xs font-bold ${isActive ? "bg-white/20 text-white" : "bg-gray-200 text-gray-700"}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="relative w-64 max-w-full">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث سريع..."
                className="pr-9 h-9 text-sm"
              />
            </div>
            {hasPermission('templates_export') && (
            <Button
              onClick={() => exportTemplatesToExcel(filtered, usersById)}
              disabled={filtered.length === 0}
              variant="outline"
              className="h-10 border-green-300 text-green-700 hover:bg-green-50"
              title="تصدير النماذج المعروضة إلى Excel"
            >
              <Download className="w-5 h-5 ml-2" /> تصدير
            </Button>
            )}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 px-3 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:border-blue-400"
            >
              <option value="all">كل الحالات</option>
              <option value="drafts">مسوداتي</option>
              <option value="pending_approval">بانتظار الاعتماد</option>
              <option value="approved">معتمد</option>
              <option value="archived">مؤرشف</option>
              <option value="rejected">مرفوض</option>
            </select>
          </div>

          {/* تبويبات التصنيفات (في وضع التبويبات) */}
          {categoryViewMode === "tabs" && (
            <div className="bg-white rounded-lg border border-gray-200 p-3 mb-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-gray-500 ml-1 shrink-0">التصنيفات:</span>
                <button
                  onClick={() => setActiveCategory(null)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border ${
                    !activeCategory ? "bg-teal-600 text-white border-teal-600" : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  الكل
                </button>
                {(() => {
                  const tabsCats = activeDept === "all"
                    ? categories.filter((c) => c.type === "category" && (selectedCompany === "all" || c.company_id === selectedCompany) && c.is_active !== false)
                    : (departments.find((d) => d.name === activeDept)?.categories || []);
                  return tabsCats.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => { setActiveDept(activeDept === "all" ? cat.department_name : activeDept); setActiveCategory(cat.id); }}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border whitespace-nowrap ${
                        activeCategory === cat.id ? "bg-teal-600 text-white border-teal-600" : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                      }`}
                    >
                      {cat.name}
                    </button>
                  ));
                })()}
                {activeDept === "all" && categories.filter((c) => c.type === "category" && (selectedCompany === "all" || c.company_id === selectedCompany) && c.is_active !== false).length === 0 && (
                  <span className="text-xs text-gray-400">لا توجد تصنيفات</span>
                )}
              </div>
            </div>
          )}

          {/* شريط التعديل الجماعي */}
          {selectedIds.size > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-2 font-semibold text-blue-800">
                  <CheckSquare className="w-5 h-5" /> تم تحديد {selectedIds.size} نموذج
                </span>
                <button
                  onClick={() => setSelectedIds(new Set())}
                  className="text-sm text-blue-600 hover:underline"
                >
                  إلغاء التحديد
                </button>
              </div>
              {hasPermission('templates_edit') && (
              <Button
                onClick={() => setBulkEditOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white h-9"
              >
                <CheckSquare className="w-4 h-4 ml-2" /> تعديل جماعي
              </Button>
              )}
            </div>
          )}

          {/* الجدول */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            {isLoading ? (
              <div className="text-center py-12 text-gray-400">جاري التحميل...</div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12">
                <FolderTree className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">لا توجد نماذج</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead>
                    <tr className="bg-gray-50 border-b-2 border-gray-200">
                      <th className="px-3 py-3 text-center border-l border-gray-200 w-10">
                        <input
                          type="checkbox"
                          checked={filtered.length > 0 && filtered.every((t) => selectedIds.has(t.id))}
                          onChange={(e) => {
                            setSelectedIds(e.target.checked ? new Set(filtered.map((t) => t.id)) : new Set());
                          }}
                          className="w-4 h-4 accent-blue-600 cursor-pointer"
                        />
                      </th>
                      {[
                        { label: "الرقم", key: "template_number" },
                        { label: "اسم الشركة", key: "company_name" },
                        { label: "الإصدار", key: "version" },
                        { label: "اسم النموذج", key: "title" },
                        { label: "القسم", key: "department_name" },
                        { label: "التصنيف", key: "category_name" },
                        { label: "النوع", key: "type" },
                        { label: "تاريخ الإضافة", key: "created_date" },
                        { label: "آخر تحديث", key: "updated_date" },
                        { label: "إجراءات", key: null }
                      ].map((col, i) => {
                        const isSortable = col.key !== null;
                        const isSorted = sortConfig.key === col.key;
                        const handleSort = () => {
                          if (!isSortable) return;
                          setSortConfig((prev) => {
                            if (prev.key !== col.key) return { key: col.key, direction: "asc" };
                            if (prev.direction === "asc") return { key: col.key, direction: "desc" };
                            return { key: null, direction: null };
                          });
                        };
                        return (
                          <th
                            key={i}
                            onClick={handleSort}
                            className={`px-3 py-3 font-semibold text-gray-600 text-center border-l border-gray-200 last:border-l-0 ${
                              i === 10 ? "sticky left-0 bg-gray-50 z-10 w-[92px] min-w-[92px]" : i === 3 ? "w-[260px] min-w-[200px]" : ""
                            } ${isSortable ? "cursor-pointer hover:bg-gray-100 select-none" : ""}`}
                          >
                            <span className="inline-flex items-center gap-1 justify-center">
                              {col.label}
                              {isSortable && (
                                <span className="inline-flex">
                                  {isSorted && sortConfig.direction === "asc" ? (
                                    <ArrowUp className="w-3.5 h-3.5 text-teal-600" />
                                  ) : isSorted && sortConfig.direction === "desc" ? (
                                    <ArrowDown className="w-3.5 h-3.5 text-teal-600" />
                                  ) : (
                                    <ChevronsUpDown className="w-3.5 h-3.5 text-gray-400" />
                                  )}
                                </span>
                              )}
                            </span>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((t) => {
                      const type = t.file_type || detectFileType(t.current_file_name);
                      const meta = getTypeMeta(type);
                      const TypeIcon = meta.icon;
                      const status = STATUS_META[t.status] || STATUS_META.draft;
                      const StatusIcon = status.icon;
                      const canManage = isAdmin || (t.manage_user_ids || []).includes(user?.id);
                      const canDownload = isAdmin || (t.download_user_ids || []).includes(user?.id);
                      const lastApproved = lastApprovedByTemplate[t.id];
                      // عند كون الإصدار الحالي قيد الاعتماد، اعرض آخر إصدار معتمد متاح للاستخدام
                      const showApprovedFallback = t.status === "pending_approval" && lastApproved;
                      // نموذج معتمد به إصدار جديد معلق — اعرض بيانات الإصدار المعلّق في تبويب بانتظار الاعتماد
                      const showPendingVersion = t.has_pending_version === true && statusFilter === "pending_approval";
                      const displayVersion = showPendingVersion ? t.pending_version_number : (showApprovedFallback ? lastApproved.version_number : t.current_version);
                      const displayType = showPendingVersion ? (t.pending_file_type || detectFileType(t.pending_file_name)) : (t.file_type || detectFileType(t.current_file_name));
                      const displayMeta = getTypeMeta(displayType);
                      const DisplayIcon = displayMeta.icon;
                      const isExpanded = expandedId === t.id;
                      const templateVersions = versionsByTemplate[t.id] || [];
                      return (
                        <React.Fragment key={t.id}>
                        <tr className={`border-b border-gray-100 hover:bg-gray-50 ${isExpanded ? "bg-blue-50/40" : ""} ${t.status === "pending_approval" ? "bg-amber-50/50 border-r-2 border-r-amber-400" : ""} ${selectedIds.has(t.id) ? "bg-blue-50/60" : ""}`}>
                          <td className="px-3 py-3 text-center border-l border-gray-200">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(t.id)}
                              onChange={(e) => {
                                setSelectedIds((prev) => {
                                  const next = new Set(prev);
                                  if (e.target.checked) next.add(t.id);
                                  else next.delete(t.id);
                                  return next;
                                });
                              }}
                              className="w-4 h-4 accent-blue-600 cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-600 font-mono text-xs">
                            {t.template_number || "-"}
                          </td>
                          <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-600 text-sm">
                            {t.company_name || "-"}
                          </td>
                          <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-600 font-mono">
                            <div className="inline-flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => setExpandedId(isExpanded ? null : t.id)}
                                className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-gray-200 text-gray-500 shrink-0"
                                title={isExpanded ? "إخفاء الإصدارات" : "عرض الإصدارات"}
                              >
                                {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                              </button>
                              <span>
                                {showPendingVersion ? (
                                  <span className="inline-flex flex-col items-center gap-0.5" title="الإصدار الجديد بانتظار الاعتماد">
                                    <span className="text-amber-700 font-semibold">{t.pending_version_number}</span>
                                    <span className="text-[10px] text-gray-400">بانتظار الاعتماد</span>
                                  </span>
                                ) : showApprovedFallback ? (
                                  <span className="inline-flex flex-col items-center gap-0.5" title={`آخر إصدار معتمد متاح · الإصدار الحالي ${t.current_version} قيد الاعتماد`}>
                                    <span className="text-green-700 font-semibold">{lastApproved.version_number}</span>
                                    <span className="text-[10px] text-gray-400">آخر معتمد</span>
                                  </span>
                                ) : (
                                  t.current_version || "1.0"
                                )}
                              </span>
                              <span className="text-[11px] text-gray-400 whitespace-nowrap" title="عدد الإصدارات">
                                ({templateVersions.length})
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-center border-l border-gray-200 w-[260px] min-w-[200px]">
                            <div className="flex flex-col items-center gap-1">
                              <span className="text-gray-800 font-medium">
                                {t.title}
                              </span>
                              {t.status === "pending_approval" && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-amber-100 text-amber-700 font-medium" title="يوجد إصدار جديد قيد الاعتماد — المعروض هو آخر إصدار معتمد">
                                  <Clock className="w-3 h-3" /> إصدار جديد بإنتظار الاعتماد
                                </span>
                              )}
                              {t.has_pending_version && t.status === "approved" && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-gray-100 text-gray-600 font-medium" title="يوجد تعديلات محفوظة كمسودة — لم تُرسل للاعتماد بعد. الإصدار المعتمد الحالي لا يزال سارياً">
                                  <FileEdit className="w-3 h-3" /> تعديلات محفوظة (مسودة)
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-600">
                            {t.department_name || "-"}
                          </td>
                          <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-600">
                            {t.category_name || "-"}
                          </td>
                          <td className="px-3 py-3 text-center border-l border-gray-200">
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs" style={{ backgroundColor: displayMeta.color + "15", color: displayMeta.color }}>
                              <DisplayIcon className="w-3.5 h-3.5" /> {displayMeta.label}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-500 whitespace-nowrap text-xs">
                            {formatDate(t.created_date)}
                          </td>
                          <td className="px-3 py-3 text-center border-l border-gray-200 text-gray-500 whitespace-nowrap text-xs">
                            {formatDate(t.updated_date)}
                          </td>
                          <td className="px-2 py-3 text-center border-l border-gray-200 sticky left-0 bg-white z-10 shadow-[-4px_0_4px_-4px_rgba(0,0,0,0.1)] w-[92px] min-w-[92px]">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => setDetailsTemplateId(t.id)}
                                title="عرض تفاصيل النموذج"
                                className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-purple-50"
                              >
                                <PanelRightOpen className="w-4 h-4" style={{ color: '#000000', transform: 'scaleX(-1)' }} />
                              </button>
                              {canManage && (
                                <button
                                  onClick={() => { setEditingTemplateId(t.id); setShowNewTemplatePanel(true); }}
                                  title="تعديل"
                                  className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-amber-50 text-amber-600"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                              )}
                              {hasPermission('templates_delete') && (
                                <button
                                  onClick={() => handleDelete(t.id)}
                                  title="حذف"
                                  className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-red-50 text-red-600"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        {/* صف موسّع: إصدارات النموذج */}
                        {isExpanded && (
                          <tr className="bg-gray-50/60">
                            <td colSpan={12} className="p-3 border-l border-gray-200">
                              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                                <div className="px-4 py-2 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
                                  <h4 className="font-semibold text-sm text-gray-700 flex items-center gap-2">
                                    <History className="w-4 h-4" /> إصدارات النموذج ({templateVersions.length})
                                  </h4>
                                  <Link to={createPageUrl("TemplateDetails") + `?id=${t.id}`} className="text-xs text-blue-600 hover:underline">
                                    صفحة التفاصيل الكاملة ←
                                  </Link>
                                </div>
                                {templateVersions.length === 0 ? (
                                  <div className="text-center py-8 text-gray-400 text-sm">لا توجد إصدارات</div>
                                ) : (
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                      <thead>
                                        <tr className="bg-gray-50 border-b border-gray-200">
                                          {["الإصدار", "اسم الملف", "سبب التحديث", "رافع الإصدار", "التاريخ", "حالة الاعتماد", "حالة النموذج", "إجراءات"].map((h, i) => (
                                            <th key={i} className={`px-3 py-2.5 font-semibold text-gray-600 text-center border-l border-gray-200 last:border-l-0 ${i === 7 ? "sticky left-0 bg-gray-50 z-10" : ""}`}>{h}</th>
                                          ))}
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {templateVersions.map((v) => {
                                          const vType = v.file_type || detectFileType(v.file_name);
                                          const vMeta = getTypeMeta(vType);
                                          const VIcon = vMeta.icon;
                                          const vs = VERSION_STATUS_META[v.approval_status] || VERSION_STATUS_META.pending;
                                          return (
                                            <tr key={v.id} className="border-b border-gray-100 hover:bg-gray-50">
                                              <td className="px-3 py-2.5 text-center border-l border-gray-200 font-mono text-gray-700">{v.version_number}</td>
                                              <td className="px-3 py-2.5 text-center border-l border-gray-200 text-gray-600 truncate max-w-[220px]">
                                                <span className="inline-flex items-center gap-1.5">
                                                  <VIcon className="w-3.5 h-3.5" style={{ color: vMeta.color }} />
                                                  {v.file_name}
                                                </span>
                                              </td>
                                              <td className="px-3 py-2.5 text-center border-l border-gray-200 text-gray-500 truncate max-w-[160px]">{v.change_reason || "-"}</td>
                                              <td className="px-3 py-2.5 text-center border-l border-gray-200 text-gray-600">{(v.uploaded_by && usersById[v.uploaded_by]) ? getUserDisplayName(usersById[v.uploaded_by]) : (v.uploaded_by_name || "-")}</td>
                                              <td className="px-3 py-2.5 text-center border-l border-gray-200 text-gray-500 whitespace-nowrap text-xs">{formatDateTime(v.uploaded_date)}</td>
                                              <td className="px-3 py-2.5 text-center border-l border-gray-200">
                                                <span className="px-2 py-1 rounded-md text-xs" style={{ backgroundColor: vs.bg, color: vs.color }}>{vs.label}</span>
                                              </td>
                                              <td className="px-3 py-2.5 text-center border-l border-gray-200">
                                                {v.is_current ? (
                                                  <span className="px-2 py-1 rounded-md text-xs bg-blue-50 text-blue-600 font-medium">حالي</span>
                                                ) : v.is_archived ? (
                                                  <span className="px-2 py-1 rounded-md text-xs bg-gray-100 text-gray-500">مؤرشف</span>
                                                ) : (
                                                  <span className="text-xs text-gray-400">-</span>
                                                )}
                                              </td>
                                              <td className="px-3 py-2.5 text-center border-l border-gray-200 sticky left-0 bg-white z-10">
                                                <div className="flex items-center justify-center gap-1">
                                                  {v.file_url && (
                                                    <button
                                                      onClick={() => setPreviewFile({ url: v.file_url, name: v.file_name, type: v.file_type || detectFileType(v.file_name), canDownload: canDownloadVersion(v, t) })}
                                                      title="عرض المستند في نافذة منزلقة"
                                                      className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-purple-50"
                                                    >
                                                      <PanelRightOpen className="w-4 h-4" style={{ color: '#000000', transform: 'scaleX(-1)' }} />
                                                    </button>
                                                  )}
                                                  {canDownloadVersion(v, t) && (
                                                    <button
                                                      onClick={() => downloadFile(v.file_url, v.file_name)}
                                                      className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-green-50 text-green-600"
                                                      title="تنزيل"
                                                    >
                                                      <Download className="w-4 h-4" />
                                                    </button>
                                                  )}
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
                            </td>
                          </tr>
                        )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="text-xs text-gray-400 mt-2 text-center">عدد النتائج: {filtered.length}</p>
        </div>
      </div>

      <BulkEditTemplatesDialog
        open={bulkEditOpen}
        onOpenChange={setBulkEditOpen}
        selectedTemplates={selectedTemplates}
        companies={companies}
        allDepartments={allDepartments}
        categories={categories}
        allUsers={allUsers}
        user={user}
        queryClient={queryClient}
        onDone={() => setSelectedIds(new Set())}
      />

      <TemplatePreviewSheet file={previewFile} canDownload={previewFile?.canDownload !== false} onClose={() => setPreviewFile(null)} />

      <TemplateDetailsSlidePanel
        open={!!detailsTemplateId}
        onOpenChange={(open) => { if (!open) setDetailsTemplateId(null); }}
        templateId={detailsTemplateId}
      />

      <NewTemplateSlidePanel
        open={showNewTemplatePanel}
        onOpenChange={(open) => {
          setShowNewTemplatePanel(open);
          if (!open) setEditingTemplateId(null);
        }}
        editId={editingTemplateId}
        onSaved={() => queryClient.invalidateQueries(["templates-list"])}
      />

    </div>
  );
}