import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // CSV headers
    const headers = [
      'الشركة',
      'اسم البنك (عربي)',
      'اسم البنك (إنجليزي)',
      'حالات الاستخدام',
      'رقم الحساب',
      'الآيبان',
      'نشط'
    ];

    // Sample data row
    const sampleRow = [
      'مثال: اسم الشركة',
      'البنك الأهلي السعودي',
      'Al Ahli Bank',
      'حساب الرواتب',
      '1234567890',
      'SA0380000000608010167519',
      'نعم'
    ];

    // Create CSV content with BOM for proper Arabic encoding
    const BOM = '\uFEFF';
    const csvContent = BOM + headers.join(',') + '\n' + sampleRow.join(',');

    return new Response(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename=banks_template.csv'
      }
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});