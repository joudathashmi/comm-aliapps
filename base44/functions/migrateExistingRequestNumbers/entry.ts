import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized - Admin only' }, { status: 401 });
    }

    // جلب جميع الطلبات وأنواعها والشركات
    const requests = await base44.asServiceRole.entities.Request.list();
    const requestTypes = await base44.asServiceRole.entities.RequestType.list();
    const companies = await base44.asServiceRole.entities.Company.list();

    let updated = 0;
    let skipped = 0;
    const errors = [];

    // تحديث كل طلب
    for (const request of requests) {
      // تخطي الطلبات التي لا تملك رقم
      if (!request.request_number) {
        skipped++;
        continue;
      }

      const requestType = requestTypes.find(t => t.id === request.request_type_id);
      if (!requestType) {
        errors.push({
          requestId: request.id,
          requestNumber: request.request_number,
          error: 'RequestType not found'
        });
        skipped++;
        continue;
      }

      const company = companies.find(c => c.id === requestType.company_id);
      if (!company) {
        errors.push({
          requestId: request.id,
          requestNumber: request.request_number,
          error: 'Company not found'
        });
        skipped++;
        continue;
      }

      const companyCode = company.company_code;
      const currentNumber = request.request_number;

      // تحقق من أن الرقم لا يحتوي على رمز الشركة بالفعل
      if (currentNumber.startsWith(companyCode + '-')) {
        skipped++;
        continue;
      }

      // استخراج البادئة والرقم من الصيغة القديمة (PREFIX-NUMBER)
      const parts = currentNumber.split('-');
      let newNumber;

      if (parts.length === 2) {
        // صيغة قديمة: PREFIX-NUMBER
        newNumber = `${companyCode}-${parts[0]}-${parts[1]}`;
      } else {
        // صيغة غير معروفة، نضيف رمز الشركة في البداية
        newNumber = `${companyCode}-${currentNumber}`;
      }

      try {
        // إصلاح حقل financial_execution_receipt إذا كان غير صحيح
        const updateData = { request_number: newNumber };
        
        if (request.financial_execution_receipt && !Array.isArray(request.financial_execution_receipt)) {
          updateData.financial_execution_receipt = [];
        }
        
        await base44.asServiceRole.entities.Request.update(request.id, updateData);
        updated++;
        console.log(`✅ Updated: ${currentNumber} -> ${newNumber}`);
      } catch (error) {
        errors.push({
          requestId: request.id,
          requestNumber: currentNumber,
          error: error.message
        });
      }
    }

    // تحديث أرقام الموافقات والتعليقات المرتبطة
    if (updated > 0) {
      try {
        const approvals = await base44.asServiceRole.entities.Approval.list();
        const comments = await base44.asServiceRole.entities.Comment.list();

        let approvalsUpdated = 0;
        let commentsUpdated = 0;

        // تحديث الموافقات
        for (const approval of approvals) {
          const linkedRequest = requests.find(r => r.id === approval.request_id);
          if (linkedRequest && linkedRequest.request_number) {
            const newRequestNumber = linkedRequest.request_number.startsWith(companies.find(c => c.id === requestTypes.find(t => t.id === linkedRequest.request_type_id)?.company_id)?.company_code) 
              ? linkedRequest.request_number
              : null;

            if (newRequestNumber && approval.request_number !== newRequestNumber) {
              await base44.asServiceRole.entities.Approval.update(approval.id, {
                request_number: newRequestNumber
              });
              approvalsUpdated++;
            }
          }
        }

        // تحديث التعليقات
        for (const comment of comments) {
          const linkedRequest = requests.find(r => r.id === comment.request_id);
          if (linkedRequest && linkedRequest.request_number) {
            const newRequestNumber = linkedRequest.request_number.startsWith(companies.find(c => c.id === requestTypes.find(t => t.id === linkedRequest.request_type_id)?.company_id)?.company_code) 
              ? linkedRequest.request_number
              : null;

            if (newRequestNumber && comment.request_number !== newRequestNumber) {
              await base44.asServiceRole.entities.Comment.update(comment.id, {
                request_number: newRequestNumber
              });
              commentsUpdated++;
            }
          }
        }

        return Response.json({
          success: true,
          summary: {
            totalRequests: requests.length,
            requestsUpdated: updated,
            requestsSkipped: skipped,
            approvalsUpdated,
            commentsUpdated
          },
          errors: errors.length > 0 ? errors : null
        });
      } catch (error) {
        return Response.json({
          success: true,
          summary: {
            totalRequests: requests.length,
            requestsUpdated: updated,
            requestsSkipped: skipped
          },
          warning: 'Requests updated but failed to update linked records: ' + error.message,
          errors: errors.length > 0 ? errors : null
        });
      }
    }

    return Response.json({
      success: true,
      summary: {
        totalRequests: requests.length,
        requestsUpdated: updated,
        requestsSkipped: skipped
      },
      errors: errors.length > 0 ? errors : null
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});