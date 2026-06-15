'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { UploadZone } from '@/components/orders/UploadZone';
import { RiskBadge } from '@/components/orders/StatusBadge';
import type { ExtractedData } from '@/lib/ai-extractor';

type ShippingType = 'LCL' | 'FCL';
type ServiceType = 'EXPRESS' | 'REGULAR';

interface ShipmentForm {
  cargoName: string;
  hsCode: string;
  quantity: number;
  netWeight: number;
  grossWeight: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  isDangerous: boolean;
  riskLevel: 'none' | 'low' | 'medium' | 'high';
}

const EMPTY_SHIPMENT: ShipmentForm = {
  cargoName: '',
  hsCode: '',
  quantity: 1,
  netWeight: 0,
  grossWeight: 0,
  lengthCm: 0,
  widthCm: 0,
  heightCm: 0,
  isDangerous: false,
  riskLevel: 'none',
};

const STEPS = ['مسیر', 'مدارک', 'بازبینی', 'برآورد'];

function money(n: number, currency = 'USD') {
  return new Intl.NumberFormat('fa-IR', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'IRR' ? 0 : 2,
  }).format(n);
}

export function NewOrderWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1
  const [originCity, setOriginCity] = useState<"Xi'an" | 'Shenzhen'>("Xi'an");
  const [destinationCity, setDestinationCity] = useState('');
  const [shippingType, setShippingType] = useState<ShippingType>('LCL');
  const [serviceType, setServiceType] = useState<ServiceType>('REGULAR');

  // Created order
  const [orderId, setOrderId] = useState<string | null>(null);

  // Steps 3/4
  const [shipment, setShipment] = useState<ShipmentForm>(EMPTY_SHIPMENT);
  const [price, setPrice] = useState<{
    totalPriceUsd: number;
    totalPriceIrr: number;
    depositAmount: number;
    finalAmount: number;
    cbm: number;
  } | null>(null);

  function mergeExtracted(data: ExtractedData) {
    setShipment((prev) => ({
      cargoName: data.cargoName || prev.cargoName,
      hsCode: data.hsCode || data.suggestedHsCode || prev.hsCode,
      quantity: data.quantity || prev.quantity,
      netWeight: data.netWeight || prev.netWeight,
      grossWeight: data.grossWeight || prev.grossWeight,
      lengthCm: data.dimensions?.length || prev.lengthCm,
      widthCm: data.dimensions?.width || prev.widthCm,
      heightCm: data.dimensions?.height || prev.heightCm,
      isDangerous: data.isDangerous || prev.isDangerous,
      riskLevel: data.riskLevel !== 'none' ? data.riskLevel : prev.riskLevel,
    }));
  }

  // --- Step 1 → create DRAFT order ---
  async function createDraft() {
    if (!destinationCity.trim()) {
      setError('لطفاً شهر مقصد را وارد کنید');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ originCity, destinationCity, shippingType, serviceType }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'ایجاد سفارش ناموفق بود');
      setOrderId(json.data.id);
      setStep(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ایجاد سفارش ناموفق بود');
    } finally {
      setLoading(false);
    }
  }

  // --- Step 3 → save shipment + get price ---
  async function saveShipment() {
    if (!orderId) return;
    if (!shipment.cargoName.trim()) {
      setError('نام کالا الزامی است');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shipment: {
            ...shipment,
            hsCode: shipment.hsCode || null,
            quantity: Number(shipment.quantity) || 1,
            netWeight: Number(shipment.netWeight) || 0,
            grossWeight: Number(shipment.grossWeight) || 0,
            lengthCm: Number(shipment.lengthCm) || 0,
            widthCm: Number(shipment.widthCm) || 0,
            heightCm: Number(shipment.heightCm) || 0,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'ذخیره اطلاعات بار ناموفق بود');
      const o = json.data;
      setPrice({
        totalPriceUsd: o.totalPriceUsd,
        totalPriceIrr: o.totalPriceIrr,
        depositAmount: o.depositAmount,
        finalAmount: o.finalAmount,
        cbm: o.shipments?.[0]?.cbm ?? 0,
      });
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیره اطلاعات بار ناموفق بود');
    } finally {
      setLoading(false);
    }
  }

  // --- Step 4 → submit for review ---
  async function submitForReview() {
    if (!orderId) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'PENDING_REVIEW' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'ارسال ناموفق بود');
      router.push(`/orders/${orderId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ارسال ناموفق بود');
      setLoading(false);
    }
  }

  function setNum(key: keyof ShipmentForm, value: string) {
    setShipment((p) => ({ ...p, [key]: value === '' ? 0 : Number(value) }));
  }

  return (
    <div className="mx-auto max-w-3xl">
      {/* Stepper */}
      <div className="mb-6 flex items-center justify-between">
        {STEPS.map((label, i) => (
          <div key={label} className="flex flex-1 items-center">
            <div className="flex items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                  i <= step ? 'bg-brand text-white' : 'bg-slate-200 text-slate-500'
                }`}
              >
                {i + 1}
              </div>
              <span className={`text-sm ${i <= step ? 'font-medium text-slate-800' : 'text-slate-400'}`}>
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`mx-3 h-0.5 flex-1 ${i < step ? 'bg-brand' : 'bg-slate-200'}`} />
            )}
          </div>
        ))}
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>
      )}

      <Card>
        <CardBody>
          {/* STEP 1: ROUTE */}
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-slate-800">مسیر و سرویس</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="مبدأ"
                  value={originCity}
                  onChange={(e) => setOriginCity(e.target.value as "Xi'an" | 'Shenzhen')}
                >
                  <option value="Xi'an">شیان</option>
                  <option value="Shenzhen">شنژن</option>
                </Select>
                <Input
                  label="شهر مقصد (ایران)"
                  placeholder="مثلاً تهران"
                  value={destinationCity}
                  onChange={(e) => setDestinationCity(e.target.value)}
                />
                <Select
                  label="نوع حمل"
                  value={shippingType}
                  onChange={(e) => setShippingType(e.target.value as ShippingType)}
                >
                  <option value="LCL">LCL (کمتر از یک کانتینر)</option>
                  <option value="FCL">FCL (کانتینر کامل ۴۰ فوت)</option>
                </Select>
                <Select
                  label="نوع سرویس"
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value as ServiceType)}
                >
                  <option value="REGULAR">عادی (۴۵ روز)</option>
                  <option value="EXPRESS">اکسپرس (۱۵ تا ۲۰ روز)</option>
                </Select>
              </div>
              <div className="flex justify-end pt-2">
                <Button onClick={createDraft} loading={loading}>
                  ادامه
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: DOCUMENTS */}
          {step === 1 && (
            <div className="space-y-5">
              <h2 className="text-base font-semibold text-slate-800">بارگذاری مدارک</h2>
              <p className="text-sm text-slate-500">
                پیش‌فاکتور و لیست بسته‌بندی خود را بارگذاری کنید. ریل‌گو اطلاعات بار را به‌صورت خودکار
                استخراج می‌کند — در مرحله بعد می‌توانید آن‌ها را بازبینی و ویرایش کنید.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <UploadZone
                  fileType="PI"
                  orderId={orderId ?? undefined}
                  label="پیش‌فاکتور (PI)"
                  onUploaded={(r) => mergeExtracted(r.extracted)}
                />
                <UploadZone
                  fileType="PACKING_LIST"
                  orderId={orderId ?? undefined}
                  label="لیست بسته‌بندی"
                  onUploaded={(r) => mergeExtracted(r.extracted)}
                />
              </div>
              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(0)}>
                  بازگشت
                </Button>
                <Button onClick={() => setStep(2)}>ادامه به بازبینی</Button>
              </div>
            </div>
          )}

          {/* STEP 3: REVIEW */}
          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-slate-800">بازبینی اطلاعات بار</h2>
              <p className="text-sm text-slate-500">
                مقادیر استخراج‌شده را تأیید یا اصلاح کنید. همه فیلدها قابل ویرایش هستند.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="نام کالا"
                  value={shipment.cargoName}
                  onChange={(e) => setShipment((p) => ({ ...p, cargoName: e.target.value }))}
                />
                <Input
                  label="کد تعرفه (HS)"
                  value={shipment.hsCode}
                  onChange={(e) => setShipment((p) => ({ ...p, hsCode: e.target.value }))}
                />
                <Input
                  label="تعداد"
                  type="number"
                  min={1}
                  value={shipment.quantity}
                  onChange={(e) => setNum('quantity', e.target.value)}
                />
                <Input
                  label="وزن خالص (کیلوگرم)"
                  type="number"
                  value={shipment.netWeight}
                  onChange={(e) => setNum('netWeight', e.target.value)}
                />
                <Input
                  label="وزن ناخالص (کیلوگرم)"
                  type="number"
                  value={shipment.grossWeight}
                  onChange={(e) => setNum('grossWeight', e.target.value)}
                />
                <div />
                <Input
                  label="طول (سانتی‌متر)"
                  type="number"
                  value={shipment.lengthCm}
                  onChange={(e) => setNum('lengthCm', e.target.value)}
                />
                <Input
                  label="عرض (سانتی‌متر)"
                  type="number"
                  value={shipment.widthCm}
                  onChange={(e) => setNum('widthCm', e.target.value)}
                />
                <Input
                  label="ارتفاع (سانتی‌متر)"
                  type="number"
                  value={shipment.heightCm}
                  onChange={(e) => setNum('heightCm', e.target.value)}
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={shipment.isDangerous}
                  onChange={(e) =>
                    setShipment((p) => ({
                      ...p,
                      isDangerous: e.target.checked,
                      riskLevel: e.target.checked && p.riskLevel === 'none' ? 'medium' : p.riskLevel,
                    }))
                  }
                />
                کالای خطرناک
                {shipment.isDangerous && <RiskBadge level={shipment.riskLevel} />}
              </label>

              {shipment.isDangerous && (
                <Select
                  label="سطح خطر"
                  value={shipment.riskLevel}
                  onChange={(e) =>
                    setShipment((p) => ({ ...p, riskLevel: e.target.value as ShipmentForm['riskLevel'] }))
                  }
                  className="max-w-xs"
                >
                  <option value="low">کم</option>
                  <option value="medium">متوسط</option>
                  <option value="high">زیاد</option>
                </Select>
              )}

              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(1)}>
                  بازگشت
                </Button>
                <Button onClick={saveShipment} loading={loading}>
                  محاسبه قیمت
                </Button>
              </div>
            </div>
          )}

          {/* STEP 4: ESTIMATE */}
          {step === 3 && price && (
            <div className="space-y-5">
              <h2 className="text-base font-semibold text-slate-800">برآورد قیمت</h2>

              <div className="rounded-xl border border-brand-200 bg-brand-50 p-5">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-xs text-brand-700">مجموع (دلار)</p>
                    <p className="text-3xl font-bold text-brand">{money(price.totalPriceUsd)}</p>
                  </div>
                  <div className="text-left">
                    <p className="text-xs text-brand-700">مجموع (ریال)</p>
                    <p className="text-lg font-semibold text-brand-800">
                      {money(price.totalPriceIrr, 'IRR')}
                    </p>
                  </div>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-slate-500">حجم کل (مترمکعب)</dt>
                  <dd className="font-medium text-slate-800">
                    {(price.cbm * shipment.quantity).toFixed(3)} m³
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-slate-500">مسیر / سرویس</dt>
                  <dd className="font-medium text-slate-800">
                    {originCity} → {destinationCity} · {serviceType === 'EXPRESS' ? 'اکسپرس' : 'عادی'}
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-slate-500">پیش‌پرداخت (۳۰٪)</dt>
                  <dd className="font-medium text-slate-800">{money(price.depositAmount)}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-slate-500">باقیمانده هنگام تحویل</dt>
                  <dd className="font-medium text-slate-800">{money(price.finalAmount)}</dd>
                </div>
              </dl>

              <p className="text-xs text-slate-400">
                این یک برآورد است. قیمت نهایی هنگام بررسی توسط کارشناس ریل‌گو تأیید می‌شود.
              </p>

              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(2)}>
                  بازگشت
                </Button>
                <Button onClick={submitForReview} loading={loading}>
                  ارسال برای بررسی
                </Button>
              </div>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
