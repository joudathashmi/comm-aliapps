import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user) {
            return Response.json({ error: 'غير مصرح' }, { status: 401 });
        }

        const body = await req.json();
        const { 
            file_uri, 
            attachment_name,
            parent_entity_type, 
            parent_entity_id, 
            action_type = 'viewed',
            // للتوافق مع الاستدعاءات القديمة من التعليقات
            comment_id
        } = body;

        if (!file_uri) {
            return Response.json({ error: 'معرف الملف مطلوب' }, { status: 400 });
        }

        // الأدمن دائماً له صلاحية كاملة
        if (user.role !== 'admin') {
            let attachmentFound = null;

            // تخطّي البحث في DB إذا لم يكن المعرف صالحاً (مهمة جديدة غير محفوظة بعد)
            // في هذه الحالة المرفق رفعه المستخدم الحالي ولديه حق الوصول إليه
            const isValidEntityId = parent_entity_id && parent_entity_id !== 'temp' && parent_entity_id.length >= 10;

            // البحث عن المرفق في الكيان الأب مباشرة من قاعدة البيانات
            if (isValidEntityId && parent_entity_type) {
                if (parent_entity_type === 'request') {
                    const records = await base44.asServiceRole.entities.Request.filter({ id: parent_entity_id });
                    const attachments = records?.[0]?.attachments || [];
                    attachmentFound = attachments.find(a => a.file_uri === file_uri || a.url === file_uri) || null;

                    // إذا لم نجده في الطلب، ابحث في تعليقاته
                    if (!attachmentFound) {
                        const comments = await base44.asServiceRole.entities.Comment.filter({ request_id: parent_entity_id });
                        for (const c of comments) {
                            const found = (c.attachments || []).find(a => a.file_uri === file_uri || a.url === file_uri);
                            if (found) { attachmentFound = found; break; }
                        }
                    }
                } else if (parent_entity_type === 'task') {
                    const records = await base44.asServiceRole.entities.Task.filter({ id: parent_entity_id });
                    const attachments = records?.[0]?.attachments || [];
                    attachmentFound = attachments.find(a => a.file_uri === file_uri || a.url === file_uri) || null;

                    // إذا لم نجده في المهمة، ابحث في تعليقاتها
                    if (!attachmentFound) {
                        const taskComments = await base44.asServiceRole.entities.TaskComment.filter({ task_id: parent_entity_id });
                        for (const c of taskComments) {
                            const found = (c.attachments || []).find(a => a.file_uri === file_uri || a.url === file_uri);
                            if (found) { attachmentFound = found; break; }
                        }
                    }
                } else if (parent_entity_type === 'task_comment') {
                    // البحث مباشرة في تعليق المهمة المحدد
                    const records = await base44.asServiceRole.entities.TaskComment.filter({ id: parent_entity_id });
                    const attachments = records?.[0]?.attachments || [];
                    attachmentFound = attachments.find(a => a.file_uri === file_uri || a.url === file_uri) || null;
                }
            }

            // إذا وجدنا المرفق وكان مقيداً، تحقق من الصلاحية
            if (attachmentFound && attachmentFound.is_restricted) {
                // رافع الملف يمكنه دائماً الوصول
                if (attachmentFound.uploaded_by === user.email) {
                    // مسموح
                } else {
                    const allowedEmails = attachmentFound.allowed_viewer_emails || [];
                    const allowedGroupIds = attachmentFound.allowed_permission_group_ids || [];

                    if (allowedEmails.length > 0) {
                        if (!allowedEmails.includes(user.email)) {
                            return Response.json({ error: 'ليس لديك صلاحية للوصول إلى هذا المرفق' }, { status: 403 });
                        }
                    } else if (allowedGroupIds.length > 0) {
                        const usersResponse = await base44.asServiceRole.functions.invoke('getAllUsers');
                        const allUsers = usersResponse.data?.users || [];
                        const currentUserData = allUsers.find(u => u.id === user.id);
                        const userGroupIds = currentUserData?.permission_group_ids || [];
                        const hasAccess = userGroupIds.some(gid => allowedGroupIds.includes(gid));
                        if (!hasAccess) {
                            return Response.json({ error: 'ليس لديك صلاحية للوصول إلى هذا المرفق' }, { status: 403 });
                        }
                    } else {
                        // مقيد لكن لا توجد قائمة مسموح بها
                        return Response.json({ error: 'ليس لديك صلاحية للوصول إلى هذا المرفق' }, { status: 403 });
                    }
                }
            }
        }

        // إنشاء signed URL للملف
        const signedUrlResult = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
            file_uri: file_uri,
            expires_in: 300
        });

        // تسجيل المشاهدة
        if (action_type && action_type !== 'null' && parent_entity_id) {
            await base44.asServiceRole.entities.AttachmentViewHistory.create({
                attachment_id: file_uri,
                attachment_name: attachment_name || 'مرفق',
                parent_entity_type: parent_entity_type || 'request',
                parent_entity_id: parent_entity_id || '',
                viewer_email: user.email,
                viewer_name: user.full_name || user.display_name || user.email,
                action_type: action_type,
                view_timestamp: new Date().toISOString()
            });
        }

        return Response.json({ signed_url: signedUrlResult.signed_url, success: true });

    } catch (error) {
        console.error('Error in getSecureAttachment:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});