import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (user?.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    // جلب جميع الحالات
    const statuses = await base44.asServiceRole.entities.TaskStatus.list();
    const finalStatus = statuses.find(s => s.is_final === true);
    const reviewStatus = statuses.find(s => s.requires_assigner_review === true);

    if (!finalStatus) {
      return Response.json({ error: 'لم يتم العثور على حالة نهائية' }, { status: 400 });
    }

    // جلب جميع المهام المكتملة
    const allTasks = await base44.asServiceRole.entities.Task.list();
    const completedTasks = allTasks.filter(t => t.status_id === finalStatus.id);

    let fixed = 0;
    let skipped = 0;
    const errors = [];

    for (const task of completedTasks) {
      // المهام التي تفتقر إلى executor_completed_date (وضعت مكتملة مباشرة)
      const missingExecutorDate = !task.executor_completed_date;
      const missingActualHours = task.actual_hours === null || task.actual_hours === undefined;

      if (!missingExecutorDate && !missingActualHours) {
        skipped++;
        continue;
      }

      try {
        const updateData = {};

        // تعيين completed_date إذا كان فارغاً
        const completedDate = task.completed_date || task.updated_date || new Date().toISOString();

        // تعيين executor_completed_date إن كان فارغاً
        if (missingExecutorDate) {
          updateData.executor_completed_date = completedDate;
        }

        // احتساب actual_hours من start_date إلى completed_date
        if (missingActualHours) {
          const startDate = task.start_date;
          const endDate = task.executor_completed_date || completedDate;
          if (startDate) {
            const diffMs = new Date(endDate) - new Date(startDate);
            updateData.actual_hours = diffMs > 0 ? parseFloat((diffMs / 3600000).toFixed(2)) : 0;
          } else {
            updateData.actual_hours = 0;
          }
        }

        if (Object.keys(updateData).length > 0) {
          await base44.asServiceRole.entities.Task.update(task.id, updateData);
          fixed++;
        }
      } catch (err) {
        errors.push({ taskId: task.id, title: task.title, error: err.message });
      }
    }

    return Response.json({
      success: true,
      message: `تم الإصلاح بنجاح`,
      total_completed: completedTasks.length,
      fixed,
      skipped,
      errors_count: errors.length,
      errors: errors.slice(0, 10), // أول 10 أخطاء فقط
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});