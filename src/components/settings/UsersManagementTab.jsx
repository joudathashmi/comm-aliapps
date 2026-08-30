import React, { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, Shield } from "lucide-react";
import UsersTab from "./UsersTab";
import PermissionGroupsTab from "./PermissionGroupsTab";

export default function UsersManagementTab() {
  return (
    <div className="space-y-6" dir="rtl">
      <Tabs defaultValue="users" className="space-y-6" dir="rtl">
        <TabsList className="grid grid-cols-2 w-full max-w-2xl h-auto p-1 bg-white shadow-md rounded-lg border">
          <TabsTrigger 
            value="users" 
            className="flex items-center gap-2 py-3 rounded-lg transition-all data-[state=inactive]:bg-white data-[state=inactive]:text-gray-700 data-[state=inactive]:hover:bg-gray-50"
          >
            <Users className="w-4 h-4" />
            المستخدمون
          </TabsTrigger>
          <TabsTrigger 
            value="groups" 
            className="flex items-center gap-2 py-3 rounded-lg transition-all data-[state=inactive]:bg-white data-[state=inactive]:text-gray-700 data-[state=inactive]:hover:bg-gray-50"
          >
            <Shield className="w-4 h-4" />
            مجموعات الصلاحيات
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <UsersTab />
        </TabsContent>

        <TabsContent value="groups">
          <PermissionGroupsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}