import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // جلب المهام والبيانات المساعدة
    const [tasks, statuses, priorities, usersResponse] = await Promise.all([
      base44.asServiceRole.entities.Task.list('-created_date'),
      base44.asServiceRole.entities.TaskStatus.list(),
      base44.asServiceRole.entities.TaskPriority.list(),
      base44.asServiceRole.functions.invoke('getAllUsers')
    ]);

    const users = usersResponse.data?.users || [];

    const taskTypeLabels = {
      individual: 'فردية',
      multi_parallel: 'متعددة متوازية',
      multi_sequential: 'متعددة متسلسلة',
    };

    const formatDate = (dateStr) => {
      if (!dateStr) return '';
      const date = new Date(dateStr);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      let hours = date.getHours();
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');
      const ampm = hours >= 12 ? 'م' : 'ص';
      hours = hours % 12 || 12;
      return `${year}/${month}/${day} - ${String(hours).padStart(2, '0')}:${minutes}:${seconds} ${ampm}`;
    };

    const escapeCSV = (value) => {
      if (value === null || value === undefined) return '';
      const str = String(value);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    // الأعمدة بنفس ترتيب قالب الاستيراد
    const headers = [
      'العنوان',
      'الوصف',
      'نوع المهمة',
      'الحالة',
      'الأولوية',
      'تاريخ البداية',
      'تاريخ الاستحقاق',
      'الساعات المقدرة',
      'نسبة الإنجاز',
      'الموقع',
      'الرابط',
      'الوسوم (افصل بفاصلة)',
      'رقم المهمة',
      'المسند إليهم',
      'تاريخ الإنشاء',
      'المنشئ',
    ];

    const rows = tasks.map(task => {
      const status = statuses.find(s => s.id === task.status_id);
      const priority = priorities.find(p => p.id === task.priority_id);
      const assignees = (task.assignee_ids || [])
        .map(id => users.find(u => u.id === id)?.display_name || users.find(u => u.id === id)?.email || '')
        .filter(name => name)
        .join(' | ');
      const creator = users.find(u => u.id === task.assigner_id);

      return [
        task.title || '',
        task.description || '',
        taskTypeLabels[task.task_type] || task.task_type || '',
        status?.name || '',
        priority?.name || '',
        formatDate(task.start_date),
        formatDate(task.due_date),
        task.estimated_hours || 0,
        task.progress_percentage || 0,
        task.location || '',
        task.link || '',
        (task.tags || []).join(' | '),
        task.task_number || '',
        assignees,
        formatDate(task.created_date),
        creator?.display_name || creator?.email || '',
      ].map(escapeCSV).join(',');
    });

    // BOM لدعم العربية في Excel
    const BOM = '\uFEFF';
    const csvContent = BOM + headers.map(escapeCSV).join(',') + '\n' + rows.join('\n');

    const filename = `tasks_${new Date().toISOString().split('T')[0]}.csv`;

    return new Response(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error('Error exporting tasks:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});