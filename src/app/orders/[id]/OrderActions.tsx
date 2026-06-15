'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { OrderStatus } from '@prisma/client';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export function OrderActions({
  orderId,
  status,
  isStaff,
  isCustomerOwner,
  currentPriceUsd,
}: {
  orderId: string;
  status: OrderStatus;
  isStaff: boolean;
  isCustomerOwner: boolean;
  currentPriceUsd: number;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approvedPrice, setApprovedPrice] = useState(String(currentPriceUsd));
  const [notes, setNotes] = useState('');

  async function callApi(url: string, body: unknown) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(url, {
        method: url.endsWith('/approve') ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'عملیات ناموفق بود');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'عملیات ناموفق بود');
    } finally {
      setLoading(false);
    }
  }

  // --- Expert / Admin review actions ---
  const showReview = isStaff && status === 'PENDING_REVIEW';
  // --- Customer payment action ---
  const showPay = isCustomerOwner && status === 'APPROVED';
  // --- Staff fulfilment actions ---
  const showShip = isStaff && status === 'PAID';
  const showDeliver = isStaff && status === 'SHIPPED';
  // --- Customer submit a draft ---
  const showSubmit = isCustomerOwner && status === 'DRAFT';

  const hasAction = showReview || showPay || showShip || showDeliver || showSubmit;

  if (!hasAction) {
    return (
      <Card>
        <CardHeader title="اقدامات" />
        <CardBody>
          <p className="text-sm text-slate-500">در این مرحله اقدامی موجود نیست.</p>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader title="اقدامات" />
      <CardBody>
        {error && (
          <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        )}

        {showSubmit && (
          <Button
            className="w-full"
            loading={loading}
            onClick={() => callApi(`/api/orders/${orderId}`, { status: 'PENDING_REVIEW' })}
          >
            ارسال برای بررسی
          </Button>
        )}

        {showReview && (
          <div className="space-y-3">
            <Input
              label="قیمت تأییدشده (دلار)"
              type="number"
              value={approvedPrice}
              onChange={(e) => setApprovedPrice(e.target.value)}
            />
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">یادداشت‌ها</label>
              <textarea
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="یادداشت اختیاری برای مشتری"
              />
            </div>
            <div className="flex gap-2">
              <Button
                className="flex-1"
                loading={loading}
                onClick={() =>
                  callApi(`/api/orders/${orderId}/approve`, {
                    decision: 'APPROVE',
                    approvedPriceUsd: Number(approvedPrice),
                    notes: notes || undefined,
                  })
                }
              >
                تأیید
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                loading={loading}
                onClick={() =>
                  callApi(`/api/orders/${orderId}/approve`, {
                    decision: 'REJECT',
                    notes: notes || undefined,
                  })
                }
              >
                رد
              </Button>
            </div>
          </div>
        )}

        {showPay && (
          <div className="space-y-3">
            <p className="text-sm text-slate-500">
              برای تأیید محموله و آغاز پردازش، پیش‌پرداخت را بپردازید.
            </p>
            <Button
              className="w-full"
              loading={loading}
              onClick={() => callApi(`/api/orders/${orderId}`, { status: 'PAID' })}
            >
              پرداخت پیش‌پرداخت و تأیید
            </Button>
          </div>
        )}

        {showShip && (
          <Button
            className="w-full"
            loading={loading}
            onClick={() => callApi(`/api/orders/${orderId}`, { status: 'SHIPPED' })}
          >
            ثبت ارسال شد
          </Button>
        )}

        {showDeliver && (
          <Button
            className="w-full"
            loading={loading}
            onClick={() => callApi(`/api/orders/${orderId}`, { status: 'DELIVERED' })}
          >
            ثبت تحویل شد
          </Button>
        )}
      </CardBody>
    </Card>
  );
}
