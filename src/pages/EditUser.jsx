import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { ArrowRight, Plus, Trash2, Save, User, Clock, Upload, Maximize2, Download, RefreshCw, X, Shield, ChevronDown, ChevronUp, Copy, Building2, PenTool } from "lucide-react";
import UserSignaturesTab from "@/components/settings/UserSignaturesTab";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import ImageCropper from "../components/common/ImageCropper";
import PermissionGroupEditor from "../components/settings/PermissionGroupEditor";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";

export default function EditUser() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const urlParams = new URLSearchParams(window.location.search);
  const userId = urlParams.get("id");

  const [editFormData, setEditFormData] = useState({
    employee_number: '',
    display_name: '',
    sms_name: '',
    phone_number: '',
    job_title: '',
    profile_image: '',
    company_ids: [],
    permission_group_ids: [],
    is_active: true,
    admin_approved: false,
    signature_otp_method: 'email',
    work_periods: [
      { start_time: '09:00', end_time: '17:00', days: [0, 1, 2, 3, 4] }
    ]
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [cropperOpen, setCropperOpen] = useState(false);
  const [tempImageSrc, setTempImageSrc] = useState(null);

  const { data: user, isLoading } = useQuery({
    queryKey: ['user', userId],
    queryFn: async () => {
      const users = await base44.entities.User.filter({ id: userId });
      return users[0];
    },
    enabled: !!userId,
  });

  const { data: permissionGroups = [] } = useQuery({
    queryKey: ['permission-groups'],
    queryFn: () => base44.entities.PermissionGroup.list(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-for-user'],
    queryFn: () => base44.entities.Company.list(),
  });

  useEffect(() => {
    if (user) {
      setEditFormData({
        employee_number: user.employee_number || '',
        display_name: user.display_name || '',
        sms_name: user.sms_name || '',
        phone_number: user.phone_number || '',
        job_title: user.job_title || '',
        profile_image: user.profile_image || '',
        company_ids: user.company_ids || [],
        permission_group_ids: user.permission_group_ids || [],
        is_active: user.is_active !== false,
        admin_approved: user.admin_approved === true,
        signature_otp_method: user.signature_otp_method || 'email',
        work_periods: user.work_periods && user.work_periods.length > 0 
          ? user.work_periods 
          : [{ start_time: '09:00', end_time: '17:00', days: [0, 1, 2, 3, 4] }]
      });
    }
  }, [user]);

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Create a temporary URL for the cropper
    const reader = new FileReader();
    reader.onload = () => {
      setTempImageSrc(reader.result);
      setCropperOpen(true);
    };
    reader.readAsDataURL(file);
    
    // Reset input value to allow selecting same file again
    e.target.value = '';
  };

  const handleCropComplete = async (croppedFile) => {
    setUploadingImage(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file: croppedFile });
      setEditFormData(prev => ({ ...prev, profile_image: file_url }));
      toast({
        title: "✅ تم الرفع",
        description: "تم رفع الصورة بنجاح",
      });
    } catch (error) {
      toast({
        title: "❌ خطأ",
        description: "فشل رفع الصورة: " + error.message,
        variant: "destructive"
      });
    }
    setUploadingImage(false);
    setTempImageSrc(null);
  };

  const removeImage = () => {
    setEditFormData(prev => ({ ...prev, profile_image: '' }));
  };

  const updateUserMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.User.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['user', userId] });
      toast({
        title: "✅ تم الحفظ",
        description: "تم تحديث بيانات المستخدم بنجاح",
      });
      navigate(createPageUrl("Settings") + "?tab=users");
    },
    onError: (error) => {
      toast({
        title: "❌ خطأ",
        description: "فشل تحديث البيانات: " + error.message,
        variant: "destructive"
      });
    }
  });

  const handleSave = () => {
    if (!userId) return;
    updateUserMutation.mutate({
      id: userId,
      data: editFormData
    });
  };

  const toggleGroupSelection = (groupId) => {
    setEditFormData(prev => {
      const currentGroups = prev.permission_group_ids || [];
      const isSelected = currentGroups.includes(groupId);
      return {
        ...prev,
        permission_group_ids: isSelected
          ? currentGroups.filter(id => id !== groupId)
          : [...currentGroups, groupId]
      };
    });
  };

  const toggleCompanySelection = (companyId) => {
    setEditFormData(prev => {
      const currentCompanies = prev.company_ids || [];
      const isSelected = currentCompanies.includes(companyId);
      return {
        ...prev,
        company_ids: isSelected
          ? currentCompanies.filter(id => id !== companyId)
          : [...currentCompanies, companyId]
      };
    });
  };

  const addWorkPeriod = () => {
    setEditFormData(prev => ({
      ...prev,
      work_periods: [
        ...prev.work_periods,
        { start_time: '09:00', end_time: '17:00', days: [0, 1, 2, 3, 4] }
      ]
    }));
  };

  const removeWorkPeriod = (index) => {
    setEditFormData(prev => ({
      ...prev,
      work_periods: prev.work_periods.filter((_, i) => i !== index)
    }));
  };

  const updateWorkPeriod = (index, field, value) => {
    setEditFormData(prev => ({
      ...prev,
      work_periods: prev.work_periods.map((period, i) => 
        i === index ? { ...period, [field]: value } : period
      )
    }));
  };

  const toggleWorkDay = (periodIndex, dayNumber) => {
    setEditFormData(prev => ({
      ...prev,
      work_periods: prev.work_periods.map((period, i) => {
        if (i === periodIndex) {
          const currentDays = period.days || [];
          const isSelected = currentDays.includes(dayNumber);
          return {
            ...period,
            days: isSelected
              ? currentDays.filter(d => d !== dayNumber)
              : [...currentDays, dayNumber].sort()
          };
        }
        return period;
      })
    }));
  };

  const dayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  // مكون تبويبة صلاحيات المجموعة
  const UserGroupPermissionsTab = ({ userGroupIds, permissionGroups }) => {
    const [expandedGroupId, setExpandedGroupId] = React.useState(null);
    const [creatingNewGroup, setCreatingNewGroup] = React.useState(false);
    const [copyFromGroup, setCopyFromGroup] = React.useState(null);
    
    const userGroups = permissionGroups.filter(g => 
      (userGroupIds || []).includes(g.id)
    );

    // بدء إنشاء مجموعة جديدة بنسخ من مجموعة موجودة
    const handleCopyGroup = (group) => {
      setCopyFromGroup({
        ...group,
        group_name: `نسخة من ${group.group_name}`,
        id: null
      });
      setCreatingNewGroup(true);
      setExpandedGroupId(null);
    };

    // بدء إنشاء مجموعة جديدة فارغة
    const handleCreateNew = () => {
      setCopyFromGroup({
        group_name: '',
        description: '',
        allowed_company_ids: [],
        allowed_request_type_ids: [],
        allowed_accounting_document_type_ids: [],
        allowed_systems: ['approvals'],
        permissions: {},
        is_active: true
      });
      setCreatingNewGroup(true);
      setExpandedGroupId(null);
    };

    if (userGroups.length === 0 && !creatingNewGroup) {
      return (
        <Card className="shadow-lg border-none">
          <CardContent className="p-8 text-center">
            <Shield className="w-16 h-16 mx-auto text-gray-300 mb-4" />
            <h3 className="text-lg font-semibold text-gray-700 mb-2">لا توجد مجموعات صلاحيات</h3>
            <p className="text-gray-500 mb-4">
              هذا المستخدم غير منتمي لأي مجموعة صلاحيات. قم بإضافته لمجموعة من تبويب "المعلومات الأساسية".
            </p>
            <Button onClick={handleCreateNew} className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4 ml-2" />
              إنشاء مجموعة صلاحيات جديدة
            </Button>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="space-y-4">
        <Card className="shadow-lg border-none">
          <CardHeader className="border-b bg-gradient-to-r from-blue-50 to-white">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-blue-600" />
                  مجموعات الصلاحيات التي ينتمي لها المستخدم
                </CardTitle>
                <p className="text-sm text-gray-600 mt-1">
                  اضغط على أي مجموعة لتعديل صلاحياتها. التعديلات ستطبق على جميع المستخدمين في نفس المجموعة.
                </p>
              </div>
              <Button onClick={handleCreateNew} className="bg-blue-600 hover:bg-blue-700">
                <Plus className="w-4 h-4 ml-2" />
                إنشاء مجموعة جديدة
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <div className="space-y-3">
              {/* نموذج إنشاء مجموعة جديدة */}
              {creatingNewGroup && (
                <div className="border-2 border-blue-300 rounded-lg overflow-hidden bg-blue-50">
                  <div className="p-4 border-b border-blue-200 bg-blue-100">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Plus className="w-5 h-5 text-blue-600" />
                        <span className="font-semibold text-blue-800">
                          {copyFromGroup?.group_name?.startsWith('نسخة من') ? 'إنشاء مجموعة من نسخة' : 'إنشاء مجموعة صلاحيات جديدة'}
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setCreatingNewGroup(false);
                          setCopyFromGroup(null);
                        }}
                        className="text-gray-500 hover:text-gray-700"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="p-4 bg-white">
                    <PermissionGroupEditor 
                      group={copyFromGroup}
                      isNewGroup={true}
                      showWarning={false}
                      onSave={() => {
                        setCreatingNewGroup(false);
                        setCopyFromGroup(null);
                        queryClient.invalidateQueries({ queryKey: ['permission-groups'] });
                      }}
                      onCancel={() => {
                        setCreatingNewGroup(false);
                        setCopyFromGroup(null);
                      }}
                    />
                  </div>
                </div>
              )}

              {userGroups.map(group => (
                <div key={group.id} className="border rounded-lg overflow-hidden">
                  <button
                    onClick={() => setExpandedGroupId(expandedGroupId === group.id ? null : group.id)}
                    className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Shield className="w-5 h-5 text-blue-600" />
                      <div className="text-right">
                        <span className="font-semibold text-gray-900">{group.group_name}</span>
                        {group.description && (
                          <p className="text-xs text-gray-500 mt-0.5">{group.description}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyGroup(group);
                        }}
                        className="hover:bg-green-50 text-green-600"
                        title="نسخ المجموعة"
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <Badge className={group.is_active !== false ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                        {group.is_active !== false ? 'نشطة' : 'معطلة'}
                      </Badge>
                      {expandedGroupId === group.id ? (
                        <ChevronUp className="w-5 h-5 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                  </button>
                  
                  {expandedGroupId === group.id && (
                    <div className="p-4 border-t bg-white">
                      <PermissionGroupEditor 
                        group={group}
                        showWarning={true}
                        onSave={() => setExpandedGroupId(null)}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="p-6 md:p-8" dir="rtl">
        <div className="max-w-4xl mx-auto">
          <p className="text-center text-gray-500">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-6 md:p-8" dir="rtl">
        <div className="max-w-4xl mx-auto">
          <p className="text-center text-gray-500">المستخدم غير موجود</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 min-h-screen bg-gray-50" dir="rtl">
      {/* Image Preview Dialog */}
      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden">
          {previewImage && (
            <div className="p-4">
              <h3 className="font-semibold mb-4 text-right">صورة المستخدم</h3>
              <div className="flex justify-center items-center bg-gray-100 rounded-lg min-h-[400px]">
                <img
                  src={previewImage}
                  alt="صورة المستخدم"
                  className="max-w-full max-h-[70vh] object-contain"
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Image Cropper Dialog */}
      <ImageCropper
        open={cropperOpen}
        onClose={() => {
          setCropperOpen(false);
          setTempImageSrc(null);
        }}
        imageSrc={tempImageSrc}
        onCropComplete={handleCropComplete}
        cropShape="round"
        aspectRatio={1}
      />

      <div className="w-full">
        <div className="flex items-center gap-4 mb-8">
          <Button 
            variant="ghost" 
            onClick={() => navigate(createPageUrl("Settings") + "?tab=users")} 
            className="hover:bg-gray-100"
          >
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl font-bold text-gray-900">
              تعديل بيانات المستخدم
            </h1>
            <p className="text-gray-600 mt-1">
              {user.display_name || user.full_name || user.email}
            </p>
          </div>
          <Button
            onClick={handleSave}
            disabled={updateUserMutation.isPending}
            className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
          >
            <Save className="w-5 h-5 ml-2" />
            {updateUserMutation.isPending ? 'جاري الحفظ...' : 'حفظ التغييرات'}
          </Button>
        </div>

        <Tabs defaultValue="basic" className="space-y-6" dir="rtl">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="basic" className="flex items-center gap-2">
              <User className="w-4 h-4" />
              المعلومات الأساسية
            </TabsTrigger>
            <TabsTrigger value="group_permissions" className="flex items-center gap-2">
              <Shield className="w-4 h-4" />
              صلاحيات المجموعة
            </TabsTrigger>
            <TabsTrigger value="work_periods" className="flex items-center gap-2">
              <Clock className="w-4 h-4" />
              فترات العمل
            </TabsTrigger>
            <TabsTrigger value="signatures" className="flex items-center gap-2">
              <PenTool className="w-4 h-4" />
              التوقيعات والأختام
            </TabsTrigger>
          </TabsList>

          <TabsContent value="basic" dir="rtl">
            <Card className="shadow-lg border-none">
              <CardHeader className="border-b bg-gradient-to-r from-gray-50 to-white">
                <CardTitle>المعلومات الأساسية</CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                {/* صورة المستخدم */}
                <div className="space-y-2">
                  <Label className="font-semibold">صورة المستخدم</Label>
                  <div>
                    {/* Upload Tab Button */}
                    <label className="inline-flex items-center gap-1 px-3 py-1.5 bg-teal-500 text-white text-sm rounded-t-lg cursor-pointer hover:bg-teal-600 transition-colors">
                      <Upload className="w-4 h-4" />
                      <span>{uploadingImage ? "جاري الرفع..." : "رفع صورة"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageSelect}
                        disabled={uploadingImage}
                      />
                    </label>
                    
                    {/* Image Box */}
                    {editFormData.profile_image ? (
                      <div className="border-2 border-dashed border-teal-400 rounded-lg rounded-tr-none bg-white overflow-hidden">
                        <div className="flex items-stretch">
                          {/* Image Number */}
                          <div className="flex items-center justify-center p-3 border-l border-gray-300 bg-gray-50 min-w-[40px]">
                            <span className="text-sm font-medium text-gray-600">1</span>
                          </div>
                          
                          {/* File Name */}
                          <div className="flex items-center p-3 min-w-0 flex-1 border-r border-gray-300">
                            <span className="text-sm text-gray-700 truncate">صورة المستخدم</span>
                          </div>
                          
                          {/* Thumbnail */}
                          <div className="flex items-center justify-center p-3 border-r border-gray-300">
                            <img
                              src={editFormData.profile_image}
                              alt="صورة المستخدم"
                              className="w-10 h-10 object-cover rounded"
                            />
                          </div>
                          
                          {/* Replace Button */}
                          <label className="flex items-center justify-center p-3 hover:bg-teal-50 cursor-pointer border-r border-gray-300" title="استبدال">
                            <RefreshCw className="w-5 h-5 text-teal-600" />
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleImageSelect}
                              disabled={uploadingImage}
                            />
                          </label>
                          
                          {/* View Button */}
                          <button
                            type="button"
                            onClick={() => setPreviewImage(editFormData.profile_image)}
                            className="flex items-center justify-center p-3 hover:bg-gray-50 border-r border-gray-300"
                            title="تكبير"
                          >
                            <Maximize2 className="w-5 h-5 text-gray-600" />
                          </button>
                          
                          {/* Download Button */}
                          <a
                            href={editFormData.profile_image}
                            download="profile_image"
                            className="flex items-center justify-center p-3 hover:bg-gray-50 border-r border-gray-300"
                            title="تحميل"
                          >
                            <Download className="w-5 h-5 text-gray-600" />
                          </a>
                          
                          {/* Delete Button */}
                          <button
                            type="button"
                            onClick={removeImage}
                            className="flex items-center justify-center p-3 hover:bg-red-50"
                            title="حذف"
                          >
                            <Trash2 className="w-5 h-5 text-red-500" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="border-2 border-dashed border-teal-400 rounded-lg rounded-tr-none bg-white py-8 text-center text-gray-400">
                        <User className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                        <p className="text-sm">لا توجد صورة</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <Label htmlFor="is_active" className="font-semibold">حالة المستخدم</Label>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-600">
                      {editFormData.is_active ? 'نشط' : 'معطل'}
                    </span>
                    <Switch
                      id="is_active"
                      checked={editFormData.is_active}
                      onCheckedChange={(checked) => setEditFormData(prev => ({ ...prev, is_active: checked }))}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
                  <Label htmlFor="admin_approved" className="font-semibold">الموافقة الإدارية</Label>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-600">
                      {editFormData.admin_approved ? 'تمت الموافقة' : 'لم تتم الموافقة'}
                    </span>
                    <Switch
                      id="admin_approved"
                      checked={editFormData.admin_approved}
                      onCheckedChange={(checked) => setEditFormData(prev => ({ ...prev, admin_approved: checked }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="employee_number">الرقم الوظيفي</Label>
                    <Input
                      id="employee_number"
                      value={editFormData.employee_number}
                      onChange={(e) => setEditFormData(prev => ({ ...prev, employee_number: e.target.value }))}
                      placeholder="EMP-001"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="display_name">اسم العرض</Label>
                    <Input
                      id="display_name"
                      value={editFormData.display_name}
                      onChange={(e) => setEditFormData(prev => ({ ...prev, display_name: e.target.value }))}
                      placeholder="علي حسن الشمراني"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="sms_name">الاسم المختصر للرسائل النصية</Label>
                    <Badge className="bg-amber-100 text-amber-800 text-xs">اختياري</Badge>
                  </div>
                  <Input
                    id="sms_name"
                    value={editFormData.sms_name}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, sms_name: e.target.value }))}
                    placeholder="علي (لتوفير تكاليف الرسائل)"
                  />
                  <p className="text-xs text-gray-600">
                    يُستخدم في الرسائل النصية فقط لتقليل عدد الأحرف وتوفير التكاليف. إذا تُرك فارغاً، سيُستخدم "اسم العرض".
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone_number">رقم الجوال</Label>
                  <Input
                    id="phone_number"
                    type="tel"
                    value={editFormData.phone_number}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, phone_number: e.target.value }))}
                    placeholder="966501234567"
                    dir="ltr"
                    className="text-left"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="job_title">المسمى الوظيفي</Label>
                  <Input
                    id="job_title"
                    value={editFormData.job_title}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, job_title: e.target.value }))}
                    placeholder="محاسب"
                  />
                </div>

                {/* طريقة استلام رمز تحقق التوقيع */}
                <div className="p-4 bg-teal-50 rounded-lg border border-teal-200 space-y-2">
                  <Label className="font-semibold text-teal-800">طريقة استلام رمز تحقق التوقيع</Label>
                  <p className="text-xs text-teal-700">عند اعتماد التوقيع، يُرسل رمز تحقق عبر الطريقة المحددة</p>
                  <div className="flex gap-4 mt-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="signature_otp_method"
                        value="email"
                        checked={editFormData.signature_otp_method === 'email'}
                        onChange={() => setEditFormData(prev => ({ ...prev, signature_otp_method: 'email' }))}
                        className="w-4 h-4 text-teal-600"
                      />
                      <span className="text-sm font-medium">📧 البريد الإلكتروني</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="signature_otp_method"
                        value="sms"
                        checked={editFormData.signature_otp_method === 'sms'}
                        onChange={() => setEditFormData(prev => ({ ...prev, signature_otp_method: 'sms' }))}
                        className="w-4 h-4 text-teal-600"
                      />
                      <span className="text-sm font-medium">📱 رسالة نصية (SMS)</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-base font-semibold">الشركات التي يعمل فيها</Label>
                  <DropdownMenu dir="rtl">
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="w-full justify-between h-auto min-h-10">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Building2 className="w-4 h-4 text-green-600 shrink-0" />
                          {(editFormData.company_ids || []).length === 0 ? (
                            <span className="text-gray-500">اختر الشركات...</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {(editFormData.company_ids || []).map(companyId => {
                                const company = companies.find(c => c.id === companyId);
                                return company ? (
                                  <Badge key={companyId} className="bg-green-100 text-green-800">
                                    {company.company_name}
                                  </Badge>
                                ) : null;
                              })}
                            </div>
                          )}
                        </div>
                        <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-80">
                      {companies.length === 0 ? (
                        <div className="p-4 text-center text-sm text-gray-500">
                          لا توجد شركات. قم بإنشاء شركة من الإعدادات
                        </div>
                      ) : (
                        <>
                          <div className="px-2 py-1.5 text-sm font-semibold text-gray-700">
                            اختر الشركات
                          </div>
                          <DropdownMenuSeparator />
                          {companies.map(company => (
                            <DropdownMenuCheckboxItem
                              key={company.id}
                              checked={(editFormData.company_ids || []).includes(company.id)}
                              onCheckedChange={() => toggleCompanySelection(company.id)}
                              className="cursor-pointer"
                            >
                              {company.company_name}
                            </DropdownMenuCheckboxItem>
                          ))}
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="space-y-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <Label className="text-base font-semibold">مجموعات الصلاحيات</Label>
                  <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 bg-white rounded border">
                    {permissionGroups.map(group => (
                      <div key={group.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id={`group_${group.id}`}
                          checked={(editFormData.permission_group_ids || []).includes(group.id)}
                          onChange={() => toggleGroupSelection(group.id)}
                          className="w-4 h-4 text-blue-600 rounded"
                        />
                        <label htmlFor={`group_${group.id}`} className="text-sm cursor-pointer">
                          {group.group_name}
                        </label>
                      </div>
                    ))}
                    {permissionGroups.length === 0 && (
                      <p className="text-sm text-gray-500 col-span-2 text-center py-4">
                        لا توجد مجموعات صلاحيات. قم بإنشاء مجموعة من تبويب "مجموعات الصلاحيات"
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="work_periods" dir="rtl">
            <Card className="shadow-lg border-none">
              <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-white">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>فترات العمل</CardTitle>
                    <p className="text-sm text-gray-600 mt-1">يمكن إضافة فترات متعددة (صباحية/مسائية)</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={addWorkPeriod}
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    <Plus className="w-4 h-4 ml-1" />
                    إضافة فترة
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                {editFormData.work_periods.map((period, index) => (
                  <div key={index} className="p-4 bg-purple-50 rounded-lg border border-purple-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge className="bg-purple-600 text-white">الفترة {index + 1}</Badge>
                      {editFormData.work_periods.length > 1 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => removeWorkPeriod(index)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label className="text-sm text-right block">من الساعة</Label>
                        <Input
                          type="time"
                          value={period.start_time}
                          onChange={(e) => updateWorkPeriod(index, 'start_time', e.target.value)}
                          className="font-mono text-center"
                          dir="ltr"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm text-right block">إلى الساعة</Label>
                        <Input
                          type="time"
                          value={period.end_time}
                          onChange={(e) => updateWorkPeriod(index, 'end_time', e.target.value)}
                          className="font-mono text-center"
                          dir="ltr"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm text-right block">أيام العمل</Label>
                      <div className="grid grid-cols-4 gap-2">
                        {dayNames.map((day, dayIdx) => (
                          <div key={dayIdx} className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              id={`period_${index}_day_${dayIdx}`}
                              checked={(period.days || []).includes(dayIdx)}
                              onChange={() => toggleWorkDay(index, dayIdx)}
                              className="w-4 h-4 text-purple-600 rounded"
                            />
                            <label htmlFor={`period_${index}_day_${dayIdx}`} className="text-sm cursor-pointer">
                              {day}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="group_permissions" dir="rtl">
            <UserGroupPermissionsTab 
              userGroupIds={editFormData.permission_group_ids} 
              permissionGroups={permissionGroups}
            />
          </TabsContent>

          <TabsContent value="signatures" dir="rtl">
            <UserSignaturesTab
              userId={userId}
              userEmail={user?.email}
              userName={user?.display_name || user?.full_name || user?.email}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}