import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import * as XLSX from 'npm:xlsx@0.18.5';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // جلب بيانات الحالات والأولويات
    const [statuses, priorities] = await Promise.all([
      base44.asServiceRole.entities.TaskStatus.filter({ is_active: true }),
      base44.asServiceRole.entities.TaskPriority.filter({ is_active: true })
    ]);

    // إنشاء البيانات التجريبية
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
    ];

    const demoRow = [
      'مهمة تجريبية - يمكنك حذف هذا الصف',
      'هذا وصف تجريبي للمهمة',
      'individual',
      statuses[0]?.name || '',
      priorities[0]?.name || '',
      '2025/01/15 - 09:00:00 ص',
      '2025/01/20 - 05:00:00 م',
      8,
      0,
      'المكتب الرئيسي',
      'https://example.com',
      'عاجل, مهم',
    ];

    // إنشاء شيت Excel
    const worksheet = XLSX.utils.aoa_to_sheet([headers, demoRow]);
    
    // تنسيق العرض
    worksheet['!cols'] = [
      { wch: 30 },
      { wch: 40 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 25 },
      { wch: 25 },
      { wch: 15 },
      { wch: 15 },
      { wch: 20 },
      { wch: 30 },
      { wch: 25 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'المهام');

    // إضافة شيت للملاحظات
    const notesData = [
      ['ملاحظات مهمة:'],
      [''],
      ['1. أنواع المهام المتاحة:'],
      ['   - individual (فردية)'],
      ['   - multi_parallel (متعددة متوازية)'],
      ['   - multi_sequential (متعددة متسلسلة)'],
      [''],
      ['2. الحالات المتاحة:'],
      ...statuses.map(s => [`   - ${s.name}`]),
      [''],
      ['3. الأولويات المتاحة:'],
      ...priorities.map(p => [`   - ${p.name}`]),
      [''],
      ['4. تنسيق التاريخ: 2025/01/15 - 09:00:00 ص'],
      [''],
      ['5. الوسوم: افصل بين الوسوم بفاصلة'],
      ['   مثال: عاجل, مهم, مشروع أ'],
      [''],
      ['6. نسبة الإنجاز: رقم من 0 إلى 100'],
    ];
    
    const notesSheet = XLSX.utils.aoa_to_sheet(notesData);
    notesSheet['!cols'] = [{ wch: 60 }];
    XLSX.utils.book_append_sheet(workbook, notesSheet, 'ملاحظات');

    // تحويل إلى buffer
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    return new Response(excelBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="قالب_استيراد_المهام.xlsx"',
      },
    });
  } catch (error) {
    console.error('Error generating template:', error);
    return Response.json({ error: error.message, stack: error.stack }, { status: 500 });
  }
});