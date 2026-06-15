import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { NewOrderWizard } from './NewOrderWizard';

export default async function NewOrderPage() {
  const session = await getSession();
  if (!session) redirect('/login');

  return (
    <DashboardShell title="سفارش جدید">
      <NewOrderWizard />
    </DashboardShell>
  );
}
