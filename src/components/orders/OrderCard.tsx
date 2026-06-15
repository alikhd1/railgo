import Link from 'next/link';
import type { OrderDTO } from '@/types';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from './StatusBadge';

function money(n: number) {
  return new Intl.NumberFormat('fa-IR', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}

export function OrderCard({ order }: { order: OrderDTO }) {
  const cargo = order.shipments?.[0]?.cargoName ?? '—';
  return (
    <Link href={`/orders/${order.id}`}>
      <Card className="p-4 transition hover:border-brand-300 hover:shadow-md">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-800">
              {order.originCity} → {order.destinationCity}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {order.shippingType} · {order.serviceType} · {cargo}
            </p>
          </div>
          <StatusBadge status={order.status} />
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
          <span className="font-mono text-xs text-slate-400">#{order.id.slice(-8)}</span>
          <span className="text-sm font-semibold text-brand">{money(order.totalPriceUsd)}</span>
        </div>
      </Card>
    </Link>
  );
}
