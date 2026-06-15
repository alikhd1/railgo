import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { StatusBadge, RiskBadge } from '@/components/orders/StatusBadge';
import { OrderActions } from './OrderActions';

function money(n: number, currency = 'USD') {
  return new Intl.NumberFormat('fa-IR', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'IRR' ? 0 : 2,
  }).format(n);
}

export default async function OrderDetailPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) redirect('/login');

  const order = await prisma.order.findUnique({
    where: { id: params.id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      shipments: true,
      documents: true,
      approval: true,
    },
  });

  if (!order) notFound();
  if (session.role === 'CUSTOMER' && order.userId !== session.sub) {
    redirect('/orders');
  }

  const shipment = order.shipments[0];
  const isStaff = session.role === 'EXPERT' || session.role === 'ADMIN';
  const isCustomerOwner = session.role === 'CUSTOMER' && order.userId === session.sub;

  return (
    <DashboardShell title="جزئیات سفارش">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/orders" className="text-sm text-brand hover:underline">
              بازگشت به سفارش‌ها →
            </Link>
            <h2 className="mt-1 text-xl font-semibold text-slate-800">
              {order.originCity} → {order.destinationCity}
            </h2>
            <p className="font-mono text-xs text-slate-400">#{order.id}</p>
          </div>
          <StatusBadge status={order.status} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Shipment info */}
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader title="جزئیات محموله" />
              <CardBody>
                {shipment ? (
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <Field label="کالا" value={shipment.cargoName} />
                    <Field label="کد تعرفه (HS)" value={shipment.hsCode ?? '—'} />
                    <Field label="تعداد" value={String(shipment.quantity)} />
                    <Field label="حجم واحد (مترمکعب)" value={`${shipment.cbm.toFixed(4)} m³`} />
                    <Field label="وزن خالص" value={`${shipment.netWeight} kg`} />
                    <Field label="وزن ناخالص" value={`${shipment.grossWeight} kg`} />
                    <Field
                      label="ابعاد (طول×عرض×ارتفاع)"
                      value={`${shipment.lengthCm} × ${shipment.widthCm} × ${shipment.heightCm} cm`}
                    />
                    <div>
                      <dt className="text-slate-500">کالای خطرناک</dt>
                      <dd className="mt-1">
                        {shipment.isDangerous ? (
                          <RiskBadge level={shipment.riskLevel} />
                        ) : (
                          <span className="text-slate-700">خیر</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-sm text-slate-500">اطلاعات محموله‌ای ثبت نشده است.</p>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="مدارک" />
              <CardBody>
                {order.documents.length === 0 ? (
                  <p className="text-sm text-slate-500">مدرکی بارگذاری نشده است.</p>
                ) : (
                  <ul className="space-y-2">
                    {order.documents.map((d) => (
                      <li key={d.id} className="flex items-center justify-between text-sm">
                        <span className="text-slate-700">
                          {d.fileType === 'PI' ? 'پیش‌فاکتور' : 'لیست بسته‌بندی'}
                        </span>
                        <a
                          href={d.filePath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-brand hover:underline"
                        >
                          مشاهده فایل →
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            {order.approval && (
              <Card>
                <CardHeader title="تأیید کارشناس" />
                <CardBody>
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <Field label="قیمت تأییدشده" value={money(order.approval.approvedPriceUsd)} />
                    <Field
                      label="تاریخ تأیید"
                      value={new Date(order.approval.approvedAt).toLocaleDateString('fa-IR')}
                    />
                    {order.approval.notes && (
                      <div className="col-span-2">
                        <dt className="text-slate-500">یادداشت‌ها</dt>
                        <dd className="mt-1 text-slate-700">{order.approval.notes}</dd>
                      </div>
                    )}
                  </dl>
                </CardBody>
              </Card>
            )}
          </div>

          {/* Pricing + actions */}
          <div className="space-y-6">
            <Card>
              <CardHeader title="قیمت‌گذاری" />
              <CardBody>
                <div className="space-y-3 text-sm">
                  <Row label="مجموع (دلار)" value={money(order.totalPriceUsd)} strong />
                  <Row label="مجموع (ریال)" value={money(order.totalPriceIrr, 'IRR')} />
                  <div className="my-2 border-t border-slate-100" />
                  <Row label="پیش‌پرداخت (۳۰٪)" value={money(order.depositAmount)} />
                  <Row label="باقیمانده" value={money(order.finalAmount)} />
                </div>
              </CardBody>
            </Card>

            <OrderActions
              orderId={order.id}
              status={order.status}
              isStaff={isStaff}
              isCustomerOwner={isCustomerOwner}
              currentPriceUsd={order.totalPriceUsd}
            />
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="mt-1 font-medium text-slate-800">{value}</dd>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-500">{label}</span>
      <span className={strong ? 'text-base font-bold text-brand' : 'font-medium text-slate-800'}>
        {value}
      </span>
    </div>
  );
}
