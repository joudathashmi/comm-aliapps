import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    // التحقق من المستخدم
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // حذف جميع البيانات المرتبطة بالمستخدم
    const userId = user.id;
    const userEmail = user.email;

    // حذف التعليقات
    const comments = await base44.entities.Comment.filter({ created_by: userEmail });
    for (const comment of comments) {
      await base44.asServiceRole.entities.Comment.delete(comment.id);
    }

    // حذف تعليقات المهام
    const taskComments = await base44.entities.TaskComment.filter({ created_by: userEmail });
    for (const comment of taskComments) {
      await base44.asServiceRole.entities.TaskComment.delete(comment.id);
    }

    // حذف الموافقات
    const approvals = await base44.entities.Approval.filter({ approver_email: userEmail });
    for (const approval of approvals) {
      await base44.asServiceRole.entities.Approval.delete(approval.id);
    }

    // حذف الإشعارات
    const notifications = await base44.entities.Notification.filter({ recipient_email: userEmail });
    for (const notification of notifications) {
      await base44.asServiceRole.entities.Notification.delete(notification.id);
    }

    // حذف سجل المشاهدات
    const viewHistory = await base44.entities.AttachmentViewHistory.filter({ viewer_email: userEmail });
    for (const record of viewHistory) {
      await base44.asServiceRole.entities.AttachmentViewHistory.delete(record.id);
    }

    // حذف المستخدم نفسه
    await base44.asServiceRole.entities.User.delete(userId);

    return Response.json({ 
      success: true, 
      message: 'Account deleted successfully' 
    });

  } catch (error) {
    console.error('Error deleting account:', error);
    return Response.json({ 
      error: error.message 
    }, { status: 500 });
  }
});