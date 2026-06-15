'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Role } from '@prisma/client';
import { Logo } from '@/components/ui/Logo';

interface NavItem {
  href: string;
  label: string;
  icon: string;
  roles?: Role[];
}

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'داشبورد', icon: '▦' },
  { href: '/orders', label: 'سفارش‌ها', icon: '▤' },
  { href: '/orders/new', label: 'سفارش جدید', icon: '＋' },
  { href: '/admin/pricing', label: 'قیمت‌گذاری', icon: '＄', roles: ['ADMIN'] },
  { href: '/admin/users', label: 'کاربران', icon: '◍', roles: ['ADMIN'] },
];

const ROLE_FA: Record<Role, string> = {
  CUSTOMER: 'مشتری',
  EXPERT: 'کارشناس',
  ADMIN: 'مدیر',
};

export function Sidebar({ role }: { role: Role }) {
  const pathname = usePathname();

  const items = NAV.filter((item) => !item.roles || item.roles.includes(role));

  return (
    <aside className="sidebar-scroll flex h-full w-60 flex-col overflow-y-auto bg-sidebar text-slate-200">
      <div className="px-5 py-5">
        <Logo dark className="h-8 w-auto" />
        <p className="mt-2 text-[10px] tracking-wider text-slate-400">حمل بار ریلی چین به ایران</p>
      </div>

      <nav className="mt-2 flex-1 space-y-1 px-3">
        {items.map((item) => {
          const active =
            item.href === '/orders'
              ? pathname === '/orders'
              : pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                active
                  ? 'bg-brand text-white'
                  : 'text-slate-300 hover:bg-sidebar-hover hover:text-white'
              }`}
            >
              <span className="w-4 text-center">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 px-5 py-4">
        <p className="text-[10px] tracking-wider text-slate-500">نقش</p>
        <p className="text-xs font-medium text-slate-300">{ROLE_FA[role]}</p>
      </div>
    </aside>
  );
}
