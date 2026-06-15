import type { PricingRule } from '@prisma/client';
import { prisma } from './prisma';

export interface CbmInput {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  quantity: number;
}

export interface PriceInput {
  rule: Pick<PricingRule, 'baseRatePerCbm' | 'minCharge' | 'cargoFactor' | 'dangerFactor'>;
  totalCbm: number;
  isDangerous: boolean;
  /** Optional override factors (default 1). routeFactor/speedFactor are baked into baseRatePerCbm. */
  cargoFactorOverride?: number;
}

export interface PriceResult {
  totalCbm: number;
  priceUsd: number;
  priceIrr: number;
  exchangeRate: number;
  depositAmount: number;
  finalAmount: number;
}

/** cbm = (L × W × H) / 1,000,000  (single unit) */
export function calculateUnitCbm(lengthCm: number, widthCm: number, heightCm: number): number {
  const cbm = (lengthCm * widthCm * heightCm) / 1_000_000;
  return round(cbm, 4);
}

/** totalCbm = unitCbm × quantity */
export function calculateTotalCbm(input: CbmInput): number {
  const unit = calculateUnitCbm(input.lengthCm, input.widthCm, input.heightCm);
  return round(unit * Math.max(1, input.quantity), 4);
}

/**
 * priceUsd = baseRatePerCbm × totalCbm × cargoFactor × speedFactor(=baked) × dangerFactor(if dangerous)
 * priceUsd = max(priceUsd, minCharge)
 */
export function calculatePriceUsd(input: PriceInput): number {
  const { rule, totalCbm, isDangerous } = input;
  const cargoFactor = input.cargoFactorOverride ?? rule.cargoFactor ?? 1;
  const dangerFactor = isDangerous ? rule.dangerFactor ?? 1 : 1;

  let priceUsd = rule.baseRatePerCbm * totalCbm * cargoFactor * dangerFactor;
  priceUsd = Math.max(priceUsd, rule.minCharge);
  return round(priceUsd, 2);
}

/** Reads exchange rate from SystemSetting, falling back to env then a default. */
export async function getExchangeRate(): Promise<number> {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'exchangeRate' } });
  if (setting?.value) {
    const parsed = Number(setting.value);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  return Number(process.env.EXCHANGE_RATE ?? '580000');
}

/** Full price computation including IRR conversion and deposit (30%) / final split. */
export async function computeOrderPrice(input: PriceInput): Promise<PriceResult> {
  const exchangeRate = await getExchangeRate();
  const priceUsd = calculatePriceUsd(input);
  const priceIrr = round(priceUsd * exchangeRate, 0);
  const depositAmount = round(priceUsd * 0.3, 2);
  const finalAmount = round(priceUsd - depositAmount, 2);

  return {
    totalCbm: input.totalCbm,
    priceUsd,
    priceIrr,
    exchangeRate,
    depositAmount,
    finalAmount,
  };
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
