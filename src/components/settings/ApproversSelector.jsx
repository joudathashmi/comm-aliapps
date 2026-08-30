import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { User, Phone, Mail, Search, Users, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getUserDisplayName } from "@/components/utils/userHelpers";

export default function ApproversSelector({ 
  users, 
  selectedApproverIds, 
  onSelectionChange 
}) {
  const [searchTerm, setSearchTerm] = useState("");

  const activeUsers = users.filter(u => u.is_active !== false);
  
  const filteredUsers = activeUsers.filter(user => {
    const searchLower = searchTerm.toLowerCase();
    const displayName = getUserDisplayName(user);
    return (
      user.full_name?.toLowerCase().includes(searchLower) ||
      displayName.toLowerCase().includes(searchLower) ||
      user.employee_number?.toLowerCase().includes(searchLower) ||
      user.email?.toLowerCase().includes(searchLower) ||
      user.phone_number?.includes(searchTerm) ||
      user.department?.toLowerCase().includes(searchLower) ||
      user.job_title?.toLowerCase().includes(searchLower)
    );
  });

  const handleToggleUser = (userId) => {
    if (selectedApproverIds.includes(userId)) {
      onSelectionChange(selectedApproverIds.filter(id => id !== userId));
    } else {
      onSelectionChange([...selectedApproverIds, userId]);
    }
  };

  const selectedUsers = activeUsers.filter(u => selectedApproverIds.includes(u.id));
  const usersWithoutPhone = selectedUsers.filter(u => !u.phone_number);

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
        <Input
          placeholder="ابحث بالاسم، البريد، الجوال، القسم..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pr-10"
        />
      </div>

      {/* Selected Count */}
      {selectedApproverIds.length > 0 && (
        <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-200">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <span className="font-semibold text-blue-900">
              تم اختيار {selectedApproverIds.length} معتمد
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectionChange([])}
            className="text-sm text-blue-600 hover:text-blue-800 font-medium"
          >
            إلغاء الكل
          </button>
        </div>
      )}

      {/* Warning for users without phone */}
      {usersWithoutPhone.length > 0 && (
        <Alert className="border-amber-300 bg-amber-50">
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-amber-800 text-sm">
            <strong>تنبيه:</strong> {usersWithoutPhone.length} من المعتمدين المختارين ليس لديهم رقم جوال ولن يستلموا إشعارات SMS
          </AlertDescription>
        </Alert>
      )}

      {/* Users List */}
      <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
        {filteredUsers.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <User className="w-12 h-12 mx-auto mb-2 text-gray-300" />
            <p className="text-sm">لا توجد نتائج للبحث</p>
          </div>
        ) : (
          filteredUsers.map((user) => {
            const isSelected = selectedApproverIds.includes(user.id);
            const hasPhone = !!user.phone_number;

            return (
              <Card
                key={user.id}
                className={`transition-all ${
                  isSelected 
                    ? 'border-2 border-blue-500 bg-blue-50' 
                    : 'border hover:border-gray-300'
                }`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => handleToggleUser(user.id)}
                      className="mt-1"
                    />
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-full flex items-center justify-center flex-shrink-0">
                            <span className="text-white font-bold text-sm">
                              {getUserDisplayName(user).charAt(0) || 'م'}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-gray-900 truncate">
                                {getUserDisplayName(user)}
                              </h4>
                              {user.employee_number && (
                                <Badge variant="outline" className="bg-indigo-50 text-indigo-700 text-xs font-mono">
                                  {user.employee_number}
                                </Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              {user.role === 'admin' && (
                                <Badge className="bg-purple-100 text-purple-800 text-xs">
                                  مدير النظام
                                </Badge>
                              )}
                              {user.full_name && user.full_name !== getUserDisplayName(user) && (
                                <span className="text-xs text-gray-500">{user.full_name}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        
                        {!hasPhone && (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 text-xs flex-shrink-0">
                            بدون جوال
                          </Badge>
                        )}
                      </div>

                      <div className="space-y-1 text-sm">
                        {user.email && (
                          <div className="flex items-center gap-2 text-gray-600">
                            <Mail className="w-3.5 h-3.5 flex-shrink-0" />
                            <span className="truncate">{user.email}</span>
                          </div>
                        )}
                        
                        {hasPhone && (
                          <div className="flex items-center gap-2 text-gray-600">
                            <Phone className="w-3.5 h-3.5 flex-shrink-0" />
                            <span className="font-mono">{user.phone_number}</span>
                          </div>
                        )}

                        {(user.department || user.job_title) && (
                          <div className="flex items-center gap-2 text-gray-500 text-xs">
                            {user.department && <span>{user.department}</span>}
                            {user.department && user.job_title && <span>•</span>}
                            {user.job_title && <span>{user.job_title}</span>}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Selected Users Summary */}
      {selectedApproverIds.length > 0 && (
        <div className="pt-4 border-t">
          <Label className="text-sm font-semibold mb-2 block">المعتمدون المختارون:</Label>
          <div className="flex flex-wrap gap-2">
            {selectedUsers.map((user) => (
              <Badge
                key={user.id}
                className="bg-blue-600 text-white px-3 py-1.5 flex items-center gap-2 hover:bg-blue-700 cursor-pointer"
                onClick={() => handleToggleUser(user.id)}
              >
                <User className="w-3.5 h-3.5" />
                <span>{getUserDisplayName(user)}</span>
                {user.employee_number && (
                  <span className="text-xs opacity-75 font-mono">({user.employee_number})</span>
                )}
                <span className="text-xs opacity-75">×</span>
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}