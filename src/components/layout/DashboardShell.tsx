import { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';

/**
 * Server component shell for all authenticated pages.
 * Resolves the session, renders the sidebar + navbar, and gates access.
 */
export async function DashboardShell({
  children,
  title,
}: {
  children: ReactNode;
  title?: string;
}) {
  const session = await getSession();
  if (!session) redirect('/login');

  const user = {
    id: session.sub,
    name: session.name,
    email: session.email,
    role: session.role,
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar role={session.role} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Navbar user={user} title={title} />
        <main className="flex-1 overflow-y-auto bg-slate-50 p-6">{children}</main>
      </div>
    </div>
  );
}
