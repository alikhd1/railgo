import { NextRequest } from 'next/server';
import { randomUUID } from 'crypto';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import type { DocumentType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { withAuth, jsonError, jsonOk } from '@/lib/middleware';
import { extractFromDocument } from '@/lib/ai-extractor';

export const runtime = 'nodejs';

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB
const ALLOWED = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

// POST /api/documents/upload — multipart, persists file, runs AI extraction.
export const POST = withAuth(async (req: NextRequest, { user }) => {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError('Expected multipart/form-data', 400);
  }

  const file = form.get('file');
  const fileTypeRaw = String(form.get('fileType') ?? '');
  const orderId = form.get('orderId') ? String(form.get('orderId')) : null;

  if (!(file instanceof File)) {
    return jsonError('Missing file', 400);
  }
  if (!['PI', 'PACKING_LIST'].includes(fileTypeRaw)) {
    return jsonError('fileType must be PI or PACKING_LIST', 400);
  }
  if (file.size > MAX_BYTES) {
    return jsonError('File exceeds 15 MB limit', 413);
  }
  if (!ALLOWED.includes(file.type)) {
    return jsonError(`Unsupported file type: ${file.type}`, 415);
  }

  // If attaching to an order, verify access.
  if (orderId) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) return jsonError('Order not found', 404);
    if (user.role === 'CUSTOMER' && order.userId !== user.sub) {
      return jsonError('Forbidden', 403);
    }
  }

  const fileType = fileTypeRaw as DocumentType;
  const buffer = Buffer.from(await file.arrayBuffer());

  // Persist to disk.
  const uploadDir = process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.join(process.cwd(), 'uploads');
  await mkdir(uploadDir, { recursive: true });

  const ext = path.extname(file.name) || (file.type === 'application/pdf' ? '.pdf' : '.bin');
  const safeName = `${Date.now()}-${randomUUID()}${ext}`;
  const absPath = path.join(uploadDir, safeName);
  await writeFile(absPath, buffer);
  // Served through the authenticated file route below.
  const relPath = `/api/files/${safeName}`;

  // AI extraction.
  const extracted = await extractFromDocument(buffer, file.type, file.name);

  // Persist Document row if we have an order to attach to.
  let documentId: string | null = null;
  if (orderId) {
    const doc = await prisma.document.create({
      data: {
        orderId,
        fileType,
        filePath: relPath,
        extractedJson: extracted as unknown as Prisma.InputJsonValue,
      },
    });
    documentId = doc.id;
  }

  return jsonOk({
    documentId,
    fileType,
    filePath: relPath,
    extracted,
  });
});
