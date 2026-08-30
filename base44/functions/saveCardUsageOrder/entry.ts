import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { orderedIds } = await req.json();
  if (!Array.isArray(orderedIds)) return Response.json({ error: 'orderedIds must be an array' }, { status: 400 });

  // تحديث order بشكل متسلسل مع تأخير بين كل طلب لتجنب rate limit
  for (let i = 0; i < orderedIds.length; i++) {
    await base44.asServiceRole.entities.CardUsage.update(orderedIds[i], { order: i });
    if (i < orderedIds.length - 1) {
      await sleep(200); // 200ms بين كل تحديث
    }
  }

  return Response.json({ success: true });
});