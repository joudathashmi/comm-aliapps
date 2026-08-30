import React from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";

/**
 * Hook مشترك للتحقق من الصلاحيات
 * يعيد كائن يحتوي على:
 *   hasPermission(permissionKey) - تحقق من صلاحية معينة
 *   canAccessSystem(systemKey) - تحقق من الوصول لنظام
 *   canAccessScreen(screenKey) - تحقق من الوصول لشاشة
 *   permissionsLoaded - هل تم تحميل بيانات الصلاحيات
 *   user - المستخدم الحالي
 */
export default function useHasPermission() {
  const [user, setUser] = React.useState(null);

  React.useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const { data: allUsers = [], isLoading: isLoadingUsers } = useQuery({
    queryKey: ["all-users-for-permissions-hook"],
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke("getAllUsers");
        return response.data?.users || [];
      } catch {
        return [];
      }
    },
    enabled: !!user && user.role !== "admin",
  });

  const { data: permissionGroups = [], isLoading: isLoadingGroups } = useQuery({
    queryKey: ["permission-groups-hook"],
    queryFn: () => base44.entities.PermissionGroup.list(),
    enabled: !!user && user.role !== "admin",
  });

  const permissionsLoaded = React.useMemo(() => {
    if (!user) return false;
    if (user.role === "admin") return true;
    return !isLoadingUsers && !isLoadingGroups;
  }, [user, isLoadingUsers, isLoadingGroups]);

  const hasPermission = React.useCallback(
    (permissionKey) => {
      if (!user) return false;
      if (user.role === "admin") return true;
      if (isLoadingUsers || isLoadingGroups) return false;
      if (allUsers.length === 0 || permissionGroups.length === 0) return false;
      const currentUserData = allUsers.find((u) => u.id === user.id);
      if (!currentUserData) return false;
      const userGroupIds = currentUserData.permission_group_ids || [];
      if (userGroupIds.length === 0) return false;
      for (const groupId of userGroupIds) {
        const userGroup = permissionGroups.find((g) => g.id === groupId && g.is_active);
        if (userGroup?.permissions?.[permissionKey] === true) {
          return true;
        }
      }
      return false;
    },
    [user, allUsers, permissionGroups, isLoadingUsers, isLoadingGroups]
  );

  const canAccessSystem = React.useCallback(
    (systemKey) => {
      if (!user) return false;
      if (user.role === "admin") return true;
      if (isLoadingUsers || isLoadingGroups) return false;
      if (allUsers.length === 0 || permissionGroups.length === 0) return false;
      const currentUserData = allUsers.find((u) => u.id === user.id);
      if (!currentUserData) return false;
      const userGroupIds = currentUserData.permission_group_ids || [];
      if (userGroupIds.length === 0) return false;
      for (const groupId of userGroupIds) {
        const userGroup = permissionGroups.find((g) => g.id === groupId && g.is_active);
        if (userGroup) {
          const allowedSystems = userGroup.allowed_systems || ["approvals"];
          if (allowedSystems.includes(systemKey)) {
            return true;
          }
        }
      }
      return false;
    },
    [user, allUsers, permissionGroups, isLoadingUsers, isLoadingGroups]
  );

  const canAccessScreen = React.useCallback(
    (screenKey) => {
      if (!user) return false;
      if (user.role === "admin") return true;
      if (isLoadingUsers || isLoadingGroups) return false;
      if (allUsers.length === 0 || permissionGroups.length === 0) return false;
      const currentUserData = allUsers.find((u) => u.id === user.id);
      if (!currentUserData) return false;
      const userGroupIds = currentUserData.permission_group_ids || [];
      if (userGroupIds.length === 0) return false;
      for (const groupId of userGroupIds) {
        const userGroup = permissionGroups.find((g) => g.id === groupId && g.is_active);
        if (userGroup) {
          const allowedScreens = userGroup.allowed_screens || [];
          if (allowedScreens.includes(screenKey)) {
            return true;
          }
        }
      }
      return false;
    },
    [user, allUsers, permissionGroups, isLoadingUsers, isLoadingGroups]
  );

  return { user, hasPermission, canAccessSystem, canAccessScreen, permissionsLoaded };
}