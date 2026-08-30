import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// قائمة ثابتة بالمستخدمين الـ admins الذين لا يُرجعهم User.list()
// يجب تحديث هذه القائمة عند إضافة admin جديد
const STATIC_ADMIN_USERS = [
  {
    id: '691adeaa591778d82794ad66',
    email: 'ali@alshammam.com',
    full_name: 'ali',
    display_name: 'علي حسن الشمراني',
    role: 'admin',
    is_active: true,
    admin_approved: true,
    profile_image: 'https://base44.app/api/apps/690fe28d8800dbfd38a39b22/files/public/690fe28d8800dbfd38a39b22/05df8be23_profile-image.jpg',
    permission_group_ids: ['691b044141a762c733bca434'],
    company_ids: ['691add68eec3a22a28771e13', '691addb148053ef9c9d4ef56', '697b62d6e34992be159347b8'],
    phone_number: '966575730077',
    job_title: 'الرئيس التنفيذي',
    employee_number: '10101',
    sms_name: 'علي',
  },
];

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    // Verify user is authenticated
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get all users using service role for admin access
    const users = await base44.asServiceRole.entities.User.list('-created_date', 1000);
    const allUsers = (users || []).map(u => ({
      ...u,
      company_ids: u.company_ids || [],
      phone_number: u.phone_number || '',
      display_name: u.display_name || u.full_name || u.email || '',
      permission_group_ids: u.permission_group_ids || [],
      job_title: u.job_title || '',
      employee_number: u.employee_number || '',
      sms_name: u.sms_name || '',
    }));

    // إضافة المستخدم الحالي مع permission_group_ids من قاعدة البيانات
    // (يُجلب بـ service role للحصول على جميع الحقول بما فيها permission_group_ids)
    if (user && !allUsers.find(u => u.id === user.id)) {
      try {
        const meFromDb = await base44.asServiceRole.entities.User.get(user.id);
        if (meFromDb) {
          allUsers.unshift({
            ...meFromDb,
            display_name: meFromDb.display_name || meFromDb.full_name || meFromDb.email || '',
            permission_group_ids: meFromDb.permission_group_ids || [],
            company_ids: meFromDb.company_ids || [],
          });
        }
      } catch {}
    }

    // إضافة المستخدمين الـ admin الثابتين إن لم يكونوا في القائمة
    for (const adminUser of STATIC_ADMIN_USERS) {
      if (!allUsers.find(u => u.id === adminUser.id)) {
        allUsers.unshift(adminUser);
      }
    }

    // إضافة المستخدم الحالي إن لم يكن في القائمة
    if (user && !allUsers.find((u) => u.id === user.id)) {
      allUsers.unshift({
        id: user.id,
        email: user.email,
        full_name: user.full_name || '',
        display_name: user.display_name || user.full_name || user.email,
        role: user.role || 'admin',
        is_active: user.is_active !== false,
        admin_approved: true,
        profile_image: user.profile_image || '',
        permission_group_ids: user.permission_group_ids || [],
        company_ids: user.company_ids || [],
        phone_number: user.phone_number || '',
        job_title: user.job_title || '',
        employee_number: user.employee_number || '',
        sms_name: user.sms_name || '',
      });
    }

    const ali = allUsers.find(u => u.id === '691adeaa591778d82794ad66');
    return Response.json({ 
      users: allUsers, 
      debug: { total: allUsers.length, ali_included: !!ali, ali_name: ali?.display_name } 
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    return Response.json({ 
      users: [],
      error: error.message || 'Failed to fetch users' 
    }, { status: 200 });
  }
});