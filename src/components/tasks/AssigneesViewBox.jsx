import React from "react";
import { Badge } from "@/components/ui/badge";
import { Building2, User, Users } from "lucide-react";

/**
 * عرض قائمة المسند إليهم + المنشئ في وضع القراءة
 */
export default function AssigneesViewBox({ assigneeIds = [], users = [], companies = [], task = {} }) {
  const getUser = (id) => users.find(u => u.id === id);

  // إيجاد المنشئ
  const creator = users.find(u =>
    u.id === (task.assigner_id) || u.email === task.created_by
  );

  return (
    <div className="space-y-2">
      {/* المنشئ */}
      {creator && (
        <div className="flex items-center gap-2 p-2 bg-blue-50 rounded border border-blue-200 flex-wrap">
          <div className="flex items-center gap-2">
            {creator.profile_image ? (
              <img
                src={creator.profile_image}
                alt={creator.display_name || creator.email}
                className="w-8 h-8 rounded-full object-cover border border-blue-200 shrink-0"
                style={{ minWidth: 32, minHeight: 32 }}
              />
            ) : (
              <div
                className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-sm font-medium shrink-0"
                style={{ minWidth: 32, minHeight: 32 }}
              >
                {(creator.display_name || creator.email || "؟").charAt(0)}
              </div>
            )}
            <span className="text-sm text-gray-800">{creator.display_name || creator.email}</span>
          </div>
          <Badge variant="outline" className="mr-auto text-xs bg-blue-100 text-blue-700 border-blue-300">
            <User className="w-3 h-3 ml-1" />
            المنشئ
          </Badge>
        </div>
      )}

      {/* المسند إليهم */}
      {assigneeIds.length === 0 ? (
        <p className="text-gray-400 text-sm">لا يوجد</p>
      ) : (
        assigneeIds.map((id) => {
          const user = getUser(id);
          const userCompanies = (user?.company_ids || [])
            .map(cId => companies.find(c => c.id === cId))
            .filter(Boolean);
          return (
            <div key={id} className="flex items-center gap-2 p-2 bg-gray-50 rounded flex-wrap">
              <div className="flex items-center gap-2">
                {user?.profile_image ? (
                  <img
                    src={user.profile_image}
                    alt={user.display_name || user.email}
                    className="w-8 h-8 rounded-full object-cover border border-gray-200 shrink-0"
                    style={{ minWidth: 32, minHeight: 32 }}
                  />
                ) : (
                  <div
                    className="w-8 h-8 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-sm font-medium shrink-0"
                    style={{ minWidth: 32, minHeight: 32 }}
                  >
                    {(user?.display_name || user?.email || "؟").charAt(0)}
                  </div>
                )}
                <span className="text-sm">{user?.display_name || user?.email}</span>
              </div>
              <Badge variant="outline" className="mr-auto text-xs bg-teal-50 text-teal-700 border-teal-300 shrink-0">
                <Users className="w-3 h-3 ml-1" />
                مسند إليه
              </Badge>
              {userCompanies.length > 0 && (
                <div className="flex items-center gap-0.5">
                  {userCompanies.map(company => (
                    <div key={company.id} title={company.company_name}>
                      {company.logo_url ? (
                        <img src={company.logo_url} alt={company.company_name} className="w-4 h-4 rounded-full object-cover" />
                      ) : (
                        <Building2 className="w-3 h-3 text-green-600" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}