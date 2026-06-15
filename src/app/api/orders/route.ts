import { NextRequest } from 'next/server';
import { z } from 'zod';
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

const createSchema = z.object({
  originCity: z.enum(["Xi'an", 'Shenzhen']),
  destinationCity: z.string().min(2),
  shippingType: z.enum(['LCL', 'FCL']),
  serviceType: z.enum(['EXPRESS', 'REGULAR']),
  shipment: shipmentSchema.optional(),
});

// GET /api/orders — customer sees own orders; expert/admin see all.
export const GET = withAuth(async (_req: NextRequest, { user }) => {
  const where = user.role === 'CUSTOMER' ? { userId: user.sub } : {};
  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { id: true, name: true, email: true } },
      shipments: true,
      approval: true,
    },
  });
  return jsonOk(orders);
});

// POST /api/orders — creates a DRAFT order (optionally with one shipment).
export const POST = withAuth(async (req: NextRequest, { user }) => {
  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.errors[0]?.message ?? 'Invalid input', 400);
  }

  const { originCity, destinationCity, shippingType, serviceType, shipment } = parsed.data;

  // Compute price up front if shipment dimensions were supplied.
  let totalPriceUsd = 0;
  let totalPriceIrr = 0;
  let depositAmount = 0;
  let finalAmount = 0;
  let cbm = 0;

  if (shipment) {
    const rule = await prisma.pricingRule.findUnique({
      where: {
        originCity_serviceType_shippingType: { originCity, serviceType, shippingType },
      },
    });
    if (rule) {
      const totalCbm = calculateTotalCbm(shipment);
      cbm = calculateUnitCbm(shipment.lengthCm, shipment.widthCm, shipment.heightCm);
      const price = await computeOrderPrice({
        rule,
        totalCbm,
        isDangerous: shipment.isDangerous,
      });
      totalPriceUsd = price.priceUsd;
      totalPriceIrr = price.priceIrr;
      depositAmount = price.depositAmount;
      finalAmount = price.finalAmount;
    }
  }

  const order = await prisma.order.create({
    data: {
      userId: user.sub,
      originCity,
      destinationCity,
      shippingType,
      serviceType,
      status: 'DRAFT',
      totalPriceUsd,
      totalPriceIrr,
      depositAmount,
      finalAmount,
      shipments: shipment
        ? {
            create: {
              cargoName: shipment.cargoName,
              hsCode: shipment.hsCode ?? null,
              quantity: shipment.quantity,
              netWeight: shipment.netWeight,
              grossWeight: shipment.grossWeight,
              lengthCm: shipment.lengthCm,
              widthCm: shipment.widthCm,
              heightCm: shipment.heightCm,
              cbm,
              isDangerous: shipment.isDangerous,
              riskLevel: shipment.riskLevel,
            },
          }
        : undefined,
    },
    include: { shipments: true },
  });

  return jsonOk(order, 201);
});
