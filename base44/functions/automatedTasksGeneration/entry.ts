import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

function calculateNextDate(pattern, interval, currentDate, dayOfMonth) {
  const date = new Date(currentDate);

  switch (pattern) {
    case 'minutely':
      date.setMinutes(date.getMinutes() + (interval || 1));
      return date.toISOString();
    case 'hourly':
      date.setHours(date.getHours() + (interval || 1));
      return date.toISOString();
    case 'daily':
      date.setDate(date.getDate() + (interval || 1));
      break;
    case 'weekly':
      date.setDate(date.getDate() + (7 * (interval || 1)));
      break;
    case 'monthly':
      date.setMonth(date.getMonth() + (interval || 1));
      if (dayOfMonth === 0) {
        date.setMonth(date.getMonth() + 1);
        date.setDate(0);
      } else if (dayOfMonth) {
        const maxDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
        date.setDate(Math.min(dayOfMonth, maxDay));
      }
      break;
    case 'yearly':
      date.setFullYear(date.getFullYear() + (interval || 1));
      break;
    default:
      date.setDate(date.getDate() + 1);
  }

  return date.toISOString();
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const now = new Date();

    console.log('🔄 Starting automated tasks generation tick at:', now.toISOString());

    // جلب جميع المهام التي لديها تكرار مفعّل
    const allTasks = await base44.asServiceRole.entities.Task.list();
    const recurringTasks = allTasks.filter(t =>
      t.recurrence?.enabled === true &&
      (t.recurrence?.start_date || t.start_date) && // يقبل start_date من recurrence أو من المهمة مباشرة
      !t.parent_task_id && // المهام الأصلية فقط (ليست مولودة من قالب)
      !t.template_task_id   // ليست مهمة مولودة
    );

    console.log(`📋 Found ${recurringTasks.length} recurring task templates`);

    // جلب إعدادات الترقيم مرة واحدة
    const settingsList = await base44.asServiceRole.entities.TaskSettings.list();
    const settings = settingsList.length > 0 ? settingsList[0] : null;

    // دالة مساعدة لتوليد رقم المهمة التالي
    async function generateTaskNumber(taskClassification) {
    const isMeeting = taskClassification === 'meeting';
    const prefix = isMeeting ? (settings?.meeting_number_prefix || 'M') : (settings?.task_number_prefix || 'T');
    const digits = isMeeting ? (settings?.meeting_number_digits || 5) : (settings?.task_number_digits || 5);
    const allTasksNow = await base44.asServiceRole.entities.Task.list();
    let maxNumber = 0;
    allTasksNow.forEach(t => {
      if (t.task_number && t.task_number.startsWith(prefix + '-')) {
        const match = t.task_number.match(/\d+/);
        if (match) {
          const num = parseInt(match[0]);
          if (num > maxNumber) maxNumber = num;
        }
      }
    });
    return `${prefix}-${String(maxNumber + 1).padStart(digits, '0')}`;
    }

    const results = [];

    for (const task of recurringTasks) {
      try {
        const rec = task.recurrence;
        // استخدم start_date من recurrence أو من المهمة نفسها
        const recStartDate = rec.start_date || task.start_date;
        if (!recStartDate) {
          console.log(`⏭️ Task "${task.title}" - no start date found, skipping`);
          results.push({ task: task.title, status: 'no_start_date' });
          continue;
        }
        const startDate = new Date(recStartDate);

        // إذا لم يحن وقت البدء بعد، تخطّ
        if (startDate > now) {
          console.log(`⏳ Task "${task.title}" - start date in future, skipping`);
          continue;
        }

        // إذا انتهت مدة التكرار، تخطّ
        const recEndDate = rec.end_date || task.due_date;
        if (recEndDate && new Date(recEndDate) < now) {
          console.log(`🏁 Task "${task.title}" - end date passed, skipping`);
          continue;
        }

        // جلب آخر مهمة مولودة من هذا القالب
        const generatedTasks = allTasks.filter(t => t.template_task_id === task.id)
          .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

        const lastGenerated = generatedTasks[0];

        // تحديد آخر تاريخ توليد
        let lastGenerationDate;
        if (lastGenerated) {
          lastGenerationDate = new Date(lastGenerated.start_date || lastGenerated.created_date);
        } else {
          // لم يتم التوليد بعد - استخدم تاريخ البدء من recurrence أو task.start_date
          lastGenerationDate = new Date(recStartDate);
          // هل حان وقت أول توليد؟
          if (lastGenerationDate <= now) {
            // توليد المهمة الأولى
            const skipped = (rec.skipped_dates || []).map(s => typeof s === 'string' ? s : s.date);
            const startISO = recStartDate;
            const isSkipped = skipped.some(sd => new Date(sd).toISOString().substring(0, 19) === new Date(startISO).toISOString().substring(0, 19));

            if (isSkipped) {
              console.log(`⏭️ Task "${task.title}" - first date is skipped`);
            } else {
              // تحقق من override
              const overridden = (rec.overridden_dates || []);
              const override = overridden.find(o =>
                new Date(o.original_date).toISOString().substring(0, 19) === new Date(startISO).toISOString().substring(0, 19)
              );
              const generationDate = override ? override.new_date : startISO;

              // إذا حان وقت التوليد
              if (new Date(generationDate) <= now) {
                const initialStatus = (await base44.asServiceRole.entities.TaskStatus.list('order')).find(s => s.is_initial) ||
                  (await base44.asServiceRole.entities.TaskStatus.list('order'))[0];

                const firstTaskNumber = await generateTaskNumber(task.task_classification);
                const newTask = await base44.asServiceRole.entities.Task.create({
                  title: task.title,
                  description: task.description,
                  task_type: task.task_type || 'individual',
                  task_category: task.task_category || 'assigned',
                  task_classification: task.task_classification || 'task',
                  task_number: firstTaskNumber,
                  assigner_id: task.assigner_id,
                  assignee_ids: task.assignee_ids || [],
                  status_id: initialStatus?.id || task.status_id,
                  priority_id: task.priority_id,
                  company_ids: task.company_ids || [],
                  start_date: task.start_date,
                  due_date: task.due_date,
                  estimated_hours: task.estimated_hours,
                  daily_hours: task.daily_hours,
                  location: task.location,
                  link: task.link,
                  attachments: task.attachments || [],
                  tags: task.tags || [],
                  template_task_id: task.id,
                });

                console.log(`✅ Generated first task for "${task.title}" → ${newTask.id}`);
                results.push({ task: task.title, status: 'generated_first', taskId: newTask.id });
              }
            }
          }
          continue;
        }

        // حساب التاريخ التالي للتوليد بناءً على recurrence.start_date
        const nextGenerationDate = calculateNextDate(
          rec.pattern,
          rec.interval || 1,
          lastGenerationDate.toISOString(),
          rec.day_of_month
        );

        const nextDate = new Date(nextGenerationDate);

        console.log(`📅 Task "${task.title}" - next generation: ${nextDate.toISOString()}, now: ${now.toISOString()}`);

        // إذا لم يحن الوقت بعد، تخطّ
        if (nextDate > now) {
          console.log(`⏳ Task "${task.title}" - not yet time`);
          results.push({ task: task.title, status: 'not_yet' });
          continue;
        }

        // التحقق من التواريخ المتخطاة
        const skippedDates = (rec.skipped_dates || []).map(s => typeof s === 'string' ? s : s.date);
        const isSkipped = skippedDates.some(sd =>
          new Date(sd).toISOString().substring(0, 19) === nextDate.toISOString().substring(0, 19)
        );

        if (isSkipped) {
          console.log(`⏭️ Task "${task.title}" - date is skipped`);
          results.push({ task: task.title, status: 'skipped' });
          continue;
        }

        // التحقق من التواريخ المعدّلة
        const overriddenDates = rec.overridden_dates || [];
        const override = overriddenDates.find(o =>
          new Date(o.original_date).toISOString().substring(0, 19) === nextDate.toISOString().substring(0, 19)
        );
        const effectiveDate = override ? override.new_date : nextGenerationDate;

        // إذا كان التاريخ المعدّل في المستقبل، تخطّ
        if (new Date(effectiveDate) > now) {
          console.log(`⏳ Task "${task.title}" - overridden date in future`);
          results.push({ task: task.title, status: 'not_yet_overridden' });
          continue;
        }

        // جلب الحالة الأولية
        const statuses = await base44.asServiceRole.entities.TaskStatus.list('order');
        const initialStatus = statuses.find(s => s.is_initial) || statuses[0];

        // توليد المهمة الجديدة
        const nextTaskNumber = await generateTaskNumber(task.task_classification);
        const newTask = await base44.asServiceRole.entities.Task.create({
          title: task.title,
          description: task.description,
          task_type: task.task_type || 'individual',
          task_category: task.task_category || 'assigned',
          task_classification: task.task_classification || 'task',
          task_number: nextTaskNumber,
          assigner_id: task.assigner_id,
          assignee_ids: task.assignee_ids || [],
          status_id: initialStatus?.id || task.status_id,
          priority_id: task.priority_id,
          company_ids: task.company_ids || [],
          start_date: effectiveDate,
          due_date: task.due_date ? (() => {
            if (!task.start_date) return null;
            const diff = new Date(task.due_date) - new Date(task.start_date);
            return new Date(new Date(effectiveDate).getTime() + diff).toISOString();
          })() : null,
          estimated_hours: task.estimated_hours,
          daily_hours: task.daily_hours,
          location: task.location,
          link: task.link,
          attachments: task.attachments || [],
          tags: task.tags || [],
          template_task_id: task.id,
        });

        console.log(`✅ Generated task for "${task.title}" → ${newTask.id}`);
        results.push({ task: task.title, status: 'generated', taskId: newTask.id });

      } catch (taskError) {
        console.error(`❌ Error processing task "${task.title}":`, taskError.message);
        results.push({ task: task.title, status: 'error', error: taskError.message });
      }
    }

    return Response.json({
      success: true,
      timestamp: now.toISOString(),
      processed: recurringTasks.length,
      results,
    });

  } catch (error) {
    console.error('❌ Fatal error in automatedTasksGeneration:', error.message);
    return Response.json({ success: false, error: error.message }, { status: 500 });
  }
});