'use client';

import { useState } from 'react';
import type { Role } from '@prisma/client';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
  orderCount: number;
}

const ROLE_TONE: Record<Role, 'purple' | 'blue' | 'gray'> = {
  ADMIN: 'purple',
  EXPERT: 'blue',
  CUSTOMER: 'gray',
};

const ROLE_FA: Record<Role, string> = {
  ADMIN: 'مدیر',
  EXPERT: 'کارشناس',
  CUSTOMER: 'مشتری',
};

export function UsersTable({
  initialUsers,
  currentUserId,
}: {
  initialUsers: AdminUser[];
  currentUserId: string;
}) {
  const [users, setUsers] = useState<AdminUser[]>(initialUsers);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function changeRole(userId: string, role: Role) {
    setError(null);
    setSavingId(userId);
    const prev = users;
    setUsers((list) => list.map((u) => (u.id === userId ? { ...u, role } : u)));
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, role }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'تغییر نقش ناموفق بود');
    } catch (err) {
      setUsers(prev); // rollback
      setError(err instanceof Error ? err.message : 'تغییر نقش ناموفق بود');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <Card>
      <CardHeader title="همه کاربران" subtitle={`${users.length} کاربر ثبت‌شده`} />
      {error && <div className="bg-red-50 px-5 py-2 text-sm text-red-700">{error}</div>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-right text-xs tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3 font-medium">نام</th>
              <th className="px-5 py-3 font-medium">ایمیل</th>
              <th className="px-5 py-3 font-medium">سفارش‌ها</th>
              <th className="px-5 py-3 font-medium">تاریخ عضویت</th>
              <th className="px-5 py-3 font-medium">نقش</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <td className="px-5 py-3 font-medium text-slate-700">{u.name}</td>
                <td className="px-5 py-3 text-slate-600">{u.email}</td>
                <td className="px-5 py-3 text-slate-600">{u.orderCount}</td>
                <td className="px-5 py-3 text-slate-500">
                  {new Date(u.createdAt).toLocaleDateString('fa-IR')}
                </td>
                <td className="px-5 py-3">
                  {u.id === currentUserId ? (
                    <Badge tone={ROLE_TONE[u.role]}>{ROLE_FA[u.role]} (شما)</Badge>
                  ) : (
                    <select
                      value={u.role}
                      disabled={savingId === u.id}
                      onChange={(e) => changeRole(u.id, e.target.value as Role)}
                      className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-60"
                    >
                      <option value="CUSTOMER">مشتری</option>
                      <option value="EXPERT">کارشناس</option>
                      <option value="ADMIN">مدیر</option>
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
