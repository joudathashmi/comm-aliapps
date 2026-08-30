import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    // التحقق من المستخدم
    const user = await base44.auth.me();
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized - Admin only' }, { status: 401 });
    }

    // جلب جميع الطلبات والموافقات
    const [requests, approvals, allUsers] = await Promise.all([
      base44.asServiceRole.entities.Request.list(),
      base44.asServiceRole.entities.Approval.list(),
      base44.asServiceRole.functions.invoke('getAllUsers')
    ]);

    const users = allUsers.data?.users || [];
    let updatedCount = 0;
    const errors = [];

    for (const request of requests) {
      try {
        // تخطي الطلبات التي لديها allowed_viewers مسبقاً
        if (request.allowed_viewers && request.allowed_viewers.length > 0) {
          continue;
        }

        // جمع المعتمدين من سجلات الموافقات الفعلية
        const requestApprovals = approvals.filter(a => a.request_id === request.id);
        const allowedViewers = [request.created_by]; // المنشئ

        requestApprovals.forEach(approval => {
          if (!allowedViewers.includes(approval.approver_email)) {
            allowedViewers.push(approval.approver_email);
          }
        });

        // تحديث الطلب
        await base44.asServiceRole.entities.Request.update(request.id, {
          allowed_viewers: allowedViewers
        });

        updatedCount++;
      } catch (error) {
        errors.push({
          request_id: request.id,
          request_number: request.request_number,
          error: error.message
        });
      }
    }

    return Response.json({
      success: true,
      updated_count: updatedCount,
      total_requests: requests.length,
      errors: errors.length > 0 ? errors : null
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});