import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { PricingEditor } from './PricingEditor';
import type { PricingRuleDTO } from '@/types';

export default async function AdminPricingPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'ADMIN') redirect('/dashboard');

  const [rules, setting] = await Promise.all([
    prisma.pricingRule.findMany({
      orderBy: [{ originCity: 'asc' }, { serviceType: 'asc' }, { shippingType: 'asc' }],
    }),
    prisma.systemSetting.findUnique({ where: { key: 'exchangeRate' } }),
  ]);

  const exchangeRate = Number(setting?.value ?? '580000');

  return (
    <DashboardShell title="قیمت‌گذاری">
      <PricingEditor
        initialRules={rules as unknown as PricingRuleDTO[]}
        initialExchangeRate={exchangeRate}
      />
    </DashboardShell>
  );
}
