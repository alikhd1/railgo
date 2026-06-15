import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Prisma } from '@prisma/client';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { OrderCard } from '@/components/orders/OrderCard';
import { Button } from '@/components/ui/Button';
import type { OrderDTO } from '@/types';

export default async function OrdersPage() {
  const session = await getSession();
  if (!session) redirect('/login');

  const where: Prisma.OrderWhereInput =
    session.role === 'CUSTOMER' ? { userId: session.sub } : {};

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { id: true, name: true, email: true } },
      shipments: true,
      approval: true,
    },
  });

  return (
    <DashboardShell title="سفارش‌ها">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-500">{orders.length} سفارش</p>
        <Link href="/orders/new">
          <Button>+ سفارش جدید</Button>
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <p className="text-slate-500">هنوز سفارشی ثبت نشده است.</p>
          <Link href="/orders/new" className="mt-2 inline-block font-medium text-brand hover:underline">
            اولین سفارش خود را ایجاد کنید
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(orders as unknown as OrderDTO[]).map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
