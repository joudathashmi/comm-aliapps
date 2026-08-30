import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (user?.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const batchSize = body.batchSize || 30;
    const skipCount = body.skip || 0;

    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    // جلب جميع التعليقات بدون comment_date
    let allComments = [];
    let skip = 0;
    while (true) {
      const batch = await base44.asServiceRole.entities.TaskComment.list('-created_date', 200, skip);
      if (!batch || batch.length === 0) break;
      allComments = allComments.concat(batch);
      skip += 200;
      if (batch.length < 200) break;
    }

    const toUpdate = allComments.filter(c => !c.comment_date && c.created_date);
    const chunk = toUpdate.slice(skipCount, skipCount + batchSize);
    let updated = 0, failed = 0;

    for (const c of chunk) {
      try {
        await base44.asServiceRole.entities.TaskComment.update(c.id, { comment_date: c.created_date });
        updated++;
        await sleep(600);
      } catch (e) {
        if (e.message?.includes('Rate limit')) {
          await sleep(4000);
          try {
            await base44.asServiceRole.entities.TaskComment.update(c.id, { comment_date: c.created_date });
            updated++;
          } catch { failed++; }
        } else {
          failed++;
        }
      }
    }

    return Response.json({
      success: true,
      totalPending: toUpdate.length,
      processed: chunk.length,
      updated,
      failed,
      nextSkip: skipCount + batchSize,
      done: skipCount + batchSize >= toUpdate.length
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});