import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  DollarSign,
  Users,
  Timer,
  FileCheck,
  BookOpen,
  CircleCheck,
  AlertCircle,
  FileStack
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

import StatsCard from "../components/dashboard/StatsCard";
import RecentRequests from "../components/dashboard/RecentRequests";
import RequestsByType from "../components/dashboard/RequestsByType";
import ApprovalStats from "../components/dashboard/ApprovalStats";
import FinancialKPIs from "../components/dashboard/FinancialKPIs";
import EmployeePerformanceTable from "../components/dashboard/EmployeePerformanceTable";
import EmployeeApprovalSpeedTable from "../components/dashboard/EmployeeApprovalSpeedTable";
import EmployeePerformanceComparison from "../components/dashboard/EmployeePerformanceComparison";
import PerformanceOverview from "../components/dashboard/PerformanceOverview";
import TopCreators from "../components/dashboard/TopCreators";
import FastestApprovers from "../components/dashboard/FastestApprovers";

export default function Dashboard() {
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState('financial_approvals');
  const [canAccessFinancialApprovals, setCanAccessFinancialApprovals] = useState(false);
  const [canAccessTasksDashboard, setCanAccessTasksDashboard] = useState(false);
  const [cardPermissions, setCardPermissions] = useState({});

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['requests'],
    queryFn: () => base44.entities.Request.list('-created_date'),
  });

  const { data: approvals = [] } = useQuery({
    queryKey: ['approvals'],
    queryFn: () => base44.entities.Approval.list(),
  });

  const { data: approvalSettings = [] } = useQuery({
    queryKey: ['approval-settings'],
    queryFn: () => base44.entities.ApprovalSettings.list(),
  });

  const { data: requestTypes = [] } = useQuery({
    queryKey: ['request-types'],
    queryFn: () => base44.entities.RequestType.list(),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-dashboard'],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke('getAllUsers');
        return response.data?.users || [];
      } catch (error) {
        console.error('Error fetching users:', error);
        return [];
      }
    },
  });

  // التحقق من صلاحية الوصول لنظرة عامة
  useEffect(() => {
    const checkAccess = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
        
        // الأدمن دائماً له صلاحية لكل شيء
        if (user.role === 'admin') {
          setHasAccess(true);
          setCanAccessFinancialApprovals(true);
          setCanAccessTasksDashboard(true);
          setCardPermissions({
            dashboard_card_performance_overview: true,
            dashboard_card_requests_by_status: true,
            dashboard_card_top_creators: true,
            dashboard_card_fastest_approvers: true,
            dashboard_card_financial_kpis: true,
            dashboard_card_requests_by_type: true,
            dashboard_card_employee_performance: true,
            dashboard_card_employee_speed: true,
            dashboard_card_performance_comparison: true,
            dashboard_card_recent_requests: true
          });
          setCheckingAccess(false);
          return;
        }
        
        // جلب بيانات المستخدمين ومجموعات الصلاحيات
        const [usersResponse, groups] = await Promise.all([
          base44.functions.invoke('getAllUsers'),
          base44.entities.PermissionGroup.list()
        ]);
        
        const allUsers = usersResponse.data?.users || [];
        
        // البحث عن بيانات المستخدم الحالي
        const currentUserData = allUsers.find(u => u.id === user.id);
        const userGroupIds = currentUserData?.permission_group_ids || [];
        
        if (userGroupIds.length === 0) {
          setHasAccess(false);
          setCheckingAccess(false);
          return;
        }
        
        // التحقق من صلاحية الوصول لنظرة عامة
        let canAccessDashboard = false;
        let canAccessFinancialApprovalsScreen = false;
        let canAccessTasksDashboardScreen = false;
        const userCardPerms = {};

        for (const groupId of userGroupIds) {
          const group = groups.find(g => g.id === groupId && g.is_active);
          if (group) {
            const allowedSystems = group.allowed_systems || ['approvals'];
            if (allowedSystems.includes('dashboard')) {
              canAccessDashboard = true;

              // التحقق من صلاحية الوصول للشاشات الفرعية
              const allowedScreens = group.allowed_screens || [];
              if (allowedScreens.includes('financial_approvals')) {
                canAccessFinancialApprovalsScreen = true;
                
                // جمع صلاحيات البطاقات
                const perms = group.permissions || {};
                if (perms.dashboard_card_performance_overview) userCardPerms.dashboard_card_performance_overview = true;
                if (perms.dashboard_card_requests_by_status) userCardPerms.dashboard_card_requests_by_status = true;
                if (perms.dashboard_card_top_creators) userCardPerms.dashboard_card_top_creators = true;
                if (perms.dashboard_card_fastest_approvers) userCardPerms.dashboard_card_fastest_approvers = true;
                if (perms.dashboard_card_financial_kpis) userCardPerms.dashboard_card_financial_kpis = true;
                if (perms.dashboard_card_requests_by_type) userCardPerms.dashboard_card_requests_by_type = true;
                if (perms.dashboard_card_employee_performance) userCardPerms.dashboard_card_employee_performance = true;
                if (perms.dashboard_card_employee_speed) userCardPerms.dashboard_card_employee_speed = true;
                if (perms.dashboard_card_performance_comparison) userCardPerms.dashboard_card_performance_comparison = true;
                if (perms.dashboard_card_recent_requests) userCardPerms.dashboard_card_recent_requests = true;
              }
              if (allowedScreens.includes('tasks_dashboard')) {
                canAccessTasksDashboardScreen = true;
              }
            }
          }
        }

        setHasAccess(canAccessDashboard);
        setCanAccessFinancialApprovals(canAccessFinancialApprovalsScreen);
        setCanAccessTasksDashboard(canAccessTasksDashboardScreen);
        setCardPermissions(userCardPerms);

        // تعيين التبويب الافتراضي بناءً على الصلاحيات
        if (canAccessFinancialApprovalsScreen) {
          setActiveTab('financial_approvals');
        } else if (canAccessTasksDashboardScreen) {
          setActiveTab('tasks_dashboard');
        }

        setCheckingAccess(false);
      } catch (error) {
        console.error("Error checking access:", error);
        setCheckingAccess(false);
        setHasAccess(false);
      }
    };
    checkAccess();
  }, []);

  const stats = {
    total: requests.length,
    automated_generated: requests.filter(r => r.status === 'automated_generated').length,
    draft: requests.filter(r => r.status === 'draft').length,
    returned_for_edit: requests.filter(r => r.status === 'returned_for_edit').length,
    pending: requests.filter(r => r.status === 'pending').length,
    financially_executed: requests.filter(r => r.status === 'financially_executed').length,
    accounting_recorded: requests.filter(r => r.status === 'accounting_recorded').length,
    completed: requests.filter(r => r.status === 'completed').length,
    rejected: requests.filter(r => r.status === 'rejected').length,
    totalAmount: requests.reduce((sum, r) => sum + (r.amount || 0), 0),
  };

  // عرض شاشة التحميل أثناء التحقق من الصلاحيات
  if (checkingAccess) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center" dir="rtl">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">جاري التحقق من الصلاحيات...</p>
        </div>
      </div>
    );
  }

  // عرض رسالة عدم الصلاحية
  if (!hasAccess) {
    return (
      <div className="p-6 min-h-screen flex items-center justify-center" dir="rtl">
        <Card className="p-8 text-center max-w-md">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">غير مصرح بالوصول</h2>
          <p className="text-gray-600">
            ليس لديك صلاحية للوصول إلى صفحة نظرة عامة. يرجى التواصل مع المسؤول.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-3 md:p-6 lg:p-8 min-h-screen bg-gray-100 dark:bg-gray-900" dir="rtl">
      <div className="w-full max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="mb-4 md:mb-8">
          <h1 className="text-xl md:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-gray-100 mb-1 md:mb-2">
            لوحة التحكم
          </h1>
          <p className="text-gray-600 dark:text-gray-400 text-sm md:text-lg">
            نظرة شاملة على الأنظمة
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-3 md:gap-6">
          {/* التبويبات العمودية على اليمين */}
          {(canAccessFinancialApprovals || canAccessTasksDashboard) && (
            <div className="w-full md:w-64 space-y-2 shrink-0">
              {canAccessFinancialApprovals && (
                <button
                  onClick={() => setActiveTab('financial_approvals')}
                  className={`w-full px-3 md:px-4 py-2.5 md:py-3 rounded-lg font-semibold transition-all text-sm text-right flex items-center gap-2 md:gap-3 select-none touch-manipulation min-h-[44px] ${
                    activeTab === 'financial_approvals'
                      ? 'bg-black dark:bg-white text-white dark:text-black shadow-md'
                      : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-600'
                  }`}
                >
                  <FileCheck className="w-5 h-5" />
                  <span>الموافقات المالية</span>
                </button>
              )}
              {canAccessTasksDashboard && (
                <button
                  onClick={() => setActiveTab('tasks_dashboard')}
                  className={`w-full px-3 md:px-4 py-2.5 md:py-3 rounded-lg font-semibold transition-all text-sm text-right flex items-center gap-2 md:gap-3 select-none touch-manipulation min-h-[44px] ${
                    activeTab === 'tasks_dashboard'
                      ? 'bg-black dark:bg-white text-white dark:text-black shadow-md'
                      : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-600'
                  }`}
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>المهام</span>
                </button>
              )}
            </div>
          )}

          {/* محتوى التبويبات */}
          <div className="flex-1 min-w-0">

        {/* محتوى التبويبات */}
        {activeTab === 'financial_approvals' && canAccessFinancialApprovals && (
          <>
            {/* Performance Overview - متابعة الأداء والطلبات */}
            {(currentUser?.role === 'admin' || cardPermissions.dashboard_card_performance_overview) && (
              <div className="mb-4 md:mb-8">
                <PerformanceOverview
                  requests={requests}
                  approvals={approvals}
                  approvalSettings={approvalSettings}
                  users={allUsers}
                  requestTypes={requestTypes}
                  isLoading={isLoading}
                />
              </div>
            )}

            {/* Requests by Status - الطلبات حسب الحالة */}
            {(currentUser?.role === 'admin' || cardPermissions.dashboard_card_requests_by_status) && (
              <div className="mb-4 md:mb-8">
              <h2 className="text-lg md:text-xl font-bold text-gray-900 dark:text-gray-100 mb-3 md:mb-4">الطلبات حسب الحالة</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 md:gap-4">
                <StatsCard
                  title="الإجمالي"
                  value={stats.total}
                  icon={FileStack}
                  gradient="from-indigo-500 to-indigo-700"
                  isLoading={isLoading}
                  linkTo={createPageUrl("Requests")}
                />
                <StatsCard
                  title="طلبات آلية يحتاج تأكيد"
                  value={stats.automated_generated}
                  icon={Clock}
                  gradient="from-purple-500 to-purple-700"
                  isLoading={isLoading}
                  linkTo={createPageUrl("Requests") + "?status=automated_generated"}
                />
                <StatsCard
                  title="مسودة"
                  value={stats.draft}
                  icon={FileText}
                  gradient="from-gray-400 to-gray-600"
                  isLoading={isLoading}
                  linkTo={createPageUrl("Requests") + "?status=draft"}
                />
                <StatsCard
                  title="معادة للتعديل"
                  value={stats.returned_for_edit}
                  icon={Clock}
                  gradient="from-yellow-500 to-yellow-600"
                  isLoading={isLoading}
                  linkTo={createPageUrl("Requests") + "?status=returned_for_edit"}
                />
                <StatsCard
                  title="قيد الاعتماد"
                  value={stats.pending}
                  icon={Clock}
                  gradient="from-amber-500 to-orange-600"
                  isLoading={isLoading}
                  linkTo={createPageUrl("Requests") + "?status=pending"}
                />
                <StatsCard
                  title="بإنتظار التنفيذ المالي"
                  value={stats.financially_executed}
                  icon={FileCheck}
                  gradient="from-blue-500 to-blue-700"
                  isLoading={isLoading}
                  linkTo={createPageUrl("Requests") + "?status=financially_executed"}
                />
                <StatsCard
                  title="بإنتظار التقييد المحاسبي"
                  value={stats.accounting_recorded}
                  icon={BookOpen}
                  gradient="from-purple-500 to-purple-700"
                  isLoading={isLoading}
                  linkTo={createPageUrl("Requests") + "?status=accounting_recorded"}
                />
                <StatsCard
                  title="مكتمل"
                  value={stats.completed}
                  icon={CircleCheck}
                  gradient="from-teal-500 to-teal-700"
                  isLoading={isLoading}
                  linkTo={createPageUrl("Requests") + "?status=completed"}
                />
                <StatsCard
                  title="مرفوض"
                  value={stats.rejected}
                  icon={XCircle}
                  gradient="from-red-500 to-rose-600"
                  isLoading={isLoading}
                  linkTo={createPageUrl("Requests") + "?status=rejected"}
                />
              </div>
            </div>
            )}

            {/* Top Performers */}
            {((currentUser?.role === 'admin' || cardPermissions.dashboard_card_top_creators) || 
              (currentUser?.role === 'admin' || cardPermissions.dashboard_card_fastest_approvers)) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6 mb-4 md:mb-8">
              {(currentUser?.role === 'admin' || cardPermissions.dashboard_card_top_creators) && (
                <TopCreators 
                  requests={requests}
                  users={allUsers}
                  isLoading={isLoading}
                />
              )}
              {(currentUser?.role === 'admin' || cardPermissions.dashboard_card_fastest_approvers) && (
                <FastestApprovers 
                  approvals={approvals}
                  users={allUsers}
                  isLoading={isLoading}
                />
              )}
            </div>
            )}

            {/* Financial Summary Section */}
            {((currentUser?.role === 'admin' || cardPermissions.dashboard_card_financial_kpis) || 
              (currentUser?.role === 'admin' || cardPermissions.dashboard_card_requests_by_type)) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6 mb-4 md:mb-8">
                {(currentUser?.role === 'admin' || cardPermissions.dashboard_card_financial_kpis) && (
                  <FinancialKPIs requests={requests} isLoading={isLoading} />
                )}
                {(currentUser?.role === 'admin' || cardPermissions.dashboard_card_requests_by_type) && (
                  <RequestsByType requests={requests} isLoading={isLoading} />
                )}
              </div>
            )}

        {/* Employee Performance Table */}
        {(currentUser?.role === 'admin' || cardPermissions.dashboard_card_employee_performance) && (
          <div className="mb-4 md:mb-8">
            <EmployeePerformanceTable 
              approvals={approvals} 
              users={allUsers}
              requests={requests}
              isLoading={isLoading} 
            />
          </div>
        )}

        {/* Employee Approval Speed Table */}
        {(currentUser?.role === 'admin' || cardPermissions.dashboard_card_employee_speed) && (
          <div className="mb-4 md:mb-8">
            <EmployeeApprovalSpeedTable 
              approvals={approvals} 
              users={allUsers}
              approvalSettings={approvalSettings}
              requests={requests}
              isLoading={isLoading} 
            />
          </div>
        )}

        {/* Employee Performance Comparison */}
        {(currentUser?.role === 'admin' || cardPermissions.dashboard_card_performance_comparison) && (
          <div className="mb-4 md:mb-8">
            <EmployeePerformanceComparison 
              approvals={approvals} 
              users={allUsers}
              approvalSettings={approvalSettings}
              requests={requests}
              isLoading={isLoading} 
            />
          </div>
        )}

        {/* Recent Requests */}
        {(currentUser?.role === 'admin' || cardPermissions.dashboard_card_recent_requests) && (
          <RecentRequests 
            requests={requests} 
            approvalSettings={approvalSettings}
            approvals={approvals}
            users={allUsers}
            isLoading={isLoading} 
          />
        )}
          </>
        )}

        {activeTab === 'tasks_dashboard' && canAccessTasksDashboard && (
          <div className="text-center py-16">
            <CheckCircle2 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">محتوى شاشة المهام سيتم إضافته قريباً</p>
          </div>
        )}
          </div>
        </div>
        </div>
        </div>
        );
        }