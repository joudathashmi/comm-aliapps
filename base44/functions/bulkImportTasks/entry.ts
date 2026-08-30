import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    // التحقق من المستخدم
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { tasks } = await req.json();
    
    if (!tasks || !Array.isArray(tasks) || tasks.length === 0) {
      return Response.json({ error: 'No tasks provided' }, { status: 400 });
    }

    // جلب إعدادات ترقيم المهام
    const settings = await base44.asServiceRole.entities.TaskSettings.list();
    const taskSettings = settings?.[0] || { task_number_prefix: 'T', task_number_digits: 5 };
    const prefix = taskSettings.task_number_prefix;
    const digits = taskSettings.task_number_digits;

    // جلب جميع المهام لإيجاد آخر رقم
    const allTasks = await base44.asServiceRole.entities.Task.list();
    
    // إيجاد أكبر رقم موجود
    let maxNumber = 0;
    for (const task of allTasks) {
      if (task.task_number) {
        const match = task.task_number.match(/\d+/);
        if (match) {
          const num = parseInt(match[0]);
          if (!isNaN(num) && num > maxNumber) {
            maxNumber = num;
          }
        }
      }
    }

    // إنشاء المهام مع أرقام متسلسلة
    const createdTasks = [];
    
    for (let i = 0; i < tasks.length; i++) {
      const taskData = tasks[i];
      const taskNumber = prefix + (maxNumber + i + 1).toString().padStart(digits, '0');
      
      // إنشاء المهمة
      const newTask = await base44.asServiceRole.entities.Task.create({
        ...taskData,
        task_number: taskNumber,
      });
      
      // إنشاء سجل التاريخ
      await base44.asServiceRole.entities.TaskHistory.create({
        task_id: newTask.id,
        action_type: 'created',
        details: {
          created_via: 'bulk_import',
          created_by: user.email,
        }
      });
      
      createdTasks.push(newTask);
    }

    return Response.json({ 
      success: true, 
      count: createdTasks.length,
      tasks: createdTasks
    });

  } catch (error) {
    console.error('Error importing tasks:', error);
    return Response.json({ 
      error: error.message || 'Internal server error' 
    }, { status: 500 });
  }
});