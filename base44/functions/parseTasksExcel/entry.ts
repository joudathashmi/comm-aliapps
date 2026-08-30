import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import * as XLSX from 'npm:xlsx@0.18.5';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file');

    if (!file) {
      return Response.json({ error: 'No file uploaded' }, { status: 400 });
    }

    // قراءة الملف
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    
    // قراءة الشيت الأول
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // تحويل إلى JSON
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    
    if (data.length === 0) {
      return Response.json({ error: 'Empty file' }, { status: 400 });
    }

    // جلب بيانات الحالات والأولويات
    const [statuses, priorities] = await Promise.all([
      base44.asServiceRole.entities.TaskStatus.filter({ is_active: true }),
      base44.asServiceRole.entities.TaskPriority.filter({ is_active: true })
    ]);

    // إرجاع البيانات الخام مع المعلومات المساعدة
    return Response.json({
      headers: data[0] || [],
      rows: data.slice(1).filter(row => row.some(cell => cell !== '')),
      statuses: statuses.map(s => ({ id: s.id, name: s.name, color: s.color })),
      priorities: priorities.map(p => ({ id: p.id, name: p.name, color: p.color })),
    });
  } catch (error) {
    console.error('Error parsing Excel:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});