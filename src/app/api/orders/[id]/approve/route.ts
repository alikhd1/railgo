import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { withAuth, jsonError, jsonOk } from '@/lib/middleware';
import { getExchangeRate } from '@/lib/pricing-engine';

const approveSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']).default('APPROVE'),
  approvedPriceUsd: z.number().positive().optional(),
  notes: z.string().max(2000).optional(),
});

// POST /api/orders/:id/approve — expert/admin only.
export const POST = withAuth(
  async (req: NextRequest, { user, params }) => {
    const body = await req.json().catch(() => null);
    const parsed = approveSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.errors[0]?.message ?? 'Invalid input', 400);
    }

    const order = await prisma.order.findUnique({
      where: { id: params.id },
      include: { approval: true },
    });
    if (!order) return jsonError('Order not found', 404);

    if (order.status !== 'PENDING_REVIEW') {
      return jsonError(
        `Only orders in PENDING_REVIEW can be reviewed (current: ${order.status})`,
        400
      );
    }

    const { decision, approvedPriceUsd, notes } = parsed.data;

    if (decision === 'REJECT') {
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: { status: 'REJECTED' },
        include: { approval: true, shipments: true },
      });
      return jsonOk(updated);
    }

    const finalPriceUsd = approvedPriceUsd ?? order.totalPriceUsd;
    const exchangeRate = await getExchangeRate();
    const priceIrr = Math.round(finalPriceUsd * exchangeRate);
    const depositAmount = Math.round(finalPriceUsd * 0.3 * 100) / 100;
    const finalAmount = Math.round((finalPriceUsd - depositAmount) * 100) / 100;

    const [, updated] = await prisma.$transaction([
      prisma.approval.upsert({
        where: { orderId: order.id },
        update: { expertId: user.sub, approvedPriceUsd: finalPriceUsd, notes: notes ?? null },
        create: {
          orderId: order.id,
          expertId: user.sub,
          approvedPriceUsd: finalPriceUsd,
          notes: notes ?? null,
        },
      }),
      prisma.order.update({
        where: { id: order.id },
        data: {
          status: 'APPROVED',
          totalPriceUsd: finalPriceUsd,
          totalPriceIrr: priceIrr,
          depositAmount,
          finalAmount,
        },
        include: { approval: true, shipments: true },
      }),
    ]);

    return jsonOk(updated);
  },
  ['EXPERT', 'ADMIN']
);
