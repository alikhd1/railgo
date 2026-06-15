'use client';

import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import type { PricingRuleDTO } from '@/types';

const ORIGIN_FA: Record<string, string> = { "Xi'an": 'شیان', Shenzhen: 'شنژن' };
const SERVICE_FA: Record<string, string> = { EXPRESS: 'اکسپرس', REGULAR: 'عادی' };

export function PricingEditor({
  initialRules,
  initialExchangeRate,
}: {
  initialRules: PricingRuleDTO[];
  initialExchangeRate: number;
}) {
  const [rules, setRules] = useState<PricingRuleDTO[]>(initialRules);
  const [exchangeRate, setExchangeRate] = useState<number>(initialExchangeRate);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function updateRule(id: string, field: keyof PricingRuleDTO, value: number) {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
    setSaved(false);
  }

  async function save() {
    setError(null);
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch('/api/pricing', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rules: rules.map((r) => ({
            id: r.id,
            baseRatePerCbm: Number(r.baseRatePerCbm),
            minCharge: Number(r.minCharge),
            cargoFactor: Number(r.cargoFactor),
            dangerFactor: Number(r.dangerFactor),
          })),
          exchangeRate: Number(exchangeRate),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'ذخیره ناموفق بود');
      setRules(json.data.rules);
      setExchangeRate(json.data.exchangeRate);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیره ناموفق بود');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="نرخ ارز" subtitle="ریال به ازای هر ۱ دلار" />
        <CardBody>
          <div className="flex items-end gap-3">
            <Input
              label="نرخ (ریال / دلار)"
              type="number"
              value={exchangeRate}
              onChange={(e) => {
                setExchangeRate(Number(e.target.value));
                setSaved(false);
              }}
              className="max-w-xs"
            />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="قوانین قیمت‌گذاری"
          subtitle="نرخ پایه به ازای مترمکعب بر اساس مبدأ، سرویس و نوع حمل"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-right text-xs tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">مسیر</th>
                <th className="px-5 py-3 font-medium">نرخ پایه (دلار/مترمکعب)</th>
                <th className="px-5 py-3 font-medium">حداقل هزینه</th>
                <th className="px-5 py-3 font-medium">ضریب کالا</th>
                <th className="px-5 py-3 font-medium">ضریب خطر</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rules.map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-700">{ORIGIN_FA[r.originCity] ?? r.originCity}</div>
                    <div className="mt-1 flex gap-1">
                      <Badge tone="blue">{SERVICE_FA[r.serviceType] ?? r.serviceType}</Badge>
                      <Badge tone="gray">{r.shippingType}</Badge>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <NumberCell value={r.baseRatePerCbm} onChange={(v) => updateRule(r.id, 'baseRatePerCbm', v)} />
                  </td>
                  <td className="px-5 py-3">
                    <NumberCell value={r.minCharge} onChange={(v) => updateRule(r.id, 'minCharge', v)} />
                  </td>
                  <td className="px-5 py-3">
                    <NumberCell value={r.cargoFactor} step={0.1} onChange={(v) => updateRule(r.id, 'cargoFactor', v)} />
                  </td>
                  <td className="px-5 py-3">
                    <NumberCell value={r.dangerFactor} step={0.1} onChange={(v) => updateRule(r.id, 'dangerFactor', v)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="flex items-center gap-3">
        <Button onClick={save} loading={saving}>
          ذخیره تغییرات
        </Button>
        {saved && <span className="text-sm text-emerald-600">✓ ذخیره شد</span>}
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </div>
  );
}

function NumberCell({
  value,
  onChange,
  step = 1,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  return (
    <input
      type="number"
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-28 rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
    />
  );
}
