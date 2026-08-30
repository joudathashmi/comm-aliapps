import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    const url = new URL(req.url);
    const hash = url.searchParams.get('hash') || (await req.json().catch(() => ({}))).hash;

    if (!hash) {
      return Response.json({ error: 'Hash is required' }, { status: 400 });
    }

    // Search for signed document by hash
    const docs = await base44.asServiceRole.entities.SignedDocument.filter({ verification_hash: hash });

    if (!docs || docs.length === 0) {
      return Response.json({ 
        valid: false, 
        message: 'لم يتم العثور على التوقيع — قد يكون مزوراً أو غير موجود في النظام'
      });
    }

    const doc = docs[0];

    return Response.json({
      valid: doc.status === 'signed',
      status: doc.status,
      signer_name: doc.signer_name,
      signer_email: doc.signer_email,
      sign_timestamp: doc.sign_timestamp,
      file_name: doc.original_file_name,
      related_request_number: doc.related_request_number || null,
      notes: doc.notes || null,
      hash: doc.verification_hash,
      message: doc.status === 'signed' ? 'التوقيع سليم ومعتمد' : 'تم إلغاء هذا التوقيع'
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});