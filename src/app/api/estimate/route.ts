import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { jsonError, jsonOk } from '@/lib/middleware';
import { calculateTotalCbm, computeOrderPrice } from '@/lib/pricing-engine';

const estimateSchema = z.object({
  originCity: z.enum(["Xi'an", 'Shenzhen']),
  shippingType: z.enum(['LCL', 'FCL']),
  serviceType: z.enum(['EXPRESS', 'REGULAR']),
  lengthCm: z.number().nonnegative(),
  widthCm: z.number().nonnegative(),
  heightCm: z.number().nonnegative(),
  quantity: z.number().int().positive().default(1),
  isDangerous: z.boolean().default(false),
});

// POST /api/estimate — public price estimator used by the homepage calculator.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = estimateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.errors[0]?.message ?? 'ورودی نامعتبر است', 400);
    }

    const { originCity, shippingType, serviceType, lengthCm, widthCm, heightCm, quantity, isDangerous } =
      parsed.data;

    const rule = await prisma.pricingRule.findUnique({
      where: {
        originCity_serviceType_shippingType: { originCity, serviceType, shippingType },
      },
    });
    if (!rule) {
      return jsonError('برای این مسیر قیمتی تعریف نشده است', 404);
    }

    const totalCbm = calculateTotalCbm({ lengthCm, widthCm, heightCm, quantity });
    const price = await computeOrderPrice({ rule, totalCbm, isDangerous });

    return jsonOk({
      totalCbm: price.totalCbm,
      priceUsd: price.priceUsd,
      priceIrr: price.priceIrr,
      exchangeRate: price.exchangeRate,
      depositAmount: price.depositAmount,
      finalAmount: price.finalAmount,
      baseRatePerCbm: rule.baseRatePerCbm,
      minCharge: rule.minCharge,
    });
  } catch (err) {
    console.error('[estimate]', err);
    return jsonError('محاسبه قیمت با خطا مواجه شد', 500);
  }
}
