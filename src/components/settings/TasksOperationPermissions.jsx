import React from "react";

export default function TasksOperationPermissions({ formData, setFormData }) {
  return (
    <div className="p-2">
      <div className="overflow-x-auto">
        <table className="w-full border border-gray-300 bg-white" dir="rtl">
          <thead>
            <tr className="bg-gray-100">
              <th className="px-3 py-2 text-center font-semibold text-gray-700 border-l border-gray-300">الصلاحية</th>
              <th className="px-3 py-2 text-center font-semibold text-gray-700">تفعيل</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-gray-300">
              <td className="px-3 py-3 text-right border-l border-gray-300">
                <div>
                  <p className="font-medium text-gray-900">استثناء المستخدم من نقل المهمة التي تتطلب مراجعة المنشئ</p>
                  <p className="text-xs text-gray-500 mt-1">السماح للمستخدمين بنقل المهام من الحالات التي تتطلب مراجعة المنشئ دون الحاجة لموافقة المنشئ</p>
                </div>
              </td>
              <td className="px-3 py-3 text-center">
                <input
                  type="checkbox"
                  checked={formData.permissions?.bypass_requires_assigner_review === true}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    permissions: { ...prev.permissions, bypass_requires_assigner_review: e.target.checked } 
                  }))}
                  className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                />
              </td>
            </tr>
            <tr className="border-t border-gray-300">
              <td className="px-3 py-3 text-right border-l border-gray-300">
                <div>
                  <p className="font-medium text-gray-900">حذف مهام المستخدمين الآخرين</p>
                  <p className="text-xs text-gray-500 mt-1">السماح للمستخدم بحذف المهام التي أنشأها مستخدمون آخرون (بدون هذه الصلاحية يستطيع حذف مهامه فقط)</p>
                </div>
              </td>
              <td className="px-3 py-3 text-center">
                <input
                  type="checkbox"
                  checked={formData.permissions?.delete_others_tasks === true}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    permissions: { ...prev.permissions, delete_others_tasks: e.target.checked } 
                  }))}
                  className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                />
              </td>
            </tr>
            <tr className="border-t border-gray-300">
              <td className="px-3 py-3 text-right border-l border-gray-300">
                <div>
                  <p className="font-medium text-gray-900">تعديل مهام المستخدمين الآخرين</p>
                  <p className="text-xs text-gray-500 mt-1">السماح للمستخدم بتعديل المهام التي أنشأها مستخدمون آخرون (بدون هذه الصلاحية يستطيع تعديل مهامه فقط)</p>
                </div>
              </td>
              <td className="px-3 py-3 text-center">
                <input
                  type="checkbox"
                  checked={formData.permissions?.edit_others_tasks === true}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    permissions: { ...prev.permissions, edit_others_tasks: e.target.checked } 
                  }))}
                  className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                />
              </td>
            </tr>
            <tr className="border-t border-gray-300">
              <td className="px-3 py-3 text-right border-l border-gray-300">
                <div>
                  <p className="font-medium text-gray-900">تحديد نقاط المهمة وإعادة ترتيبها</p>
                  <p className="text-xs text-gray-500 mt-1">السماح للمستخدم بتحديد نقاط المهمة كمكتملة وسحبها وإفلاتها لإعادة ترتيبها — يُطبَّق فقط إذا كانت المهمة مسندة إليه</p>
                </div>
              </td>
              <td className="px-3 py-3 text-center">
                <input
                  type="checkbox"
                  checked={formData.permissions?.edit_task_checklist === true}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    permissions: { ...prev.permissions, edit_task_checklist: e.target.checked } 
                  }))}
                  className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                />
              </td>
            </tr>
            <tr className="border-t border-gray-300">
              <td className="px-3 py-3 text-right border-l border-gray-300">
                <div>
                  <p className="font-medium text-gray-900">مشاهدة مهامي التي أنشأتها وأسندتها لغيري</p>
                  <p className="text-xs text-gray-500 mt-1">السماح للمستخدم بمشاهدة جميع المهام التي أنشأها وأسندها لمستخدمين آخرين، حتى لو لم يكن له صلاحيات عامة لمشاهدة مهام الآخرين</p>
                </div>
              </td>
              <td className="px-3 py-3 text-center">
                <input
                  type="checkbox"
                  checked={formData.permissions?.view_own_created_tasks_assigned === true}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    permissions: { ...prev.permissions, view_own_created_tasks_assigned: e.target.checked } 
                  }))}
                  className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                />
              </td>
            </tr>
            <tr className="border-t border-gray-300">
              <td className="px-3 py-3 text-right border-l border-gray-300">
                <div>
                  <p className="font-medium text-gray-900">إسناد مهام خارج أوقات عمل المنفذ</p>
                  <p className="text-xs text-gray-500 mt-1">السماح للمستخدم بإسناد مهام بأوقات بداية/نهاية تقع خارج فترات دوام المنفذين. بدون هذه الصلاحية يُمنع الحفظ تمامًا إذا كان وقت المهمة خارج دوام أي منفذ مسند إليه.</p>
                </div>
              </td>
              <td className="px-3 py-3 text-center">
                <input
                  type="checkbox"
                  checked={formData.permissions?.assign_tasks_outside_work_hours === true}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    permissions: { ...prev.permissions, assign_tasks_outside_work_hours: e.target.checked } 
                  }))}
                  className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}