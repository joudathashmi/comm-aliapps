import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Settings as SettingsIcon, 
  FileType, 
  MessageSquare, 
  Users, 
  FileText, 
  ShieldAlert,
  Calculator,
  CheckSquare,
  Mail,
  Bell,
  LayoutGrid
} from "lucide-react";

import GeneralSettings from "../components/settings/GeneralSettings";
import RequestTypesTab from "../components/settings/RequestTypesTab";
import SMSSettings from "../components/settings/SMSSettings";
import UsersManagementTab from "../components/settings/UsersManagementTab";
import AccountingDocumentTypesTab from "../components/settings/AccountingDocumentTypesTab";
import DefaultSMSTemplatesTab from "../components/settings/DefaultSMSTemplatesTab";
import TaskStatusesTab from "../components/settings/TaskStatusesTab";
import TaskPrioritiesTab from "../components/settings/TaskPrioritiesTab";
import TaskGeneralTab from "../components/settings/TaskGeneralTab";
import DepartmentsTab from "../components/settings/DepartmentsTab";
import UserProfileTab from "../components/settings/UserProfileTab";
import DefaultCardSettingsTab from "../components/settings/DefaultCardSettingsTab";
import OutlookConnection from "../components/settings/OutlookConnection";
import OutlookOAuthSettings from "../components/settings/OutlookOAuthSettings";


export default function Settings() {
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(window.location.search);
  const tabFromUrl = urlParams.get("tab") || "general";
  
  const [activeTab, setActiveTab] = useState(tabFromUrl);
  const [currentUser, setCurrentUser] = React.useState(null);

  useEffect(() => {
    const newTab = new URLSearchParams(window.location.search).get("tab") || "general";
    setActiveTab(newTab);
  }, [window.location.search]);

  React.useEffect(() => {
    const loadUser = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
      } catch (error) {
        console.error('Error loading user:', error);
      }
    };
    loadUser();
  }, []);

  const { data: permissionGroups = [], isLoading: isLoadingGroups } = useQuery({
    queryKey: ['permission-groups'],
    queryFn: () => base44.entities.PermissionGroup.list(),
  });

  const { data: allUsers = [], isLoading: isLoadingUsers } = useQuery({
    queryKey: ['all-users-for-permissions'],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke('getAllUsers');
        return response.data?.users || [];
      } catch (error) {
        return [];
      }
    },
  });

  const hasAccess = React.useMemo(() => {
    if (!currentUser) return false;
    // الملف الشخصي متاح لجميع المستخدمين المسجلين
    if (activeTab === 'profile') return true;
    if (currentUser.role === 'admin') return true;
    if (isLoadingUsers || isLoadingGroups) return false;
    if (allUsers.length === 0 || permissionGroups.length === 0) return false;
    
    const currentUserData = allUsers.find(u => u.id === currentUser.id);
    if (!currentUserData) return false;
    
    const userGroupIds = currentUserData.permission_group_ids || [];
    if (userGroupIds.length === 0) return false;
    
    for (const groupId of userGroupIds) {
      const userGroup = permissionGroups.find(g => g.id === groupId && g.is_active);
      if (userGroup?.permissions?.access_settings === true) {
        return true;
      }
    }
    
    return false;
  }, [currentUser, permissionGroups, allUsers, isLoadingUsers, isLoadingGroups, activeTab]);

  // التحقق من صلاحية الوصول لشاشة معينة
  const canAccessScreen = React.useMemo(() => {
    return (screenKey) => {
      if (!currentUser) return false;
      
      // الأدمن دائماً له صلاحية الوصول لجميع الشاشات
      if (currentUser.role === 'admin') return true;
      
      // انتظر تحميل البيانات
      if (isLoadingUsers || isLoadingGroups) return false;
      if (allUsers.length === 0 && permissionGroups.length === 0) return false;
      
      // ابحث عن بيانات المستخدم
      const currentUserData = allUsers.find(u => u.id === currentUser.id);
      if (!currentUserData) return false;
      
      const userGroupIds = currentUserData.permission_group_ids || [];
      if (userGroupIds.length === 0) return false;
      
      // تحقق من أي مجموعة صلاحيات يملكها المستخدم
      for (const groupId of userGroupIds) {
        const userGroup = permissionGroups.find(g => g.id === groupId && g.is_active);
        if (userGroup) {
          const allowedScreens = userGroup.allowed_screens || [];
          if (allowedScreens.includes(screenKey)) {
            return true;
          }
        }
      }
      
      return false;
    };
  }, [currentUser, allUsers, permissionGroups, isLoadingUsers, isLoadingGroups]);

  // الملف الشخصي متاح لجميع المستخدمين - عرضه مباشرة بمجرد معرفة التاب
  if (activeTab === 'profile') {
    if (!currentUser) {
      return (
        <div className="p-6 min-h-screen flex items-center justify-center" dir="rtl">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
      );
    }
    return (
      <div className="p-4 md:p-6 lg:p-8 min-h-screen dark:bg-gray-900" dir="rtl" style={{ fontSize: '14px' }}>
        <div className="w-full">
          <UserProfileTab currentUser={currentUser} />
        </div>
      </div>
    );
  }

  const isLoading = !currentUser || (currentUser.role !== 'admin' && (isLoadingUsers || isLoadingGroups));

  if (isLoading) {
    return (
      <div className="p-6 md:p-8 min-h-screen flex items-center justify-center" dir="rtl">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="p-6 md:p-8 min-h-screen flex items-center justify-center" dir="rtl">
        <Card className="max-w-md w-full shadow-xl border-red-200">
          <CardHeader className="bg-red-50 border-b border-red-200">
            <CardTitle className="flex items-center gap-3 text-red-800">
              <ShieldAlert className="w-6 h-6" />
              غير مصرح بالوصول
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 text-center">
            <p className="text-gray-700 mb-6">
              ليس لديك صلاحية الوصول إلى الإعدادات. يرجى التواصل مع المسؤول لمنحك الصلاحية المطلوبة.
            </p>
            <button
              onClick={() => navigate(createPageUrl("Dashboard"))}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              العودة إلى لوحة التحكم
            </button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const getTitle = () => {
    switch (activeTab) {
      case "general": return "الإعدادات العامة";
      case "approvals": return "إعدادات نظام الموافقات المالية";
      case "tasks": return "إعدادات نظام المهام";
      case "email": return "إعدادات البريد الإلكتروني";
      case "sms": return "إعدادات الرسائل النصية";
      case "users": return "المستخدمين والصلاحيات";
      case "profile": return "الملف الشخصي";
      default: return "الإعدادات";
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case "general":
        return <GeneralSettings />;
      case "approvals":
        // التحقق من الشاشات المفعلة للمستخدم
        const showRequestTypes = canAccessScreen('request_types');
        const showAccountingDocs = canAccessScreen('accounting_docs');
        const showSMSTemplates = canAccessScreen('sms_templates');
        
        // إذا لم تكن أي شاشة فرعية مفعلة
        if (!showRequestTypes && !showAccountingDocs && !showSMSTemplates) {
          return (
            <div className="text-center py-12 text-gray-500">
              <ShieldAlert className="w-16 h-16 mx-auto mb-4 text-gray-300" />
              <p>ليس لديك صلاحية لعرض محتويات إعدادات الموافقات</p>
            </div>
          );
        }
        
        // تحديد التبويب الافتراضي (أول شاشة مفعلة)
        const defaultTab = showRequestTypes ? 'types' : showAccountingDocs ? 'docs' : 'templates';
        
        return (
          <div className="flex gap-6 items-start" dir="rtl">
            <Tabs defaultValue={defaultTab} className="flex gap-6 w-full items-start" dir="rtl">
              <TabsList className="flex flex-col w-56 h-auto p-2 bg-gray-50 shadow-md rounded-lg border border-gray-200 shrink-0 gap-1.5">
                {showRequestTypes && (
                  <TabsTrigger value="types" className="w-full justify-start py-2.5 px-4 data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=inactive]:bg-white hover:bg-gray-100 rounded-md text-sm font-medium transition-all">
                    <FileType className="w-4 h-4 ml-2" />
                    أنواع الموافقات
                  </TabsTrigger>
                )}
                {showAccountingDocs && (
                  <TabsTrigger value="docs" className="w-full justify-start py-2.5 px-4 data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=inactive]:bg-white hover:bg-gray-100 rounded-md text-sm font-medium transition-all">
                    <FileText className="w-4 h-4 ml-2" />
                    وثائق التقييد
                  </TabsTrigger>
                )}
                {showSMSTemplates && (
                  <TabsTrigger value="templates" className="w-full justify-start py-2.5 px-4 data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=inactive]:bg-white hover:bg-gray-100 rounded-md text-sm font-medium transition-all">
                    <Bell className="w-4 h-4 ml-2" />
                    نصوص الإشعارات
                  </TabsTrigger>
                )}
              </TabsList>
              
              <div className="flex-1">
                {showRequestTypes && (
                  <TabsContent value="types" className="mt-0"><RequestTypesTab /></TabsContent>
                )}
                {showAccountingDocs && (
                  <TabsContent value="docs" className="mt-0"><AccountingDocumentTypesTab /></TabsContent>
                )}
                {showSMSTemplates && (
                  <TabsContent value="templates" className="mt-0"><DefaultSMSTemplatesTab /></TabsContent>
                )}
              </div>
            </Tabs>
          </div>
        );
      case "tasks":
        return (
          <Tabs defaultValue="general" className="space-y-6" dir="rtl">
            <TabsList className="grid grid-cols-4 w-full max-w-4xl h-auto p-1 bg-white shadow-lg rounded-xl border">
              <TabsTrigger value="general" className="py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">
                <SettingsIcon className="w-4 h-4 ml-2" />
                الإعدادات العامة
              </TabsTrigger>
              <TabsTrigger value="statuses" className="py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">
                <CheckSquare className="w-4 h-4 ml-2" />
                حالات المهام
              </TabsTrigger>
              <TabsTrigger value="priorities" className="py-2 data-[state=active]:bg-orange-600 data-[state=active]:text-white">
                <Bell className="w-4 h-4 ml-2" />
                الأولويات
              </TabsTrigger>
              {currentUser?.role === 'admin' && (
                <TabsTrigger value="default_cards" className="py-2 data-[state=active]:bg-purple-600 data-[state=active]:text-white">
                  <LayoutGrid className="w-4 h-4 ml-2" />
                  الإعدادات الافتراضية
                </TabsTrigger>
              )}
            </TabsList>
            <TabsContent value="general"><TaskGeneralTab /></TabsContent>
            <TabsContent value="statuses"><TaskStatusesTab /></TabsContent>
            <TabsContent value="priorities"><TaskPrioritiesTab /></TabsContent>
            <TabsContent value="default_cards">
              <DefaultCardSettingsTab />
            </TabsContent>
          </Tabs>
        );
      case "email":
        return (
          <div className="space-y-6">
            {currentUser?.role === 'admin' && <OutlookOAuthSettings />}
          </div>
        );
      case "sms":
        return <SMSSettings />;
      case "users":
        return <UsersManagementTab />;
      case "profile":
        return <UserProfileTab currentUser={currentUser} />;
      default:
        return <GeneralSettings />;
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 min-h-screen dark:bg-gray-900" dir="rtl" style={{ fontSize: '14px' }}>
      <div className="w-full">
        {renderContent()}
      </div>
    </div>
  );
}