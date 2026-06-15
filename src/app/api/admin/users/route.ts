import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { withAuth, jsonError, jsonOk } from '@/lib/middleware';

// GET /api/admin/users — admin only.
export const GET = withAuth(
  async () => {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
    });
    return jsonOk(users);
  },
  ['ADMIN']
);

const roleSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(['CUSTOMER', 'EXPERT', 'ADMIN']),
});

// PATCH /api/admin/users — admin only. Change a user's role.
export const PATCH = withAuth(
  async (req: NextRequest, { user }) => {
    const body = await req.json().catch(() => null);
    const parsed = roleSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.errors[0]?.message ?? 'Invalid input', 400);
    }

    const { userId, role } = parsed.data;
    if (userId === user.sub) {
      return jsonError('You cannot change your own role', 400);
    }

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) return jsonError('User not found', 404);

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { role },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });

    return jsonOk(updated);
  },
  ['ADMIN']
);
