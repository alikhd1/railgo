import { NextRequest } from 'next/server';
import { z } from 'zod';
import type { OrderStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { withAuth, jsonError, jsonOk } from '@/lib/middleware';
import {
  calculateTotalCbm,
  calculateUnitCbm,
  computeOrderPrice,
} from '@/lib/pricing-engine';

const shipmentSchema = z.object({
  cargoName: z.string().min(1),
  hsCode: z.string().nullish(),
  quantity: z.number().int().positive().default(1),
  netWeight: z.number().nonnegative().default(0),
  grossWeight: z.number().nonnegative().default(0),
  lengthCm: z.number().nonnegative().default(0),
  widthCm: z.number().nonnegative().default(0),
  heightCm: z.number().nonnegative().default(0),
  isDangerous: z.boolean().default(false),
  riskLevel: z.enum(['none', 'low', 'medium', 'high']).default('none'),
});

const updateSchema = z.object({
  originCity: z.enum(["Xi'an", 'Shenzhen']).optional(),
  destinationCity: z.string().min(2).optional(),
  shippingType: z.enum(['LCL', 'FCL']).optional(),
  serviceType: z.enum(['EXPRESS', 'REGULAR']).optional(),
  shipment: shipmentSchema.optional(),
  status: z
    .enum(['DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'PAID', 'SHIPPED', 'DELIVERED'])
    .optional(),
});

// Status transitions permitted by role.
const CUSTOMER_TRANSITIONS: Record<string, OrderStatus[]> = {
  DRAFT: ['PENDING_REVIEW'],
  APPROVED: ['PAID'],
};
const STAFF_TRANSITIONS: Record<string, OrderStatus[]> = {
  DRAFT: ['PENDING_REVIEW'],
  PENDING_REVIEW: ['APPROVED', 'REJECTED'],
  APPROVED: ['PAID', 'REJECTED'],
  PAID: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
};

// GET /api/orders/:id
export const GET = withAuth(async (_req: NextRequest, { user, params }) => {
  const order = await prisma.order.findUnique({
    where: { id: params.id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      shipments: true,
      documents: true,
      approval: true,
    },
  });

  if (!order) return jsonError('Order not found', 404);
  if (user.role === 'CUSTOMER' && order.userId !== user.sub) {
    return jsonError('Forbidden', 403);
  }

  return jsonOk(order);
});

// PATCH /api/orders/:id
export const PATCH = withAuth(async (req: NextRequest, { user, params }) => {
  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.errors[0]?.message ?? 'Invalid input', 400);
  }

  const order = await prisma.order.findUnique({
    where: { id: params.id },
    include: { shipments: true },
  });
  if (!order) return jsonError('Order not found', 404);

  const isOwner = order.userId === user.sub;
  const isStaff = user.role === 'EXPERT' || user.role === 'ADMIN';
  if (!isOwner && !isStaff) return jsonError('Forbidden', 403);

  const updates = parsed.data;

  // Validate status transition.
  if (updates.status && updates.status !== order.status) {
    const table = isStaff ? STAFF_TRANSITIONS : CUSTOMER_TRANSITIONS;
    const allowed = table[order.status] ?? [];
    if (!allowed.includes(updates.status)) {
      return jsonError(
        `Cannot move order from ${order.status} to ${updates.status}`,
        400
      );
    }
  }

  // Resolve effective route values.
  const originCity = updates.originCity ?? order.originCity;
  const serviceType = updates.serviceType ?? order.serviceType;
  const shippingType = updates.shippingType ?? order.shippingType;

  // Determine the shipment used for pricing.
  const shipmentInput = updates.shipment;
  const existingShipment = order.shipments[0];

  let priceData: {
    totalPriceUsd: number;
    totalPriceIrr: number;
    depositAmount: number;
    finalAmount: number;
  } | null = null;

  const shouldReprice =
    !!shipmentInput ||
    updates.originCity !== undefined ||
    updates.serviceType !== undefined ||
    updates.shippingType !== undefined;

  if (shouldReprice && (shipmentInput || existingShipment)) {
    const rule = await prisma.pricingRule.findUnique({
      where: {
        originCity_serviceType_shippingType: { originCity, serviceType, shippingType },
      },
    });
    if (rule) {
      const src = shipmentInput ?? {
        lengthCm: existingShipment.lengthCm,
        widthCm: existingShipment.widthCm,
        heightCm: existingShipment.heightCm,
        quantity: existingShipment.quantity,
        isDangerous: existingShipment.isDangerous,
      };
      const totalCbm = calculateTotalCbm({
        lengthCm: src.lengthCm,
        widthCm: src.widthCm,
        heightCm: src.heightCm,
        quantity: src.quantity,
      });
      const price = await computeOrderPrice({
        rule,
        totalCbm,
        isDangerous: src.isDangerous,
      });
      priceData = {
        totalPriceUsd: price.priceUsd,
        totalPriceIrr: price.priceIrr,
        depositAmount: price.depositAmount,
        finalAmount: price.finalAmount,
      };
    }
  }

  // Persist shipment (upsert single shipment for MVP).
  if (shipmentInput) {
    const cbm = calculateUnitCbm(shipmentInput.lengthCm, shipmentInput.widthCm, shipmentInput.heightCm);
    const data = {
      cargoName: shipmentInput.cargoName,
      hsCode: shipmentInput.hsCode ?? null,
      quantity: shipmentInput.quantity,
      netWeight: shipmentInput.netWeight,
      grossWeight: shipmentInput.grossWeight,
      lengthCm: shipmentInput.lengthCm,
      widthCm: shipmentInput.widthCm,
      heightCm: shipmentInput.heightCm,
      cbm,
      isDangerous: shipmentInput.isDangerous,
      riskLevel: shipmentInput.riskLevel,
    };
    if (existingShipment) {
      await prisma.shipment.update({ where: { id: existingShipment.id }, data });
    } else {
      await prisma.shipment.create({ data: { ...data, orderId: order.id } });
    }
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      originCity: updates.originCity ?? undefined,
      destinationCity: updates.destinationCity ?? undefined,
      shippingType: updates.shippingType ?? undefined,
      serviceType: updates.serviceType ?? undefined,
      status: updates.status ?? undefined,
      ...(priceData ?? {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
      shipments: true,
      documents: true,
      approval: true,
    },
  });

  return jsonOk(updated);
});
