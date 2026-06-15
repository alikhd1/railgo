'use client';

import { useState } from 'react';

type ShippingType = 'LCL' | 'FCL';
type ServiceType = 'EXPRESS' | 'REGULAR';

interface EstimateResult {
  totalCbm: number;
  priceUsd: number;
  priceIrr: number;
  depositAmount: number;
  finalAmount: number;
}

function usd(n: number) {
  return new Intl.NumberFormat('fa-IR', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}
function irr(n: number) {
  return new Intl.NumberFormat('fa-IR').format(Math.round(n)) + ' ریال';
}

const fieldClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30';
const labelClass = 'mb-1 block text-sm font-medium text-slate-700';

export function OrderCalculator() {
  const [originCity, setOriginCity] = useState<"Xi'an" | 'Shenzhen'>("Xi'an");
  const [shippingType, setShippingType] = useState<ShippingType>('LCL');
  const [serviceType, setServiceType] = useState<ServiceType>('REGULAR');
  const [lengthCm, setLengthCm] = useState('100');
  const [widthCm, setWidthCm] = useState('100');
  const [heightCm, setHeightCm] = useState('100');
  const [quantity, setQuantity] = useState('1');
  const [isDangerous, setIsDangerous] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EstimateResult | null>(null);

  async function calculate() {
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originCity,
          shippingType,
          serviceType,
          lengthCm: Number(lengthCm) || 0,
          widthCm: Number(widthCm) || 0,
          heightCm: Number(heightCm) || 0,
          quantity: Number(quantity) || 1,
          isDangerous,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'محاسبه با خطا مواجه شد');
      setResult(json.data as EstimateResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'محاسبه با خطا مواجه شد');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl bg-white p-6 text-slate-900 shadow-2xl">
      <h3 className="text-lg font-bold text-slate-800">محاسبه‌گر تخمین هزینه</h3>
      <p className="mt-1 text-sm text-slate-500">
        ابعاد و مسیر بار خود را وارد کنید تا برآورد فوری هزینه را ببینید.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass}>مبدأ</label>
          <select
            className={fieldClass}
            value={originCity}
            onChange={(e) => setOriginCity(e.target.value as "Xi'an" | 'Shenzhen')}
          >
            <option value="Xi'an">شیان</option>
            <option value="Shenzhen">شنژن</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>نوع سرویس</label>
          <select
            className={fieldClass}
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value as ServiceType)}
          >
            <option value="REGULAR">عادی (۴۵ روز)</option>
            <option value="EXPRESS">اکسپرس (۱۵ تا ۲۰ روز)</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>نوع حمل</label>
          <select
            className={fieldClass}
            value={shippingType}
            onChange={(e) => setShippingType(e.target.value as ShippingType)}
          >
            <option value="LCL">LCL (کمتر از یک کانتینر)</option>
            <option value="FCL">FCL (کانتینر کامل ۴۰ فوت)</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>طول (سانتی‌متر)</label>
          <input type="number" className={fieldClass} value={lengthCm} onChange={(e) => setLengthCm(e.target.value)} />
        </div>
        <div>
          <label className={labelClass}>عرض (سانتی‌متر)</label>
          <input type="number" className={fieldClass} value={widthCm} onChange={(e) => setWidthCm(e.target.value)} />
        </div>
        <div>
          <label className={labelClass}>ارتفاع (سانتی‌متر)</label>
          <input type="number" className={fieldClass} value={heightCm} onChange={(e) => setHeightCm(e.target.value)} />
        </div>
        <div>
          <label className={labelClass}>تعداد</label>
          <input type="number" min={1} className={fieldClass} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </div>
      </div>

      <label className="mt-4 flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={isDangerous} onChange={(e) => setIsDangerous(e.target.checked)} />
        کالای خطرناک است
      </label>

      <button
        onClick={calculate}
        disabled={loading}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60"
      >
        {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
        محاسبه هزینه
      </button>

      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {result && (
        <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-5">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs text-brand-700">هزینه تخمینی (دلار)</p>
              <p className="text-3xl font-bold text-brand">{usd(result.priceUsd)}</p>
            </div>
            <div className="text-left">
              <p className="text-xs text-brand-700">معادل ریالی</p>
              <p className="text-base font-semibold text-brand-800">{irr(result.priceIrr)}</p>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-white/70 p-2">
              <dt className="text-slate-500">حجم کل</dt>
              <dd className="font-semibold text-slate-800">{result.totalCbm.toFixed(3)} m³</dd>
            </div>
            <div className="rounded-lg bg-white/70 p-2">
              <dt className="text-slate-500">پیش‌پرداخت</dt>
              <dd className="font-semibold text-slate-800">{usd(result.depositAmount)}</dd>
            </div>
            <div className="rounded-lg bg-white/70 p-2">
              <dt className="text-slate-500">باقیمانده</dt>
              <dd className="font-semibold text-slate-800">{usd(result.finalAmount)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-[11px] text-slate-500">
            این مبلغ یک برآورد است؛ قیمت نهایی پس از بررسی کارشناس تأیید می‌شود.
          </p>
        </div>
      )}
    </div>
  );
}
