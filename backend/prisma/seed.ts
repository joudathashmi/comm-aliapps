import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = 'admin@local.dev';
  let admin = await prisma.user.findUnique({ where: { email } });
  if (!admin) {
    const passwordHash = await bcrypt.hash('admin123', 10);
    admin = await prisma.user.create({
      data: {
        email,
        passwordHash,
        full_name: 'System Admin',
        display_name: 'مدير النظام',
        phone_number: '966500000000',
        employee_number: '10001',
        job_title: 'Administrator',
        role: 'admin',
        admin_approved: true,
        is_active: true,
        company_ids: '[]',
        permission_group_ids: '[]',
      },
    });
    console.log('Seeded admin user: admin@local.dev / admin123');
  } else {
    console.log('Admin user already exists');
  }

  let company = await prisma.entityRecord.findFirst({ where: { entity: 'Company' } });
  if (!company) {
    company = await prisma.entityRecord.create({
      data: {
        entity: 'Company',
        data: JSON.stringify({
          company_name: 'الشركة الرئيسية',
          company_name_en: 'Main Company',
          company_code: 'MAIN',
          is_active: true,
          is_sms_enabled: true,
        }),
        created_by: email,
      },
    });
    console.log('Seeded default company');
  }

  const companyData = JSON.parse(company.data);

  let perm = await prisma.entityRecord.findFirst({ where: { entity: 'PermissionGroup' } });
  if (!perm) {
    perm = await prisma.entityRecord.create({
      data: {
        entity: 'PermissionGroup',
        data: JSON.stringify({
          group_name: 'مدير النظام',
          description: 'صلاحيات كاملة للتطوير المحلي',
          is_active: true,
          allow_all_companies: true,
          allowed_company_ids: [],
          allow_all_request_types: true,
          allowed_request_type_ids: [],
          allow_all_accounting_docs: true,
          allowed_accounting_document_type_ids: [],
          allowed_systems: ['dashboard', 'approvals', 'tasks', 'card_wallet', 'templates'],
          allowed_screens: [
            'requests',
            'recurring_requests',
            'performance_reports',
            'approvals_settings',
            'tasks',
            'recurring_tasks',
            'tasks_report',
            'tasks_settings',
            'templates_list',
            'templates_categories',
            'cw_overview',
            'cw_cards',
            'cw_types',
            'cw_categories',
            'cw_usages',
            'cw_issuers',
            'general_settings',
            'email_settings',
            'sms_settings',
            'users_permissions',
          ],
          allowed_tabs: [],
          cw_cards_permissions: { allow_all: true, allowed_ids: [] },
          cw_types_permissions: { allow_all: true, allowed_ids: [] },
          cw_categories_permissions: { allow_all: true, allowed_ids: [] },
          cw_usages_permissions: { allow_all: true, allowed_ids: [] },
          cw_issuers_permissions: { allow_all: true, allowed_ids: [] },
          permissions: {
            access_settings: true,
            manage_settings: true,
            manage_users: true,
            view_all_requests: true,
            create_request: true,
            approve_requests: true,
            view_reports: true,
            view_performance_report: true,
            templates_view: true,
            templates_categories_view: true,
            templates_approve: true,
            can_access_notes: true,
            view_all_tasks: true,
            create_tasks: true,
            edit_others_tasks: true,
            delete_others_tasks: true,
          },
        }),
        created_by: email,
      },
    });
    console.log('Seeded full-access permission group');
  }

  await prisma.user.update({
    where: { id: admin.id },
    data: {
      company_ids: JSON.stringify([company.id]),
      permission_group_ids: JSON.stringify([perm.id]),
      admin_approved: true,
      role: 'admin',
    },
  });
  console.log('Linked admin to company + permission group');

  const statuses = await prisma.entityRecord.count({ where: { entity: 'TaskStatus' } });
  if (statuses === 0) {
    const defaults = [
      { name_ar: 'جديدة', name_en: 'New', color: '#3B82F6', is_active: true, order: 1 },
      { name_ar: 'قيد التنفيذ', name_en: 'In Progress', color: '#F59E0B', is_active: true, order: 2 },
      { name_ar: 'مكتملة', name_en: 'Completed', color: '#10B981', is_active: true, order: 3 },
    ];
    for (const s of defaults) {
      await prisma.entityRecord.create({
        data: { entity: 'TaskStatus', data: JSON.stringify(s), created_by: email },
      });
    }
    console.log('Seeded task statuses');
  }

  const priorities = await prisma.entityRecord.count({ where: { entity: 'TaskPriority' } });
  if (priorities === 0) {
    const defaults = [
      { name_ar: 'منخفضة', name_en: 'Low', color: '#94A3B8', is_active: true, order: 1 },
      { name_ar: 'متوسطة', name_en: 'Medium', color: '#F59E0B', is_active: true, order: 2 },
      { name_ar: 'عالية', name_en: 'High', color: '#EF4444', is_active: true, order: 3 },
    ];
    for (const p of defaults) {
      await prisma.entityRecord.create({
        data: { entity: 'TaskPriority', data: JSON.stringify(p), created_by: email },
      });
    }
    console.log('Seeded task priorities');
  }

  const deptCount = await prisma.entityRecord.count({ where: { entity: 'Department' } });
  if (deptCount === 0) {
    await prisma.entityRecord.create({
      data: {
        entity: 'Department',
        data: JSON.stringify({
          company_id: company.id,
          department_name_ar: 'الإدارة العامة',
          department_name_en: 'General Management',
          department_code: 'GM',
          is_active: true,
        }),
        created_by: email,
      },
    });
    console.log('Seeded default department');
  }

  console.log('Seed complete. Company:', companyData.company_name);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
