import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { User, Mail, Phone, Lock, Bell, Link2, MessageSquare } from "lucide-react";
import NotificationSettingsTab from "./NotificationSettingsTab";
import OutlookAccountsManager from "./OutlookAccountsManager";
import TeamsConnection from "./TeamsConnection";

export default function UserProfileTab({ currentUser }) {
  const [activeTab, setActiveTab] = useState("profile");
  const [accountSubTab, setAccountSubTab] = useState("email");

  return (
    <div className="max-w-2xl mx-auto space-y-4" dir="rtl">
      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        <button
          onClick={() => setActiveTab("profile")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
            activeTab === "profile"
              ? "bg-white text-teal-700 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          <User className="w-4 h-4" />
          الملف الشخصي
        </button>
        <button
          onClick={() => setActiveTab("notifications")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
            activeTab === "notifications"
              ? "bg-white text-teal-700 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          <Bell className="w-4 h-4" />
          إعدادات الإشعارات
        </button>
        <button
          onClick={() => setActiveTab("accounts")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
            activeTab === "accounts"
              ? "bg-white text-teal-700 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          <Link2 className="w-4 h-4" />
          ربط الحسابات
        </button>
      </div>

      {/* Content */}
      {activeTab === "profile" && (
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              الملف الشخصي
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Profile Image */}
            <div className="flex flex-col items-center gap-4">
              <div className="w-24 h-24 rounded-full overflow-hidden bg-gray-100 border-2 border-gray-200">
                {currentUser?.profile_image ? (
                  <img
                    src={currentUser.profile_image}
                    alt="الصورة الشخصية"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-gray-400">
                    {(currentUser?.display_name || currentUser?.email || "م").charAt(0)}
                  </div>
                )}
              </div>
            </div>

            {/* Info rows - read only */}
            <div className="space-y-4">
              <InfoRow icon={<User className="w-4 h-4" />} label="الاسم الكامل" value={currentUser?.display_name} />
              <InfoRow icon={<Mail className="w-4 h-4" />} label="الاسم المختصر (للرسائل النصية)" value={currentUser?.sms_name} />
              <InfoRow icon={<Phone className="w-4 h-4" />} label="رقم الجوال" value={currentUser?.phone} />
              <InfoRow label="رقم الموظف" value={currentUser?.employee_number} />
              <InfoRow icon={<Mail className="w-4 h-4" />} label="البريد الإلكتروني" value={currentUser?.email} />
            </div>

            {/* Notice */}
            <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
              <Lock className="w-5 h-5 text-amber-600 shrink-0" />
              <p>لا يمكن تعديل بيانات الملف الشخصي. يرجى التواصل مع المسؤول لإجراء أي تعديلات.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "notifications" && (
        <NotificationSettingsTab currentUser={currentUser} />
      )}

      {activeTab === "accounts" && (
        <div className="space-y-4">
          {/* تبويبات فرعية لربط الحسابات */}
          <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
            <button
              onClick={() => setAccountSubTab("email")}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
                accountSubTab === "email"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <Mail className="w-4 h-4" />
              البريد (Outlook)
            </button>
            <button
              onClick={() => setAccountSubTab("teams")}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
                accountSubTab === "teams"
                  ? "bg-white text-violet-700 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              Teams
            </button>
          </div>

          {/* محتوى التبويب الفرعي */}
          {accountSubTab === "email" && <OutlookAccountsManager />}
          {accountSubTab === "teams" && <TeamsConnection />}
        </div>
      )}
    </div>
  );
}

function InfoRow({ icon, label, value }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium text-gray-500 flex items-center gap-1">
        {icon}
        {label}
      </label>
      <div className="bg-gray-100 border border-gray-200 rounded-md px-3 py-2 text-sm text-gray-700 min-h-[44px] flex items-center">
        {value || <span className="text-gray-400">—</span>}
      </div>
    </div>
  );
}