import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized - Admin only' }, { status: 401 });
    }

    // جلب جميع سجلات Approval
    const approvals = await base44.asServiceRole.entities.Approval.list();
    
    // جلب جميع التعليقات
    const comments = await base44.asServiceRole.entities.Comment.list();
    
    // جلب جميع الطلبات
    const requests = await base44.asServiceRole.entities.Request.list();
    
    // إنشاء خريطة للطلبات للوصول السريع
    const requestsMap = new Map();
    requests.forEach(req => {
      requestsMap.set(req.id, req.request_number);
    });
    
    let approvalsUpdated = 0;
    let approvalsSkipped = 0;
    let commentsUpdated = 0;
    let commentsSkipped = 0;
    const errors = [];
    
    // تحديث سجلات Approval
    for (const approval of approvals) {
      if (approval.request_number) {
        approvalsSkipped++;
        continue;
      }
      
      const requestNumber = requestsMap.get(approval.request_id);
      
      if (requestNumber) {
        try {
          await base44.asServiceRole.entities.Approval.update(approval.id, {
            request_number: requestNumber
          });
          approvalsUpdated++;
        } catch (error) {
          errors.push({
            type: 'Approval',
            id: approval.id,
            request_id: approval.request_id,
            error: error.message
          });
        }
      } else {
        errors.push({
          type: 'Approval',
          id: approval.id,
          request_id: approval.request_id,
          error: 'Request not found'
        });
      }
    }
    
    // تحديث سجلات Comment
    for (const comment of comments) {
      if (comment.request_number) {
        commentsSkipped++;
        continue;
      }
      
      const requestNumber = requestsMap.get(comment.request_id);
      
      if (requestNumber) {
        try {
          await base44.asServiceRole.entities.Comment.update(comment.id, {
            request_number: requestNumber
          });
          commentsUpdated++;
        } catch (error) {
          errors.push({
            type: 'Comment',
            id: comment.id,
            request_id: comment.request_id,
            error: error.message
          });
        }
      } else {
        errors.push({
          type: 'Comment',
          id: comment.id,
          request_id: comment.request_id,
          error: 'Request not found'
        });
      }
    }
    
    return Response.json({
      success: true,
      approvals: {
        total: approvals.length,
        updated: approvalsUpdated,
        skipped: approvalsSkipped
      },
      comments: {
        total: comments.length,
        updated: commentsUpdated,
        skipped: commentsSkipped
      },
      errors: errors.length > 0 ? errors : null
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});