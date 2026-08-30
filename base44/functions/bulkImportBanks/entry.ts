import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { file_url, preview_data } = body;

    if (!file_url && !preview_data) {
      return Response.json({ error: 'file_url or preview_data is required' }, { status: 400 });
    }

    const companies = await base44.entities.Company.list();
    let banksData = [];

    if (preview_data && preview_data.length > 0) {
      // Use preview data directly
      banksData = preview_data.map(row => ({
        company_name: row['الشركة'] || '',
        bank_name_ar: row['اسم البنك (عربي)'] || '',
        bank_name_en: row['اسم البنك (إنجليزي)'] || '',
        usage_cases: row['حالات الاستخدام'] || '',
        account_number: row['رقم الحساب'] || '',
        iban: row['الآيبان'] || '',
        is_active: row['نشط'] || 'نعم'
      }));
    } else if (file_url) {
      // Extract from file
      const extractedData = await base44.integrations.Core.ExtractDataFromUploadedFile({
        file_url: file_url,
        json_schema: {
          type: "object",
          properties: {
            banks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  company_name: { type: "string" },
                  bank_name_ar: { type: "string" },
                  bank_name_en: { type: "string" },
                  usage_cases: { type: "string" },
                  account_number: { type: "string" },
                  iban: { type: "string" },
                  is_active: { type: "string" }
                }
              }
            }
          }
        }
      });

      if (extractedData.status !== 'success') {
        return Response.json({ 
          error: 'فشل استخراج البيانات', 
          details: extractedData.details 
        }, { status: 400 });
      }

      banksData = extractedData.output?.banks || [];
    }
    
    let successCount = 0;
    let errorCount = 0;
    const errors = [];

    // Add small delay between each bank creation to ensure correct order
    for (let i = 0; i < banksData.length; i++) {
      const bankRow = banksData[i];
      try {
        const company = companies.find(c => 
          c.company_name === bankRow.company_name
        );

        if (!company) {
          errors.push(`الشركة "${bankRow.company_name}" غير موجودة`);
          errorCount++;
          continue;
        }

        if (!bankRow.bank_name_ar || !bankRow.account_number) {
          errors.push(`بيانات ناقصة للبنك: ${bankRow.bank_name_ar || 'غير محدد'}`);
          errorCount++;
          continue;
        }

        await base44.entities.Bank.create({
          company_id: company.id,
          bank_name_ar: bankRow.bank_name_ar,
          bank_name_en: bankRow.bank_name_en || '',
          usage_cases: bankRow.usage_cases || '',
          account_number: bankRow.account_number,
          iban: bankRow.iban || '',
          is_active: bankRow.is_active === 'نعم' || bankRow.is_active === 'yes'
        });

        // Small delay to ensure created_date is sequential
        if (i < banksData.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }

        successCount++;
      } catch (error) {
        errors.push(`خطأ في البنك "${bankRow.bank_name_ar}": ${error.message}`);
        errorCount++;
      }
    }

    return Response.json({
      success: true,
      success_count: successCount,
      error_count: errorCount,
      errors: errors
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});