import { NextRequest, NextResponse } from 'next/server';
import { readFile, stat } from 'fs/promises';
import path from 'path';
import { withAuth, jsonError } from '@/lib/middleware';

export const runtime = 'nodejs';

const MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

// GET /api/files/:name — streams an uploaded document (auth required).
export const GET = withAuth(async (_req: NextRequest, { params }) => {
  const name = params.name;
  // Prevent path traversal — only allow a bare filename.
  if (!name || name.includes('/') || name.includes('\\') || name.includes('..')) {
    return jsonError('Invalid file name', 400);
  }

  const uploadDir = process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.join(process.cwd(), 'uploads');
  const filePath = path.join(uploadDir, name);

  try {
    await stat(filePath);
  } catch {
    return jsonError('File not found', 404);
  }

  const buffer = await readFile(filePath);
  const ext = path.extname(name).toLowerCase();
  const contentType = MIME[ext] ?? 'application/octet-stream';

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `inline; filename="${name}"`,
      'Cache-Control': 'private, max-age=3600',
    },
  });
});
