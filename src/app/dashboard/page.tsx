import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { OrderStatus, Prisma } from '@prisma/client';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { StatCard, Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge } from '@/components/orders/StatusBadge';

const ALL_STATUSES: OrderStatus[] = [
  'DRAFT',
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED',
  'PAID',
  'SHIPPED',
  'DELIVERED',
];

function money(n: number) {
  return new Intl.NumberFormat('fa-IR', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect('/login');

  const isCustomer = session.role === 'CUSTOMER';
  const where: Prisma.OrderWhereInput = isCustomer ? { userId: session.sub } : {};

  const [orders, grouped, revenueAgg, pendingCount, recent] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.groupBy({ by: ['status'], where, _count: { _all: true } }),
    prisma.order.aggregate({
      where: { ...where, status: { in: ['PAID', 'SHIPPED', 'DELIVERED'] } },
      _sum: { totalPriceUsd: true },
    }),
    prisma.order.count({ where: { ...where, status: 'PENDING_REVIEW' } }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: {
        user: { select: { name: true, email: true } },
        shipments: { select: { cargoName: true } },
      },
    }),
  ]);

  const breakdown: Record<OrderStatus, number> = ALL_STATUSES.reduce((acc, s) => {
    acc[s] = 0;
    return acc;
  }, {} as Record<OrderStatus, number>);
  for (const g of grouped) breakdown[g.status] = g._count._all;

  const totalRevenue = revenueAgg._sum.totalPriceUsd ?? 0;
  const maxCount = Math.max(1, ...Object.values(breakdown));

  return (
    <DashboardShell title="داشبورد">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="کل سفارش‌ها" value={orders} accent="brand" />
        <StatCard label="در انتظار تأیید" value={pendingCount} accent="amber" />
        <StatCard label="درآمد (پرداخت‌شده به بعد)" value={money(totalRevenue)} accent="green" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="وضعیت محموله‌ها" />
          <div className="space-y-3 px-5 py-4">
            {ALL_STATUSES.map((s) => (
              <div key={s}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <StatusBadge status={s} />
                  <span className="font-medium text-slate-600">{breakdown[s]}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-brand"
                    style={{ width: `${(breakdown[s] / maxCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="سفارش‌های اخیر"
            action={
              <Link href="/orders" className="text-sm font-medium text-brand hover:underline">
                مشاهده همه
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-right text-xs tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-2.5 font-medium">مسیر</th>
                  <th className="px-5 py-2.5 font-medium">کالا</th>
                  {!isCustomer && <th className="px-5 py-2.5 font-medium">مشتری</th>}
                  <th className="px-5 py-2.5 font-medium">وضعیت</th>
                  <th className="px-5 py-2.5 text-left font-medium">قیمت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                      هنوز سفارشی ثبت نشده است.{' '}
                      <Link href="/orders/new" className="text-brand hover:underline">
                        ایجاد کنید
                      </Link>
                    </td>
                  </tr>
                )}
                {recent.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <Link href={`/orders/${o.id}`} className="font-medium text-slate-700 hover:text-brand">
                        {o.originCity} → {o.destinationCity}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{o.shipments[0]?.cargoName ?? '—'}</td>
                    {!isCustomer && (
                      <td className="px-5 py-3 text-slate-600">{o.user.name}</td>
                    )}
                    <td className="px-5 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-5 py-3 text-left font-medium text-slate-700">
                      {money(o.totalPriceUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
