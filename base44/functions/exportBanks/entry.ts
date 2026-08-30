import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [banks, companies] = await Promise.all([
      base44.entities.Bank.list(),
      base44.entities.Company.list()
    ]);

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

    // Build CSV rows
    const rows = banks.map(bank => {
      const company = companies.find(c => c.id === bank.company_id);
      
      return [
        company?.company_name || '',
        bank.bank_name_ar || '',
        bank.bank_name_en || '',
        bank.usage_cases || '',
        bank.account_number || '',
        bank.iban || '',
        bank.is_active ? 'نعم' : 'لا'
      ].map(field => `"${field}"`).join(',');
    });

    // Create CSV content with BOM for proper Arabic encoding
    const BOM = '\uFEFF';
    const csvContent = BOM + headers.join(',') + '\n' + rows.join('\n');

    return new Response(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename=banks.csv'
      }
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});