import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { withAuth, jsonError, jsonOk } from '@/lib/middleware';

// GET /api/pricing — admin only. Returns all pricing rules + exchange rate.
export const GET = withAuth(
  async () => {
    const [rules, exchangeRateSetting] = await Promise.all([
      prisma.pricingRule.findMany({
        orderBy: [{ originCity: 'asc' }, { serviceType: 'asc' }, { shippingType: 'asc' }],
      }),
      prisma.systemSetting.findUnique({ where: { key: 'exchangeRate' } }),
    ]);
    return jsonOk({
      rules,
      exchangeRate: Number(exchangeRateSetting?.value ?? process.env.EXCHANGE_RATE ?? '580000'),
    });
  },
  ['ADMIN']
);

const ruleUpdateSchema = z.object({
  id: z.string().min(1),
  baseRatePerCbm: z.number().positive(),
  minCharge: z.number().nonnegative(),
  cargoFactor: z.number().positive(),
  dangerFactor: z.number().positive(),
});

const putSchema = z.object({
  rules: z.array(ruleUpdateSchema).optional(),
  exchangeRate: z.number().positive().optional(),
});

// PUT /api/pricing — admin only. Updates pricing rules and/or exchange rate.
export const PUT = withAuth(
  async (req: NextRequest) => {
    const body = await req.json().catch(() => null);
    const parsed = putSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.errors[0]?.message ?? 'Invalid input', 400);
    }

    const { rules, exchangeRate } = parsed.data;
    if (!rules?.length && exchangeRate === undefined) {
      return jsonError('Nothing to update', 400);
    }

    const ops = [];

    if (rules?.length) {
      for (const r of rules) {
        ops.push(
          prisma.pricingRule.update({
            where: { id: r.id },
            data: {
              baseRatePerCbm: r.baseRatePerCbm,
              minCharge: r.minCharge,
              cargoFactor: r.cargoFactor,
              dangerFactor: r.dangerFactor,
            },
          })
        );
      }
    }

    if (exchangeRate !== undefined) {
      ops.push(
        prisma.systemSetting.upsert({
          where: { key: 'exchangeRate' },
          update: { value: String(exchangeRate) },
          create: { key: 'exchangeRate', value: String(exchangeRate) },
        })
      );
    }

    await prisma.$transaction(ops);

    const [updatedRules, setting] = await Promise.all([
      prisma.pricingRule.findMany({
        orderBy: [{ originCity: 'asc' }, { serviceType: 'asc' }, { shippingType: 'asc' }],
      }),
      prisma.systemSetting.findUnique({ where: { key: 'exchangeRate' } }),
    ]);

    return jsonOk({
      rules: updatedRules,
      exchangeRate: Number(setting?.value ?? '580000'),
    });
  },
  ['ADMIN']
);
