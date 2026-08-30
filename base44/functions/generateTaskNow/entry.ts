import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();

  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { taskId, generationDate } = await req.json();

  if (!taskId || !generationDate) {
    return Response.json({ error: 'Missing required fields' }, { status: 400 });
  }

  // جلب المهمة الأصلية
  const originalTask = await base44.entities.Task.get(taskId);
  
  if (!originalTask) {
    return Response.json({ error: 'Task not found' }, { status: 404 });
  }

  if (!originalTask.recurrence?.enabled) {
    return Response.json({ error: 'Task does not have recurrence enabled' }, { status: 400 });
  }

  // توليد رقم المهمة بنفس منطق NewTaskSlidePanel
  const settingsList = await base44.entities.TaskSettings.list();
  const settings = settingsList.length > 0 ? settingsList[0] : null;
  const isMeeting = originalTask.task_classification === 'meeting';
  const prefix = isMeeting ? (settings?.meeting_number_prefix || 'M') : (settings?.task_number_prefix || 'T');
  const digits = isMeeting ? (settings?.meeting_number_digits || 5) : (settings?.task_number_digits || 5);

  const allTasksForNumbering = await base44.entities.Task.list();
  let maxNumber = 0;
  allTasksForNumbering.forEach(t => {
    if (t.task_number && t.task_number.startsWith(prefix + '-')) {
      const match = t.task_number.match(/\d+/);
      if (match) {
        const num = parseInt(match[0]);
        if (num > maxNumber) maxNumber = num;
      }
    }
  });
  const taskNumber = `${prefix}-${String(maxNumber + 1).padStart(digits, '0')}`;

  // إنشاء المهمة الجديدة
  const newTaskData = {
    title: originalTask.title,
    description: originalTask.description,
    task_type: originalTask.task_type || 'individual',
    task_category: originalTask.task_category || 'assigned',
    task_classification: originalTask.task_classification || 'task',
    task_number: taskNumber,
    assigner_id: originalTask.assigner_id,
    assignee_ids: originalTask.assignee_ids || [],
    status_id: originalTask.status_id,
    priority_id: originalTask.priority_id,
    start_date: generationDate,
    due_date: originalTask.due_date ? (() => {
      const originalStart = new Date(originalTask.start_date);
      const originalDue = new Date(originalTask.due_date);
      const diff = originalDue - originalStart;
      return new Date(new Date(generationDate).getTime() + diff).toISOString();
    })() : null,
    estimated_hours: originalTask.estimated_hours,
    location: originalTask.location,
    link: originalTask.link,
    attachments: originalTask.attachments || [],
    tags: originalTask.tags || [],
    details: originalTask.details,
    template_task_id: taskId,
    company_ids: originalTask.company_ids || [],
  };

  const createdTask = await base44.entities.Task.create(newTaskData);

  return Response.json({ 
    success: true, 
    task: createdTask,
    message: 'تم توليد المهمة بنجاح'
  });
});