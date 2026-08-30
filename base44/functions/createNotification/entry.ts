import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    // التحقق من المستخدم
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { recipient_email, title, message, related_entity_type, related_entity_id, link_url } = body;

    // إنشاء إشعار جديد
    const notification = await base44.asServiceRole.entities.Notification.create({
      recipient_email,
      sender_email: user.email,
      title,
      message,
      related_entity_type,
      related_entity_id,
      link_url,
      is_read: false
    });

    return Response.json({ 
      success: true, 
      notification 
    });
  } catch (error) {
    console.error('Error creating notification:', error);
    return Response.json({ 
      error: error.message 
    }, { status: 500 });
  }
});