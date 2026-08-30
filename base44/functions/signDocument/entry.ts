import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { PDFDocument } from 'npm:pdf-lib@1.17.1';

// Fetch with timeout helper
async function fetchWithTimeout(url, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

// Apply one stamp/signature image to a PDF at specified position
async function applyToPdf(pdfBytes, signatureImageUrl, signaturePosition) {
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });

  const sigBytes = await fetchWithTimeout(signatureImageUrl).then(r => r.arrayBuffer());
  const sigUrl = signatureImageUrl.toLowerCase();
  let sigImage;
  try {
    if (sigUrl.includes('.png') || sigUrl.includes('png') || !sigUrl.includes('.jpg')) {
      try { sigImage = await pdfDoc.embedPng(sigBytes); } catch { sigImage = await pdfDoc.embedJpg(sigBytes); }
    } else {
      try { sigImage = await pdfDoc.embedJpg(sigBytes); } catch { sigImage = await pdfDoc.embedPng(sigBytes); }
    }
  } catch { sigImage = await pdfDoc.embedPng(sigBytes); }

  const pageIndex = signaturePosition.pageIndex || 0;
  const pages = pdfDoc.getPages();
  if (pages.length === 0) throw new Error('No pages in PDF');
  const page = pages[Math.min(pageIndex, pages.length - 1)];
  const { width: pageWidth, height: pageHeight } = page.getSize();

  let sigX, sigY, sigW, sigH;
  if (signaturePosition.pdfX !== undefined) {
    sigX = signaturePosition.pdfX;
    sigW = signaturePosition.pdfW;
    sigH = signaturePosition.pdfH;
    sigY = pageHeight - signaturePosition.pdfY - sigH;
  } else if (signaturePosition.xPct !== undefined) {
    sigX = signaturePosition.xPct * pageWidth;
    sigW = signaturePosition.widthPct * pageWidth;
    sigH = signaturePosition.heightPct * pageHeight;
    sigY = pageHeight - (signaturePosition.yPct * pageHeight) - sigH;
  } else {
    const cW = signaturePosition.containerWidth || 800;
    const cH = signaturePosition.containerHeight || 600;
    sigX = (signaturePosition.x / cW) * pageWidth;
    sigW = (signaturePosition.width / cW) * pageWidth;
    sigH = (signaturePosition.height / cH) * pageHeight;
    sigY = pageHeight - ((signaturePosition.y / cH) * pageHeight) - sigH;
  }

  // الحفاظ على نسبة أبعاد الصورة (contain) داخل المنطقة المحددة لتفادي التشويه
  const imgW = sigImage.width || sigW;
  const imgH = sigImage.height || sigH;
  const imgRatio = imgW / imgH || 1;
  const boxRatio = sigW / sigH || 1;
  let drawW = sigW, drawH = sigH;
  if (imgRatio > boxRatio) {
    drawW = sigW;
    drawH = sigW / imgRatio;
  } else {
    drawH = sigH;
    drawW = sigH * imgRatio;
  }
  const drawX = sigX + (sigW - drawW) / 2;
  const drawY = sigY + (sigH - drawH) / 2;
  page.drawImage(sigImage, { x: drawX, y: drawY, width: drawW, height: drawH, opacity: 0.9 });
  return await pdfDoc.save();
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const {
      originalFileUrl,
      originalFileName,
      signatureImageUrl,
      signaturePosition,      // single position (legacy)
      signaturePositions,     // array of { imageUrl, position } for multi-placement
      relatedRequestId,
      relatedRequestNumber,
      notes,
      documentType,
      sourceType,
      otpMethod,
      otpSentAt,
      otpCode,
      otpSentTo,
      companyId,
      companyName,
      taskNumber,
      taskId,
      attachmentIndex,
      requestedById,
      requestedByName,
      requestedByEmail,
    } = body;

    if (!originalFileUrl) return Response.json({ error: 'Missing originalFileUrl' }, { status: 400 });

    const timestamp = new Date().toISOString();
    const hashInput = `${user.id}|${originalFileUrl}|${timestamp}|${Math.random()}`;
    const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(hashInput));
    const verificationHash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 32).toUpperCase();

    let signedFileUrl = originalFileUrl;

    const isPdf = originalFileName?.toLowerCase().endsWith('.pdf') || originalFileUrl.includes('.pdf') || originalFileUrl.includes('pdf');

    if (isPdf) {
      try {
        let pdfBytes = await fetchWithTimeout(originalFileUrl, 30000).then(r => r.arrayBuffer());

        // Build list of placements to apply
        const placements = [];

        // Multi-placement mode (new)
        if (Array.isArray(signaturePositions) && signaturePositions.length > 0) {
          for (const item of signaturePositions) {
            if (item.imageUrl && item.position) placements.push({ imageUrl: item.imageUrl, position: item.position });
          }
        }

        // Legacy single placement
        if (placements.length === 0 && signatureImageUrl && signaturePosition) {
          placements.push({ imageUrl: signatureImageUrl, position: signaturePosition });
        }

        // Apply all placements sequentially
        for (const p of placements) {
          pdfBytes = await applyToPdf(pdfBytes, p.imageUrl, p.position);
        }

        const signedBlob = new Blob([pdfBytes], { type: 'application/pdf' });
        const signedFile = new File([signedBlob], `signed-${originalFileName || 'document.pdf'}`, { type: 'application/pdf' });
        const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({ file: signedFile });
        signedFileUrl = uploadRes.file_url;
      } catch (pdfErr) {
        console.error('PDF signing error:', pdfErr);
        signedFileUrl = originalFileUrl;
      }
    }

    // Use first position for storage metadata
    const firstPosition = (Array.isArray(signaturePositions) && signaturePositions.length > 0)
      ? signaturePositions[0].position
      : (signaturePosition || null);

    const signedDoc = await base44.asServiceRole.entities.SignedDocument.create({
      original_file_url: originalFileUrl,
      original_file_name: originalFileName || 'document',
      signed_file_url: signedFileUrl,
      signer_id: user.id,
      signer_name: user.display_name || user.full_name || user.email,
      signer_email: user.email,
      sign_timestamp: timestamp,
      verification_hash: verificationHash,
      signature_position: firstPosition,
      related_request_id: relatedRequestId || null,
      related_request_number: relatedRequestNumber || null,
      notes: notes || null,
      document_type: documentType || 'signature',
      status: 'signed',
      source_type: sourceType || 'external',
      otp_method: otpMethod || null,
      otp_sent_at: otpSentAt || null,
      otp_code: otpCode || null,
      otp_sent_to: otpSentTo || null,
      company_id: companyId || null,
      company_name: companyName || null,
      task_number: taskNumber || null,
      task_id: taskId || null,
      attachment_index: attachmentIndex != null ? attachmentIndex : null,
      requested_by_id: requestedById || null,
      requested_by_name: requestedByName || null,
      requested_by_email: requestedByEmail || null,
    });

    return Response.json({ success: true, verificationHash, signedDocId: signedDoc.id, signedFileUrl, signTimestamp: timestamp });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});