import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized - Admin only' }, { status: 401 });
    }

    // جلب جميع الشركات وأنواع الموافقات
    const companies = await base44.asServiceRole.entities.Company.list();
    const requestTypes = await base44.asServiceRole.entities.RequestType.list();

    let updated = 0;
    let skipped = 0;
    const errors = [];

    // تحديث كل نوع موافقة
    for (const requestType of requestTypes) {
      const company = companies.find(c => c.id === requestType.company_id);
      
      if (!company) {
        errors.push({
          requestTypeId: requestType.id,
          typeNameAr: requestType.type_name_ar,
          error: 'Company not found'
        });
        skipped++;
        continue;
      }

      const companyCode = company.company_code;
      const currentPrefix = requestType.request_number_prefix || 'REQ';

      // تحقق من أن البادئة لا تحتوي على رمز الشركة بالفعل
      if (currentPrefix.startsWith(companyCode + '-')) {
        skipped++;
        continue;
      }

      const newPrefix = `${companyCode}-${currentPrefix}`;

      try {
        await base44.asServiceRole.entities.RequestType.update(requestType.id, {
          request_number_prefix: newPrefix
        });
        updated++;
        console.log(`✅ Updated: ${requestType.type_name_ar} - New prefix: ${newPrefix}`);
      } catch (error) {
        errors.push({
          requestTypeId: requestType.id,
          typeNameAr: requestType.type_name_ar,
          error: error.message
        });
      }
    }

    return Response.json({
      success: true,
      summary: {
        total: requestTypes.length,
        updated,
        skipped
      },
      errors: errors.length > 0 ? errors : null
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});